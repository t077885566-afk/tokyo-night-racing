// The wet road: what stands beside it is drawn a second time, mirrored at the road surface, and the
// asphalt shader (deck.js) blends that picture in by angle, film and puddles.
// The road is curved, the mirror is flat, so the shader looks the picture up by direction, not by
// position: far lights stay under their sources even where the road climbs or falls.
import * as T from 'three'
const SCALE=[0,.4,.55]
/** Shared by every material that gets wet. `wet` 0 leaves the dry picture exactly as it was. */
export const wetness=()=>({wet:{value:0},wetTime:{value:0},mirrorMap:{value:null},mirrorView:{value:new T.Matrix4()},mirrorOn:{value:0}})
/** Plane through the road at `at`, given the two directions that lie in it. */
export function roadPlane(at,front,left,out=new T.Plane()){const n=new T.Vector3().crossVectors(front,left).normalize();if(n.y<0)n.negate();return out.setFromNormalAndCoplanarPoint(n,at)}
/** `eye` and everything it sees, mirrored at `plane`; the near side of the picture is cut at the plane. */
export function mirrorCamera(eye,plane,out){
 const n=plane.normal,flip=v=>v.addScaledVector(n,-2*v.dot(n)),turn=new T.Matrix4().extractRotation(eye.matrixWorld)
 const at=new T.Vector3().setFromMatrixPosition(eye.matrixWorld),far=plane.distanceToPoint(at)
 out.position.copy(at).addScaledVector(n,-2*far);out.up.copy(flip(new T.Vector3(0,1,0).applyMatrix4(turn)))
 out.lookAt(new T.Vector3().copy(out.position).add(flip(new T.Vector3(0,0,-1).applyMatrix4(turn))))
 out.near=eye.near;out.far=eye.far;out.aspect=eye.aspect;out.fov=Math.min(110,eye.fov*1.12);out.updateProjectionMatrix();out.updateMatrixWorld()
 const view=new T.Matrix4().multiplyMatrices(out.projectionMatrix,out.matrixWorldInverse)
 // Oblique near plane (Lengyel), a little below the road so that kerbs leave no gap.
 const cut=plane.clone();cut.constant+=.06;cut.applyMatrix4(out.matrixWorldInverse)
 const c=new T.Vector4(cut.normal.x,cut.normal.y,cut.normal.z,cut.constant),p=out.projectionMatrix,e=p.elements
 const q=new T.Vector4((Math.sign(c.x)+e[8])/e[0],(Math.sign(c.y)+e[9])/e[5],-1,(1+e[10])/e[14]);c.multiplyScalar(2/c.dot(q))
 e[2]=c.x;e[6]=c.y;e[10]=c.z+1;e[14]=c.w;out.projectionMatrixInverse.copy(p).invert()
 return view
}
const HIDE=/^(Shade|Skids|Smoke|Rain|Fog line|Lane|Collision Road)$/
export function createMirror(renderer,level,uniforms){
 const camera=new T.PerspectiveCamera(),plane=new T.Plane(),size=new T.Vector2(),hidden=[];let target=null
 const release=()=>{target?.dispose();target=null;uniforms.mirrorMap.value=null;uniforms.mirrorOn.value=0}
 return {
  possible:SCALE[level]>0,release,dispose:release,
  get active(){return !!target},
  draw(scene,eye,at,front,left,asphalt){
   renderer.getDrawingBufferSize(size).multiplyScalar(SCALE[level]).round()
   if(target?.width!==size.x||target?.height!==size.y){release();target=new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});uniforms.mirrorMap.value=target.texture}
   eye.updateMatrixWorld();uniforms.mirrorView.value.copy(mirrorCamera(eye,roadPlane(at,front,left,plane),camera))
   scene.traverse(o=>{if(o.isMesh&&o.visible&&(o.material===asphalt||HIDE.test(o.name))){o.visible=false;hidden.push(o)}})
   const auto=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;uniforms.mirrorOn.value=0
   renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null)
   renderer.shadowMap.autoUpdate=auto;for(const o of hidden)o.visible=true;hidden.length=0;uniforms.mirrorOn.value=1
  }
 }
}
export const WET_HEAD=`
 uniform float wet,wetTime,mirrorOn;uniform sampler2D mirrorMap;uniform mat4 mirrorView;varying vec3 vWetAt;
 float wetHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float wetNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wetHash(i),wetHash(i+vec2(1.,0.)),f.x),mix(wetHash(i+vec2(0.,1.)),wetHash(i+1.),f.x),f.y);}
 // Rings of falling drops: slope of the water surface.
 vec2 wetRings(vec2 p){vec2 sum=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?3.1:4.7)+float(k)*17.3,c=floor(q),f=fract(q)-.5;float h=wetHash(c),t=fract(wetTime*(1.3+h)+h*7.),gen=floor(wetTime*(1.3+h)+h*7.);
   vec2 o=f-(vec2(wetHash(c+gen*.37),wetHash(c-gen*.53))-.5)*.5;float d=length(o),w=d-t*.42;sum+=o/max(d,.01)*sin(w*48.)*exp(-w*w*420.)*(1.-t)*smoothstep(.5,.4,max(abs(f.x),abs(f.y)));}return sum;}
 vec3 wetMirror(vec3 ray,float blur){vec4 c=mirrorView*vec4(ray,0.);return min(textureLod(mirrorMap,clamp(c.xy/max(c.w,.001)*.5+.5,.002,.998),blur).rgb,vec3(6.));}
 float wetPool;
`
export const WET_LIGHT=`
 if(wet>0.){
  vec3 to=vWetAt-cameraPosition;float far=length(to);to/=far;vec3 up=normalize(inverseTransformDirection(normalize(vNormal),viewMatrix));if(up.y<0.)up=-up;
  float near=1.-smoothstep(9.,30.,far);vec2 ring=near>0.?wetRings(vWetAt.xz)*near:vec2(0.);
  vec2 grit=(vec2(wetNoise(vWetAt.xz*23.),wetNoise(vWetAt.xz*23.+51.))-.5)*near;
  float cosine=max(.02,-dot(to,up)),fresnel=.025+.975*pow(1.-cosine,5.);
  vec3 seen;
  if(mirrorOn>.5){
   // Rough water film: a fan of directions tilted along the line of sight draws lights out into streaks.
   vec2 ahead=normalize(to.xz);float jitter=wetHash(gl_FragCoord.xy+fract(wetTime)*61.)-.5,spread=mix(.05,.016,wetPool);seen=vec3(0.);float sum=0.;
   for(int i=0;i<7;i++){float t=(float(i)-3.+jitter)/3.,w=exp(-t*t*1.6);vec3 n=up;n.xz+=ahead*t*spread+ring*mix(.02,.05,wetPool)+grit*mix(.014,.002,wetPool);vec3 ray=reflect(to,normalize(n));ray.y=max(ray.y,.004);seen+=wetMirror(ray,mix(2.4,1.,wetPool))*w;sum+=w;}
   seen/=sum;reflectedLight.indirectSpecular*=.1;
   outgoingLight=totalDiffuse+reflectedLight.directSpecular*.3+reflectedLight.indirectSpecular+totalEmissiveRadiance;
   outgoingLight=mix(outgoingLight,outgoingLight*(1.-fresnel)+seen*fresnel*mix(1.05,1.15,wetPool),wet);
  }
 }
`
