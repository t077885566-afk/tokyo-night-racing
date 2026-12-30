// Reads PLATEAU road, street furniture and vegetation CityGML into one file per tile.
// node streets.mjs <work directory> <udx directory> <tile> [...]
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {ring} from './survey.mjs'
const [,,work,udx,...tiles]=process.argv
const load=(kind,tile)=>{const f=join(udx,kind,tile+'_'+kind+'_6697_op.gml');return existsSync(f)?readFileSync(f,'utf8'):''}
const polygons=x=>[...x.matchAll(/<gml:Polygon[ >]([\s\S]*?)<\/gml:Polygon>/g)].map(m=>[...m[1].matchAll(/<gml:posList[^>]*>([^<]+)/g)].map(r=>ring(r[1]).slice(0,-1).map(p=>p.map(v=>+v.toFixed(2)))).filter(r=>r.length>2)).filter(p=>p.length)
// Centre, main direction and size of a free-form object.
function frame(x){
 const pts=[];for(const m of x.matchAll(/<gml:posList[^>]*>([^<]+)/g))pts.push(...ring(m[1]));if(!pts.length)return null
 let X=0,Y=0,z0=1e9,z1=-1e9;for(const p of pts){X+=p[0];Y+=p[1];z0=Math.min(z0,p[2]);z1=Math.max(z1,p[2])}X/=pts.length;Y/=pts.length
 let a=0,b=0,c=0;for(const p of pts){const u=p[0]-X,v=p[1]-Y;a+=u*u;b+=u*v;c+=v*v}
 const yaw=.5*Math.atan2(2*b,a-c),q=[1e9,1e9,-1e9,-1e9];for(const p of pts){const u=(p[0]-X)*Math.cos(yaw)+(p[1]-Y)*Math.sin(yaw),v=-(p[0]-X)*Math.sin(yaw)+(p[1]-Y)*Math.cos(yaw);q[0]=Math.min(q[0],u);q[1]=Math.min(q[1],v);q[2]=Math.max(q[2],u);q[3]=Math.max(q[3],v)}
 // Where it stands: mean of the lowest quarter metre.
 const low=pts.filter(p=>p[2]<z0+.25),fx=low.reduce((s,p)=>s+p[0],0)/low.length,fy=low.reduce((s,p)=>s+p[1],0)/low.length
 return {x:X,y:Y,fx,fy,z:z0,h:z1-z0,yaw,l:q[2]-q[0],d:q[3]-q[1],n:pts.length}
}
const round=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(2):v]))
for(const tile of tiles){
 const areas=[],marks=[],items=[],trees=[]
 for(const [,body] of load('tran',tile).matchAll(/<tran:Road [^>]*>([\s\S]*?)<\/tran:Road>/g)){
  let parts=0
  for(const [,kind,x] of body.matchAll(/<tran:(TrafficArea|AuxiliaryTrafficArea)[ >]([\s\S]*?)<\/tran:\1>/g)){
   const fn=+/<tran:function[^>]*>(\d+)/.exec(x)?.[1]||0,l2=/<tran:lod2MultiSurface>([\s\S]*?)<\/tran:lod2MultiSurface>/.exec(x)?.[1]??/<tran:lod3MultiSurface>([\s\S]*?)<\/tran:lod3MultiSurface>/.exec(x)?.[1];if(!l2)continue
   const p=polygons(l2);if(p.length){parts++;areas.push({fn,p})}
  }
  if(!parts){const l1=/<tran:lod1MultiSurface>([\s\S]*?)<\/tran:lod1MultiSurface>/.exec(body)?.[1];if(l1)areas.push({fn:9020,p:polygons(l1)})}
 }
 for(const [,x] of load('frn',tile).matchAll(/<frn:CityFurniture [^>]*>([\s\S]*?)<\/frn:CityFurniture>/g)){
  const fn=+/<frn:function[^>]*>(\d+)/.exec(x)?.[1]||0
  if(fn>=1000&&fn<1300)marks.push({fn,p:polygons(x)});else{const f=frame(x);if(f)items.push(round({fn,...f}))}
 }
 for(const [,kind,x] of load('veg',tile).matchAll(/<veg:(SolitaryVegetationObject|PlantCover) [^>]*>([\s\S]*?)<\/veg:\1>/g)){const f=frame(x);if(f)trees.push(round({cover:kind==='PlantCover'?1:0,class:+/<veg:class[^>]*>(\d+)/.exec(x)?.[1]||0,...f}))}
 writeFileSync(join(work,'street-'+tile+'.json'),JSON.stringify({areas,marks,items,trees}))
 const c={};for(const a of areas)c[a.fn]=(c[a.fn]||0)+1;console.log(tile,JSON.stringify(c),'marks',marks.length,'items',items.length,'trees',trees.length)
}
