// Streets, water, planting and street furniture of one zone, from streets.mjs output.
// The control map stores distances instead of colours, so kerbs stay sharp at any range:
//   R signed distance to carriageway, G to footway, B to greenery (6 m each way), A lamp light.
import sharp from 'sharp'
import {K} from './city.mjs'
const INF=1e20,RANGE=6
export const TREE={round:0,tall:1,shrub:2}
const random=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
function edt(g,w,h){
 const n=Math.max(w,h),f=new Float64Array(n),v=new Int32Array(n),z=new Float64Array(n+1)
 const line=(o,s,m)=>{let k=0;v[0]=0;z[0]=-INF;z[1]=INF;for(let q=0;q<m;q++)f[q]=g[o+q*s]
  for(let q=1,t;q<m;q++){do{const r=v[k];t=(f[q]-f[r]+q*q-r*r)/(q-r)/2}while(t<=z[k]&&--k>-1);k++;v[k]=q;z[k]=t;z[k+1]=INF}
  for(let q=0,j=0;q<m;q++){while(z[j+1]<q)j++;const r=v[j];g[o+q*s]=f[r]+(q-r)*(q-r)}}
 for(let x=0;x<w;x++)line(x,w,h);for(let y=0;y<h;y++)line(y*w,1,w);return g
}
/** Signed distance in pixels from an 8 bit coverage mask, positive inside. */
function signed(a,w,h){
 const o=new Float32Array(w*h),i=new Float32Array(w*h)
 for(let k=0;k<a.length;k++){const c=a[k]/255;if(c>=1){o[k]=0;i[k]=1e10}else if(c<=0){o[k]=1e10;i[k]=0}else{o[k]=Math.max(0,.5-c)**2;i[k]=Math.max(0,c-.5)**2}}
 edt(o,w,h);edt(i,w,h);for(let k=0;k<o.length;k++)o[k]=Math.sqrt(i[k])-Math.sqrt(o[k]);return o
}
function weld(P,I){// shared vertices with smooth normals; edges sharper than 40 degrees stay sharp
 const at=new Map(),ix=new Uint32Array(I.length),pos=[]
 for(let i=0;i<I.length;i++){const o=I[i]*3,k=Math.round(P[o]*50)+','+Math.round(P[o+1]*50)+','+Math.round(P[o+2]*50);let j=at.get(k);if(j===undefined){j=pos.length/3;at.set(k,j);pos.push(P[o],P[o+1],P[o+2])}ix[i]=j}
 const T=[],face=[],of=Array.from({length:pos.length/3},()=>[])
 for(let i=0;i<ix.length;i+=3){const [a,b,c]=[ix[i],ix[i+1],ix[i+2]];if(a===b||b===c||a===c)continue
  const e=[0,1,2].map(k=>pos[b*3+k]-pos[a*3+k]),f=[0,1,2].map(k=>pos[c*3+k]-pos[a*3+k]);let n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];const l=Math.hypot(...n);if(l<1e-7)continue
  const flip=n[1]<0;if(flip)n=n.map(v=>-v);const t=T.length;T.push(flip?[a,c,b]:[a,b,c]);face.push([...n,l]);for(const v of [a,b,c])of[v].push(t)}
 const seen=new Map(),op=[],on=[],oi=[]
 T.forEach((t,i)=>{const [x,y,z,l]=face[i];for(const v of t){let n=[0,0,0];for(const j of of[v]){const q=face[j];if((q[0]*x+q[1]*y+q[2]*z)>.766*q[3]*l)for(let k=0;k<3;k++)n[k]+=q[k]}const m=Math.hypot(...n);n=n.map(c=>c/m);const k=v+'|'+n.map(c=>Math.round(c*60)).join();let j=seen.get(k);if(j===undefined){j=op.length/3;seen.set(k,j);op.push(pos[v*3],pos[v*3+1],pos[v*3+2]);on.push(...n)}oi.push(j)}})
 return {pos:op,nor:on,ix:oi,tri:T,pts:pos}
}
/** Everything the ground of a zone needs. near(x,y): distance to the course. */
export async function ground({id,box,dem,buildings,streets,near,decks,rail,tower,plan}){
 const [x0,y0,x1,y1]=box,S=id==='city'?4096:2048,k=S/(x1-x0),l=S/(y1-y0),px=((x1-x0)/S+(y1-y0)/S)/2,N=S*S,r=random(id==='city'?77:+id)
 const land=weld(dem.P,dem.I),z=new Float32Array(N).fill(NaN),built=new Uint8Array(N)
 const raster=(tri,put)=>{for(const [a,b,c] of tri){const q=[a,b,c].map(p=>[(p[0]-x0)*k-.5,(y1-p[1])*l-.5,p[2]]),[A,B,C]=q,D=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);if(Math.abs(D)<1e-9)continue
  for(let y=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1])));y<=Math.min(S-1,Math.max(A[1],B[1],C[1]));y++)for(let x=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0])));x<=Math.min(S-1,Math.max(A[0],B[0],C[0]));x++){const s=((x-A[0])*(C[1]-A[1])-(y-A[1])*(C[0]-A[0]))/D,t=((B[0]-A[0])*(y-A[1])-(B[1]-A[1])*(x-A[0]))/D;if(s>=-1e-5&&t>=-1e-5&&s+t<=1.00001)put(y*S+x,A[2]+s*(B[2]-A[2])+t*(C[2]-A[2]))}}}
 const corner=v=>[land.pts[v*3],-land.pts[v*3+2],land.pts[v*3+1]]
 raster(land.tri.map(t=>t.map(corner)),(i,h)=>{z[i]=h})
 {const {P,I}=buildings,t=[];for(let i=0;i<I.length;i+=3)t.push([0,1,2].map(q=>{const o=I[i+q]*3;return [P[o],-P[o+2],P[o+1]]}));raster(t,i=>{built[i]=255})}
 const cell=(x,y)=>{const p=Math.floor((x-x0)*k),q=Math.floor((y1-y)*l);return p<0||q<0||p>=S||q>=S?-1:q*S+p}
 const height=(x,y)=>{const i=cell(x,y);if(i<0)return NaN;if(!isNaN(z[i]))return z[i];for(const d of [1,2,3])for(const j of [i-d,i+d,i-d*S,i+d*S])if(!isNaN(z[j]))return z[j];return NaN}
 // Elevated carriageways are bridges elsewhere in the model, not ground.
 const inside=p=>p.some(q=>q[0]>x0-20&&q[0]<x1+20&&q[1]>y0-20&&q[1]<y1+20),level=new Uint8Array(await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}"/><g fill="#fff" stroke="#fff" stroke-width="1.5">${[0,1,2].flatMap(i=>plan[i]).map(p=>`<path d="${p.map(q=>'M'+q.map(v=>((v[0]-x0)*k).toFixed(1)+' '+((y1-v[1])*l).toFixed(1)).join('L')+'Z').join('')}"/>`).join('')}</g></svg>`),{unlimited:true}).greyscale().raw().toBuffer())
 // The accepted plan holds only what is at ground level.
 const lifted=p=>{let n=0,on=0,X=0,Y=0;for(const q of p){X+=q[0]/p.length;Y+=q[1]/p.length}for(const q of p)for(const t of [.25,.6,.95]){const i=cell(X+(q[0]-X)*t,Y+(q[1]-Y)*t);if(i<0)continue;n++;if(level[i]>127)on++}return n>0&&on/n<.5}
 const set={road:[],walk:[],island:[]};let skipped=0
 for(const t of streets)for(const a of t.areas)for(const p of a.p){if(!inside(p[0]))continue;const kind=a.fn===2000?'walk':a.fn===3000?'island':[1000,1020,9020].includes(a.fn)?'road':null;if(!kind)continue;if(lifted(p[0])){skipped++;continue}set[kind].push({p,fn:a.fn})}
 const path=p=>`<path d="${p.map(q=>'M'+q.map(v=>((v[0]-x0)*k).toFixed(1)+' '+((y1-v[1])*l).toFixed(1)).join('L')+'Z').join('')}"/>`
 // A hair of stroke closes the slits between neighbouring triangles.
 const mask=async(list,cut=[])=>{const s=`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}"/><g fill="#fff" stroke="#fff" stroke-width=".3" fill-rule="evenodd">${list.map(o=>path(o.p)).join('')}</g><g fill="#000" fill-rule="evenodd">${cut.map(o=>path(o.p)).join('')}</g></svg>`;return new Uint8Array(await sharp(Buffer.from(s),{unlimited:true}).greyscale().raw().toBuffer())}
 const [roadM,walkM]=await Promise.all([mask(set.road,[...set.walk,...set.island]),mask(set.walk)]),walk=signed(walkM,S,S),islandM=signed(await mask(set.island),S,S)
 // Close the wedges the survey leaves between approach and junction polygons.
 const gap=5.6/px;{const a=signed(roadM,S,S),wide=new Uint8Array(N);for(let i=0;i<N;i++)wide[i]=a[i]>-gap?255:0;const b=signed(wide,S,S);for(let i=0;i<N;i++)if(b[i]>gap+.6&&walk[i]<-.5&&islandM[i]<-.5&&!built[i])roadM[i]=255}
 const road=signed(roadM,S,S)
 const busy=new Uint8Array(N);for(let i=0;i<N;i++)busy[i]=built[i]||roadM[i]>127||walkM[i]>127||isNaN(z[i])?0:255
 const open=signed(busy,S,S),core=new Uint8Array(N);for(let i=0;i<N;i++)core[i]=open[i]*px>6.5?255:0
 {const w=k;for(let q=0;q<S;q++)for(let p=0;p<S;p++){const i=q*S+p;if(!core[i])continue;const x=x0+(p+.5)/w,y=y1-(q+.5)/l
  if(Math.hypot(x-tower[0],y-tower[1])<64)core[i]=0;for(let j=1;j<rail.length;j++){const [a,b]=[rail[j-1],rail[j]],d=[b[0]-a[0],b[1]-a[1]],t=Math.max(0,Math.min(1,((x-a[0])*d[0]+(y-a[1])*d[1])/(d[0]**2+d[1]**2)));if(Math.hypot(x-a[0]-t*d[0],y-a[1]-t*d[1])<27){core[i]=0;break}}}}
 {// Tiny openings between buildings are yards, not lawns.
  const seen=new Uint8Array(N),st=[];for(let i=0;i<N;i++){if(!core[i]||seen[i])continue;const c=[];st.push(i);seen[i]=1;while(st.length){const j=st.pop();c.push(j);for(const m of [j-1,j+1,j-S,j+S])if(m>=0&&m<N&&core[m]&&!seen[m]){seen[m]=1;st.push(m)}}if(c.length*px*px<420)for(const j of c)core[j]=0}}
 const grown=signed(core,S,S),green=new Float32Array(N);for(let i=0;i<N;i++)green[i]=Math.min(grown[i]*px+5,open[i]*px-.6)
 // Islands wider than a kerb are planted too.
 for(let i=0;i<N;i++)if(islandM[i]*px>.35)green[i]=Math.max(green[i],islandM[i]*px-.5)
 const R=i=>road[i]*px,G=i=>walk[i]*px,boxes=[],trees=[],lamps=[],paint=[],stats={kerbs:0,crossings:0,signals:0,lamps:0,trees:0,parkTrees:0,poles:0,rails:0,vending:0,lifted:skipped,water:0}
 const free=b=>!decks.hits(b),box3=(x,y,h,yaw,l,H,d,color,kind=0,big=0)=>{const b={x,y,z:h,yaw,l,h:H,d,color,kind,big};if(free(b)){boxes.push(b);return true}return false}
 const tree=(x,y,h,s,kind,color)=>{const b={x,y,z:h,yaw:r()*6.28,l:s*.75,h:s,d:s*.75,color,kind,big:kind===TREE.shrub?0:1};if(!free(b))return false;trees.push(b);return true}
 const leaf=()=>{const v=r();return v<.72?[74+r()*20,90+r()*20,56+r()*12]:v<.9?[92+r()*16,100+r()*14,62]:[58,74+r()*12,54]},spot=(x,y)=>{const i=cell(x,y);return i<0?null:i}
 // Paint lies on the terrain: cut to short pieces, every corner takes the ground height.
 const strip=(x,y,yaw,l,w)=>{const c=Math.cos(yaw),s=Math.sin(yaw),n=Math.max(1,Math.ceil(l/3));for(let i=0;i<n;i++){const q=[[i,-.5],[i+1,-.5],[i+1,.5],[i,.5]].map(([a,b])=>{const u=(a/n-.5)*l,v=b*w,X=x+u*c-v*s,Y=y+u*s+v*c;return [X,Y,height(X,Y)]});if(q.some(p=>isNaN(p[2])))continue;paint.push(q)}}
 // Zebra crossings sit where a surveyed carriageway polygon meets a junction polygon.
 const zebra=[],junction=await mask(set.road.filter(o=>o.fn===1020)),J=(x,y)=>{const i=spot(x,y);return i!==null&&junction[i]>127&&roadM[i]>127}
 for(const {p,fn} of set.road){if(fn!==1000)continue;const q=p[0];for(let i=0;i<q.length;i++){
  // Merge collinear pieces of the shared edge.
  let a=q[i],b=q[(i+1)%q.length],W=Math.hypot(b[0]-a[0],b[1]-a[1]);if(W<2.8)continue
  let ux=(b[0]-a[0])/W,uy=(b[1]-a[1])/W;const X0=(a[0]+b[0])/2,Y0=(a[1]+b[1])/2,o=[1,-1].find(o=>J(X0-uy*1.3*o,Y0+ux*1.3*o)&&!J(X0+uy*1.6*o,Y0-ux*1.6*o)&&R(spot(X0+uy*1.6*o,Y0-ux*1.6*o)??0)>0);if(!o)continue
  // Into the approach; widen to the kerbs on both sides.
  const nx=uy*o,ny=-ux*o,at=(t,v)=>[X0+nx*t+ux*v,Y0+ny*t+uy*v],reach=d=>{let v=0;while(v<18){const i=spot(...at(2.6,d*(v+.4)));if(i===null||R(i)<=.05)break;v+=.4}return v},A=reach(-1),B=reach(1);W=A+B;if(W<4.4||W>32)continue
  const [X,Y]=at(2.6,(B-A)/2),side=[-A-1,B+1].filter(v=>{const i=spot(...at(2.6,v));return i!==null&&(G(i)>.1||islandM[i]*px>.1)}).length;if(side<2||zebra.some(z=>Math.hypot(z[0]-X,z[1]-Y)<Math.max(8,(W+z[3])*.35)))continue
  const yaw=Math.atan2(ny,nx),to=(t,v)=>[X+nx*(t-2.6)+ux*v,Y+ny*(t-2.6)+uy*v];zebra.push([X,Y,yaw,W]);for(let v=-W/2+.45;v<W/2-.3;v+=.9){const f=to(2.6,v+.22);strip(f[0],f[1],yaw,3.2,.45)}
  {const f=to(5.6,o*W*.25);strip(f[0],f[1],yaw+Math.PI/2,W*.46,.4)}stats.crossings++
   if(W>5.5&&near(X,Y)<330)for(const d of [-1,1]){const [a,b]=to(2.6-1.9*d,d*(W/2+.7)),h=height(a,b);if(isNaN(h))continue
    const g=[96,100,102];if(!box3(a,b,h,yaw,.16,5.6,.16,g,K.metal,1))continue;const [e,j]=to(2.6-1.9*d,d*(W/2-1));box3((a+e)/2,(b+j)/2,h+5.4,yaw+Math.PI/2,1.75,.09,.09,g,K.metal);box3(e,j,h+5.12,yaw+Math.PI/2,1.15,.38,.22,[60,64,66],K.signal,1);stats.signals++}
 }}
 for(const {p,fn} of set.road){
  if(fn!==1000)continue;const q=p[0];let a=0;for(let i=0;i<q.length;i++){const b=q[(i+1)%q.length];a+=q[i][0]*b[1]-b[0]*q[i][1]}a=Math.abs(a/2);if(a<60)continue
  // Direction of the longest edges.
  const bin=new Map();for(let i=0;i<q.length;i++){const b=q[(i+1)%q.length],L=Math.hypot(b[0]-q[i][0],b[1]-q[i][1]);let t=Math.atan2(b[1]-q[i][1],b[0]-q[i][0]);t=((t%Math.PI)+Math.PI)%Math.PI;const m=Math.round(t*30)%94;const o=bin.get(m)??[0,0];o[0]+=L;o[1]+=L*t;bin.set(m,o)}
  const best=[...bin.values()].sort((m,n)=>n[0]-m[0])[0],yaw=best[1]/best[0],c=Math.cos(yaw),s=Math.sin(yaw);let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(const e of q){const u=e[0]*c+e[1]*s,v=-e[0]*s+e[1]*c;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}
  const L=u1-u0,W=v1-v0,to=(u,v)=>[u*c-v*s,u*s+v*c];if(L<9||W<4.6||W>34||a/(L*W)<.62)continue
  const m0=zebra.some(o=>Math.hypot(o[0]-to(u0+2.6,(v0+v1)/2)[0],o[1]-to(u0+2.6,(v0+v1)/2)[1])<W/2+4),m1=zebra.some(o=>Math.hypot(o[0]-to(u1-2.6,(v0+v1)/2)[0],o[1]-to(u1-2.6,(v0+v1)/2)[1])<W/2+4),from=u0+(m0?7:1.5),till=u1-(m1?7:1.5)
  if(W>5.4){const lanes=Math.max(2,Math.round(W/3.3)),dash=(v,on,gap,w)=>{for(let u=from;u+on<till;u+=on+gap){const f=to(u+on/2,v),i=spot(...f);if(i!==null&&R(i)>.25)strip(f[0],f[1],yaw,on,w)}}
   for(let i=1;i<lanes;i++){const v=v0+W*i/lanes;if(i===lanes>>1)dash(v,W>9?6:4,W>9?0:4,.16);else dash(v,5,5,.14)}for(const v of [v0+.45,v1-.45])dash(v,6,0,.13)}
 }
 // Kerbs follow the surveyed footway outline wherever it touches a carriageway.
 const edges=[];for(const [kind,list] of [['walk',set.walk],['island',set.island]])for(const {p} of list)for(const q of p)for(let i=0;i<q.length;i++){
  const a=q[i],b=q[(i+1)%q.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.4)continue;const ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L,X=(a[0]+b[0])/2,Y=(a[1]+b[1])/2,d=near(X,Y);if(d>340)continue
  const side=[1,-1].find(o=>{const j=spot(X-uy*.75*o,Y+ux*.75*o),m=spot(X+uy*.75*o,Y-ux*.75*o);return j!==null&&m!==null&&R(j)>.2&&R(m)<-.2});if(!side)continue
  const nx=-uy*side,ny=ux*side;if(kind==='walk')edges.push({a,ux,uy,nx,ny,L,d})
  for(let s=0,n=Math.ceil(L/6);s<n;s++){const t=(s+.5)*L/n,x=a[0]+ux*t,y=a[1]+uy*t,h0=height(a[0]+ux*s*L/n,a[1]+uy*s*L/n),h1=height(a[0]+ux*(s+1)*L/n,a[1]+uy*(s+1)*L/n);if(isNaN(h0+h1)||zebra.some(o=>Math.hypot(o[0]-x,o[1]-y)<o[3]/2+2.2&&Math.abs((x-o[0])*Math.cos(o[2])+(y-o[1])*Math.sin(o[2]))<2.2))continue
   if(box3(x-nx*.08,y-ny*.08,Math.min(h0,h1)-.1,Math.atan2(uy,ux),L/n,.24+Math.abs(h0-h1),.18,[172,170,164],K.paint))stats.kerbs++}
 }
 // Furniture walks along each footway edge at a steady pitch.
 const planted=new Map(),clear=(x,y,d)=>{const X=Math.floor(x/8),Y=Math.floor(y/8);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const p of planted.get((X+i)+','+(Y+j))??[])if(Math.hypot(p[0]-x,p[1]-y)<d)return false;return true},mark=(x,y)=>{const q=Math.floor(x/8)+','+Math.floor(y/8);(planted.get(q)??planted.set(q,[]).get(q)).push([x,y])}
 const lampAt=(x,y,nx,ny,h,high)=>{const yaw=Math.atan2(ny,nx),H=high?9:5.2,g=high?[118,124,126]:[70,76,78];if(!box3(x,y,h,yaw,.15,H,.15,g,K.metal,1))return false;box3(x+nx*(high?1:.35),y+ny*(high?1:.35),h+H-.06,yaw,high?2.1:.8,.08,.08,g,K.metal);const e=high?1.9:.6;box3(x+nx*e,y+ny*e,h+H-.14,yaw,.75,.12,.3,high?[255,226,178]:[255,238,212],K.lamp,1);lamps.push([x+nx*e,y+ny*e,high?15:9,high?1:.75]);stats.lamps++;return true}
 for(const e of edges){
  const wide=(()=>{for(let w=1;w<13;w++){const i=spot(e.a[0]+e.ux*e.L/2+e.nx*w,e.a[1]+e.uy*e.L/2+e.ny*w);if(i===null||R(i)<=0)return w}return 13})(),avenue=wide>8
  for(let t=1.5;t<e.L-1;t+=2){const x=e.a[0]+e.ux*t,y=e.a[1]+e.uy*t,wx=x-e.nx*.85,wy=y-e.ny*.85,i=spot(wx,wy);if(i===null||zebra.some(o=>Math.hypot(o[0]-x,o[1]-y)<o[3]/2+4))continue;const h=height(wx,wy);if(isNaN(h)||G(i)<.25)continue
   const j=spot(x-e.nx*1.9,y-e.ny*1.9),deep=j!==null&&G(j)>.3
   if(clear(wx,wy,avenue?7.6:9.5)){const n=Math.floor((wx*e.ux+wy*e.uy)/8);mark(wx,wy)
    if(n%4===0)lampAt(wx,wy,e.nx,e.ny,h,avenue)
    else if(deep&&wide>4&&r()<.86){if(tree(wx,wy,h,avenue?7+r()*3:5+r()*2,avenue&&n%3?TREE.tall:TREE.round,leaf())){stats.trees++;box3(wx,wy,h-.1,Math.atan2(e.uy,e.ux),1.5,.13,1,[70,62,50],K.paint)}}}
   else if(avenue&&e.d<230&&Math.floor((x*e.ux+y*e.uy)/24)%3&&t+2<e.L){const yaw=Math.atan2(e.uy,e.ux),c=[222,222,216],X=x-e.nx*.3+e.ux,Y=y-e.ny*.3+e.uy;for(const q of [.42,.76])box3(X,Y,h+q,yaw,2,.05,.05,c,K.metal);box3(x-e.nx*.3,y-e.ny*.3,h,yaw,.07,.82,.07,c,K.metal);stats.rails++}
   if(deep&&e.d<200&&r()<.012){// vending machines stand against the building line
    let q=1.5;for(;q<7;q+=.4){const m=spot(x-e.nx*q,y-e.ny*q);if(m===null||built[m]||G(m)<.1)break}const vx=x-e.nx*(q-.75),vy=y-e.ny*(q-.75),vh=height(vx,vy);if(q>2.4&&!isNaN(vh)&&!built[spot(vx,vy)??0]){const c=[[198,52,46],[230,230,226],[42,92,160]][r()*3|0];for(let m=0,n=1+(r()*3|0);m<n;m++)box3(vx+e.ux*m*1.05,vy+e.uy*m*1.05,vh,Math.atan2(e.ny,e.nx),.75,1.85,1,c,K.vending);stats.vending++}}
  }
 }
 // Narrow streets without a footway: concrete poles, wires, a lamp on every pole.
 for(const {p,fn} of set.road){if(fn===1020)continue;const q=p[0];for(let i=0;i<q.length;i++){
  const a=q[i],b=q[(i+1)%q.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<16)continue;const ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L,X=(a[0]+b[0])/2,Y=(a[1]+b[1])/2;if(near(X,Y)>250||Math.floor(Math.atan2(uy,ux)*2)%2)continue
  const side=[1,-1].find(o=>{const m=spot(X-uy*.9*o,Y+ux*.9*o),n=spot(X+uy*.9*o,Y-ux*.9*o);return m!==null&&n!==null&&R(m)>.3&&R(n)<-.3&&G(n)<-.5});if(!side)continue
  const nx=-uy*side,ny=ux*side,yaw=Math.atan2(uy,ux),n=Math.max(1,Math.round(L/27));let last=null
  for(let s=0;s<=n;s++){const t=1+(L-2)*s/n,x=a[0]+ux*t+nx*.35,y=a[1]+uy*t+ny*.35,h=height(x,y),c=spot(x,y);if(isNaN(h)||c===null||built[c]||!clear(x,y,9)){last=null;continue}mark(x,y)
   if(!box3(x,y,h,yaw,.3,9.6,.3,[150,146,138],K.paint,1)){last=null;continue}stats.poles++;box3(x,y,h+8.9,yaw+Math.PI/2,1.5,.1,.1,[120,120,118],K.metal);if(r()<.35)box3(x+nx*.35,y+ny*.35,h+6.9,yaw,.6,.95,.55,[164,166,164],K.metal)
   box3(x+nx*.55,y+ny*.55,h+5.1,yaw+Math.PI/2,.8,.1,.18,[255,240,216],K.lamp);lamps.push([x+nx*.8,y+ny*.8,8,.6])
   if(last&&Math.abs(last[2]-h)<.5)for(const [o,H] of [[-.65,9.02],[.65,9.02],[0,7.6]])box3((x+last[0])/2+nx*o,(y+last[1])/2+ny*o,Math.max(h,last[2])+H,Math.atan2(y-last[1],x-last[0]),Math.hypot(x-last[0],y-last[1]),.035,.035,[34,34,36],K.paint);last=[x,y,h]}
 }}
 // Parks and temple grounds: jittered grid inside the greenery.
 for(let y=y0+4;y<y1;y+=7)for(let x=x0+4;x<x1;x+=7){const X=x+(r()-.5)*5,Y=y+(r()-.5)*5,i=spot(X,Y);if(i===null||green[i]<1.6)continue;const d=near(X,Y);if(d>420)continue;const patch=Math.sin(X*.031)+Math.cos(Y*.027)+Math.sin((X+Y)*.017);if(r()>(patch>-.4?.78:.22))continue;const h=height(X,Y),big=green[i]>3.2;if(isNaN(h))continue;if(tree(X,Y,h,big?7+r()*6.5:3+r()*3,r()<.25?TREE.tall:TREE.round,leaf()))stats.parkTrees++;if(d<200&&r()<.5)tree(X+2.4,Y+1.7,h-.05,1+r()*.7,TREE.shrub,leaf())}
 for(const t of streets)for(const o of t.trees){if(!inside([[o.x,o.y]])||near(o.x,o.y)>900||o.cover)continue;const h=height(o.fx,o.fy);if(!isNaN(h)&&tree(o.fx,o.fy,h,Math.max(3,o.h),TREE.tall,leaf()))stats.surveyed=(stats.surveyed||0)+1}
 // Lamp light, splatted once here and read by the ground shader at night.
 const light=new Float32Array(N);for(const [x,y,rad,p] of lamps){const a=(x-x0)*k,b=(y1-y)*l,q=rad*k;for(let v=Math.max(0,Math.floor(b-q));v<Math.min(S,b+q);v++)for(let u=Math.max(0,Math.floor(a-q));u<Math.min(S,a+q);u++){const d=Math.hypot(u-a,v-b)/q;if(d<1)light[v*S+u]+=p*(1-d*d)**2}}
 const data=Buffer.alloc(N*4),code=d=>Math.round(Math.max(0,Math.min(1,.5+d/(2*RANGE)))*255);for(let i=0;i<N;i++){data[i*4]=code(R(i));data[i*4+1]=code(G(i));data[i*4+2]=code(green[i]);data[i*4+3]=255-Math.round(Math.min(1,light[i])*42)*5}
 const image=await sharp(data,{raw:{width:S,height:S,channels:4}}).webp({lossless:true,effort:4}).toBuffer()
 // Water fills what the terrain model leaves out: river, moats, ponds, the bay.
 const M=4,w=S/M,wet=new Uint8Array(w*w);for(let q=0;q<w;q++)for(let p=0;p<w;p++){let n=0;for(let a=0;a<M;a++)for(let b=0;b<M;b++)if(isNaN(z[(q*M+a)*S+p*M+b]))n++;wet[q*w+p]=n>M?1:0}
 const label=new Int32Array(w*w).fill(-1),pools=[];for(let i=0;i<w*w;i++){if(!wet[i]||label[i]>=0)continue;const st=[i],cells=[],rim=[];label[i]=pools.length;while(st.length){const c=st.pop(),x=c%w,y=c/w|0;cells.push(c);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+a,Y=y+b;if(X<0||Y<0||X>=w||Y>=w)continue;const j=Y*w+X;if(wet[j]){if(label[j]<0){label[j]=pools.length;st.push(j)}}else{const h=z[(Y*M+2)*S+X*M+2];if(!isNaN(h))rim.push(h)}}}
  rim.sort((a,b)=>a-b);const low=rim.length?rim[Math.floor(rim.length*.12)]:2,tidal=cells.length*(M*px)**2>9000;pools.push({cells,level:tidal?Math.min(.35,low-1):low-.7,size:cells.length})}
 const water=[],C=M*px;for(const [n,o] of pools.entries()){if(o.size<4)continue;const rows=new Map();for(const c of o.cells){const y=c/w|0;(rows.get(y)??rows.set(y,[]).get(y)).push(c%w)}
  for(const [y,xs] of rows){xs.sort((a,b)=>a-b);let s=xs[0],e=s;const out=()=>{const X0=x0+(s-1.5)*M/k,X1=x0+(e+2.5)*M/k,Y1=y1-(y-.02)*M/l,Y0=y1-(y+1.02)*M/l;water.push([[X0,Y0,o.level],[X1,Y0,o.level],[X1,Y1,o.level],[X0,Y1,o.level]])};for(const x of xs.slice(1)){if(x>e+1){out();s=x}e=x}out()}}
 stats.water=Math.round(pools.reduce((s,o)=>s+o.size,0)*C*C)
 // Embankments close the gap from the terrain edge down to the water.
 const used=new Map(),E=land.pts.length/3;for(const t of land.tri)for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3],q=Math.min(a,b)*E+Math.max(a,b);used.set(q,used.has(q)?null:[a,b])}
 const bank=[];for(const v of used.values()){if(!v)continue;const [a,b]=v.map(corner);let best=null;for(const o of [2.5,-2.5]){const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,X=(a[0]+b[0])/2+(b[1]-a[1])/L*o,Y=(a[1]+b[1])/2-(b[0]-a[0])/L*o,p=Math.floor((X-x0)*k/M),q=Math.floor((y1-Y)*l/M);if(p<0||q<0||p>=w||q>=w)continue;const n=label[q*w+p];if(n>=0&&pools[n].size>=4)best=pools[n].level}if(best===null)continue;bank.push([a,b,[b[0],b[1],best-.6],[a[0],a[1],best-.6]])}
 stats.trees+=0;return {land,image,paint,water,bank,boxes,trees,stats,uv:p=>[(p[0]-x0)/(x1-x0),(y1-p[1])/(y1-y0)]}
}
