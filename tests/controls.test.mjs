import test from 'node:test';
import assert from 'node:assert/strict';

test('actual controls switch wands, respect focused selects, spray and end pointer fire',async()=>{
 class Element {}
 const nodes=new Map(), events=new Map(), frames=[], drawn=[];
 const ctx={fillRect(){},strokeRect(){},fillText(s){drawn.push(s);}};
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
 const frame=t=>{drawn.length=0;frames.shift()(t);return drawn.join(' ');};
 const key=(k,target,kind='keydown')=>events.get(kind)({key:k,target,preventDefault(){}});
 try {
  await import('../game.js');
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
 } finally {for(const k of ['Element','document','window','requestAnimationFrame'])delete globalThis[k];}
});
