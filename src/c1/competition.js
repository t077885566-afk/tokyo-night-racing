import {road,step,clamp,wrap} from './loop.js'
import {ranking,newCars} from '../race.js'
export {ranking,step}
export function competition(data){
 const n=data.rows.length-1,pad=14,mod=i=>(i%n+n)%n
 const ribbons=data.rows.slice(0,-1).map(([x,y,z,nx,ny,w])=>[[x-nx,y-ny,z],[x,y,z],[x+nx,y+ny,z],w])
 const t=road([...ribbons.slice(-pad),...ribbons,...ribbons.slice(0,pad+1)],9)
 const L=t.d[n+pad]-t.d[pad],zero=t.d[pad],D=i=>t.d[i+pad]-zero
 const gates=data.checkpoints.map(c=>D(c.index))
 const view={...t,rows:t.rows.slice(pad,pad+n+1),d:t.d.slice(pad,pad+n+1).map(s=>s-zero),length:L}
 const norm=s=>((s%L)+L)%L,delta=s=>norm(s+L/2)-L/2
 function at(s,lat=0){
  s=norm(s);let i=Math.floor(s/L*n)
  while(i>0&&D(i)>s)i--
  while(i<n-1&&D(i+1)<s)i++
  const a=view.rows[i],b=view.rows[i+1],u=(s-D(i))/(D(i+1)-D(i)),yaw=a.angle+wrap(b.angle-a.angle)*u
  return {x:a.x+u*(b.x-a.x)-Math.sin(yaw)*lat,y:a.y+u*(b.y-a.y)+Math.cos(yaw)*lat,z:a.z+u*(b.z-a.z),yaw,i:i+pad,half:a.half+u*(b.half-a.half),lateral:lat,s:s+zero}
 }
 const cars=newCars()
 for(const [i,c] of cars.entries()){
  const g=data.grid[i],distance=D(g.index)-L
  Object.assign(c,t.spawn(g.index+pad),at(distance,g.offset),{distance,gate:-1,lapCount:0,steer:0,finish:null})
 }
 const p=cars[0],state={time:0,contacts:0,misses:0}
 function respawn(){
  const k=Math.max(0,p.gate),s=Math.floor(k/12)*L+gates[k%12]
  Object.assign(p,at(s),{distance:s,gate:k,speed:0,steer:0,slip:0,impact:0,ghost:2,gear:'N',hold:0,astray:0,wrong:false})
 }
 function pilot(){
  const q=at(p.distance+Math.max(8,p.speed*.48),-.85),a=wrap(Math.atan2(q.y-p.y,q.x-p.x)-p.yaw)
  return {accel:p.speed<36.8,steer:clamp(Math.atan(5.28*Math.sin(a)/Math.hypot(q.x-p.x,q.y-p.y))*(1+(p.speed/8.3)**2)/.52,-1,1)}
 }
 function tick(input){
  state.time+=step
  for(const c of cars){
   if(c.finish!==null)continue
   const before=c.distance
   if(c===p){
    const old=p.s;t.tick(p,input);p.distance+=p.s-old
    if(p.s>=zero+L){p.s-=L;p.i-=n}
    if(p.s<zero){p.s+=L;p.i+=n}
    p.ghost=Math.max(0,(p.ghost||0)-step)
   }else{
    const i=c.slot,side=i%2?1:-1
    let target=side*(c.half>5?2.5:1.88),speed=[0,37.3,36.5,35.7,34.9,34.1][i]
    const bend=wrap(at(before+26).yaw-at(before+3).yaw)
    speed-=Math.min(7,Math.abs(bend)*16)
    const ahead=delta(p.distance-before)
    if(c.passLane!=null&&(ahead< -9||ahead>34||p.finish!==null))c.passLane=null
    if(!p.ghost&&p.finish===null&&ahead>4.6&&ahead<28&&Math.abs(p.lateral-c.lateral)<2.3&&p.speed<2){
     const lane=p.lateral>0?-2.7:2.7
     if(!cars.some(q=>q!==p&&q!==c&&q.finish===null&&Math.abs(delta(q.distance-before))<9&&Math.abs(q.lateral-lane)<2.5))c.passLane=lane
    }
    if(c.passLane!=null)target=c.passLane
    for(const other of cars){
     if(other===c||other.finish!==null||other.ghost)continue
     const gap=delta(other.distance-before)
     if(gap<=0||gap>28||Math.abs(other.lateral-c.lateral)>2.3)continue

     if(other===p&&p.speed<speed-2&&gap>6&&c.passLane==null)target=other.lateral>0?-2.7:2.7
     if(gap<8+Math.max(0,c.speed-other.speed)*.45)speed=Math.min(speed,Math.max(0,other.speed+(gap-6)*1.7))
    }
    c.speed+=clamp(speed-c.speed,-24*step,10*step)
    const lat=c.lateral+clamp(target-c.lateral,-step*2.4,step*2.4)
    c.distance+=step*c.speed
    const q=at(c.distance,lat)
    c.steer=wrap(q.yaw-c.yaw)*12;Object.assign(c,q)
   }
   const next=c.gate+1,gate=Math.floor(next/12)*L+gates[next%12]
   if(before<=gate&&c.distance>=gate&&c.distance>before){
    c.gate=next;c.lapCount=Math.floor(next/12)
    if(next===36){c.finish=state.time;c.speed=0}
   }
  }
  for(const ai of cars.slice(1)){
   if(p.ghost||ai.finish!==null||p.finish!==null)continue
   const gap=delta(ai.distance-p.distance)
   if(Math.abs(gap)<4.65&&Math.abs(ai.lateral-p.lateral)<2.02){
    if(gap>=0){
     p.speed=Math.min(p.speed,ai.speed*.97)
     p.distance-=4.66-gap
     const yaw=p.yaw;Object.assign(p,at(p.distance,p.lateral));p.yaw=yaw
    }else{
     ai.speed=Math.min(ai.speed,Math.max(0,p.speed*.96));if(p.speed<0)p.speed=0
     ai.distance-=4.66+gap;Object.assign(ai,at(ai.distance,ai.lateral))
    }
    state.contacts++
   }
  }
 }
 cars.forEach((c,i)=>c.slot=i)
 return {cars,p,t,view,L,at,respawn,state,tick,pilot,ranking:()=>ranking(cars)}
}

