// Reads PLATEAU building CityGML and writes one compact attribute file per tile.
// node survey.mjs <work directory> <tile_bldg_6697_op.gml ...>
// The photographs are only sampled for wall and roof colour: they are 0.3-0.5 m per
// pixel aerial images with neighbours, haze and real company signs in them.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {join,dirname,basename} from 'node:path'
import {pathToFileURL} from 'node:url'
// JGD2011 plane rectangular zone IX (GRS80), shifted to the game's local origin.
const a=6378137,f=1/298.257222101,n=f/(2-f),rad=Math.PI/180
const A=[1+n**2/4+n**4/64,-1.5*(n-n**3/8),15/16*(n**2-n**4/4),-35/48*n**3,315/512*n**4]
const al=[n/2-2/3*n**2+5/16*n**3,13/48*n**2-3/5*n**3,61/240*n**3],Ab=.9999*a/(1+n)*A[0]
const S0=.9999*a/(1+n)*(A[0]*36*rad+[1,2,3,4].reduce((s,j)=>s+A[j]*Math.sin(2*j*36*rad),0)),k=2*Math.sqrt(n)/(1+n)
export function local(lat,lon){
 const p=lat*rad,d=(lon-(139+50/60))*rad,t=Math.sinh(Math.atanh(Math.sin(p))-k*Math.atanh(k*Math.sin(p))),T=Math.sqrt(1+t*t)
 const xi=Math.atan2(t,Math.cos(d)),eta=Math.atanh(Math.sin(d)/T);let N=xi,E=eta
 al.forEach((c,j)=>{j=2*(j+1);N+=c*Math.sin(j*xi)*Math.cosh(j*eta);E+=c*Math.cos(j*xi)*Math.sinh(j*eta)})
 return [Ab*E+8000,Ab*N-S0+38000]
}
export const ring=s=>{const v=s.trim().split(/\s+/).map(Number),o=[];for(let i=0;i+5<v.length;i+=3){const [x,y]=local(v[i],v[i+1]);o.push([+x.toFixed(3),+y.toFixed(3),v[i+2]])}return o}
async function colours(gml,file,faces){
 const {default:sharp}=await import('sharp'),out=new Map(),dir=dirname(file)
 const jobs=[...gml.matchAll(/<app:ParameterizedTexture>([\s\S]*?)<\/app:ParameterizedTexture>/g)].map(m=>m[1])
 const work=async()=>{for(let t;t=jobs.pop();){
  const p=join(dir,/<app:imageURI>([^<]+)/.exec(t)[1]);if(!existsSync(p))continue
  let im;for(const g of t.matchAll(/uri="#([^"]+)">\s*<app:TexCoordList>\s*<app:textureCoordinates[^>]*>([^<]+)/g)){
   const face=faces.get(g[1]);if(!face)continue
   im??=await sharp(p).removeAlpha().raw().toBuffer({resolveWithObject:true})
   const {width:w,height:h}=im.info,c=g[2].trim().split(/\s+/).map(Number),q=[];for(let i=0;i<c.length;i+=2)q.push([c[i]*w,(1-c[i+1])*h])
   const X=q.map(v=>v[0]),Y=q.map(v=>v[1]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),step=Math.max(1,Math.sqrt((x1-x0)*(y1-y0)/160))
   const key=face.id+face.kind;let l=out.get(key);if(!l)out.set(key,l=[])
   for(let y=y0+.5;y<y1;y+=step)for(let x=x0+.5;x<x1;x+=step){
    let inside=false;for(let i=0,j=q.length-1;i<q.length;j=i++)if(q[i][1]>y!==q[j][1]>y&&x<(q[j][0]-q[i][0])*(y-q[i][1])/(q[j][1]-q[i][1])+q[i][0])inside=!inside
    if(!inside)continue
    const o=(Math.min(h-1,y|0)*w+Math.min(w-1,x|0))*3,[r,G,b]=im.data.subarray(o,o+3)
    if(r+G+b<24||G>r*1.06&&G>b*1.03)continue // atlas padding and trees
    l.push([r,G,b,r+G+b])
   }
  }}}
 await Promise.all([...Array(8)].map(work));return out
}
const band=(l,lo,hi)=>{l.sort((p,q)=>p[3]-q[3]);const s=l.slice(Math.floor(l.length*lo),Math.max(Math.floor(l.length*hi),Math.floor(l.length*lo)+1));return [0,1,2].map(i=>Math.round(s.reduce((t,v)=>t+v[i],0)/s.length))}
export async function survey(file){
 const gml=readFileSync(file,'utf8'),faces=new Map(),list=[]
 for(const [,id,x] of gml.matchAll(/<bldg:Building gml:id="([^"]+)">([\s\S]*?)<\/bldg:Building>/g)){
  const get=r=>r.exec(x)?.[1],st=+get(/storeysAboveGround>(\d+)/),b={id,use:+get(/<bldg:usage[^>]*>(\d+)/)||0,storeys:st>0&&st<200?st:0,height:+get(/measuredHeight[^>]*>([\d.]+)/)||0,points:[],ground:Infinity,roofs:[]}
  const lod2=x.includes('<bldg:lod2MultiSurface');b.lod=x.includes('lod3MultiSurface')?3:lod2?2:1
  for(const [,kind,body] of x.matchAll(/<bldg:(Roof|Wall|Ground)Surface [^>]*>([\s\S]*?)<\/bldg:\1Surface>/g))
   for(const [,pid] of body.matchAll(/<gml:Polygon gml:id="([^"]+)"/g))faces.set(pid,{id,kind:kind[0]})
  for(const [,pos] of x.replace(/<bldg:lod0RoofEdge>[\s\S]*?<\/bldg:lod0RoofEdge>/g,'').matchAll(/<gml:posList>([^<]+)/g))for(const p of ring(pos)){b.points.push(p);if(p[2]<b.ground)b.ground=p[2]}
  if(b.points.length)list.push(b)
 }
 const c=await colours(gml,file,faces)
 for(const b of list){
  const w=c.get(b.id+'W'),r=c.get(b.id+'R')
  if(w?.length>20){b.wall=band(w,.6,.88);b.mid=band(w,.4,.6);b.dark=band(w,.08,.28)}
  if(r?.length>8)b.roof=band(r,.4,.75)
  const seen=new Set();b.points=b.points.filter(p=>{const q=p.join();return !seen.has(q)&&seen.add(q)})
 }
 return list
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const [,,work,...files]=process.argv;mkdirSync(work,{recursive:true})
 for(const file of files){const l=await survey(file),tile=basename(file).slice(0,8);writeFileSync(join(work,tile+'.json'),JSON.stringify(l))
  console.log(tile,l.length,'lod2+',l.filter(b=>b.lod>1).length,'storeys',l.filter(b=>b.storeys).length,'coloured',l.filter(b=>b.wall).length)}
}
