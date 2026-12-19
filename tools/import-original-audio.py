"""Read-only SWF sound import, using ExportAssets names and documented AS cues.

Run after make-audio.py. Requires a local ffmpeg for MP3 decoding only; the game
ships ordinary mono PCM WAV files and never opens a SWF at runtime.
"""
from pathlib import Path
import argparse, array, hashlib, json, math, struct, subprocess, wave, zlib

ROOT=Path(__file__).resolve().parents[1]
WORKSPACE=ROOT.parent
OUT=ROOT/'assets'/'audio'
SR=44100

# Names are resolved from ExportAssets, never guessed from character ID order.
# Evidence: analysis_v33/unpacked/scripts/frame_1/DoAction.as weapon sounds tables
# and firePKFrame. The v35 source keeps those linkage names.
PROFILES={
    'AK':dict(cue='ak_1',speed=1.0,length=.43,cutoff=12000,body=0,peak=.82,
        character='Original AK crack and gritty receiver, compact reflected tail',evidence='AK.sounds[58] = ["ak_1","ak_2","ak_3"]'),
    'Abakan':dict(cue='ak_3',speed=1.23,length=.29,cutoff=14500,body=0,peak=.81,click=.045,
        character='Dry high Abakan snap, shortened tail and a crisp mechanical click',evidence='Abakan.sounds[58] = ["ak_1","ak_2","ak_3"]'),
    'VAL':dict(cue='val_1',speed=1.02,length=.34,cutoff=2800,body=0,peak=.64,
        character='Suppressed original VAL air thump, low treble and short soft tail',evidence='VAL.sounds[58] = ["val_1","val_2"]'),
    'M7':dict(cue='m7_shoot',speed=1.0,length=.46,cutoff=12500,body=0,peak=.84,
        character='Original M7 full battle-rifle pressure crack with a broad metallic tail',evidence='M7.sounds[58] = "m7_shoot"'),
    'M240':dict(cue='m240_shoot',speed=1.0,length=.39,cutoff=13500,body=0,peak=.85,
        character='Original v35 M240 single-shot bark with its own metallic cycling body',evidence='M240.sounds[58] = "m240_shoot"'),
    'Uboyneg':dict(cue='toz_shoot',speed=.76,length=.65,cutoff=6500,body=.20,bodyHz=51,peak=.85,
        character='Heavy hollow Uboyneg boom, down-pitched shared source with low resonance',evidence='Uboyneg.sounds[58] = "toz_shoot"'),
    'DoubleBarrel':dict(cue='toz_shoot',speed=.91,length=.54,cutoff=10000,body=.10,bodyHz=73,peak=.85,
        character='Broad rough double-barrel pressure blast, one report with a long low tail',evidence='DoubleBarrel.sounds[58] = "toz_shoot"'),
    'Toz':dict(cue='toz_shoot',speed=1.13,length=.37,cutoff=15000,body=0,peak=.82,
        character='Brighter short TOZ hunting-shotgun crack, clipped wooden sounding decay',evidence='Toz.sounds copies DoubleBarrel.sounds; Toz.sounds[1079] = "toz_shoot"'),
    'Varlet':dict(cue='MP40',speed=1.04,length=.31,cutoff=12000,body=0,peak=.79,
        character='Original MP40 based Varlet report, a fast sharp submachine-gun pop',evidence='Varlet.sounds[58] = "MP40"'),
    'RiotSMG':dict(cue='riot_smg_shoot',speed=1.0,length=.34,cutoff=11000,body=0,peak=.81,
        character='Original shield-SMG sample, boxy receiver thud and sharp short action',evidence='RiotSMG.sounds[58] = "riot_smg_shoot"'),
    'USAS12':dict(cue='usas12_shoot',speed=1.0,length=.58,cutoff=13000,body=0,peak=.85,
        character='Original USAS12 coarse automatic-shotgun blast with a heavy cycling tail',evidence='USAS12.sounds[1067] = "usas12_shoot"; playWeaponShot uses usas12_shoot'),
    'PK':dict(cue='groza',speed=.98,length=.46,cutoff=10500,body=0,peak=.86,
        character='Original fixed PK groza hammer report with a deep grainy pressure tail',evidence='firePKFrame calls game_sounds.groza.start(0,0)'),
}

def extract_sounds(path):
    raw=path.read_bytes()
    if raw[:3]==b'CWS': data=zlib.decompress(raw[8:])
    elif raw[:3]==b'FWS': data=raw[8:]
    else: raise ValueError('Expected a CWS or FWS source SWF')
    rect_bits=data[0]>>3
    offset=(5+4*rect_bits+7)//8+4
    sounds={};exports={}
    while offset<len(data):
        header=struct.unpack_from('<H',data,offset)[0];offset+=2
        tag,length=header>>6,header&63
        if length==63:length=struct.unpack_from('<I',data,offset)[0];offset+=4
        body=data[offset:offset+length];offset+=length
        if tag==14:
            sound_id=struct.unpack_from('<H',body)[0];flags=body[2]
            sounds[sound_id]={'format':flags>>4,'rate':[5512,11025,22050,44100][(flags>>2)&3],
                'channels':1+(flags&1),'bits':16 if flags&2 else 8,
                'sampleCount':struct.unpack_from('<I',body,3)[0],'payload':body[7:]}
        elif tag==56:
            count=struct.unpack_from('<H',body)[0];pos=2
            for _ in range(count):
                sound_id=struct.unpack_from('<H',body,pos)[0];pos+=2
                end=body.index(0,pos);exports[body[pos:end].decode('utf8')]=sound_id;pos=end+1
    return raw,{name:{**sounds[sound_id],'id':sound_id} for name,sound_id in exports.items() if sound_id in sounds}

def decode(cue,sound,temp,ffmpeg):
    source=temp/(cue+('.mp3' if sound['format']==2 else '.wav'))
    if sound['format']==2:source.write_bytes(sound['payload'][2:]) # Flash MP3 seek field precedes the bitstream.
    elif sound['format']==3:
        with wave.open(str(source),'wb') as out:
            out.setnchannels(sound['channels']);out.setsampwidth(sound['bits']//8);out.setframerate(sound['rate']);out.writeframes(sound['payload'])
    else:raise ValueError(f'Unsupported source codec {sound["format"]} for {cue}')
    decoded=temp/(cue+'-decoded.wav')
    subprocess.run([str(ffmpeg),'-y','-v','error','-i',str(source),'-map_metadata','-1','-ac','1','-ar',str(SR),'-c:a','pcm_s16le',str(decoded)],check=True)
    with wave.open(str(decoded),'rb') as inp:
        samples=array.array('h');samples.frombytes(inp.readframes(inp.getnframes()))
    return [v/32768 for v in samples],hashlib.sha256(source.read_bytes()).hexdigest()

def prepare(values,p):
    # Drop decoder padding and original pre-roll so every shot sounds on time.
    block=round(SR*.004)
    rms=[math.sqrt(sum(v*v for v in values[i:i+block])/len(values[i:i+block])) for i in range(0,len(values),block)]
    threshold=max(rms)*.045
    onset=next((i*block for i,v in enumerate(rms) if v>=threshold),0)
    start=max(0,onset-round(SR*.001))
    values=values[start:]
    count=min(round(p['length']*SR),int((len(values)-1)/p['speed']))
    cutoff=p['cutoff'];alpha=1-math.exp(-2*math.pi*cutoff/SR);low=0;output=[]
    for i in range(count):
        position=i*p['speed'];a=int(position);fraction=position-a
        v=values[a]*(1-fraction)+values[min(a+1,len(values)-1)]*fraction
        low+=alpha*(v-low);t=i/SR
        v=low
        # Only shared legacy shotgun sources need added identity. This is a
        # decaying body resonance, never a second attack or an extra gunshot.
        if p['body']:v+=math.sin(math.tau*p['bodyHz']*t)*p['body']*math.exp(-t/.085)
        if 'click' in p and t>=p['click']:
            age=t-p['click'];v+=math.sin(math.tau*3100*age)*.16*math.exp(-age/.004)
        fade=min(1,i/(SR*.0008),(count-1-i)/(SR*.025))
        output.append(v*max(0,fade))
    peak=max(abs(v) for v in output) or 1
    pcm=array.array('h',(round(v/peak*p['peak']*32767) for v in output))
    return pcm,start/SR

def save_wave(name,pcm):
    path=OUT/(name+'.wav')
    with wave.open(str(path),'wb') as out:
        out.setnchannels(1);out.setsampwidth(2);out.setframerate(SR);out.writeframes(pcm.tobytes())
    return {'file':path.name,'duration':round(len(pcm)/SR,6),
        'peak':round(max(abs(s) for s in pcm)/32768,4),
        'rms':round(math.sqrt(sum((s/32768)**2 for s in pcm)/len(pcm)),4),
        'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--source',type=Path,default=WORKSPACE/'597069_PreloaderAnimsDefault_v35.swf')
    parser.add_argument('--ffmpeg',type=Path,default=Path('ffmpeg.exe'))
    parser.add_argument('--inspect',action='store_true')
    args=parser.parse_args();raw,sounds=extract_sounds(args.source)
    temp=WORKSPACE/'_build'/'rustline-original-audio';temp.mkdir(parents=True,exist_ok=True)
    cues=['ak_1','ak_2','ak_3','val_1','val_2','toz_shoot','MP40','m7_shoot','m240_shoot','riot_smg_shoot','usas12_shoot','groza']
    decoded={}
    for cue in cues:
        values,source_hash=decode(cue,sounds[cue],temp,args.ffmpeg)
        decoded[cue]=(values,source_hash)
        if args.inspect:
            buckets=[]
            for i in range(0,len(values),round(SR*.025)):
                part=values[i:i+round(SR*.025)];buckets.append(round(math.sqrt(sum(v*v for v in part)/len(part)),3))
            print(cue,len(values)/SR,'rms25ms',buckets)
    if args.inspect:return
    manifest_path=OUT/'manifest.json'
    manifest=json.loads(manifest_path.read_text(encoding='utf8'))
    manifest['origin']='Firearms imported from the user-provided v35 SWF using verified ActionScript cues; other effects are original mathematical synthesis'
    manifest['sourceSWF']={'file':args.source.name,'sha256':hashlib.sha256(raw).hexdigest(),
        'readOnly':True,'runtimeDependency':False,'extraction':'DefineSound matched by ExportAssets linkage names'}
    manifest['rebuild']={'synthesis':'python tools/make-audio.py','import':'python tools/import-original-audio.py --source <v35.swf> --ffmpeg <ffmpeg.exe>'}
    manifest['silentEvents']=['heal','revive','death']
    for name,p in PROFILES.items():
        values,source_hash=decoded[p['cue']];pcm,trim=prepare(values,p)
        asset=save_wave(name,pcm);asset['character']=p['character']
        processing={'preRollRemovedSeconds':round(trim,6),'playbackSpeed':p['speed'],'singleReportMaxSeconds':p['length'],
            'lowPassHz':p['cutoff'],'fadeInSeconds':.0008,'fadeOutSeconds':.025,
            'sharedSourceResonance':p['body'],'normalizedPeak':p['peak']}
        source={'kind':'legacy-swf-processed','linkage':p['cue'],'characterId':sounds[p['cue']]['id'],
            'sourceCodec':sounds[p['cue']]['format'],'sourceAudioSHA256':source_hash,
            'mappingEvidence':p['evidence'],'processing':processing}
        asset['source']=source;manifest['assets'][name]=asset
        manifest['weapons'][name]={'file':name+'.wav','character':p['character'],'source':source}
    for removed in ['heal','death','reload']:
        path=OUT/(removed+'.wav')
        if path.exists():path.unlink()
        manifest['assets'].pop(removed,None)
    manifest['files']=[p.name for p in sorted(OUT.glob('*.wav'))]
    manifest['sampleRate']=SR
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
    (OUT/'sources.json').write_text(json.dumps({'sourceSWF':manifest['sourceSWF'],'silentEvents':manifest['silentEvents'],
        'weapons':manifest['weapons'],'reloads':manifest.get('reloads',{})},ensure_ascii=False,indent=2),encoding='utf8')
    print(f'Imported {len(PROFILES)} verified per-weapon reports; {len(manifest["files"])} WAV files; heal/revive/death silent')

if __name__=='__main__':main()
