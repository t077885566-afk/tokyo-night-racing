// ?bench=1 : unattended three-lap run. Results stay on the page (window.tnrBench).
export function createBench(renderer){
 const frames=[],tasks=[],events=[];let calls=0,tris=0,last=null
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())tasks.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({entryTypes:['longtask']})}catch{}
 const note=()=>{events.push([Math.round(performance.now()),document.hidden,document.hasFocus()]);last=null}
 for(const e of ['blur','focus'])addEventListener(e,note);document.addEventListener('visibilitychange',note)
 return {
  frame(now){if(last!==null){frames.push([now,now-last]);calls+=renderer.info.render.calls;tris+=renderer.info.render.triangles}last=now},
  finish(extra){
   const ms=frames.map(f=>f[1]).sort((a,b)=>b-a),sum=ms.reduce((a,b)=>a+b,0),low=ms.slice(0,Math.ceil(ms.length*.01))
   return window.tnrBench={frames:ms.length,seconds:sum/1000,averageFps:1000*ms.length/sum,low1Fps:1000*low.length/low.reduce((a,b)=>a+b,0),meanMs:sum/ms.length,p99Ms:ms[Math.floor(ms.length*.01)],maxMs:ms[0],
    worst:[...frames].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([t,d])=>[Math.round(t),+d.toFixed(1)]),longTasks:tasks.slice(-60),windowEvents:events,calls:calls/ms.length,triangles:Math.round(tris/ms.length),
    pixels:[renderer.domElement.width,renderer.domElement.height],viewport:[innerWidth,innerHeight],geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,...extra}
  }
 }
}
