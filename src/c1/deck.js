// The one carriageway surface of the whole C1. Texture coordinates follow bayside.glb:
// u = (4.5 - lateral)/4.5 and v = 1 - distance/5, so neighbouring stretches join without a seam.
import * as T from 'three'
const PATTERN=`
 float dh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float deckWorn,deckPatch;
 void deckWear(vec2 uv,out float shade){
  float lane=uv.x*4.5,travel=uv.y*5.,side=step(4.5,lane),across=mod(lane,4.5),aa=fwidth(travel)+.01,ab=fwidth(lane)+.01;
  // Two polished wheel tracks in each lane and a faint oil line between them.
  float mid=abs(across-2.25+.09*sin(travel*.061+side*2.)),track=exp(-pow((mid-.82)/.27,2.));
  float oil=exp(-pow(mid/.34,2.));
  // Resurfaced patches: some 23 m cells of a lane hold one, with a sealed edge.
  float cell=floor(travel/23.),h=dh(vec2(cell,side+7.)),at=fract(travel/23.)*23.;
  float from=2.+9.*dh(vec2(cell,side+3.)),len=3.+8.*dh(vec2(cell,side+5.)),l0=.22+1.5*step(.5,dh(vec2(cell,side+9.))),l1=4.28-1.2*step(.6,dh(vec2(cell,side+11.)));
  float inl=min(at-from,from+len-at),inw=min(across-l0,l1-across);
  float patched=step(.7,h)*smoothstep(-aa,aa,inl)*smoothstep(-ab,ab,inw);
  float seal=step(.7,h)*max(smoothstep(.05+aa,.05,abs(inl))*step(-.05,inw),smoothstep(.05+ab,.05,abs(inw))*step(-.05,inl))*.8;
  float joint=smoothstep(.035+aa,.035,abs(fract(travel/45.+.5)-.5)*45.);
  float edge=smoothstep(3.75,4.5,abs(lane-4.5));
  deckWorn=track;deckPatch=patched;
  shade=(1.-.17*track)*(1.-.09*oil)*(1.-(.1+.12*dh(vec2(cell,side+13.)))*patched)*(1.-.45*seal)*(1.-.5*joint)*(1.-.34*edge);
 }`
/** `source` is the textured asphalt of bayside.glb; its textures are shared, not copied. */
export function deckMaterial(source,level){
 const m=source.clone();m.side=T.DoubleSide;m.normalScale=new T.Vector2(.62,.62)
 if(!level){m.normalMap=null;m.roughnessMap=m.metalnessMap=null;m.roughness=.86;m.metalness=0}
 m.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+PATTERN)
   .replace('#include <map_fragment>',`#include <map_fragment>
   {float wear;deckWear(vMapUv,wear);
    // Broad mottling hides the five-metre repeat of the picture.
    float even=max(.01,textureLod(map,vMapUv,9.).g),m1=texture2D(map,vMapUv*vec2(.23,.091)+.37,1.).g/even,m2=texture2D(map,vMapUv*vec2(.071,.033)+.71,1.).g/even;
    diffuseColor.rgb*=wear*mix(1.,clamp(m1*m2,.7,1.35),.3);}`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor-.13*deckWorn-.07*deckPatch,.3,1.);`)}
 m.customProgramCacheKey=()=>'c1-deck';return m
}
