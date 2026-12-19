import test from 'node:test';
import assert from 'node:assert/strict';
import {SupportReadyNotices,resolveSupportNoticeTeam} from '../support-notices.js';

const definitions={missile:{label:'空对地导弹'},armor:{label:'布莱德利'},tank:{label:'坦克'},a10:{label:'A-10'}};
const scene=(mode='Battle')=>({config:{mode,playerTeam:0},player:null,state:{time:0,paused:false,winner:null,support:{readyAt:[{missile:0,armor:0,tank:0,a10:0},{missile:0,armor:0,tank:0,a10:0}]}}});
const update=(tracker,game,wall=0)=>tracker.update(game,resolveSupportNoticeTeam(game),definitions,wall);

test('a positive cooldown crossing appears once, without an initial-ready notice or a duplicate after expiry',()=>{
 const n=new SupportReadyNotices(),g=scene();assert.deepEqual(update(n,g),[]);g.state.support.readyAt[0].missile=25;g.state.time=24;assert.deepEqual(update(n,g,100),[]);g.state.time=25;
 assert.equal(update(n,g,200)[0].kind,'missile');assert.equal(n.visible[0].readyAt,25);assert.equal(update(n,g,4000).length,1);assert.equal(update(n,g,5201).length,0);assert.equal(update(n,g,7000).length,0);
 g.state.support.readyAt[0].missile=50;g.state.time=50;assert.equal(update(n,g,8000).length,1);
});

test('one large simulation jump catches a newly armed deadline exactly once',()=>{
 for(const [mode,ready] of [['Battle',55],['ArmorConflict',35]]){
  const n=new SupportReadyNotices(),g=scene(mode);update(n,g);g.state.support.readyAt[0].armor=ready;g.state.time=ready+5;
  const notices=update(n,g,1000);assert.equal(notices.length,1);assert.equal(notices[0].label,'布莱德利');assert.equal(update(n,g,1100).length,1);
 }
});

test('enemy deadlines and already-ready history on a newly controlled team stay quiet',()=>{
 const n=new SupportReadyNotices(),g=scene();update(n,g);g.state.support.readyAt[1].tank=90;g.state.time=95;assert.equal(update(n,g,1000).length,0);
 g.config.playerTeam=1;assert.equal(update(n,g,1100).length,0);g.state.support.readyAt[1].tank=185;g.state.time=185;assert.equal(update(n,g,1200)[0].kind,'tank');assert.equal(n.team,1);
});

test('restart, simulation rollback and victory clear the old queue and visible notices',()=>{
 const n=new SupportReadyNotices(),g=scene();update(n,g);g.state.support.readyAt[0].missile=25;g.state.time=25;update(n,g,100);assert.equal(n.visible.length,1);
 g.state={...g.state,time:0,support:{readyAt:[{},{}]}};assert.equal(update(n,g,200).length,0);g.state.support.readyAt[0].missile=25;g.state.time=25;assert.equal(update(n,g,300).length,1);
 g.state.time=0;assert.equal(update(n,g,400).length,0);g.state.time=25;update(n,g,500);g.state.winner=0;assert.equal(update(n,g,600).length,0);
});

test('a paused simulation cannot finish cooldowns from elapsed wall time',()=>{
 const n=new SupportReadyNotices(),g=scene();update(n,g);g.state.support.readyAt[0].a10=50;g.state.paused=true;assert.equal(update(n,g,500000).length,0);g.state.paused=false;g.state.time=49.99;assert.equal(update(n,g,500100).length,0);g.state.time=50;assert.equal(update(n,g,500200)[0].kind,'a10');
});

test('four simultaneous completions show three then preserve the remaining reminder for the next slot',()=>{
 const n=new SupportReadyNotices(),g=scene();update(n,g);for(const kind of Object.keys(definitions))g.state.support.readyAt[0][kind]=25;g.state.time=25;assert.equal(update(n,g,100).length,3);assert.equal(n.pending.length,1);assert.equal(update(n,g,5101).length,1);assert.equal(n.visible[0].kind,'a10');assert.equal(n.pending.length,0);
});

test('unaffiliated spectators stay quiet; death and Tab preserve the selected side, and takeover starts fresh',()=>{
 const n=new SupportReadyNotices(),g=scene();g.config.playerTeam=-1;update(n,g);g.state.support.readyAt[1].a10=50;g.state.time=55;assert.equal(update(n,g,100).length,0);
 g.config.playerTeam=1;g.player={team:1};assert.equal(resolveSupportNoticeTeam(g),1);assert.equal(update(n,g,200).length,0);g.player=null;assert.equal(resolveSupportNoticeTeam(g),1);g.state.support.readyAt[1].a10=105;g.state.time=105;assert.equal(update(n,g,300)[0].kind,'a10');g.player={team:1,hp:0};assert.equal(resolveSupportNoticeTeam(g),1);assert.equal(update(n,g,400).length,1);
});
