import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
/** Fetches C1 files relative to the page, so any Pages sub-path works.
 * Content hashes in the query make a new release replace cached files. */
export async function openAssets(version,signal,base=new URL('assets/c1/',document.baseURI)){
 const get=async(name,query,progress)=>{
  let res;try{res=await fetch(new URL(name+query,base),{signal})}catch(e){throw e.name==='AbortError'?e:Error('無法連線下載 '+name)}
  if(!res.ok)throw Error('下載 '+name+' 失敗（HTTP '+res.status+'）')
  if(!progress||!res.body)return res.arrayBuffer()
  const parts=[],reader=res.body.getReader();let size=0
  for(;;){const {done,value}=await reader.read();if(done)break;parts.push(value);size+=value.length;progress(size)}
  const all=new Uint8Array(size);let at=0;for(const p of parts){all.set(p,at);at+=p.length}
  return all.buffer
 }
 const parse=b=>JSON.parse(new TextDecoder().decode(b))
 const manifest=parse(await get('manifest.json','?v='+version))
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const file=async(name,progress)=>{
  const info=manifest.files[name];if(!info)throw Error('資產清單缺少 '+name)
  const b=await get(name,'?h='+info.sha256.slice(0,12),progress)
  if(b.byteLength!==info.bytes)throw Error(name+' 內容不完整')
  return b
 }
 return {manifest,bytes:file,json:async(n,p)=>parse(await file(n,p)),model:async(n,p)=>(await loader.parseAsync(await file(n,p),'')).scene}
}
