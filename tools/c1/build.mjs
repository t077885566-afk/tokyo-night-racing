// Builds public/assets/c1 and data/c1 from an accepted Phase4A2a folder.
// node build.mjs <Phase4A2a directory> <survey directory from survey.mjs>
// Afterwards hang the signs: node tools/signs/place.mjs public/assets/c1 <signs.webp from tools/signs/atlas.mjs>
import {NodeIO,Document} from '@gltf-transform/core'
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions'
import {quantize,reorder,textureCompress,prune,dedup} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer'
import sharp from 'sharp'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {furnish,pack,Decks} from './city.mjs'
import {ground} from './ground.mjs'
const here=dirname(fileURLToPath(import.meta.url)),[,,src,work]=process.argv
if(!work)throw Error('usage: node build.mjs <Phase4A2a directory> <survey directory>')
const out=resolve(here,'../../public/assets/c1'),data=resolve(here,'../../data/c1')
for(const d of [out,data,join(data,'nav'),join(data,'provenance')])mkdirSync(d,{recursive:true})
await MeshoptEncoder.ready;await MeshoptDecoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder})
const json=f=>JSON.parse(readFileSync(join(src,f),'utf8').replace(/^\uFEFF/,''))
const zones=json('zones.json'),manifest={version:'1.4.8',source:'Phase4A2a',files:Object.fromEntries(Object.entries(JSON.parse(readFileSync(join(out,'manifest.json'))).files).filter(([n])=>/^(akari|cockpit|rival-\w+)\.glb$/.test(n))),zones:{}}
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
const streets=readdirSync(work).filter(f=>/^street-\d+\.json$/.test(f)).map(f=>JSON.parse(readFileSync(join(work,f))))
// JR line through Hamamatsucho, read off the terrain model: ballast, not greenery.
const rail=[[1240,632],[1214,316],[1151,-24],[1088,-188],[1012,-554],[949,-819]],tower=[42.5,126.1]
async function zone(id){
 const doc=await io.read(join(src,'Fix_City_'+id+'.glb')),root=doc.getRoot(),buffer=root.listBuffers()[0],scene=root.listScenes()[0],kit=[],decks=await decksOf(doc),dem=[],houses=[]
 for(const node of list(doc)){
  const name=node.getName(),prim=node.getMesh().listPrimitives()[0]
  if(node.getMesh().listPrimitives().length!==1||node.getWorldMatrix().some((v,i)=>Math.abs(v-(i%5?0:1))>1e-6))throw Error('unexpected layout '+name)
  const P=prim.getAttribute('POSITION').getArray(),I=prim.getIndices().getArray()
  if(name.startsWith('bldg')){
   houses.push([P,I]);const tile=name.slice(5),{faces,boxes,stats}=furnish({P,I},JSON.parse(readFileSync(join(work,tile+'.json'))),near,decks),cells=new Map()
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
  }else if(name.startsWith('dem')){dem.push([P,I]);node.dispose()}
 }
 const join3=l=>{const p=[],i=[];for(const [P,I] of l){const o=p.length/3;for(const v of P)p.push(v);for(const v of I)i.push(v+o)}return {P:p,I:i}}
 const g=await ground({id,box:zones[id],dem:join3(dem),buildings:join3(houses),streets,near,decks,rail,tower,plan:json('plan_'+id+'.json')}),acc=(type,a)=>doc.createAccessor().setType(type).setArray(a).setBuffer(buffer)
 console.log(id,JSON.stringify(g.stats));city['ground_'+id]=g.stats
 const map=doc.createTexture('Ground_'+id).setMimeType('image/webp').setImage(g.image),{EXTTextureWebP}=await import('@gltf-transform/extensions');doc.createExtension(EXTTextureWebP).setRequired(true)
 {const p=g.land.pos,uv=[];for(let i=0;i<p.length;i+=3)uv.push(...g.uv([p[i],-p[i+2]]))
  scene.addChild(doc.createNode('Ground_'+id).setMesh(doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute('POSITION',acc('VEC3',new Float32Array(p))).setAttribute('NORMAL',acc('VEC3',new Float32Array(g.land.nor))).setAttribute('TEXCOORD_0',acc('VEC2',new Float32Array(uv))).setIndices(acc('SCALAR',new Uint32Array(g.land.ix))).setMaterial(doc.createMaterial('Ground').setBaseColorTexture(map).setRoughnessFactor(1).setMetallicFactor(0)))))}
 for(const [label,quads,lift] of [['Paint',g.paint,.035],['Water',g.water,0],['Bank',g.bank,0]]){if(!quads.length)continue
  const p=[],ix=[],n=[];for(const q of quads){const o=p.length/3,e=[0,1,2].map(k=>q[1][k]-q[0][k]),f=[0,1,2].map(k=>q[3][k]-q[0][k]);let m=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];const l=Math.hypot(...m)||1;m=m.map(v=>v/l);for(const v of q){p.push(v[0],v[2]+lift,-v[1]);n.push(m[0],m[2],-m[1])}ix.push(o,o+1,o+2,o,o+2,o+3)}
  scene.addChild(doc.createNode(label+'_'+id).setMesh(doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute('POSITION',acc('VEC3',new Float32Array(p))).setAttribute('NORMAL',acc('VEC3',new Float32Array(n))).setIndices(acc('SCALAR',new Uint32Array(ix))).setMaterial(doc.createMaterial(label)))))
 }
 kit.push(...g.boxes)
 await doc.transform(prune({keepAttributes:true}),dedup(),reorder({encoder:MeshoptEncoder}),quantize({quantizePosition:16,quantizeNormal:8,quantizeTexcoord:14}))
 await write(doc,'zone_'+id+'.glb');manifest.zones[id]=zones[id]
 raw('kit_'+id+'.bin',pack(kit),kit.length);raw('trees_'+id+'.bin',pack(g.trees),g.trees.length)
}
async function plain(from,to,textures){
 const doc=await io.read(join(src,from))
 if(textures)await doc.transform(textureCompress({encoder:sharp,targetFormat:'webp',quality:90,slots:/^(?!normal)/}),textureCompress({encoder:sharp,targetFormat:'webp',quality:94,slots:/^normal/}))
 // Lossless: pivots and centimetre-high road markings must not move.
 await write(doc,to)
}
// The car is built separately: tools/car/build.py, then tools/car/pack.mjs.
await Promise.all([plain('Aligned.glb','tower.glb'),plain('Bayside.glb','bayside.glb',true),plain('structure.glb','structure.glb'),plain('Equipment.glb','equipment.glb')])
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
