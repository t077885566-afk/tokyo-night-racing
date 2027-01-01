import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SIZE,TILES,NEON,METAL} from '../src/c1/sign-tiles.js'
const file=n=>readFileSync(new URL('../public/assets/c1/'+n,import.meta.url)),manifest=JSON.parse(file('manifest.json'))
function kit(name){
 const b=file(name),n=b.readUInt32LE(0),head=JSON.parse(b.subarray(4,4+n)),total=head.reduce((s,c)=>s+c.count,0),out=[]
 assert.equal(b.length,4+n+total*20,name+' length')
 for(const c of head)for(let i=c.from;i<c.from+c.count;i++){const q=j=>b.readUInt16LE(4+n+i*16+j*2);out.push({l:q(4)/200,h:q(5)/200,d:q(6)/200,kind:b[4+n+total*16+i*4+3]})}
 return out
}
test('sign designs fill the picture without overlapping',()=>{
 assert.equal(TILES.length,44);assert.equal(TILES.reduce((s,[,,w,h])=>s+w*h,0),SIZE*SIZE)
 TILES.forEach(([x,y,w,h],i)=>{assert.ok(x>=0&&y>=0&&x+w<=SIZE&&y+h<=SIZE);for(const [a,b,c,d] of TILES.slice(i+1))assert.ok(x+w<=a||a+c<=x||y+h<=b||b+d<=y)})
 assert.ok(NEON.every(n=>n<TILES.length)&&METAL>=TILES.length)
})
test('every zone has its signs and no blank signboards are left',()=>{
 assert.ok(manifest.files['signs.webp']);let count=0
 for(const z of Object.keys(manifest.zones)){
  for(const s of kit('signs_'+z+'.bin')){
   if(s.kind===METAL)continue;count++;assert.ok(s.kind<TILES.length,'design '+s.kind)
   const [,,w,h]=TILES[s.kind],shown=Math.max(s.l,s.d)/s.h;assert.ok(shown/(w/h)>.66&&shown/(w/h)<1.5,`design ${s.kind} is stretched`);assert.equal(s.l<s.d,s.kind<16)
  }
  assert.ok(kit('kit_'+z+'.bin').every(b=>b.kind!==3),z)
 }
 assert.ok(count>1500,String(count))
})
test('C1 assets stay below 40 MB, each below 25 MB',()=>{const s=Object.values(manifest.files).map(f=>f.bytes);assert.ok(Math.max(...s)<25e6);assert.ok(s.reduce((a,b)=>a+b)<40e6)})
