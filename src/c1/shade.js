// What a car does to the light on the road: contact darkness below it, and at night the soft
// shadows that swing around it as it passes the street lamps. Worked out per pixel from two boxes,
// so it costs one small quad per car and no shadow map. By day the sun's shadow map joins in.
import * as T from 'three'
export const LAMPS=[1,2,4]
const SIZE=[10,13]
export function createShade(level){
 const count=LAMPS[level],lamps=Array.from({length:count},()=>new T.Vector4()),night={value:0},owned=[new T.PlaneGeometry(...SIZE).rotateX(-Math.PI/2)]
 const vertexShader='varying vec3 vLocal,vWorldAt;varying mat3 vTurn;void main(){vLocal=position;vec4 w=modelMatrix*vec4(position,1.);vWorldAt=w.xyz;vTurn=mat3(modelMatrix);gl_Position=projectionMatrix*viewMatrix*w;}'
 const fragmentShader=`uniform vec4 lamps[${count}];uniform float night,own;uniform vec4 walls;varying vec3 vLocal,vWorldAt;varying mat3 vTurn;
 float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
 float car(vec3 p){return min(box(p-vec3(0.,.42,0.),vec3(.92,.29,2.16),.2),box(p-vec3(0.,.86,-.18),vec3(.66,.27,1.15),.24));}
 float open(vec3 from,vec3 dir){ // 1 = the lamp is seen, 0 = hidden by the car
  float far=1.2/max(dir.y,.08),seen=1.;
  for(int i=0;i<12;i++){float t=far*(float(i)+.6)/12.;seen=min(seen,.5+.5*car(from+dir*t)/(.035+.085*t));}
  seen=clamp(seen,0.,1.);return seen*seen*(3.-2.*seen);
 }
 void main(){
  float room=dot(vLocal.xz,walls.xy);if(room>walls.z||room<-walls.w)discard;
  vec2 q=abs(vLocal.xz)-vec2(.58,1.82);float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.3;
  float touch=.9*(1.-smoothstep(-.3,.24,d))+.2*exp(-max(d,0.)/.42)*smoothstep(-.3,.24,d);
  float light=.75+own*night*36.*smoothstep(2.6,3.8,vLocal.z)/(1.+pow(max(0.,vLocal.z-2.1),2.)),lit=light;
  if(night>.5)for(int i=0;i<${count};i++){
   vec3 to=lamps[i].xyz-vWorldAt;float far=length(to);if(lamps[i].w<=0.||far>27.)continue;
   vec3 dir=(to/far)*vTurn;float e=lamps[i].w*max(dir.y,0.)/pow(far,1.65)*pow(1.-pow(far/27.,4.),2.);
   light+=e;lit+=e*open(vec3(vLocal.x,.02,vLocal.z),dir);
  }
  vec2 rim=smoothstep(vec2(0.),vec2(1.4),vec2(${SIZE[0]/2}.,${SIZE[1]/2})-abs(vLocal.xz));
  float thrown=(1.-lit/light)*rim.x*rim.y;
  gl_FragColor=vec4(0.,0.,0.,1.-(1.-touch*mix(.8,1.,night))*(1.-.94*thrown));
 }`
 return {
  lamps,night,
  /** One quad for a car body, lying on the road. */
  quad(own){
   const m=new T.ShaderMaterial({uniforms:{lamps:{value:lamps},night,own:{value:own?1:0},walls:{value:new T.Vector4(1,0,9,9)}},vertexShader,fragmentShader,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});owned.push(m)
   const mesh=new T.Mesh(owned[0],m);mesh.name='Shade';mesh.position.y=.028
   /** Keeps the shadow on this side of the barriers. */
   mesh.userData.fit=p=>{const a=(p.angle??p.yaw)-p.yaw;m.uniforms.walls.value.set(Math.cos(a),-Math.sin(a),p.half-p.lateral,p.half+p.lateral)}
   return mesh
  },
  tick(lights,dark){night.value=+dark;lights.forEach((l,i)=>lamps[i]?.set(l.position.x,l.position.y,l.position.z,l.intensity))},
  dispose(){for(const x of owned)x.dispose()}
 }
}
