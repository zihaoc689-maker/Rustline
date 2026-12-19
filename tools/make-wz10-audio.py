"""Generate the original seamless rotor loop for the game's WZ10."""

import array
import hashlib
import json
import math
from pathlib import Path
import random
import sys
import wave


OUTPUT = Path(__file__).resolve().parents[1] / 'assets/audio'
SAMPLE_RATE = 44100
DURATION = 3
SEED = 24717
NAME = 'WZ10_Rotor'
PEAK = .55


def circular_lowpass(samples, cutoff):
    weight = 1 - math.exp(-math.tau * cutoff / SAMPLE_RATE)
    previous = 0.0
    # A pass around the loop resolves the initial filter state at the wrap.
    for sample in samples:
        previous += weight * (sample - previous)
    filtered = []
    for sample in samples:
        previous += weight * (sample - previous)
        filtered.append(previous)
    return filtered


def rotor_samples():
    count = DURATION * SAMPLE_RATE
    rng = random.Random(SEED)
    noise = [rng.uniform(-1, 1) for _ in range(count)]
    low = circular_lowpass(noise, 180)
    mid = circular_lowpass(noise, 1050)
    values = []
    for index, (body_noise, air_noise) in enumerate(zip(low, mid)):
        time = index / SAMPLE_RATE
        lap = index / count
        phase = math.tau * (24 * time + .032 * math.sin(math.tau * 2 * lap))
        stroke = (.5 + .5 * math.cos(phase - .09)) ** 10
        blade_pressures = (
            .30 * math.sin(phase - .24) + .16 * math.sin(2 * phase - .61)
            + .10 * math.sin(3 * phase - .57) + .048 * math.sin(4 * phase - .7)
        )
        chop = stroke * (.42 * math.sin(phase + .48) + 1.25 * (air_noise - body_noise))
        accent = .8 + .13 * math.cos(math.tau * 6 * time + .3) + .07 * math.cos(math.tau * 12 * time)
        airflow = .29 * body_noise + .12 * air_noise
        tail_rotor = .033 * math.sin(math.tau * 78 * time + .18 * math.sin(math.tau * lap))
        turbine = .022 * math.sin(math.tau * 382 * time) + .009 * math.sin(math.tau * 573 * time)
        values.append(accent * (blade_pressures + chop) + airflow + tail_rotor + turbine)
    def seam_score(index):
        previous, current, following = values[index - 1:index + 2]
        return abs(current) + abs(2 * current - previous - following) + abs(current - previous)

    zero_crossing = min(range(1, SAMPLE_RATE // 24), key=seam_score)
    values = values[zero_crossing:] + values[:zero_crossing]
    initial_sample = values[0]
    return [value - initial_sample for value in values]


def write_audio():
    values = rotor_samples()
    ceiling = max(map(abs, values))
    samples = array.array('h', (round(value / ceiling * PEAK * 32767) for value in values))
    rms = round(math.sqrt(sum((sample / 32768) ** 2 for sample in samples) / len(samples)), 4)
    if sys.byteorder != 'little':
        samples.byteswap()
    path = OUTPUT / (NAME + '.wav')
    with wave.open(str(path), 'wb') as stream:
        stream.setparams((1, 2, SAMPLE_RATE, 0, 'NONE', 'not compressed'))
        stream.writeframes(samples.tobytes())
    item = {
        'file': path.name,
        'character': 'Helicopter blade chop, tail-rotor buzz and steady turbine wash',
        'source': {
            'kind': 'original-synthesis',
            'generator': 'tools/make-wz10-audio.py',
            'seed': SEED,
            'method': 'Periodic blade pressure pulses and circularly filtered air noise, no external recording',
        },
        'loop': True,
        'duration': DURATION,
    }
    return item, {**item, 'peak': PEAK, 'rms': rms, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}


def main():
    item, asset = write_audio()
    folder = OUTPUT / 'manifest.json'
    manifest = json.loads(folder.read_text(encoding='utf8'))
    manifest['assets'][NAME] = asset
    manifest['vehicleLoops']['WZ10'] = item
    manifest['rebuild']['wz10'] = 'python tools/make-wz10-audio.py'
    manifest['files'] = sorted(path.name for path in OUTPUT.glob('*.wav'))
    folder.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf8')
    sources_path = OUTPUT / 'sources.json'
    sources = json.loads(sources_path.read_text(encoding='utf8'))
    sources['vehicleLoops']['WZ10'] = item
    sources_path.write_text(json.dumps(sources, ensure_ascii=False, indent=2), encoding='utf8')
    print(f"Created {asset['file']} ({DURATION:g}s, RMS {asset['rms']:.4f})")


if __name__ == '__main__':
    main()
