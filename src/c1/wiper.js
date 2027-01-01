// Rain on the windscreen and the single wiper that clears it, in the car-fixed space of cabin.js
// (x = car left, y up, z ahead). Places on the glass are (x, s): metres to the left and metres up the slope.
// It is drawn after the cabin, in its own scene, so that the drops also bend bonnet and mirrors.
// Nothing is remembered: for every spot the shader works out when the blade last passed.
import * as T from 'three'
const FOOT=[.649,1.292],RISE=[.3661,-.9306],OUT=[.9306,.3661]
/** The glass bulges out of a flat plane by this much (fitted to cockpit.glb, within 9 mm). */
const bulge=(x,s)=>{const a=Math.abs(x),q=x*x;return .00433-.09295*q+.0183*q*q+.02795*s+.02219*s*s-.14437*q*s-.04438*s*s*s+.08235*a}
export const onGlass=(x,s,lift=0,out=new T.Vector3())=>{const h=bulge(x,s)+lift;return out.set(x,FOOT[0]+RISE[0]*s+OUT[0]*h,FOOT[1]+RISE[1]*s+OUT[1]*h)}
export const SWEEP=.74,REACH=[.2,.97],PIVOT=.03
/** Blade angle from straight up, positive towards the driver, at `phase` 0..1 of a wipe there and back. */
export const bladeAngle=phase=>-SWEEP*Math.cos(phase*2*Math.PI)
/** Part of a wipe since the blade last crossed `angle`; the shader does the same. */
export function sinceWipe(phase,angle){const a=Math.acos(Math.max(-1,Math.min(1,-angle/SWEEP)))/(2*Math.PI),f=v=>v-Math.floor(v);return Math.min(f(phase-a),f(phase-1+a))}
/** Seconds for one wipe there and back: faster with speed. */
export const wipeTime=speed=>1.75-.65*Math.min(1,Math.abs(speed)/55)
export function createWiper(root){
 const glass=root.getObjectByName('Shell_Glass'),group=new T.Scene();let phase=0,time=0,wash=0,on=false;
 const u={scene:{value:null},screen:{value:new T.Vector2(1,1)},time:{value:0},phase:{value:0},period:{value:1.5},amount:{value:1},speed:{value:0},night:{value:1},side:{value:1}}
 const drops=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,uniforms:u,
  vertexShader:`varying vec2 vAt;void main(){vec4 car=modelMatrix*vec4(position,1.);vAt=vec2(car.x,(car.y-${FOOT[0]})*${RISE[0]}+(car.z-${FOOT[1]})*(${RISE[1]}));gl_Position=projectionMatrix*viewMatrix*car;}`,
  fragmentShader:`uniform sampler2D scene;uniform vec2 screen;uniform float time,phase,period,amount,speed,night,side;varying vec2 vAt;
  vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
  float since(vec2 p){vec2 d=p-vec2(0.,${PIVOT});float r=length(d),a=atan(d.x,d.y);if(r<${REACH[0]}||r>${REACH[1]}||abs(a)>${SWEEP})return 99.;
   float c=acos(clamp(-a*side/${SWEEP},-1.,1.))/6.2831853;return min(fract(phase-c),fract(phase-1.+c))*period;}
  // One drop per cell, born again and again; the blade takes away every drop older than its last pass.
  vec4 layer(vec2 p,float cell,float fill,float life,float salt){
   vec2 q=p/cell,id=floor(q);vec3 h=h3(id+salt);float age=time/(life*(.7+.6*h.x))+h.y*9.,gen=floor(age);age=fract(age)*life*(.7+.6*h.x);
   vec3 k=h3(id+salt+gen*1.7);if(k.z>fill)return vec4(0.);
   vec2 c=(id+.28+.44*k.xy)*cell;if(age>since(c))return vec4(0.);
   float size=cell*(.13+.15*k.x*k.y+.05*h.z)*(.55+.45*smoothstep(0.,.05,age))*(1.-smoothstep(.8,1.,age/life)*.5);vec2 d=(p-c)/size;d.y*=.86;d+=.22*vec2(sin(d.y*2.+k.x*6.),sin(d.x*2.+k.y*6.));
   float r=length(d);return vec4(d,1.-smoothstep(.82,1.,r),r);}
  vec4 over(vec4 a,vec4 b){return b.z>a.z?b:a;}
  void main(){vec2 uv=gl_FragCoord.xy/screen;
   // Air drags the drops up the glass; the faster, the further.
   float pull=speed*.0035;vec4 d=layer(vAt,.0125,.7*amount,4.2,1.);d=over(d,layer(vAt+.005,.021,.6*amount,5.5,31.));d=over(d,layer(vAt*vec2(1.,1./(1.+pull*3.)),.034,.42*amount,6.5,71.));
   // Runners leave a thread of water behind.
   float lane=floor(vAt.x/.045);vec3 h=h3(vec2(lane,5.));float way=mix(-.05,.5,clamp(speed/35.,0.,1.)),y=vAt.y-time*way*(.6+.8*h.x),seg=floor(y/.55);vec3 k=h3(vec2(lane,seg+9.));
   vec2 c=vec2((lane+.5+.3*(k.x-.5)+.13*sin(y*23.+k.y*6.))*.045,(seg+.5)*.55);vec2 e=vec2(vAt.x-c.x,(y-c.y)*sign(way));if(k.z<.4*amount&&since(vAt)>.35){float r=length(e/vec2(.0042,.0062)),tail=step(e.y,0.)*smoothstep(-.16,0.,e.y);d=over(d,vec4(e/vec2(.0042,.0062),1.-smoothstep(.8,1.,r),r));float t=abs(e.x)/.0022;d=over(d,vec4(e.x/.0022,0.,tail*.7*(1.-smoothstep(.6,1.,t)),t));}
   // The film the blade draws out, gone again within half a second.
   float s=since(vAt),film=s<9.?exp(-s*5.):0.,a=atan(vAt.x,vAt.y-${PIVOT}),r=length(vAt-vec2(0.,${PIVOT}));float ridge=sin(r*310.)+.6*sin(r*733.+2.);
   vec2 bend=vec2(0.);float cover=0.;vec3 c3;
   if(d.z>.01){bend=vec2(-d.x,d.y)*(.014+.022*d.w*d.w);cover=d.z;c3=texture2D(scene,clamp(uv+bend*vec2(screen.y/screen.x,1.)*-2.1,.002,.998)).rgb;
    float rim=smoothstep(.55,1.,d.w);c3*=1.-.42*rim*smoothstep(-.5,.9,d.y);c3+=mix(.1,.045,night)*smoothstep(.35,.95,d.w)*smoothstep(.2,-.9,d.y);cover*=.94;}
   else if(film>.02){c3=texture2D(scene,uv+vec2(cos(a),-sin(a))*ridge*.0016*film).rgb*(1.+.05*ridge*film)+.012*film;cover=film*.8;}
   else discard;
   gl_FragColor=vec4(c3,cover);}`})
 const sheet=new T.Mesh(glass.geometry,drops);glass.updateWorldMatrix(true,false);sheet.matrixAutoUpdate=false;sheet.matrix.copy(glass.matrixWorld);sheet.frustumCulled=false;sheet.renderOrder=4;sheet.name='Drops';group.add(sheet)
 // Arm and blade: strips that are laid on the curved glass anew for every angle.
 const plain=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true}),rubber=plain(0x030405),steel=plain(0x0d1014)
 const strip=(material,rows,from,to,wide,tall,lift)=>{
  const g=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(rows*4*3),3),ix=[];p.usage=T.DynamicDrawUsage
  for(let i=0;i<rows-1;i++)for(let k=0;k<4;k++){const a=i*4+k,b=i*4+(k+1)%4;ix.push(a,b,a+4,b,b+4,a+4)}ix.push(0,1,2,0,2,3);const o=(rows-1)*4;ix.push(o,o+2,o+1,o,o+3,o+2)
  g.setAttribute('position',p);g.setIndex(ix);const m=new T.Mesh(g,material);m.frustumCulled=false;m.renderOrder=5+group.children.length;m.name='Wiper';group.add(m);const v=new T.Vector3()
  return angle=>{const c=Math.cos(angle),s=Math.sin(angle);for(let i=0;i<rows;i++){const t=i/(rows-1),r=from+(to-from)*t,w=wide(t),h=lift(t);[[-w,h],[w,h],[w,h+tall],[-w,h+tall]].forEach(([a,l],k)=>{onGlass(s*r+c*a,PIVOT+c*r-s*a,l,v);p.setXYZ(i*4+k,v.x,v.y,v.z)})}p.needsUpdate=true}
 }
 const parts=[strip(rubber,13,REACH[0],REACH[1],()=>.0045,.011,()=>.002),strip(steel,13,REACH[0]+.03,REACH[1]-.03,()=>.0085,.006,()=>.013),strip(steel,9,-.02,(REACH[0]+REACH[1])/2+.03,t=>.017-.008*t,.008,t=>.022+.018*Math.sin(Math.PI*Math.min(1,t*1.05)))]
 const place=()=>{const a=bladeAngle(phase)*u.side.value;for(const f of parts)f(a)};place()
 // The pair of parked wipers modelled into the cabin gives way to the working one.
 const parked=[]
 for(const name of ['Shell_Black','Shell_Plastic']){
  const m=root.getObjectByName(name);if(!m)continue;m.updateWorldMatrix(true,false)
  const p=m.geometry.attributes.position,ix=m.geometry.index,v=new T.Vector3(),ids=new Map(),up=[],at=[],low=[]
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);const k=[v.x,v.y,v.z].map(n=>n.toFixed(3)).join();if(!ids.has(k)){ids.set(k,up.length);low.push(v.z);up.push(up.length)}at[i]=ids.get(k)}
  const find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i}
  for(let i=0;i<ix.count;i+=3)for(const j of [1,2]){const a=find(at[ix.getX(i)]),b=find(at[ix.getX(i+j)]);if(a!==b){up[a]=b;low[b]=Math.min(low[a],low[b])}}
  const dry=ix.array.slice(),rain=ix.array.slice();let n=0;for(let i=0;i<ix.count;i+=3)if(low[find(at[ix.getX(i)])]>1.09){rain.fill(rain[i],i,i+3);n++}
  if(n)parked.push({ix,dry,rain})
 }
 return {
  group,uniforms:u,get on(){return on},parked:parked.length,
  /** The world behind the glass is ready in `texture`; nothing is drawn without it. */
  show(next){if(next===on)return;on=next;for(const q of parked){q.ix.array.set(on?q.rain:q.dry);q.ix.needsUpdate=true}},
  tick(dt,speed,dry,night){
   if(!on)return
   const period=wipeTime(speed);time+=dt;wash+=((dry?0:1)-wash)*(1-Math.exp(-dt*(dry?.8:3)))
   // Under cover the blade finishes its stroke and rests.
   const before=phase;if(!dry||phase>.02){phase+=dt/period;if(phase>=1)phase=dry?0:phase-1}
   if(phase!==before)place()
   u.time.value=time%3600;u.phase.value=phase;u.period.value=period;u.amount.value=wash;u.speed.value=Math.abs(speed);u.night.value=+night
  },
  /** The blade rests on the passenger's side. */
  seat(x){u.side.value=x>0?1:-1;place()},
  see(texture,w,h){u.scene.value=texture;u.screen.value.set(w,h)},
  dispose(){drops.dispose();rubber.dispose();steel.dispose();for(const m of group.children)if(m!==sheet)m.geometry.dispose()}
 }
}
