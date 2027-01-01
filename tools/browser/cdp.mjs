// Minimal Edge/Chrome driver over the DevTools protocol. No dependencies (Node 22+).
import {spawn} from 'node:child_process'
import {mkdtempSync,createReadStream,statSync,rmSync} from 'node:fs'
import {createServer,get} from 'node:http'
import {tmpdir} from 'node:os'
import {join,resolve,extname,sep} from 'node:path'
// Edge may pick a port that fetch() refuses as unsafe, so ask over plain http.
const getJson=url=>new Promise((ok,no)=>get(url,r=>{let b='';r.setEncoding('utf8');r.on('data',d=>b+=d);r.on('end',()=>{try{ok(JSON.parse(b))}catch(e){no(e)}})}).on('error',no))
export const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const BROWSER=process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary'}
/** Read-only static server. POST bodies are discarded, nothing is written. */
export function serve(root,port=0,base='/'){
 root=resolve(root)
 const server=createServer((q,s)=>{
  if(q.method==='POST'){q.resume();s.writeHead(204).end();return}
  let path=decodeURIComponent(q.url.split('?')[0])
  if(!path.startsWith(base)){s.writeHead(404).end();return}
  path=path.slice(base.length)||'index.html'
  const file=resolve(root,path)
  try{
   if(!file.startsWith(root+sep)||!statSync(file).isFile())throw 0
   s.writeHead(200,{'content-type':TYPES[extname(file)]||'application/octet-stream','content-length':statSync(file).size,'cache-control':'no-cache'})
   createReadStream(file).pipe(s)
  }catch{s.writeHead(404).end()}
 })
 return new Promise(ok=>server.listen(port,'127.0.0.1',()=>ok({url:`http://127.0.0.1:${server.address().port}${base}`,close:()=>{server.closeAllConnections();server.close()}})))
}
export async function launch(url,{width=1936,height=1119,x=0,y=0,flags=[],maximized=false}={}){
 const dir=mkdtempSync(join(tmpdir(),'tnr-edge-'))
 const child=spawn(BROWSER,['--remote-debugging-port=0','--user-data-dir='+dir,'--mute-audio','--no-first-run','--no-default-browser-check','--disable-sync','--disable-extensions','--force-device-scale-factor=1',`--window-size=${width},${height}`,`--window-position=${x},${y}`,...(maximized?['--start-maximized']:[]),...flags,'about:blank'],{stdio:['ignore','ignore','pipe']})
 const ws=await new Promise((ok,no)=>{let b='';const t=setTimeout(()=>no(Error('browser did not start')),30000);child.stderr.on('data',d=>{b+=d;const m=/DevTools listening on (ws:\S+)/.exec(b);if(m){clearTimeout(t);ok(m[1])}})})
 const port=new URL(ws).port
 const page=(await getJson(`http://127.0.0.1:${port}/json`)).find(t=>t.type==='page')
 const sock=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>sock.onopen=r)
 let id=0;const wait=new Map(),subs=new Map(),problems=[],requests=[]
 sock.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){const w=wait.get(d.id);wait.delete(d.id);d.error?w[1](Error(d.error.message)):w[0](d.result)}else for(const f of subs.get(d.method)||[])f(d.params)}
 const send=(method,params={})=>new Promise((ok,no)=>{wait.set(++id,[ok,no]);sock.send(JSON.stringify({id,method,params}))})
 const on=(m,f)=>{if(!subs.has(m))subs.set(m,[]);subs.get(m).push(f)}
 on('Runtime.exceptionThrown',e=>problems.push('exception: '+(e.exceptionDetails.exception?.description||e.exceptionDetails.text)))
 on('Runtime.consoleAPICalled',e=>{if(['error','warning'].includes(e.type))problems.push(e.type+': '+e.args.map(a=>a.value??a.description).join(' '))})
 on('Log.entryAdded',e=>{if(e.entry.level==='error')problems.push('log: '+e.entry.text+' '+(e.entry.url||''))})
 on('Network.responseReceived',e=>requests.push([e.response.status,e.response.url,e.response.mimeType]))
 await Promise.all(['Page','Runtime','Log','Network'].map(d=>send(d+'.enable')))
 const evaluate=async(expression)=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value}
 const until=async(expression,ms=60000,every=100)=>{const end=Date.now()+ms;while(Date.now()<end){try{const v=await evaluate(expression);if(v)return v}catch{}await sleep(every)}throw Error('timeout: '+expression)}
 const KEY={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',KeyC:'c',KeyR:'r',KeyN:'n',Space:' ',ShiftLeft:'Shift',Escape:'Escape'}
 const key=(type,code)=>send('Input.dispatchKeyEvent',{type:type==='down'?'keyDown':'keyUp',code,key:KEY[code]})
 const shot=async()=>Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
 const trace=async(ms,categories='devtools.timeline,v8.execute,disabled-by-default-v8.gc,disabled-by-default-devtools.timeline,gpu,blink.user_timing,toplevel')=>{
  const events=[];on('Tracing.dataCollected',e=>events.push(...e.value));const done=new Promise(r=>on('Tracing.tracingComplete',r))
  await send('Tracing.start',{categories,transferMode:'ReportEvents'});return {events,stop:async()=>{await send('Tracing.end');await done;return events},ms}
 }
 if(url)await send('Page.navigate',{url})
 const close=async()=>{try{await Promise.race([send('Browser.close'),sleep(2000)])}catch{}await sleep(600);if(child.exitCode===null)child.kill();await sleep(300);try{rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200})}catch{}}
 return {send,on,evaluate,until,key,shot,trace,problems,requests,close,press:async(c,ms=60)=>{await key('down',c);await sleep(ms);await key('up',c)}}
}
