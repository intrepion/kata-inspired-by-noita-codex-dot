import test from 'node:test';
import assert from 'node:assert/strict';

test('actual controls switch wands, respect focused selects, spray and end pointer fire',async()=>{
 class Element {}
 const nodes=new Map(), events=new Map(), frames=[], drawn=[];
 const fills=[];let recording=false;
 const ctx={fillRect(x,y,w,h){if(recording&&w>=6)fills.push([this.fillStyle,x,y,w,h]);},strokeRect(...r){if(recording)fills.push([this.strokeStyle,...r]);},fillText(s){drawn.push(s);}};
 const make=(tag='div')=>Object.assign(new Element(),{
   tagName:tag.toUpperCase(), items:[], dataset:{},
   append(...children){this.items.push(...children);},replaceChildren(){this.items=[];},
   addEventListener(k,f){this[k]=f;},getContext(){return ctx;},
   getBoundingClientRect(){return {left:0,top:0,width:800,height:480};},
   setPointerCapture(id){this.captured=id;},
 });
 const el=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id);};
 const buy=Object.assign(make('button'),{dataset:{buy:'frost'}}), badBuy=make('button');
 const perk=Object.assign(make('button'),{dataset:{perk:'flight'}}), badPerk=make('button');
 Object.assign(globalThis,{Element,document:{querySelector:el,createElement:make,querySelectorAll:s=>s==='[data-buy]'?[buy,badBuy]:[perk,badPerk]},window:{addEventListener:(k,f)=>events.set(k,f)},requestAnimationFrame:f=>frames.push(f)});
 const frame=t=>{drawn.length=0;fills.length=0;frames.shift()(t);return drawn.join(' ');};
 const key=(k,target,kind='keydown')=>events.get(kind)({key:k,target,preventDefault(){}});
 let G, update;
 try {
  const {Game}=await import('../game.js');G=Game;update=Game.prototype.update;let active;
  Game.prototype.update=function(...args){active=this;return update.apply(this,args);};
  el('#start').onclick();
  const title=()=>el('#editor-title').textContent;
  assert.match(title(),/WAND 1/);
  const chooser=el('#slots').items[0].items[0];
  key('2',chooser);assert.match(frame(20),/WAND 1/);
  key('2');assert.match(frame(40),/WAND 2/);
  chooser.value='invalid';chooser.change();assert.match(title(),/WAND 2/);
  for(const b of [buy,badBuy,perk,badPerk]) b.onclick();
  assert.match(el('#inventory').textContent,/GOLD: 0/);
  assert.equal(el('#perk-status').textContent,'Choose one perk');
  key('q');assert.match(frame(60),/water 90%/);
  key('ArrowLeft');key('ArrowLeft',undefined,'keyup');
  key('d');key('d',undefined,'keyup');
  key(' ');key(' ',undefined,'keyup');
  key('f');assert.match(frame(80),/DEPTH 1\/3/);
  const canvas=el('#game');
  canvas.pointermove({clientX:240,clientY:90});
  canvas.pointerdown({clientX:240,clientY:90,pointerId:5});assert.equal(canvas.captured,5);
  assert.match(frame(100),/CARDS 3.*WAIT/);
  canvas.pointercancel();
  let final;
  for(let t=120;t<=1940;t+=20)final=frame(t);
  assert.match(final,/CARDS 3/);assert.doesNotMatch(final,/WAIT/);
  canvas.pointerdown({clientX:240,clientY:90,pointerId:6});canvas.pointerup();
  assert.match(frame(1960),/CARDS 3/);
  assert.equal(frame(1965),'','sub-frame callbacks should not redraw');
  const placePlayer=({x,y})=>Object.assign(active.player,{x,y,vx:0,vy:0});
  const pos={x:32,y:25};
  recording=true;
  active.world.cells.fill(0);
  active.enemies=[];
  placePlayer(pos);
  active.pickups=[{...pos,type:'spell',spell:'frost'}];
  active.shots=[{x:150,y:85,type:'frost',vx:0,vy:0,life:3,damage:0,bounces:0},
                 {x:155,y:85,type:'drill',vx:0,vy:0,life:3,damage:0,bounces:0}];
  assert.match(frame(1980),/F: collect frost/);
  assert.ok(fills.some(([color])=>color==='#94e9ff'));
  assert.ok(fills.some(([color])=>color==='#f7e684'));
  active.shots=[];
  key('f');assert.ok(active.inventory.includes('frost'));
  active.pickups=[{...pos,type:'wand',spells:['frost','spark','drill','frost']}];
  assert.match(frame(2000),/F: collect wand/);
  key('f');el('#edit-wand').onclick();el('#edit-wand').onclick();
  assert.equal(active.wandStates[active.wand].shuffle,true);
  assert.match(el('#wand-stats').textContent,/SHUFFLE/);
  active.pickups=[{...pos,type:'gold',amount:20}];
  frame(2020);assert.ok(fills.some(([color])=>color==='#f4d16d'));
  key('f');assert.equal(active.gold,20);
  placePlayer(active.portal);
  assert.match(frame(2040),/Press F to descend/);
  key('f');
  assert.equal(el('#editor').hidden,false);
  assert.equal(active.level,2);
  perk.onclick();assert.equal(el('#perk-status').textContent,'Perk chosen for this sanctuary');
  buy.onclick();assert.equal(active.gold,0);
  const frostSlot=el('#slots').items[1].items[0];
  frostSlot.value='frost';frostSlot.change();assert.equal(active.wands[active.wand][1],'frost');
  el('#close-editor').onclick();assert.equal(el('#editor').hidden,true);
  placePlayer(active.portal);key('f');assert.equal(active.level,3);
  el('#close-editor').onclick();
  placePlayer(active.portal);
  assert.match(frame(2060),/Defeat the guardian to open the portal/);
  assert.ok(fills.some(([color,,,width])=>color==='#ebc595'&&width===30));
  key('f');assert.equal(active.won,false);
  active.enemies.find(e=>e.boss).hp=0;
  assert.match(frame(2080),/Press F to escape/);
  assert.ok(!fills.some(([color])=>color==='#ebc595'));
  key('f');assert.equal(active.won,true);
  assert.match(frame(2100),/The ember returns to the sky/);
  const old=active;key('r');
  assert.match(frame(2120),/DEPTH 1\/3/);assert.notEqual(active,old);
  active.player.hp=0;
  assert.match(frame(2140),/The cavern takes another soul/);
  const dead=active;key('r');assert.match(frame(2160),/DEPTH 1\/3/);assert.notEqual(active,dead);

 } finally {if(G)G.prototype.update=update;for(const k of ['Element','document','window','requestAnimationFrame'])delete globalThis[k];}
});
