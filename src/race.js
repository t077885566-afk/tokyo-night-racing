import {shift,reverseSpeed,wrongWay} from './gearbox.js';
export const LAPS=3, ROAD_HALF=8.3, CAR_HALF=0.86;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const wrap=(n,l)=>((n%l)+l)%l;
export const delta=(a,b,l)=>wrap(a-b+l/2,l)-l/2;
// Positive lateral displacement is track-left when viewed along the tangent.
export const trackLeftXZ=(t)=>({x:t.z,z:-t.x});
export const steeringInput=(keys)=>Number(keys.has('KeyA')||keys.has('ArrowLeft'))-Number(keys.has('KeyD')||keys.has('ArrowRight'));
export const progress=(car,length)=>car.distance/length;
export const ranking=(cars)=>[...cars].sort((a,b)=>a.finish!==null&&b.finish!==null?a.finish-b.finish:a.finish!==null?-1:b.finish!==null?1:b.distance-a.distance);
export const lap=(car,length)=>clamp(Math.max(Math.floor(car.distance/length),car.lapCount||0)+1,1,LAPS);
export function newCars(){return ['YOU','AKIRA','REN','HANA','KAI','YUKI'].map((name,i)=>({name,i,distance:-Math.floor(i/2)*6-3,lateral:i%2?2.15:-2.15,speed:0,sideSpeed:0,boost:100,finish:null,lapStart:0,best:Infinity,lapCount:0,drift:false,impact:0,base: [0,61,64,59,63,60][i]}))}
function forward(c,drive,dt){
 const boost=drive.boost&&drive.accel&&c.boost>0;
 c.drift=drive.drift&&Math.abs(drive.steer)>.1&&c.speed>16;
 let accel=(drive.accel?15: -4) -(drive.brake?32:0) -(c.drift?3.5:0) +(boost?18:0) - c.speed*.09;
 c.speed=clamp(c.speed+accel*dt,0,boost?88:drive.limit||72);
 c.boost=clamp(c.boost+(boost?-27:c.drift?9:4)*dt,0,100);
}
export function stepCar(c,drive,dt,curve,length,time){
 if(c.finish!==null)return;
 if(shift(c,drive,dt)){
  c.drift=false;c.boost=clamp(c.boost+4*dt,0,100);c.speed=reverseSpeed(c.speed,drive,dt);
 }else forward(c,drive,dt);
 const v=Math.abs(c.speed);
 if(!v)c.sideSpeed=0;
 else{
  // Backing up traces the same arc, so left steering still moves the car left.
  const steer=drive.steer*(c.drift?11:8)*Math.min(1,v/15);
  const target=steer-curve*v*v*.11;
  c.sideSpeed+=(target-c.sideSpeed)*Math.min(1,dt*(c.drift?3:8));
 }
 c.lateral+=c.sideSpeed*dt;
 if(Math.abs(c.lateral)>ROAD_HALF-CAR_HALF){c.lateral=clamp(c.lateral,-ROAD_HALF+CAR_HALF,ROAD_HALF-CAR_HALF);c.speed*=Math.pow(.48,dt);c.sideSpeed*=-.25;c.impact=.3}
 c.distance+=c.speed*dt;
 const count=Math.floor(Math.max(0,c.distance)/length);
 if(count>c.lapCount){const t=time-c.lapStart;c.best=Math.min(c.best,t);c.lapStart=time;c.lapCount=count}
 if(c.distance>=LAPS*length){c.distance=LAPS*length;c.finish=time}
 c.impact=Math.max(0,c.impact-dt);
 wrongWay(c,c.speed,1,dt);
}
export function aiDrive(c,cars,curve,length,time){
 let target=(c.i%2?2.3:-2.3)+Math.sin(time*.45+c.i*1.7)*1.4;
 for(const other of cars){if(other===c)continue;const d=delta(other.distance,c.distance,length);if(d>0&&d<17&&Math.abs(other.lateral-c.lateral)<2.2)target=other.lateral>0?-3.9:3.9}
 const speed=Math.max(31,c.base-Math.abs(curve)*1500);
 const correction=clamp((target-c.lateral)*.64+curve*c.speed*c.speed*.11/8,-1,1);
 return {accel:c.speed<speed,brake:c.speed>speed+4,steer:correction,limit:c.base+3,boost:false,drift:false}
}
export function resolveCollisions(cars,length){
 for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const a=cars[i],b=cars[j];if(a.finish!==null||b.finish!==null)continue;const d=delta(a.distance,b.distance,length),x=a.lateral-b.lateral;if(Math.abs(d)<4.3&&Math.abs(x)<1.75){const sign=d>=0?1:-1;const gap=(4.3-Math.abs(d))*.51;a.distance+=sign*gap;b.distance-=sign*gap;const rear=sign>0?b:a,front=sign>0?a:b;rear.speed=front.speed<0?Math.min(rear.speed,0):Math.min(rear.speed,front.speed)*.88;front.speed=front.speed<0?0:front.speed*.98;a.impact=b.impact=.15;a.lateral=clamp(a.lateral+(x>=0?.2:-.2),-7.4,7.4);b.lateral=clamp(b.lateral+(x>=0?-.2:.2),-7.4,7.4)}}
}
