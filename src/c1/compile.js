/** Waits until the driver has linked the materials of `scene`. three's compileAsync throws from a
 * timer, and never settles, when one of them is disposed meanwhile (leaving a race, a zone falling
 * behind); here such materials simply no longer count. */
export function compiled(renderer,scene,camera,target=null,wait=f=>setTimeout(f,10)){
 const left=renderer.compile(scene,camera,target)
 return new Promise(done=>{
  const check=()=>{
   for(const m of left){const p=renderer.properties.get(m).currentProgram;if(!p||p.isReady())left.delete(m)}
   if(left.size)wait(check);else done()
  }
  wait(check)
 })
}
