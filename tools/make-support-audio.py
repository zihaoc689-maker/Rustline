"""Deterministic original rotary-gun report for tactical support (no recordings)."""
from pathlib import Path
import array, hashlib, json, math, random, sys, wave

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'audio'
SR, DURATION = 44100, .28
rng = random.Random(1701)
samples, low = [], 0.
for i in range(round(SR * DURATION)):
    t = i / SR
    noise = rng.uniform(-1, 1)
    low += .12 * (noise-low)
    attack = min(1, t/.0008)
    pressure = (low*1.3 + noise*.28) * math.exp(-t*26)
    thump = math.sin(math.tau*(92*t-92*t*t))*.42*math.exp(-t*28)
    rotor = (math.sin(math.tau*710*t)*.13 + math.sin(math.tau*1510*t)*.06)*math.exp(-t*34)
    casing = noise*.16*math.exp(-max(0,t-.021)*90) if t >= .021 else 0
    tail = low*.14*math.exp(-t*12)
    samples.append((pressure+thump+rotor+casing+tail)*attack*min(1,(DURATION-t)/.02))
peak = max(map(abs,samples))
samples = [s*.79/peak for s in samples]
pcm = array.array('h', (round(max(-1,min(1,s))*32767) for s in samples))
if sys.byteorder != 'little': pcm.byteswap()
path = OUT/'Gatling.wav'
with wave.open(str(path),'wb') as output:
    output.setparams((1,2,SR,0,'NONE','not compressed'))
    output.writeframes(pcm.tobytes())
character = 'Low pressure rotary-cannon thump, dry metallic rotor and a compact casing rattle'
source = {'kind':'original-synthesis','generator':'tools/make-support-audio.py','seed':1701,
          'method':'Layered deterministic pressure noise, bass pulse and metallic rotor harmonics'}
profile = {'file':'Gatling.wav','character':character,'source':source}
manifest = json.loads((OUT/'manifest.json').read_text(encoding='utf-8'))
manifest['weapons']['Gatling'] = profile
manifest['assets']['Gatling'] = {**profile,'duration':DURATION,'peak':.79,
    'rms':round(math.sqrt(sum(s*s for s in samples)/len(samples)),4),
    'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
manifest['files'] = sorted(p.name for p in OUT.glob('*.wav'))
manifest['reloads']['Gatling'] = {'file':'reload_belt.wav','phaseFractions':[0,.48,.82],
    'method':'Original belt mechanism, synchronized to rotary-gun reload duration'}
manifest.setdefault('rebuild',{})['support'] = 'python tools/make-support-audio.py'
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
provenance = json.loads((OUT/'sources.json').read_text(encoding='utf-8'))
provenance['weapons']['Gatling'] = profile
provenance.setdefault('reloads',{})['Gatling'] = manifest['reloads']['Gatling']
(OUT/'sources.json').write_text(json.dumps(provenance,ensure_ascii=False,indent=2),encoding='utf-8')
print('Created original Gatling.wav; audio manifest:',len(manifest['files']),'files')
