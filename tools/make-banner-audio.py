"""Build the two local charge effects with numpy and scipy. No input recordings."""
import hashlib
import json
from pathlib import Path
import wave

import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

ROOT = Path(__file__).resolve().parent.parent / 'assets' / 'audio'
SR = 44100
TAU = 2 * np.pi


def band(rng, n, low, high):
    filt = butter(2, (low, high), fs=SR, btype='bandpass', output='sos')
    a = sosfilt(filt, rng.normal(size=n))
    return a / (np.std(a) + 1e-9)


def blast(truck, seed):
    rng = np.random.default_rng(seed)
    n = round(SR * (3.1 if truck else 1.45))
    t = np.arange(n) / SR
    sound = np.zeros(n)

    def layer(at, decay, low, high, gain, attack=.004):
        a = np.maximum(0, t - at)
        sound[:] += band(rng, n, low, high) * gain * (1 - np.exp(-a / attack)) * np.exp(-a / decay)

    # The initial transient is broad, followed by a downward pitch sweep and
    # several distinct low pressure fronts. Preserve some midrange on laptops.
    layer(0, .031, 940, 6450, .26, .00036)
    layer(.003, .072, 360, 2000, .34, .0012)
    layer(.013, .15 if truck else .117, 155, 830, .42, .004)
    layer(.012, .31 if truck else .18, 68, 275, .44, .01)
    layer(.036, .52 if truck else .21, 36 if truck else 53, 121, .58, .027)
    layer(.078, .53 if truck else .26, 172, 508, .13, .035)
    pitch = 43 if truck else 66
    glide = TAU * (pitch * t + 8.8 * (1 - np.exp(-t / .052)))
    sound += (.73 * np.sin(glide) + .27 * np.sin(1.98 * glide)) * (1 - np.exp(-t / .006)) * np.exp(-t / (.32 if truck else .15))
    if truck:
        layer(.093, .17, 91, 675, .42)
        layer(.158, .25, 68, 344, .32)
        layer(.35, .53, 31, 107, .2, .078)
    # Distant returns and a diffuse, band-limited tail, never hard repetitions.
    dry = sound.copy()
    for dt, gain in [(.113, .22), (.211, -.11), (.347, .07)]:
        delay = round(dt * SR)
        sound[delay:] += gain * dry[:-delay]
    response = rng.normal(size=n) * np.exp(-t / (.49 if truck else .27))
    response[:round(SR * .04)] = 0
    response /= np.linalg.norm(response)
    tail = fftconvolve(dry, response)[:n]
    sound += sosfilt(butter(2, 1300, fs=SR, output='sos'), tail) * .49
    # A few early, brittle fragments, then the heavy panels striking the road.
    for i in range(38 if truck else 11):
        large = truck and i >= 23
        at = rng.uniform(1.08, 1.91) if large else rng.uniform(.085, .89 if truck else .64)
        dur = rng.uniform(.034, .094) if large else rng.uniform(.016, .046)
        tone = rng.uniform(168, 472) if large else rng.uniform(534, 1480)
        amp = rng.uniform(.038, .088) if large else rng.uniform(.021, .056)
        for gap, level in ([(0, 1), (dur * 3.9, .37), (dur * 5.6, .14)] if large else [(0, 1)]):
            start = int((at + gap) * SR)
            a = t[:min(int(SR * dur * 6), n - start)]
            hit = band(rng, len(a), 150 if large else 620, 4800) * np.exp(-a / (dur * .21))
            for ratio, weight in [(1, .85), (1.62, .44), (3.18, .25), (4.33, .17)]:
                hit += weight * np.sin(TAU * a * tone * ratio) * np.exp(-a * ratio / dur)
            sound[start:start + len(a)] += hit * level * amp * (1 - np.exp(-a / .0006))
    sound = np.tanh(sound * 1.09)
    sound = sosfilt(butter(2, 26, btype='highpass', fs=SR, output='sos'), sound)
    sound[-int(.155 * SR):] *= np.linspace(1, 0, int(.155 * SR))**2
    sound[0] = 0
    return sound * .88 / np.max(abs(sound))


def main():
    manifest = json.loads((ROOT / 'manifest.json').read_text(encoding='utf8'))
    sources = json.loads((ROOT / 'sources.json').read_text(encoding='utf8'))
    for truck, seed, name, description in [
            (False, 31201, 'bannerRunnerBlast', 'Sharp report, compact rolling body and scattered fragments'),
            (True, 31202, 'bannerTruckBlast', 'Layered bass impacts, a long rumble and bouncing metal panels')]:
        samples = blast(truck, seed)
        path = ROOT / (name + '.wav')
        with wave.open(str(path), 'wb') as stream:
            stream.setparams((1, 2, SR, 0, 'NONE', 'not compressed'))
            stream.writeframes(np.rint(samples * 32767).astype('<i2').tobytes())
        meta = dict(file=path.name, character=description, source=dict(kind='original-synthesis',
                    generator='tools/make-banner-audio.py', seed=seed, method='Filtered noise, sweeps and modal synthesis'))
        manifest['assets'][name] = dict(**meta, duration=len(samples) / SR, peak=.88,
            rms=round(np.std(samples), 4), sha256=hashlib.sha256(path.read_bytes()).hexdigest())
        print(name, manifest['assets'][name]['rms'])
        for obj in (sources, manifest):
            obj.setdefault('effects', {})[name] = meta
    manifest['files'] = sorted(p.name for p in ROOT.glob('*.wav'))
    manifest['rebuild']['banner'] = 'python tools/make-banner-audio.py'
    for file, obj in [('manifest.json', manifest), ('sources.json', sources)]:
        (ROOT / file).write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding='utf8')


if __name__ == '__main__':
    main()
