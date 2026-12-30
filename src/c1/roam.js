import {competition} from './competition.js'
import {step} from './loop.js'
const PAD=14
/** Free roam over the main deck plus the one connected ramp (LINK).
 * The drivable area is the union of both corridors: a wall of one road only
 * counts while the other road does not contain the car. */
export function roam(course,gate){
 gate.setMode('FreeRoam')
 const n=course.rows.length-1,{start,end}=gate.link??{}
 const roads={MAIN:competition(gate.route('MAIN'))}
 if(gate.usable)roads.LINK=competition(gate.route('LINK'))
 const r=roads.MAIN,p=r.p;let on='MAIN',saved=0
 for(const c of r.cars.slice(1))c.finish=0
 Object.assign(p,r.at(0),{distance:0,speed:0,steer:0,gate:0})
 const near=()=>{const i=p.i-PAD;return i>=start-2&&i<=end+2}
 function advance(name,input){
  const road=roads[name],q={...p};Object.assign(q,road.t.sample(q.x,q.y,q.i))
  const hits=q.hits,impact=q.impact;road.t.tick(q,input)
  return {q,hit:q.hits>hits||q.impact>impact||q.impact===.17}
 }
 function tick(input){
  r.state.time+=step
  if(on==='LINK'&&!near())on='MAIN'
  let a=advance(on,input)
  if(a.hit&&roads.LINK&&near()){
   const other=on==='MAIN'?'LINK':'MAIN',b=advance(other,input)
   if(!b.hit){a=b;on=other}
  }
  Object.assign(p,a.q)
  const zero=roads[on].at(0).s,L=roads[on].L
  if(p.s>=zero+L){p.s-=L;p.i-=n}
  if(p.s<zero){p.s+=L;p.i+=n}
  p.distance=p.s-zero;p.ghost=Math.max(0,(p.ghost||0)-step)
  if(on==='MAIN'&&!near()&&!p.impact)saved=p.distance
 }
 // Return to the last clear spot on the main deck.
 function respawn(){on='MAIN';Object.assign(p,r.at(saved),{distance:saved,speed:0,steer:0,slip:0,impact:0,ghost:2,gear:'N',hold:0,astray:0,wrong:false})}
 return {...r,get t(){return roads[on].t},get road(){return on},get nearRamp(){const i=p.i-PAD;return !!roads.LINK&&i>=start-130&&i<start+24},tick,respawn}
}
