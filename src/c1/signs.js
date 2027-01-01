// Lit signs of the C1 city. signs_<zone>.bin has the layout of the kit files (see plant() in
// facade.js); `shade` holds the light a design gives off and, in its last byte, the design.
import * as T from 'three'
import {glowing} from './post.js'
import {SIZE,TILES,NEON,METAL} from './sign-tiles.js'
const PLACE=`float ya=place.w*6.2831853;mat3 turn=mat3(cos(ya),0.,-sin(ya),0.,1.,0.,sin(ya),0.,cos(ya));`
const MOVE=`vec3(place.x*255.99609,place.z*511.99219-20.,-place.y*255.99609)`
/** The picture: colour, with the lit parts in alpha (see tools/signs/atlas.mjs). */
export async function signTexture(bytes,anisotropy){
 const image=await createImageBitmap(new Blob([bytes],{type:'image/webp'}),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),t=new T.Texture(image);t.addEventListener('dispose',()=>image.close())
 t.flipY=false;t.premultiplyAlpha=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=anisotropy;t.needsUpdate=true;return t
}
const tiles=()=>TILES.map(([x,y,w,h])=>new T.Vector4(x/SIZE,y/SIZE,w/SIZE,h/SIZE))
export function signMaterial(map,night){
 const m=new T.MeshStandardMaterial({roughness:.5,metalness:0})
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{night,signs:{value:map},tiles:{value:tiles()}})
  s.vertexShader=`attribute vec4 place,extent,shade;uniform vec4 tiles[${TILES.length}];varying vec2 vSpot;flat varying vec4 vTile;flat varying float vShow,vTube;\n`+s.vertexShader
   .replace('#include <beginnormal_vertex>',PLACE+'vec3 objectNormal=turn*normal;')
   .replace('#include <begin_vertex>',`vec3 size=extent.xyz*327.675;float design=floor(shade.a*255.+.5);bool tall=size.x<size.z;vTube=${NEON.map(n=>`design==${n}.`).join('||')}?1.:0.;
    vec3 face=normal,right=cross(vec3(0.,1.,0.),face);vShow=design<${METAL}.&&(tall?abs(face.x)>.5:face.z>.5)?1.:0.;
    vSpot=vec2(dot(position,right)+.5,1.-position.y);vTile=tiles[int(min(design,${TILES.length-1}.))];
    vec3 transformed=turn*(position*size)+${MOVE};`)
  s.fragmentShader='uniform sampler2D signs;uniform float night;varying vec2 vSpot;flat varying vec4 vTile;flat varying float vShow,vTube;vec3 lamps;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    vec4 art=texture2D(signs,vTile.xy+clamp(vSpot,.004,.996)*vTile.zw);float on=clamp((art.a*255.-77.)/178.,0.,1.);
    lamps=art.rgb*on*vShow;
    // Glass tubes are pale and dull until they are switched on.
    if(vTube>.5)art.rgb=mix(art.rgb,mix(vec3(.02,.022,.026),mix(vec3(.5,.52,.54),art.rgb,.62)*.85,smoothstep(.5,.95,on)),1.-night);
    diffuseColor.rgb=mix(vec3(.05,.055,.06),art.rgb,vShow);`)
   .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=lamps*mix(vTube>.5?0.:.1,1.25,night);');glowing(s,.8)
 }
 m.customProgramCacheKey=()=>'c1-signs';return m
}
/** Coloured light on the wall behind a sign. */
export function signGlow(night){
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,uniforms:{night,haze:{value:.0016}},
  vertexShader:`attribute vec4 place,extent,shade;varying vec2 vAt;varying float vFar;flat varying vec2 vHalf;flat varying vec3 vLight;flat varying vec4 vRoom;
   void main(){${PLACE}vec3 size=extent.xyz*327.675;float design=floor(shade.a*255.+.5);bool tall=size.x<size.z,none=design>=16.&&design<28.||design>=${METAL}.;
    vHalf=vec2(tall?.1:size.x*.5,size.y*.5);vAt=position.xy*2.*(vHalf+vec2(3.2));vLight=shade.rgb;float room=floor(extent.w*65535.+.5);vRoom=(vec4(mod(room,16.),mod(floor(room/16.),16.),mod(floor(room/256.),16.),floor(room/4096.))+.3)*.22;
    vec3 p=none?vec3(0.):vec3(vAt.x,vAt.y+size.y*.5,-size.z*.5-(tall?.22:.02));
    vec4 v=modelViewMatrix*vec4(turn*p+${MOVE},1.);vFar=-v.z;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`uniform float night,haze;varying vec2 vAt;varying float vFar;flat varying vec2 vHalf;flat varying vec3 vLight;flat varying vec4 vRoom;
   void main(){vec2 over=vec2(vAt.x>0.?vAt.x-vHalf.x-vRoom.x:-vAt.x-vHalf.x-vRoom.y,vAt.y>0.?vAt.y-vHalf.y-vRoom.z:-vAt.y-vHalf.y-vRoom.w);float edge=max(over.x,over.y);if(edge>0.)discard;vec2 q=max(abs(vAt)-vHalf,0.);float d=length(q),fall=exp(-d*1.15)*smoothstep(3.1,1.6,d)*smoothstep(0.,-1.1,edge);
    gl_FragColor=vec4(vLight*fall*night*.42*exp(-vFar*vFar*haze*haze),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
 m.customProgramCacheKey=()=>'c1-sign-glow';return m
}
/** Flat card for the glow; plant() expects these two extra attributes. */
export function glowShape(){const g=new T.PlaneGeometry(1,1);g.setAttribute('leafy',new T.BufferAttribute(new Float32Array(4),1));return g}
