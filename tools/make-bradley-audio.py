"""Original deterministic game cannon and heavy-machine-gun reports."""
from pathlib import Path
import array, hashlib, json, math, random, sys, wave

OUT=Path(__file__).resolve().parents[1]/'assets'/'audio'
SR=44100
manifest=json.loads((OUT/'manifest.json').read_text(encoding='utf-8'))
sources=json.loads((OUT/'sources.json').read_text(encoding='utf-8'))
for name,duration,peak,seed in [('BradleyCannon',.58,.86,1801),('BradleyHMG',.24,.78,1802)]:
    rng=random.Random(seed);samples=[];low=0.
    for i in range(round(SR*duration)):
        t=i/SR;n=rng.uniform(-1,1);low+=.075*(n-low)
        if name=='BradleyCannon':
            value=(n*.30+low*1.6)*math.exp(-t*17)
            value+=math.sin(math.tau*(74*t-33*t*t))*.7*math.exp(-t*13)
            value+=math.sin(math.tau*280*t)*.16*math.exp(-t*25)
            value+=(n*.1+low*.3)*math.exp(-t*5)
            if t>.035:value+=math.sin(math.tau*1060*(t-.035))*.13*math.exp(-(t-.035)*45)
        else:
            value=(n*.55+low*.9)*math.exp(-t*32)
            value+=math.sin(math.tau*(145*t-100*t*t))*.44*math.exp(-t*34)
            value+=math.sin(math.tau*1950*t)*.13*math.exp(-t*46)
            if t>.019:value+=n*.19*math.exp(-(t-.019)*90)
        samples.append(value*min(1,t/.0007)*min(1,(duration-t)/.022))
    maximum=max(map(abs,samples));samples=[v*peak/maximum for v in samples]
    pcm=array.array('h',(round(v*32767) for v in samples))
    if sys.byteorder!='little':pcm.byteswap()
    path=OUT/(name+'.wav')
    with wave.open(str(path),'wb') as output:
        output.setparams((1,2,SR,0,'NONE','not compressed'));output.writeframes(pcm.tobytes())
    description=('Deep autocannon pressure punch, metallic chamber strike and low trailing concussion' if name=='BradleyCannon' else 'Hard heavy-machine-gun crack, dense receiver thump and short metallic action')
    profile={'file':path.name,'character':description,'source':{'kind':'original-synthesis','generator':'tools/make-bradley-audio.py','seed':seed,'method':'Layered deterministic filtered pressure noise, bass oscillator and mechanical resonances'}}
    manifest['weapons'][name]=profile;sources['weapons'][name]=profile
    manifest['assets'][name]={**profile,'duration':duration,'peak':peak,'rms':round(math.sqrt(sum(v*v for v in samples)/len(samples)),4),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
manifest['files']=sorted(p.name for p in OUT.glob('*.wav'))
manifest.setdefault('rebuild',{})['bradley']='python tools/make-bradley-audio.py'
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
(OUT/'sources.json').write_text(json.dumps(sources,ensure_ascii=False,indent=2),encoding='utf-8')
print('Created Bradley cannon/HMG original reports;',len(manifest['files']),'WAV files')
