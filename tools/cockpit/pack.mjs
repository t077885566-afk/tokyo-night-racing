// Compresses the cockpit into the game and refreshes its manifest entry: node tools/cockpit/pack.mjs <raw .glb from build.py>
import {createRequire} from 'node:module'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
const need=createRequire(new URL('../c1/build.mjs',import.meta.url)),load=n=>import(pathToFileURL(need.resolve(n)))
const {NodeIO}=await load('@gltf-transform/core'),{ALL_EXTENSIONS}=await load('@gltf-transform/extensions'),F=await load('@gltf-transform/functions'),{MeshoptEncoder}=await load('meshoptimizer')
await MeshoptEncoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder}),d=await io.read(process.argv[2])
await d.transform(F.dedup(),F.weld(),F.meshopt({encoder:MeshoptEncoder,level:'high'}))
const b=await io.writeBinary(d),out=new URL('../../public/assets/c1/',import.meta.url),file=new URL('manifest.json',out),manifest=JSON.parse(readFileSync(file))
const triangles=d.getRoot().listMeshes().flatMap(m=>m.listPrimitives()).reduce((s,p)=>s+p.getIndices().getCount()/3,0)
writeFileSync(fileURLToPath(new URL('cockpit.glb',out)),b);manifest.files['cockpit.glb']={bytes:b.length,sha256:createHash('sha256').update(b).digest('hex'),triangles}
writeFileSync(file,JSON.stringify(manifest,null,1));console.log(d.getRoot().listNodes().map(n=>n.getName()).join(' '),(b.length/1e3).toFixed(0)+' kB',triangles)
