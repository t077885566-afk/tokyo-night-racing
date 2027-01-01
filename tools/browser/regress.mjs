// Browser regression on the production build, under the same sub-path as GitHub Pages.
// node tools/browser/regress.mjs <screenshot directory> [scenario ...]
import {serve,launch,sleep} from './cdp.mjs'
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
const out=process.argv[2]||'shots',only=process.argv.slice(3);mkdirSync(out,{recursive:true})
const HEADLESS=['--headless=new','--use-angle=d3d11','--enable-gpu']
const server=process.env.TNR_URL?{url:process.env.TNR_URL,close(){}}:await serve('dist',0,'/tokyo-night-racing/')
const results=[]
// Checks are timed against a running game: more browsers than this starve one GPU.
let free=3;const queue=[]
const enter=()=>free>0?(free--,Promise.resolve()):new Promise(r=>queue.push(r)),leave=()=>queue.length?queue.shift()():free++
async function scenario(name,run,opt={}){
 if(only.length&&!only.includes(name))return
 await enter()
 const b=await launch(null,{width:opt.w||1600,height:opt.h||900,flags:HEADLESS}),fails=[]
 const check=(ok,what)=>{if(!ok)fails.push(what)},shot=async n=>writeFileSync(join(out,name+'-'+n+'.png'),await b.shot())
 const text=id=>b.evaluate(`document.getElementById('${id}').textContent`),click=s=>b.evaluate(`document.querySelector('${s}').click()`)
 const visible=id=>b.evaluate(`!!document.getElementById('${id}').offsetParent`)
 const race=async()=>{await click('#start');await b.until(`!document.getElementById('hud').hidden&&document.getElementById('loading').classList.contains('hidden')`,90000);await b.until(`/GO|^$/.test(document.getElementById('notice').textContent)`,30000)}
 try{
  await b.send('Emulation.setFocusEmulationEnabled',{enabled:true})
  await b.send('Emulation.setDeviceMetricsOverride',{width:opt.w||1600,height:opt.h||900,deviceScaleFactor:1,mobile:!!opt.touch})
  if(opt.touch)await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
  if(opt.block)await b.send('Network.setBlockedURLs',{urls:[opt.block]})
  await b.send('Page.navigate',{url:server.url+'?debug'});await b.until(`document.getElementById('start')&&document.readyState==='complete'`)
  await run({...b,check,shot,text,click,visible,race})
  // Local antivirus may inject its own script into http pages; only the game is judged.
  const own=b.problems.filter(p=>!/kaspersky|favicon/i.test(p));if(!opt.allowErrors)check(!own.length,'console: '+own.slice(0,4).join(' || '))
  const bad=b.requests.filter(([s,u])=>s>=400&&!/kaspersky|favicon/.test(u));if(!opt.allowErrors)check(!bad.length,'http: '+bad.slice(0,3))
 }catch(e){fails.push('crash: '+e.message);await shot('crash').catch(()=>{})}
 results.push([name,fails]);console.log((fails.length?'FAIL ':'ok   ')+name,fails.join(' ; '));await b.close();leave()
}
const speed=t=>t('speed').then(Number)
await Promise.all([
 scenario('c1-race',async t=>{
  await t.click('input[value=c1]');await sleep(300);await t.shot('menu');await t.race()
  await t.key('down','KeyW');await sleep(3500);const v=await speed(t.text);t.check(v>60,'speed '+v);await t.shot('low');
  // Race time, not wall time, so that a busy machine does not fail the steering.
  const raced=async s=>{const wall=Date.now(),from=await t.evaluate('tnrC1.race.state.time');await t.until(`tnrC1.race.state.time>=${from+s}`,15000,15);console.log(`     ${s} s of racing took ${((Date.now()-wall)/1000).toFixed(2)} s`)}
  await t.key('down','KeyA');await raced(.25);t.check(await t.evaluate('tnrC1.race.p.steer>0'),'A steers left');await t.key('up','KeyA')
  await t.key('down','KeyD');await raced(.3);t.check(await t.evaluate('tnrC1.race.p.steer<0'),'D steers right');await t.key('up','KeyD')
  await t.key('down','ShiftLeft');await sleep(900);t.check(await t.evaluate('tnrC1.race.p.boost<95'),'nitro drains');await t.key('up','ShiftLeft')
  await t.press('KeyC');await sleep(900);await t.shot('high');await t.press('KeyC');await sleep(900);await t.shot('cockpit');t.check(await t.evaluate(`document.getElementById('game').classList.contains('cabin-view')&&!!tnrC1.cabin`),'3D cabin');await t.press('Escape');t.check(await t.evaluate(`(()=>{const d=document.getElementById('mirror-options');d.open=true;d.querySelector('[value=glass]').click();const y=d.querySelector('#mirror-yaw');y.value=9;y.dispatchEvent(new Event('input'));const s=JSON.parse(localStorage.getItem('tnr.mirrors'));return !d.hidden&&s.mode==='glass'&&s.center.yaw===9})()`),'mirror settings');await t.press('Escape');await t.press('KeyC');await sleep(400);await t.shot('hood');for(let i=0;i<2;i++)await t.press('KeyC');await sleep(700)
  await t.press('KeyN');await sleep(500);t.check(!(await t.evaluate('tnrC1.night')),'night toggle');await t.shot('high-day');for(let i=0;i<3;i++)await t.press('KeyC');await sleep(700);await t.shot('low-day')
  await t.key('up','KeyW');await t.press('KeyR');await sleep(120);t.check(await t.evaluate('tnrC1.race.p.ghost>0&&tnrC1.race.p.speed<5'),'respawn')
  t.check((await t.text('leader')).includes('AKIRA'),'ranking');t.check(await t.evaluate('tnrC1.race.p.gate')>=0,'checkpoint')
  await t.press('Escape');await sleep(200);t.check(await t.visible('overlay'),'pause');const d=await t.evaluate('tnrC1.race.p.distance');await sleep(300);t.check(d===await t.evaluate('tnrC1.race.p.distance'),'paused world moves')
  await t.click('#restart');await sleep(400);t.check(await t.evaluate('tnrC1.race.p.distance<0&&tnrC1.race.p.boost===100'),'restart');await t.shot('restart')
 }),
 scenario('legacy-and-switch',async t=>{
  for(const id of ['bay','fuji','c1','bay']){
   await t.click(`input[value=${id}]`);await sleep(400);await t.race();await t.key('down','KeyW')
   // Race time, not wall time: a busy machine runs the game in slow motion.
   await t.until(`(([m,s])=>m*60+ +s)(document.getElementById('time').textContent.split(':'))>=2.5`,20000,50)
   const v=await speed(t.text);t.check(v>60,id+' speed '+v);await t.key('up','KeyW');await t.shot(id)
   t.check(await t.evaluate('!!window.tnrC1')===(id==='c1'),id+' session state')
   if(id==='fuji'){await t.press('KeyC');await t.press('KeyC');await sleep(500);await t.shot('fuji-cockpit');await t.press('KeyC');await sleep(300);await t.shot('fuji-hood');await t.press('KeyC');await t.press('KeyR');await sleep(200);t.check((await t.text('notice'))==='3','R restarts legacy race');}
   await t.press('Escape');await sleep(150);await t.click('#home');await sleep(200)
  }
  const [a]=await Promise.all([t.evaluate(`new Promise(r=>{document.getElementById('refresh-game').click();r(1)})`)]);await sleep(1800);t.check((await t.evaluate('location.search')).includes('tnr_v='+JSON.parse(readFileSync(new URL('../../package.json',import.meta.url))).version),'cache reload version')
 }),
 scenario('reverse',async t=>{
  const gear=()=>t.text('gear'),wrong=()=>t.evaluate(`!document.getElementById('wrong-way').hidden`)
  for(const id of ['c1','bay']){
   await t.click(`input[value=${id}]`);await t.race();await t.key('down','KeyW');await t.until(`+document.getElementById('speed').textContent>50`,10000,50);t.check(await gear()==='D',id+' D');await t.key('up','KeyW')
   await t.key('down','KeyS');await t.until(`document.getElementById('gear').textContent==='R'`,15000,20);await t.until(`+document.getElementById('speed').textContent>=24`,15000,50) /* starting traffic behind can block the car for up to 9 s */;t.check(await speed(t.text)<=25,id+' reverse limit')
   await t.until(`!document.getElementById('wrong-way').hidden`,8000,50);await t.shot(id+'-low')
   for(const v of ['high','cockpit','hood']){await t.press('KeyC');await sleep(700);await t.shot(id+'-'+v)}await t.press('KeyC')
   t.check((await t.text('lap')).startsWith('1'),id+' lap');await t.key('up','KeyS')
   await t.key('down','KeyW');await t.until(`document.getElementById('gear').textContent==='D'&&+document.getElementById('speed').textContent>5`,8000,50);t.check(!(await wrong()),id+' warning clears');await t.key('up','KeyW')
   await t.press('Escape');await sleep(150);await t.click('#home');await sleep(200)
  }
 }),
 scenario('reload-quality',async t=>{
  // A new quality rebuilds the session while the menu backdrop keeps rendering.
  await t.click('input[value=c1]');await t.race();await t.press('Escape');await t.click('#home')
  await t.click('input[value=low]');await t.race();await t.key('down','KeyW');await t.until(`(([m,s])=>m*60+ +s)(document.getElementById('time').textContent.split(':'))>=2`,20000,50);t.check(await speed(t.text)>40,'drives after quality change');await t.key('up','KeyW')
  await t.press('Escape');await t.click('#home');await t.click('input[value=mobile]');await t.click('#start');await sleep(400);await t.click('#loading-cancel')
  await t.click('input[value=desktop]');await t.click('input[value=bay]');await t.race();await t.key('down','KeyW');await sleep(2500);t.check(await speed(t.text)>60,'bay after cancelled reload')
 }),
 scenario('free-roam',async t=>{
  await t.click('input[value=c1]');await t.click('input[value=FreeRoam]');await t.race();t.check((await t.text('lap')).includes('自由'),'roam hud')
  t.check(await t.evaluate(`tnrC1.gate.links.map(l=>l.open).join()`)==='true,false','ramp state')
  t.check(await t.evaluate(`(()=>{let n=0;tnrC1.scene.traverse(o=>{if(o.isMesh&&o.material.customProgramCacheKey?.()==='c1-signs')n+=o.userData.count});return n})()`)>1500,'signs')
  const go=(row,lat)=>t.evaluate(`{const c=tnrC1.race;Object.assign(c.p,c.at(c.view.d[${row}],${lat}),{speed:0});tnrC1.snap()}`)
  await go(1140,2.6);await sleep(500);t.check((await t.text('drift')).includes('靠左'),'ramp hint '+await t.text('drift'));await t.shot('split')
  await go(1240,0);await sleep(500);await t.shot('deck');await t.press('KeyN');await sleep(400);await t.shot('deck-day')
  // Sliding and braking leave rubber; a new start clears it.
  const marks=()=>t.evaluate(`tnrC1.scene.getObjectByName('Skids').geometry.drawRange.count/6`);t.check(await marks()===0,'clean road')
  await go(2285,-2.5);await t.evaluate('tnrC1.race.p.speed=33');await t.key('down','Space');await t.key('down','KeyA');await t.until(`tnrC1.scene.getObjectByName('Skids').geometry.drawRange.count>60`,9000,50).catch(()=>t.check(false,'drift marks'));await t.key('up','KeyA');await t.key('up','Space')
  const slid=await marks();await t.evaluate('tnrC1.race.p.speed=33');await t.key('down','KeyS');await sleep(700);await t.key('up','KeyS');t.check(await marks()>slid,'brake marks');t.check(await t.evaluate('tnrC1.smoke.used')>10,'tyre smoke');await t.shot('marks')
  await go(2700,0);await sleep(4000);await t.shot('west-day');t.check(await t.evaluate('[...tnrC1.sectors.cache.keys()].length')>=2,'zones')
 }),
 scenario('effects',async t=>{
  // Each switch works alone, the whole picture stays visible, and nothing is left on when all are off.
  const on=()=>t.evaluate(`[...document.querySelectorAll('#effect-options input[name]')].map(i=>+i.checked).join('')`),flip=k=>t.evaluate(`document.querySelector('#effect-options input[name=${k}]').click()`)
  const targets=()=>t.evaluate('tnrC1.scene&&!!tnrHost.glowing')
  await t.click('input[value=c1]');await t.race();await t.press('Escape');t.check(await on()==='1111','all on at medium');await sleep(300);t.check(await targets(),'target in use');await t.shot('all')
  await flip('bloom');await sleep(300);t.check(await targets(),'grading alone');await flip('bloom');await flip('grade');await sleep(300);t.check(await targets(),'glow alone');await flip('bloom');await flip('smoke');await sleep(300);t.check(await on()==='0001'&&!await targets(),'off frees the target');await t.shot('none')
  await t.evaluate(`document.getElementById('effect-reset').click()`);await sleep(300);t.check(await on()==='1111'&&await targets(),'back to the defaults')
  await t.evaluate(`document.querySelector('#effect-options').open=true`);await t.shot('menu');await t.press('Escape')
  for(const v of ['high','cockpit','hood']){await t.press('KeyC');await sleep(500);await t.shot(v)}
  await t.press('Escape');await t.click('#home');await t.click('input[value=low]');await t.race();await t.press('Escape');t.check(await on()==='0110','no glow at low');await t.press('Escape');await t.press('KeyN');await sleep(400);await t.shot('low-day')
 }),
 scenario('rain',async t=>{
  // Chosen in the menu, switched while paused, day and night; the dry picture and its memory come back.
  const wet=()=>t.evaluate('tnrC1.scene.getObjectByName("Rain").visible+","+tnrC1.reflecting+","+tnrC1.cabin.wiper.on')
  await t.click('input[value=c1]');await t.click('input[value=rain]');await t.race();await sleep(600);t.check(await wet()==='true,true,true','rain on '+await wet());t.check(await t.evaluate('tnrC1.cabin.wiper.parked')===2,'parked wipers found')
  await t.key('down','KeyW');await sleep(1800);await t.shot('chase');await t.press('KeyC');await t.press('KeyC');await sleep(300)
  const phase=()=>t.evaluate('tnrC1.cabin.wiper.uniforms.phase.value'),a=await phase();await sleep(200);t.check(await phase()!==a,'wiper moves');await t.shot('cockpit');await t.key('up','KeyW')
  await t.press('KeyN');await sleep(400);await t.shot('cockpit-day')
  await t.press('Escape');const b=await phase();await sleep(250);t.check(await phase()===b,'wiper rests in pause')
  const flip=q=>t.evaluate(`document.querySelector('${q}').click()`)
  await flip('#effect-options input[name=mirror]');await sleep(250);t.check(await wet()==='true,false,true','reflection off');await flip('#effect-options input[name=mirror]')
  await flip('#rain-switch');await sleep(300);t.check(await wet()==='false,false,false','dry again '+await wet());await t.shot('dry');await flip('#rain-switch');await sleep(300);t.check(await wet()==='true,true,true','rain again')
  await t.press('Escape');await t.evaluate('{const c=tnrC1.race;Object.assign(c.p,c.at(c.view.d[1350],0),{speed:20})}');await sleep(1200);await t.shot('covered')
  await t.press('Escape');await t.click('#home');await t.click('input[value=low]');await t.race();await sleep(500);t.check(await wet()==='true,false,true','no reflection at low');await t.shot('low')
 }),
 scenario('doors',async t=>{
  const d=k=>t.evaluate('tnrC1.doors.'+k),full=()=>t.until('tnrC1.doors.amount===1',9000,50),shut=()=>t.until('tnrC1.doors.amount===0',9000,50)
  await t.click('input[value=c1]');await t.click('input[value=FreeRoam]');await t.race();t.check(!(await d('moving')),'shut at the start')
  await t.press('KeyO');await sleep(700);await t.shot('half');await full();await sleep(600);await t.shot('night');await t.press('KeyN');await sleep(700);await t.shot('day')
  await t.press('KeyC');await sleep(500);t.check(!(await d('showing'))&&await d('open'),'C leaves the walk-round view');await t.shot('high');await t.press('KeyO');await shut()
  await t.press('KeyC');await sleep(400);await t.press('KeyO');await full();t.check(!(await t.evaluate(`document.getElementById('game').classList.contains('cabin-view')`)),'opened from the seat shows the outside');await t.press('KeyO');await shut();await sleep(200);t.check(await t.evaluate(`document.getElementById('game').classList.contains('cabin-view')`),'back in the seat');await t.shot('seat')
  await t.press('KeyC');await t.press('KeyC');await t.press('KeyO');await full();await t.press('Escape');await sleep(200);await t.press('Escape');t.check(await d('open'),'pause keeps the doors')
  await t.key('down','KeyW');await sleep(250);t.check(!(await d('open'))&&!(await d('showing')),'driving off shuts the doors');await shut();await t.press('KeyO');await sleep(100);t.check(!(await d('moving')),'locked while driving');t.check((await t.text('drift')).includes('停車'),'says why');await t.shot('driving');await t.key('up','KeyW')
  for(const [row,lat] of [[1350,1.8],[1350,-1.8]]){await t.evaluate(`{const c=tnrC1.race;Object.assign(c.p,c.at(c.view.d[${row}],${lat}),{speed:0,slip:0});tnrC1.snap()}`);await sleep(300);await t.press('KeyO');await full();await t.shot('covered'+(lat>0?'-left':'-right'));await t.press('KeyO');await shut()}
  await t.press('KeyR');await sleep(100);await t.press('KeyO');await sleep(500);await t.press('KeyR');await sleep(100);t.check(!(await d('moving')),'respawn shuts the doors')
 }),
 scenario('mobile',async t=>{
  await t.click('input[value=mobile]');await t.click('input[value=c1]');await sleep(200);await t.shot('menu');await t.race()
  t.check(await t.visible('touch-controls'),'touch controls');await t.evaluate(`{const b=document.querySelector('[data-drive=boost]');b.setPointerCapture=()=>{};b.dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,button:0,bubbles:true}))}`)
  await t.until(`+document.getElementById('speed').textContent>60`,10000,50).catch(()=>t.check(false,'nitro latch drives'));t.check(await t.evaluate(`document.querySelector('[data-drive=boost]').classList.contains('latched')`),'latched')
  await t.evaluate(`for(const [i,k] of [[8,'brake'],[9,'left']]){const b=document.querySelector('[data-drive='+k+']');b.setPointerCapture=()=>{};b.dispatchEvent(new PointerEvent('pointerdown',{pointerId:i,button:0,bubbles:true}));if(k==='brake')b.dispatchEvent(new PointerEvent('pointerup',{pointerId:i,bubbles:true}))}`)
  await sleep(250);t.check(await t.evaluate('Math.abs(tnrC1.race.p.slip)>.02'),'brake drift');await t.shot('drive');t.check(await t.visible('touch-respawn'),'respawn button')
  await t.press('KeyR');await t.evaluate(`{const b=document.querySelector('[data-drive=boost]');if(b.classList.contains('latched'))b.dispatchEvent(new PointerEvent('pointerdown',{pointerId:11,button:0,bubbles:true}))}`);await t.evaluate(`dispatchEvent(new Event('blur'))`).catch(()=>{});await t.press('Escape');await t.until('Math.abs(tnrC1.race.p.speed)<.5',9000,50);await t.click('#touch-doors');await t.until('tnrC1.doors.amount===1',9000,50).catch(()=>t.check(false,'touch doors'));await t.shot('doors')
 },{w:844,h:390,touch:true}),
 scenario('load-failure',async t=>{
  await t.click('input[value=c1]');await t.click('#start');await t.until(`!document.getElementById('loading-retry').hidden`,30000);await sleep(1500);t.check((await t.text('loading-text')).includes('tower.glb'),'failure reason shown');await t.shot('panel')
  await t.click('#loading-cancel');await t.click('input[value=bay]');await t.race();t.check(!(await t.evaluate('!!window.tnrC1')),'no half-loaded session')
  await t.press('Escape');await t.click('#home');await t.click('input[value=c1]');await t.send('Network.setBlockedURLs',{urls:[]});await t.race();t.check(await t.evaluate('!!window.tnrC1'),'recovers')
 },{block:'*tower.glb*',allowErrors:true}),
])
server.close();process.exit(results.some(r=>r[1].length)?1:0)
