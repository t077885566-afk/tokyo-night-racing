import {shift,reverseSpeed,REVERSE_MAX} from '../gearbox.js'
export const carSize={length:4.4,width:1.88,wheelbase:2.64};
export const step=1/120;
const {sin,cos,atan,atan2,tan,hypot,abs,min,max,exp}=Math;
export const clamp=(x,a,b)=>max(a,min(b,x)),wrap=a=>atan2(sin(a),cos(a));
export function road(input,width){
 const half=width/2,rows=[],d=[0];
 for(const [a,c,b,w] of input){
  const half=w/2;
  const l=hypot(b[0]-a[0],b[1]-a[1]),nx=(b[0]-a[0])/l,ny=(b[1]-a[1])/l;
  const last=rows.at(-1);
  if(last)d.push(d.at(-1)+hypot(c[0]-last.x,c[1]-last.y,c[2]-last.z));
  rows.push({half,x:c[0],y:c[1],z:c[2],nx,ny,angle:atan2(-nx,ny),points:[-1,0,1].map((s,i)=>[c[0]+s*nx*half,c[1]+s*ny*half,[a,c,b][i][2]])})
 }
 const length=d.at(-1);
 function sample(x,y,hint){
  let i=clamp(hint,0,rows.length-2);
  const side=r=>(x-r.x)*r.ny-(y-r.y)*r.nx;
  while(i>0&&side(rows[i])<0)i--;
  while(i<rows.length-2&&side(rows[i+1])>0)i++;
  const a=rows[i],b=rows[i+1],u=clamp(side(a)/max(.00001,side(a)-side(b)),0,1);
  const angle=a.angle+wrap(b.angle-a.angle)*u;
  const lateral=-(x-a.x-u*(b.x-a.x))*sin(angle)+(y-a.y-u*(b.y-a.y))*cos(angle);
  const k=lateral<0?0:1;
  const p=a.points[k],q=b.points[k],r=a.points[k+1],s=b.points[k+1];
  function plane(A,B,C){
   const X=x-A[0],Y=y-A[1],bx=B[0]-A[0],by=B[1]-A[1],cx=C[0]-A[0],cy=C[1]-A[1];
   const det=bx*cy-by*cx,j=(X*cy-Y*cx)/det,k=(bx*Y-by*X)/det;
   return [A[2]+j*(B[2]-A[2])+k*(C[2]-A[2]),j+k]
  }
  const z=plane(p,q,r);
  return {half:a.half+(b.half-a.half)*u,i,s:d[i]+(d[i+1]-d[i])*u,lateral,angle,z:z[1]<=1?z[0]:plane(s,r,q)[0]}
 }
 const spawn=(i=5)=>({x:rows[i].x,y:rows[i].y,yaw:rows[i].angle,speed:0,steer:0,slip:0,boost:100,hits:0,impact:0,done:false,...sample(rows[i].x,rows[i].y,i)});
 function corners(p){
  const dx=cos(p.yaw),dy=sin(p.yaw),result=[];
  for(const a of [-2.2,2.2])for(const b of [-.94,.94]){
   const x=p.x+dx*a-dy*b,y=p.y+dy*a+dx*b;
   result.push({x,y,...sample(x,y,p.i)});
  }
  return result
 }
 function clearWalls(p){
  let hit=false;
  for(let n=0;n<6;n++){
   const c=corners(p).reduce((a,b)=>abs(a.lateral)-a.half>abs(b.lateral)-b.half?a:b);
   const excess=abs(c.lateral)-c.half;
   if(excess<=-.003)break;
   if(!hit){
    let heading=sample(p.x,p.y,p.i).angle,delta=wrap(p.yaw-heading);
    if(p.speed<0){
     // Backing into a wall stops the car against it instead of turning it.
     if(!p.impact)p.hits++;
     p.speed=max(p.speed,-REVERSE_MAX*abs(cos(delta)));p.impact=.17;hit=true
    }else{
    if(cos(delta)<0){heading+=Math.PI;delta=wrap(delta-Math.PI)} // facing the wrong way
    if(!p.impact){p.hits++;p.speed*=max(.32,.9-.65*abs(sin(delta)))}
    p.impact=.17; p.yaw=heading+delta*.18;p.slip*=.15;hit=true;
    continue
    }
   }
   const shift=Math.sign(c.lateral)*(excess+.012);
   p.x+=sin(c.angle)*shift;p.y-=cos(c.angle)*shift
  }
  if(hit)p.speed*=exp(-.82*step)
 }
 // Same bicycle model with a signed speed: no nitro, no drift.
 function back(p,input,turn,dt){
  p.steer+=(turn*.52/(1+(p.speed/8.3)**2)-p.steer)*(1-exp(-dt*(turn?8:12)));
  p.boost=clamp(p.boost+dt*4,0,100);p.impact=max(0,p.impact-dt);p.slip=0;
  p.speed=reverseSpeed(p.speed,input,dt);
  if(!p.speed)return;
  const beta=atan(.5*tan(p.steer)),dyaw=p.speed*cos(beta)*tan(p.steer)/carSize.wheelbase*dt,course=p.yaw+dyaw/2+beta;
  p.x+=p.speed*dt*cos(course);p.y+=p.speed*dt*sin(course);p.yaw=wrap(p.yaw+dyaw);
  clearWalls(p);Object.assign(p,sample(p.x,p.y,p.i))
 }
 function tick(p,input,dt=step){
  if(p.done)return;
  const turn=clamp(input.steer||0,-1,1);
  if(shift(p,input,dt))return back(p,input,turn,dt);
  const limit=.52/(1+(p.speed/8.3)**2);
  p.steer+=(turn*limit-p.steer)*(1-exp(-dt*(turn?8:12)));
  const drifting=input.drift&&p.speed>12;
  const nitro=input.boost&&p.boost>0&&input.accel;
  p.boost=clamp(p.boost+dt*(nitro?-27:4),0,100);
  p.speed=clamp(p.speed+((input.accel?12:-3.8)-(input.brake?25:0)-.085*p.speed+(nitro?17:0)-(drifting?4:0))*dt,0,nitro?52:42);
  p.impact=max(0,p.impact-dt);
  p.slip+=((drifting?-.19*turn:0)-p.slip)*(1-exp(-dt*5));
  if(p.speed===0){p.slip=0;return}
  const beta=atan(.5*tan(p.steer)),dyaw=p.speed*cos(beta)*tan(p.steer)/carSize.wheelbase*dt*(drifting?1.25:1);
  const course=p.yaw+dyaw/2+beta+p.slip;
  p.x+=p.speed*dt*cos(course);p.y+=p.speed*dt*sin(course);p.yaw=wrap(p.yaw+dyaw);
  clearWalls(p);Object.assign(p,sample(p.x,p.y,p.i));
  
 }
 return {rows,half,width,d,length,spawn,sample,tick,corners}
}
