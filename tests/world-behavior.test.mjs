import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,World,W,H,AIR,WOOD,WATER,ROCK,SAND,OIL,LAVA,FIRE,GAS,STEAM} from '../game.js';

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
