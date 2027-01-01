// Sky, light, facade and car materials of the accepted Phase4A2a look.
import * as T from 'three'
import {facadeMaterial,plantMaterial} from './facade.js'
import {signMaterial,signGlow,glowShape,signTexture} from './signs.js'
import {glows} from './post.js'
import {deckMaterial} from './deck.js'
import {wetness} from './wet.js'
import {createShade} from './shade.js'
import {groundMaterial,paintMaterial,waterMaterial,bankMaterial,treeMaterial,treeGeometry,releaseGrain} from './ground.js'
const vec=(...a)=>new T.Vector3(...a)
export function createLook(scene,renderer,level=1){
 const iron=new Set(),glow=new Set(),owned=[],keep=x=>(owned.push(x),x)
 const sun=new T.DirectionalLight(0xfff0d6,2.2),hemi=new T.HemisphereLight(0xe3f0ff,0x9e8274,1.9)
 const SPAN=[32,42,54][level],MAP=[1024,2048,4096][level];sun.shadow.mapSize.set(MAP,MAP)
 Object.assign(sun.shadow.camera,{left:-SPAN,right:SPAN,top:SPAN,bottom:-SPAN,near:2,far:260});sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00024;sun.shadow.normalBias=.024
 scene.add(sun,hemi,sun.target)
 // The shadow map moves in whole texels, otherwise every edge crawls while driving.
 const SUN=vec(-64,82,37),basis=new T.Matrix4().lookAt(SUN,vec(0,0,0),vec(0,1,0)),back=basis.clone().invert(),spot=vec(0,0,0),texel=2*SPAN/MAP
 const still=p=>{spot.copy(p).applyMatrix4(back);spot.x=Math.round(spot.x/texel)*texel;spot.y=Math.round(spot.y/texel)*texel;sun.target.position.copy(spot.applyMatrix4(basis));sun.position.copy(spot).add(SUN)}
 // Clear sky by day and night are built at once, the two rainy ones when they are first wanted.
 const skies={},env=(dark,rain)=>skies[+dark+2*rain]??=(()=>{
  const w=1024,h=512,data=new Float32Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=x/w,v=y/h-.5,b=Math.sin(x*.073)+Math.cos(x*.28)+Math.sin(x*.62)
   const ht=.022+.09*Math.abs(Math.sin(Math.floor(x/13)*25))
   const light=rain?0:Math.exp(-((u-.78)**2+(v-.21)**2)*77),cloud=Math.max(0,Math.sin(x*.042+y*.032)+Math.sin(x*.009-y*.092)+Math.cos(x*.014+y*.085)-1.2)*.07
   const c=rain?dark?[.02,.024,.036]:[.4,.45,.5]:dark?[.006,.016,.053]:[.083,.31,.69],f=Math.exp(-Math.abs(v)*9)
   for(let k=0;k<3;k++){
    let j=c[k]+f*(dark?.054:rain?.3:.8)+light*(dark?.02:3)+cloud*(dark?.03:1)
    if(v<ht)j=v<0?(dark?.012:.17):((dark?.018:.24)+b*(dark?.004:.027)+((x%9>2&&y%6>2)?(dark?1.2:.47):0))
    data[(y*w+x)*4+k]=j
   }
   data[(y*w+x)*4+3]=1
  }
  const t=keep(new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType));t.mapping=T.EquirectangularReflectionMapping;t.needsUpdate=true;return t
 })()
 env(false,false);env(true,false)
 const sky=new T.Mesh(keep(new T.SphereGeometry(1550,48,24)),keep(new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{dark:{value:0},rain:{value:0}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 v;uniform float dark,rain;
 float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
 void main(){vec3 n=normalize(v);float a=pow(max(0.,n.y),.48);
 vec3 c=mix(mix(vec3(.65,.93,1.28),vec3(.015,.31,1.25),a*1.28),mix(vec3(.039,.084,.19),vec3(.002,.005,.022),a*1.4),dark);
 float s=max(dot(n,normalize(vec3(-.55,.35,-1.))),0.);
 gl_FragColor=vec4(c+(1.-rain)*(1.-dark)*vec3(1.,.81,.56)*(pow(s,9.)*.34+pow(s,380.)*6.),1.);
 if(rain>0.){ // low cloud; at night the city lights it from below
  vec2 q=n.xz/(max(n.y,0.)+.22);float m=n2(q*.9)*.55+n2(q*2.3+5.)*.3+n2(q*5.1)*.15,low=exp(-max(n.y,0.)*5.);
  vec3 day=mix(vec3(.3,.34,.39),vec3(.56,.6,.64),m)+low*.12,nite=mix(vec3(.011,.014,.022),vec3(.03,.033,.045),m)+vec3(.05,.042,.045)*low;
  gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(day,nite,dark),rain);}
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.a=1.-(1.-rain)*(1.-dark)*.7*pow(s,380.);
 }`})))
 sky.frustumCulled=false;scene.add(sky)
 function texture(c){const t=keep(new T.CanvasTexture(c));t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
 const facade=keep(facadeMaterial(level===2?1024:512,[1,4,8][level])),kit=keep(plantMaterial(facade.night)),water=waterMaterial(),paint=keep(paintMaterial(facade.night)),bank=keep(bankMaterial()),leaves=keep(treeMaterial(facade.night)),crown=keep(treeGeometry([14,22,28][level])),swap={Paint:paint,Water:keep(water.material),Bank:bank},shared=new Set([facade.material,kit,paint,water.material,bank,leaves])
 const plateMap=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle='#eeeeea';x.fillRect(0,0,512,256);x.fillStyle='#163428';x.textAlign='center';x.font='bold 64px sans-serif';x.fillText('品川  330',256,78);x.font='bold 145px monospace';x.fillText('41-95',256,220);return texture(c)})()
 const shade=keep(createShade(level)),deck={asphalt:null,concrete:null},wet=wetness();let dry=null
 function zone(root){
  root.traverse(o=>{
   if(!o.isMesh)return
   if(o.name.startsWith('bldg')){o.material.dispose();o.material=facade.material;o.receiveShadow=true}
   else if(o.name.startsWith('Ground')){const old=o.material;o.material=groundMaterial(old.map,facade.night,wet.wet);old.dispose();o.receiveShadow=true;o.renderOrder=2}
   else if(swap[o.name.split('_')[0]]){o.material.dispose();o.material=swap[o.name.split('_')[0]];o.receiveShadow=true;o.renderOrder=3}
   else if(o.name.startsWith('tran'))o.material.color.setHex(0x53657a)
   else if(o.name.startsWith('brid'))o.material.color.setHex(0x82939e)
  })
 }
 function bayside(root){
  root.traverse(o=>{
   if(!o.isMesh)return
   o.receiveShadow=true;o.castShadow=!/Deck|Lines|Asphalt|Light|Gate_Stripe/.test(o.name)
   if(/Sound|Louvers/.test(o.name)){
    const g=o.geometry,p=g.attributes.position,ix=g.index.array,kept=[]
    for(let i=0;i<ix.length;i+=3){const z=p.getZ(ix[i]);if(z<208||z>390||z>316&&z<358&&p.getX(ix[i])>955)continue;kept.push(ix[i],ix[i+1],ix[i+2])}
    g.setIndex(kept)
   }
   if(/Gallery.*(Panel|Concrete|Charcoal)/.test(o.name)||/Sound.*Panel/.test(o.name)){
    o.material=keep(new T.MeshStandardMaterial({color:0x72b0c8,metalness:.43,roughness:.17,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide}));o.castShadow=false
   }
   if(/(Deck|Bypass)_Asphalt/.test(o.name)){
    o.material=deck.asphalt??=keep(deckMaterial(o.material,level,wet))
   }
   const m=o.material
   if(m.name==='loop'||m.name==='spur'){m.emissive.set(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=.45}
   if(m.emissive.getHex()&&!glow.has(m)){glows(m,m.emissiveMap?.12:.4);m.userData.base=m.emissiveIntensity;glow.add(m)}
   if(m.name==='Concrete'){m.normalScale.setScalar(.62);if(!deck.concrete){deck.concrete=keep(m.clone());deck.concrete.side=T.DoubleSide;if(!level)deck.concrete.normalMap=deck.concrete.roughnessMap=deck.concrete.metalnessMap=null}}
  })
 }
 function tower(root){
  // The building between the legs shares the ivory steel; below 24 m it gets walls and windows.
  let done;root.traverse(o=>{if(!o.isMesh||o.material.name!=='Ivory'||done===o.material)return;done=o.material;done.onBeforeCompile=s=>{
   s.uniforms.night=facade.night;s.vertexShader='varying vec3 vSpot,vSide;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vSpot=(modelMatrix*vec4(position,1.)).xyz-vec3(modelMatrix[3]);vSide=normal;')
   s.fragmentShader='uniform float night;varying vec3 vSpot,vSide;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`if(vSpot.y<24.){
    totalEmissiveRadiance=vec3(0.);diffuseColor.rgb=vec3(.5,.49,.46);
    if(abs(vSide.y)<.5){vec2 q=vec2(dot(vSpot.xz,normalize(vec2(-vSide.z,vSide.x)))/3.,vSpot.y/4.6),w=fwidth(q)+.004,e=abs(fract(q)-.5);float pane=smoothstep(.46+w.x,.46-w.x,e.x)*smoothstep(.3+w.y,.3-w.y,e.y);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.08,.1),pane);float on=fract(sin(dot(floor(q),vec2(12.9,78.2)))*437.5);totalEmissiveRadiance=vec3(1.,.82,.58)*pane*night*(.1+.6*step(.45,on));}
    else diffuseColor.rgb*=.55;
   }`)};done.customProgramCacheKey=()=>'c1-tower'})
  root.traverse(o=>{if(o.isMesh&&['Red','Ivory'].includes(o.material.name)){o.material.emissive.setHex(o.material.name==='Red'?0xff4407:0xffaa33);if(!iron.has(o.material)){glows(o.material,.14);iron.add(o.material)}}})
 }
 const reverseGeo=keep(new T.PlaneGeometry(.17,.06)),reverseMat=keep(glows(new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),.5))
 // Height and depth of the plate, then of the reversing lamps (the rivals never reverse).
 let heads=null
 const TAIL={akari:[.545,-2.074,.41,-2.128],'rival-gt':[.515,-2.082],'rival-flat':[.490,-2.107],'rival-drop':[.545,-2.102]}
 function car(source,color,kind='akari',own=false){
  const [plateY,plateZ,lampY,lampZ]=TAIL[kind]
  const body=new T.Group(),t=source.clone(),spin=[],turn=[];let brake,steering
  const under=shade.quad(own)
  const plate=new T.Mesh(keep(new T.PlaneGeometry(.33,.153)),keep(new T.MeshStandardMaterial({map:plateMap})));plate.rotation.y=Math.PI;plate.position.set(0,plateY,plateZ);t.add(plate);body.add(under,t)
  t.traverse(o=>{
   if(o.name.startsWith('Front'))turn.push(o);if(o.name.startsWith('Spin'))spin.push(o);if(o.name==='Steering')steering=o
   if(!o.isMesh)return
   o.castShadow=o.receiveShadow=true
   if(o.material.name==='Lacquer'){o.material=keep(o.material.clone());o.material.color.setHex(color);o.material.roughness=.255}
   if(o.material.name==='Head')o.material=heads??=keep(glows(o.material.clone(),.07))
   if(o.material.name==='Led'){brake=o.material=keep(glows(o.material.clone(),.95));brake.toneMapped=false;brake.emissive.setRGB(1,.05,.05)} // tone mapping turned the red orange
  })
  // Hidden meshes are still compiled during loading, so R never stalls a frame.
  const lamps=(lampY?[-.39,.39]:[]).map(x=>{const m=new T.Mesh(reverseGeo,reverseMat);m.rotation.y=Math.PI;m.position.set(x,lampY,lampZ);m.visible=false;t.add(m);return m})
  return {body,update(p,dt,stop){under.userData.fit(p);for(const l of lamps)l.visible=p.gear==='R';for(const o of turn)o.rotation.y=p.steer;for(const o of spin)o.rotation.x+=p.speed*dt/.342;if(steering)steering.rotation.z=p.steer*9;if(brake)brake.emissiveIntensity=stop?3:.7}}
 }
 function theme(n,rain=false){
  scene.environment=env(n,rain);scene.environmentIntensity=n?rain?.5:.32:.74;sky.material.uniforms.dark.value=+n;sky.material.uniforms.rain.value=wet.wet.value=+rain
  scene.background=new T.Color(n?0x101c36:0xc0d9e8);scene.fog=new T.FogExp2(n?0x1a3158:0xbcd1e5,n?.00155:.00118)
  renderer.toneMappingExposure=n?1.12:1.04
  // Without a sun there is no shadow map, which is the state the night has compiled already.
  sun.intensity=n?.22:2.65;sun.color.setHex(n?0x91adff:0xfff0d6);sun.castShadow=!n&&!rain;hemi.intensity=n?.43:1.8
  facade.night.value=+n
  if(rain){
   scene.fog.color.setHex(n?0x1a2130:0x8d979f);scene.background.copy(scene.fog.color);scene.fog.density=n?.0028:.0036
   sun.intensity=n?.1:.35;sun.color.setHex(n?0x91adff:0xdfe8f0);hemi.intensity=n?.4:1.45;if(!n)facade.night.value=.34
  }
  const c=deck.concrete;if(c){dry??={color:c.color.clone(),rough:c.roughness};c.color.copy(dry.color).multiplyScalar(rain?.66:1);c.roughness=dry.rough*(rain?.5:1)}
  for(const m of iron)m.emissiveIntensity=n?2.4:0
  for(const m of glow)m.emissiveIntensity=m.userData.base*(n?1.45:.42)
 }
 // Signs exist only when the assets contain them.
 const signs={board:null,glow:null,card:null,async open(bytes){const t=keep(await signTexture(bytes,[2,8,16][level]));signs.board=keep(signMaterial(t,facade.night));signs.glow=keep(signGlow(facade.night));signs.card=keep(glowShape());shared.add(signs.board);shared.add(signs.glow)}}
 return {zone,signs,deck,shade,wet,plant:kit,leaves,crown,bayside,tower,car,theme,isShared:m=>shared.has(m),
  tick(p,cam){water.time.value=performance.now()/1000%3600;sky.position.copy(cam.position);still(p)},
  dispose(){releaseGrain();sun.shadow.map?.dispose();for(const x of owned)x.dispose()}}
}
