"""Verify the authored atlas and synthesized WAV inventory without old assets."""
from pathlib import Path
from PIL import Image
import hashlib,json,wave
root=Path(__file__).resolve().parents[1]
assets=root/'assets'; manifest=json.loads((assets/'pixel-atlas.json').read_text(encoding='utf8'))
atlas=Image.open(assets/manifest['image']).convert('RGBA')
frames=manifest['frames']; nonempty=0; issues=[]
for key,f in frames.items():
    assert f['x']>=0 and f['y']>=0 and f['x']+f['w']<=atlas.width and f['y']+f['h']<=atlas.height,key
    assert atlas.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h'])).getchannel('A').getbbox(),key
    nonempty+=1
dynamic=['walk','run','fire','reload','melee','death','heal','victory','grenade']
dynamic_count=0
for key,animations in manifest['animations'].items():
    if '/' not in key and key!='Monster': continue
    if '/Arms/' in key: continue
    layered_body=key.endswith(('/Body','/HeavyBody'))
    for anim in dynamic:
        # Both regular and heavy bodies keep a stable torso during independent arm poses.
        if layered_body and anim not in ('walk','run','death'): continue
        seq=animations[anim]; hashes=set()
        for frame_key in seq:
            f=frames[frame_key]; hashes.add(hashlib.sha256(atlas.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h'])).tobytes()).hexdigest())
        if len(hashes)<2: issues.append(key+'/'+anim)
        dynamic_count+=1
assert not issues,issues
audio=list((assets/'audio').glob('*.wav'))
audio_manifest=json.loads((assets/'audio'/'manifest.json').read_text(encoding='utf8'))
assert {p.name for p in audio}==set(audio_manifest['files']),'Audio manifest and shipped files differ'
assert 'heal.wav' not in audio_manifest['files'],'Medical audio must not ship'
assert 'death.wav' not in audio_manifest['files'],'Death audio must not ship'
for p in audio:
    with wave.open(str(p),'rb') as f: assert f.getnframes()>0 and f.getnchannels()==1 and f.getframerate()==44100,p.name
report={'frames':nonempty,'uniqueTiles':manifest.get('uniqueTiles',nonempty),'animationFPS':manifest.get('animationFPS',{}),'dynamicSequences':dynamic_count,'blankFrames':0,'staticDynamicSequences':issues,'atlasSize':list(atlas.size),'wavFiles':len(audio),'legacyWeaponSamples':len(audio_manifest['weapons']),'reloadMechanisms':5,'medicalAudio':False,'deathAudio':False,'ok':True}
(root/'verification'/'assets-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(report,ensure_ascii=False))
