import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {competition,step} from '../src/c1/competition.js'
import {carSize,wrap} from '../src/c1/loop.js'
import {RampGate} from '../src/c1/ramp-gate.js'
import {routeFor} from '../src/c1/navigation.js'
import {roam} from '../src/c1/roam.js'
import {Sectors} from '../src/c1/stream.js'
import {getTrack,createTrackCurve} from '../src/tracks.js'
import {GAME_VERSION} from '../src/cache.js'
const dir=new URL('../public/assets/c1/',import.meta.url),read=f=>JSON.parse(readFileSync(new URL(f,dir)))
const course=read('course.json'),access=read('access.json'),manifest=read('manifest.json')
const gate=()=>new RampGate(course,access,{proof:manifest.rampProof})
const worst=r=>Math.max(...r.t.corners(r.p).map(c=>Math.abs(c.lateral)-c.half))

test('C1 keeps the accepted constants',()=>{
 const r=competition(course)
 assert.ok(Math.abs(r.L-4194.767)<.01);assert.equal(step,1/120);assert.deepEqual(carSize,{length:4.4,width:1.88,wheelbase:2.64})
 assert.equal(r.cars.length,6);assert.deepEqual([...new Set(course.rows.map(q=>q[5]))].filter(w=>w===9||w===11).sort(),[11,9])
 assert.ok(Math.abs(createTrackCurve(getTrack('c1')).getLength()-r.L)<60)
})
test('six cars finish three laps with the accepted times and every checkpoint',()=>{
 const r=competition(course);let wall=-9
 for(let i=0;i<60000&&r.cars.some(c=>c.finish===null);i++){r.tick(r.pilot());if(i%4===0)wall=Math.max(wall,worst(r))}
 assert.deepEqual(r.ranking().map(c=>[c.name,+c.finish.toFixed(2)]),[['YOU',343.93],['AKIRA',348.51],['REN',356.51],['HANA',365.34],['KAI',374.02],['YUKI',383.55]])
 assert.ok(r.cars.every(c=>c.gate===36)&&wall<.005)
})
test('steering left and right, nitro, drift and the wall behave as accepted',()=>{
 for(const sign of [1,-1]){const r=competition(course),p=r.p;p.speed=20;const yaw=p.yaw;for(let i=0;i<30;i++)r.tick({steer:sign});assert.ok(wrap(p.yaw-yaw)*sign>0)}
 const n=competition(course);for(let i=0;i<120;i++)n.tick({accel:true,boost:true});const plain=competition(course);for(let i=0;i<120;i++)plain.tick({accel:true})
 assert.ok(n.p.speed>plain.p.speed+10&&n.p.boost<80)
 const d=competition(course);d.p.speed=25;for(let i=0;i<20;i++)d.tick({accel:true,steer:1,drift:true});assert.ok(Math.abs(d.p.slip)>.03)
 const w=competition(course);for(let i=0;i<4000;i++){w.tick({accel:true,steer:1});assert.ok(worst(w)<.02)}assert.ok(w.p.hits>0)
 const g=w.p.gate;w.respawn();assert.ok(w.p.speed===0&&w.p.gate===g&&w.p.ghost===2)
})
test('competition closes the ramp, free roam opens only the connected one',()=>{
 const g=gate();assert.ok(g.usable);assert.throws(()=>g.route('LINK'));assert.ok(g.links.every(l=>!l.open&&l.collision))
 g.setMode('FreeRoam');assert.deepEqual(g.links.map(l=>[l.id,l.open]),[['LINK',true],['SERVICE',false]]);assert.throws(()=>g.route('SERVICE'))
 assert.equal(routeFor('Competition',course).opponents,5);assert.equal(routeFor('FreeRoam',course).scope,'traffic')
})
// Follow a chosen corridor with the accepted pure-pursuit pilot.
function follow(r,ref,frames,lat=()=>0){
 const seen=new Set();let deep=-9
 for(let k=0;k<frames;k++){
  const p=r.p,s=ref.t.sample(p.x,p.y,p.i).s-ref.at(0).s,q=ref.at(s+9,lat(p.i-14)),a=wrap(Math.atan2(q.y-p.y,q.x-p.x)-p.yaw)
  r.tick({accel:p.speed<17,steer:Math.max(-1,Math.min(1,Math.atan(5.28*Math.sin(a)/Math.hypot(q.x-p.x,q.y-p.y))*(1+(p.speed/8.3)**2)/.52))})
  seen.add(r.road);deep=Math.max(deep,worst(r))
 }
 return {seen,deep}
}
test('free roam reaches the ramp and returns, or stays on the main deck',()=>{
 for(const [route,expected] of [['LINK',['MAIN','LINK']],['MAIN',['MAIN']]]){
  const g=gate(),r=roam(course,g);Object.assign(r.p,r.at(r.view.d[1120]),{speed:15})
  const ref=competition(g.route(route)),out=follow(r,ref,120*20)
  assert.deepEqual([...out.seen],expected,route);assert.ok(out.deep<.02,route+' leaves the road '+out.deep)
  assert.ok(r.p.i-14>1325,route+' stopped at '+(r.p.i-14));assert.equal(r.road,'MAIN')
  r.respawn();assert.equal(r.p.speed,0)
 }
})
test('free roam circulates past the start line without finishing',()=>{
 const g=gate(),r=roam(course,g);Object.assign(r.p,r.at(r.L-40),{speed:15});follow(r,r,900)
 assert.ok(r.p.distance>20&&r.p.distance<300&&r.p.finish===null)
})
test('sectors stream by distance and release what is far away',async()=>{
 const gone=[],s=new Sectors(manifest.zones,async id=>({id}),o=>gone.push(o.id)),p={x:-64,y:-291,yaw:0,speed:0}
 s.update(p,false);await Promise.all([...s.cache.values()].map(e=>e.promise));assert.deepEqual([...s.cache.keys()],['city'])
 s.update({...p,x:-900,y:200},false);await Promise.all([...s.cache.values()].map(e=>e.promise));assert.ok(s.cache.has('53393588')&&s.cache.has('53393598'))
 s.update({...p,x:1500},false);assert.ok(gone.includes('53393588')&&gone.includes('53393598')&&!gone.includes('city'))
})
test('shipped assets match the manifest, stay small and carry no local paths',()=>{
 assert.equal(manifest.version,GAME_VERSION);const files=readdirSync(dir).filter(f=>f!=='manifest.json');assert.deepEqual(files.sort(),Object.keys(manifest.files).sort())
 let total=0
 for(const f of files){const b=readFileSync(new URL(f,dir));total+=b.length;assert.equal(createHash('sha256').update(b).digest('hex'),manifest.files[f].sha256,f);assert.ok(b.length<25e6,f);assert.ok(!/tokyo-racing-map|Users[\\/]/i.test(b.toString('latin1')),f)}
 assert.ok(total<40e6);assert.match(manifest.credit,/Project PLATEAU/)
})
