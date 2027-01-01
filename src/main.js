import {createMobileAssist} from './mobile-assist.js';
import {installCacheControls} from './cache.js';
import {createTouchInput,combineDrive} from './touch.js';
import * as T from 'three';
import {LAPS,ROAD_HALF,clamp,wrap,ranking,lap,newCars,stepCar,aiDrive,resolveCollisions,trackLeftXZ,steeringInput} from './race.js';
import './style.css';
import {TRACKS,getTrack,createTrackCurve,trackMap} from './tracks.js';
import {createCockpit,normalizeDriverSide,driverSeatLayout} from './cockpit.js';
import {createC1Host} from './c1/host.js';
const $=id=>document.getElementById(id), game=$('game');
installCacheControls();
let renderer;try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})}catch(e){$('error').hidden=false;$('error').textContent='此瀏覽器不支援 WebGL，請啟用硬體加速後重新載入。';throw e}
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setClearColor(0x061225);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;game.prepend(renderer.domElement);
let scene,track=getTrack('bay'),curve,length,N;
const worlds=new Map();
const camera=new T.PerspectiveCamera(65,innerWidth/innerHeight,.2,1600);

const mat=(color,metalness=0,roughness=.75)=>new T.MeshStandardMaterial({color,metalness,roughness});
const glow=(color)=>new T.MeshBasicMaterial({color});
const roadMat=mat(0x252f3e,.05,.83), edgeMat=mat(0x727d88), barrierMat=mat(0x434d60,.25), white=glow(0xa8bdc7), amber=glow(0xffb340), teal=glow(0x5be4e9), red=glow(0xff334d);
const boxGeo=new T.BoxGeometry(1,1,1);
function box(w,h,d,m,x=0,y=0,z=0,parent=scene){const mesh=new T.Mesh(boxGeo,m);mesh.scale.set(w,h,d);mesh.position.set(x,y,z);parent.add(mesh);return mesh}
function frame(s){const u=wrap(s,length)/length,p=curve.getPointAt(u),t=curve.getTangentAt(u),left=trackLeftXZ(t),r=new T.Vector3(left.x,0,left.z).normalize();return {p,t,r}}
function bend(s){let a=frame(s-3).t,b=frame(s+3).t;return (a.z*b.x-a.x*b.z)/6}
function at(s,x=0,y=0){let f=frame(s);return f.p.addScaledVector(f.r,x).add(new T.Vector3(0,y,0))}
function ribbon(a,b,y,m){const vertices=[], indices=[];for(let i=0;i<=N;i++){let f=frame(i/N*length);for(const x of [a,b]){let p=f.p.clone().addScaledVector(f.r,x);vertices.push(p.x,p.y+y,p.z)}if(i<N){const n=i*2;indices.push(n,n+2,n+1,n+1,n+2,n+3)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();m.side=T.DoubleSide;scene.add(new T.Mesh(g,m))}
function roadside(s,x,y,w,h,d,m){const f=frame(s),p=f.p.clone().addScaledVector(f.r,x);const b=box(w,h,d,m,p.x,p.y+y,p.z);b.rotation.y=Math.atan2(f.t.x,f.t.z);return b}
function signTexture(title,sub){let c=document.createElement('canvas');c.width=512;c.height=128;let ctx=c.getContext('2d');ctx.fillStyle='#084338';ctx.fillRect(0,0,512,128);ctx.strokeStyle='#b6f5de';ctx.lineWidth=5;ctx.strokeRect(7,7,498,114);ctx.fillStyle='#fff';ctx.font='bold 45px sans-serif';ctx.fillText(title,22,54);ctx.font='22px sans-serif';ctx.fillText(sub,24,95);return new T.CanvasTexture(c)}
function buildWorld(selected){
 track=selected;curve=createTrackCurve(track);length=curve.getLength();N=track.theme==='city'?800:1800;
 scene=new T.Scene();scene.fog=new T.FogExp2(track.theme==='city'?0x071324:0x506578,track.theme==='city'?.0032:.0011);
 const light=new T.HemisphereLight(track.theme==='city'?0x88b9ff:0xc8ddff,track.theme==='city'?0x27333d:0x44583a,2.4);scene.add(light);
 const moon=new T.DirectionalLight(track.theme==='city'?0xa2c4ff:0xffd9b1,2.1);moon.position.set(-100,150,-80);scene.add(moon);
 ribbon(-ROAD_HALF,ROAD_HALF,0,roadMat);ribbon(-9.15,-8.3,0,edgeMat);ribbon(8.3,9.15,0,edgeMat);ribbon(-8.1,-7.95,.025,white);ribbon(7.95,8.1,.025,white);
ribbon(-9.1,-8.78,.7,barrierMat);ribbon(8.78,9.1,.7,barrierMat);ribbon(-9.09,-8.86,1.12,white);ribbon(8.86,9.09,1.12,white);

 const black=mat(0x080d13);
 for(let a=0;a<12;a++)for(let b=0;b<2;b++)roadside(b*.85,(a-5.5)*1.35,.045,1.35,.03,.85,(a+b)%2?white:black);
 if(track.theme==='city'){
 for(let s=0;s<length;s+=9){roadside(s,0,.035,.15,.025,4,white);for(let x of [-9,9])roadside(s,x,1.04,.25,.15,.32,s%18===0?amber:teal)}
 for(let s of [4,length*.25,length*.63]){roadside(s,-10,4,.5,8,.5,edgeMat);roadside(s,10,4,.5,8,.5,edgeMat);roadside(s,0,8,20,.4,.5,edgeMat);const f=frame(s),p=at(s,0,7.1),m=new T.MeshBasicMaterial({map:signTexture(s===4?'湾岸環状線':'東京湾 • 高速道路',s===4?'BAY LOOP  /  START':'TOKYO  /  KEEP LEFT'),side:T.DoubleSide});const mesh=new T.Mesh(new T.PlaneGeometry(11,2.7),m);mesh.position.copy(p);mesh.rotation.y=Math.atan2(f.t.x,f.t.z)+Math.PI;scene.add(mesh)}
const pole=mat(0x3b5366);
for(let s=8;s<length;s+=36){for(const x of [-10.2,10.2]){roadside(s,x,3.7,.28,7.4,.28,pole);roadside(s,x*.83,7.1,3.6,.19,.27,pole);roadside(s,x*.69,7.03,1.25,.16,.46,amber)}roadside(s,0,-frame(s).p.y/2,2.7,frame(s).p.y,2.7,pole)}
// Covered stretch.
for(let s=length*.44;s<length*.51;s+=4.5){roadside(s,-9.7,3.5,.55,7,.75,barrierMat);roadside(s,9.7,3.5,.55,7,.75,barrierMat);roadside(s,0,7.4,20.1,.7,4.7,barrierMat);roadside(s,0,6.98,3.3,.1,.32,teal)}
// Tokyo-inspired skyline: deterministic buildings with patterned illuminated windows.
let seed=1938;const rng=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
const ground=box(1300,1,1300,mat(0x101b29),0,-.75,0);box(500,.04,390,mat(0x092e45,.8,.28),420,-.18,20);
const sampled=Array.from({length:180},(_,i)=>frame(i/180*length).p);
const buildings=[mat(0x17273b),mat(0x24374c),mat(0x253047),mat(0x152936)];
const winCanvas=document.createElement('canvas');winCanvas.width=128;winCanvas.height=256;const wc=winCanvas.getContext('2d');wc.fillStyle='#182838';wc.fillRect(0,0,128,256);for(let y=8;y<256;y+=16)for(let x=7;x<128;x+=14){wc.fillStyle=rng()<.43?['#c0a876','#7bc7df','#f2d0a1'][Math.floor(rng()*3)]:'#0c1929';wc.fillRect(x,y,8,8)}const tex=new T.CanvasTexture(winCanvas);tex.colorSpace=T.SRGBColorSpace;const facade=new T.MeshStandardMaterial({color:0x92b2cb,map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.55,roughness:.85});
for(let x=-420;x<=420;x+=29)for(let z=-410;z<=410;z+=30){if(rng()<.25||x>290&&Math.abs(z)<190)continue;const px=x+(rng()-.5)*8,pz=z+(rng()-.5)*8;if(sampled.some(p=>Math.hypot(p.x-px,p.z-pz)<25))continue;const h=12+rng()**1.7*95,w=13+rng()*11,d=13+rng()*11;const b=new T.Mesh(boxGeo,[facade,facade,buildings[0],buildings[1],facade,facade]);b.position.set(px,h/2,pz);b.scale.set(w,h,d);scene.add(b);if(h>64&&rng()<.4)box(2,.3,2,red,px,h+.2,pz)}
// Original stylised landmark tower.
const tower=new T.Group();tower.position.set(-105,0,-80);scene.add(tower);
for(let i=0;i<12;i++){const h=i*6,wide=19-i*1.25;box(wide,.6,wide, i%2?red:amber,0,h,0,tower);for(let a of [-1,1])for(let b of [-1,1])box(.65,6.4,.65,red,a*wide/2,h+3,b*wide/2,tower)}box(.7,28,.7,red,0,80,0,tower);

 }else{
 // Distinct circuit environment: asphalt run-off, red/white kerbs, grass,
 // pit buildings, stands and a stylized mountain panorama.
 const grass=mat(0x395443),runoff=mat(0x68747b),kerbRed=mat(0xd53740),kerbWhite=mat(0xd5dce1),concrete=mat(0x4a5968),seatMat=mat(0x41657c),pitMat=mat(0x536478),pitDoor=mat(0x182633),roofMat=mat(0x93a2aa);
 box(6500,1,6500,grass,0,-.55,0);
 ribbon(-13,-9.2,-.018,runoff);ribbon(9.2,13,-.018,runoff);
 for(let s=0;s<length;s+=8){const m=Math.floor(s/8)%2?kerbRed:kerbWhite;roadside(s,-8.15,.056,.75,.07,7.8,m);roadside(s,8.15,.056,.75,.07,7.8,m)}
 // Pit complex and a grandstand flank the start/finish straight.
 for(let s=-125;s<160;s+=12){
  roadside(s,23,2.4,9,4.8,11.8,pitMat);roadside(s,18.45,1.55,.2,2.8,7.5,pitDoor);roadside(s,23,5.0,10,.32,12,roofMat);
  roadside(s,-25,1.8,9,3.6,12,concrete);
  for(let tier=0;tier<5;tier++)roadside(s,-20-tier*1.4,2+tier*.55,1.6,.45,11.8,seatMat);
  roadside(s,-24,6.2,12,.35,12,roofMat);
 }
 for(let s of [7,length*.31,length*.73]){
  roadside(s,-11,3.6,.45,7.2,.45,concrete);roadside(s,11,3.6,.45,7.2,.45,concrete);roadside(s,0,7.3,22,.38,.5,concrete);
  const f=frame(s),p=at(s,0,6.45),m=new T.MeshBasicMaterial({map:signTexture(s===7?'FUJI SPEEDWAY':s<length*.5?'100R':'TECHNICAL SECTOR',s===7?'START / FINISH':'CIRCUIT 02'),side:T.DoubleSide});
  const sign=new T.Mesh(new T.PlaneGeometry(11,2.3),m);sign.position.copy(p);sign.rotation.y=Math.atan2(f.t.x,f.t.z)+Math.PI;scene.add(sign);
 }
 // Braking boards, lamp posts and trees; positions follow the selected curve.
 for(let s=45;s<length;s+=72){for(let x of [-13,13]){roadside(s,x,3.6,.23,7.2,.23,concrete);roadside(s,x*.88,7.1,3.2,.18,.4,white)}}
 let seed=715;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 const samples=trackMap(curve,400).points,treeGeo=new T.ConeGeometry(1,1,8),treeMats=[mat(0x28473a),mat(0x355644),mat(0x45694f)];
 for(let i=0;i<620;i++){const x=(rand()-.5)*2900,z=(rand()-.5)*1700;if(samples.some(p=>Math.hypot(p.x-x,p.z-z)<36))continue;const h=6+rand()*13;const t=new T.Mesh(treeGeo,treeMats[i%3]);t.position.set(x,h/2,z);t.scale.set(h*.32,h,h*.32);scene.add(t)}
 // Mountain scenery is intentionally illustrative, not terrain survey data.
 const mountain=new T.Mesh(new T.ConeGeometry(490,520,48),mat(0x52657c));mountain.position.set(-280,260,-890);scene.add(mountain);
 const snow=new T.Mesh(new T.ConeGeometry(141,150,48),mat(0xcadbe2));snow.position.set(-280,445,-890);scene.add(snow);
 }
 batchStatic();worlds.set(track.id,{scene,curve,length,N});
}
function batchStatic(){
// Batch the static boxes by material, retaining per-object transforms.
const batches=new Map();
for(const m of [...scene.children])if(m.isMesh&&m.geometry===boxGeo&&!Array.isArray(m.material)){if(!batches.has(m.material))batches.set(m.material,[]);batches.get(m.material).push(m)}
for(const [material,list] of batches){if(list.length<4)continue;const batch=new T.InstancedMesh(boxGeo,material,list.length);for(let i=0;i<list.length;i++){list[i].updateMatrix();batch.setMatrixAt(i,list[i].matrix);scene.remove(list[i])}batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();scene.add(batch)}

}
function activateWorld(selected){
 if(selected.theme==='c1'){track=selected;return} // the previous scene stays as menu backdrop until C1 is loaded
 if(!worlds.has(selected.id))buildWorld(selected);
 else{track=selected;({scene,curve,length,N}=worlds.get(track.id))}
 renderer.setClearColor(track.theme==='city'?0x061225:0x677e92);
}
activateWorld(track);
const colors=[0x54d8e7,0xff5a5f,0xf5b73a,0x9d80ff,0xeff3f2,0x62db78];
const tire=mat(0x111318), glass=mat(0x172d4b,.85,.18), wheelGeo=new T.CylinderGeometry(.43,.43,.36,12);
function carModel(color){const g=new T.Group(),paint=mat(color,.55,.28);box(1.95,.55,4.25,paint,0,.68,0,g);box(1.88,.32,1.1,paint,0,.94,1.48,g);box(1.57,.62,1.9,glass,0,1.08,-.1,g);box(1.54,.16,1.55,paint,0,1.45,-.12,g);box(1.92,.28,.85,paint,0,.97,-1.54,g);box(2.02,.12,.42,paint,0,1.26,-1.84,g);for(let x of [-.69,.69]){box(.53,.17,.05,white,x,.88,2.15,g);box(.57,.19,.06,red,x,.88,-2.15,g)}box(1.38,.2,.09,mat(0x111927),0,.46,-2.15,g);for(let x of [-.97,.97])for(let z of [-1.31,1.31]){let w=new T.Mesh(wheelGeo,tire);w.rotation.z=Math.PI/2;w.position.set(x,.44,z);g.add(w)}const boost=box(.7,.11,.85,teal,0,.45,-2.48,g);boost.visible=false;g.userData.boost=boost;const reverse=new T.Group();for(const x of [-.34,.34])box(.2,.09,.06,white,x,.72,-2.16,reverse);reverse.visible=false;g.add(reverse);g.userData.reverse=reverse;scene.add(g);return g}
const models=colors.map(carModel);
// C steps through these in order.
const VIEWS=['low','high','cockpit','hood'];
function nextView(){view=VIEWS[(VIEWS.indexOf(view)+1)%VIEWS.length];camReady=false}
const cockpit=createCockpit(renderer);cockpit.setAspect(innerWidth/innerHeight);
let cars=newCars(),mode='menu',countdown=3,time=0,goFlash=0,view='low',sound=true,keys=new Set(),last=performance.now(),camReady=false;
// Preferences also work offline; some file:// browsers restrict storage.
const driverPreferenceKey='tnr.driver-seat';
let driverSide='right';
try{driverSide=normalizeDriverSide(localStorage.getItem(driverPreferenceKey))}catch{}
function chooseDriverSide(side){
 driverSide=normalizeDriverSide(side);cockpit.setDriverSide(driverSide);camReady=false;
 document.querySelectorAll('input[name="driverSeat"]').forEach(input=>{input.checked=input.value===driverSide});
 try{localStorage.setItem(driverPreferenceKey,driverSide)}catch{}
}
document.querySelectorAll('input[name="driverSeat"]').forEach(input=>input.addEventListener('change',()=>{if(input.checked)chooseDriverSide(input.value)}));
chooseDriverSide(driverSide);
const c1=createC1Host({renderer,cockpit,game,mobile:()=>mobile(),assist:()=>mobileAssist,drive:()=>drive(),raw:()=>rawDrive(),state:()=>({mode,view,driverSide}),syncDevice:()=>syncDevice(),indicators:()=>updateTouchIndicators()});
const player=()=>cars[0];const fmt=t=>{const ms=Math.max(0,Math.floor(t*1000));return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')};
let audio,osc,gain,low;
function audioStart(){if(!sound)return;try{if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();osc=audio.createOscillator();osc.type='sawtooth';low=audio.createBiquadFilter();low.type='lowpass';gain=audio.createGain();gain.gain.value=0;osc.connect(low).connect(gain).connect(audio.destination);osc.start()}audio.resume().catch(()=>{})}catch{}}
function updateAudio(){if(!audio)return;const active=sound&&(mode==='race'||mode==='countdown');gain.gain.setTargetAtTime(active?.035:0,audio.currentTime,.09);osc.frequency.setTargetAtTime(42+Math.abs(player().speed)*2.1,audio.currentTime,.08);low.frequency.setTargetAtTime(160+Math.abs(player().speed)*8,audio.currentTime,.08)}
function reset(){if(track.theme==='c1'&&!c1.ready){if(c1.active){cars=newCars();length=curve.getLength()}c1.load(reset);return}if(c1.active){c1.start();cars=c1.session.cars;length=c1.session.length}else cars=newCars();time=0;countdown=3;goFlash=0;camReady=false;keys.clear();clearTouch();mode='countdown';$('menu').classList.add('hidden');$('overlay').classList.add('hidden');$('hud').hidden=false;c1.syncHud();$('notice').textContent='3';audioStart()}
function pause(){if(mode==='race'||mode==='countdown'){clearTouch();mode='pause';$('resultTag').textContent='RACE PAUSED';$('resultTitle').textContent='暫停';$('resultText').textContent='準備好後繼續競速。';$('resume').hidden=false;$('overlay').classList.remove('hidden');keys.clear()}else if(mode==='pause')resume()}
function resume(){if(mode!=='pause')return;mode=countdown>0?'countdown':'race';$('overlay').classList.add('hidden');audioStart()}
function finish(){clearTouch();mode='finish';const p=player(),place=ranking(cars).indexOf(p)+1;$('resultTag').textContent='RACE COMPLETE';$('resultTitle').textContent=place===1?'優勝！':'完賽！';$('resultText').textContent='排名 '+place+' / 6　｜　總時間 '+fmt(p.finish)+'\n最快單圈 '+fmt(p.best);$('resume').hidden=true;$('overlay').classList.remove('hidden');$('notice').textContent=''}
$('start').onclick=reset;$('restart').onclick=reset;$('pause').onclick=pause;$('resume').onclick=resume;$('home').onclick=()=>{mode='menu';if(c1.active){c1.start();cars=c1.session.cars}else cars=newCars();camReady=false;keys.clear();clearTouch();$('hud').hidden=true;$('overlay').classList.add('hidden');$('menu').classList.remove('hidden')};$('sound').onclick=()=>{sound=!sound;$('sound').textContent='音效：'+(sound?'開啟':'關閉');if(sound)audioStart()};
const valid=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','Escape','KeyC','KeyR','KeyN','KeyO'];
addEventListener('keydown',e=>{if(valid.includes(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;if(e.code==='Escape')pause();if(e.code==='KeyR'&&mode!=='menu'){if(c1.active){if(mode==='race')c1.session.respawn()}else reset()}if(e.code==='KeyN'&&c1.active)c1.toggleNight();if(e.code==='KeyO')c1.toggleDoors();if(e.code==='KeyC')nextView()});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();if(mode==='race'||mode==='countdown')pause()});
// Independent pointer IDs allow simultaneous throttle, steering and boost.
const touchPointers=createTouchInput(), touchControls=$('touch-controls'), mobileAssist=createMobileAssist();
const nitroButton=touchControls.querySelector('[data-drive=boost]');
function updateTouchIndicators(){const on=mobileAssist.nitro;nitroButton.classList.toggle('latched',on);nitroButton.setAttribute('aria-pressed',String(on));nitroButton.textContent=on?'氮氣 ON':'氮氣';const brake=touchControls.querySelector('[data-drive=brake]');brake.classList.toggle('drift-ready',mobileAssist.driftReady)}
const coarse=matchMedia('(pointer: coarse)');
let deviceMode='auto';
try{const saved=localStorage.getItem('tnr.device-mode');if(['auto','mobile','desktop'].includes(saved))deviceMode=saved}catch{}
const mobile=()=>deviceMode==='mobile'||(deviceMode==='auto'&&(coarse.matches||navigator.maxTouchPoints>0&&innerWidth<1000));
function clearTouch(){touchPointers.clear();mobileAssist.clear();touchControls.querySelectorAll('[data-drive]').forEach(b=>b.classList.remove('pressed'));updateTouchIndicators()}
function syncTouch(){const show=mobile()&&(mode==='race'||mode==='countdown');if(touchControls.hidden===show){touchControls.hidden=!show;if(!show)clearTouch()}}
function syncDevice(){
 const enabled=mobile();game.classList.toggle('mobile-mode',enabled);
 document.querySelectorAll('input[name="deviceMode"]').forEach(i=>i.checked=i.value===deviceMode);
 $('device-hint').textContent=enabled?'手機：點按氮氣自動噴射，再點停止；輕點煞車＋轉向漂移；停住後按住煞車倒車':'WASD / 方向鍵移動 · S 煞車／停住後倒車 · SPACE 甩尾 · SHIFT 氮氣 · C 切換視角'+(track.theme==='c1'?' · R 重生 · N 日夜 · O 停車開關車門':'');
 renderer.setPixelRatio(c1?.active?c1.pixelRatio(enabled):Math.min(devicePixelRatio,enabled?1.15:1.7));syncTouch();
}
document.querySelectorAll('input[name="deviceMode"]').forEach(i=>i.addEventListener('change',()=>{if(i.checked){deviceMode=i.value;try{localStorage.setItem('tnr.device-mode',deviceMode)}catch{}syncDevice()}}));
coarse.addEventListener?.('change',syncDevice);
touchControls.querySelectorAll('[data-drive]').forEach(button=>{
 const action=button.dataset.drive;
 button.addEventListener('pointerdown',e=>{if(touchControls.hidden||e.button!==0)return;e.preventDefault();if(action==='boost'){if(mode==='race'||mode==='countdown')mobileAssist.toggleNitro(player().boost);updateTouchIndicators();return}if(action==='brake')mobileAssist.brakeTap();touchPointers.press(e.pointerId,action);button.setPointerCapture(e.pointerId);button.classList.add('pressed')});
 const end=e=>{touchPointers.release(e.pointerId);button.classList.toggle('pressed',touchPointers.has(action))};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,end);
 button.addEventListener('contextmenu',e=>e.preventDefault());
});
$('touch-respawn').onclick=()=>{if(c1.active&&mode==='race')c1.session.respawn()};$('touch-night').onclick=()=>c1.toggleNight();$('touch-doors').onclick=()=>c1.toggleDoors();
$('touch-camera').onclick=nextView;
addEventListener('blur',clearTouch);document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTouch();keys.clear();if(mode==='race'||mode==='countdown')pause()}});
syncDevice();
function rawDrive(){return combineDrive(keys,touchPointers,steeringInput)}
function drive(){const raw=rawDrive();return mobile()?mobileAssist.apply(raw):raw}
function update(dt){const p=player();if(mode==='countdown'){countdown-=dt;$('notice').textContent=String(Math.max(1,Math.ceil(countdown)));if(countdown<=0){mode='race';goFlash=1;$('notice').textContent='GO!'}}if(mode==='race'){goFlash-=dt;if(goFlash<=0)$('notice').textContent='';if(c1.active){c1.update(dt);time=c1.session.race.state.time;if(p.finish!==null)finish();return}time+=dt;if(mobile()){const raw=rawDrive();mobileAssist.step(dt,{steer:raw.steer,speed:p.speed,energy:p.boost})}for(const c of cars){let turn=bend(c.distance);stepCar(c,c.i?aiDrive(c,cars,turn,length,time):drive(),dt,turn,length,time)}mobileAssist.finishFrame(p.boost);if(mobile())updateTouchIndicators();resolveCollisions(cars,length);if(p.finish!==null)finish()}}
const map=$('map'),ctx=map.getContext('2d');let mapData=trackMap(curve);
function xy(p){const {cx,cz,width,height}=mapData,scale=Math.min(150/width,120/height);return [90+(p.x-cx)*scale,75+(p.z-cz)*scale]}
function selectTrack(id){
 if(mode!=='menu')return;
 const next=getTrack(id);if(next.theme==='c1'&&c1.blocked)return selectTrack('bay');if(next.theme!=='c1')c1.release();
 activateWorld(next);if(next.theme==='c1')mapData=trackMap(createTrackCurve(next));else{models.forEach(model=>scene.add(model));mapData=trackMap(curve)}if(!c1.active)cars=newCars();camReady=false;
 $('c1-options').hidden=next.theme!=='c1';syncDevice();
 $('track-label').textContent=track.name+' / '+track.english;$('track-kicker').textContent=track.kicker;
 document.querySelectorAll('input[name="track"]').forEach(input=>input.checked=input.value===track.id);
 try{localStorage.setItem('tnr.track',track.id)}catch{}
}
function previewTrack(canvas,selected){const m=trackMap(createTrackCurve(selected),200),c=canvas.getContext('2d'),scale=Math.min((canvas.width-16)/m.width,(canvas.height-14)/m.height);c.clearRect(0,0,canvas.width,canvas.height);c.beginPath();m.points.forEach((p,i)=>{const x=canvas.width/2+(p.x-m.cx)*scale,y=canvas.height/2+(p.z-m.cz)*scale;i?c.lineTo(x,y):c.moveTo(x,y)});c.closePath();c.lineWidth=4;c.lineJoin='round';c.strokeStyle='#7bd5dd';c.stroke();const p=m.points[0];c.fillStyle='#ffc457';c.beginPath();c.arc(canvas.width/2+(p.x-m.cx)*scale,canvas.height/2+(p.z-m.cz)*scale,3,0,Math.PI*2);c.fill()}
for(const selected of TRACKS){previewTrack($('preview-'+selected.id),selected)}
document.querySelectorAll('input[name="track"]').forEach(input=>input.addEventListener('change',()=>{if(input.checked)selectTrack(input.value)}));
{let saved='bay';try{saved=localStorage.getItem('tnr.track')||'bay'}catch{}selectTrack(c1.bench?'c1':saved)}if(c1.bench)reset();
function hud(){const p=player(),palette=c1.active?c1.session.COLORS:colors;const sorted=c1.roaming?[p]:ranking(cars);$('pos').innerHTML=c1.roaming?'—':(sorted.indexOf(p)+1)+'<em>/6</em>';$('lap').innerHTML=c1.roaming?'自由':lap(p,length)+'<em>/3</em>';$('time').textContent=fmt(time);$('speed').textContent=String(Math.round(Math.abs(p.speed)*3.6)).padStart(3,'0');const gear=p.gear||'N';$('gear').textContent=gear;$('gear').classList.toggle('reverse',gear==='R');$('wrong-way').hidden=!(p.wrong&&mode==='race');$('boost').style.width=p.boost+'%';$('drift').textContent=p.drift?'DRIFT / BOOST RECHARGE':p.impact>0?'COLLISION':p.gear!=='R'&&drive().boost&&drive().accel&&p.boost>0?'NITRO ACTIVE':c1.active?c1.hint():'';$('leader').innerHTML=sorted.map((c,i)=>'<div class="rank '+(c===p?'me':'')+'"><span>'+String(i+1).padStart(2,'0')+'　'+c.name+'</span><span>'+(c1.roaming?'自由':lap(c,length)+'/3')+'</span></div>').join('');ctx.clearRect(0,0,180,150);ctx.beginPath();mapData.points.forEach((p,i)=>{const [x,y]=xy(p);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.lineWidth=8;ctx.strokeStyle='#344d61';ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle='#a6bdc6';ctx.stroke();for(const c of [...sorted].reverse()){let [x,y]=xy(c1.active?{x:c.x,z:-c.y}:at(c.distance,c.lateral));ctx.beginPath();ctx.arc(x,y,c===p?4.6:3,0,Math.PI*2);ctx.fillStyle='#'+palette[c.slot??c.i].toString(16).padStart(6,'0');ctx.fill()}}
const target=new T.Vector3();
function render(dt){if(c1.active){c1.render(dt);return}for(const c of cars){let f=frame(c.distance),g=models[c.i];g.position.copy(f.p).addScaledVector(f.r,c.lateral);g.rotation.y=Math.atan2(f.t.x,f.t.z)+clamp(c.sideSpeed/Math.max(12,c.speed),-.45,.45)*(c.drift?1.8:.8)*(c.speed<0?-1:1);g.userData.reverse.visible=c.gear==='R';g.userData.boost.visible=c.i===0&&c.speed>0&&mode==='race'&&drive().boost&&drive().accel&&pBoost()};const p=player(),f=frame(p.distance),origin=at(p.distance,p.lateral,.9);let pCam;
if(mode==='menu'){const angle=performance.now()*.00012;pCam=origin.clone().add(new T.Vector3(Math.sin(angle)*12,5,Math.cos(angle)*12));target.copy(origin).add(new T.Vector3(0,.6,0))}
else if(view==='cockpit'){pCam=origin.clone().addScaledVector(f.t,.2).addScaledVector(f.r,driverSeatLayout(driverSide).lateral).add(new T.Vector3(0,.76,0));target.copy(pCam).addScaledVector(f.t,28).add(new T.Vector3(0,-.65,0))}
else if(view==='hood'){const nose=new T.Vector3(Math.sin(models[0].rotation.y),0,Math.cos(models[0].rotation.y));pCam=origin.clone().addScaledVector(nose,.98).add(new T.Vector3(0,.5,0));target.copy(pCam).addScaledVector(nose,28).add(new T.Vector3(0,f.t.y*28-.6,0))}
else if(view==='high'){pCam=origin.clone().addScaledVector(f.t,-20).add(new T.Vector3(0,13,0));target.copy(at(p.distance+19,0,.6))}
else{pCam=origin.clone().addScaledVector(f.t,-8.8).add(new T.Vector3(0,3.4,0));target.copy(at(p.distance+20,p.lateral*.7,1))}
const fixed=mode!=='menu'&&(view==='cockpit'||view==='hood');if(!camReady||fixed){camera.position.copy(pCam);camReady=true}else camera.position.lerp(pCam,1-Math.exp(-dt*9));camera.lookAt(target);camera.fov+=(65+(mode==='race'&&drive().boost&&drive().accel&&pBoost()?8:0)-camera.fov)*Math.min(1,dt*5);camera.updateProjectionMatrix();const inside=view==='cockpit'&&mode!=='menu';models[0].visible=!inside;game.classList.toggle('cockpit-view',inside);if(inside){cockpit.gauges(p,mode==='race'?drive().steer:0,dt);cockpit.updateMirrors(scene,origin.clone().add(new T.Vector3(0,-.9,0)),f.t,f.r,dt)}else cockpit.hide();renderer.render(scene,camera);if(inside)cockpit.draw()}
function pBoost(){return player().boost>0}
addEventListener('resize',()=>{syncDevice();renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();c1.session?.resize();cockpit.setAspect(camera.aspect)});function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;c1.bench?.tick(now,mode);update(dt);syncTouch();render(dt);if(!$('hud').hidden)hud();updateAudio();requestAnimationFrame(loop)}requestAnimationFrame(loop);
