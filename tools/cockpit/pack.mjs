// node pack.mjs <raw.glb> <out.glb> — uses the packages installed in tools/c1.
import {createRequire} from 'node:module'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {statSync} from 'node:fs'
const need=createRequire(new URL('../c1/build.mjs',import.meta.url)),load=n=>import(pathToFileURL(need.resolve(n)))
const {NodeIO}=await load('@gltf-transform/core'),{ALL_EXTENSIONS}=await load('@gltf-transform/extensions'),F=await load('@gltf-transform/functions'),{MeshoptEncoder}=await load('meshoptimizer')
await MeshoptEncoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder}),d=await io.read(process.argv[2])
await d.transform(F.dedup(),F.weld(),F.meshopt({encoder:MeshoptEncoder,level:'high'}))
await io.write(process.argv[3],d);console.log(d.getRoot().listNodes().map(n=>n.getName()).join(' '),(statSync(process.argv[3]).size/1e3).toFixed(0)+' kB')
