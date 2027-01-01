// Chooses where the signs hang: node tools/signs/place.mjs <asset directory to update> <signs.webp>
// Reads the finished C1 assets, rates every wall by how well a driver sees it, and writes
// signs_<zone>.bin. Blank signboards of the earlier kit are taken out and replaced.
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Decks,pack,K} from '../c1/city.mjs'
import {NEON as TUBES,METAL} from '../../src/c1/sign-tiles.js'
const [,,dir,atlas]=process.argv,need=createRequire(new URL('../c1/build.mjs',import.meta.url)),load=n=>import(pathToFileURL(need.resolve(n)))
const {NodeIO}=await load('@gltf-transform/core'),{ALL_EXTENSIONS}=await load('@gltf-transform/extensions'),{MeshoptDecoder}=await load('meshoptimizer');await MeshoptDecoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder}),json=f=>JSON.parse(readFileSync(join(dir,f)))
const manifest=json('manifest.json'),{rows}=json('course.json'),{center}=json('access.json')
const TALL=[0,16],BILL=[16,28],LONG=[28,44]
// Light thrown on the wall, per design (printed by atlas.mjs, rounded).
const GLOW=JSON.parse(readFileSync(new URL('glow.json',import.meta.url))).map(c=>{const m=Math.max(...c),k=(.25+.75*Math.sqrt(m))/m;return c.map(v=>v*k)})
// Glass tubes are favoured where drivers look most.
const NEON=new Set(TUBES)
const world=n=>{const m=n.getWorldMatrix(),p=n.getMesh().listPrimitives()[0],a=p.getAttribute('POSITION'),P=new Float32Array(a.getCount()*3),e=[];for(let i=0;i<a.getCount();i++){a.getElement(i,e);for(let k=0;k<3;k++)P[i*3+k]=m[k]*e[0]+m[4+k]*e[1]+m[8+k]*e[2]+m[12+k]}return {P,I:p.getIndices().getArray(),p}}
// ---- distance to the course, decks, height field ---------------------------------------------------
const cell=new Map();rows.forEach((r,i)=>{if(i%3)return;const k=Math.floor(r[0]/64)+','+Math.floor(r[1]/64);(cell.get(k)??cell.set(k,[]).get(k)).push(r)})
const near=(x,y,span=3)=>{let d=1e9,hit=null;const a=Math.floor(x/64),b=Math.floor(y/64);for(let i=-span;i<=span;i++)for(let j=-span;j<=span;j++)for(const r of cell.get((a+i)+','+(b+j))??[]){const q=Math.hypot(r[0]-x,r[1]-y);if(q<d){d=q;hit=r}}return [d,hit]}
const decks=new Decks();decks.road([...rows,rows[0]],7.5);decks.road(center,7)
for(const f of ['structure','bayside'])for(const n of (await io.read(join(dir,f+'.glb'))).getRoot().listNodes())if(n.getMesh()){const {P,I}=world(n);decks.mesh(P,I)}
const S=.5,X0=Math.min(...rows.map(r=>r[0]))-220,Y0=Math.min(...rows.map(r=>r[1]))-220,W=Math.ceil((Math.max(...rows.map(r=>r[0]))+220-X0)/S),H=Math.ceil((Math.max(...rows.map(r=>r[1]))+220-Y0)/S),field=new Float32Array(W*H).fill(-1e3)
const top=(x,y)=>{const p=Math.floor((x-X0)/S),q=Math.floor((y-Y0)/S);return p<0||q<0||p>=W||q>=H?-1e3:field[q*W+p]}
function raster(a,b,c){
 const v=[a,b,c].map(p=>[(p[0]-X0)/S-.5,(p[1]-Y0)/S-.5,p[2]]),[A,B,C]=v,d=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);if(Math.abs(d)<1e-6)return
 for(let q=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1])));q<=Math.min(H-1,Math.max(A[1],B[1],C[1]));q++)for(let p=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0])));p<=Math.min(W-1,Math.max(A[0],B[0],C[0]));p++){
  const s=((p-A[0])*(C[1]-A[1])-(q-A[1])*(C[0]-A[0]))/d,t=((B[0]-A[0])*(q-A[1])-(B[1]-A[1])*(p-A[0]))/d;if(s<-1e-6||t<-1e-6||s+t>1.000001)continue
  const z=A[2]+s*(B[2]-A[2])+t*(C[2]-A[2]),k=q*W+p;if(z>field[k])field[k]=z}
}
// ---- walls -----------------------------------------------------------------------------------------
const walls=new Map(),boxes=[],blanks=[],kits={}
for(const id of Object.keys(manifest.zones)){
 for(const n of (await io.read(join(dir,'zone_'+id+'.glb'))).getRoot().listNodes()){
  if(!n.getMesh()||!n.getName().startsWith('bldg'))continue
  const {P,I,p}=world(n),info=p.getAttribute('_INFO').getArray(),tint=p.getAttribute('_TINT').getArray(),uv=p.getAttribute('TEXCOORD_0'),e=[]
  for(let i=0;i<I.length;i+=3){
   const t=[0,1,2].map(k=>{const o=I[i+k]*3;return [P[o],-P[o+2],P[o+1]]}),[a,b,c]=t;if(near(a[0],a[1],2)[0]>150)continue;raster(a,b,c)
   const o=I[i]*4;if(info[o+1]===255)continue
   const u=b.map((v,k)=>v-a[k]),f=c.map((v,k)=>v-a[k]),m=[u[1]*f[2]-u[2]*f[1],u[2]*f[0]-u[0]*f[2],u[0]*f[1]-u[1]*f[0]],l=Math.hypot(...m);if(l<1e-6)continue
   let nx=m[0]/l,ny=m[1]/l;const g=Math.hypot(nx,ny);if(g<.9)continue;nx/=g;ny/=g;if(nx<-1e-4||Math.abs(nx)<=1e-4&&ny<0){nx=-nx;ny=-ny}
   const d=nx*a[0]+ny*a[1],key=[info[o+2],tint[o],tint[o+1],tint[o+2],Math.round(nx*30),Math.round(ny*30),Math.round(d*4)].join()
   let w=walls.get(key);if(!w)walls.set(key,w={zone:id,nx,ny,d,lo:1e9,hi:-1e9,z0:1e9,z1:-1e9,area:0,style:info[o]&15,ground:info[o]>>4,seed:info[o+2],v:[]});w.area+=l/2
   t.forEach((q,k)=>{const s=-w.ny*q[0]+w.nx*q[1];w.lo=Math.min(w.lo,s);w.hi=Math.max(w.hi,s);w.z0=Math.min(w.z0,q[2]);w.z1=Math.max(w.z1,q[2]);uv.getElement(I[i+k],e);w.v.push([q[2],e[1]*128])})
  }
 }
 const b=readFileSync(join(dir,'kit_'+id+'.bin')),n=b.readUInt32LE(0),head=JSON.parse(b.subarray(4,4+n)),total=head.reduce((s,c)=>s+c.count,0),keep=[]
 for(const c of head)for(let i=c.from;i<c.from+c.count;i++){const q=j=>b.readUInt16LE(4+n+i*16+j*2),k=4+n+total*16+i*4,o={x:c.x+q(0)/256,y:c.y+q(1)/256,z:q(2)/128-20,yaw:q(3)/65535*2*Math.PI,l:q(4)/200,h:q(5)/200,d:q(6)/200,color:[b[k],b[k+1],b[k+2]],kind:b[k+3],big:i<c.from+c.big?1:0};if(o.kind===K.sign)blanks.push({...o,zone:id});else{keep.push(o);boxes.push(o)}}
 kits[id]=keep
}
if(!blanks.length)throw Error('These kits were furnished already; run tools/c1/build.mjs (or restore kit_*.bin) first.')
// ---- collisions ------------------------------------------------------------------------------------
const bins=new Map(),bin=o=>{const r=Math.hypot(o.l,o.d)/2,out=[];for(let i=Math.floor((o.x-r)/8);i<=Math.floor((o.x+r)/8);i++)for(let j=Math.floor((o.y-r)/8);j<=Math.floor((o.y+r)/8);j++)out.push(i+','+j);return out}
const file=o=>{for(const k of bin(o))(bins.get(k)??bins.set(k,[]).get(k)).push(o)};boxes.forEach(file)
const axes=o=>[[Math.cos(o.yaw),Math.sin(o.yaw),o.l/2],[-Math.sin(o.yaw),Math.cos(o.yaw),o.d/2]]
function overlap(a,b,gap=.05){if(a.z+a.h<b.z+gap||b.z+b.h<a.z+gap)return false;const A=axes(a),B=axes(b),x=b.x-a.x,y=b.y-a.y;return [...A,...B].every(([p,q])=>{const r=l=>l.reduce((s,[u,v,h])=>s+Math.abs(u*p+v*q)*h,0);return Math.abs(x*p+y*q)<r(A)+r(B)-gap})}
const free=(o,skip=()=>false)=>!decks.hits(o)&&!bin(o).some(k=>bins.get(k)?.some(b=>!skip(b)&&overlap(o,b)))
// ---- how well a driver sees a point ----------------------------------------------------------------
const eyes=rows.map((r,i)=>{if(i%6)return null;const n=rows[(i+4)%rows.length],l=Math.hypot(n[0]-r[0],n[1]-r[1]);return {x:r[0],y:r[1],z:r[2]+1.7,c:(n[0]-r[0])/l,s:(n[1]-r[1])/l}}).filter(Boolean)
function seen(x,y,z,nx,ny,two,size){
 let score=0,count=0
 for(const e of eyes){
  const dx=x-e.x,dy=y-e.y,r=Math.hypot(dx,dy);if(r<16||r>190)continue;const ahead=(dx*e.c+dy*e.s)/r;if(ahead<.8||z<e.z-.12*r)continue
  let face=-(dx*nx+dy*ny)/r;if(two)face=Math.abs(face);if(face<.3)continue
  let open=true;for(let t=3;t<r-2;t+=1.6)if(top(e.x+dx*t/r,e.y+dy*t/r)>e.z+(z-e.z)*t/r-.2){open=false;break}
  if(open){score+=face*ahead*size/r;count++}
 }
 return count>3?score:0
}
// ---- candidates ------------------------------------------------------------------------------------
const found={tall:[],bill:[],long:[],street:[]},signs=[],OUTSIDE=[4,5,6,9]
const yawOf=(nx,ny)=>Math.atan2(nx,-ny) // local z points away from the wall
for(const w of walls.values()){
 const width=w.hi-w.lo,height=w.z1-w.z0;if(width<4||height<3.2||w.area<width*height*.35)continue
 const at=(s,o)=>[-w.ny*s+w.nx*(w.d+o*w.side),w.nx*s+w.ny*(w.d+o*w.side)];w.at=at
 let vote=0;w.side=1;for(const f of [.2,.5,.8]){const s=w.lo+width*f;vote+=Math.sign(top(...at(s,-.9))-top(...at(s,.9)))}w.side=vote<0?-1:1;if(!vote)continue
 const inside=s=>Math.abs(top(...at(s,-.9))-w.z1),open=(s,o,z)=>top(...at(s,o))<z-.3,nx=w.nx*w.side,ny=w.ny*w.side,yaw=yawOf(nx,ny)
 let a=null,b=null;for(const v of w.v){if(!a||v[1]<a[1])a=v;if(!b||v[1]>b[1])b=v}const storey=b[1]-a[1]>.6?(b[0]-a[0])/(b[1]-a[1]):3.5,base=a[0]-a[1]*storey
 const road=near(...at((w.lo+w.hi)/2,0))[1]?.[2]??0,shops=!OUTSIDE.includes(w.style)
 if(shops&&w.style!==0||w.style===0&&width>5){
  for(const s of [w.lo+.5,w.hi-.5])for(const h of [13,10,8,6]){
   const d=Math.max(1.05,h/6),z=Math.min(w.z1-h-.3,Math.max(base+4.2,road+1.5));if(z<base+3.6)continue
   const [x,y]=at(s,d/2+.3),o={x,y,z,yaw,l:.3,h,d,two:true};if(![.5,1,1.6].every(q=>open(s,q,z))||!free(o))continue
   const score=seen(x,y,z+h*.6,-ny,nx,true,h*d);if(score>.25){found.tall.push({...o,score,zone:w.zone,w});break}
  }
  const lw=Math.min(width*.72,14),lh=lw/4,s=(w.lo+w.hi)/2,z=w.z1-lh-.35;if(lw>4.5&&z>base+4){const [x,y]=at(s,.24),o={x,y,z,yaw,l:lw,h:lh,d:.3};if([-.45,0,.45].every(f=>open(s+f*lw,1,z))&&free(o)){const score=seen(x,y,z+lh/2,nx,ny,false,lw*lh);if(score>.4)found.long.push({...o,score,zone:w.zone,w})}}
 }
 const bw=Math.min(width-1,15);if(bw>=7&&shops&&w.z1-base>7&&w.z1-base<48&&w.z1<road+42){
  const bh=bw/2,s=(w.lo+w.hi)/2,z=w.z1+2;let flat=true;for(let f=-.5;f<=.51;f+=.125)for(const q of [-.6,-1.2,-1.9])if(Math.abs(top(...at(s+f*bw,q))-w.z1)>.35)flat=false
  if(flat){const [x,y]=at(s,-1.1),o={x,y,z,yaw,l:bw,h:bh,d:.45};if(free(o)){const score=seen(x,y,z+bh/2,nx,ny,false,bw*bh);if(score>1)found.bill.push({...o,score,zone:w.zone,w,roof:w.z1})}}
 }
 if(w.ground===11&&w.z0<base+1.5&&near(...at((w.lo+w.hi)/2,0))[0]<110){const lw=Math.min(width*.6,7.5),lh=lw/4,s=(w.lo+w.hi)/2,z=base+storey*.86+.25,[x,y]=at(s,.2),o={x,y,z,yaw,l:lw,h:lh,d:.22};if([-.45,0,.45].every(f=>open(s+f*lw,1,z))&&z+lh<w.z1-.1&&free(o))found.street.push({...o,zone:w.zone,w})}
}
// ---- selection: best first, with room between, and never the same shop twice in view ----------------
function take(list,{gap,limit,tiles,same,big,alone=0}){
 let n=0;for(const o of list.sort((a,b)=>(b.score??0)-(a.score??0))){
  if(n>=limit)break;if(signs.some(s=>s.kind===o.type&&Math.hypot(s.x-o.x,s.y-o.y)<gap)||signs.some(s=>overlap({...o,l:o.l+.6,d:o.d+.6},s))||alone&&signs.some(s=>s.big&&Math.hypot(s.x-o.x,s.y-o.y)<alone))continue
  const order=Array.from({length:tiles[1]-tiles[0]},(_,i)=>tiles[0]+i).map(t=>[t,Math.min(...signs.filter(s=>s.tile===t).map(s=>Math.hypot(s.x-o.x,s.y-o.y)),600)+(NEON.has(t)?110:0)+(Math.sin(t*12.9+o.x*.7+o.y)*43758.5%1)*50]).sort((a,b)=>b[1]-a[1]);const pick=order.find(([t])=>!signs.some(q=>q.tile===t&&Math.hypot(q.x-o.x,q.y-o.y)<same));if(!pick)continue
  signs.push({...o,tile:pick[0],big,group:tiles[0]});n++
 }
 return n
}
const spaced=(list,gap)=>{const out=[];for(const o of list.sort((a,b)=>b.score-a.score))if(!out.some(p=>Math.hypot(p.x-o.x,p.y-o.y)<gap))out.push(o);return out}
const count={bill:take(spaced(found.bill,62),{gap:0,limit:60,tiles:BILL,same:150,big:1}),tall:take(spaced(found.tall,11),{gap:0,limit:230,tiles:TALL,same:70,big:1}),long:take(spaced(found.long,26),{gap:0,limit:110,tiles:LONG,same:90,big:1}),street:take(found.street,{gap:0,limit:700,tiles:LONG,same:30,big:0})}
count.small=0;for(const b of blanks){ // the earlier blank boards keep their place and get a design
 const c=Math.cos(b.yaw),s=Math.sin(b.yaw),side=top(b.x-s*1.3,b.y+c*1.3)>top(b.x+s*1.3,b.y-c*1.3)?1:-1,nx=s*side,ny=-c*side,d=Math.min(1.5,b.h/6),o={x:b.x+nx*(d-.95)/2,y:b.y+ny*(d-.95)/2,z:b.z,yaw:yawOf(nx,ny),l:.24,h:Math.min(b.h,d*6.9),d}
 if(free(o)&&!signs.some(q=>overlap(o,q))){found.small??=[];const t=Array.from({length:16},(_,i)=>i).map(t=>[t,Math.min(...signs.filter(q=>q.tile===t).map(q=>Math.hypot(q.x-o.x,q.y-o.y)),1e4)+Math.abs(Math.sin(t*7.7+o.x)*50)]).sort((p,q)=>q[1]-p[1])[0][0];signs.push({...o,zone:b.zone,tile:t,big:0});count.small++}
}
// A wing or a neighbour may stand in front of a wall: those signs go.
const buried=s=>{const c=Math.cos(s.yaw),n=Math.sin(s.yaw),q=[];for(const u of [-.48,0,.48])for(const v of s.roof!==undefined?[-.4,.4]:[.1,.48])q.push(top(s.x+c*u*s.l+n*v*s.d,s.y+n*u*s.l-c*v*s.d));return s.roof!==undefined?q.some(z=>z>s.z+.2):s.l<=s.d&&q.filter(z=>z>s.z+.3).length>1}
for(let i=signs.length;i--;)if(buried(signs[i]))signs.splice(i,1)
const out=Object.fromEntries(Object.keys(manifest.zones).map(z=>[z,[]])),put=(o,tile,big)=>{const g=tile===METAL?[92,96,100]:GLOW[tile].map(v=>Math.round(Math.min(1,v)*255));out[o.zone].push({x:o.x,y:o.y,z:o.z,yaw:o.yaw,l:o.l,h:o.h,d:o.d,color:g,kind:tile,big,extra:o.extra})}
// How far the light may spread to the right, left, up and down before the wall ends (4 bits each, 0.22 m steps).
for(const s of signs){
 const c=Math.cos(s.yaw),n=Math.sin(s.yaw),flat=s.l>s.d,back=-s.d/2-(flat?.7:.95),wall=u=>top(s.x+c*u+n*back,s.y+n*u-c*back),e=flat?s.l/2:.1,run=k=>{let r=0;while(r<15&&wall(k*(e+(r+1)*.22))>s.z+s.h*.6)r++;return r}
 const up=Math.max(0,Math.min(15,Math.floor((wall(0)-s.z-s.h)/.22)));let right=run(1),left=run(-1)
 if(s.w){const w=s.w,o=-w.ny*s.x+w.nx*s.y,a=w.hi-o-e,b=o-w.lo-e,k=v=>Math.max(0,Math.min(15,Math.floor(v/.22)));right=Math.min(right,k(w.side>0?a:b));left=Math.min(left,k(w.side>0?b:a))}
 s.extra=right|left<<4|up<<8|15<<12
 s.room=0;while(s.room<40&&top(s.x+n*(s.room+1.5),s.y-c*(s.room+1.5))<s.z-1)s.room++
}

for(const s of signs){put(s,s.tile,s.big);if(s.roof===undefined)continue
 const c=Math.cos(s.yaw),n=Math.sin(s.yaw),m=Math.max(2,Math.round(s.l/3.4));for(let i=0;i<=m;i++){const u=(i/m-.5)*(s.l-.5);for(const [v,h] of [[-.34,s.h+1.9],[-1.15,s.h*.55+1.9]])put({zone:s.zone,x:s.x+c*u+n*v,y:s.y+n*u-c*v,z:s.roof,yaw:s.yaw,l:.13,h,d:.13},METAL,1)}
 for(const f of [.02,.5,.97])put({zone:s.zone,x:s.x+n*-.5,y:s.y-c*-.5,z:s.z+s.h*f,yaw:s.yaw,l:s.l,h:.12,d:.12},METAL,1)}
const save=(name,b,extra)=>{writeFileSync(join(dir,name),b);manifest.files[name]={bytes:b.length,sha256:createHash('sha256').update(b).digest('hex'),...extra}}
for(const z of Object.keys(out)){save('signs_'+z+'.bin',pack(out[z]),{boxes:out[z].length});save('kit_'+z+'.bin',pack(kits[z]),{boxes:kits[z].length})}
save('signs.webp',readFileSync(atlas));writeFileSync(join(dir,'manifest.json'),JSON.stringify(manifest,null,1))
console.log('walls',walls.size,'candidates',Object.fromEntries(Object.entries(found).map(([k,v])=>[k,v.length])),'placed',count,'of blanks',blanks.length,'boxes',Object.fromEntries(Object.entries(out).map(([k,v])=>[k,v.length])))
// Best views for previews: course rows that see the most signs.
if(process.argv[4]){const v=eyes.map((e,i)=>({row:i*6,s:signs.filter(s=>s.big).reduce((t,s)=>{const dx=s.x-e.x,dy=s.y-e.y,r=Math.hypot(dx,dy);return r<14||r>110||(dx*e.c+dy*e.s)/r<.82||s.z+s.h/2<e.z-.1*r?t:t+s.h*Math.max(s.l,s.d)/r},0)}));v.sort((a,b)=>b.s-a.s);const l=[];for(const o of v)if(!l.some(p=>Math.abs(p.row-o.row)<160))l.push(o);console.log('views',l.slice(0,10).map(o=>o.row+':'+o.s.toFixed(1)).join(' '));writeFileSync(process.argv[4],JSON.stringify(signs.map(({w,...s})=>s)))}
// Final audit: nothing inside another building, a deck, a fixture or another sign.
{const bad={building:0,deck:0,fixture:0,sign:0};signs.forEach((s,i)=>{if(buried(s))bad.building++;if(decks.hits(s))bad.deck++;if(bin(s).some(k=>bins.get(k)?.some(b=>overlap(s,b))))bad.fixture++;if(signs.some((t,j)=>j>i&&Math.abs(t.x-s.x)<20&&Math.abs(t.y-s.y)<20&&overlap(s,t)))bad.sign++});console.log('audit',signs.length,bad)}
