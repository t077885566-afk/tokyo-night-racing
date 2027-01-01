// The picture after the scene is drawn: glow around lights, then colour grading.
// The scene goes into a target that looks to three like the screen itself (same tone mapping,
// same sRGB bytes, same shader programs), so switching this off changes nothing else. Only lights
// write an alpha below 1 (see glows()), so red paint or sunlit walls never glow.
// With both effects off no target exists and nothing extra is drawn.
import * as T from 'three'
const MASK=k=>`\n {vec3 e=totalEmissiveRadiance;gl_FragColor.a=1.-clamp(${k.toFixed(3)}*max(e.r,max(e.g,e.b)),0.,1.);}`
/** Marks the emitted light of a standard material's shader as a source of glow. */
export const glowing=(shader,k)=>{shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>'+MASK(k))}
/** The same for a finished material; an unlit one glows evenly. */
export function glows(m,k){
 const before=m.onBeforeCompile,key=m.customProgramCacheKey?.bind(m)
 m.onBeforeCompile=(s,r)=>{before?.call(m,s,r);if(m.isMeshBasicMaterial)s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>\n gl_FragColor.a=${(1-k).toFixed(3)};`);else glowing(s,k)}
 const own=Object.hasOwn(m,'customProgramCacheKey')?key():'';m.customProgramCacheKey=()=>own+'glow'+k;return m
}
/** Sizes of the blur pyramid, from `first` of the picture down to a few pixels. */
export function pyramid(w,h,first,most){
 const out=[];let a=Math.max(1,Math.round(w*first)),b=Math.max(1,Math.round(h*first))
 while(out.length<most&&Math.min(a,b)>=6){out.push([a,b]);a=Math.max(1,a>>1);b=Math.max(1,b>>1)}
 return out
}
const VERTEX='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
const pass=(fragment,uniforms,more={})=>new T.ShaderMaterial({vertexShader:VERTEX,fragmentShader:'varying vec2 vUv;\n'+fragment,uniforms,depthTest:false,depthWrite:false,toneMapped:false,...more})
// Thirteen taps in five overlapping boxes: small lights do not flicker while they move.
const DOWN=`uniform sampler2D source;uniform vec2 texel;uniform float first;
 vec4 at(float x,float y){vec4 c=texture2D(source,vUv+vec2(x,y)*texel);if(first>.5){float on=1.-c.a;c=vec4(c.rgb*c.rgb*on*1.9,1.);}return c;}
 vec3 box(vec3 a,vec3 b,vec3 c,vec3 d){vec3 m=(a+b+c+d)*.25;return first>.5?m/(1.+.6*max(m.r,max(m.g,m.b))):m;}
 void main(){vec3 a=at(-2.,2.).rgb,b=at(0.,2.).rgb,c=at(2.,2.).rgb,d=at(-2.,0.).rgb,e=at(0.,0.).rgb,f=at(2.,0.).rgb,g=at(-2.,-2.).rgb,h=at(0.,-2.).rgb,i=at(2.,-2.).rgb;
  vec3 s=box(at(-1.,1.).rgb,at(1.,1.).rgb,at(-1.,-1.).rgb,at(1.,-1.).rgb)*.5+(box(a,b,d,e)+box(b,c,e,f)+box(d,e,g,h)+box(e,f,h,i))*.125;gl_FragColor=vec4(s,1.);}`
const UP=`uniform sampler2D source;uniform vec2 texel;uniform float gain;
 vec3 at(float x,float y){return texture2D(source,vUv+vec2(x,y)*texel).rgb;}
 void main(){gl_FragColor=vec4(gain*(at(0.,0.)*4.+(at(1.,0.)+at(-1.,0.)+at(0.,1.)+at(0.,-1.))*2.+at(1.,1.)+at(-1.,1.)+at(1.,-1.)+at(-1.,-1.))/16.,1.);}`
const FINAL=`uniform sampler2D source,glow;uniform float bloom,grade,night;uniform vec2 shape;
 float noise(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){vec4 full=texture2D(source,vUv);vec3 c=full.rgb;
  if(bloom>0.){vec3 g=1.-exp(-texture2D(glow,vUv).rgb*bloom);g=sqrt(g);c+=g*(1.-c)*.9*mix(.3,1.,full.a);}
  if(grade>0.){
   float l=dot(c,vec3(.2126,.7152,.0722));vec3 k=mix(vec3(l),c,mix(1.07,1.1,night));
   k=mix(k,k*k*(3.-2.*k),mix(.2,.16,night));
   // Night: blue-green shadows against warm lamps. Day: a slightly warm, clear afternoon.
   vec3 low=mix(vec3(-.004,.002,.012),vec3(-.008,.006,.02),night),high=mix(vec3(.022,.008,-.02),vec3(.014,.002,-.012),night);
   k+=low*(1.-l)*(1.-l)*smoothstep(0.,.08,l)+high*l;
   vec2 v=(vUv-.5)*shape;k*=1.-mix(.16,.26,night)*smoothstep(.18,1.05,dot(v,v)*1.5);
   c=mix(c,k,grade);}
  gl_FragColor=vec4(c+(noise(gl_FragCoord.xy)-.5)/255.,1.);}`
/** `on()` answers which effects are wanted now; `level` is the quality, 0..2. */
export function createPost(renderer,level,on){
 const scene=new T.Scene(),camera=new T.Camera(),quad=new T.Mesh(new T.PlaneGeometry(2,2)),size=new T.Vector2()
 quad.frustumCulled=false;scene.add(quad)
 const v=value=>({value}),soft=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
 const down=pass(DOWN,{source:v(null),texel:v(new T.Vector2()),first:v(0)}),up=pass(UP,{source:v(null),texel:v(new T.Vector2()),gain:v(.8)},{blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor}),final=pass(FINAL,{source:v(null),glow:v(null),bloom:v(0),grade:v(0),night:v(1),shape:v(new T.Vector2(1,1))})
 let main=null,chain=[],want=null
 const release=()=>{main?.dispose();main=null;for(const t of chain)t.dispose();chain=[]}
 function prepare(){
  renderer.getDrawingBufferSize(size)
  if(!main||main.width!==size.x||main.height!==size.y){
   release();main=new T.WebGLRenderTarget(size.x,size.y,{samples:4,colorSpace:T.SRGBColorSpace,generateMipmaps:false,resolveDepthBuffer:false});main.isXRRenderTarget=true;main.texture.internalFormat='RGBA8' // plain bytes; the resolve fails when texture and samples differ
  }
  if(want.bloom&&!chain.length)chain=pyramid(size.x,size.y,level?.5:.25,[4,6,7][level]).map(([w,h])=>new T.WebGLRenderTarget(w,h,{type:soft?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false,generateMipmaps:false}))
  if(!want.bloom&&chain.length){for(const t of chain)t.dispose();chain=[]}
 }
 const draw=(material,target)=>{quad.material=material;renderer.setRenderTarget(target);renderer.render(scene,camera)}
 return {
  /** Everything drawn until end() goes through the effects. */
  begin(need=false){want=on();if(!want.bloom&&!want.grade&&!need){if(main)release();want=null;return}prepare();renderer.setRenderTarget(main)},
  /** What has been drawn since begin(), for the drops on the windscreen. */
  get picture(){return main},
  end(night){
   if(!want)return
   const auto=renderer.autoClear
   if(want.bloom&&chain.length){
    let from=main;down.uniforms.first.value=1
    for(const t of chain){down.uniforms.source.value=from.texture;down.uniforms.texel.value.set(1/from.width,1/from.height).multiplyScalar(from===main?Math.max(1,from.width/t.width/2):1);draw(down,t);down.uniforms.first.value=0;from=t}
    renderer.autoClear=false
    for(let i=chain.length-1;i--;){const s=chain[i+1];up.uniforms.source.value=s.texture;up.uniforms.texel.value.set(1/s.width,1/s.height);draw(up,chain[i])}
    renderer.autoClear=auto
   }
   const u=final.uniforms;u.source.value=main.texture;u.glow.value=chain[0]?.texture??null;u.bloom.value=want.bloom&&chain.length?(night?[.5,.6,.68][level]:.14):0;u.grade.value=+want.grade;u.night.value=+night
   const r=main.width/main.height;u.shape.value.set(r>1?1:r,r>1?1/r*1.25:1);draw(final,null)
  },
  /** Called while loading, so that switching an effect on never stalls. */
  compile(){for(const m of [down,up,final]){quad.material=m;renderer.compile(scene,camera)}},
  get active(){return !!main},
  dispose(){release();quad.geometry.dispose();for(const m of [down,up,final])m.dispose()}
 }
}
