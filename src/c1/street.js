import * as T from 'three';
export const V=(p,h=0)=>new T.Vector3(p[0],p[2]+h,-p[1]);
function grain(scale,base,spread){
 const c=document.createElement('canvas');c.width=c.height=512;
 const ctx=c.getContext('2d'),im=ctx.createImageData(512,512);
 let seed=585;
 for(let i=0;i<im.data.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const n=base+spread*(seed/4294967296-.5);
  im.data.set([n,n+2,n+6,255],i)
 }
 ctx.putImageData(im,0,0);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(scale,scale);t.anisotropy=4;return t
}
// Built on demand: the other circuits never create these canvases.
function materials(){
 const flat=color=>new T.MeshLambertMaterial({color,side:T.DoubleSide});
 const asphalt=new T.MeshStandardMaterial({map:grain(.32,79,49),roughness:.88,side:T.DoubleSide});
 const concrete=new T.MeshStandardMaterial({map:grain(.45,174,42),side:T.DoubleSide});
 const plain=flat(0x46515d),edge=flat(0x909ba6),paint=flat(0xfdfcf1),cap=flat(0xcfd3cf);
 const glow=new T.MeshBasicMaterial({color:0xffedbd}),pole=flat(0x505764),reflect=new T.MeshBasicMaterial({color:0xffbf55});
 const cube=new T.BoxGeometry(1,1,1);
 return {asphalt,concrete,plain,edge,paint,cap,glow,pole,reflect,cube}
}
export function street(t,dir,lo,hi){
 const group=new T.Group(),lamps=[],M=materials(),{asphalt,concrete,plain,edge,paint,cap,glow,pole,reflect,cube}=M;
 function blocks(material,items){
  const mesh=new T.InstancedMesh(cube,material,items.length);
  const o=new T.Object3D();
  items.forEach(([pos,angle,w,h,l],i)=>{o.position.copy(pos);o.rotation.y=angle+Math.PI/2;o.scale.set(w,h,l);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)});
  group.add(mesh)
 }
 function ribbon(name,material,start,end,a,b,h,k,skip=0){
  const verts=[],uv=[],indices=[];
  for(let i=start;i<=end;i++){
   const r=t.rows[i],j=(i-start)*2;
   for(const [l,z] of [[a,h],[b,k]]){
    const edgeL=Math.abs(l)>2?l+Math.sign(l)*(r.half-t.half):l;const p=V(r.points[1]).lerp(V(r.points[l<0?0:2]),Math.abs(edgeL)/r.half);
    const base=z+.045;
    verts.push(p.x,p.y+base,p.z);uv.push(l+z,t.d[i])
   }
   if(j&&(!skip||t.d[i]%skip<3))indices.push(j-2,j,j-1,j-1,j,j+1)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
  const m=new T.Mesh(g,material);m.name=name;group.add(m)
 }
 const end=t.rows.length-1,split=dir==='inner'?t.d.findIndex(s=>s>=160):t.d.findIndex(s=>s>=t.length-160);
 const posts=[],led=[],markers=[];
 for(const [start,last,art] of [[0,1110,true],[1390,end,true]].filter(([a,b])=>a<b)){
  for(const sign of [1,-1]){
   const x=sign*t.half;
   ribbon('Collision Road',art?asphalt:plain,start,last,0,x,0,0);
   ribbon('Barrier Collision',art?concrete:edge,start,last,x,x,0,.86);
   ribbon('Cap',cap,start,last,x,x+.17*sign,.86,.86);
   ribbon('Fog line',paint,start,last,x-.34*sign,x-.21*sign,.018,.018);
   if(art)ribbon('Footing',edge,start,last,x-.06*sign,x,.01,.22)
  }
  if(t.width>=8)ribbon('Lane',paint,start,last,-.07,.07,.018,.018,10)
  if(!art)continue;
  let prev=-100;
  for(let i=start+3;i<last;i++){
   const r=t.rows[i];
   if(i%7===0)for(const s of [-1,1])markers.push([V(r.points[s===1?2:0],.70).add(new T.Vector3(-r.nx*s*.02,0,r.ny*s*.02)),r.angle,.06,.115,.28]);
   if(t.d[i]-prev<23)continue;prev=t.d[i];
   const n=new T.Vector3(r.nx,0,-r.ny),p=V(r.points[0]).addScaledVector(n,-.08);
   posts.push([p.clone().add(new T.Vector3(0,3.6,0)),r.angle,.15,7.32,.15],[p.clone().addScaledVector(n,1.25).add(new T.Vector3(0,7.22,0)),r.angle,2.6,.12,.14]);
   const bulb=p.clone().addScaledVector(n,2.4);bulb.y+=7.09;led.push([bulb,r.angle,1.28,.19,.54]);lamps.push(bulb)
  }
 }
 blocks(pole,posts);blocks(glow,led);blocks(reflect,markers);
 return {group,lamps,dispose(){for(const obj of group.children){if(obj.isInstancedMesh)obj.dispose();else obj.geometry.dispose()}for(const m of Object.values(M)){m.map?.dispose();m.dispose()}}}
}
