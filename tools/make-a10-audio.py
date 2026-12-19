"""Original deterministic PCM for the pixel A-10: GAU-8 report, rocket, twin jets."""
from pathlib import Path
import array, hashlib, json, math, random, wave

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/audio'
SR=44100
manifest_path=OUT/'manifest.json'
manifest=json.loads(manifest_path.read_text(encoding='utf8'))

def save(name,values,peak,character,loop=False):
    ceiling=max(map(abs,values)) or 1
    samples=array.array('h',(round(v/ceiling*peak*32767) for v in values))
    path=OUT/(name+'.wav')
    with wave.open(str(path),'wb') as output:
        output.setparams((1,2,SR,0,'NONE','not compressed'));output.writeframes(samples.tobytes())
    source=dict(kind='original-synthesis',generator='tools/make-a10-audio.py',seed=11411 if loop else 11410,
                method='Deterministic pressure-noise and jet-harmonic synthesis, no external recording')
    item=dict(file=path.name,character=character,source=source)
    manifest['assets'][name]=dict(**item,duration=len(samples)/SR,peak=peak,
        rms=round(math.sqrt(sum((s/32768)**2 for s in samples)/len(samples)),4),
        sha256=hashlib.sha256(path.read_bytes()).hexdigest(),**({'loop':True} if loop else {}))
    return item

rng=random.Random(11410)
for name,length,peak in [('A10_GAU8',.18,.8),('A10_Rocket',.65,.84)]:
    values=[];low=0
    for i in range(round(length*SR)):
        t=i/SR;noise=rng.uniform(-1,1);low+=.14*(noise-low)
        edge=max(0,min(1,t/.0008,(length-t)/.012))
        if name=='A10_GAU8':
            pressure=(noise*.37+low*1.65)*math.exp(-t*37)
            body=math.sin(math.tau*(92*t-75*t*t))*.62*math.exp(-t*30)
            metallic=(math.sin(math.tau*1380*t)*.13+math.sin(math.tau*690*t)*.17)*math.exp(-t*42)
            signal=pressure+body+metallic+low*.2*math.exp(-t*12)
        else:
            launch=(low*.8+noise*.19)*math.exp(-t*20)+math.sin(math.tau*(61*t-22*t*t))*.38*math.exp(-t*15)
            motor=(noise*.07+low*.5+math.sin(math.tau*(690*t-140*t*t))*.1)*math.exp(-t*5)*min(1,t/.015)
            signal=launch+motor
        values.append(signal*edge)
    item=save(name,values,peak,'Short heavy seven-barrel rotary-cannon pressure report' if name=='A10_GAU8' else 'Rocket ignition thump and descending motor rush')
    manifest['weapons'][name]=item

# An exactly periodic twin-jet texture. Integer cycles in 1.6s preserve both
# waveform and slope at the wrap; amplitude stays continuous without a gap.
length=1.6;count=round(length*SR);rng=random.Random(11411)
partials=[(k,rng.uniform(.006,.025),rng.uniform(0,math.tau)) for k in range(180,1200,23)]
values=[]
for i in range(count):
    phase=i/count
    body=math.sin(math.tau*96*phase)*.24+math.sin(math.tau*144*phase)*.16
    whine=math.sin(math.tau*910*phase)*.08+math.sin(math.tau*1040*phase)*.055
    air=sum(math.sin(math.tau*k*phase+p)*amp for k,amp,p in partials)
    values.append((body+whine+air)*(.91+.09*math.cos(math.tau*2*phase)))
base=values[0];values=[v-base*math.cos(math.tau*17*i/count) for i,v in enumerate(values)]
engine=save('A10_Engine',values,.55,'Continuous paired turbofan rumble and turbine whine',True)
manifest.setdefault('vehicleLoops',{})['A10']=dict(**engine,loop=True,duration=length)
manifest.setdefault('rebuild',{})['a10']='python tools/make-a10-audio.py'
manifest['files']=sorted(p.name for p in OUT.glob('*.wav'))
manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
sources_path=OUT/'sources.json';sources=json.loads(sources_path.read_text(encoding='utf8'))
for name in ['A10_GAU8','A10_Rocket']:sources['weapons'][name]=manifest['weapons'][name]
sources.setdefault('vehicleLoops',{})['A10']=manifest['vehicleLoops']['A10']
sources_path.write_text(json.dumps(sources,ensure_ascii=False,indent=2),encoding='utf8')
print('Created A10_GAU8/A10_Rocket/A10_Engine;',len(manifest['files']),'WAV files')
