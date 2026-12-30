import * as T from 'three';

// A cockpit-only scene keeps the interior fixed to the driver's eye while the
// main camera, physics and external car models stay in world space.
// `trim` turns a mirror from its default aim: degrees, positive to the car's left and up.
export function mirrorPose(position, tangent, left, kind, trim) {
  const side=kind==='left'?1:kind==='right'?-1:0;
  return {
    position:position.clone().addScaledVector(tangent,-2.25).addScaledVector(left,side*1.05).add(new T.Vector3(0,1.55,0)),
    direction:turn(tangent.clone().negate().addScaledVector(left,side*.28).normalize(),trim),
  };
}
function turn(direction,trim){
  if(!trim||!trim.yaw&&!trim.pitch)return direction;
  const up=new T.Vector3(0,1,0);direction.applyAxisAngle(up,-trim.yaw*Math.PI/180);
  return direction.applyAxisAngle(direction.clone().cross(up).normalize(),trim.pitch*Math.PI/180);
}
export const steeringWheelTarget=(steer)=>steer*.7;
// Track-left is positive, whereas screen-left is negative.
export const normalizeDriverSide=(side)=>side==='left'?'left':'right';
export function driverSeatLayout(side,aspect=1.78){
 const left=normalizeDriverSide(side)==='left';
 return {screenX:(left?-1:1)*.29*aspect,lateral:left?.38:-.38};
}
const basic=(color)=>new T.MeshBasicMaterial({color,side:T.DoubleSide});
const metal=(color,roughness=.48)=>new T.MeshStandardMaterial({color,roughness,metalness:.25,side:T.DoubleSide});
export function createCockpit(renderer){
 const scene=new T.Scene(), camera=new T.OrthographicCamera(-1.78,1.78,1,-1,.01,20);
 camera.position.set(0,0,7);camera.lookAt(0,0,0);
 scene.add(new T.HemisphereLight(0xcce9ff,0x2b3444,2.3));
 const light=new T.DirectionalLight(0xadcaff,1.7);light.position.set(-3,5,6);scene.add(light);
 const layout=new T.Group();scene.add(layout);
 const carbon=basic(0x121a26), trim=basic(0x263546), shadow=basic(0x080d16), stitching=basic(0x44bdc6);
 const paint=metal(0x245c70,.42), hoodDark=metal(0x1c3647,.5);
 const dashTop=basic(0x1e2935),dashTexture=basic(0x151f29),silver=basic(0x617179),seam=basic(0x394956);
 function polygon(points,material,z=0,parent=layout){
   const s=new T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
   const mesh=new T.Mesh(new T.ShapeGeometry(s),material);mesh.position.z=z;parent.add(mesh);return mesh;
 }
 function rect(w,h,x,y,z,material,parent=layout){const m=new T.Mesh(new T.PlaneGeometry(w,h),material);m.position.set(x,y,z);parent.add(m);return m}
 // From the driver's eye the bonnet is just a narrow glimpse above the dash.
 // Keep the bulk of the body below the windscreen sill.
 polygon([[-.78,-.58],[-.58,-.37],[-.39,-.325],[-.14,-.315],[.14,-.315],[.39,-.325],[.58,-.37],[.78,-.58]],paint,-.02);
 polygon([[-.58,-.37],[-.39,-.325],[-.34,-.36],[-.53,-.42]],hoodDark,.005);
 polygon([[.58,-.37],[.39,-.325],[.34,-.36],[.53,-.42]],hoodDark,.005);
 // Roof lining and slim windscreen pillars.
 polygon([[-1,1],[-.98,.79],[-.87,.36],[-.73,-.48],[-.90,-.56],[-1,-.26]],carbon,.04);
 polygon([[1,1],[.98,.79],[.87,.36],[.73,-.48],[.90,-.56],[1,-.26]],carbon,.04);
 polygon([[-1,1],[1,1],[1,.93],[-1,.93]],shadow,.045);
 polygon([[-.985,.84],[-.94,.74],[-.80,-.45],[-.84,-.43]],trim,.06);
 polygon([[.985,.84],[.94,.74],[.80,-.45],[.84,-.43]],trim,.06);
 // Higher, curved dashboard sill and a layered, dark cockpit fascia.
 polygon([[-1,-.38],[-.84,-.35],[-.63,-.33],[-.36,-.35],[-.25,-.35],[-.18,-.35],[.20,-.35],[.28,-.35],[.53,-.35],[.8,-.33],[1,-.38],[1,-1],[-1,-1]],carbon,.12);
 polygon([[-1,-.38],[-.84,-.35],[-.63,-.33],[-.36,-.35],[-.25,-.35],[-.18,-.35],[.20,-.35],[.28,-.35],[.53,-.35],[.8,-.33],[1,-.38],[1,-.51],[.8,-.47],[.53,-.46],[.28,-.50],[.2,-.50],[-.18,-.50],[-.25,-.50],[-.63,-.46],[-.84,-.47],[-1,-.52]],dashTop,.135);
 polygon([[-1,-.54],[-.77,-.50],[-.45,-.51],[-.27,-.56],[-.18,-.48],[.20,-.48],[.36,-.57],[.70,-.52],[1,-.56],[1,-.59],[.70,-.55],[.36,-.60],[.20,-.51],[-.18,-.51],[-.27,-.59],[-.45,-.54],[-.77,-.53],[-1,-.57]],trim,.14);
 polygon([[-1,-.67],[-.62,-.63],[-.43,-.68],[-.40,-1],[-1,-1]],dashTexture,.16);
 polygon([[1,-.67],[.62,-.63],[.43,-.68],[.40,-1],[1,-1]],dashTexture,.16);
 // Recessed air vents with slats and satin surrounds.
 for(let side of [-1,1]){
  const x=side*.73;
  rect(.19,.17,x,-.59,.175,trim);
  rect(.17,.145,x,-.59,.18,shadow);
  for(let i=0;i<5;i++)rect(.143,.009,x,-.54-i*.024,.19,silver);
  rect(.011,.103,x,-.59,.20,trim);
  rect(.22,.009,x,-.72,.19,seam);
  rect(.15,.006,x,-.75,.19,stitching);
 }
 // Simple center-console controls below the dash, visible around the wheel.
 for(let side of [-1,1]){
  for(let i=0;i<3;i++)rect(.04,.025,side*(.43+i*.052),-.82,.19,shadow);
  rect(.19,.006,side*.50,-.86,.20,seam);
 }
 // Dynamic digital race cluster in an actual dashboard-mounted display.
 const gaugeCanvas=document.createElement('canvas');gaugeCanvas.width=640;gaugeCanvas.height=220;
 const ctx=gaugeCanvas.getContext('2d'),gaugeTex=new T.CanvasTexture(gaugeCanvas);gaugeTex.colorSpace=T.SRGBColorSpace;
 const cluster=new T.Group();cluster.position.set(0,-.46,.23);scene.add(cluster);
 const clusterHood=rect(.92,.345,0,.012,-.02,trim,cluster);
 const clusterFrame=rect(.87,.30,0,0,0,shadow,cluster);
 const clusterScreen=rect(.81,.245,0,0,.01,new T.MeshBasicMaterial({map:gaugeTex,toneMapped:false}),cluster);
 const wheel=new T.Group();wheel.position.set(0,-.73,.62);scene.add(wheel);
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
  {kind:'left',x:-.82,y:-.235,w:.225,h:.16},
  {kind:'right',x:.82,y:-.235,w:.225,h:.16}
 ].map(m=>{
  const rt=new T.WebGLRenderTarget(m.kind==='center'?420:256,m.kind==='center'?150:112,{depthBuffer:true});
  rt.texture.repeat.x=-1;rt.texture.offset.x=1;
  rect(m.w+.023,m.h+.036,m.x,m.y,.44,shadow);
  rect(m.w+.008,m.h+.012,m.x,m.y,.46,trim);
  const screen=rect(m.w,m.h,m.x,m.y,.48,new T.MeshBasicMaterial({map:rt.texture,toneMapped:false}));
  return {...m,rt,screen};
 });
 rect(.024,.125,0,.837,.43,shadow);
 let active=false,mirrorIndex=0,mirrorTimer=0,angle=0,lastGauge='',driverSide='right',aspect=1.78;
 function placeSeat(){const offset=driverSeatLayout(driverSide,aspect);cluster.position.x=offset.screenX;wheel.position.x=offset.screenX;}
 function setDriverSide(side){driverSide=normalizeDriverSide(side);placeSeat();}
 function setAspect(nextAspect){
  aspect=nextAspect;camera.left=-aspect;camera.right=aspect;camera.updateProjectionMatrix();layout.scale.x=aspect;placeSeat();
  // Keep circular controls circles, even on ultrawide or portrait displays.
  cluster.scale.setScalar(Math.min(1,aspect/1.25));wheel.scale.copy(cluster.scale).multiplyScalar(.82);
 }
 function gauges(car,steer,dt){
  angle+=(steeringWheelTarget(steer)-angle)*(1-Math.exp(-dt*13));wheel.rotation.z=angle;
  const kph=Math.round(Math.abs(car.speed)*3.6),gear=car.gear||'N',boost=Math.round(car.boost);
  const key=[kph,gear,boost,car.drift,car.impact>0].join(',');if(key===lastGauge)return;lastGauge=key;
  ctx.fillStyle='#09131e';ctx.fillRect(0,0,640,220);
  ctx.fillStyle='#375268';ctx.fillRect(24,21,592,3);
  for(let i=0;i<24;i++){ctx.fillStyle=i<Math.round(kph/13)?i>19?'#ffb54a':'#5ce6ec':'#203645';ctx.fillRect(24+i*24,30,19,15)}
  ctx.fillStyle='#8ba4b5';ctx.font='bold 18px sans-serif';ctx.fillText('SPEED / KM/H',28,82);ctx.fillText('BOOST',446,82);
  ctx.fillStyle='#edf9ff';ctx.font='bold 72px sans-serif';ctx.fillText(String(kph).padStart(3,'0'),25,158);
  ctx.fillStyle=gear==='R'?'#ffb54a':'#edf9ff';ctx.fillText(gear,172,158);
  ctx.font='bold 18px sans-serif';ctx.fillStyle='#8ba4b5';ctx.fillText('GEAR',172,82);
  
  ctx.fillStyle='#263b4a';ctx.fillRect(446,99,169,15);ctx.fillStyle='#66e5ec';ctx.fillRect(446,99,169*boost/100,15);
  ctx.font='bold 22px sans-serif';ctx.fillText(boost+'%',522,149);
  ctx.fillStyle=car.impact>0?'#ff7a72':'#eabf68';ctx.font='bold 17px sans-serif';ctx.fillText(car.drift?'DRIFT':car.impact>0?'IMPACT':'',25,192);
  gaugeTex.needsUpdate=true;
 }
 function updateMirrors(world,position,tangent,left,dt,{settings,shape}={}){
  mirrorTimer+=dt;
  let count=0;if(!active){active=true;count=3;mirrorTimer=0}else if(mirrorTimer>=1/18){count=1;mirrorTimer=0}
  for(let i=0;i<count;i++){
    const m=mirrors[mirrorIndex++%mirrors.length],pose=mirrorPose(position,tangent,left,m.kind,settings?.[m.kind]);
    rearCamera.position.copy(pose.position);rearCamera.lookAt(pose.position.clone().add(pose.direction));rearCamera.aspect=shape?.[m.kind].aspect??m.rt.width/m.rt.height;rearCamera.fov=(shape?.[m.kind].fov??(m.kind==='center'?66:73))*(shape?settings?.zoom??1:1);rearCamera.updateProjectionMatrix();
    renderer.setRenderTarget(m.rt);renderer.render(world,rearCamera);
  }
  renderer.setRenderTarget(null);
 }
 function draw(){const previous=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,camera);renderer.autoClear=previous}
 return {setAspect,setDriverSide,gauges,updateMirrors,draw,hide(){active=false},setFar(far){rearCamera.far=far},scene,camera,mirrors};
}
