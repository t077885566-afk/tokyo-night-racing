// Rubber left on the road by sliding and braking tyres: a fixed ring of short quads, so a long
// session never grows, and only the quads written since the last frame are uploaded.
import * as T from 'three'
export const WHEELS=[[1.32,.79],[1.32,-.79],[-1.32,.8],[-1.32,-.8]],LIFE=75
const WIDTH=[.11,.11,.14,.14],STEP=.9
/** How dark each wheel marks the road now, 0..1. Front left, front right, rear left, rear right. */
export function grip(p,brake){
 const v=Math.abs(p.speed),slide=v>8?Math.max(0,Math.min(1,(Math.abs(p.slip)-.045)/.11)):0
 const stop=brake&&p.gear!=='R'&&p.speed>4?Math.min(1,(p.speed-4)/9):0
 return [Math.max(.8*stop,.3*slide),Math.max(.8*stop,.3*slide),Math.max(.5*stop,.95*slide),Math.max(.5*stop,.95*slide)]
}
export class Skids{
 constructor(limit,wet={value:0}){
  this.limit=limit;this.next=0;this.used=0;this.time={value:0};this.trails=new Map();this.dirty=[];this.wet=wet
  const g=this.geometry=new T.BufferGeometry(),index=new Uint32Array(limit*6)
  for(let i=0;i<limit;i++)index.set([0,2,1,1,2,3].map(k=>i*4+k),i*6)
  this.position=new T.BufferAttribute(new Float32Array(limit*12),3);this.mark=new T.BufferAttribute(new Float32Array(limit*16),4)
  this.position.usage=this.mark.usage=T.DynamicDrawUsage
  g.setIndex(new T.BufferAttribute(index,1));g.setAttribute('position',this.position);g.setAttribute('mark',this.mark);g.setDrawRange(0,0)
  this.material=new T.ShaderMaterial({uniforms:{time:this.time,haze:{value:.0013},wet:this.wet},transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
   vertexShader:'attribute vec4 mark;varying vec4 vMark;varying float vFar;void main(){vMark=mark;vec4 v=modelViewMatrix*vec4(position,1.);vFar=-v.z;gl_Position=projectionMatrix*v;}',
   // mark: across -1..1, metres along, strength, time of birth
   fragmentShader:`uniform float time,haze,wet;varying vec4 vMark;varying float vFar;
   float h(float n){return fract(sin(n*91.7)*4375.5);}
   void main(){float age=time-vMark.w;if(age>${LIFE}.)discard;
    float x=vMark.x,w=fwidth(x),rib=(x+1.)*2.5,k=floor(rib),blur=clamp(w*2.5,0.,1.);
    float tread=mix(.68+.32*smoothstep(.06,.2,abs(fract(rib)-.5)*-1.+.5),.9,blur)*mix(.8+.2*h(k+3.),.9,blur);
    float patchy=.84+.16*sin(vMark.y*2.3+k)*sin(vMark.y*.71+k*2.);
    float a=vMark.z*tread*patchy*smoothstep(1.+w,1.-w-.12,abs(x))*(1.-smoothstep(${(LIFE*.55).toFixed(1)},${LIFE}.,age));
    gl_FragColor=vec4(.0,.0,.002,a*.74*(1.-.75*wet)*exp(-vFar*vFar*haze*haze));}`})
  this.mesh=new T.Mesh(g,this.material);this.mesh.name='Skids';this.mesh.frustumCulled=false
 }
 /** One physics step of one car; `height(x,y)` is the road surface there. */
 add(p,strengths,height){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
  for(let w=0;w<4;w++){
   const key=p.slot*4+w,force=strengths[w],was=this.trails.get(key)
   if(force<.06){if(was){if(was.force>0)this.write(was,this.edge(p,w,c,s,height,0,was));this.trails.delete(key)}continue}
   const x=p.x+c*WHEELS[w][0]-s*WHEELS[w][1],y=p.y+s*WHEELS[w][0]+c*WHEELS[w][1]
   if(was){
    const far=Math.hypot(x-was.x,y-was.y)
    if(far>3){this.trails.delete(key);continue} // respawned
    if(far<STEP)continue
   }
   const e=this.edge(p,w,c,s,height,was?force:0,was)
   if(was)this.write(was,e)
   this.trails.set(key,e)
  }
 }
 edge(p,w,c,s,height,force,was){
  const x=p.x+c*WHEELS[w][0]-s*WHEELS[w][1],y=p.y+s*WHEELS[w][0]+c*WHEELS[w][1],dx=was?x-was.x:c,dy=was?y-was.y:s,l=Math.hypot(dx,dy)||1
  // Square to the path of the tyre, so a sliding tyre leaves a wider mark.
  const half=WIDTH[w]*(1+.9*Math.abs((dx*s-dy*c)/l)),nx=-dy/l*half,ny=dx/l*half,z=height(x,y)+.066
  return {x,y,force,along:(was?.along??0)+(was?l:0),left:[x+nx,z,-(y+ny)],right:[x-nx,z,-(y-ny)],time:this.time.value}
 }
 write(a,b){
  const i=this.next;this.next=(i+1)%this.limit;this.used=Math.min(this.limit,this.used+1)
  this.position.array.set([...a.left,...a.right,...b.left,...b.right],i*12)
  this.mark.array.set([-1,a.along,a.force,a.time,1,a.along,a.force,a.time,-1,b.along,b.force,b.time,1,b.along,b.force,b.time],i*16)
  this.dirty.push(i)
 }
 flush(){
  if(!this.dirty.length)return
  for(const [a,n] of [[this.position,12],[this.mark,16]]){a.clearUpdateRanges();if(this.dirty.length<64)for(const i of this.dirty)a.addUpdateRange(i*n,n);a.needsUpdate=true}
  this.dirty.length=0;this.geometry.setDrawRange(0,this.used*6)
 }
 clear(){this.trails.clear();this.dirty.length=0;this.next=this.used=0;this.time.value=0;this.geometry.setDrawRange(0,0)}
 dispose(){this.geometry.dispose();this.material.dispose()}
}
