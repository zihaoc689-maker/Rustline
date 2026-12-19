import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {initializeFieldSupport,updateFieldSupport,updateSupportAI,resupplyAtStation,availableSupplyWeapons,changeSupplyWeapon,issueOrder,SUPPORT_RULES} from '../field-support.js';

const make=(options={})=>{
 const game=new Game({map:1,mode:'Battle',leftFaction:'Normal',rightFaction:'Normal',playerTeam:-1,seed:93027,...options},{legacyFactions:true});
 initializeFieldSupport(game);game.state.nextVehicle=[Infinity,Infinity];return game;
};
const defenders=(game,team)=>game.units.filter(u=>u.team===team&&u.garrisonRole);
const refresh=game=>{game.fieldSupport.nextAssignment=0;updateFieldSupport(game,0);};

function quiet(game){game.units.forEach(u=>{u.cooldown=Infinity;u.grenadeCooldown=Infinity;u.grenades=1;u.medkits=Infinity;u.invulnerable=true;});}
function tick(game,count,input={}){for(let i=0;i<count;i++){game.tick(1/60,input);game.events.length=0;}}

test('both rear bases reserve three real AI for three separate PKs',()=>{
 const game=make(),count=game.units.length;
 for(const team of [0,1]){
  const troops=defenders(game,team),guns=game.covers.filter(c=>c.rearDefense&&c.type==='pk'&&c.team===team);
  assert.equal(troops.length,3);assert.ok(troops.every(u=>u.garrisonRole==='pk'));assert.equal(guns.length,3);
  assert.equal(new Set(troops.map(u=>u.garrisonGunId)).size,3);assert.equal(new Set(troops.map(u=>u.garrisonSlot)).size,3);
  assert.deepEqual(troops.map(u=>u.garrisonGunId).sort(),guns.map(g=>g.id).sort());
 }
 for(let i=0;i<20;i++){game.state.time+=.3;updateFieldSupport(game,.3);}
 assert.equal(game.units.length,count,'guard duty never generates free reinforcements');
});

test('a wounded operator or unmounted player-controlled operator is replaced from existing soldiers',()=>{
 const game=make(),first=defenders(game,0)[0],count=game.units.length;
 first.state='wounded';first.hp=1;refresh(game);
 assert.equal(first.garrisonRole,null);assert.equal(defenders(game,0).length,3);
 const second=defenders(game,0)[0];game.control(second);refresh(game);
 assert.equal(second.garrisonRole,null);assert.equal(defenders(game,0).length,3);
 assert.notEqual(defenders(game,0)[0],second);assert.equal(game.units.length,count);
});

test('the rear never reserves extra AI and never assigns wounded or passengers',()=>{
 const game=make(),team=game.units.filter(u=>u.team===0);
 team.slice(1).forEach((u,i)=>{u.state=i%2?'ride':'wounded';});refresh(game);
 assert.equal(defenders(game,0).length,1);assert.equal(game.fieldSupport.garrisonCounts[0],1);assert.equal(defenders(game,0)[0],team[0]);
 team[0].state='wounded';refresh(game);assert.equal(defenders(game,0).length,0);
});

test('monster side has no human rear structures and knife-only Bandits all fight forward',()=>{
 const monsters=make({mode:'Monster'}),monster=monsters.state.monsterTeam;
 assert.equal(defenders(monsters,monster).length,0);assert.equal(monsters.covers.filter(c=>c.rearDefense&&c.team===monster).length,0);
 assert.equal(defenders(monsters,monsters.state.humanTeam).length,3);
 const game=make({leftFaction:'Bandit'});assert.equal(defenders(game,0).length,0);assert.ok(game.units.filter(u=>u.team===0).every(u=>u.weapon==='Blade'));
});

test('all designated operators actually mount their own reserved PK and hold their rear position',()=>{
 const game=make();
 for(const team of [0,1])for(const u of defenders(game,team)){
  const gun=game.covers.find(c=>c.id===u.garrisonGunId);
  u.x=gun.mountX;u.z=gun.mountZ;u.cooldown=0;
  assert.equal(updateSupportAI(game,u,1/60),true);assert.equal(u.mounted,gun);assert.equal(gun.owner,u.id);
  const x=u.x,z=u.z;for(let i=0;i<120;i++)updateSupportAI(game,u,1/60);
  assert.equal(u.x,x);assert.equal(u.z,z,'PK operator does not abandon its rear duty');
 }
});

test('a fifteen-second whole-match simulation operates three stable PKs while frontline AI advances',()=>{
 const game=make();quiet(game);
 const starts=new Map(game.units.map(u=>[u.id,u.x]));tick(game,900);
 for(const team of [0,1]){
  const troops=defenders(game,team);assert.equal(troops.length,3);assert.ok(troops.every(u=>u.mounted?.team===team),'all operators reach and operate real PKs');
  assert.equal(new Set(troops.map(u=>u.mounted.id)).size,3,'one operator per emplacement');
  const front=game.units.filter(u=>u.team===team&&!u.garrisonRole),forward=team?-1:1;
  assert.ok(front.every(u=>!u.mounted),'only the three assigned operators stay mounted');
  assert.ok(front.filter(u=>(u.x-starts.get(u.id))*forward>300).length>=front.length*.8,'at least 80% of frontline advances 300 ground units');
  const prior=troops.map(u=>({id:u.id,gun:u.mounted,x:u.x,z:u.z}));tick(game,180);
  for(const p of prior){const u=defenders(game,team).find(a=>a.id===p.id);assert.ok(u);assert.equal(u.mounted,p.gun);assert.equal(u.x,p.x);assert.equal(u.z,p.z);}
 }
});

test('player occupation leaves two AI PK operators and restores three after the player leaves',()=>{
 const game=make();quiet(game);tick(game,900);
 const count=game.units.length,operator=defenders(game,0)[0],gun=operator.mounted;
 assert.equal(game.control(operator),true);tick(game,20,{aim:{x:1200,z:380}});
 assert.equal(operator.mounted,gun);assert.equal(defenders(game,0).length,2,'no AI idles behind a player-operated PK');
 assert.equal(game.fieldSupport.garrisonCounts[0],2);assert.equal(game.units.filter(u=>u.team===0&&u.mounted).length,3);
 assert.ok(defenders(game,0).every(u=>u.garrisonGunId!==gun.id));
 game.dismount(operator);tick(game,900,{aim:{x:1200,z:380}});
 assert.equal(defenders(game,0).length,3);assert.equal(defenders(game,0).find(u=>u.garrisonGunId===gun.id).mounted,gun);
 const replacement=defenders(game,0).find(u=>u.garrisonGunId===gun.id);replacement.invulnerable=false;game.random=()=>.9;game.hit(replacement,10000,{kind:'bullet'});
 assert.equal(replacement.state,'wounded');replacement.action=null;refresh(game);
 const next=defenders(game,0).find(u=>u.garrisonGunId===gun.id);assert.ok(next);assert.notEqual(next,replacement);assert.equal(replacement.garrisonRole,null);assert.equal(game.units.length,count);assert.equal(defenders(game,0).length,3);
 next.x=gun.mountX;next.z=gun.mountZ;next.action=null;assert.equal(updateSupportAI(game,next,1/60),true);assert.equal(next.mounted,gun);
});

test('a killed operator is replaced without shifting the other two occupied emplacements',()=>{
 const game=make();quiet(game);tick(game,900);
 const troops=defenders(game,0),victim=troops[0],gun=victim.mounted,count=game.units.length;
 const stable=troops.slice(1).map(u=>({id:u.id,gun:u.mounted}));
 victim.invulnerable=false;game.random=()=>.25;game.hit(victim,10000,{kind:'bullet'});assert.equal(victim.state,'death');refresh(game);
 const replacement=defenders(game,0).find(u=>u.garrisonGunId===gun.id);
 assert.ok(replacement);assert.notEqual(replacement,victim);assert.equal(defenders(game,0).length,3);assert.equal(game.units.length,count);
 for(const prior of stable){const u=game.units.find(a=>a.id===prior.id);assert.equal(u.mounted,prior.gun);assert.equal(u.garrisonGunId,prior.gun.id);}
 replacement.x=gun.mountX;replacement.z=gun.mountZ;replacement.action=null;updateSupportAI(game,replacement,1/60);assert.equal(replacement.mounted,gun);
});

test('removing one PK releases only its operator and leaves the other gun assignments stable',()=>{
 const game=make();quiet(game);tick(game,900);
 const [removed,...stable]=defenders(game,0),gun=removed.mounted,prior=stable.map(u=>({id:u.id,gun:u.mounted}));
 game.covers=game.covers.filter(c=>c!==gun);refresh(game);
 assert.equal(removed.garrisonRole,null);assert.equal(removed.mounted,null);assert.equal(defenders(game,0).length,2);
 for(const p of prior){const u=game.units.find(a=>a.id===p.id);assert.equal(u.mounted,p.gun);assert.equal(u.garrisonGunId,p.gun.id);}
});

test('releasing a legacy flank guard clears its stale cover, navigation and gun duty',()=>{
 const game=make(),u=game.units.find(u=>u.team===0&&!u.garrisonRole),gun=game.covers.find(c=>c.type==='pk'&&c.team===0);
 u.garrisonRole='guard';u.garrisonSlot=2;u.guardCoverId='missing';u.garrisonGunId='obsolete-pk';u.fieldCover={coverId:'missing'};u.covering={coverId:'missing',slot:1};u.order={kind:'retreat',until:99};u.navGoal={x:100,z:100};u.navPath=[{x:100,z:100}];u.navUntil=99;u.crouched=true;
 // An obsolete gun and owner reference must not keep the former guard mounted.
 u.mounted={id:'obsolete-pk',owner:u.id};refresh(game);
 assert.equal(u.garrisonRole,null);assert.equal(u.order,null);assert.equal(u.garrisonSlot,null);assert.equal(u.garrisonGunId,null);assert.equal(u.guardCoverId,null);assert.equal(u.fieldCover,null);assert.equal(u.covering,null);assert.equal(u.navGoal,null);assert.deepEqual(u.navPath,[]);assert.equal(u.navUntil,0);assert.equal(u.mounted,null);assert.equal(u.crouched,false);assert.equal(u.tacticalState,'advance');assert.equal(gun.owner,null);
});

test('rear supply station refills faction resources without healing and enforces an eight-second cooldown',()=>{
 for(const faction of ['Normal','Stalker','Communist','Fascist','Bandit']){
  const game=make({leftFaction:faction}),u=game.units.find(u=>u.team===0),station=game.supplyStations[0];
  u.x=station.x;u.z=station.z;u.hp=50;u.ammo=0;u.grenades=0;u.medkits=0;
  assert.equal(resupplyAtStation(game,u),true,faction);
  assert.equal(u.ammo,u.magSize);assert.equal(u.hp,50,'supplies are not a free heal');
  assert.equal(u.grenades,faction==='Bandit'?0:faction==='Stalker'?3:1);
  assert.equal(u.medkits,faction==='Communist'?Infinity:2);
  u.ammo=0;u.medkits=0;assert.equal(resupplyAtStation(game,u),false);
  game.state.time=7.99;assert.equal(resupplyAtStation(game,u),false);
  game.state.time=SUPPORT_RULES.SUPPLY_COOLDOWN;assert.equal(resupplyAtStation(game,u),true);
 }
});

test('enemy stations, wounded soldiers, and airborne soldiers cannot resupply',()=>{
 const game=make(),u=game.units.find(u=>u.team===0),enemy=game.supplyStations[1],own=game.supplyStations[0];
 u.ammo=0;u.x=enemy.x;u.z=enemy.z;assert.equal(resupplyAtStation(game,u),false);
 u.x=own.x;u.z=own.z;u.state='wounded';assert.equal(resupplyAtStation(game,u),false);
 u.state='idle';u.h=20;assert.equal(resupplyAtStation(game,u),false);
});

test('charge and retreat orders leave all three PK operators at home and expire after eighteen seconds',()=>{
 const game=make({playerTeam:0}),player=game.player;
 const guards=defenders(game,0).map(u=>u.id),eligible=game.units.filter(u=>u.team===0&&!u.player&&!u.garrisonRole);
 assert.equal(issueOrder(game,player,'charge'),eligible.length);
 assert.ok(eligible.every(u=>u.order?.kind==='charge'));
 assert.ok(defenders(game,0).every(u=>!u.order));
 assert.equal(issueOrder(game,player,'retreat'),eligible.length);
 assert.ok(eligible.every(u=>u.order?.kind==='retreat'));
 assert.deepEqual(defenders(game,0).map(u=>u.id),guards);
 game.state.time=SUPPORT_RULES.ORDER_DURATION+.1;refresh(game);
 assert.ok(eligible.every(u=>!u.order));
});

test('follow summons only nearby teammates while clearing their old orders',()=>{
 const game=make({playerTeam:0}),player=game.player;
 const eligible=game.units.filter(u=>u.team===0&&!u.player&&!u.garrisonRole);
 player.x=800;player.z=380;
 eligible.forEach((u,i)=>{u.x=i===0?850:1700;u.z=380;});
 issueOrder(game,player,'charge');
 assert.equal(issueOrder(game,player,'follow'),1);
 assert.equal(eligible[0].order.kind,'follow');
 assert.ok(eligible.slice(1).every(u=>!u.order));
 assert.ok(defenders(game,0).every(u=>!u.order));
});

test('retreat orders move toward the rear and followers can fire while moving',()=>{
 const game=make({playerTeam:0}),player=game.player;
 game.covers=[];const u=game.units.find(u=>u.team===0&&!u.player&&!u.garrisonRole);
 const enemy=game.units.find(u=>u.team===1);game.units=[player,u,enemy];
 u.x=1100;u.z=380;enemy.x=1350;enemy.z=380;u.cooldown=0;u.weapon='AK';u.ammo=30;u.magSize=30;
 issueOrder(game,player,'retreat');
 // A command does not repeatedly reselect its issuer as a defender mid-frame.
 u.garrisonRole=null;u.order={kind:'retreat',leaderId:player.id,until:18,slot:0};
 const before=u.x;assert.equal(updateSupportAI(game,u,1/60),true);
 assert.ok(u.x<before);assert.ok(u.ammo<30,'a retreating rifleman still fires at a visible enemy');
 assert.equal(u.facing,1,'body faces the enemy while stepping backward');
});

test('an unassigned AI with spent supplies returns to the station when not under nearby fire',()=>{
 const game=make(),u=game.units.find(u=>u.team===0&&!u.garrisonRole),station=game.supplyStations[0];
 game.units=game.units.filter(a=>a.team===0);u.grenades=0;u.medkits=0;u.x=station.x+130;u.z=station.z;
 const before=u.x;assert.equal(updateSupportAI(game,u,1/60),true);assert.ok(u.x<before);
 u.x=station.x;assert.equal(updateSupportAI(game,u,1/60),true);assert.equal(u.grenades,1);assert.equal(u.medkits,2);
});

test('supply weapon exchange offers eleven firearms and preserves faction magazines without refilling other resources',()=>{
 const game=make({leftFaction:'Fascist'}),u=game.units.find(a=>a.team===0),s=game.supplyStations[0];
 u.x=s.x;u.z=s.z;u.hp=42;u.medkits=1;u.grenades=0;u.supplyReadyAt=8;game.equip(u,'AK');u.ammo=0;
 const offered=availableSupplyWeapons(game,u);assert.equal(offered.length,11);assert.ok(!offered.includes('PK')&&!offered.includes('Blade'));
 assert.equal(changeSupplyWeapon(game,u,'M240'),true);assert.equal(u.weapon,'M240');assert.equal(u.magSize,400);assert.equal(u.ammo,400);
 assert.equal(u.hp,42);assert.equal(u.medkits,1);assert.equal(u.grenades,0);assert.equal(u.supplyReadyAt,8);
 assert.equal(u.weaponChangeReadyAt,.5);assert.equal(changeSupplyWeapon(game,u,'AK'),false,'independent short swap cooldown');
 game.state.time=.5;assert.equal(changeSupplyWeapon(game,u,'AK'),true);assert.equal(u.ammo,40);
 u.ammo=0;game.state.time=2;assert.equal(changeSupplyWeapon(game,u,'AK'),false,'same gun is not free instant refill');assert.equal(u.ammo,0);
 assert.equal(game.events.filter(e=>e.type==='weaponChange').length,2);
});

test('weapon exchange enforces station ownership, health, movement state and knife-only factions',()=>{
 const game=make(),u=game.units.find(a=>a.team===0),own=game.supplyStations[0],enemy=game.supplyStations[1];
 for(const state of ['wounded','death','ride']){u.x=own.x;u.z=own.z;u.state=state;assert.deepEqual(availableSupplyWeapons(game,u),[]);assert.equal(changeSupplyWeapon(game,u,'M240'),false);}
 u.state='idle';u.x=enemy.x;u.z=enemy.z;assert.deepEqual(availableSupplyWeapons(game,u),[]);
 u.x=own.x;u.z=own.z;u.h=10;assert.deepEqual(availableSupplyWeapons(game,u),[]);u.h=0;
 u.mounted={};assert.deepEqual(availableSupplyWeapons(game,u),[]);u.mounted=null;
 u.action={type:'heal'};assert.deepEqual(availableSupplyWeapons(game,u),[]);u.action=null;
 assert.equal(changeSupplyWeapon(game,u,'PK'),false);assert.equal(changeSupplyWeapon(game,u,'bad-key'),false);
 u.faction='Bandit';game.equip(u,'Blade');assert.deepEqual(availableSupplyWeapons(game,u),['Blade']);assert.equal(changeSupplyWeapon(game,u,'AK'),false);
 u.kind='monster';assert.deepEqual(availableSupplyWeapons(game,u),[]);
});

test('a PK operator still returns to its assigned gun after every friendly sandbag is destroyed',()=>{
 const game=make(),u=defenders(game,0)[0];u.x=800;u.z=600;
 game.covers=game.covers.filter(c=>!(c.rearDefense&&c.team===0&&c.type==='sandbag'));game.releaseCover(u);refresh(game);
 const before=u.x;assert.equal(updateSupportAI(game,u,1/60),true);assert.ok(u.x<before,'operator still navigates to its surviving PK');
});

test('a charge order reaches a downed enemy for execution without wasting gun ammunition',()=>{
 const game=make({playerTeam:0});game.units=[];game.covers=[];game.vehicles=[];game.playerId=null;
 const player=game.spawnUnit(0,{x:500,z:100,weapon:'AK'});game.control(player);
 const u=game.spawnUnit(0,{x:700,z:380,weapon:'AK'}),enemy=game.spawnUnit(1,{x:1100,z:380,weapon:'AK'});
 u.cooldown=0;u.grenades=0;u.medkits=0;game.downUnit(enemy,u);enemy.bleedTime=1000;
 const ammo=u.ammo;assert.equal(issueOrder(game,player,'charge'),1);tick(game,180);
 assert.equal(enemy.state,'death');assert.equal(u.ammo,ammo);
 assert.equal(game.events.filter(e=>e.type==='shot'&&e.unitId===u.id).length,0);
 assert.ok(u.x>1000,'charge closes to real melee distance');
});

test('a rear operator conserves ammunition against distant downed enemies and executes a nearby one',()=>{
 const game=make(),u=defenders(game,0)[0],gun=game.covers.find(c=>c.id===u.garrisonGunId);
 game.covers=[gun];u.x=gun.mountX;u.z=gun.mountZ;u.cooldown=0;
 const enemy=game.units.find(a=>a.team===1);game.units=[u,enemy];enemy.x=u.x+350;enemy.z=u.z;game.downUnit(enemy,u);
 assert.equal(updateSupportAI(game,u,1/60),true);assert.equal(u.mounted,gun);const ammo=gun.ammo;
 assert.equal(game.events.filter(e=>e.type==='shot').length,0);assert.equal(gun.ammo,ammo);
 enemy.x=u.x+70;assert.equal(updateSupportAI(game,u,1/60),true);
 assert.equal(enemy.state,'death');assert.equal(gun.ammo,ammo);assert.equal(u.mounted,null);
});
