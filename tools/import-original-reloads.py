"""Import the original game's per-action reload cues without changing timbre.

The source SWF is read-only. DefineSound/ExportAssets are resolved by the
existing importer. Only decoder padding removal, 44.1 kHz mono PCM conversion,
uniform peak normalization and 0.7 ms edge fades are applied: no pitch, filter,
synthetic mechanical layers, or time stretching.
"""
from pathlib import Path
import argparse, array, hashlib, importlib.util, json, math, wave

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/audio'
SR = 44100
spec = importlib.util.spec_from_file_location('legacy_audio', ROOT/'tools/import-original-audio.py')
legacy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(legacy)

def timeline(start, end, frames):
    return [dict(cue=cue, sample='legacy_reload_'+cue, frame=frame,
                 phase=(frame-start)/(end-start+1)) for frame, cue in frames]

AK = [(69,'ak_out'), (86,'ak_put'), (98,'ak_slide')]
VAL = [(69,'val_out'), (86,'val_put'), (98,'val_slide')]
SMG = [(69,'open'), (83,'input'), (88,'click'), (95,'ak_slide')]
SHOTGUN = [(72,'toz_reload1'), (94,'toz_reload2'), (114,'toz_reload2'), (128,'toz_reload3')]
BELT = [(718,'open'), (750,'input'), (757,'w1300_open'), (764,'shell'), (779,'w1300_close'), (788,'empty')]

def profile(start, end, frames, evidence, cover=None, **extra):
    result = dict(sequence=timeline(start,end,frames), originalFrames=[start,end],
                  sourceKind='legacy-swf', mappingEvidence=evidence, **extra)
    if cover:
        a,b,frames2=cover
        result.update(coverSequence=timeline(a,b,frames2), originalCoverFrames=[a,b])
    return result

PROFILES = {}
for name in ['AK','Abakan','USAS12']:
    PROFILES[name] = profile(64,109,AK,
        f'{name}.sounds at 69/86/98: ak_out/ak_put/ak_slide; AK.anims.reload=64..109; USAS12 copies AK reload sounds',
        (353,406,[(362,'ak_out'),(379,'ak_put'),(391,'ak_slide')]))
for name in ['VAL','M7']:
    PROFILES[name] = profile(64,109,VAL,
        f'{name}.sounds at 69/86/98: val_out/val_put/val_slide; reload inherits AK 64..109',
        (353,406,[(362,'val_out'),(379,'val_put'),(391,'val_slide')]))
for name in ['Varlet','RiotSMG']:
    PROFILES[name] = profile(64,101,SMG,
        f'{name}.sounds at 69/83/88/95: open/input/click/ak_slide; reload=64..101',
        (353,390,[(357,'open'),(373,'input'),(377,'click'),(383,'ak_slide')]))
for name in ['DoubleBarrel','Toz']:
    PROFILES[name] = profile(66,135,SHOTGUN,
        'DoubleBarrel.sounds at 72/94/114/128: toz_reload1/2/2/3; Toz copies DoubleBarrel sounds and reload animation',
        (353,420,[(354,'toz_reload1'),(375,'toz_reload2'),(400,'toz_reload2'),(413,'toz_reload3')]))
PROFILES['Uboyneg'] = profile(66,143,[(84,'w1300'),(106,'w1300'),(129,'w1300')],
    'Uboyneg reload1=66..96, reload2=97..119 (loop for each intermediate round), reload3=120..143; w1300 at 84/106/129; cover at 367/387/407',
    perRound=True, stages=[dict(start=66,end=96,cueFrame=84),dict(start=97,end=119,cueFrame=106),dict(start=120,end=143,cueFrame=129)],
    coverStages=[dict(start=353,end=378,cueFrame=367),dict(start=379,end=398,cueFrame=387),dict(start=399,end=425,cueFrame=407)])
for name in ['M240','PK','Gatling']:
    PROFILES[name] = profile(698,806,BELT,
        'Man.sounds at 718/750/757/764/779/788: open/input/w1300_open/shell/w1300_close/empty; PK reloadgun=698..806; M240 explicitly uses these frames and clears AK-specific sounds',
        adaptation='New Gatling has no original counterpart; reuses original M240/PK belt reload' if name=='Gatling' else None)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,default=ROOT.parent/'597069_PreloaderAnimsDefault_v35.swf')
    parser.add_argument('--ffmpeg',type=Path,default=Path('ffmpeg.exe'))
    args=parser.parse_args()
    raw,sounds=legacy.extract_sounds(args.source)
    swf_hash=hashlib.sha256(raw).hexdigest()
    if swf_hash!='60966a039940649a400d1c3c3fea30aacd0c0eb6eff6b6ee6fbcc29ba4f502ed':
        raise ValueError('Expected the verified user v35 SWF')
    temp=ROOT.parent/'_build/rustline-original-reloads';temp.mkdir(parents=True,exist_ok=True)
    manifest_path=OUT/'manifest.json'
    manifest=json.loads(manifest_path.read_text(encoding='utf8'))
    manifest['origin']='Firearm reports and reload cues imported from the verified user v35 SWF; support reports, vehicle/aircraft loops and other effects are original mathematical synthesis'
    cues=sorted({entry['cue'] for p in PROFILES.values() for entry in p['sequence']})
    for cue in cues:
        values,source_hash=legacy.decode(cue,sounds[cue],temp,args.ffmpeg)
        level=max(map(abs,values)) or 1
        first=next((i for i,v in enumerate(values) if abs(v)>=level*.012),0)
        last=next((len(values)-i for i,v in enumerate(reversed(values)) if abs(v)>=level*.006),len(values))
        original_length=len(values)
        begin=max(0,first-round(SR*.001)); end=min(original_length,last+round(SR*.02))
        values=values[begin:end]
        edge=round(SR*.0007)
        normalized=[v/level*.82*min(1,i/edge,(len(values)-1-i)/edge) for i,v in enumerate(values)]
        pcm=array.array('h',(round(v*32767) for v in normalized))
        name='legacy_reload_'+cue;path=OUT/(name+'.wav')
        with wave.open(str(path),'wb') as output:
            output.setparams((1,2,SR,0,'NONE','not compressed'));output.writeframes(pcm.tobytes())
        manifest['assets'][name]=dict(file=path.name,duration=round(len(pcm)/SR,6),peak=round(max(map(abs,pcm))/32768,4),
            rms=round(math.sqrt(sum((v/32768)**2 for v in pcm)/len(pcm)),4),sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
            source=dict(kind='legacy-swf-reload',linkage=cue,characterId=sounds[cue]['id'],sourceCodec=sounds[cue]['format'],sourceAudioSHA256=source_hash,
                sourceSWFSHA256=swf_hash,mappingEvidence='Original ActionScript weapon.sounds / Man.sounds; see reloads per-weapon frame tables',
                processing=dict(decoderPaddingRemovedSeconds=round(begin/SR,6),silentTailRemovedSeconds=round((original_length-end)/SR,6),sampleRate=SR,channels=1,normalizedPeak=.82,edgeFadeSeconds=.0007,pitchChange=False,filter=False,timeStretch=False)))
        print(cue,manifest['assets'][name]['duration'],manifest['assets'][name]['peak'])
    for obsolete in ['reload_single','reload_break','reload_magazine','reload_belt','reload_drum']:
        path=OUT/(obsolete+'.wav')
        if path.exists():path.unlink()
        manifest['assets'].pop(obsolete,None)
    manifest['reloads']=PROFILES
    manifest['reloadSource']=dict(file=args.source.name,sha256=swf_hash,readOnly=True,runtimeDependency=False,method='DefineSound matched by ExportAssets linkage; original cue order and animation-frame timing')
    manifest.setdefault('rebuild',{})['reloads']='python tools/import-original-reloads.py --source <v35.swf> --ffmpeg <ffmpeg.exe>'
    manifest['files']=sorted(p.name for p in OUT.glob('*.wav'))
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
    sources_path=OUT/'sources.json';sources=json.loads(sources_path.read_text(encoding='utf8'))
    sources['reloads']=PROFILES;sources['reloadSource']=manifest['reloadSource']
    sources_path.write_text(json.dumps(sources,ensure_ascii=False,indent=2),encoding='utf8')
    print('Imported',len(cues),'original reload cues;',len(manifest['files']),'WAV files')

if __name__=='__main__':main()
