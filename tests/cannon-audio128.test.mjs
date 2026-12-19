import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {WEAPON_AUDIO} from '../audio.js';
import {WEAPONS} from '../arsenal.js';

const base=new URL('../assets/audio/',import.meta.url);
const bytes=fs.readFileSync(new URL('AbramsCannon.wav',base));
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',base),'utf8'));
const sources=JSON.parse(fs.readFileSync(new URL('sources.json',base),'utf8'));
const samples=Float64Array.from({length:(bytes.length-44)/2},(_,i)=>bytes.readInt16LE(44+i*2)/32768);
const rate=44100;
const previous={sha256:'216caa09d48fa29d267e8e13b823fe9f423293e18cafc7a53572bc8acfa83d47',rms:.09362011131134035,attack:.27938235018942287,tail:.00838477571529882,band:.007279234309539738};
const rms=values=>Math.sqrt(values.reduce((sum,v)=>sum+v*v,0)/values.length);

test('the new original cannon report has bounded PCM headroom, a documented reproducible source, and unchanged firing balance',()=>{
 assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WAVE');
 assert.equal(bytes.readUInt16LE(20),1);assert.equal(bytes.readUInt16LE(22),1);assert.equal(bytes.readUInt32LE(24),rate);assert.equal(bytes.readUInt16LE(34),16);
 assert.equal(bytes.toString('ascii',36,40),'data');assert.equal(bytes.readUInt32LE(40),bytes.length-44);
 assert.equal(samples.length/rate,1.35);assert.equal(samples[0],0);assert.equal(samples.at(-1),0);
 let peak=0;for(const value of samples){assert.ok(Number.isFinite(value));peak=Math.max(peak,Math.abs(value));}assert.ok(peak>.8&&peak<=.88);
 const hash=crypto.createHash('sha256').update(bytes).digest('hex'),asset=manifest.assets.AbramsCannon;
 assert.equal(hash,asset.sha256);assert.notEqual(hash,previous.sha256);assert.equal(asset.previousSHA256,previous.sha256);
 assert.equal(asset.duration,1.35);assert.ok(Math.abs(asset.rms-rms(samples))<.000001);
 assert.equal(asset.source.kind,'original-synthesis');assert.equal(asset.source.generator,'tools/remake-abrams-cannon-v128.py');assert.equal(asset.source.seed,128120);
 assert.deepEqual(manifest.weapons.AbramsCannon,sources.weapons.AbramsCannon);assert.ok(manifest.rebuild.tankCannon.endsWith(asset.source.generator));
 assert.equal(WEAPON_AUDIO.AbramsCannon.gain,3.8025);
 assert.deepEqual(WEAPONS.AbramsCannon.damage,[760,960]);assert.equal(WEAPONS.AbramsCannon.rate,1/3);assert.equal(WEAPONS.AbramsCannon.explosiveRadius,260);
});

test('measured cannon attack and pressure body increase while the rolling tail decays cleanly before the next shot',()=>{
 const attack=rms(samples.subarray(0,Math.round(.08*rate))),tail=rms(samples.subarray(Math.round(.35*rate))),end=rms(samples.subarray(samples.length-Math.round(.15*rate)));
 assert.ok(rms(samples)>previous.rms*1.3&&rms(samples)<previous.rms*1.8);
 assert.ok(attack>previous.attack*1.2&&attack<.55);
 assert.ok(tail>previous.tail*2.5&&tail<.06);
 assert.ok(end<tail*.15&&end<.005,'the final fade leaves room before the three-second next shot');
 assert.ok(Math.abs(samples.reduce((sum,v)=>sum+v,0)/samples.length)<.002,'no large DC offset accompanies the low-frequency body');
});

// Independent radix-2 FFT measurement, separate from the Python synthesis and
// NumPy report. Band energy includes zero-padding compensation for PCM length.
function bandEnergy(values,low,high){
 let n=1;while(n<values.length)n*=2;const real=new Float64Array(n),imaginary=new Float64Array(n);real.set(values);
 for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){const swap=real[i];real[i]=real[j];real[j]=swap;}}
 for(let width=2;width<=n;width*=2){const angle=-2*Math.PI/width,stepR=Math.cos(angle),stepI=Math.sin(angle);for(let start=0;start<n;start+=width){let wr=1,wi=0;for(let k=0;k<width/2;k++){const first=start+k,last=first+width/2,tr=wr*real[last]-wi*imaginary[last],ti=wr*imaginary[last]+wi*real[last];real[last]=real[first]-tr;imaginary[last]=imaginary[first]-ti;real[first]+=tr;imaginary[first]+=ti;const next=wr*stepR-wi*stepI;wi=wr*stepI+wi*stepR;wr=next;}}}
 let power=0;for(let k=Math.ceil(low*n/rate);k<=Math.floor(high*n/rate);k++)power+=real[k]*real[k]+imaginary[k]*imaginary[k];return 2*power/n/values.length;
}

test('the 35–220 Hz pressure body carries more actual energy without turning the entire report into sub-bass',()=>{
 const band=bandEnergy(samples,35,220),total=rms(samples)**2,fraction=band/total;
 assert.ok(band>previous.band*1.8);
 assert.ok(fraction>.65&&fraction<.95,'low-mid concussion retains a broadband muzzle component');
 assert.ok(bandEnergy(samples,220,4000)/total>.06,'audible upper pressure remains present above the bass body');
});
