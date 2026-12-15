import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,World,W,H,AIR,WOOD,WATER,ROCK,SAND,OIL,LAVA,ICE,FIRE,GAS,STEAM,ACID} from '../game.js';

test('cave boundary, explosion water protection, and reacted materials obey the physical rules',()=>{
 const w=new World(27);
 w.cells.fill(ROCK);w.rand=()=>.01;
 assert.equal(w.get(-1,10),ROCK);assert.equal(w.get(W,10),ROCK);assert.equal(w.get(10,H),ROCK);assert.equal(w.get(10,-1),AIR);
 const snapshot=w.cells.slice();w.set(-1,5,AIR);w.set(W,5,AIR);w.set(5,-1,AIR);w.set(5,H,AIR);assert.deepEqual(w.cells,snapshot);
 w.set(20,21,WATER);w.blast(20,20,3);assert.equal(w.get(20,21),WATER);assert.equal(w.get(20,20),AIR);
 w.cells.fill(ROCK);w.set(40,30,SAND);w.set(40,31,OIL);w.step();
 assert.equal(w.get(40,30),OIL);assert.equal(w.get(40,31),SAND);
 w.cells.fill(ROCK);w.set(61,30,LAVA);w.set(62,30,WOOD);w.rand=()=>.9;w.step();assert.ok(w.cells.includes(FIRE));
 w.cells.fill(ROCK);w.set(70,30,STEAM);w.rand=()=>.01;w.step();
 assert.equal(w.get(70,30),AIR);
 w.cells.fill(ROCK);w.set(70,30,GAS);w.set(70,29,AIR);w.rand=()=>.9;w.step();
 assert.ok(w.cells.includes(GAS));assert.ok(w.cells.indexOf(GAS)<30*W);
});
test('flat-rock cover blocks a missile; an unblocked hit causes damage and cannot hit again',()=>{
 const fixture=()=>{
   const g=new Game(17);g.world.cells.fill(AIR);g.world.step=()=>{};g.enemies=[];
   g.player.x=30;g.player.y=25;g.enemyShots=[{x:20,y:25,vx:2,vy:0,life:10}];return g;
 };
 const covered=fixture();covered.world.set(22,25,ROCK);covered.update();
 assert.equal(covered.enemyShots.length,0);assert.equal(covered.player.hp,100);
 const exposed=fixture();for(let i=0;i<6;i++)exposed.update();
 assert.equal(exposed.enemyShots.length,0);assert.equal(exposed.player.hp,93);
 for(let i=0;i<6;i++)exposed.update();assert.equal(exposed.player.hp,93);
});
test('sanctuary defines a one-time perk, finite spend, and blocks actions until exit',()=>{
 const g=new Game(17);
 assert.equal(g.leaveSanctuary(),false);assert.equal(g.choosePerk('flight'),false);
 g.player.x=g.portal.x;g.player.y=g.portal.y;assert.equal(g.advance(),true);
 const t=g.time,p=g.potion;g.update({right:true});assert.equal(g.time,t);
 assert.equal(g.fire(60,20),false);assert.equal(g.collect(),false);assert.equal(g.spray(60,20),false);assert.equal(g.potion,p);
 g.gold=20;assert.equal(g.buy('spark'),false);assert.equal(g.gold,20);
 assert.equal(g.buy('frost'),true);assert.equal(g.gold,0);assert.equal(g.buy('frost'),false);
 assert.equal(g.setSpell(9,0,'frost'),false);assert.equal(g.setSpell(0,-1,'frost'),false);assert.equal(g.setSpell(0,4,'frost'),false);
 assert.equal(g.choosePerk('flight'),true);assert.equal(g.choosePerk('fireproof'),false);
 assert.equal(g.leaveSanctuary(),true);g.update({up:true});assert.ok(Math.abs(g.player.lev-99.7)<1e-9);
});

test('a potion pickup refills the spray, whose last charge leaves solid terrain intact',()=>{
 const g=new Game(17);
 const potion={type:'potion',x:30,y:25};
 g.world.cells.fill(AIR);g.player.x=30;g.player.y=25;g.potion=4;g.pickups=[potion];
 assert.equal(g.collect(),true);
 assert.equal(g.potion,100);
 assert.deepEqual(g.pickups,[]);
 g.potion=4;
 g.world.set(32,25,ROCK);g.world.set(33,25,FIRE);
 assert.equal(g.spray(60,25),true);
 assert.equal(g.potion,0);
 assert.equal(g.world.get(32,25),ROCK);
 assert.equal(g.world.get(33,25),AIR);
 assert.equal(g.world.get(34,25),WATER);
 assert.equal(g.spray(60,25),false);
});

test('ending a run blocks collecting supplies and spraying even at a reachable pickup',()=>{
 for(const end of ['dead','won']){
   const g=new Game(17);
   g.potion=50;
   g.pickups=[{type:'potion',x:g.player.x,y:g.player.y}];
   g[end]=true;
   const terrain=g.world.cells.slice();
   assert.equal(g.collect(),false,end);
   assert.equal(g.spray(g.player.x+10,g.player.y),false,end);
   assert.equal(g.pickups.length,1,end);
   assert.equal(g.potion,50,end);
   assert.deepEqual(g.world.cells,terrain,end);
 }
});

test('lava hurts more than fire, acid still hurts through fireproof, and moving left leaves the hazard',()=>{
 const fixture=(material,fireproof=false)=>{
   const g=new Game(17);
   g.world.cells.fill(AIR);g.world.step=()=>{};g.enemies=[];
   g.player.x=30;g.player.y=25;
   if(fireproof)g.perks.push('fireproof');
   g.world.set(30,25,material);
   return g;
 };
 const fire=fixture(FIRE),lava=fixture(LAVA),acid=fixture(ACID,true),protectedLava=fixture(LAVA,true);
 for(const g of [fire,lava,acid,protectedLava])g.update();
 assert.ok(fire.player.hp<100);
 assert.ok(lava.player.hp<fire.player.hp);
 assert.ok(acid.player.hp<100);
 assert.equal(protectedLava.player.hp,100);
 const x=fire.player.x;
 for(let i=0;i<6;i++)fire.update({left:true});
 assert.ok(fire.player.x<x-1);
 const hp=fire.player.hp;
 fire.update({left:true});
 assert.equal(fire.player.hp,hp);
});


test('lava adjacent to ice melts the ice without destroying the stone border',()=>{
 const w=new World();
 w.cells.fill(ROCK);w.set(80,30,LAVA);w.set(81,30,ICE);
 w.rand=()=>.9;w.step();
 assert.equal(w.get(81,30),WATER);
 assert.equal(w.get(82,30),ROCK);
});

test('crawlers approach in open caves but stay put at a blocked edge',()=>{
 const g=new Game(31);g.world.cells.fill(AIR);g.world.step=()=>{};
 Object.assign(g.player,{x:40,y:25,vx:0,vy:0});
 const open={x:25,y:25,hp:18,maxHp:18,kind:'crawler'};
 const blocked={x:25.95,y:28,hp:18,maxHp:18,kind:'crawler'};
 g.enemies=[open,blocked];g.world.set(26,28,ROCK);
 g.update();
 assert.ok(open.x>25);assert.equal(blocked.x,25.95);
 const hp=g.player.hp;
 Object.assign(open,{x:g.player.x-2,y:g.player.y});
 g.time=38;g.update();assert.equal(g.player.hp,hp);
 g.update();assert.equal(g.player.hp,hp-9);
 g.enemies=[{x:g.player.x-6,y:g.player.y,hp:50,maxHp:50,boss:true}];
 g.time=39;g.update();assert.equal(g.player.hp,hp-24);
});

test('a fictional frost spell rebounds once and then dissipates against stone',()=>{
 const g=new Game(31);g.world.cells.fill(AIR);g.world.step=()=>{};g.enemies=[];
 Object.assign(g.player,{x:30,y:25,vx:0,vy:0});
 g.world.set(31,25,ROCK);g.world.set(29,25,ROCK);
 g.wands[0]=['bounce','frost','spark','spark'];
 assert.equal(g.fire(42,25),true);
 for(let i=0;i<15&&g.shots[0]?.vx>0;i++)g.update();
 assert.ok(g.shots[0]?.vx<0);
 assert.equal(g.shots[0]?.bounces,1);
 for(let i=0;i<30&&g.shots.length;i++)g.update();
 assert.equal(g.shots.length,0);
 assert.equal(g.world.get(31,25),ROCK);
 assert.equal(g.world.get(29,25),ROCK);
});
