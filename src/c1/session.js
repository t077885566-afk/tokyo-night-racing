import * as T from 'three'
import {GAME_VERSION} from '../cache.js'
import {openAssets} from './assets.js'
import {competition,step} from './competition.js'
import {RampGate} from './ramp-gate.js'
import {routeFor} from './navigation.js'
import {roam} from './roam.js'
import {Sectors} from './stream.js'
import {street,V} from './street.js'
import {createLook} from './look.js'
import {plant} from './facade.js'
import {createCabin,EYE} from './cabin.js'
import {bindDoors,createDoors} from './doors.js'
import {compiled} from './compile.js'
import {LAMPS} from './shade.js'
import {Skids,grip} from './skid.js'
import {Smoke} from './smoke.js'
import {Rain,covered} from './rain.js'
import {createMirror} from './wet.js'
import {wrongWay} from '../gearbox.js'
export const QUALITY=['low','medium','high']
const COLORS=[0xcb122b,0x2985ff,0xffc725,0x16c496,0xb96afb,0xededeb]
// Body of each grid slot; slot 0 is the player.
const BODIES=['akari','rival-gt','rival-flat','rival-drop','rival-gt','rival-drop'],CARS=[...new Set(BODIES)]
const SUN=new T.Vector3(-64,82,37),UP=new T.Vector3(0,1,0)
/** In the wet the tyres throw up water with speed and hardly smoke. */
export const spray=(p,marks)=>{const mist=Math.max(0,Math.min(1,(Math.abs(p.speed)-12)/40))*.6;return marks.map((m,w)=>w<2?m*.5:mist?.42+.58*Math.min(1,mist+.2*m):0)}
const frame=()=>new Promise(r=>setTimeout(r,0))
/** Everything the Tokyo C1 circuit owns. Creating it downloads, builds and
 * pre-compiles the scene; dispose() releases every GPU resource again. */
export async function createC1(renderer,{quality='medium',night=true,rain=false,mobile=false,signal,progress=()=>{},mirrors=null}={}){
 const marks=[],mark=(event,start,extra)=>marks.push({event,at:Math.round(start),ms:+(performance.now()-start).toFixed(1),...extra})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.08,1800),level=QUALITY.indexOf(quality)
 const saved={exposure:renderer.toneMappingExposure,shadows:renderer.shadowMap.enabled,type:renderer.shadowMap.type}
 let disposed=false,look,sectors,road,cabin,skids,smoke,drizzle,mirror
 const rearTarget=mirrors?.[0].rt??null
 const releaseTree=root=>{scene.remove(root);root.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();for(const m of [o.material].flat())if(!look?.isShared(m)){for(const v of Object.values(m))if(v?.isTexture){v.dispose();v.source?.data?.close?.()}m.dispose()}})}
 function dispose(){
  if(disposed)return;disposed=true
  for(const id of [...sectors?.cache.keys()??[]])sectors.unload(id)
  for(const o of [...scene.children])if(o!==road?.group)releaseTree(o)
  road?.dispose();look?.dispose();cabin?.dispose();skids?.dispose();smoke?.dispose();drizzle?.dispose();mirror?.dispose();scene.clear()
  Object.assign(renderer.shadowMap,{enabled:saved.shadows,type:saved.type});renderer.toneMappingExposure=saved.exposure;renderer.renderLists.dispose()
 }
 try{
 const assets=await openAssets(GAME_VERSION,signal),{manifest}=assets
 const first=mobile?['city']:['city','53393588','53393598']
 const signed=!!manifest.files['signs.webp']
 const names=['course.json','access.json','cockpit.glb',...CARS.map(n=>n+'.glb'),'tower.glb','bayside.glb','structure.glb','equipment.glb',...first.flatMap(z=>['zone_'+z+'.glb','kit_'+z+'.bin','trees_'+z+'.bin',...signed?['signs_'+z+'.bin']:[]]),...signed?['signs.webp']:[]]
 const total=names.reduce((s,n)=>s+manifest.files[n].bytes,0),got=new Map()
 const track=n=>v=>{got.set(n,v);progress(.8*[...got.values()].reduce((a,b)=>a+b,0)/total,'下載場景')}
 const [course,access]=await Promise.all(['course.json','access.json'].map(n=>assets.json(n,track(n))))
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 look=createLook(scene,renderer,level)
 const gate=new RampGate(course,access,{proof:manifest.rampProof})
 const grid=competition(course)
 road=street(grid.view,'inner',0,grid.view.rows.length-1);scene.add(road.group)
 for(let j=0;j<2;j++)for(let i=0;i<20;i++){
  const a=grid.at(j*.55,(i-9.5)*.54),m=new T.Mesh(new T.BoxGeometry(.54,.018,.56),new T.MeshBasicMaterial({color:(i+j)%2?0x111620:0xf7faf4}))
  m.position.set(a.x,a.z+.078,-a.y);m.rotation.y=a.yaw+Math.PI/2;scene.add(m)
 }
 const reveal=[],reach=[[70,200],[130,360],[190,460]][mobile?0:level]
 async function openZone(id){
  const start=performance.now(),watch=n=>first.includes(id)&&!ready?track(n):undefined
  const [root,kit,trees,signs]=await Promise.all([assets.model('zone_'+id+'.glb',watch('zone_'+id+'.glb')),assets.bytes('kit_'+id+'.bin',watch('kit_'+id+'.bin')),assets.bytes('trees_'+id+'.bin',watch('trees_'+id+'.bin')),signed?assets.bytes('signs_'+id+'.bin',watch('signs_'+id+'.bin')):null])
  mark('parse',start,{id});const t=performance.now()
  if(disposed){releaseTree(root);throw Error('closed')}
  look.zone(root);for(const p of [plant(kit,look.plant),plant(trees,look.leaves,look.crown),...signs?[plant(signs,look.signs.board),plant(signs,look.signs.glow,look.signs.card)]:[]]){root.add(p);if(ready)p.userData.lod(camera.position,...reach)}
  if(ready){
   // Upload one mesh per frame so that a zone never lands in a single frame.
   root.traverse(o=>{if(o.isMesh){o.visible=false;reveal.push(o)}})
   scene.add(root);await compiled(renderer,root,camera,scene);if(disposed)throw Error('closed')
  }else scene.add(root)
  mark('prepare',t,{id});return root
 }
 let ready=false
 const bodies={}
 if(signed)await look.signs.open(await assets.bytes('signs.webp',track('signs.webp')))
 sectors=new Sectors(manifest.zones,openZone,root=>{for(let i=reveal.length;i--;)if(!reveal[i].parent||root.getObjectById(reveal[i].id))reveal.splice(i,1);releaseTree(root)})
 const [tower,bayside,structure,equipment]=await Promise.all([...['tower','bayside','structure','equipment'].map(n=>assets.model(n+'.glb',track(n+'.glb'))),sectors.preload(first),assets.model('cockpit.glb',track('cockpit.glb')).then(m=>{bodies.cockpit=m}),...CARS.map(async n=>{bodies[n]=await assets.model(n+'.glb',track(n+'.glb'))})])
 if(signal?.aborted)throw new DOMException('aborted','AbortError')
 if(sectors.error)throw Error('分區 '+sectors.error+' 載入失敗')
 look.tower(tower);look.bayside(bayside);gate.bind(bayside);scene.add(tower,bayside,structure,equipment)
 road.dress(look.deck.asphalt,look.deck.concrete);skids=new Skids([1500,4000,8000][mobile?0:level],look.wet.wet);scene.add(skids.mesh)
 smoke=new Smoke([70,150,280][mobile?0:level],skids.time,look.shade.lamps,look.shade.night);scene.add(smoke.mesh)
 drizzle=new Rain([1400,3600,6500][mobile?0:level],look.shade.lamps,look.shade.night);scene.add(drizzle.mesh);mirror=createMirror(renderer,level,look.wet)
 const models=COLORS.map((c,i)=>look.car(bodies[BODIES[i]],c,BODIES[i],!i));scene.add(...models.map(m=>m.body))
 // The cabin seen through the open doors is a second copy of the cockpit, drawn only while they move or stand open.
 const doors=createDoors();let interior=null
 if(mirrors){cabin=createCabin(bodies.cockpit,mirrors,COLORS[0]);interior=cabin.exterior();models[0].body.add(interior)}
 const swing=bindDoors(models[0].body)
 const lights=Array.from({length:LAMPS[level]},()=>new T.PointLight(0xffcc83,0,27,1.65)),beam=new T.SpotLight(0xf2fbff,0,58,.42,.9,1);scene.add(...lights,beam,beam.target)
 bayside.traverse(o=>{if(!o.isMesh)return;if(/Louvers|Bolts|Edge_studs/.test(o.name))o.visible=level>0;for(const k of ['map','normalMap','roughnessMap'])if(o.material[k])o.material[k].anisotropy=[1,4,8][level]})
 const lamps=[...road.lamps]
 for(const i of [1117,1144,1171,1198,1225,1252,1279,1306,1379]){const [x,y,z,nx,ny]=course.rows[i],u=i>1320?1.82:-1.82;lamps.push(V([x+nx*u,y+ny*u,z],7.63))}
 for(let i=1330;i<1372;i+=4){const [x,y,z,nx,ny]=course.rows[i];for(const u of [-2.93,2.93])lamps.push(V([x+nx*u,y+ny*u,z],5.64))}
 let race=grid,mode='Competition',dark=night,wet=rain,flow=new T.Vector3(),high=false,snap=true,acc=0,lapStart=0,shown='',clock=0
 function theme(n){dark=n;look.theme(n,wet);beam.intensity=n?56:wet?10:0;drizzle.on=wet;cabin?.wiper.show(wet)}
 // Compile and upload everything now. The accepted build stalled for more than
 // a second when the bayside materials were first linked in the middle of a lap.
 const t=performance.now(),hidden=[],culled=[]
 camera.position.set(-70,30,300);camera.lookAt(0,10,0)
 scene.traverse(o=>{if(o.isMesh){if(!o.visible){hidden.push(o);o.visible=true}if(o.frustumCulled){culled.push(o);o.frustumCulled=false}}})
 // Buffers upload whole whatever the count, so one instance per cell is enough here.
 const counts=[];scene.traverse(o=>{if(o.name==='Plant'){counts.push([o.geometry,o.geometry.instanceCount]);o.geometry.instanceCount=1}})
 const states=[!night,night].flatMap(n=>(rearTarget?[rearTarget,null]:[null]).map(target=>[n,target]))
 // Start every variant first: the driver links them in parallel. The mirror variants may
 // finish after the race has begun; mirrors stay dark until then (see mirrorsReady).
 progress(.82,'編譯材質');let mirrorsReady=!rearTarget
 const link=target=>Promise.all([!night,night].map(n=>{theme(n);renderer.setRenderTarget(target);const c=compiled(renderer,scene,camera);renderer.setRenderTarget(null);return c}))
 if(cabin){cabin.scene.environment=scene.environment;cabin.resize(innerWidth/innerHeight)}
 await Promise.all([link(null),cabin&&compiled(renderer,cabin.scene,cabin.camera),cabin&&compiled(renderer,cabin.wiper.group,cabin.camera)]);mark('link',t)
 if(signal?.aborted)throw new DOMException('aborted','AbortError')
 for(const [i,n] of [!night,night].entries()){const d=performance.now();progress(.92+.04*i,'上傳貼圖');theme(n);renderer.render(scene,camera);cabin?.draw(renderer,scene,n,64,0,SUN);await frame();mark('first draw',d)}
 if(rearTarget){link(rearTarget).then(()=>{mirrorsReady=true},()=>{});theme(night)}
 for(const [g,n] of counts)g.instanceCount=n
 for(const o of hidden)o.visible=false;for(const o of culled)o.frustumCulled=true
 if(interior)interior.visible=false
 gate.setMode('Competition');mark('warmup',t);ready=true;progress(1,'完成')
 const forward=new T.Vector3(),front=new T.Vector3(),left=new T.Vector3(),pos=new T.Vector3(),dest=new T.Vector3(),aim=new T.Vector3(),rig=new T.Object3D()
 function pose(){
  const p=race.p,t=race.t;pos.set(p.x,p.z+.045,-p.y);forward.set(Math.cos(p.yaw),0,-Math.sin(p.yaw))
  const a=t.sample(p.x+forward.x,p.y-forward.z,p.i),b=t.sample(p.x-forward.x,p.y+forward.z,p.i)
  front.copy(forward).setY((a.z-b.z)*.5).normalize();left.set(forward.z,0,-forward.x)
 }
 pose()
 return {
  scene,camera,marks,smoke,sectors,gate,COLORS,course,pos,front,left,cabin,doors,
  get rain(){return wet},
  weather(next){if(next===wet)return;wet=next;if(!wet)mirror.release();theme(dark)},
  /** Draws the picture the wet road reflects; to be called before the scene itself. */
  reflect(on){if(wet&&on&&mirror.possible&&mirrorsReady)mirror.draw(scene,camera,flow.copy(pos).addScaledVector(UP,-.045),front,left,look.deck.asphalt);else if(mirror.active)mirror.release()},
  get reflecting(){return mirror.active},
  /** The road mirror is made for the main view only; the car's own mirrors go without. */
  plain(draw){const u=look.wet.mirrorOn,was=u.value;u.value=0;draw();u.value=was},
  drawCabin(behind=null){cabin.draw(renderer,scene,dark,camera.fov,Math.atan2(forward.x,forward.z),SUN,behind)},
  get race(){return race},get cars(){return race.cars},get length(){return race.L},get mode(){return mode},get night(){return dark},
  get onLink(){return race.road==='LINK'},get nearRamp(){return !!race.nearRamp},get mirrorsReady(){return mirrorsReady},
  start(next){
   mode=next==='FreeRoam'?'FreeRoam':'Competition'
   gate.setMode(mode);race=mode==='FreeRoam'?roam(course,gate):routeFor('Competition',course).create()
   for(const c of race.cars)Object.assign(c,{best:Infinity,drift:false});lapStart=acc=0;snap=true;doors.reset();skids.clear();smoke.clear();pose()
  },
  /** Fixed 120 Hz steps; `drive(step)` is asked once per step. */
  advance(dt,drive,after){
   acc+=Math.min(.09,dt);const p=race.p
   while(acc>=step&&p.finish===null){
    const lap=p.lapCount,input=drive(step);race.tick(input);skids.time.value+=step;const marks=grip(p,input.brake);skids.add(p,marks,(x,y)=>race.t.sample(x,y,p.i).z);smoke.add(p,wet?spray(p,marks):marks,step);look.wet.wetTime.value=(look.wet.wetTime.value+step)%600;acc-=step;after?.()
    p.drift=Math.abs(p.slip)>.03
    const facing=Math.cos(p.yaw-(p.angle??p.yaw));wrongWay(p,p.speed*facing,facing,step)
    if(p.lapCount>lap){p.best=Math.min(p.best,race.state.time-lapStart);lapStart=race.state.time}
   }
  },
  respawn(){race.respawn();doors.reset();snap=true},
  theme,setNight:theme,snap(){snap=true},
  view(kind,dt,{stop=false,seat=0,orbit=null,drive=false}={}){
   pose();const p=race.p,wide=doors.tick(dt,{speed:p.speed,drive,view:kind}),show=doors.showing&&orbit===null
   swing(wide);if(interior&&(interior.visible=wide>0))interior.userData.sync(dark)
   models[0].body.position.copy(pos);models[0].body.lookAt(aim.copy(pos).add(front));models[0].update(p,dt,stop);models[0].body.visible=kind!=='cockpit'||show||orbit!==null
   for(const c of race.cars.slice(1)){
    const m=models[c.slot];m.body.visible=mode==='Competition'&&!c.finish;if(!m.body.visible)continue
    m.body.position.set(c.x,c.z+.045,-c.y);const a=race.at(c.distance+2,c.lateral);m.body.lookAt(a.x,a.z+.045,-a.y);m.update(c,dt,false)
   }
   if(orbit!==null){camera.position.set(pos.x+Math.sin(orbit)*7.5,pos.y+2.4,pos.z+Math.cos(orbit)*7.5);camera.lookAt(pos.x,pos.y+.7,pos.z);snap=true}
   else if(show){
    // Front three-quarter view from the side with more road, slowly swaying.
    clock+=dt;const c=race.t.sample(p.x,p.y,p.i),room=c.lateral*Math.cos(p.yaw-c.angle)>0?-1:1,a=Math.atan2(forward.x,forward.z)+room*(.62+.2*Math.sin(clock*.5))
    camera.position.set(pos.x+Math.sin(a)*5.6,pos.y+1.55,pos.z+Math.cos(a)*5.6);camera.lookAt(pos.x,pos.y+.78,pos.z);snap=true
   }
   else if(kind==='cockpit'){camera.position.copy(pos).addScaledVector(front,-EYE.back).addScaledVector(left,seat);camera.position.y+=EYE.height;aim.copy(camera.position).addScaledVector(front,28);aim.y-=.65;camera.lookAt(aim);snap=true}
   else if(kind==='hood'){camera.position.copy(pos).addScaledVector(front,.72);camera.position.y+=1.12;aim.copy(camera.position).addScaledVector(front,28);aim.y-=1.6;camera.lookAt(aim);snap=true}
   else{
    high=kind==='high';dest.copy(pos).addScaledVector(front,high?-18:-6.9);dest.y+=high?13:2.28;aim.copy(pos).addScaledVector(front,high?20:16);aim.y+=high?1:.93
    rig.position.copy(dest);rig.lookAt(aim);rig.rotateY(Math.PI)
    camera.position.lerp(dest,snap?1:1-Math.exp(-10*dt));camera.quaternion.slerp(rig.quaternion,snap?1:1-Math.exp(-12*dt));snap=false
   }
   const fov=show?50:kind==='cockpit'?64:(kind==='hood'?66:high?63:60)+Math.min(9,Math.abs(p.speed)*.215);camera.fov+=(fov-camera.fov)*((show?'doors':kind)===shown?1-Math.exp(-4*dt):1);shown=show?'doors':kind;camera.updateProjectionMatrix()
   if(this.eye){const {at,to,fov:f}=this.eye;camera.position.set(...at);camera.lookAt(...to);camera.fov=f||55;camera.updateProjectionMatrix();snap=true} // fixed viewpoint for comparisons (?debug)
   beam.position.copy(pos).addScaledVector(front,2.15);beam.position.y+=.6;beam.target.position.copy(pos).addScaledVector(front,13)
   // Nearest lamps carry the few real lights.
   const best=lights.map(()=>[Infinity,null])
   for(const l of lamps){let d=l.distanceToSquared(pos);if(d>=best.at(-1)[0])continue;let i=best.length-1;while(i>0&&best[i-1][0]>d){best[i]=best[i-1];i--}best[i]=[d,l]}
   const row=p.i-14;lights.forEach((l,i)=>{const b=best[i][1];l.position.copy(b);l.position.y-=1.1;l.color.setHex(row>=1328&&row<=1372?0xbce6ff:0xffcc83);l.intensity=b.y-p.z<6?(dark?19:6):(dark?155:0)})
   bayside.visible=Math.hypot(p.x-952,p.y+270)<900
   sectors.update(p,mobile,level===2);const next=reveal.shift();if(next)next.visible=true
   for(const e of sectors.cache.values())if(e.visible)for(const o of e.obj?.children??[])if(o.name==='PlantRoot')o.userData.lod(camera.position,...reach)
   const dry=covered(row,race.road==='LINK');drizzle.tick(dt,flow.copy(forward).multiplyScalar(p.speed),camera,innerHeight,dry,beam.position,front);cabin?.wiper.tick(dt,p.speed,dry,dark)
   look.tick(pos,camera);look.shade.tick(lights,dark);skids.flush();smoke.flush()
  },
  resize(){cabin?.resize(innerWidth/innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()},
  dispose
 }
 }catch(e){dispose();throw e}
}
