export class RampGate {
 constructor(data,link,{proof=false}={}){
  this.data=data;this.link=link;this.renderers=[]
  const {center,start,end}=link
  const gap=(a,b)=>Math.hypot(...a.slice(0,3).map((x,i)=>x-b[i]))
  const near=(a,b)=>gap(a,b)<.01
  this.usable=proof&&center.length===end-start+1&&near(center[0],data.rows[start])&&near(center.at(-1),data.rows[end])&&
   center.every((p,i)=>p.every(Number.isFinite)&&Math.abs(p[2]-data.rows[i+start][2])<.03&&(!i||(gap(p,center[i-1])<1.35&&gap(p,center[i-1])>.6&&Math.abs(p[2]-center[i-1][2])<.09)))
  this.setMode('Competition')
 }
 bind(root){
  root.traverse(o=>{if(o.isMesh&&o.name.startsWith('RG_LINK_'))this.renderers.push(o)})
  if(this.renderers.length!==3)throw Error('gate asset mismatch')
  this.setMode(this.mode)
 }
 setMode(mode){
  if(!['Competition','TimeTrial','Sprint','FreeRoam'].includes(mode))throw Error('unknown access')
  this.mode=mode
  const open=mode==='FreeRoam'&&this.usable
  this.links=[
   {id:'LINK',from:this.link.start,to:this.link.end,open,collision:!open,npcMerge:null,cityExit:null},
   {id:'SERVICE',open:false,collision:true,reason:'missing downstream connection',npcMerge:null,cityExit:null}]
  this.edges=this.links.filter(x=>x.open).map(e=>[e.from,e.to])
  for(const o of this.renderers)o.visible=!open
  return this.links
 }
 route(id){
  if(id==='MAIN')return this.data
  if(!this.links.some(e=>e.id===id&&e.open))throw Error('closed ramp')
  const {center,start,end}=this.link,rows=this.data.rows.slice()
  for(let i=1;i<center.length-1;i++){
   const a=center[i-1],b=center[i+1],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)
   const w=4.6+4.4*Math.max(0,1-Math.min(i,end-start-i)/18)
   rows[start+i]=[...center[i],-dy/l,dx/l,w]
  }
  return {...this.data,rows}
 }
}
