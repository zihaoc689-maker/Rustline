"""Rebuild only the original Abrams cannon report, with measured impact and body.

The waveform is deterministic mathematical synthesis, not a real-world recording.
NumPy is used for verification measurements only; synthesis uses Python's seeded
random generator and math functions. No other WAV or source asset is rewritten.
"""
from pathlib import Path
import array
import hashlib
import json
import math
import random
import sys
import wave

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'audio'
REPORT = ROOT / 'verification' / 'v128-cannon-analysis.json'
SR = 44100
DURATION = 1.35
PEAK = .88
SEED = 128120
NAME = 'AbramsCannon'
PREVIOUS = {
    'sha256': '216caa09d48fa29d267e8e13b823fe9f423293e18cafc7a53572bc8acfa83d47',
    'duration': .94,
    'frames': 41454,
    'peak': .879974365234375,
    'rms': .09362011131134035,
    'attack80msRMS': .27938235018942287,
    'tailAfter350msRMS': .00838477571529882,
    'last150msRMS': .001100012183307867,
    'band35to220MeanSquare': .007279234309539738,
    'band35to220Fraction': .8305148317372806,
    'mean': .0011544712788290183,
}


def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def synthesize():
    count = round(SR * DURATION)
    rng = random.Random(SEED)
    low = middle = air = 0.
    direct, rumble = [], []
    for i in range(count):
        t = i / SR
        noise = rng.uniform(-1, 1)
        low += .034 * (noise - low)
        middle += .22 * (noise - middle)
        air += .06 * (noise - air)
        pressure = (1 - math.exp(-t / .0011)) * math.exp(-t / .24)
        # Pressure body carries both deep concussion and audible low-mid weight.
        value = .86 * math.sin(math.tau * (84*t - 12*t*t)) * pressure
        value += .54 * math.sin(math.tau * (158*t - 19*t*t)) * math.exp(-t / .145)
        # Broadband muzzle crack plus a short, rough pressure-throat component.
        value += (2.3*middle + .5*(noise-middle)) * math.exp(-t / .028)
        value += 1.1*(middle-low) * math.exp(-t / .075)
        value += 1.2*low * math.exp(-t / .15)
        direct.append(value)
        rumble.append(.22*math.sin(math.tau*(52*t-4*t*t))*math.exp(-t/.39)
                      + .45*air*math.exp(-t/.32))
    samples = []
    for i in range(count):
        t = i / SR
        value = direct[i] + rumble[i]
        # Two short reflections thicken the blast without a second gun report.
        for delay, gain in [(.076, .23), (.153, .13)]:
            previous = i - round(delay * SR)
            if previous >= 0:
                value += gain * direct[previous]
        for at, gain, frequency, decay in [(.17, .09, 460, .025), (.29, .035, 280, .018)]:
            elapsed = t - at
            if elapsed >= 0:
                value += gain * math.sin(math.tau*frequency*elapsed) * math.exp(-elapsed/decay) * (1-math.exp(-elapsed/.002))
        # Smooth saturation controls crest factor; final PCM has no hard clipping.
        value = math.tanh(.7*value)
        value *= min(1, t/.0008) * min(1, (DURATION-t)/.12)
        samples.append(value)
    scale = PEAK / max(map(abs, samples))
    pcm = array.array('h', (round(value*scale*32767) for value in samples))
    pcm[0] = pcm[-1] = 0
    if sys.byteorder != 'little':
        pcm.byteswap()
    return pcm


def measure(file):
    with wave.open(str(file), 'rb') as source:
        rate = source.getframerate()
        values = np.frombuffer(source.readframes(source.getnframes()), dtype='<i2').astype(float) / 32768
    size = 1 << (len(values)-1).bit_length()
    power = np.abs(np.fft.rfft(values, n=size))**2
    frequencies = np.fft.rfftfreq(size, 1/rate)
    band = (frequencies >= 35) & (frequencies <= 220)
    energy = float(2*power[band].sum()/size/len(values))
    rms = float(np.sqrt(np.mean(values*values)))
    return {
        'sha256': sha(file), 'duration': len(values)/rate, 'frames': len(values),
        'peak': float(np.max(np.abs(values))), 'rms': rms,
        'attack80msRMS': float(np.sqrt(np.mean(values[:round(.08*rate)]**2))),
        'tailAfter350msRMS': float(np.sqrt(np.mean(values[round(.35*rate):]**2))),
        'last150msRMS': float(np.sqrt(np.mean(values[-round(.15*rate):]**2))),
        'band35to220MeanSquare': energy,
        'band35to220Fraction': energy/(rms*rms), 'mean': float(values.mean()),
    }


def main():
    untouched = {file.name: sha(file) for file in OUT.glob('*.wav') if file.name != NAME+'.wav'}
    file = OUT / (NAME+'.wav')
    with wave.open(str(file), 'wb') as target:
        target.setparams((1, 2, SR, 0, 'NONE', 'not compressed'))
        target.writeframes(synthesize().tobytes())
    measured = measure(file)
    character = 'Heavy tank muzzle pressure crack, layered low-mid concussion, two short reflections, restrained breech recoil and a smoothly fading rolling tail'
    profile = {
        'file': file.name, 'character': character,
        'source': {
            'kind': 'original-synthesis', 'generator': 'tools/remake-abrams-cannon-v128.py',
            'seed': SEED, 'revision': '1.28.0',
            'method': 'Deterministic broadband muzzle transient, 35–220 Hz pressure body with audible low-mid weight, delayed reflections, restrained mechanical recoil, smooth saturation and faded rumble',
        },
    }
    manifest = json.loads((OUT/'manifest.json').read_text(encoding='utf-8'))
    sources = json.loads((OUT/'sources.json').read_text(encoding='utf-8'))
    manifest['weapons'][NAME] = profile
    sources['weapons'][NAME] = profile
    manifest['assets'][NAME] = {
        **profile, 'duration': DURATION, 'peak': PEAK, 'rms': round(measured['rms'], 6),
        'sha256': measured['sha256'], 'previousSHA256': PREVIOUS['sha256'],
        'analysis': 'verification/v128-cannon-analysis.json',
    }
    manifest.setdefault('rebuild', {})['tankCannon'] = 'python tools/remake-abrams-cannon-v128.py'
    for filename, document in [('manifest.json', manifest), ('sources.json', sources)]:
        (OUT/filename).write_text(json.dumps(document, ensure_ascii=False, indent=2), encoding='utf-8')
    if any(sha(OUT/name) != value for name, value in untouched.items()):
        raise RuntimeError('An unrelated WAV changed')
    report = {
        'version': '1.28.0',
        'method': 'PCM16 measurements; zero-padded radix-2 FFT band mean-square energy, with matching v1.27 baseline. Original mathematical synthesis, not a recording.',
        'generator': profile['source']['generator'], 'seed': SEED,
        'previous': PREVIOUS, 'current': measured,
        'ratios': {key: measured[key]/PREVIOUS[key] for key in ['rms', 'attack80msRMS', 'tailAfter350msRMS', 'band35to220MeanSquare']},
        'layers': {'reflectionsSeconds': [.076, .153], 'mechanicalSeconds': [.17, .29], 'tailFadeSeconds': .12},
        'unchangedOtherWAVs': len(untouched), 'allOtherWAVsUnchanged': True,
        'playbackGainRetained': 2.925,
    }
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({'sha256': measured['sha256'], 'duration': DURATION, 'rms': measured['rms'], 'ratios': report['ratios'], 'otherWAVs': len(untouched)}))


if __name__ == '__main__':
    main()
