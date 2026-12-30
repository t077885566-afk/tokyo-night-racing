// Unattended 1080p three-lap run. node tools/browser/bench.mjs <out.json> [quality] [day|night] [--foreground]
// --foreground opens a normal window that must stay in front for about six minutes.
import {serve,launch,sleep} from './cdp.mjs'
import {writeFileSync} from 'node:fs'
const [out='bench.json',quality='medium',time='day']=process.argv.slice(2).filter(a=>!a.startsWith('--')),front=process.argv.includes('--foreground')
const server=process.env.TNR_URL?{url:process.env.TNR_URL,close(){}}:await serve(process.env.TNR_DIST||'dist',0,'/tokyo-night-racing/')
const b=await launch(null,{width:1920,height:1080,maximized:front,flags:front?[]:['--headless=new','--use-angle=d3d11','--enable-gpu']})
await b.send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false})
if(!front)await b.send('Emulation.setFocusEmulationEnabled',{enabled:true});else await b.send('Page.bringToFront')
await b.send('Page.navigate',{url:server.url+`?bench&debug&quality=${quality}&time=${time}`})
await b.until(`document.getElementById('hud')&&!document.getElementById('hud').hidden`,120000)
const limit=Date.now()+420000;let r
while(Date.now()<limit&&!(r=await b.evaluate('window.tnrBench||null')))await sleep(2000)
if(!r)r={incomplete:true,distance:await b.evaluate('window.tnrC1?.race.p.distance')}
r.renderer=await b.evaluate(`(()=>{const g=document.createElement('canvas').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})()`)
r.foreground=front;r.problems=b.problems.filter(p=>!/kaspersky|favicon/i.test(p));writeFileSync(out,JSON.stringify(r,null,1))
const {longTasks,marks,...brief}=r;console.log(JSON.stringify(brief));await b.close();server.close();process.exit()
