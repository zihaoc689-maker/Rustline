"""Deterministic foley and explicit fallback gun synthesis.

Gun reports combine muzzle crack, descending body resonance, low pressure,
action/bolt transients, and reflected tail. Normal builds then import verified
original SWF firearm reports; --synthetic-only keeps this fallback sound set.
"""
from pathlib import Path
import wave, math, random, array, json, hashlib, argparse, subprocess, sys

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'audio'
OUT.mkdir(parents=True, exist_ok=True)
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--synthetic-only',action='store_true',help='Explicitly generate only the synthesized fallback reports')
parser.add_argument('--source',type=Path,default=ROOT.parent/'597069_PreloaderAnimsDefault_v35.swf')
parser.add_argument('--ffmpeg',type=Path,default=Path('ffmpeg.exe'))
args=parser.parse_args()
if not args.synthetic_only:
    if not args.source.is_file():parser.error('Provide --source with the original v35 SWF, or explicitly choose --synthetic-only')
    if not args.ffmpeg.is_file():parser.error('Provide --ffmpeg with a local decoder, or explicitly choose --synthetic-only')
SR = 44100
TAU = math.tau
metadata = {}

def wav(name, duration, fn, peak=.84):
    rng = random.Random(name)
    values = []
    low = 0.0
    for i in range(round(duration * SR)):
        t = i / SR
        noise = rng.uniform(-1, 1)
        low = low * .86 + noise * .14
        edge = min(1, t / .00065, (duration - t) / .005)
        values.append(math.tanh(fn(t, noise, low)) * max(0, edge))
    ceiling = max(abs(v) for v in values) or 1
    samples = array.array('h', (round(v / ceiling * peak * 32767) for v in values))
    path = OUT / (name + '.wav')
    with wave.open(str(path), 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(samples.tobytes())
    metadata[name] = {
        'file': path.name, 'duration': duration, 'peak': round(peak, 3),
        'rms': round(math.sqrt(sum((s / 32768) ** 2 for s in samples) / len(samples)), 4),
        'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
    }

def decay(t, duration):
    return math.exp(-t / duration) if t >= 0 else 0

def pulse(t, delay, frequency, length, strength, noise):
    age = t - delay
    if age < 0:
        return 0
    return (math.sin(TAU * frequency * age) * .58 + noise * .42) * decay(age, length) * strength

PROFILES = {
    'AK': dict(length=.27, pitch=151, sweep=120, body=.89, body_decay=.041, crack=.66, crack_decay=.0055, bass=.32, bass_hz=72, tail=.27, tail_decay=.070, bolt=.27, bolt_at=.050, bolt_hz=1900, echo=.072, style='dry sharp crack, gritty steel action'),
    'Abakan': dict(length=.23, pitch=195, sweep=180, body=.72, body_decay=.030, crack=.80, crack_decay=.0038, bass=.22, bass_hz=84, tail=.20, tail_decay=.049, bolt=.40, bolt_at=.037, bolt_hz=2650, echo=.058, style='tight high crack with a crisp double action click'),
    'VAL': dict(length=.19, pitch=234, sweep=90, body=.47, body_decay=.027, crack=.07, crack_decay=.0025, bass=.35, bass_hz=104, tail=.07, tail_decay=.025, bolt=.25, bolt_at=.029, bolt_hz=2600, echo=.041, peak=.64, style='suppressed air thump with audible bolt'),
    'M7': dict(length=.34, pitch=113, sweep=95, body=1.03, body_decay=.052, crack=.78, crack_decay=.006, bass=.49, bass_hz=57, tail=.37, tail_decay=.086, bolt=.24, bolt_at=.070, bolt_hz=1350, echo=.093, style='weighty battle-rifle report, deep chesty decay'),
    'M240': dict(length=.30, pitch=99, sweep=90, body=1.08, body_decay=.042, crack=.86, crack_decay=.0048, bass=.53, bass_hz=63, tail=.37, tail_decay=.068, bolt=.42, bolt_at=.044, bolt_hz=2100, echo=.075, style='punchy machine-gun bark with metallic belt rattle'),
    'Uboyneg': dict(length=.48, pitch=69, sweep=45, body=1.15, body_decay=.084, crack=.75, crack_decay=.008, bass=.68, bass_hz=39, tail=.52, tail_decay=.110, bolt=.35, bolt_at=.112, bolt_hz=970, echo=.120, style='heavy hollow boom with long low resonance'),
    'DoubleBarrel': dict(length=.52, pitch=58, sweep=36, body=1.18, body_decay=.074, crack=1.04, crack_decay=.010, bass=.69, bass_hz=37, tail=.65, tail_decay=.105, bolt=.24, bolt_at=.084, bolt_hz=730, echo=.108, style='wide double pressure blast, rough shotgun tail'),
    'Toz': dict(length=.43, pitch=86, sweep=70, body=.98, body_decay=.060, crack=.95, crack_decay=.008, bass=.56, bass_hz=46, tail=.43, tail_decay=.086, bolt=.30, bolt_at=.098, bolt_hz=1150, echo=.088, style='single sharp hunting-shotgun blast, wooden low knock'),
    'Varlet': dict(length=.16, pitch=272, sweep=225, body=.61, body_decay=.023, crack=.51, crack_decay=.0032, bass=.22, bass_hz=123, tail=.16, tail_decay=.034, bolt=.31, bolt_at=.026, bolt_hz=3200, echo=.045, style='short bright SMG snap with light fast action'),
    'RiotSMG': dict(length=.20, pitch=178, sweep=130, body=.78, body_decay=.028, crack=.53, crack_decay=.004, bass=.30, bass_hz=90, tail=.23, tail_decay=.046, bolt=.37, bolt_at=.033, bolt_hz=1700, echo=.054, style='boxy shield-SMG thud and resonant receiver clack'),
    'USAS12': dict(length=.37, pitch=109, sweep=90, body=1.02, body_decay=.049, crack=.94, crack_decay=.009, bass=.59, bass_hz=51, tail=.48, tail_decay=.077, bolt=.45, bolt_at=.055, bolt_hz=1460, echo=.080, style='forceful automatic-shotgun blast, chunky cycling action'),
    'PK': dict(length=.36, pitch=79, sweep=60, body=1.13, body_decay=.060, crack=.90, crack_decay=.0068, bass=.60, bass_hz=46, tail=.44, tail_decay=.085, bolt=.43, bolt_at=.060, bolt_hz=1520, echo=.093, style='deep fixed-gun hammer with heavy receiver ring'),
}

def make_gun(name, p):
    def signal(t, noise, low):
        high = noise - low
        body = math.sin(TAU * (p['pitch'] * t - p['sweep'] * t * t)) * p['body'] * decay(t, p['body_decay'])
        body += math.sin(TAU * (p['pitch'] * 1.73 * t)) * p['body'] * .19 * decay(t, p['body_decay'] * .72)
        crack = high * p['crack'] * decay(t, p['crack_decay'])
        bass = math.sin(TAU * p['bass_hz'] * t) * p['bass'] * decay(t, p['body_decay'] * 1.2)
        tail = low * p['tail'] * decay(t, p['tail_decay'])
        action = pulse(t, p['bolt_at'], p['bolt_hz'], .0045, p['bolt'], high)
        echo = pulse(t, p['echo'], p['pitch'] * .8, p['tail_decay'] * .55, .12, low)
        if name == 'Abakan':
            action += pulse(t, .048, 3300, .003, .23, high)
        elif name == 'M240':
            action += pulse(t, .067, 2940, .006, .20, high) + pulse(t, .089, 1720, .004, .10, high)
        elif name == 'DoubleBarrel':
            crack += pulse(t, .0038, 92, .017, .41, high)
        elif name == 'VAL':
            crack += low * .30 * decay(t, .013)
        elif name == 'PK':
            action += pulse(t, .084, 2270, .012, .16, high)
        elif name == 'Toz':
            action += pulse(t, .127, 340, .014, .14, low)
        return body + crack + bass + tail + action + echo
    wav(name, p['length'], signal, p.get('peak', .84))

for name, profile in PROFILES.items():
    make_gun(name, profile)
    metadata[name]['character'] = profile['style']

wav('melee', .22, lambda t,n,l:l*.9*math.sin(math.pi*t/.22)*math.exp(-t*8)+math.sin(TAU*(550*t-650*t*t))*.2*math.exp(-t*17), .65)
wav('hit', .14, lambda t,n,l:(l*.7+math.sin(TAU*110*t)*.3)*math.exp(-t*35), .60)
wav('explosion', 1.05, lambda t,n,l:(l*.9+math.sin(TAU*(48*t-12*t*t))*.36)*math.exp(-t*5), .88)
reload_profiles={'magazine':(2100,1300,3400),'break':(850,1700,1100),'belt':(670,2400,1250),'drum':(1150,760,2600),'single':(2400,1800,3300)}
def reload_foley(t,n,l,frequencies):
    total=0
    for index,frequency in enumerate(frequencies):
        age=t-index*.25
        if 0<=age<.24:
            envelope=min(1,age/.0015)*math.exp(-age*(27 if index==1 else 39))
            total+=(math.sin(TAU*frequency*age)*.28+n*.58+l*.9)*envelope
            if index==1:total+=math.sin(TAU*145*age)*.14*math.exp(-age*25)
    return total
for style,frequencies in reload_profiles.items():wav('reload_'+style,.75,lambda t,n,l,f=frequencies:reload_foley(t,n,l,f),.68)
wav('grenade', .18, lambda t,n,l:n*.3*math.exp(-t*26)+math.sin(TAU*630*t)*.15*math.exp(-t*45), .48)
wav('victory', 1.35, lambda t,n,l:(.17 if math.sin(TAU*([261.63,329.63,392,523.25,659.25,523.25][min(5,int(t*4.5))])*t)>0 else -.17)*(.9-(t%.222)*2)*math.exp(-t*.7), .40)
wav('vehicle', .9, lambda t,n,l:(math.sin(TAU*60*t)*.16+l*.35)*min(1,t*9)*math.exp(-t*1.6), .50)
wav('menu', .1, lambda t,n,l:(.18 if math.sin(TAU*740*t)>0 else -.18)*math.exp(-t*25), .28)
manifest = {
    'origin': 'Original deterministic layered mathematical synthesis; no recordings or external samples',
    'sampleRate': SR,
    'mix': 'Every shot owns an independent Web Audio source; spatial gain and master compressor prevent overload.',
    'weapons': {name: {'file': name+'.wav', 'character': profile['style']} for name,profile in PROFILES.items()},
    'files': [p.name for p in sorted(OUT.glob('*.wav'))],
    'assets': metadata,
}
for removed in ['heal','death','reload']:
    if (OUT/(removed+'.wav')).exists():(OUT/(removed+'.wav')).unlink()
manifest['files']=[p.name for p in sorted(OUT.glob('*.wav'))]
manifest['silentEvents']=['heal','revive','death']
manifest['reloads']={name:{'file':'reload_'+('belt' if name in ['M240','PK'] else 'break' if name in ['DoubleBarrel','Toz'] else 'single' if name=='Uboyneg' else 'drum' if name=='USAS12' else 'magazine')+'.wav','phaseFractions':[0,.48,.82],'method':'Original mechanical foley; separate phases scheduled within the actual reload duration'} for name in PROFILES}
(OUT/'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
print(f'Created {len(manifest["files"])} original WAV effects / {len(PROFILES)} distinct gun reports at {SR} Hz')
if not args.synthetic_only:
    subprocess.run([sys.executable,str(ROOT/'tools'/'import-original-audio.py'),'--source',str(args.source),'--ffmpeg',str(args.ffmpeg)],check=True)
else:
    (OUT/'sources.json').write_text(json.dumps({'origin':manifest['origin'],'silentEvents':manifest['silentEvents'],
        'weapons':manifest['weapons']},ensure_ascii=False,indent=2),encoding='utf8')
subprocess.run([sys.executable,str(ROOT/'tools'/'make-support-audio.py')],check=True)
subprocess.run([sys.executable,str(ROOT/'tools'/'make-bradley-audio.py')],check=True)
subprocess.run([sys.executable,str(ROOT/'tools'/'make-tank-audio.py')],check=True)
subprocess.run([sys.executable,str(ROOT/'tools'/'make-tracks-audio.py')],check=True)
if not args.synthetic_only:
    subprocess.run([sys.executable,str(ROOT/'tools'/'import-original-reloads.py'),'--source',str(args.source),'--ffmpeg',str(args.ffmpeg)],check=True)
subprocess.run([sys.executable,str(ROOT/'tools'/'make-a10-audio.py')],check=True)
