import {driverSeatLayout} from '../cockpit.js'
import {createBench} from './bench.js'
/** Connects the C1 session to the menu, HUD and input of the main game. */
export function createC1Host({renderer,cockpit,game,mobile,assist,drive,raw,state,syncDevice,indicators}){
 const $=id=>document.getElementById(id),params=new URLSearchParams(location.search)
 const blocked=!!window.TNR_OFFLINE||location.protocol==='file:'
 let session=null,abort=null,built=''
 const choice={mode:'Competition',time:'night',quality:'medium'}
 const allowed={mode:['Competition','FreeRoam'],time:['night','day'],quality:['low','medium','high']}
 for(const k of Object.keys(choice)){
  try{const v=localStorage.getItem('tnr.c1.'+k);if(allowed[k].includes(v))choice[k]=v}catch{}
  document.querySelectorAll(`input[name="c1${k}"]`).forEach(i=>i.addEventListener('change',()=>{if(!i.checked)return;choice[k]=i.value;try{localStorage.setItem('tnr.c1.'+k,i.value)}catch{}if(k==='time')session?.theme(i.value==='night')}))
 }
 if(blocked){$('c1-card').querySelector('input').disabled=true;$('c1-card').classList.add('disabled');$('c1-note').textContent='僅線上版提供'}
 const bench=params.has('bench')&&!blocked?createBench(renderer):null
 if(bench){choice.mode='Competition';if(allowed.time.includes(params.get('time')))choice.time=params.get('time');if(allowed.quality.includes(params.get('quality')))choice.quality=params.get('quality')}
 const sync=()=>{for(const k of Object.keys(choice))document.querySelectorAll(`input[name="c1${k}"]`).forEach(i=>i.checked=i.value===choice[k])};sync()
 const want=()=>choice.quality+(mobile()?'/m':'/d')
 function release(){abort?.abort();abort=null;if(session){session.dispose();session=null;cockpit.setFar(650);syncDevice()}}
 async function load(then){
  if(abort)return
  if(session){session.dispose();session=null}
  const control=abort=new AbortController();$('menu').classList.add('hidden');$('overlay').classList.add('hidden');$('loading').classList.remove('hidden');$('loading-retry').hidden=true;$('loading-bar').hidden=false;$('loading-title').textContent='載入東京 C1'
  const progress=(v,text)=>{if(control.signal.aborted)return;$('loading-bar').value=v;$('loading-text').textContent=text+' '+Math.round(v*100)+'%'};progress(0,'準備')
  try{
   const {createC1}=await import('./session.js')
   renderer.setPixelRatio(ratio(mobile()))
   const next=await createC1(renderer,{quality:choice.quality,night:choice.time==='night',mobile:mobile(),signal:control.signal,progress,rearTarget:cockpit.mirrors[0].rt})
   if(control.signal.aborted){next.dispose();return}
   session=next;built=want();abort=null;cockpit.setFar(1800);syncDevice();$('loading').classList.add('hidden');then()
  }catch(e){
   if(control.signal.aborted)return
   abort=null;control.abort();syncDevice();console.warn('C1 load failed',e) // also stops the remaining downloads
   $('loading-title').textContent='載入失敗';$('loading-text').textContent=(e?.message||'未知錯誤')+'。請檢查網路後重試，其他賽道仍可遊玩。';$('loading-bar').hidden=true;$('loading-retry').hidden=false;$('loading-retry').onclick=()=>load(then)
  }
 }
 $('loading-cancel').onclick=()=>{abort?.abort();abort=null;syncDevice();$('loading').classList.add('hidden');$('menu').classList.remove('hidden')}
 if(params.has('debug'))Object.defineProperty(window,'tnrC1',{get:()=>session})
 const ratio=m=>Math.min(devicePixelRatio,Math.min([.8,1.2,1.65][allowed.quality.indexOf(choice.quality)],m?1.15:9))
 const forward=()=>session.front
 return {
  blocked,load,release,pixelRatio:ratio,
  get session(){return session},get active(){return !!session},get ready(){return !!session&&built===want()},
  get roaming(){return session?.mode==='FreeRoam'},
  start(){session.start(choice.mode);session.theme(choice.time==='night')},
  toggleNight(){if(!session)return;choice.time=session.night?'day':'night';session.theme(choice.time==='night');sync();try{localStorage.setItem('tnr.c1.time',choice.time)}catch{}},
  syncHud(){for(const id of ['touch-respawn','touch-night'])$(id).hidden=!session},
  update(dt){
   const p=session.race.p,m=mobile(),a=assist()
   session.advance(dt,step=>{if(bench)return session.race.pilot();if(m)a.step(step,{steer:raw().steer,speed:p.speed,energy:p.boost});return drive()},()=>{if(m)a.finishFrame(p.boost)})
   if(m)indicators()
  },
  hint(){if(session.sectors.error)return '分區 '+session.sectors.error+' 載入失敗，行駛不受影響';if(session.race.p.ghost)return '重生保護';if(session.mode!=='FreeRoam')return '';return session.onLink?'支線':session.nearRamp?'靠左進入支線':'自由行駛'},
  render(dt){
   const {mode,view,driverSide}=state(),menu=mode==='menu',inside=view==='cockpit'&&!menu,p=session.race.p,d=mode==='race'&&!bench?drive():{}
   const seat=driverSeatLayout(driverSide).lateral
   session.view(menu?'low':view,mode==='pause'?0:dt,{stop:!!(p.gear==='R'?d.accel:d.brake),seat,orbit:menu?performance.now()*.00012:null})
   game.classList.toggle('cockpit-view',inside)
   if(inside){
    cockpit.gauges(p,d.steer||0,dt)
    const auto=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false
    if(session.mirrorsReady)cockpit.updateMirrors(session.scene,session.pos,forward(),session.left,dt);renderer.shadowMap.autoUpdate=auto
   }else cockpit.hide()
   renderer.render(session.scene,session.camera);if(inside)cockpit.draw()
  },
  bench:bench&&{tick(now,mode){if(!session)return;if(mode==='race')bench.frame(now);if(mode==='finish'&&!window.tnrBench)bench.finish({quality:choice.quality,time:choice.time,finish:session.race.p.finish,ranking:session.race.ranking().map(c=>[c.name,c.finish]),marks:session.marks,sectors:session.sectors.log})}}
 }
}
