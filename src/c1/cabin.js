// AKARI's 3D cockpit. It lives in its own car-fixed scene (x = car left, y up, z ahead) and is
// drawn over the world with the same lens, so it never shakes or clips against the city.
import * as T from 'three'
import {normalizeDriverSide} from '../cockpit.js'
import {INSIDE_ONLY} from './doors.js'
import {createWiper} from './wiper.js'
export const EYE={height:.935,back:.15,side:.36}
/** Width / height and vertical field of view of each mirror glass. */
export const GLASS={center:{aspect:4.03,fov:26},left:{aspect:1.71,fov:40},right:{aspect:1.71,fov:40}}
export const eyeSide=side=>normalizeDriverSide(side)==='left'?EYE.side:-EYE.side
const NAMES={center:'MirrorC',left:'MirrorL',right:'MirrorR'}
export function createCabin(root,mirrors,paint){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.02,30),owned=[],keep=x=>(owned.push(x),x),node=n=>root.getObjectByName(n)
 scene.add(root)
 const hemi=new T.HemisphereLight(0xdfeaff,0x3a3438,1),sun=new T.DirectionalLight(0xfff0d6,1),glow=new T.PointLight(0x7fe6ee,.05,1.6,1.4);scene.add(hemi,sun,sun.target,glow)
 const driver=node('Driver'),wheel=node('WheelSpin'),pivot=node('MirrorPivot'),strips=new Set()
 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const t=keep(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return {x:c.getContext('2d'),t,w,h}}
 const cluster=canvas(640,264),display=canvas(512,202)
 // Live pictures: glTF counts v downwards, canvases and render targets upwards.
 const picture=(mesh,map)=>{
  const uv=mesh.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i))
  mesh.material=keep(new T.MeshBasicMaterial({map,toneMapped:false}));mesh.renderOrder=1
 }
 const meshes=[];root.traverse(o=>{if(o.isMesh)meshes.push(o)})
 const under=n=>meshes.find(m=>{for(let o=m;o;o=o.parent)if(o.name===n)return true;return false})
 const live={cluster:under('Cluster'),display:under('Display')};for(const k in NAMES)live[k]=under(NAMES[k])
 for(const m of meshes){
  m.frustumCulled=false;const a=m.material
  if(a.name==='Paint'){a.color.setHex(paint);a.roughness=.46;a.clearcoatRoughness=.4}if(a.name==='Ambient'||a.name==='Amber')strips.add(a)
 }
 picture(live.cluster,cluster.t);picture(live.display,display.t)
 const dark=keep(new T.MeshBasicMaterial({color:0x05070a}))
 for(const m of mirrors)picture(live[m.kind],m.rt.texture)
 const glass=Object.fromEntries(mirrors.map(m=>[m.kind,live[m.kind].material]))
 // Helper strip under the header: all three views, whichever way the driver looks.
 const strip=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,2),frame=keep(new T.MeshBasicMaterial({color:0x0b1119})),insets=[]
 for(const m of mirrors){
  const g=new T.Group(),edge=new T.Mesh(keep(new T.PlaneGeometry(1,1)),frame),view=new T.Mesh(keep(new T.PlaneGeometry(1,1)),glass[m.kind]);edge.position.z=-1;view.position.z=-.9;g.add(edge,view);strip.add(g);insets.push({kind:m.kind,edge,view})
 }
 const wiper=createWiper(root)
 let aspect=1,side='right',mode='both',angle=0,seen='',shown='',clock=0
 function layout(){
  // Heights are fractions of the screen; the two side views flank the centre one.
  const h=.15,k=Math.min(1,aspect/1.5)*h,w={left:k*1.71,center:k*4.03,right:k*1.71},gap=.012,y=1-2*Math.max(72,innerHeight*.11)/innerHeight-k/2 // below the race clock
  for(const i of insets){const x=i.kind==='center'?0:(i.kind==='left'?-1:1)*(w.center/2+gap+w[i.kind]/2);i.view.scale.set(w[i.kind],k,1);i.edge.scale.set(w[i.kind]+.012,k+.012,1);i.view.position.x=i.edge.position.x=x;i.view.position.y=i.edge.position.y=y}
  flat.left=-aspect;flat.right=aspect;flat.updateProjectionMatrix()
 }
 function seat(next){side=normalizeDriverSide(next);const x=eyeSide(side);driver.position.x=x;wiper.seat(x);pivot.rotation.y=-Math.sign(x)*.35;camera.position.set(x,EYE.height,-EYE.back);camera.lookAt(x,EYE.height-.65,-EYE.back+28);glow.position.set(x,.62,.12)}
 function resize(a){aspect=a;layout()}
 function setMode(next){if(next===mode&&shown)return;mode=shown=next;for(const m of mirrors)live[m.kind].material=mode==='off'?dark:glass[m.kind]}
 const text=(c,s,x,y,size,color,align='center',weight='bold')=>{c.fillStyle=color;c.font=`${weight} ${size}px "Segoe UI",system-ui,sans-serif`;c.textAlign=align;c.fillText(s,x,y)}
 function gauges(p,info,dt){
  // Road-wheel angle to hand-wheel angle, eased like a real pair of hands.
  const goal=Math.max(-2.3,Math.min(2.3,(p.steer||0)*9));angle+=(goal-angle)*(1-Math.exp(-dt*14));wheel.rotation.z=-angle
  const kph=Math.round(Math.abs(p.speed)*3.6),gear=p.gear||'N',boost=Math.round(p.boost),state=p.impact>0?'IMPACT':p.drift?'DRIFT':'',key=[kph,gear,boost,state,info.lap].join()
  if(key!==seen){
   seen=key;const {x:c,w,h}=cluster;c.fillStyle='#050d14';c.fillRect(0,0,w,h)
   for(let i=0;i<30;i++){c.fillStyle=i<kph/11?i>24?'#ff5a4a':'#5ce6ec':'#152a36';c.fillRect(112+i*14,20,10,20)}
   text(c,String(kph),w/2,150,104,'#eefaff');text(c,'km/h',w/2,184,24,'#5ce6ec');text(c,gear,w/2+150,172,66,gear==='R'?'#ffb54a':'#5ce6ec');text(c,info.lap,w/2-150,168,40,'#eefaff')
   c.fillStyle='#152a36';c.fillRect(w/2-110,206,220,12);c.fillStyle='#66e5ec';c.fillRect(w/2-110,206,2.2*boost,12);text(c,state||'BOOST '+boost+'%',w/2,246,20,state==='IMPACT'?'#ff7a72':state?'#eabf68':'#8ba4b5');cluster.t.needsUpdate=true
  }
  clock+=dt;if(clock<.1)return;clock=0
  const {x:c,w,h}=display;c.fillStyle='#050d14';c.fillRect(0,0,w,h);text(c,info.title,28,44,30,'#5ce6ec','left');text(c,info.time,28,92,44,'#eefaff','left');text(c,'BEST '+info.best,28,128,24,'#8ba4b5','left');if(info.place)text(c,'P'+info.place,w-30,118,92,'#eefaff','right');display.t.needsUpdate=true
 }
 /** `yaw` is the car's heading in the world, `sunAt` the direction towards the sun. */
 function draw(renderer,world,night,fov,yaw,sunAt,behind=null){
  if(camera.fov!==fov||camera.aspect!==aspect){camera.fov=fov;camera.aspect=aspect;camera.updateProjectionMatrix()}
  scene.environment=world.environment;scene.environmentIntensity=night?.55:.42;scene.environmentRotation.y=-yaw
  hemi.intensity=night?1.0:1.15;sun.intensity=night?.12:1.5;sun.color.setHex(night?0x91adff:0xfff0d6);sun.position.copy(sunAt).applyAxisAngle(T.Object3D.DEFAULT_UP,-yaw);glow.intensity=night?.22:.02
  for(const m of strips)m.emissiveIntensity=night?1:.35
  const clear=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,camera);if(wiper.on&&behind){wiper.see(behind.texture,behind.width,behind.height);renderer.render(wiper.group,camera)}if(mode==='both'){renderer.clearDepth();renderer.render(strip,flat)}renderer.autoClear=clear
 }
 /** The same cabin for the car seen from outside with its doors open; geometry and materials are shared. */
 function exterior(){
  const copy=new T.Group(),inner=root.clone();copy.add(inner);const drop=[]
  inner.traverse(o=>{if(!o.isMesh)return;if(INSIDE_ONLY.test(o.name))drop.push(o);else if(o.name==='MirrorC')o.material=dark;else o.receiveShadow=true})
  for(const o of drop)o.removeFromParent()
  const seatAt=inner.getObjectByName('Driver'),hands=inner.getObjectByName('WheelSpin')
  copy.userData.sync=night=>{seatAt.position.copy(driver.position);hands.rotation.copy(wheel.rotation);for(const m of strips)m.emissiveIntensity=night?1:.35}
  return copy
 }
 seat(side);resize(1);setMode('both')
 return {scene,camera,wiper,exterior,seat,resize,setMode,gauges,draw,
  dispose(){
   wiper.dispose();scene.remove(root);for(const m of meshes){m.geometry.dispose();for(const a of [m.material].flat()){for(const v of Object.values(a))if(v?.isTexture&&!v.isRenderTargetTexture){v.dispose();v.source?.data?.close?.()}a.dispose()}}
   for(const x of owned)x.dispose()}
 }
}
