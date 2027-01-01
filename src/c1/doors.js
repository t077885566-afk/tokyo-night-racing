// AKARI's scissor doors: each leaf swings out a little, then lifts about its front upper corner.
// The same movement as pose() in tools/car/doors.py, where its clearance is checked.
export const SWING=11*Math.PI/180,LIFT=66*Math.PI/180
/** Nodes of cockpit.glb that only make sense from the driver's seat; the body outside has its own. */
export const INSIDE_ONLY=/^(Shell_(Paint|Glass|Band|Pillar|Seam)|Mirror[LR])$/
const OPENING=1.7,CLOSING=1,STILL=.6
const ease=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
/** Angles of a leaf in the car's own frame (x left, y up, z ahead); `side` is 1 for the left door. */
export const doorAngles=(side,t)=>({y:-side*SWING*ease(0,.25,t),x:LIFT*ease(.1,1,t)})
/** Turns every DoorL / DoorR node below `root` to opening `t` (0 shut, 1 open). */
export function bindDoors(root){
 const leaves=[];root.traverse(o=>{if(o.name==='DoorL'||o.name==='DoorR'){o.rotation.order='YXZ';leaves.push([o,o.name==='DoorL'?1:-1])}})
 return t=>{for(const [o,side] of leaves){const a=doorAngles(side,t);o.rotation.set(a.x,a.y,0)}}
}
/** Open only while the car stands; shut by themselves as soon as it is driven. */
export function createDoors(){
 let open=false,t=0,showing=false,from=null
 return {
  /** True while the camera should walk round the car instead of sitting in the chosen view. */
  get showing(){return showing&&t>0},
  get open(){return open},get amount(){return t},get moving(){return t>0},
  toggle(speed){if(open)open=false;else if(Math.abs(speed)<STILL){open=showing=true;from=null;t=Math.max(t,1e-4)}return open},
  reset(){open=showing=false;t=0},
  tick(dt,{speed=0,drive=false,view='low'}={}){
   if(drive||Math.abs(speed)>=STILL)open=showing=false
   from??=view;if(view!==from){showing=false;from=view}
   if(view==='cockpit'&&!showing)open=false // the driver gets in
   t=open?Math.min(1,t+dt/OPENING):Math.max(0,t-dt/CLOSING);return t
  }
 }
}
