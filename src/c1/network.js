// Physical contacts never grant a travel permission.
const key=p=>p.join(',')
const contained=(node,tri)=>node.edge.length===2&&node.edge.every(p=>tri.some(q=>key(p)===key(q)))&&node.xyz.every((v,i)=>v===(node.edge[0][i]+node.edge[1][i])/2)
export function findPath(graph,a,b,scope='traffic'){
 const {nodes,arcs}=graph, links=new Map()
 if(!nodes[a]||!nodes[b]||a===b)return null
 for(const e of arcs){
  const u=nodes[e.start],v=nodes[e.end]
  if(!u||!v||u.level!==v.level||!['surface','raised','subsurface'].includes(u.level))continue
  if(![u,v].every(n=>n.xyz?.length===3&&n.xyz.every(Number.isFinite)))continue
  if(scope==='surface-test'){
   const tri=graph.faces?.[e.triangle]
   if(e.scope!==scope||!tri||![u,v].every(n=>n.road===graph.road&&n.triangles.includes(e.triangle)&&contained(n,tri)))continue
  }else if(scope!=='traffic'||e.scope!=='traffic'||e.confirmed!==true||e.direction!=='forward'||e.connected!==true||![u,v].every(n=>n.confirmed===true&&n.zVerified===true))continue
  if(!links.has(e.start))links.set(e.start,[])
  links.get(e.start).push(e)
 }
 const cost=new Map([[a,0]]),prev=new Map(),queue=new Set([a])
 while(queue.size){
  let i;for(const n of queue)if(i===undefined||cost.get(n)<cost.get(i))i=n
  queue.delete(i)
  if(i===b){
   let ids=[b];while(ids[0]!==a)ids.unshift(prev.get(ids[0]))
   return {scope,ids,points:ids.map(j=>nodes[j].xyz),metres:cost.get(b)}
  }
  for(const e of links.get(i)||[]){
   const j=e.end,d=cost.get(i)+Math.hypot(...nodes[i].xyz.map((x,k)=>x-nodes[j].xyz[k]))
   if(d<(cost.get(j)??Infinity)){cost.set(j,d);prev.set(j,i);queue.add(j)}
  }
 }
 return null
}
export const modes=Object.freeze({
 Competition:{network:'trial',width:9,loop:false},FreeRoam:{network:'traffic',width:'source',loop:false},
 Sprint:{network:'trial',width:9,loop:false},TimeTrial:{network:'trial',width:9,loop:false}
})
export function configure(mode,side='inner',width=modes[mode]?.width){
 if(!Object.hasOwn(modes,mode))throw Error('unknown mode')
 const config=modes[mode]
 if(config.network==='traffic'){
  if(width!=='source')throw Error('source width only')
  return {...config,visual:'carriageways',collision:null,centerline:null,ai:'laneGraph.arcs'}
 }
 if(!['inner','outer'].includes(side)||![4.8,8,9].includes(width))throw Error('unchecked configuration')
 return {...config,width,visual:'street3c',collision:'ribbons',centerline:'shiba_'+side,ai:null}
}
export function layers(config,ribbons,makeRoad,drawRoad){
 if(config.network!=='trial')throw Error('no certified source lanes')
 const centerline=ribbons[config.centerline]
 const collision=makeRoad(centerline,config.width)
 return {centerline,collision,visual:(...args)=>drawRoad(collision,...args),ai:null}
}
export const trafficProfile=mobile=>({drivingSide:'left',density:0,maxAgents:0,mobile,updateHz:mobile?10:20,
 regions:[],permittedLevels:['surface','raised','subsurface'],spawn:[],recycle:[],signals:[],priorities:[]})
export function npcPorts({selectLane,follow,turn,signal,priority,spawn,recycle,updateDensity,resolveLevel}={}){
 return {selectLane,follow,turn,signal,priority,spawn,recycle,updateDensity,resolveLevel,
 state:{laneId:null,level:null,distanceM:0,velocityMps:0,leader:null,route:[],nextIntersection:null,signal:null,yieldTo:[],active:false}}
}
export function streetPath(g,scope='surface-test'){
 return findPath(g,g.nodes.findIndex(n=>n.role==='A'),g.nodes.findIndex(n=>n.role==='B'),scope)
}
