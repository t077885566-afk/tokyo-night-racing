// Facades and roof plant of the C1 city. Which family, colour, bay and storey a wall gets is
// decided per building in tools/c1/city.mjs; this file only draws the families.
import * as T from 'three'
import {glowing} from './post.js'
export const LAYERS=16,CELLS=4
/** Draws every family into two texture arrays, 4 bays x 4 storeys each.
 * colour: rgb + how much of the building's own colour shows; relief: glass, normal x/y, depth. */
export function facadeLayers(size=512){
 const cell=size/CELLS,n=size*size,color=new Uint8Array(n*4*LAYERS),relief=new Uint8Array(n*4*LAYERS),depth=new Float32Array(n)
 let seed=9241,base=0;const rnd=()=>(seed=seed*16807%2147483647)/2147483647
 // x and y in bays and storeys from the lower left; c: colour, t: tint, g: glass, d: depth (0 = wall face, 1 = deepest)
 const rect=(x,y,w,h,{c,t,g,d})=>{
  const x0=Math.round(x*cell),x1=Math.max(x0+1,Math.round((x+w)*cell)),y0=Math.round(y*cell),y1=Math.max(y0+1,Math.round((y+h)*cell))
  for(let q=y0;q<y1;q++)for(let p=x0;p<x1;p++){
   const k=((q+size)%size)*size+(p+size)%size,o=base+k*4
   if(c){color[o]=c[0];color[o+1]=c[1];color[o+2]=c[2]}if(t!==undefined)color[o+3]=t*255;if(g!==undefined)relief[o]=g*255;if(d!==undefined)depth[k]=d
  }
 }
 const wall=(v=215,t=1)=>({c:[v,v,v],t,g:0,d:.06}),solid=(v,d=.06)=>({c:v,t:0,g:0,d}),glassy=(v,d=.8)=>({c:v,t:0,g:1,d})
 const FRAME=[58,62,66],ALU=[156,160,162],DARK=[34,37,41]
 function window(x,y,w,h,{frame=ALU,panes=2,rail=0,sill=true,deep=.85,tone=0}={}){
  rect(x-.03,y-.03,w+.06,h+.06,wall(150));rect(x,y,w,h,solid(frame,deep*.75))
  const m=.018,k=(w-m*(panes+1))/panes,v=[48+tone,62+tone,72+tone],split=rail?h*rail:0
  for(let i=0;i<panes;i++){rect(x+m+i*(k+m),y+m,k,h-2*m,glassy(v,deep));if(split)rect(x+m+i*(k+m),y+split,k,m,solid(frame,deep*.75))}
  rect(x,y+h-.05,w,.032,solid(DARK,deep)) // shade under the head
  if(sill)rect(x-.03,y-.045,w+.06,.03,wall(238))
 }
 const pipe=(x,y)=>rect(x,y,.035,1,wall(188))
 const draw=[
  (i,j)=>{rect(i,j+.985,1,.015,wall(180));if((i+j*3)%4===1&&j%2)window(i+.38,j+.42,.2,.26,{panes:1});if(i===3)pipe(i+.8,j)},
  (i,j)=>{rect(i,j,.012,1,wall(188));rect(i,j,1,.012,wall(188));window(i+.17,j+.24,.66,.58,{frame:FRAME,rail:.3,deep:1})},
  (i,j)=>{rect(i,j+.28,1,.54,solid(FRAME,.7));for(const a of [0,.5])rect(i+a+.012,j+.295,.476,.51,glassy([44,58,68],.8));rect(i,j+.78,1,.04,solid(DARK,.8));rect(i,j+.26,1,.022,wall(240));rect(i+.995,j,.01,.28,wall(178));rect(i+.995,j+.82,.01,.18,wall(178))},
  (i,j)=>{rect(i,j,1,1,glassy([42,60,74],.3));rect(i,j,1,.24,{c:[66,82,94],t:.18,g:.72,d:.28});rect(i,j+.235,1,.014,solid(ALU,.05));rect(i,j,1,.016,solid(ALU,.05));rect(i,j,.035,1,solid([176,181,184],0));rect(i+.5,j,.012,1,solid(FRAME,.1))},
  (i,j)=>{// deep balcony: sliding doors, party screens, outdoor unit, parapet
   rect(i,j,1,1,wall(120));rect(i,j,1,.93,{c:[118,118,116],t:.75,g:0,d:1});window(i+.12,j+.04,.6,.68,{frame:[196,196,190],sill:false,deep:1});rect(i,j+.72,1,.2,{c:[58,60,62],t:.5,g:0,d:1})
   if(i%2===0)rect(i,j,.028,.9,solid([198,198,192],.3));rect(i+.76,j+.05,.17,.2,solid([184,186,180],.8));rect(i,j+.92,1,.08,wall(236));rect(i,j,1,.37,wall(218));rect(i,j+.35,1,.028,solid([150,152,152],0))},
  (i,j)=>{rect(i,j,1,.012,wall(182));if(i%2)window(i+.3,j+.36,.4,.4,{panes:2});else{window(i+.18,j+.46,.22,.3,{panes:1,tone:30});window(i+.6,j+.3,.24,.48,{panes:1})}if(i===2)pipe(i+.92,j)},
  (i,j)=>{for(let k=0;k<8;k++)rect(i,j+k/8,1,.012,wall(196));const v=(i*5+j*3)%4;if(v===0)window(i+.18,j+.3,.6,.42,{frame:[120,96,76]});else if(v===1)window(i+.34,j+.42,.28,.28,{panes:1});else if(v===2){window(i+.1,j+.12,.74,.62,{frame:FRAME});rect(i+.05,j+.05,.86,.05,solid([146,140,130],0))}else window(i+.26,j+.34,.44,.38)},
  (i,j)=>{rect(i,j,1,.17,wall(206));rect(i,j+.17,1,.7,solid(FRAME,.55));for(const a of [0,.5])rect(i+a+.014,j+.185,.472,.67,glassy([50,62,70],.65));if(i%4===0){rect(i,j,.09,1,wall(232))}rect(i,j+.86,1,.02,solid(DARK,.7))},
  (i,j)=>{rect(i,j,1,.02,wall(190));window(i+.3,j+.2,.4,.6,{frame:FRAME,panes:1,deep:.9});rect(i+.3,j+.09,.4,.09,solid([120,122,122],.3))},
  (i,j)=>{rect(i,j+.26,1,.58,solid([190,192,190],.6));for(let k=0;k<4;k++)rect(i+k/4+.012,j+.275,.226,.55,glassy([56,70,80],.7));rect(i,j+.62,1,.014,solid([190,192,190],.55));rect(i,j,.1,1,wall(232));rect(i,j+.86,1,.05,wall(240))},
  (i,j)=>{for(let k=0;k<16;k++)rect(i+k/16,j,.026,1,{c:[176,178,178],t:.9,g:0,d:.4});if(j%2)rect(i+.1,j+.55,.8,.22,glassy([66,78,84],.6));rect(i,j,1,.02,wall(160))},
  (i,j)=>{// shop front: glass, sill, blind fascia
   rect(i,j,1,1,wall(196));if((i+j)%4===3){for(let k=0;k<14;k++)rect(i+.05,j+.03+k*.05,.9,.045,solid(k%2?[152,154,152]:[134,137,137],.5))}
   else{rect(i+.03,j+.02,.94,.74,solid(DARK,.7));rect(i+.06,j+.1,.42,.63,glassy([92,96,94],.8));rect(i+.52,j+.04,.42,.69,glassy([84,88,88],.8));rect(i+.56,j+.3,.02,.18,solid(ALU,.4))}
   rect(i,j+.79,1,.17,{c:[212,212,208],t:.35,g:0,d:0})},
  (i,j)=>{rect(i,j,1,1,wall(205));rect(i+.07,j+.02,.86,.86,solid(FRAME,.8));for(const a of [0,.5])rect(i+.09+a*.84,j+.05,.4,.8,glassy([58,68,74],.95));rect(i+.07,j+.62,.86,.014,solid(FRAME,.7))},
  (i,j)=>{rect(i,j,1,.12,wall(176));const v=(i+j)%4;if(v===0){rect(i+.3,j+.02,.4,.7,solid([74,62,54],.8));rect(i+.34,j+.1,.08,.5,glassy([80,84,82],.85))}else if(v===2){for(let k=0;k<12;k++)rect(i+.08,j+.02+k*.055,.84,.048,solid(k%2?[170,170,164]:[148,149,146],.6))}else window(i+.34,j+.36,.34,.34,{panes:2})},
  (i,j)=>{// roof membrane: sheets, seams, stains
   const v=196+rnd()*26;rect(i,j,1,1,{c:[v,v,v],t:1,g:0,d:.1});rect(i,j,1,.02,wall(158));rect(i+(j%2?.5:0),j,.02,1,wall(166));if(rnd()<.4)rect(i+rnd()*.6,j+rnd()*.6,.2+rnd()*.2,.1+rnd()*.25,wall(176+rnd()*18))},
  (i,j)=>{for(let k=0;k<8;k++){rect(i,j+k/8,1,.03,{c:[128,128,130],t:.85,g:0,d:.9});rect(i,j+k/8+.03,1,.095,{c:[196+k%2*12,196+k%2*12,198],t:.85,g:0,d:.2})}for(let k=0;k<8;k++)rect(i+k/8,j,.014,1,{c:[150,150,152],t:.85,g:0,d:.6})},
 ]
 for(let l=0;l<LAYERS;l++){
  base=l*n*4;rect(0,0,CELLS,CELLS,wall());for(let j=0;j<CELLS;j++)for(let i=0;i<CELLS;i++)draw[l](i,j)
  for(let q=0;q<size;q++)for(let p=0;p<size;p++){
   const k=q*size+p,o=base+k*4,at=(a,b)=>depth[((q+b)&size-1)*size+((p+a)&size-1)]
   if(!relief[o]){const g=(rnd()-.5)*13;for(let c=0;c<3;c++)color[o+c]=Math.max(0,Math.min(255,color[o+c]+g))}
   relief[o+1]=128+Math.max(-1,Math.min(1,(at(1,0)-at(-1,0))*1.3))*110;relief[o+2]=128+Math.max(-1,Math.min(1,(at(0,1)-at(0,-1))*1.3))*110;relief[o+3]=depth[k]*255
  }
 }
 return {size,color,relief}
}
const varying='varying vec2 vCell;varying vec4 vTint;varying vec3 vAlong,vUpward,vFacade;varying float vAbove;flat varying vec4 vInfo;\n'
/** One material for all walls and roofs. */
export function facadeMaterial(size,anisotropy){
 const data=facadeLayers(size),night={value:0},textures=[data.color,data.relief].map((d,i)=>{
  const t=new T.DataArrayTexture(d,size,size,LAYERS);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=anisotropy
  if(!i)t.colorSpace=T.SRGBColorSpace;t.onUpdate=()=>{t.source.data.data=null;t.onUpdate=null};t.needsUpdate=true;return t})
 const m=new T.MeshStandardMaterial({roughness:.86,metalness:0,side:T.DoubleSide})
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{facadeColor:{value:textures[0]},facadeRelief:{value:textures[1]},night})
  s.vertexShader='attribute vec4 _info,_tint;\n'+varying+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   vec3 at=(modelMatrix*vec4(position,1.)).xyz;vInfo=_info;vTint=_tint;vFacade=mvPosition.xyz;vAbove=at.y;
   vec3 along,upward;vec2 cell;
   if(_info.y>254.5){
    float a=_info.w/255.*1.5707963;along=abs(normal.y)>.985?vec3(cos(a),0.,-sin(a)):normalize(cross(vec3(0.,1.,0.),normal));upward=normalize(cross(normal,along));
    cell=vec2(dot(at,along),dot(at,upward))*.5;
   }else{along=normalize(vec3(normal.z,0.,-normal.x));upward=vec3(0.,1.,0.);cell=uv*vec2(256.,128.);}
   vCell=cell;vAlong=(viewMatrix*vec4(along,0.)).xyz;vUpward=(viewMatrix*vec4(upward,0.)).xyz;`)
  s.fragmentShader='uniform sampler2DArray facadeColor,facadeRelief;uniform float night;\n'+varying+`
   float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
   vec4 relief;float windowOn;vec3 lamp;
  `+s.fragmentShader.replace('#include <map_fragment>',`
   float packed=floor(vInfo.x+.5),layer=mod(packed,16.),footing=floor(packed/16.);bool roofed=vInfo.y>254.5;
   float level=floor(vCell.y),far=max(fwidth(vCell.x),fwidth(vCell.y));bool street=!roofed&&level<1.;
   if(street)layer=footing;
   vec2 cell=vCell+(roofed?vec2(0.):vec2(mod(vInfo.z,4.),street?mod(floor(vInfo.z/4.),4.):floor(vInfo.z/16.)));
   vec2 dx=dFdx(vCell)*.25,dy=dFdy(vCell)*.25,st=cell*.25;
   relief=textureGrad(facadeRelief,vec3(st,layer),dx,dy);
   if(far<.05&&!roofed){ // one parallax step: recessed glass moves behind its frame
    vec3 e=normalize(-vFacade);float facing=max(abs(dot(e,normalize(cross(vAlong,vUpward)))),.25);
    vec2 shift=vec2(dot(e,vAlong),dot(e,vUpward))/facing*relief.a*.075*(1.-far*20.);
    shift=clamp(shift,-.1,.1);st-=shift*.25;relief=textureGrad(facadeRelief,vec3(st,layer),dx,dy);
   }
   vec4 paint=textureGrad(facadeColor,vec3(st,layer),dx,dy);
   bool crown=!roofed&&!street&&level>=max(vInfo.y,1.); // strip above the last full storey
   if(crown){paint=vec4(vec3(.66),1.);relief=vec4(0.,.5,.5,0.);}
   vec3 own=pow(vTint.rgb,vec3(2.2));
   diffuseColor.rgb*=mix(paint.rgb,paint.rgb*own*1.45,paint.a);
   // Rooms: seeded per building, storey and bay, so no two walls share a pattern.
   vec2 room=floor(st*4.);float kind=layer;vec3 key=vec3(floor(vCell.x),level,vInfo.z);
   float r=h1(key+.7),storeyOn=h1(vec3(level,vInfo.z,3.)),office=step(.5,kind)*step(kind,3.5)+step(8.5,kind)*step(kind,9.5);
   float busy=kind>10.5&&kind<11.5?.86:kind>11.5&&kind<12.5?.8:kind>6.5&&kind<7.5?.58:kind>7.5&&kind<8.5?.4:office>.5?(storeyOn>.62?.82:.09):kind>9.5&&kind<10.5?.1:.34;
   float near=1.-smoothstep(.35,1.1,far);windowOn=mix(busy*.8,step(r,busy),near);
   float tone=h1(key+9.1);vec3 warm=vec3(1.,.66,.34),cool=vec3(.82,.93,1.),white=vec3(1.,.85,.64);
   lamp=office>.5?mix(cool,white,step(.66,h1(vec3(vInfo.z,level,7.)))):mix(warm,white,step(.55,tone));lamp=mix(lamp,mix(white,warm,.35),1.-near);
   lamp*=mix(.7,.3+.85*h1(key+4.4),near);float inside=fract(vCell.y);lamp*=mix(1.,.55+.7*smoothstep(.2,.8,inside),near);
   // Curtains and blinds by day; ground dirt and soft shade near the street.
   float blind=step(.6,h1(key+2.3))*relief.r*near;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.33,.3)*(.7+.5*tone),blind*.55*step(kind,9.5));
   if(!roofed)diffuseColor.rgb*=(.74+.26*smoothstep(0.,2.6,vCell.y))*(.95+.1*h1(vec3(floor(vCell*.5),vInfo.z)));
   else diffuseColor.rgb*=.9+.16*h1(vec3(floor(vCell*.22),vInfo.z));
  `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.1,relief.r);')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=relief.r*(layer>2.5&&layer<3.5?.62:.4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.52,.58),relief.r*(layer>2.5&&layer<3.5?.42:.22));')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   {vec2 b=(relief.gb-.502)*(1.-smoothstep(.04,.3,far))*1.5;float tilt=(h1(key+5.5)-.5)*.035*relief.r;normal=normalize(normal+normalize(vAlong)*(b.x+tilt)+normalize(vUpward)*(b.y+tilt*.6));}`)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n if(!roofed)totalEmissiveRadiance+=lamp*(relief.r*windowOn*night*(kind>10.5&&kind<12.5?1.15:.8));')
  glowing(s,.1)
 }
 m.customProgramCacheKey=()=>'c1-facade'
 return {material:m,night,dispose(){for(const t of textures)t.dispose();m.dispose()}}
}
/** Boxes of kit_<zone>.bin: parapets, machine rooms, outdoor units, balconies, signboards. */
export function plantMaterial(night){
 const m=new T.MeshStandardMaterial({roughness:.8,metalness:0})
 m.onBeforeCompile=s=>{
  s.uniforms.night=night
  s.vertexShader='attribute vec4 place,extent,shade;varying vec3 vBox,vSize,vFace,vShade;flat varying float vKind;\n'+s.vertexShader
   .replace('#include <beginnormal_vertex>','float ya=place.w*6.2831853;mat3 turn=mat3(cos(ya),0.,-sin(ya),0.,1.,0.,sin(ya),0.,cos(ya));vec3 objectNormal=turn*normal;')
   .replace('#include <begin_vertex>','vec3 size=extent.xyz*327.675;vBox=position*size;vSize=size;vFace=normal;vShade=shade.rgb;vKind=floor(shade.a*255.+.5);vec3 transformed=turn*vBox+vec3(place.x*255.99609,place.z*511.99219-20.,-place.y*255.99609);')
  s.fragmentShader='uniform float night;varying vec3 vBox,vSize,vFace,vShade;flat varying float vKind;float glow;vec3 signalLight;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec3 own=pow(vShade,vec3(2.2));vec2 f=abs(vFace.y)>.5?vBox.xz:abs(vFace.x)>.5?vBox.zy:vBox.xy,ext=abs(vFace.y)>.5?vSize.xz:abs(vFace.x)>.5?vSize.zy:vSize.xy;
   vec2 c=abs(vFace.y)>.5?f:f-vec2(0.,ext.y*.5);glow=0.;signalLight=vec3(0.);float px=max(fwidth(f.x),fwidth(f.y))+.002;
   if(vKind==1.){ // outdoor unit: fan ring on top, fins on the sides
    if(vFace.y>.5){float n=max(1.,floor(ext.x/1.6+.5));vec2 q=vec2((fract(f.x/ext.x+.5)*n-floor(fract(f.x/ext.x+.5)*n)-.5)*ext.x/n,f.y);float d=length(q),R=min(ext.x/n,ext.y)*.4;own*=mix(1.,.16,smoothstep(R+px,R-px,d));own+=.12*smoothstep(R*.24+px,R*.24-px,d);}
    else{float g=smoothstep(.5,.35,abs(c.x)/ext.x)*step(abs(c.y),ext.y*.36);own*=1.-g*.5*(px>.05?.6:.35+.65*step(.5,fract(f.y*16.)));}
   }else if(vKind==5.){vec2 q=abs(fract(c+.5)-.5);own*=1.-.35*smoothstep(.03+px,.03,min(q.x,q.y));}
   else if(vKind==3.){vec2 q=ext*.5-abs(c);own*=1.-.6*smoothstep(.05+px,.05,min(q.x,q.y));}
   else if(vKind==8.){ // vending machine: lit window over a coloured body
    if(abs(vFace.x)>.5){vec2 q=vec2(f.x,f.y-ext.y*.62);float w=step(abs(q.x),ext.x*.42)*step(abs(q.y),ext.y*.28);vec2 g=abs(fract(vec2(q.x*7.,q.y*3.6))-.5);glow=w*(.45+.55*step(max(g.x,g.y),.36));own=mix(own,vec3(.7),w);}
   }else if(vKind==7.){ // three-lamp signal head
    own=vec3(.035);if(abs(vFace.z)>.5){float n=floor((f.x/ext.x+.5)*3.),d=length(vec2((fract((f.x/ext.x+.5)*3.)-.5)*ext.x/3.,f.y-ext.y*.5));float on=smoothstep(.15+px,.15-px,d);vec3 lampColour=n<.5?vec3(.05,.9,.62):n<1.5?vec3(.9,.5,.04):vec3(.95,.08,.05);signalLight=lampColour*on*(n<.5?1.:.05);}
   }else if(vKind==4.)own*=.8+.2*step(.04,abs(fract(f.x*.8)-.5));
   diffuseColor.rgb=own*(vFace.y>.5?1.05:.95);`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=vKind==4.?.18:vKind==2.?.45:.82;')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=vKind==2.?.5:vKind==4.?.3:0.;')
   .replace('#include <emissivemap_fragment>','if(vKind==3.&&abs(vFace.x)>.5)totalEmissiveRadiance+=own*night*.85;if(vKind==6.&&vFace.y<.5)totalEmissiveRadiance+=own*night*3.2;totalEmissiveRadiance+=signalLight*2.4+vec3(.9,.96,1.)*glow*(.12+night*.95);')
  glowing(s,.34)
 }
 m.customProgramCacheKey=()=>'c1-plant';return m
}
/** Reads a kit file; every 128 m cell becomes one instanced draw. */
export function plant(buffer,material,shape=null){
 const root=new T.Group(),n=new DataView(buffer).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n))),total=head.reduce((s,c)=>s+c.count,0),from=4+n,box=shape??new T.BoxGeometry(1,1,1).translate(0,.5,0)
 for(const c of head){
  const g=new T.InstancedBufferGeometry();g.setIndex(box.index.clone());g.setAttribute('position',box.attributes.position.clone());g.setAttribute('normal',box.attributes.normal.clone());if(shape)for(const k of ['uv','leafy'])g.setAttribute(k,box.attributes[k].clone())
  const b=new T.InstancedInterleavedBuffer(new Uint16Array(buffer.slice(from+c.from*16,from+(c.from+c.count)*16)),8)
  g.setAttribute('place',new T.InterleavedBufferAttribute(b,4,0,true));g.setAttribute('extent',new T.InterleavedBufferAttribute(b,4,4,true))
  g.setAttribute('shade',new T.InstancedBufferAttribute(new Uint8Array(buffer.slice(from+total*16+c.from*4,from+total*16+(c.from+c.count)*4)),4,true))
  g.instanceCount=c.count;const [z0,z1]=c.z;g.boundingSphere=new T.Sphere(new T.Vector3(64,(z0+z1)/2,-64),Math.hypot(92,(z1-z0)/2)+20)
  const m=new T.Mesh(g,material);m.name='Plant';m.position.set(c.x,0,-c.y);m.receiveShadow=true;if(shape)m.renderOrder=1;m.userData={big:c.big,count:c.count}
  const cell=new T.Group();cell.name='PlantCell';cell.add(m);root.add(cell)
 }
 if(!shape)box.dispose();root.name='PlantRoot'
 /** Small parts only near the camera, large ones further out. */
 root.userData.lod=(p,near,far)=>{for(const g of root.children){const m=g.children[0],d=Math.hypot(Math.max(0,Math.abs(p.x-m.position.x-64)-64),Math.max(0,Math.abs(p.z-m.position.z+64)-64));const k=d<near?m.userData.count:m.userData.big;if(shape?.userData.far)m.geometry.setDrawRange(0,d<near*.6?Infinity:shape.userData.far);g.visible=d<far&&k>0;m.geometry.instanceCount=k}}
 return root
}
