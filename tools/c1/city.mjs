// Turns the accepted building meshes plus the PLATEAU survey into facade attributes and
// a list of boxes (parapets, plant, balconies ...). Building shapes are not altered.
import {matcher} from './match.mjs'
// Facade layers; the drawing for each is in src/c1/facade.js.
export const L={blind:0,punched:1,ribbon:2,curtain:3,balcony:4,corridor:5,house:6,commercial:7,hotel:8,institution:9,warehouse:10,shop:11,lobby:12,entry:13,flat:14,pitched:15}
export const K={paint:0,ac:1,metal:2,sign:3,rail:4,tank:5,lamp:6,signal:7,vending:8}
const HOME=[411,412,413,414,415],hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>15;h=Math.imul(h,2246822507);return (h^h>>>13)>>>0}
const random=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),pick=(r,a)=>a[Math.floor(r()*a.length)]
// Undo aerial haze: remove the blue cast, stretch contrast and saturation.
function clean([r,g,b],lift=1){r*=1.07;b*=.95;const l=(r+g+b)/3,k=clamp((l-38)*1.32*lift,34,226);return [r,g,b].map(v=>Math.round(clamp(k+(v-l)*1.75,18,238)))}
const TILE=[[150,104,74],[171,126,92],[126,86,66],[196,176,146],[214,204,186],[148,152,156],[112,122,134],[226,222,212]],PLAIN=[[206,202,192],[186,184,178],[220,216,206],[164,164,162],[198,186,166]]
const footing={[L.house]:L.entry,[L.balcony]:L.entry,[L.corridor]:L.entry,[L.blind]:L.blind,[L.warehouse]:L.warehouse,[L.institution]:L.lobby}
const BAY={[L.blind]:4.2,[L.punched]:2.7,[L.ribbon]:3.2,[L.curtain]:1.8,[L.balcony]:3.4,[L.corridor]:3,[L.house]:2.9,[L.commercial]:2.6,[L.hotel]:2.4,[L.institution]:3.6,[L.warehouse]:4}
/** Usage, storeys and measured colour decide the family of facade. */
export function design(b,height){
 const seed=hash(b.id),r=random(seed),u=b.use,home=HOME.includes(u)
 const typical=home?2.95:u===403?3.2:u===431||u===441?5:3.75,h=b.storeys?height/b.storeys:0
 const storeys=h>2.45&&h<6.6?b.storeys:Math.max(1,Math.round(height/typical)),storey=clamp(height/storeys,2.4,7)
 const glassy=b.mid&&b.mid[2]>b.mid[0]*1.16&&(b.mid[0]+b.mid[1]+b.mid[2])/3<112
 let main
 if(u===411||home&&storeys<3)main=L.house
 else if(home)main=L.balcony
 else if(u===403)main=L.hotel
 else if([421,422].includes(u))main=L.institution
 else if([431,441,452].includes(u))main=L.warehouse
 else if([402,404].includes(u))main=storeys>12?L.curtain:L.commercial
 else if(storeys<3&&height<9)main=L.house
 else main=storeys>18?(glassy||r()<.6?L.curtain:L.punched):glassy&&storeys>6?L.curtain:pick(r,[L.punched,L.punched,L.ribbon,L.ribbon,L.curtain])
 const shop=[402,404,413].includes(u)||[401,461].includes(u)&&storeys<11&&r()<.4
 const wall=b.wall?clean(b.wall):pick(r,main===L.balcony||main===L.house?TILE:PLAIN)
 return {seed,main,ground:shop?L.shop:footing[main]??L.lobby,storeys,storey,wall,roof:b.roof?clean(b.roof,.86):[138,137,132],home,shop}
}
// Half-metre height field of the finished roofs: which building, how high, how flat.
class Field{
 constructor(P,I,owner,step=.5){
  let x=1e9,y=1e9,X=-1e9,Y=-1e9;for(let i=0;i<P.length;i+=3){x=Math.min(x,P[i]);X=Math.max(X,P[i]);y=Math.min(y,-P[i+2]);Y=Math.max(Y,-P[i+2])}
  Object.assign(this,{x:x-2,y:y-2,step});this.w=Math.ceil((X-x+4)/step);this.h=Math.ceil((Y-y+4)/step);const n=this.w*this.h
  this.z=new Float32Array(n).fill(-1e9);this.id=new Int32Array(n).fill(-1);this.flat=new Uint8Array(n);this.used=new Uint8Array(n)
  for(let i=0;i<I.length;i+=3){
   const v=[0,1,2].map(k=>{const o=I[i+k]*3;return [(P[o]-this.x)/step-.5,(-P[o+2]-this.y)/step-.5,P[o+1]]}),[a,b,c]=v
   const d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(d)<1e-6)continue
   const flat=Math.max(a[2],b[2],c[2])-Math.min(a[2],b[2],c[2])<.12?1:0
   for(let q=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])));q<=Math.min(this.h-1,Math.max(a[1],b[1],c[1]));q++)for(let p=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])));p<=Math.min(this.w-1,Math.max(a[0],b[0],c[0]));p++){
    const s=((p-a[0])*(c[1]-a[1])-(q-a[1])*(c[0]-a[0]))/d,t=((b[0]-a[0])*(q-a[1])-(b[1]-a[1])*(p-a[0]))/d;if(s<-1e-6||t<-1e-6||s+t>1.000001)continue
    const z=a[2]+s*(b[2]-a[2])+t*(c[2]-a[2]),k=q*this.w+p;if(z>this.z[k]){this.z[k]=z;this.id[k]=owner[i/3];this.flat[k]=flat}
   }
  }
 }
 at(x,y){const p=Math.floor((x-this.x)/this.step),q=Math.floor((y-this.y)/this.step);return p<0||q<0||p>=this.w||q>=this.h?-1:q*this.w+p}
 top(x,y){const k=this.at(x,y);return k<0?-1e9:this.z[k]}
}
/** Decks, ramps and bridges on a one metre grid; added boxes keep out of them. */
export class Decks{
 constructor(){this.z=new Map()}
 set(x,y,z){const k=Math.floor(x)*65536+Math.floor(y),v=this.z.get(k);if(v)v.push(z);else this.z.set(k,[z])}
 mesh(P,I){for(let i=0;i<I.length;i+=3){
  const [a,b,c]=[0,1,2].map(k=>{const o=I[i+k]*3;return [P[o],-P[o+2],P[o+1]]}),d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(d)<1e-4)continue
  for(let y=Math.floor(Math.min(a[1],b[1],c[1]));y<=Math.max(a[1],b[1],c[1]);y++)for(let x=Math.floor(Math.min(a[0],b[0],c[0]));x<=Math.max(a[0],b[0],c[0]);x++){
   const s=((x+.5-a[0])*(c[1]-a[1])-(y+.5-a[1])*(c[0]-a[0]))/d,t=((b[0]-a[0])*(y+.5-a[1])-(b[1]-a[1])*(x+.5-a[0]))/d;if(s>-.2&&t>-.2&&s+t<1.2)this.set(x,y,a[2]+Math.max(0,Math.min(1,s))*(b[2]-a[2])+Math.max(0,Math.min(1,t))*(c[2]-a[2]))
  }}}
 road(rows,half){rows.forEach((r,i)=>{const n=rows[i+1]??rows[i-1],l=Math.hypot(n[0]-r[0],n[1]-r[1])||1,x=-(n[1]-r[1])/l,y=(n[0]-r[0])/l;for(let o=-half;o<=half;o+=.7)this.set(r[0]+x*o,r[1]+y*o,r[2])})}
 hits(b){const c=Math.cos(b.yaw),s=Math.sin(b.yaw),n=Math.ceil(b.l),m=Math.ceil(b.d)
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){const u=(i/n-.5)*b.l,v=(j/m-.5)*b.d,l=this.z.get(Math.floor(b.x+u*c-v*s)*65536+Math.floor(b.y+u*s+v*c));if(l?.some(z=>b.z+b.h>z-1&&b.z<z+6.5))return true}
  return false}
}
/** mesh: {P,I} in game axes. near(x,y) is the distance to the course. */
export function furnish({P,I},list,near,decks){
 const find=matcher(list),n=I.length/3,owner=new Int32Array(n),of=new Map()
 for(let i=0;i<n;i++){const t=[0,1,2].map(k=>{const o=I[i*3+k]*3;return [P[o],-P[o+2],P[o+1]]});owner[i]=find(t)[0];(of.get(owner[i])??of.set(owner[i],[]).get(owner[i])).push(t)}
 const field=new Field(P,I,owner),faces=[],boxes=[],stats={buildings:0,storeys:0,coloured:0,parapets:0,plant:0,balconies:0,signs:0,fins:0,clear:0,styles:{}}
 const box=(x,y,z,yaw,l,h,d,color,kind,big=0)=>{const b={x,y,z,yaw,l,h,d,color,kind,big};if(decks.hits(b))stats.clear++;else boxes.push(b)}
 for(const [bi,tris] of of){
  const b=list[bi];let X=0,Y=0,top=-1e9,low=1e9;for(const t of tris)for(const p of t){X+=p[0];Y+=p[1];top=Math.max(top,p[2]);low=Math.min(low,p[2])}
  X/=tris.length*3;Y/=tris.length*3;const base=Math.max(low,Math.min(b.ground,low+4)),distance=near(X,Y)
  // Roof levels, wall planes.
  const levels=new Map(),planes=new Map(),dirs=new Float64Array(90)
  const parts=tris.map(t=>{
   const [a,q,c]=t,e=q.map((v,k)=>v-a[k]),f=c.map((v,k)=>v-a[k]);let m=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];const l=Math.hypot(...m);if(l<1e-9)return null
   m=m.map(v=>v/l)
   if(Math.abs(m[2])>.67){if(Math.abs(m[2])>.985&&a[2]>base+2){const k=Math.round(a[2]*4);levels.set(k,(levels.get(k)||0)+l/2)}return {t,m,roof:true}}
   const g=Math.hypot(m[0],m[1]),ux=-m[1]/g,uy=m[0]/g;let deg=Math.atan2(uy,ux)*180/Math.PI;deg=((deg%90)+90)%90;dirs[Math.floor(deg)%90]+=l/2
   const key=[Math.round(m[0]*40),Math.round(m[1]*40),Math.round((m[0]*a[0]+m[1]*a[1])*8)].join()
   let w=planes.get(key);if(!w)planes.set(key,w={ux,uy,nx:m[0]/g,ny:m[1]/g,lo:1e9,hi:-1e9,z0:1e9,z1:-1e9,area:0,m});w.area+=l/2
   for(const p of t){const s=p[0]*w.ux+p[1]*w.uy;w.lo=Math.min(w.lo,s);w.hi=Math.max(w.hi,s);w.z0=Math.min(w.z0,p[2]);w.z1=Math.max(w.z1,p[2])}
   return {t,m,w}
  }).filter(Boolean)
  const main=[...levels].sort((p,q)=>q[1]-p[1])[0],roofZ=main?main[0]/4:top,D=design(b,Math.max(2.4,roofZ-base)),r=random(D.seed^0x51f15e)
  let best=0;for(let i=0;i<90;i++){const s=dirs[i]+dirs[(i+1)%90]+dirs[(i+89)%90];if(s>dirs[best]+dirs[(best+1)%90]+dirs[(best+89)%90])best=i}const yaw=(best+.5)*Math.PI/180
  stats.buildings++;if(b.storeys)stats.storeys++;if(b.wall)stats.coloured++
  // Which side is outside, and is there room in front of the wall?
  for(const w of planes.values()){
   w.width=w.hi-w.lo;w.d=w.nx*0;const s=(w.lo+w.hi)/2,d=w.m[0],c=(()=>{for(const p of parts)if(p.w===w)return p.t[0]})(),k=c[0]*w.nx+c[1]*w.ny
   w.at=(along,out)=>[w.ux*along+w.nx*(k+out*w.side),w.uy*along+w.ny*(k+out*w.side)];w.side=1
   let vote=0;for(const f of [.2,.5,.8])for(const [o,g] of [[.7,1],[-.7,-1]]){const [x,y]=w.at(w.lo+w.width*f,o);const j=field.at(x,y);if(j>=0&&field.id[j]===bi&&field.z[j]>=w.z1-.6)vote-=g}
   w.side=vote<0?-1:1
   const blocked=out=>[.15,.5,.85].filter(f=>{const [x,y]=w.at(w.lo+w.width*f,out);return field.top(x,y)>Math.min(w.z1,w.z0+(w.z1-w.z0)*.6)}).length
   w.tight=blocked(1.5)>1||blocked(.8)>1;w.floors=Math.max(0,Math.floor((w.z1-base)/D.storey+.12))
  }
  // Flats: balconies on the widest open side that faces most to the south, a corridor elsewhere.
  let front=null
  if(D.main===L.balcony){let score=0;for(const w of planes.values()){if(w.tight||w.width<4.5||w.area<25)continue;const s=w.area*(1.25-w.ny*w.side*.9);if(s>score){score=s;front=w}}}
  for(const w of planes.values()){
   let style=D.main
   if(w.width<1.15||w.z1-w.z0<1.6)style=L.blind
   else if(w.tight)style=L.blind
   else if(style===L.balcony&&w!==front&&!(w.nx*front?.nx+w.ny*front?.ny>.995&&w.width>3))style=L.corridor
   w.style=style;w.bays=Math.max(1,Math.round(w.width/BAY[style]));w.ground=w.tight?L.blind:style===L.blind?L.blind:D.ground
   stats.styles[style]=(stats.styles[style]||0)+Math.round(w.area)
  }
  const info=(layer,ground,floors)=>[layer|ground<<4,clamp(floors,0,254),D.seed&255,Math.round(yaw/(Math.PI/2)*255)]
  for(const p of parts){
   const w=p.w,roof=p.roof,pitched=Math.abs(p.m[2])<.985
   faces.push({cell:Math.floor(X/256)+'_'+Math.floor(Y/256),m:p.m,t:p.t,tint:roof?D.roof:D.wall,
    info:roof?info(pitched?L.pitched:L.flat,0,0).map((v,k)=>k===1?255:v):info(w.style,w.ground,w.floors),
    uv:p.t.map(q=>roof?[0,0]:[clamp((q[0]*w.ux+q[1]*w.uy-w.lo)/Math.max(w.width,.01)*w.bays/256,0,1),clamp((q[2]-base)/D.storey/128,0,1)])})
  }
  if(distance>460||!main&&!D.home)continue
  const areaOf=main?.[1]??0,dark=D.wall.map(v=>Math.round(v*.8)),tall=roofZ-base
  // Parapets follow every exposed roof edge.
  if(areaOf>28&&tall>5)for(const p of parts)if(p.w)for(let i=0;i<3;i++){
   const a=p.t[i],c=p.t[(i+1)%3],o=p.t[(i+2)%3],len=Math.hypot(c[0]-a[0],c[1]-a[1]);if(Math.abs(a[2]-c[2])>.03||len<.8||o[2]>a[2]-.3)continue
   const w=p.w,mx=(a[0]+c[0])/2,my=(a[1]+c[1])/2,ix=mx-w.nx*w.side*.6,iy=my-w.ny*w.side*.6,j=field.at(ix,iy)
   if(j<0||field.id[j]!==bi||!field.flat[j]||Math.abs(field.z[j]-a[2])>.15||field.top(mx+w.nx*w.side*.6,my+w.ny*w.side*.6)>a[2]-.8)continue
   const h=a[2]<roofZ-.3&&a[2]-base<4?.35:tall>28?1.15:tall>9?.75:.45
   box(mx-w.nx*w.side*.09,my-w.ny*w.side*.09,a[2]-.02,Math.atan2(w.uy,w.ux),len,h,.2,D.wall,K.paint,1);stats.parapets++
  }
  // Roof plant stays on free, level roof: every half metre below it is checked.
  const cs=Math.cos(yaw),sn=Math.sin(yaw),cells=[];if(main&&areaOf>32){
   const z=roofZ,R=Math.sqrt((Math.max(...tris.flat().map(p=>p[0]))-X)**2)+60
   let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(const p of parts)if(p.roof&&Math.abs(p.t[0][2]-z)<.2)for(const q of p.t){const u=q[0]*cs+q[1]*sn,v=-q[0]*sn+q[1]*cs;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}
   const free=(u,v,l,d,gap,mark)=>{const ks=[];for(let i=-l/2-gap;i<=l/2+gap+.01;i+=.45)for(let j=-d/2-gap;j<=d/2+gap+.01;j+=.45){const k=field.at((u+i)*cs-(v+j)*sn,(u+i)*sn+(v+j)*cs);if(k<0||field.id[k]!==bi||!field.flat[k]||Math.abs(field.z[k]-z)>.2||field.used[k])return false;ks.push(k)}if(mark)for(const k of ks)field.used[k]=1;return true}
   const put=(u,v,l,h,d,color,kind,big=0,up=0)=>box(u*cs-v*sn,u*sn+v*cs,z+up,yaw,l,h,d,color,kind,big)
   const seek=(l,d,gap,tries=26)=>{for(let i=0;i<tries;i++){const turn=r()<.5,a=turn?d:l,c=turn?l:d,u=u0+r()*(u1-u0),v=v0+r()*(v1-v0);if(free(u,v,a,c,gap,true))return [u,v,a,c]}return null}
   const above=parts.some(p=>p.roof&&p.t[0][2]>z+1.8),metal=[164,168,170];let house=null
   if(!above&&D.storeys>=3&&D.main!==L.house&&areaOf>70){const l=clamp(Math.sqrt(areaOf)*.3,2.8,8),d=clamp(l*.7,2.4,5),s=seek(l,d,.7,50);if(s){house=s;const h=tall>40?4.2:2.7;put(s[0],s[1],s[2],h,s[3],D.wall,K.paint,1);put(s[0],s[1],s[2]+.3,.16,s[3]+.3,dark,K.paint,1,h);stats.plant++}}
   if(D.home&&D.storeys>=4&&D.storeys<=14&&r()<.5){const s=seek(2.4,2,.6);if(s){put(s[0],s[1],s[2],.5,s[3],[96,98,98],K.metal);put(s[0],s[1],s[2]-.2,1.9,s[3]-.2,[206,205,192],K.tank,1,.5);stats.plant++}}
   if(areaOf>420&&!D.home)for(let i=0,m=Math.min(5,Math.floor(areaOf/420));i<m;i++){const s=seek(4.6,2.5,.8);if(!s)break;put(...s.slice(0,3),2.7,s[3],metal,K.ac,1,.25);stats.plant++}
   // Outdoor units stand in straight rows on a rail, not scattered about.
   if(D.storeys>=2&&D.main!==L.house){let units=D.home?2+r()*3|0:clamp(Math.round(areaOf/16),2,26)
    for(let row=0;row<6&&units>0;row++){const k=Math.min(units,3+r()*6|0);let s=null;for(let q=k;q>=1&&!s;q=q>1?q>>1:0)s=seek(q*1.12,.95,.45,14);if(!s)continue
     const along=s[2]>s[3],c=Math.max(1,Math.round((along?s[2]:s[3])/1.12)),shade=pick(r,[[196,196,188],[178,180,176],[208,206,196]])
     for(let i=0;i<c;i++){const o=(i-(c-1)/2)*1.12;put(s[0]+(along?o:0),s[1]+(along?0:o),along?.98:.82,1.55,along?.82:.98,shade,K.ac,0,.18);stats.plant++}
     put(s[0],s[1],along?s[2]:.9,.16,along?.9:s[3],[92,94,94],K.metal);units-=c
     if(r()<.6){const l=clamp(3+r()*7,2,10),t=seek(l,.35,.1,8);if(t)put(t[0],t[1],t[2],.32,t[3],metal,K.metal,0,.2)}}
   }
   if(D.storeys>=4&&r()<.4){const m=house??seek(.8,.8,.2);if(m){const h=3+r()*4,o=house?(tall>40?4.2:2.7):0;put(m[0],m[1],.09,h,.09,[186,188,188],K.metal,0,o);for(const q of [.72,.88])put(m[0],m[1],1.3*q,.05,.05,[186,188,188],K.metal,0,o+h*q)}}
  }
  if(distance>170)continue
  for(const w of planes.values()){
   if(w.tight||w.width<2.4)continue
   const ang=Math.atan2(w.uy,w.ux),mid=(w.lo+w.hi)/2,clear=(s,o,z)=>field.top(...w.at(s,o))<z-.4,first=Math.max(1,Math.ceil((w.z0-base)/D.storey-.2))
   if(w.style===L.balcony&&w.floors>1&&near(...w.at(mid,2))>9){
    if(![w.lo+.3,mid,w.hi-.3].every(s=>clear(s,1.3,base+first*D.storey)))continue
    const rail=(D.seed>>5)%3,color=rail===0?D.wall:rail===1?[176,186,190]:[214,212,204]
    for(let f=first;f<w.floors;f++){const z=base+f*D.storey,[x,y]=w.at(mid,.6),[p,q]=w.at(mid,1.2);box(x,y,z-.16,ang,w.width-.06,.16,1.22,dark,K.paint);box(p,q,z,ang,w.width-.06,1.08,rail===1?.05:.12,color,rail===1?K.rail:K.paint)
     if(distance<90)for(let i=0;i<=w.bays;i+=2){const [s,t]=w.at(w.lo+.04+(w.width-.08)*Math.min(1,i/w.bays),.6);box(s,t,z,ang,.06,D.storey-.2,1.15,[206,206,200],K.paint)}
     stats.balconies++}
   }
   if(w.style===L.curtain&&distance<130&&w.floors>2&&w.width>5&&D.seed%3){const z=base+Math.max(D.storey,w.z0-base),h=w.z1-z;if(h>4)for(let i=0;i<=w.bays;i++){const [x,y]=w.at(w.lo+w.width*i/w.bays,.13);box(x,y,z,ang,.07,h,.26,[168,174,178],K.metal,1);stats.fins++}}
   if(D.shop&&w.ground===L.shop&&w.z0<base+1.5&&w.width>3.5&&clear(mid,1.2,base+2.6)&&near(...w.at(mid,2))>9){
    const [x,y]=w.at(mid,.55);box(x,y,base+D.storey*.86,ang,Math.min(w.width-.3,14),.14,1.05,pick(r,[[70,74,78],[112,58,46],[54,84,74],[196,190,176]]),K.paint)
    // Blank signboards: no lettering, no brands.
    if(w.floors>2&&r()<.5){const h=Math.min(w.floors-1.3,1+r()*1.6)*D.storey,[p,q]=w.at(r()<.5?w.lo+.35:w.hi-.35,.62);box(p,q,base+D.storey*1.15,ang,.22,h,.95,pick(r,[[226,226,220],[226,226,220],[214,214,206],[178,64,50],[48,88,142],[214,178,84],[60,122,100]]),K.sign,1);stats.signs++}
   }
  }
 }
 return {faces,boxes,stats}
}
/** Boxes in 128 m cells, large ones first so that distant cells draw only those. */
export function pack(boxes){
 const cells=new Map();for(const b of boxes){const k=Math.floor(b.x/128)+','+Math.floor(b.y/128);(cells.get(k)??cells.set(k,[]).get(k)).push(b)}
 const head=[],a=new Uint16Array(boxes.length*8),c=new Uint8Array(boxes.length*4);let i=0
 for(const [k,l] of [...cells].sort()){
  const [x,y]=k.split(',').map(v=>v*128),z0=Math.min(...l.map(b=>b.z)),z1=Math.max(...l.map(b=>b.z+b.h));l.sort((p,q)=>q.big-p.big)
  head.push({x,y,z:[+z0.toFixed(1),+z1.toFixed(1)],from:i,count:l.length,big:l.filter(b=>b.big).length})
  for(const b of l){const yaw=((b.yaw%(2*Math.PI))+2*Math.PI)%(2*Math.PI);a.set([(b.x-x)*256,(b.y-y)*256,(b.z+20)*128,yaw/(2*Math.PI)*65535,b.l*200,b.h*200,b.d*200,b.extra??0].map(v=>clamp(Math.round(v),0,65535)),i*8);c.set([...b.color,b.kind],i*4);i++}
 }
 let j=Buffer.from(JSON.stringify(head));j=Buffer.concat([j,Buffer.alloc((4-(j.length+4)%4)%4,32)]);const n=Buffer.alloc(4);n.writeUInt32LE(j.length)
 return Buffer.concat([n,j,Buffer.from(a.buffer),Buffer.from(c.buffer)])
}
