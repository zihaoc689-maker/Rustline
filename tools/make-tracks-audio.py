"""Original, deterministic and exactly periodic tracked-vehicle motion loops."""
from pathlib import Path
import array, hashlib, json, math, random, sys, wave

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'audio'
SR = 44100
DURATION = 1.6
N = round(SR * DURATION)
manifest = json.loads((OUT / 'manifest.json').read_text(encoding='utf-8'))
sources = json.loads((OUT / 'sources.json').read_text(encoding='utf-8'))

for vehicle, seed, peak in [('Bradley', 11201, .52), ('Abrams', 11202, .58)]:
    rng = random.Random(seed)
    # Integer cycles over the whole buffer make every layer periodic. There
    # is no fade-to-silence at the seam, so ongoing movement never pumps.
    metal = [(rng.randrange(1700, 7100), rng.uniform(-math.pi, math.pi), rng.uniform(.035, .075)) for _ in range(24)]
    grit = [(rng.randrange(120, 980), rng.uniform(-math.pi, math.pi), rng.uniform(.02, .065)) for _ in range(24)]
    values = []
    for i in range(N):
        phase = i / N
        heavy = vehicle == 'Abrams'
        chain_rate = 16 if heavy else 28
        clank = max(0., math.sin(math.tau * chain_rate * phase)) ** (7 if heavy else 10)
        chain = sum(a * math.sin(math.tau * k * phase + p) for k, p, a in metal)
        gravel = sum(a * math.sin(math.tau * k * phase + p) for k, p, a in grit)
        if heavy:
            engine = .34 * math.sin(math.tau * 64 * phase) + .20 * math.sin(math.tau * 120 * phase) + .12 * math.sin(math.tau * 192 * phase)
            engine *= 1 + .12 * math.sin(math.tau * 8 * phase)
            turbine = .045 * math.sin(math.tau * 3100 * phase) + .018 * math.sin(math.tau * 4260 * phase)
            value = engine + gravel * .7 + chain * clank * 1.25 + turbine
        else:
            engine = .25 * math.sin(math.tau * 96 * phase) + .16 * math.sin(math.tau * 192 * phase) + .09 * math.sin(math.tau * 288 * phase)
            engine *= 1 + .18 * math.sin(math.tau * 12 * phase)
            value = engine + gravel * .65 + chain * clank * 1.6
        values.append(value)
    # Start on a zero crossing without introducing a nonperiodic edge or DC.
    initial = values[0]
    values = [v - initial * math.cos(math.tau * i / N) for i, v in enumerate(values)]
    maximum = max(map(abs, values))
    values = [v * peak / maximum for v in values]
    pcm = array.array('h', (round(v * 32767) for v in values))
    if sys.byteorder != 'little':
        pcm.byteswap()
    name = 'tracks_' + vehicle
    path = OUT / (name + '.wav')
    with wave.open(str(path), 'wb') as output:
        output.setparams((1, 2, SR, 0, 'NONE', 'not compressed'))
        output.writeframes(pcm.tobytes())
    description = ('Lighter high-frequency track-link clatter over a pulsing diesel body' if vehicle == 'Bradley' else 'Heavy low-frequency track impacts with a restrained turbine undertone')
    profile = {'file': path.name, 'character': description, 'loop': True, 'source': {'kind': 'original-synthesis', 'generator': 'tools/make-tracks-audio.py', 'seed': seed, 'method': 'Integer-cycle periodic oscillator and filtered-texture bank with gated metallic track-link transients; seamless wrap without silent fade'}}
    manifest.setdefault('vehicleLoops', {})[vehicle] = profile
    sources.setdefault('vehicleLoops', {})[vehicle] = profile
    manifest['assets'][name] = {**profile, 'duration': DURATION, 'peak': peak, 'rms': round(math.sqrt(sum(v * v for v in values) / N), 4), 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}

manifest['files'] = sorted(p.name for p in OUT.glob('*.wav'))
manifest.setdefault('rebuild', {})['tracks'] = 'python tools/make-tracks-audio.py'
(OUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
(OUT / 'sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2), encoding='utf-8')
print('Created distinct seamless Bradley/Abrams movement loops;', len(manifest['files']), 'WAV files')
