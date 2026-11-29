import test from 'node:test';
import assert from 'node:assert/strict';

test('app starts a descent, switches wands and uses the active wand on pointer fire',async()=>{
 class Element{}
 const nodes=new Map(),events=new Map(),frames=[],text=[];
 const ctx={fillRect(){},strokeRect(){},fillText(label){text.push(label)}};
 const element=()=>{
   const e=new Element();
   Object.assign(e,{items:[],hidden:false,append(...items){this.items.push(...items);},replaceChildren(){this.items=[];},addEventListener(label,fn){this[label]=fn;},getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:800,height:480}),setPointerCapture(){}});
   return e;
 };
 const querySelector=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
 Object.assign(globalThis,{Element,document:{querySelector,querySelectorAll:()=>[],createElement:element},window:{addEventListener:(label,fn)=>events.set(label,fn)},requestAnimationFrame:fn=>frames.push(fn)});
 const frame=t=>{text.length=0;frames.shift()(t);return text.join(' ');};
 try{
  await import('../game.js');
  assert.ok(frames.length>0);
  assert.match(frame(20),/WAND 1.*DEPTH 1\/3/);
  querySelector('#start').onclick();
  assert.equal(querySelector('#overlay').hidden,true);
  assert.match(querySelector('#editor-title').textContent,/WAND 1/);
  querySelector('#edit-wand').onclick();
  assert.match(querySelector('#editor-title').textContent,/WAND 2/);
  assert.match(frame(40),/WAND 2/);
  events.get('keydown')({key:'1',preventDefault(){}});
  assert.match(frame(60),/WAND 1.*CARDS 4/);
  querySelector('#game').pointerdown({clientX:240,clientY:90,pointerId:1});
  assert.match(frame(80),/WAND 1.*CARDS 3.*WAIT/);
  events.get('blur')();
  assert.match(frame(100),/WAND 1.*CARDS 3.*WAIT/);
 }finally{for(const k of ['Element','document','window','requestAnimationFrame'])delete globalThis[k];}
});
