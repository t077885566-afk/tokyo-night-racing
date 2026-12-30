import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {facadeLayers,plant,LAYERS} from '../src/c1/facade.js'
const dir=new URL('../public/assets/c1/',import.meta.url),read=f=>readFileSync(new URL(f,dir)),json=f=>JSON.parse(read(f))
const manifest=json('manifest.json'),course=json('course.json'),access=json('access.json')
function boxes(zone,kind='kit'){
 const b=read(kind+'_'+zone+'.bin'),n=b.readUInt32LE(0),head=JSON.parse(b.subarray(4,4+n)),total=head.reduce((s,c)=>s+c.count,0),o=4+n,out=[]
 for(const c of head)for(let i=c.from;i<c.from+c.count;i++){const u=k=>b.readUInt16LE(o+i*16+k*2);out.push({x:c.x+u(0)/256,y:c.y+u(1)/256,z:u(2)/128-20,yaw:u(3)/65535*2*Math.PI,l:u(4)/200,h:u(5)/200,d:u(6)/200})}
 assert.equal(b.length,o+total*20);return {head,out}
}
test('every zone ships a readable kit and facade attributes',()=>{
 let total=0
 for(const id of Object.keys(manifest.zones)){
  const {out}=boxes(id);assert.equal(out.length,manifest.files['kit_'+id+'.bin'].boxes);total+=out.length
  const g=read('zone_'+id+'.glb'),n=g.readUInt32LE(12),j=JSON.parse(g.subarray(20,20+n)),b=j.nodes.filter(x=>x.name?.startsWith('bldg'))
  assert.ok(b.length);for(const x of b)for(const p of j.meshes[x.mesh].primitives)for(const a of ['NORMAL','TEXCOORD_0','_INFO','_TINT'])assert.ok(a in p.attributes,x.name+' '+a)
 }
 assert.ok(total>50000)
})
test('no added volume reaches into the driving space',()=>{
 const grid=new Map(),K=(x,y)=>Math.floor(x/8)+','+Math.floor(y/8),half=5.6
 for(const r of [...course.rows,...access.center]){const k=K(r[0],r[1]);(grid.get(k)??grid.set(k,[]).get(k)).push(r)}
 const bad=[]
 for(const id of Object.keys(manifest.zones))for(const b of [...boxes(id).out,...boxes(id,'trees').out]){
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw),n=Math.max(1,Math.ceil(b.l/1.5))
  points:for(let i=0;i<=n;i++)for(const v of [-.5,.5]){
   const u=(i/n-.5)*b.l,x=b.x+u*c-v*b.d*s,y=b.y+u*s+v*b.d*c
   for(let p=-1;p<2;p++)for(let q=-1;q<2;q++)for(const r of grid.get(K(x+p*8,y+q*8))??[])if(Math.hypot(r[0]-x,r[1]-y)<half&&b.z+b.h>r[2]-.2&&b.z<r[2]+5.5){bad.push([id,x,y,b.z]);break points}
  }
 }
 assert.deepEqual(bad.slice(0,5),[])
})
test('ground, water and road paint are part of the zones the course crosses',()=>{
 for(const id of ['city','53393588','53393598']){
  const g=read('zone_'+id+'.glb'),n=g.readUInt32LE(12),j=JSON.parse(g.subarray(20,20+n)),names=j.nodes.map(x=>x.name)
  for(const k of ['Ground_','Paint_','Water_','Bank_'])assert.ok(names.includes(k+id),k+id)
  assert.equal(boxes(id,'trees').out.length,manifest.files['trees_'+id+'.bin'].boxes)
 }
})
test('facade layers are complete and the kit becomes culled instanced cells',()=>{
 const {size,color,relief}=facadeLayers(64);assert.equal(color.length,size*size*4*LAYERS);assert.equal(relief.length,color.length)
 const f=read('kit_city.bin'),root=plant(f.buffer.slice(f.byteOffset,f.byteOffset+f.length),null);assert.equal(root.children.reduce((s,g)=>s+g.children[0].geometry.instanceCount,0),manifest.files['kit_city.bin'].boxes)
 root.userData.lod({x:0,z:0},130,360);const shown=root.children.filter(g=>g.visible);assert.ok(shown.length&&shown.length<root.children.length)
 root.userData.lod({x:1e5,z:0},130,360);assert.ok(root.children.every(g=>!g.visible))
})
