import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Vector3} from 'three'
import {createDoors,bindDoors,doorAngles,INSIDE_ONLY,LIFT,SWING} from '../src/c1/doors.js'

test('doors open only while the car stands',()=>{
 const d=createDoors();assert.equal(d.toggle(3),false);assert.equal(d.toggle(-.1),true)
 for(let i=0;i<300;i++)d.tick(1/60);assert.equal(d.amount,1);assert.equal(d.toggle(0),false)
 for(let i=0;i<300;i++)d.tick(1/60);assert.equal(d.amount,0);assert.equal(d.moving,false)
})
test('driving off, the throttle and a reset shut the doors',()=>{
 for(const input of [{speed:2},{speed:-2},{drive:true}]){const d=createDoors();d.toggle(0);for(let i=0;i<200;i++)d.tick(1/60);d.tick(1/60,input);assert.equal(d.open,false);assert.ok(d.amount<1);for(let i=0;i<90;i++)d.tick(1/60,input);assert.equal(d.amount,0)}
 const d=createDoors();d.toggle(0);d.tick(.5);d.reset();assert.equal(d.amount,0);assert.equal(d.open,false)
})
test('a paused game holds the doors where they are',()=>{const d=createDoors();d.toggle(0);d.tick(.5);const t=d.amount;d.tick(0);assert.equal(d.amount,t)})
test('each leaf moves outwards first and ends high above its hinge',()=>{
 const shut=doorAngles(1,0);assert.ok(Math.abs(shut.x)+Math.abs(shut.y)===0)
 assert.ok(Math.abs(doorAngles(1,1).x-LIFT)<1e-9&&Math.abs(doorAngles(-1,1).y-SWING)<1e-9)
 const root=new Object3D(),rear=new Vector3()
 for(const [name,x] of [['DoorL',.88],['DoorR',-.88]]){const n=new Object3D();n.name=name;n.position.set(x,.74,.7);root.add(n)}
 const pose=bindDoors(root),at=(n,t)=>{pose(t);root.updateMatrixWorld(true);return root.getObjectByName(n).localToWorld(rear.set(0,0,-1.1)).clone()}
 for(const [n,s] of [['DoorL',1],['DoorR',-1]]){
  assert.ok(at(n,.1).x*s>at(n,0).x*s+.05,n+' outwards');assert.ok(Math.abs(at(n,.1).y-.74)<1e-6,n+' not lifted yet')
  assert.ok(at(n,1).y>1.6,n+' up')
 }
})
test('parts seen only from the seat are left out of the exterior',()=>{
 for(const n of ['Shell_Paint','Shell_Pillar','MirrorL','MirrorR'])assert.ok(INSIDE_ONLY.test(n),n)
 for(const n of ['Shell_Leather','Driver_Black','MirrorC','DoorL_Suede'])assert.ok(!INSIDE_ONLY.test(n),n)
})
