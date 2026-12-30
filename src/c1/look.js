// Sky, light, facade and car materials of the accepted Phase4A2a look.
import * as T from 'three'
const vec=(...a)=>new T.Vector3(...a)
export function createLook(scene,renderer){
 const walls=new Set(),iron=new Set(),glow=new Set(),owned=[],keep=x=>(owned.push(x),x)
 const sun=new T.DirectionalLight(0xfff0d6,2.2),hemi=new T.HemisphereLight(0xe3f0ff,0x9e8274,1.9)
 sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-54,right:54,top:54,bottom:-54,near:2,far:260});sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00024;sun.shadow.normalBias=.024
 scene.add(sun,hemi,sun.target)
 const env=[false,true].map(dark=>{
  const w=1024,h=512,data=new Float32Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=x/w,v=y/h-.5,b=Math.sin(x*.073)+Math.cos(x*.28)+Math.sin(x*.62)
   const ht=.022+.09*Math.abs(Math.sin(Math.floor(x/13)*25))
   const light=Math.exp(-((u-.78)**2+(v-.21)**2)*77),cloud=Math.max(0,Math.sin(x*.042+y*.032)+Math.sin(x*.009-y*.092)+Math.cos(x*.014+y*.085)-1.2)*.07
   const c=dark?[.006,.016,.053]:[.083,.31,.69],f=Math.exp(-Math.abs(v)*9)
   for(let k=0;k<3;k++){
    let j=c[k]+f*(dark?.054:.8)+light*(dark?.02:3)+cloud*(dark?.03:1)
    if(v<ht)j=v<0?(dark?.012:.17):((dark?.018:.24)+b*(dark?.004:.027)+((x%9>2&&y%6>2)?(dark?1.2:.47):0))
    data[(y*w+x)*4+k]=j
   }
   data[(y*w+x)*4+3]=1
  }
  const t=keep(new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType));t.mapping=T.EquirectangularReflectionMapping;t.needsUpdate=true;return t
 })
 const sky=new T.Mesh(keep(new T.SphereGeometry(1550,48,24)),keep(new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{dark:{value:0}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 v;uniform float dark;
 void main(){vec3 n=normalize(v);float a=pow(max(0.,n.y),.48);
 vec3 c=mix(mix(vec3(.65,.93,1.28),vec3(.015,.31,1.25),a*1.28),mix(vec3(.039,.084,.19),vec3(.002,.005,.022),a*1.4),dark);
 float s=max(dot(n,normalize(vec3(-.55,.35,-1.))),0.);
 gl_FragColor=vec4(c+(1.-dark)*vec3(1.,.81,.56)*(pow(s,9.)*.34+pow(s,380.)*6.),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})))
 sky.frustumCulled=false;scene.add(sky)
 let seed=47;const rand=()=>(seed=seed*16807%2147483647)/2147483647
 function texture(c){const t=keep(new T.CanvasTexture(c));t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
 const styles=['#7593a7','#c1bdb7','#e1e1de','#514e4f','#a4998b','#74919d'].map((color,i)=>{
  const cs=[0,1].map(()=>{const c=document.createElement('canvas');c.width=512;c.height=1024;return c}),[a,e]=cs.map(c=>c.getContext('2d'))
  a.fillStyle=color;a.fillRect(0,0,512,1024);e.fillStyle='black';e.fillRect(0,0,512,1024)
  for(let j=0;j<16;j++)for(let k=0;k<8;k++){
   const x=k*64,y=j*64,h=[56,38,44,46,38,58][i],w=[61,57,43,52,47,60][i],u=x+(64-w)/2,v=y+4
   a.fillStyle='#0003';a.fillRect(x,y,64,3);a.fillRect(x,y,1,64);a.fillStyle='#1c2833';a.fillRect(u,v,w,h)
   const grad=a.createLinearGradient(0,v,0,v+h),lit=rand()
   grad.addColorStop(0,['#364656','#253744','#526270'][j%3]);grad.addColorStop(1,lit>.76?'#9bb6c6':'#53738a')
   a.fillStyle=grad;a.fillRect(u+2,v+2,w-4,h-4)
   if(lit>.59){e.fillStyle=rand()>.5?'#fbd393':'#b6daff';e.globalAlpha=.32+rand()*.65;e.fillRect(u+3,v+4,w-6,h-7)}
   for(const g of [a,e]){
    g.globalAlpha=1;g.fillStyle=g===e?'black':'#182737';g.fillRect(x+31,v,2,h);g.fillRect(u,v+10,w,2)
    if(lit<.31){g.fillStyle=g===a?'#87929b':'#000';g.fillRect(u,v,w,19)}
    if(i===4||i===3){g.fillStyle=g===a?'#262e35':'#000';g.fillRect(x,y+35,64,4);g.fillRect(x,y+49,64,4)}
   }
  }
  const m=keep(new T.MeshStandardMaterial({map:texture(cs[0]),emissiveMap:texture(cs[1]),emissive:0xffffff,emissiveIntensity:0,roughness:i%5===0?.24:.47,metalness:i%5===0?.52:.16,side:T.DoubleSide}))
  // UV and ground darkening follow from world position, so the GLB carries neither.
  m.onBeforeCompile=s=>{
   s.vertexShader='varying float vGroundShade;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vec3 wallAt=(modelMatrix*vec4(position,1.)).xyz;
    vMapUv=vEmissiveMapUv=vec2((abs(normal.z)>.7?wallAt.x:wallAt.z)/19.2,wallAt.y/56.);
    vGroundShade=.57+.43*clamp(wallAt.y/33.,0.,1.);`)
   s.fragmentShader='varying float vGroundShade;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=vGroundShade;')
  }
  m.customProgramCacheKey=()=>'c1-wall';walls.add(m);return m
 })
 const roof=keep(new T.MeshStandardMaterial({color:0x9c9b96,side:T.DoubleSide})),building=[...styles,roof]
 const shared=new Set(building)
 const plateMap=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle='#eeeeea';x.fillRect(0,0,512,256);x.fillStyle='#163428';x.textAlign='center';x.font='bold 64px sans-serif';x.fillText('品川  330',256,78);x.font='bold 145px monospace';x.fillText('41-95',256,220);return texture(c)})()
 const shadowMap=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,14,64,64,64);g.addColorStop(0,'rgba(0,0,0,.88)');g.addColorStop(.62,'rgba(0,0,0,.64)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return keep(new T.CanvasTexture(c))})()
 function zone(root){
  root.traverse(o=>{
   if(!o.isMesh)return
   const wall=/^bldg_\d+__(\d)$/.exec(o.name)
   if(wall){o.material.dispose();o.material=building[+wall[1]];o.receiveShadow=true}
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
   if(/Deck_Asphalt/.test(o.name)){
    const m=o.material=keep(o.material.clone())
    m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     float lane=vMapUv.x*4.5;float travel=vMapUv.y*5.;
     float worn=1.-smoothstep(.04,.29,abs(abs(mod(lane,4.5)-2.25)-.82+.074*sin(travel*.13)));
     float repair=step(.79,fract(travel*.049))*step(.45,fract(lane*.39+.046*sin(travel)));
     diffuseColor.rgb*=1.-.23*worn-.22*repair-.43*smoothstep(3.92,4.5,abs(lane-4.5));`)}
    m.customProgramCacheKey=()=>'c1-deck'
   }
   const m=o.material
   if(m.name==='loop'||m.name==='spur'){m.emissive.set(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=.45}
   if(m.emissive.getHex()&&!glow.has(m)){m.userData.base=m.emissiveIntensity;glow.add(m)}
   if(m.name==='Asphalt'||m.name==='Concrete')m.normalScale.setScalar(.62)
  })
 }
 function tower(root){root.traverse(o=>{if(o.isMesh&&['Red','Ivory'].includes(o.material.name)){o.material.emissive.setHex(o.material.name==='Red'?0xff4407:0xffaa33);iron.add(o.material)}})}
 const reverseGeo=keep(new T.PlaneGeometry(.17,.06)),reverseMat=keep(new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}))
 function car(source,color){
  const body=new T.Group(),t=source.clone(),spin=[],turn=[];let brake,steering
  const shade=new T.Mesh(keep(new T.PlaneGeometry(3.38,6.4)),keep(new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false})));shade.position.y=.035;shade.rotation.x=-Math.PI/2
  const plate=new T.Mesh(keep(new T.PlaneGeometry(.33,.153)),keep(new T.MeshStandardMaterial({map:plateMap})));plate.rotation.y=Math.PI;plate.position.set(0,.408,-2.223);t.add(plate);body.add(shade,t)
  t.traverse(o=>{
   if(o.name.startsWith('Front'))turn.push(o);if(o.name.startsWith('Spin'))spin.push(o);if(o.name==='Steering')steering=o
   if(!o.isMesh)return
   o.castShadow=o.receiveShadow=true
   if(o.material.name==='Lacquer'){o.material=keep(o.material.clone());o.material.color.setHex(color);o.material.roughness=.255}
   if(o.material.name==='Led')brake=o.material=keep(o.material.clone())
  })
  // Hidden meshes are still compiled during loading, so R never stalls a frame.
  const lamps=[-.5,.5].map(x=>{const m=new T.Mesh(reverseGeo,reverseMat);m.rotation.y=Math.PI;m.position.set(x,.47,-2.235);m.visible=false;t.add(m);return m})
  return {body,update(p,dt,stop){for(const l of lamps)l.visible=p.gear==='R';for(const o of turn)o.rotation.y=p.steer;for(const o of spin)o.rotation.x+=p.speed*dt/.342;if(steering)steering.rotation.z=p.steer*9;if(brake)brake.emissiveIntensity=stop?6:1.7}}
 }
 function theme(n){
  scene.environment=env[+n];scene.environmentIntensity=n?.32:.74;sky.material.uniforms.dark.value=+n
  scene.background=new T.Color(n?0x101c36:0xc0d9e8);scene.fog=new T.FogExp2(n?0x1a3158:0xbcd1e5,n?.00155:.00118)
  renderer.toneMappingExposure=n?1.12:1.04
  sun.intensity=n?.22:2.65;sun.color.setHex(n?0x91adff:0xfff0d6);sun.castShadow=!n;hemi.intensity=n?.43:1.8
  for(const m of walls)m.emissiveIntensity=n?1.09:0
  for(const m of iron)m.emissiveIntensity=n?2.4:0
  for(const m of glow)m.emissiveIntensity=m.userData.base*(n?1.45:.42)
 }
 return {zone,bayside,tower,car,theme,isShared:m=>shared.has(m),
  tick(p,cam){sky.position.copy(cam.position);sun.target.position.copy(p);sun.position.copy(p).add(vec(-64,82,37))},
  dispose(){sun.shadow.map?.dispose();for(const x of owned)x.dispose()}}
}
