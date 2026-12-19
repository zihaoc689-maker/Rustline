"""Synthesize the Su-25 rocket cues used by Rustline's air support."""

import hashlib
import json
import math
import random
import struct
import wave
from pathlib import Path


OUTPUT = Path(__file__).resolve().parents[1] / 'assets' / 'audio'
SAMPLE_RATE = 44100


def rocket_launch(t, pressure, air, noise):
    crack = (air * 1.7 + noise * .21) * math.exp(-t * 58)
    kick = math.sin(math.tau * (141 * t - 115 * t * t)) * .43 * math.exp(-t * 34)
    motor = math.sin(math.tau * (465 * t + 930 * t * t)) * .16
    rush = (air - pressure) * .89 + pressure * .34 + motor
    return crack + kick + rush * min(1, t / .018) * math.exp(-t * 10)


def rocket_impact(t, pressure, air, noise):
    shock = (pressure * 2.2 + air * .35 + noise * .06) * math.exp(-t * 34)
    body = math.sin(math.tau * (89 * t - 28 * t * t)) * .67 * math.exp(-t * 16)
    rumble = math.sin(math.tau * (47 * t - 12 * t * t)) * .39
    wash = (pressure * 1.18 + air * .14 + rumble) * math.exp(-t * 8)
    return shock + body + wash * min(1, t / .023)


def write_cue(name, synthesize, duration, peak, seed, character):
    rng = random.Random(seed)
    pressure, air = 0, 0
    signal = []
    for frame in range(round(SAMPLE_RATE * duration)):
        elapsed = frame / SAMPLE_RATE
        noise = rng.uniform(-1, 1)
        pressure += .035 * (noise - pressure)
        air += .18 * (noise - air)
        edge = min(1, elapsed / .001, (duration - elapsed) / .028)
        signal.append(synthesize(elapsed, pressure, air, noise) * edge)

    scale = peak * 32767 / max(map(abs, signal))
    samples = [round(value * scale) for value in signal]
    path = OUTPUT / f'{name}.wav'
    with wave.open(str(path), 'wb') as stream:
        stream.setparams((1, 2, SAMPLE_RATE, 0, 'NONE', 'not compressed'))
        stream.writeframes(struct.pack(f'<{len(samples)}h', *samples))

    source = {
        'kind': 'original-synthesis',
        'generator': 'tools/make-su25-audio.py',
        'seed': seed,
        'method': 'Seeded pressure noise and frequency sweeps, no external recording',
    }
    item = {'file': path.name, 'character': character, 'source': source}
    rms = math.sqrt(sum((value / 32768) ** 2 for value in samples) / len(samples))
    metrics = {
        'duration': duration,
        'peak': peak,
        'rms': round(rms, 4),
        'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
    }
    return item, {**item, **metrics}


def main():
    manifest_path = OUTPUT / 'manifest.json'
    sources_path = OUTPUT / 'sources.json'
    manifest = json.loads(manifest_path.read_text(encoding='utf8'))
    sources = json.loads(sources_path.read_text(encoding='utf8'))

    launch, launch_asset = write_cue('Su25_Rocket', rocket_launch, .31, .68, 26425,
                                    'Sharp ignition with a rising motor rush')
    impact, impact_asset = write_cue('Su25_RocketImpact', rocket_impact, .57, .78, 26426,
                                   'Low pressure thump with decaying debris rumble')
    manifest['assets'].update(Su25_Rocket=launch_asset, Su25_RocketImpact=impact_asset)
    for document in (manifest, sources):
        document['weapons']['Su25_Rocket'] = launch
        document.setdefault('effects', {})['Su25_RocketImpact'] = impact

    manifest['rebuild']['su25'] = 'python tools/make-su25-audio.py'
    manifest['files'] = sorted(path.name for path in OUTPUT.glob('*.wav'))
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf8')
    sources_path.write_text(json.dumps(sources, ensure_ascii=False, indent=2), encoding='utf8')
    print(f"Created {launch['file']} and {impact['file']}")


if __name__ == '__main__':
    main()
