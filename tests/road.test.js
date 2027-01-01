import test from 'node:test'
import assert from 'node:assert/strict'
import {Skids,grip,LIFE} from '../src/c1/skid.js'
import {compiled} from '../src/c1/compile.js'
const car=o=>({slot:0,x:0,y:0,yaw:0,speed:30,slip:0,gear:'D',...o}),flat=()=>12
test('tyres mark the road only while sliding or braking',()=>{
 assert.deepEqual(grip(car(),false),[0,0,0,0])
 assert.ok(grip(car(),true).every(v=>v>.3));assert.ok(grip(car(),true)[0]>grip(car(),true)[2],'front tyres brake harder')
 assert.ok(grip(car({slip:-.19}),false)[2]>.9);assert.ok(grip(car({slip:.19}),false)[0]<.4,'the rear slides more')
 assert.deepEqual(grip(car({speed:-5,gear:'R'}),true),[0,0,0,0]);assert.deepEqual(grip(car({speed:2,slip:.19}),true),[0,0,0,0])
})
test('marks lie on the road under the wheels and the ring never grows',()=>{
 const s=new Skids(40),p=car()
 for(let i=0;i<200;i++){p.x=i*.35;s.time.value+=1/120;s.add(p,[1,1,1,1],flat)}
 assert.equal(s.used,40);assert.equal(s.position.array.length,40*12);s.flush();assert.equal(s.geometry.drawRange.count,240)
 for(let i=0;i<s.position.array.length;i+=3){const [,y,z]=s.position.array.slice(i,i+3);assert.ok(y>12.045&&y<12.08);assert.ok(Math.abs(Math.abs(z)-.79)<.2)}
 s.clear();assert.equal(s.geometry.drawRange.count,0);assert.ok(LIFE>0)
})
test('a respawn never draws a mark across the map',()=>{
 const s=new Skids(40),p=car()
 for(const x of [0,1,2,3])s.add({...p,x},[1,1,1,1],flat);const before=s.used
 s.add({...p,x:900},[1,1,1,1],flat);s.add({...p,x:901},[1,1,1,1],flat);s.add({...p,x:902},[1,1,1,1],flat)
 assert.ok(before>0);for(let i=0;i<s.used;i++)assert.ok(Math.abs(s.position.array[i*12]-s.position.array[i*12+6])<3)
})
test('waiting for shaders survives materials that are disposed meanwhile',async()=>{
 const state=new Map([['a',{currentProgram:{isReady:()=>polls>2}}],['b',{currentProgram:{isReady:()=>false}}]]);let polls=0
 await compiled({compile:()=>new Set(['a','b']),properties:{get:m=>state.get(m)??{}}},null,null,null,f=>{if(++polls===2)state.delete('b');assert.ok(polls<9);setImmediate(f)})
 assert.equal(polls,3)
})
