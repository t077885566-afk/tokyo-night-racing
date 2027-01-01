// Falling rain: streaks in a box that travels with the camera. Every streak is placed on the GPU;
// its slant and length follow from the speed of the car, as on a photograph with a short exposure.
import * as T from 'three'
export const BOX=[34,15,34],FALL=9.2
export const wrap=(v,n)=>((v%n)+n)%n
/** Between the walls of the covered stretch no rain reaches the car. */
export const covered=(row,link=false)=>!link&&row>=1328&&row<=1374
export class Rain{
 constructor(limit,lamps,night){
  this.on=false;this.amount=0
  const g=this.geometry=new T.InstancedBufferGeometry(),seed=new Float32Array(limit*4);let s=7;const r=()=>{s=(s*16807)%2147483647;return s/2147483647}
  for(let i=0;i<seed.length;i++)seed[i]=r()
  g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,0,0,1,0,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('seed',new T.InstancedBufferAttribute(seed,4));g.instanceCount=limit
  this.u={lamps:{value:lamps},night,drift:{value:new T.Vector3()},flow:{value:new T.Vector3()},amount:{value:0},pixel:{value:.001},beam:{value:new T.Vector3()},ahead:{value:new T.Vector3(0,0,1)}}
  this.material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:this.u,
   vertexShader:`attribute vec4 seed;uniform vec3 drift,flow,beam,ahead;uniform float amount,pixel,night;uniform vec4 lamps[${lamps.length}];varying float vAcross,vAlong,vFade;varying vec3 vTint;
   void main(){vec3 box=vec3(${BOX.map(n=>n.toFixed(1)).join()});
    vec3 from=cameraPosition-box*.5,at=from+mod(seed.xyz*box+drift-from,box);
    vec3 line=flow*(.016+.008*seed.w),a=(viewMatrix*vec4(at,1.)).xyz,b=(viewMatrix*vec4(at-line,1.)).xyz;
    if(seed.w>amount||a.z>-.35||b.z>-.35){gl_Position=vec4(0.,0.,2.,1.);return;}
    vec3 p=mix(a,b,position.y);vec2 d=b.xy/-b.z-a.xy/-a.z;d=length(d)<1e-5?vec2(0.,1.):normalize(d);
    float real=.0022+.0022*seed.y,wide=max(real,-p.z*pixel*.62);p.xy+=vec2(-d.y,d.x)*position.x*wide;gl_Position=projectionMatrix*vec4(p,1.);
    vAcross=position.x;vAlong=position.y;float away=-p.z;vFade=real/wide*smoothstep(.5,2.2,away)*smoothstep(${(BOX[0]/2).toFixed(1)},${(BOX[0]/2-6).toFixed(1)},length(at-cameraPosition));
    float e=.035;for(int i=0;i<${lamps.length};i++){vec3 to=lamps[i].xyz-at;float l=dot(to,to);e+=lamps[i].w*.0036*max(0.,1.-l/729.)/(1.+l*.05);}
    vec3 h=at-beam;float s=dot(h,ahead),o=length(h-ahead*s);float lit=s>0.?exp(-o*o/(.5+s*s*.1))*6./(6.+s):0.;
    vTint=mix(vec3(.78,.82,.86),vec3(1.,.84,.62)*min(e*1.6,1.5)+vec3(.8,.9,1.)*lit*.5+vec3(.05,.06,.085),night);}`,
   fragmentShader:`uniform float night;varying float vAcross,vAlong,vFade;varying vec3 vTint;
   void main(){float a=vFade*(1.-vAcross*vAcross)*smoothstep(0.,.25,vAlong)*smoothstep(1.,.5,vAlong)*mix(.62,.85,night);if(a<.003)discard;
    gl_FragColor=vec4(vTint,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
  this.mesh=new T.Mesh(g,this.material);this.mesh.name='Rain';this.mesh.frustumCulled=false;this.mesh.renderOrder=6;this.mesh.visible=false
 }
 /** `velocity` is the car's, in world axes; `dry` while something covers the car. */
 tick(dt,velocity,camera,height,dry,beam,ahead){
  this.amount+=((this.on&&!dry?1:0)-this.amount)*(1-Math.exp(-dt*5));this.mesh.visible=this.on&&this.amount>.02;if(!this.mesh.visible)return
  const d=this.u.drift.value,wind=[1.1,-FALL,.6];wind.forEach((v,i)=>d.setComponent(i,wrap(d.getComponent(i)+v*dt,BOX[i])))
  this.u.flow.value.set(...wind).sub(velocity);this.u.amount.value=this.amount;this.u.pixel.value=2*Math.tan(camera.fov*Math.PI/360)/height;this.u.beam.value.copy(beam);this.u.ahead.value.copy(ahead)
 }
 dispose(){this.geometry.dispose();this.material.dispose()}
}
