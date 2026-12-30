export class Sectors {
 constructor(bounds,open,dispose,clock=()=>performance.now()){
  Object.assign(this,{bounds,open,dispose,clock})
  this.cache=new Map();this.log=[];this.error=null
 }
 load(id){
  if(!Object.hasOwn(this.bounds,id))throw Error('unknown zone')
  if(this.cache.has(id))return this.cache.get(id).promise
  const entry={start:this.clock(),visible:true}
  this.cache.set(id,entry)
  entry.promise=Promise.resolve().then(()=>this.open(id)).then(obj=>{
   if(this.cache.get(id)!==entry){this.dispose(obj);return}
   obj.visible=entry.visible;entry.obj=obj
   this.log.push({event:'load',id,ms:Math.round(this.clock()-entry.start)})
   return obj
  }).catch(e=>{this.error=id;this.cache.delete(id);if(e?.name!=='AbortError')console.error(e)})
  return entry.promise
 }
 preload(ids){return Promise.all([...new Set(ids)].map(id=>this.load(id)))}
 unload(id){
  const e=this.cache.get(id);if(!e)return
  this.cache.delete(id);if(e.obj)this.dispose(e.obj)
  this.log.push({event:'unload',id})
 }
 update(p,mobile,far=false){
  const radius=mobile?340:far?900:600,retention=mobile?640:far?1220:920
  for(const [id,[a,b,c,d]] of Object.entries(this.bounds)){
   const distance=(x,y)=>Math.hypot(Math.max(a-x,x-c,0),Math.max(b-y,y-d,0))
   const now=distance(p.x,p.y),look=distance(p.x+Math.cos(p.yaw)*p.speed*2,p.y+Math.sin(p.yaw)*p.speed*2)
   if(Math.min(now,look)<radius)this.load(id)
   if(now>retention)this.unload(id)
   const e=this.cache.get(id)
   if(e){e.visible=now<radius+80;if(e.obj)e.obj.visible=e.visible}
  }
 }
}
