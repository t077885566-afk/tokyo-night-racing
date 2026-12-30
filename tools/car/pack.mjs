// Compresses the exported car into the game and refreshes its manifest entry: node tools/car/pack.mjs <exported .glb> [name in the game, default akari]
import {createRequire} from 'node:module'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
const need=createRequire(new URL('../c1/build.mjs',import.meta.url)),load=n=>import(pathToFileURL(need.resolve(n)))
const {NodeIO}=await load('@gltf-transform/core'),{ALL_EXTENSIONS,EXTMeshoptCompression}=await load('@gltf-transform/extensions')
const {weld,dedup,prune,reorder,quantize}=await load('@gltf-transform/functions'),{MeshoptEncoder,MeshoptDecoder}=await load('meshoptimizer')
await MeshoptEncoder.ready;await MeshoptDecoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder})
const name=(process.argv[3]||'akari')+'.glb',doc=await io.read(process.argv[2]),root=doc.getRoot()
for(const m of root.listMeshes())for(const p of m.listPrimitives())p.setAttribute('TEXCOORD_0',null) // no textures on the car
// Positions stay float so that the wheel pivots do not move.
await doc.transform(weld(),dedup(),prune(),reorder({encoder:MeshoptEncoder}),quantize({pattern:/^NORMAL$/,quantizeNormal:10}))
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE})
const b=await io.writeBinary(doc),out=new URL('../../public/assets/c1/',import.meta.url),file=new URL('manifest.json',out),manifest=JSON.parse(readFileSync(file))
const triangles=root.listMeshes().flatMap(m=>m.listPrimitives()).reduce((s,p)=>s+p.getIndices().getCount()/3,0)
writeFileSync(fileURLToPath(new URL(name,out)),b)
manifest.files[name]={bytes:b.length,sha256:createHash('sha256').update(b).digest('hex'),triangles}
writeFileSync(file,JSON.stringify(manifest,null,1));console.log((b.length/1e3).toFixed(0)+' kB',triangles,'triangles',root.listMeshes().flatMap(m=>m.listPrimitives()).length,'draws')
