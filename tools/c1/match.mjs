// Finds the PLATEAU building each city triangle came from, by shared corner points.
export function matcher(list){
 const grid=new Map(),K=(x,y)=>x*73856093^y*19349663,put=(k,i)=>{const s=grid.get(k);if(s){if(s.at(-1)!==i)s.push(i)}else grid.set(k,[i])}
 list.forEach((b,i)=>{for(const [x,y] of b.points)for(const dx of [0,1])for(const dy of [0,1])put(K(Math.floor(x*8-.5)+dx,Math.floor(y*8-.5)+dy),i)})
 // Fallback: inside the bounding box of the smallest building.
 const box=list.map(b=>{let r=[1e9,1e9,-1e9,-1e9];for(const [x,y] of b.points)r=[Math.min(r[0],x),Math.min(r[1],y),Math.max(r[2],x),Math.max(r[3],y)];return r})
 const at=(x,y)=>grid.get(K(Math.round(x*8-.5+.0),Math.round(y*8-.5+.0)))??[]
 return tri=>{
  const n=new Map();for(const [x,y] of tri)for(const i of new Set([...at(x,y),...(grid.get(K(Math.floor(x*8),Math.floor(y*8)))??[])]))n.set(i,(n.get(i)||0)+1)
  let best=-1,k=1;for(const [i,c] of n)if(c>k||c===k&&best>=0&&box[i][2]-box[i][0]<box[best][2]-box[best][0]){best=i;k=c}
  if(best>=0)return [best,k]
  const x=(tri[0][0]+tri[1][0]+tri[2][0])/3,y=(tri[0][1]+tri[1][1]+tri[2][1])/3;let area=1e9
  box.forEach((r,i)=>{const s=(r[2]-r[0])*(r[3]-r[1]);if(x>r[0]-.3&&x<r[2]+.3&&y>r[1]-.3&&y<r[3]+.3&&s<area){area=s;best=i}})
  return [best,0]
 }
}
