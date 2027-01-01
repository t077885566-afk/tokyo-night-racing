// Tyre smoke. Each puff is written once; its rise, growth and fading are worked out on the GPU
// from its age, so nothing is updated per frame and the number of puffs is fixed.
import * as T from 'three'
import {WHEELS} from './skid.js'
export const PUFF=1.7
export class Smoke{
 constructor(limit,time,lamps,night){
  this.limit=limit;this.time=time;this.next=this.used=0;this.wait=0;this.dirty=[];this.on=true
  const g=this.geometry=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=0
  this.birth=new T.InstancedBufferAttribute(new Float32Array(limit*4),4);this.move=new T.InstancedBufferAttribute(new Float32Array(limit*4),4)
  this.birth.usage=this.move.usage=T.DynamicDrawUsage;g.setAttribute('birth',this.birth);g.setAttribute('move',this.move)
  this.material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time,lamps:{value:lamps},night},
   vertexShader:`attribute vec4 birth,move;uniform float time,night;uniform vec4 lamps[${lamps.length}];varying vec2 vAt;varying float vFade,vRise,vSeed;varying vec3 vTint;
   void main(){float age=(time-birth.w)/${PUFF},seed=fract(move.w),force=floor(move.w)/100.;
    if(age<0.||age>=1.){gl_Position=vec4(0.,0.,2.,1.);return;}
    float drag=1.-exp(-age*2.6),wide=mix(.28,1.75+.7*seed,1.-(1.-age)*(1.-age));
    vec3 c=birth.xyz+vec3(move.x,move.y,move.z)*drag+vec3(0.,.22+wide*.55,0.);
    float a=seed*6.28+age*(seed-.5)*2.4;vAt=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy;vSeed=seed;
    vec4 v=viewMatrix*vec4(c,1.);v.xy+=position.xy*wide;gl_Position=projectionMatrix*v;
    vRise=c.y-birth.y+position.y*wide;vFade=force*smoothstep(0.,.07,age)*(1.-age)*(1.-age)*smoothstep(.6,2.6,-v.z);
    float e=.05;for(int i=0;i<${lamps.length};i++){float d=length(lamps[i].xyz-c);e+=lamps[i].w*.0011*max(0.,1.-d/27.)*18./(18.+d*d)*18.*.25;}
    vTint=mix(vec3(.74,.76,.8),vec3(1.,.84,.62)*min(e,.62)+vec3(.02,.024,.035),night);}`,
   fragmentShader:`varying vec2 vAt;varying float vFade,vRise,vSeed;varying vec3 vTint;
   float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
   void main(){float r=length(vAt);vec2 p=vAt*1.7+vSeed*40.;float cloud=n(p)*.6+n(p*2.3+7.)*.4,body=smoothstep(1.,.15,r+.42*(cloud-.5))*step(r,1.);
    float a=body*vFade*smoothstep(.12,.85,cloud)*1.25*smoothstep(0.,.45,vRise);if(a<.004)discard;
    gl_FragColor=vec4(vTint*(.86+.28*cloud),a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
  this.mesh=new T.Mesh(g,this.material);this.mesh.name='Smoke';this.mesh.frustumCulled=false;this.mesh.renderOrder=5
 }
 /** One physics step; `strengths` as returned by grip() in skid.js. */
 add(p,strengths,dt,random=Math.random){
  const force=strengths.map(f=>Math.max(0,(f-.42)/.58)),most=Math.max(...force)
  if(!this.on||!most){this.wait=0;return}
  this.wait-=dt;if(this.wait>0)return
  this.wait+=2.2*PUFF/this.limit
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw),axle=Math.max(force[2],force[3])>=Math.max(force[0],force[1])?2:0
  for(const w of [axle,axle+1]){
   const [f,l]=WHEELS[w],i=this.next,r=()=>random()-.5;this.next=(i+1)%this.limit;this.used=Math.min(this.limit,this.used+1)
   this.birth.array.set([p.x+c*f-s*l,p.z+.05,-(p.y+s*f+c*l),this.time.value],i*4)
   this.move.array.set([c*p.speed*.11+r()*1.3,.55+random()*.5,-s*p.speed*.11+r()*1.3,Math.round(force[w]*52)+random()*.999],i*4);this.dirty.push(i)
  }
 }
 flush(){
  this.mesh.visible=this.on
  if(!this.dirty.length)return
  for(const a of [this.birth,this.move]){a.clearUpdateRanges();for(const i of this.dirty)a.addUpdateRange(i*4,4);a.needsUpdate=true}
  this.dirty.length=0;this.geometry.instanceCount=this.used
 }
 clear(){this.next=this.used=this.wait=0;this.dirty.length=0;this.geometry.instanceCount=0}
 dispose(){this.geometry.dispose();this.material.dispose()}
}
