// Ground, water and trees of the C1 city. The control map written by tools/c1/ground.mjs holds
// distances to carriageway, footway and greenery, so edges are exact at any viewing range.
import * as T from 'three'
// Smooth noise from a small tiling texture: far cheaper than hashing, and its mipmaps fade it out.
const NOISE=`uniform sampler2D grain;float gh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float gn(vec2 p){return texture2D(grain,p/64.).r;}
`
let shared=null
function grain(){
 if(shared)return shared
 const n=256,d=new Uint8Array(n*n*4),v=Float32Array.from({length:64*64},(_,i)=>hash(i)),at=(x,y)=>v[(y&63)*64+(x&63)]
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const X=x/4,Y=y/4,i=X|0,j=Y|0,s=t=>t*t*(3-2*t),a=s(X-i),b=s(Y-j),o=(at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;d.fill(o*255,(y*n+x)*4,(y*n+x)*4+3);d[(y*n+x)*4+3]=255}
 shared=new T.DataTexture(d,n,n);shared.wrapS=shared.wrapT=T.RepeatWrapping;shared.magFilter=T.LinearFilter;shared.minFilter=T.LinearMipmapLinearFilter;shared.generateMipmaps=true;shared.needsUpdate=true;return shared
}
const world=s=>{s.uniforms.grain={value:grain()};s.vertexShader='varying vec3 vWorld;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vWorld=(modelMatrix*vec4(transformed,1.)).xyz;')}
export function groundMaterial(map,night,wet={value:0}){
 map.colorSpace=T.NoColorSpace;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;map.needsUpdate=true
 const m=new T.MeshStandardMaterial({map,roughness:.95,metalness:0,side:T.DoubleSide})
 m.onBeforeCompile=s=>{world(s);s.uniforms.night=night;s.uniforms.wet=wet
  s.fragmentShader='uniform float night,wet;varying vec3 vWorld;\n'+NOISE+'float bump,lampLight;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec4 field=texture2D(map,vMapUv);vec3 dist=(field.rgb-.50196)*12.;lampLight=(1.-field.a)*1.2;
   vec2 p=vWorld.xz;float px=max(length(dFdx(p)),length(dFdy(p))),fine=1.-smoothstep(.04,.35,px),mid=1.-smoothstep(.3,2.5,px),aa=max(px*.6,.02);
   float n1=gn(p*.35),n2=gn(p*2.3),n3=gn(p*23.);
   float road=smoothstep(-aa,aa,dist.r),walk=smoothstep(-aa,aa,dist.g)*(1.-road),green=smoothstep(-aa-.15,aa+.15,dist.b+(n2-.5)*.5)*(1.-road)*(1.-walk);
   // Lots and yards: concrete, older asphalt, gravel in large patches.
   vec3 col=mix(vec3(.205,.2,.19),vec3(.13,.13,.132),smoothstep(.42,.62,gn(p*.045)))*(.86+.28*mix(.5,n2,mid));
   vec2 slab=abs(fract(p/3.)-.5);col*=1.-.16*fine*smoothstep(.485,.497,max(slab.x,slab.y));
   vec3 grass=mix(vec3(.052,.082,.026),vec3(.105,.12,.045),n1)*(.7+.6*mix(.5,gn(p*5.),mid));grass=mix(grass,vec3(.13,.1,.066),smoothstep(.62,.82,gn(p*.13+7.))*.8);col=mix(col,grass,green);
   // Footway: 30 cm paving, tactile strip, darker joint at the kerb.
   vec2 tile=p/.3;tile.x+=floor(tile.y)*.5;vec2 joint=abs(fract(tile)-.5);vec3 pave=mix(vec3(.3,.285,.262),vec3(.24,.225,.215),step(.5,gn(p*.02+3.)))*(.9+.2*mix(.5,gh(floor(tile)),fine));pave*=1.-.3*fine*smoothstep(.45,.49,max(joint.x,joint.y));
   float strip=smoothstep(aa,-aa,abs(dist.g-1.25)-.15)*step(1.9,dist.g+.65);col=mix(col,pave,walk);
   // Carriageway: aggregate, wheel wear, patches, gutter.
   vec3 tar=vec3(.062,.063,.066)*(.82+.36*n1)*(.9+.2*mix(.5,n3,fine));tar=mix(tar,vec3(.043),smoothstep(.72,.76,gn(p*.11+19.))*.6);
   float gutter=smoothstep(.45+aa,.45-aa,dist.r);tar=mix(tar,vec3(.19,.187,.18),gutter*.8);
   col=mix(col,tar,road);
   float kerb=smoothstep(.17+aa,.17-aa,abs(dist.r+.1))*step(-.6,dist.g)*(1.-smoothstep(1.,3.,px));col=mix(col,vec3(.36,.355,.335),kerb);
   bump=(n3*fine*.5+n2*mid)*(green>.5?1.:.35);diffuseColor.rgb=col*(1.-.38*wet*(1.-.6*green));`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(.94,.78,road),mix(.5,.2,road),wet*(1.-green));')
   .replace('#include <normal_fragment_maps>','{vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),r1=cross(b,normal),r2=cross(normal,a);float det=dot(a,r1);vec3 g=sign(det)*(dFdx(bump)*r1+dFdy(bump)*r2);normal=normalize(abs(det)*normal-g*.05);}')
   .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*lampLight*night*1.9;')
 }
 m.customProgramCacheKey=()=>'c1-ground';return m
}
export function paintMaterial(night){
 const m=new T.MeshStandardMaterial({color:0xd8d6cc,roughness:.75,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,side:T.DoubleSide})
 m.onBeforeCompile=s=>{world(s);s.uniforms.night=night;s.fragmentShader='uniform float night;varying vec3 vWorld;\n'+NOISE+s.fragmentShader.replace('#include <map_fragment>','float worn=gn(vWorld.xz*3.1)*.6+gn(vWorld.xz*17.)*.4;diffuseColor.rgb*=mix(.42,1.,smoothstep(.22,.5,worn));').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.82,.58)*night*.1;')}
 m.customProgramCacheKey=()=>'c1-paint';return m
}
export function waterMaterial(){
 const time={value:0},m=new T.MeshStandardMaterial({color:0x0d1f22,roughness:.09,metalness:.25,envMapIntensity:1.3,side:T.DoubleSide})
 m.onBeforeCompile=s=>{world(s);s.uniforms.time=time;s.fragmentShader='uniform float time;varying vec3 vWorld;\n'+NOISE+s.fragmentShader.replace('#include <normal_fragment_maps>',`
  {vec2 p=vWorld.xz;float px=max(length(dFdx(p)),length(dFdy(p))),f=1.-smoothstep(.1,1.6,px),e=.12;vec2 q=p*.8+time*.13,r=p*2.3-time*vec2(.21,.09);
  vec2 d=vec2(gn(q+vec2(e,0.))-gn(q-vec2(e,0.)),gn(q+vec2(0.,e))-gn(q-vec2(0.,e)))+.5*vec2(gn(r+vec2(e,0.))-gn(r-vec2(e,0.)),gn(r+vec2(0.,e))-gn(r-vec2(0.,e)));
  normal=normalize((viewMatrix*vec4(-d.x*f*.5,1.,-d.y*f*.5,0.)).xyz);}`)}
 m.customProgramCacheKey=()=>'c1-water';return {material:m,time}
}
export function bankMaterial(){
 const m=new T.MeshStandardMaterial({color:0x77756c,roughness:.93,side:T.DoubleSide})
 m.onBeforeCompile=s=>{world(s);s.fragmentShader='varying vec3 vWorld;\n'+NOISE+s.fragmentShader.replace('#include <map_fragment>','float px=length(fwidth(vWorld));diffuseColor.rgb*=(.62+.5*gn(vec2((vWorld.x+vWorld.z)*.7,vWorld.y*.25)))*(1.-.25*smoothstep(.46,.49,abs(fract(vWorld.y*.8)-.5))*(1.-smoothstep(.1,.6,px)))*mix(.45,1.,smoothstep(.2,1.6,vWorld.y));')}
 m.customProgramCacheKey=()=>'c1-bank';return m
}
const hash=n=>{const v=Math.sin(n*91.7+3.1)*43758.5;return v-Math.floor(v)}
/** Unit tree, one metre tall: tapered trunk plus leaf cards on a rounded crown. */
export const FAR_CARDS=9
export function treeGeometry(cards=26){
 const p=[],n=[],u=[],ix=[],kind=[]
 for(const [a,b,w0,w1] of [[0,.42,.028,.018]])for(let i=0;i<5;i++){const o=p.length/3;for(const [t,h,w] of [[i,a,w0],[i+1,a,w0],[i+1,b,w1],[i,b,w1]]){const q=t/5*Math.PI*2;p.push(Math.cos(q)*w,h,Math.sin(q)*w);n.push(Math.cos(q),0,Math.sin(q));u.push(0,0);kind.push(0)}ix.push(o,o+2,o+1,o,o+3,o+2)}
 for(let i=0;i<cards;i++){
  const big=i<FAR_CARDS,m0=big?FAR_CARDS:cards-FAR_CARDS,j0=big?i:i-FAR_CARDS,y=1-2*(j0+.5)/m0,r=Math.sqrt(1-y*y),a=i*2.39996,k=big?.62:.72+.28*hash(i),c=[Math.cos(a)*r*.33*k,.66+y*.27*k,Math.sin(a)*r*.33*k],s=big?.23:.14+.06*hash(i+40)
  const t=hash(i+7)*Math.PI*2,e=(hash(i+17)-.5)*1.7,f=[Math.cos(t)*Math.cos(e),Math.sin(e),Math.sin(t)*Math.cos(e)],g=[-Math.sin(t),0,Math.cos(t)],h=[f[1]*g[2]-f[2]*g[1],f[2]*g[0]-f[0]*g[2],f[0]*g[1]-f[1]*g[0]],o=p.length/3
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const v=[0,1,2].map(j=>c[j]+(g[j]*x+h[j]*z)*s),m=[v[0],(v[1]-.6)*1.1,v[2]],l=Math.hypot(...m)||1;p.push(...v);n.push(m[0]/l,m[1]/l,m[2]/l);u.push((x+1)/2,(z+1)/2);kind.push(1)}ix.push(o,o+1,o+2,o,o+2,o+3)
 }
 const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(p,3));q.setAttribute('normal',new T.Float32BufferAttribute(n,3));q.setAttribute('uv',new T.Float32BufferAttribute(u,2));q.setAttribute('leafy',new T.Float32BufferAttribute(kind,1));q.setIndex(ix);q.userData.far=30+FAR_CARDS*6;return q
}
export const releaseGrain=()=>{shared?.dispose();shared=null}
export function treeMaterial(night){
 const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');let seed=5;const r=()=>hash(seed++)
 for(let i=0;i<330;i++){const a=r()*Math.PI*2,d=Math.sqrt(r())*104,g=120+r()*135;x.save();x.translate(128+Math.cos(a)*d,128+Math.sin(a)*d);x.rotate(r()*6.3);x.fillStyle=`rgb(${g},${g},${g})`;x.beginPath();x.ellipse(0,0,8+r()*7,3.5+r()*3,0,0,7);x.fill();x.restore()}
 const map=new T.CanvasTexture(c);map.anisotropy=4
 const m=new T.MeshStandardMaterial({map,roughness:.9,side:T.DoubleSide,alphaTest:.4})
 m.onBeforeCompile=s=>{s.uniforms.night=night
  s.vertexShader='attribute vec4 place,extent,shade;attribute float leafy;varying vec3 vShade;varying float vLeaf,vUp;\n'+s.vertexShader
   .replace('#include <beginnormal_vertex>','float ya=place.w*6.2831853;mat3 turn=mat3(cos(ya),0.,-sin(ya),0.,1.,0.,sin(ya),0.,cos(ya));vec3 objectNormal=turn*normal;')
   .replace('#include <begin_vertex>','vec3 size=extent.xyz*327.675;float form=floor(shade.a*255.+.5);vec3 q=position;if(form==1.){q.xz*=.72;q.y=mix(q.y,q.y*1.04,leafy);}if(form==2.)q.y=(q.y-.36)*1.35;vShade=shade.rgb;vLeaf=leafy;vUp=position.y;vec3 transformed=turn*(q*size)+vec3(place.x*255.99609,place.z*511.99219-20.,-place.y*255.99609);')
  s.fragmentShader='uniform float night;varying vec3 vShade;varying float vLeaf,vUp;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec4 leaf=texture2D(map,vMapUv);float level=max(0.,log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*256.));
   if(vLeaf>.5){diffuseColor.rgb=pow(vShade,vec3(2.2))*(.4+.7*leaf.r/max(leaf.a,.2))*mix(1.,.55,night)*mix(.5,1.15,smoothstep(.36,.95,vUp));diffuseColor.a=leaf.a*(1.+level*.3);}
   else diffuseColor.rgb=vec3(.085,.066,.05);`)
   .replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;','float faceDirection=1.;'))
 }
 m.customProgramCacheKey=()=>'c1-tree';const free=m.dispose.bind(m);m.dispose=()=>{map.dispose();free()};return m
}
