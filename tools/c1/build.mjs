// Builds public/assets/c1 and data/c1 from an accepted Phase4A2a folder.
// node build.mjs <Phase4A2a directory> <survey directory from survey.mjs>
import {NodeIO,Document} from '@gltf-transform/core'
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions'
import {quantize,reorder,textureCompress,prune,dedup} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer'
import sharp from 'sharp'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {furnish,pack,Decks} from './city.mjs'
const here=dirname(fileURLToPath(import.meta.url)),[,,src,work]=process.argv
if(!work)throw Error('usage: node build.mjs <Phase4A2a directory> <survey directory>')
const out=resolve(here,'../../public/assets/c1'),data=resolve(here,'../../data/c1')
for(const d of [out,data,join(data,'nav'),join(data,'provenance')])mkdirSync(d,{recursive:true})
await MeshoptEncoder.ready;await MeshoptDecoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder})
const json=f=>JSON.parse(readFileSync(join(src,f),'utf8').replace(/^\uFEFF/,''))
const zones=json('zones.json'),manifest={version:'1.4.0',source:'Phase4A2a',files:{},zones:{}}
const list=doc=>doc.getRoot().listNodes().filter(n=>n.getMesh())
const triangles=doc=>doc.getRoot().listMeshes().flatMap(m=>m.listPrimitives()).reduce((s,p)=>s+(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3,0)
async function write(doc,name){
 doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE})
 const b=await io.writeBinary(doc);writeFileSync(join(out,name),b)
 manifest.files[name]={bytes:b.length,sha256:createHash('sha256').update(b).digest('hex'),triangles:triangles(doc)}
 console.log(name,(b.length/1e6).toFixed(2)+' MB',triangles(doc))
}
function raw(name,b,boxes){writeFileSync(join(out,name),b);manifest.files[name]={bytes:b.length,sha256:createHash('sha256').update(b).digest('hex'),boxes};console.log(name,(b.length/1e6).toFixed(2)+' MB',boxes)}
const line=json('course.json').rows.filter((r,i)=>i%6===0),near=(x,y)=>{let d=1e18;for(const r of line)d=Math.min(d,(r[0]-x)**2+(r[1]-y)**2);return Math.sqrt(d)},city={},structure=[]
async function decksOf(doc){
 const d=new Decks(),{rows}=json('course.json'),{center}=json('access.json');d.road([...rows,rows[0]],7);d.road(center,6);for(const m of structure)d.mesh(...m)
 for(const n of list(doc))if(/^(brid|tran_)/.test(n.getName())){const p=n.getMesh().listPrimitives()[0];d.mesh(p.getAttribute('POSITION').getArray(),p.getIndices().getArray())}
 return d
}
// Road plan drawn once here instead of on every load in the browser.
async function ground(id){
 const [x,y,X,Y]=zones[id],S=id==='city'?4096:2048,k=S/(X-x),l=S/(Y-y),layers=json('plan_'+id+'.json')
 const p=([a,b])=>((a-x)*k).toFixed(1)+' '+((Y-b)*l).toFixed(1),parts=[]
 for(const [j,color] of ['#454649','#48494a','#a29e96'].entries()){
  parts.push(`<g fill="${color}" fill-rule="evenodd" paint-order="stroke" stroke="${j===2?'#b3aea4':'#525358'}" stroke-width="${(.19*k).toFixed(3)}">`)
  for(const poly of layers[j])parts.push(`<path d="${poly.map(r=>'M'+r.map(p).join('L')+'Z').join('')}"${j<2||poly[0].length>3?'':' stroke="none"'}/>`)
  parts.push('</g>')
 }
 parts.push('<g fill="#dedbd0">')
 for(const [u,v,a] of layers[3]){
  const c=Math.cos(a),s=Math.sin(a),q=(i,j)=>p([u+i*c-j*s,v+i*s+j*c]);let d=''
  for(let i=-4;i<=4;i++){const e=i*.66;d+='M'+[[e,-1.3],[e+.34,-1.3],[e+.34,1.3],[e,1.3]].map(t=>q(...t)).join('L')+'Z'}
  parts.push(`<path d="${d}"/>`)
 }
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" fill="#8c8b7d"/>${parts.join('')}</g></svg>`
 return sharp(Buffer.from(svg),{unlimited:true}).removeAlpha().webp({quality:86,effort:5}).toBuffer()
}
async function zone(id){
 const doc=await io.read(join(src,'Fix_City_'+id+'.glb')),root=doc.getRoot(),buffer=root.listBuffers()[0],scene=root.listScenes()[0],kit=[],decks=await decksOf(doc)
 for(const node of list(doc)){
  const name=node.getName(),prim=node.getMesh().listPrimitives()[0]
  if(node.getMesh().listPrimitives().length!==1||node.getWorldMatrix().some((v,i)=>Math.abs(v-(i%5?0:1))>1e-6))throw Error('unexpected layout '+name)
  const P=prim.getAttribute('POSITION').getArray(),I=prim.getIndices().getArray()
  if(name.startsWith('bldg')){
   const tile=name.slice(5),{faces,boxes,stats}=furnish({P,I},JSON.parse(readFileSync(join(work,tile+'.json'))),near,decks),cells=new Map()
   kit.push(...boxes);console.log(tile,JSON.stringify(stats));city[tile]=stats
   for(const f of faces){
    let g=cells.get(f.cell);if(!g)cells.set(f.cell,g={pos:[],nor:[],uv:[],info:[],tint:[],ix:[],seen:new Map()})
    f.t.forEach((p,k)=>{
     const uv=f.uv[k].map(v=>Math.round(v*65535)),key=[p,f.m.map(v=>Math.round(v*127)),uv,f.info,f.tint].join('|');let j=g.seen.get(key)
     if(j===undefined){j=g.pos.length/3;g.seen.set(key,j);g.pos.push(p[0],p[2],-p[1]);g.nor.push(f.m[0],f.m[2],-f.m[1]);g.uv.push(...uv);g.info.push(...f.info);g.tint.push(...f.tint,255)}
     g.ix.push(j)
    })
   }
   for(const [cell,g] of cells){
    const acc=(type,a,normalized=false)=>doc.createAccessor().setType(type).setArray(a).setNormalized(normalized).setBuffer(buffer)
    scene.addChild(doc.createNode(name+'__'+cell).setMesh(doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute('POSITION',acc('VEC3',new Float32Array(g.pos))).setAttribute('NORMAL',acc('VEC3',new Float32Array(g.nor)))
     .setAttribute('TEXCOORD_0',acc('VEC2',new Uint16Array(g.uv),true)).setAttribute('_INFO',acc('VEC4',new Uint8Array(g.info))).setAttribute('_TINT',acc('VEC4',new Uint8Array(g.tint),true)).setIndices(acc('SCALAR',new Uint32Array(g.ix))))))
   }
   node.dispose()
  }else if(name.startsWith('dem')){
   const [x,y,X,Y]=zones[id],uv=new Float32Array(P.length/3*2)
   for(let i=0;i<uv.length/2;i++){uv[i*2]=(P[i*3]-x)/(X-x);uv[i*2+1]=(Y+P[i*3+2])/(Y-y)}
   const map=doc.createTexture('Plan_'+id).setMimeType('image/webp').setImage(await ground(id))
   const {EXTTextureWebP}=await import('@gltf-transform/extensions');doc.createExtension(EXTTextureWebP).setRequired(true)
   prim.setAttribute('TEXCOORD_0',doc.createAccessor().setType('VEC2').setArray(uv).setBuffer(buffer))
   prim.setMaterial(doc.createMaterial('Ground').setBaseColorTexture(map).setRoughnessFactor(1).setMetallicFactor(0).setDoubleSided(true))
  }
 }
 await doc.transform(prune({keepAttributes:true}),dedup(),reorder({encoder:MeshoptEncoder}),quantize({quantizePosition:16,quantizeNormal:8,quantizeTexcoord:14}))
 await write(doc,'zone_'+id+'.glb');manifest.zones[id]=zones[id]
 raw('kit_'+id+'.bin',pack(kit),kit.length)
}
async function plain(from,to,textures){
 const doc=await io.read(join(src,from))
 if(textures)await doc.transform(textureCompress({encoder:sharp,targetFormat:'webp',quality:90,slots:/^(?!normal)/}),textureCompress({encoder:sharp,targetFormat:'webp',quality:94,slots:/^normal/}))
 // Lossless: pivots and centimetre-high road markings must not move.
 await write(doc,to)
}
await Promise.all([plain('Akari.glb','akari.glb'),plain('Aligned.glb','tower.glb'),plain('Bayside.glb','bayside.glb',true),plain('structure.glb','structure.glb'),plain('Equipment.glb','equipment.glb')])
for(const n of list(await io.read(join(src,'structure.glb')))){const p=n.getMesh().listPrimitives()[0];structure.push([p.getAttribute('POSITION').getArray(),p.getIndices().getArray()])}
await Promise.all(Object.keys(zones).map(zone))
for(const f of ['course.json','access.json']){const b=readFileSync(join(src,f));writeFileSync(join(out,f),b);manifest.files[f]={bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')}}
const audit=json('intersections.json')
manifest.rampProof=Object.entries(audit.art).every(([n,[a,b]])=>!a&&(!b||n.startsWith('RG_LINK_')))&&Object.values(audit.city).every(o=>!o.main&&!o.spur)
Object.assign(manifest,{crs:'EPSG:6677 local, origin E -8000 N -38000, metres; three.js (E, H, -N)',credit:'出典：国土交通省 Project PLATEAU 3D都市モデル（東京都港区 2025年度）を加工して作成',licence:'CC BY 4.0'})
writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,1))
for(const f of ['roadGraph.json','laneGraph.json','regions.json','waypoints.json'])writeFileSync(join(data,'nav',f),JSON.stringify(json(f)))
for(const f of ['Synthetic.csv','GameDesigned.json','synthetic.json','small-rings.json'])writeFileSync(join(data,'provenance',f),readFileSync(join(src,f)))
writeFileSync(join(data,'provenance','sources.json'),JSON.stringify(Object.keys(json('sources.json')),null,1))
writeFileSync(join(data,'provenance','facades.json'),JSON.stringify(city,null,1))
console.log('total',(Object.values(manifest.files).reduce((s,f)=>s+f.bytes,0)/1e6).toFixed(1)+' MB')
