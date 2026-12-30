// Fixed viewpoints for before/after comparison: node tools/browser/views.mjs <output directory> [name ...]
import {serve,launch,sleep} from './cdp.mjs'
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs'
const out=process.argv[2]||'views',only=process.argv.slice(3);mkdirSync(out,{recursive:true})
const course=JSON.parse(readFileSync(new URL('../../public/assets/c1/course.json',import.meta.url)))
// row: position on the course; offsets in metres relative to the driving direction.
const at=(row,ahead,left,up,to)=>{const f=(a,l,u)=>{const [x,y,z,nx,ny]=course.rows[row],n=course.rows[row+3],d=Math.hypot(n[0]-x,n[1]-y),c=(n[0]-x)/d,s=(n[1]-y)/d;return [x+c*a-s*l,z+u,-(y+s*a+c*l)]};return {row,eye:{at:f(ahead,left,up),to:f(...to)}}}
const V={
 race1:at(420,-7,0,2.4,[40,0,2]),race2:at(1500,-7,0,2.4,[40,0,2]),race3:at(2300,-7,0,2.4,[40,0,2]),
 close:at(1500,0,3,3,[30,22,6]),
 tower:{row:1150,eye:{at:[150,95,20],to:[42,60,-126]}},
 flats:at(560,6,8,7,[34,-26,4]),plant:at(2060,0,0,34,[60,46,0]),
 cross:{row:560,eye:{at:[66,20,296],to:[24,2,248]}},river:{row:700,eye:{at:[128,13,418],to:[230,1,478]}},walk:{row:560,eye:{at:[70,6.2,232],to:[20,3,262]}},
 ramp:at(1210,-30,-18,16,[40,8,0]),
 street:{row:1150,eye:{at:[-20,0,-20],to:[60,14,-60]},street:true},
 roofs:at(700,-10,0,55,[90,70,0]),aerial:at(1700,-60,0,150,[160,60,0]),
}
if(process.env.TNR_VIEWS)Object.assign(V,JSON.parse(readFileSync(process.env.TNR_VIEWS)))
const server=process.env.TNR_URL?{url:process.env.TNR_URL,close(){}}:await serve(process.env.TNR_DIST||'dist',0,'/tokyo-night-racing/')
const b=await launch(null,{width:1600,height:900,flags:['--headless=new','--use-angle=d3d11','--enable-gpu']})
await b.send('Emulation.setFocusEmulationEnabled',{enabled:true});await b.send('Emulation.setDeviceMetricsOverride',{width:1600,height:900,deviceScaleFactor:1,mobile:false})
await b.send('Page.navigate',{url:server.url+'?debug'});await b.until(`document.getElementById('start')&&document.readyState==='complete'`)
await b.evaluate(`document.querySelector('input[value=c1]').click();document.querySelector('input[value=FreeRoam]').click();document.querySelector('input[value=${process.env.TNR_QUALITY||'medium'}]').click();document.getElementById('start').click()`)
await b.until(`window.tnrC1&&!document.getElementById('hud').hidden&&document.getElementById('loading').classList.contains('hidden')`,90000);await sleep(3500)
await b.evaluate(`document.getElementById('hud').style.display='none'`)
for(const night of [false,true]){
 await b.evaluate(`tnrC1.night===${night}||dispatchEvent(new KeyboardEvent('keydown',{code:'KeyN'}))`)
 for(const [n,v] of Object.entries(V)){
  if(only.length&&!only.includes(n))continue
  if(v.street)v.eye.at[1]=await b.evaluate(`(()=>{let y=0;tnrC1.scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('dem')&&o.geometry.index){}});return ${JSON.stringify(v.eye.at)}[1]||16})()`)
  await b.evaluate(`{const c=tnrC1.race;Object.assign(c.p,c.at(c.view.d[${v.row}],0),{speed:0});tnrC1.eye=${JSON.stringify(v.eye)}}`)
  await sleep(900);writeFileSync(out+'/'+n+(night?'-night':'-day')+'.png',await b.shot())
 }
}
console.log('problems',b.problems.filter(p=>!/kaspersky|favicon/i.test(p)).slice(0,5));await b.close();server.close()
