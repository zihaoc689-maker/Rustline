"""Original deterministic tank cannon, coaxial and remote-station reports."""
from pathlib import Path
import array, hashlib, json, math, random, sys, wave

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'audio'
SR = 44100
manifest = json.loads((OUT / 'manifest.json').read_text(encoding='utf-8'))
sources = json.loads((OUT / 'sources.json').read_text(encoding='utf-8'))
profiles = [
    ('AbramsCannon', .94, .88, 11101, 'Heavy tank cannon pressure blast, deep rolling concussion and steel breech resonance'),
    ('AbramsCoax', .21, .80, 11102, 'Crisp coaxial rifle-caliber crack with a quick receiver cycle and short ringing tail'),
    ('AbramsRemote', .32, .83, 11103, 'Deep remote heavy-machine-gun punch, sharp muzzle snap and dense metallic receiver impact'),
]
for name, duration, peak, seed, description in profiles:
    rng = random.Random(seed)
    samples = []
    low = 0.
    for i in range(round(SR * duration)):
        t = i / SR
        noise = rng.uniform(-1, 1)
        low += .055 * (noise - low)
        if name == 'AbramsCannon':
            value = (noise * .42 + low * 2.1) * math.exp(-t * 15)
            value += math.sin(math.tau * (56*t - 15*t*t)) * .92 * math.exp(-t * 7.5)
            value += math.sin(math.tau * 119*t) * .33 * math.exp(-t * 12)
            value += low * .55 * math.exp(-t * 3.7)
            if t > .045:
                value += math.sin(math.tau * 740*(t-.045)) * .14 * math.exp(-(t-.045) * 38)
        elif name == 'AbramsCoax':
            value = (noise * .75 + low * .6) * math.exp(-t * 42)
            value += math.sin(math.tau * (225*t - 180*t*t)) * .35 * math.exp(-t * 40)
            value += math.sin(math.tau * 2700*t) * .17 * math.exp(-t * 70)
            if t > .014:
                value += noise * .14 * math.exp(-(t-.014) * 100)
        else:
            value = (noise * .48 + low * 1.1) * math.exp(-t * 28)
            value += math.sin(math.tau * (115*t - 75*t*t)) * .68 * math.exp(-t * 25)
            value += math.sin(math.tau * 1510*t) * .13 * math.exp(-t * 49)
            if t > .025:
                value += (noise * .14 + low * .6) * math.exp(-(t-.025) * 70)
        samples.append(value * min(1, t/.0007) * min(1, (duration-t)/.025))
    maximum = max(map(abs, samples))
    samples = [v * peak/maximum for v in samples]
    pcm = array.array('h', (round(v*32767) for v in samples))
    if sys.byteorder != 'little':
        pcm.byteswap()
    file = OUT / (name + '.wav')
    with wave.open(str(file), 'wb') as output:
        output.setparams((1, 2, SR, 0, 'NONE', 'not compressed'))
        output.writeframes(pcm.tobytes())
    profile = {'file':file.name,'character':description,'source':{'kind':'original-synthesis','generator':'tools/make-tank-audio.py','seed':seed,'method':'Layered deterministic filtered pressure noise, low-frequency oscillators and distinct mechanical resonances'}}
    manifest['weapons'][name] = profile
    sources['weapons'][name] = profile
    manifest['assets'][name] = {**profile,'duration':duration,'peak':peak,'rms':round(math.sqrt(sum(v*v for v in samples)/len(samples)),4),'sha256':hashlib.sha256(file.read_bytes()).hexdigest()}
manifest['files'] = sorted(p.name for p in OUT.glob('*.wav'))
manifest.setdefault('rebuild', {})['tank'] = 'python tools/make-tank-audio.py'
(OUT/'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
(OUT/'sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2), encoding='utf-8')
print('Created Abrams main/coax/remote original reports;', len(manifest['files']), 'WAV files')
