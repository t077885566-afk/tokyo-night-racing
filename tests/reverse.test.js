import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {competition,step} from '../src/c1/competition.js'
import {wrap} from '../src/c1/loop.js'
import {newCars,stepCar,resolveCollisions,lap} from '../src/race.js'
import {REVERSE_MAX,REVERSE_HOLD,WRONG_WAY_DELAY,wrongWay} from '../src/gearbox.js'
const course=JSON.parse(readFileSync(new URL('../public/assets/c1/course.json',import.meta.url)))
const S={brake:true,steer:0},W={accel:true,steer:0}
// The same script runs on the C1 bicycle model and on the arcade circuits.
const c1=(at=100,lat=0)=>{const r=competition(course),p=r.p;for(const c of r.cars.slice(1))c.finish=0;Object.assign(p,r.at(at,lat),{distance:at,gate:0});return {p,r,L:r.L,run:(d,n)=>{for(let i=0;i<n;i++)r.tick(d)}}}
const arcade=(at=100)=>{const p=newCars()[0];p.distance=at;let t=0;return {p,L:1000,run:(d,n)=>{for(let i=0;i<n;i++)stepCar(p,d,step,0,1000,t+=step)}}}
const seconds=n=>Math.round(n/step)
for(const [name,make] of [['C1',c1],['arcade',arcade]]){
 test(name+': S brakes, waits, then reverses up to 25 km/h; W stops before going forward',()=>{
  const {p,run}=make();p.speed=20;run(S,1);assert.equal(p.gear,'D')
  let n=0;while(p.speed>0&&n++<500)run(S,1);const rest=p.distance
  run(S,seconds(REVERSE_HOLD)-2);assert.ok(p.speed===0&&p.gear==='N'&&p.distance===rest)
  run(S,seconds(3));assert.equal(p.gear,'R');assert.ok(Math.abs(p.speed+REVERSE_MAX)<1e-9);assert.ok(p.distance<rest-10)
  let last=p.speed,stopped=false;for(let i=0;i<seconds(1.5);i++){run(W,1);assert.ok(p.speed>=last);if(p.speed===0)stopped=true;if(p.speed>0)assert.ok(stopped);last=p.speed}
  assert.ok(p.gear==='D'&&p.speed>1)
 })
 test(name+': short brake taps at rest stay in neutral, and steering at rest never moves the car',()=>{
  const {p,run}=make();p.speed=0;const x=p.x,y=p.y,lateral=p.lateral
  for(let i=0;i<10;i++){run({brake:true,steer:1},seconds(.2));run({steer:1},5)}
  assert.ok(p.speed===0&&p.gear==='N'&&p.x===x&&p.y===y&&p.lateral===lateral)
 })
 test(name+': reverse has no nitro or drift',()=>{
  const {p,run}=make();p.speed=0;p.boost=50;run({brake:true,boost:true,drift:true,steer:1},seconds(1))
  assert.ok(p.speed<0&&p.speed>=-REVERSE_MAX&&p.boost>50&&!p.drift&&!p.slip)
 })
 test(name+': crossing the start line back and forth never adds a lap',()=>{
  const {p,run,L}=make(5);p.speed=0
  for(let k=0;k<6;k++){let n=0;while(p.distance>-6&&n++<5000)run(S,1);while(p.distance<6&&n++<9000)run(W,1);assert.ok(p.distance>=6)}
  assert.equal(p.lapCount,0);assert.equal(lap(p,L),1);if(name==='C1')assert.equal(p.gate,0)
 })
}
test('a finished lap stays counted when the car backs over the line',()=>{
 const {p,run,L}=arcade(995);run(W,seconds(2));assert.equal(p.lapCount,1);p.speed=0
 let n=0;while(p.distance>990&&n++<9000)run(S,1);assert.ok(p.distance<=990&&p.lapCount===1);assert.equal(lap(p,L),2)
 while(p.distance<1005&&n++<20000)run(W,1);assert.equal(p.lapCount,1)
})
test('C1: a checkpoint crossed repeatedly counts once',()=>{
 const r=competition(course),gate=r.view.d[course.checkpoints[1].index],s=c1(gate-4);s.p.speed=0
 for(let k=0;k<5;k++){let n=0;while(s.p.distance<gate+3&&n++<5000)s.run(W,1);while(s.p.distance>gate-3&&n++<9000)s.run(S,1);assert.ok(s.p.distance<=gate-3)}
 assert.equal(s.p.gate,1)
})
test('C1: reversing follows the same arc backwards with the correct steering side',()=>{
 for(const sign of [1,-1]){
  const {p,run}=c1(100);p.speed=0;const x=p.x,y=p.y,yaw=p.yaw;run({brake:true,steer:sign},seconds(1.4))
  const side=-(p.x-x)*Math.sin(yaw)+(p.y-y)*Math.cos(yaw),along=(p.x-x)*Math.cos(yaw)+(p.y-y)*Math.sin(yaw)
  assert.ok(along<-1&&side*sign>.05,'rear moves to the steered side');assert.ok(wrap(p.yaw-yaw)*sign<-.1,'nose swings the other way')
 }
})
test('C1: reversing into either wall stays on the road without spinning the car',()=>{
 for(const sign of [1,-1]){
  const {p,r,run}=c1(100);p.speed=0;let yaw=p.yaw
  for(let i=0;i<seconds(12);i++){run({brake:true,steer:sign},1);assert.ok(Math.max(...r.t.corners(p).map(c=>Math.abs(c.lateral)-c.half))<.02);assert.ok(Math.abs(wrap(p.yaw-yaw))<.06);yaw=p.yaw}
  assert.ok(p.hits>0)
 }
})
test('C1: driving the wrong way earns nothing and touching a wall does not turn the car round',()=>{
 const {p,run,r}=c1(400);p.yaw=wrap(p.yaw+Math.PI);p.speed=10;run({accel:true,steer:.12},seconds(3))
 assert.ok(p.distance<390&&p.gate===0&&p.lapCount===0&&p.hits>0);assert.ok(Math.cos(p.yaw-p.angle)<-.8)
 r.respawn();assert.ok(p.gear==='N'&&p.speed===0&&Math.cos(p.yaw-r.at(p.distance).yaw)>.99)
})
test('opponents are never dragged backwards by a reversing player',()=>{
 const r=competition(course),[p,ai]=r.cars;for(const c of r.cars.slice(2))c.finish=0
 Object.assign(p,r.at(100),{distance:100,speed:-5,gear:'R',gate:0});Object.assign(ai,r.at(95),{distance:95,lateral:p.lateral,speed:0,gate:0})
 for(let i=0;i<seconds(4);i++){r.tick(S);assert.ok(ai.speed>=0)}
 const cars=newCars().slice(0,2);cars[1].lateral=cars[0].lateral;cars[0].distance=50;cars[1].distance=46.5;cars[0].speed=-5;resolveCollisions(cars,1000)
 assert.ok(cars[1].speed>=0&&cars[0].speed===0)
})
test('wrong-way warning needs sustained travel and clears at once',()=>{
 const c={};for(let t=0;t<WRONG_WAY_DELAY-.1;t+=.1)assert.ok(!wrongWay(c,-5,1,.1));wrongWay(c,-5,1,.2);assert.ok(wrongWay(c,-5,1,.1))
 assert.ok(!wrongWay(c,5,1,.1));for(let i=0;i<15;i++)wrongWay(c,0,-1,.1);assert.ok(c.wrong,'parked facing backwards')
})
