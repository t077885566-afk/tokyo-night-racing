import * as T from 'three';

// A cockpit-only scene keeps the interior fixed to the driver's eye while the
// main camera, physics and external car models stay in world space.
export function mirrorPose(position, tangent, left, kind) {
  const side=kind==='left'?1:kind==='right'?-1:0;
  return {
    position:position.clone().addScaledVector(tangent,-2.25).addScaledVector(left,side*1.05).add(new T.Vector3(0,1.55,0)),
    direction:tangent.clone().negate().addScaledVector(left,side*.28).normalize(),
  };
}
export const steeringWheelTarget=(steer)=>steer*.7;
const basic=(color)=>new T.MeshBasicMaterial({color,side:T.DoubleSide});
const metal=(color,roughness=.48)=>new T.MeshStandardMaterial({color,roughness,metalness:.25,side:T.DoubleSide});
export function createCockpit(renderer){
 const scene=new T.Scene(), camera=new T.OrthographicCamera(-1.78,1.78,1,-1,.01,20);
 camera.position.set(0,0,7);camera.lookAt(0,0,0);
 scene.add(new T.HemisphereLight(0xcce9ff,0x2b3444,2.3));
 const light=new T.DirectionalLight(0xadcaff,1.7);light.position.set(-3,5,6);scene.add(light);
 const layout=new T.Group();scene.add(layout);
 const carbon=basic(0x121a26), trim=basic(0x263546), shadow=basic(0x080d16), stitching=basic(0x44bdc6);
 const paint=metal(0x318ca4,.31), hoodDark=metal(0x1c5267,.4), hoodLight=metal(0x4baabd,.37);
 function polygon(points,material,z=0,parent=layout){
   const s=new T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
   const mesh=new T.Mesh(new T.ShapeGeometry(s),material);mesh.position.z=z;parent.add(mesh);return mesh;
 }
 function rect(w,h,x,y,z,material,parent=layout){const m=new T.Mesh(new T.PlaneGeometry(w,h),material);m.position.set(x,y,z);parent.add(m);return m}
 // The bonnet is visibly outside of the windscreen, ahead of the dashboard.
 polygon([[-.65,-.60],[-.37,-.30],[-.20,-.24],[.20,-.24],[.37,-.30],[.65,-.60]],paint,-.02);
 polygon([[-.35,-.30],[-.20,-.24],[-.15,-.60],[-.48,-.60]],hoodDark,.005);
 polygon([[.35,-.30],[.20,-.24],[.15,-.60],[.48,-.60]],hoodDark,.005);
 polygon([[-.17,-.25],[.17,-.25],[.12,-.29],[-.12,-.29]],hoodLight,.01);
 // Roof lining and slim windscreen pillars.
 polygon([[-1,1],[-.98,.79],[-.87,.36],[-.73,-.48],[-.90,-.56],[-1,-.26]],carbon,.04);
 polygon([[1,1],[.98,.79],[.87,.36],[.73,-.48],[.90,-.56],[1,-.26]],carbon,.04);
 polygon([[-1,1],[1,1],[1,.93],[-1,.93]],shadow,.045);
 polygon([[-.985,.84],[-.94,.74],[-.80,-.45],[-.84,-.43]],trim,.06);
 polygon([[.985,.84],[.94,.74],[.80,-.45],[.84,-.43]],trim,.06);
 // Contoured dashboard, fascia and instrument hood.
 polygon([[-1,-.48],[-.84,-.44],[-.55,-.43],[-.29,-.46],[-.18,-.39],[.20,-.39],[.36,-.48],[.70,-.44],[1,-.50],[1,-1],[-1,-1]],carbon,.12);
 polygon([[-1,-.52],[-.77,-.48],[-.45,-.49],[-.27,-.53],[-.18,-.47],[.20,-.47],[.36,-.54],[.70,-.49],[1,-.55],[1,-.60],[.70,-.54],[.36,-.59],[.20,-.51],[-.18,-.51],[-.27,-.58],[-.45,-.54],[-.77,-.53],[-1,-.57]],trim,.14);
 polygon([[-1,-.66],[-.62,-.62],[-.45,-.68],[-.45,-1],[-1,-1]],shadow,.16);
 polygon([[1,-.66],[.62,-.62],[.45,-.68],[.45,-1],[1,-1]],shadow,.16);
 for(let side of [-1,1]){
  for(let i=0;i<5;i++)rect(.115,.011,side*(.72+i*.003),-.68-i*.028,.18,trim);
  rect(.16,.012,side*.72,-.83,.19,stitching);
 }
 // Dynamic digital race cluster in an actual dashboard-mounted display.
 const gaugeCanvas=document.createElement('canvas');gaugeCanvas.width=640;gaugeCanvas.height=220;
 const ctx=gaugeCanvas.getContext('2d'),gaugeTex=new T.CanvasTexture(gaugeCanvas);gaugeTex.colorSpace=T.SRGBColorSpace;
 const cluster=new T.Group();cluster.position.set(.02,-.53,.23);scene.add(cluster);
 const clusterFrame=rect(.87,.30,0,0,0,shadow,cluster);
 const clusterScreen=rect(.81,.245,0,0,.01,new T.MeshBasicMaterial({map:gaugeTex,toneMapped:false}),cluster);
 const wheel=new T.Group();wheel.position.set(.02,-.77,.62);scene.add(wheel);
 const rim=metal(0x19212b,.75),hub=metal(0x364455,.5);
 const ring=new T.Mesh(new T.TorusGeometry(.29,.045,12,56),rim);wheel.add(ring);
 const outer=new T.Mesh(new T.TorusGeometry(.29,.009,6,56),trim);outer.position.z=.039;wheel.add(outer);
 const spoke=(x,y,rot)=>{let m=new T.Mesh(new T.BoxGeometry(.095,.24,.035),hub);m.position.set(x,y,0);m.rotation.z=rot;wheel.add(m)};
 spoke(-.13,.01,Math.PI/2.4);spoke(.13,.01,-Math.PI/2.4);spoke(0,-.12,0);
 const center=new T.Mesh(new T.CylinderGeometry(.105,.12,.07,12),rim);center.rotation.x=Math.PI/2;center.position.z=.04;wheel.add(center);
 const badge=new T.Mesh(new T.CircleGeometry(.026,16),stitching);badge.position.z=.081;wheel.add(badge);
 const stripe=new T.Mesh(new T.BoxGeometry(.035,.067,.025),basic(0xf1b34e));stripe.position.set(0,.292,.034);wheel.add(stripe);
 // Independent low-resolution live rear-facing views. Each texture is flipped
 // horizontally so vehicles on the driver's left appear on the mirror's left.
 const rearCamera=new T.PerspectiveCamera(64,2.6,.2,650);
 const mirrors=[
  {kind:'center',x:0,y:.67,w:.39,h:.205},
  {kind:'left',x:-.82,y:-.13,w:.25,h:.175},
  {kind:'right',x:.82,y:-.13,w:.25,h:.175}
 ].map(m=>{
  const rt=new T.WebGLRenderTarget(m.kind==='center'?420:256,m.kind==='center'?150:112,{depthBuffer:true});
  rt.texture.repeat.x=-1;rt.texture.offset.x=1;
  rect(m.w+.023,m.h+.036,m.x,m.y,.44,shadow);
  rect(m.w+.008,m.h+.012,m.x,m.y,.46,trim);
  const screen=rect(m.w,m.h,m.x,m.y,.48,new T.MeshBasicMaterial({map:rt.texture,toneMapped:false}));
  return {...m,rt,screen};
 });
 rect(.024,.125,0,.837,.43,shadow);
 let active=false,mirrorIndex=0,mirrorTimer=0,angle=0,lastGauge='';
 function setAspect(aspect){
  camera.left=-aspect;camera.right=aspect;camera.updateProjectionMatrix();layout.scale.x=aspect;
  // Keep circular controls circles, even on ultrawide or portrait displays.
  cluster.scale.setScalar(Math.min(1,aspect/1.25));wheel.scale.copy(cluster.scale).multiplyScalar(.78);
 }
 function gauges(car,steer,dt){
  angle+=(steeringWheelTarget(steer)-angle)*(1-Math.exp(-dt*13));wheel.rotation.z=angle;
  const kph=Math.round(car.speed*3.6),boost=Math.round(car.boost);
  const key=[kph,boost,car.drift,car.impact>0].join(',');if(key===lastGauge)return;lastGauge=key;
  ctx.fillStyle='#09131e';ctx.fillRect(0,0,640,220);
  ctx.fillStyle='#375268';ctx.fillRect(24,21,592,3);
  for(let i=0;i<24;i++){ctx.fillStyle=i<Math.round(kph/13)?i>19?'#ffb54a':'#5ce6ec':'#203645';ctx.fillRect(24+i*24,30,19,15)}
  ctx.fillStyle='#8ba4b5';ctx.font='bold 18px sans-serif';ctx.fillText('SPEED / KM/H',28,82);ctx.fillText('BOOST',446,82);
  ctx.fillStyle='#edf9ff';ctx.font='bold 72px sans-serif';ctx.fillText(String(kph).padStart(3,'0'),25,158);
  
  ctx.fillStyle='#263b4a';ctx.fillRect(446,99,169,15);ctx.fillStyle='#66e5ec';ctx.fillRect(446,99,169*boost/100,15);
  ctx.font='bold 22px sans-serif';ctx.fillText(boost+'%',522,149);
  ctx.fillStyle=car.impact>0?'#ff7a72':'#eabf68';ctx.font='bold 17px sans-serif';ctx.fillText(car.drift?'DRIFT':car.impact>0?'IMPACT':'',25,192);
  gaugeTex.needsUpdate=true;
 }
 function updateMirrors(world,position,tangent,left,dt){
  mirrorTimer+=dt;
  let count=0;if(!active){active=true;count=3;mirrorTimer=0}else if(mirrorTimer>=1/18){count=1;mirrorTimer=0}
  for(let i=0;i<count;i++){
    const m=mirrors[mirrorIndex++%mirrors.length],pose=mirrorPose(position,tangent,left,m.kind);
    rearCamera.position.copy(pose.position);rearCamera.lookAt(pose.position.clone().add(pose.direction));rearCamera.aspect=m.rt.width/m.rt.height;rearCamera.fov=m.kind==='center'?66:73;rearCamera.updateProjectionMatrix();
    renderer.setRenderTarget(m.rt);renderer.render(world,rearCamera);
  }
  renderer.setRenderTarget(null);
 }
 function draw(){const previous=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,camera);renderer.autoClear=previous}
 return {setAspect,gauges,updateMirrors,draw,hide(){active=false},scene,camera,mirrors};
}
