import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {roadPlane,mirrorCamera} from '../src/c1/wet.js'
import {wrap,covered,BOX,Rain} from '../src/c1/rain.js'
import {bladeAngle,sinceWipe,wipeTime,SWEEP,onGlass} from '../src/c1/wiper.js'
test('the road mirror shows a light where its reflection lies on the road',()=>{
 const eye=new T.PerspectiveCamera(60,1.6,.1,1800),front=new T.Vector3(0,.04,1).normalize(),left=new T.Vector3(1,0,0),at=new T.Vector3(3,10,5),plane=roadPlane(at,front,left)
 assert.ok(plane.normal.y>.99);eye.position.set(3,12.4,-2);eye.lookAt(3,11,20);eye.updateMatrixWorld()
 const out=new T.PerspectiveCamera(),view=mirrorCamera(eye,plane,out),lamp=new T.Vector3(1,17,25)
 // Where the sight line by way of the road meets the plane, seen by the real eye ...
 const image=lamp.clone().addScaledVector(plane.normal,-2*plane.distanceToPoint(lamp)),hit=plane.intersectLine(new T.Line3(eye.position,image),new T.Vector3()),ray=hit.clone().sub(eye.position).normalize().reflect(plane.normal)
 // ... the shader's lookup by direction finds the place at which the mirror camera drew the lamp.
 const c=new T.Vector4(ray.x,ray.y,ray.z,0).applyMatrix4(view),p=lamp.clone().project(out)
 assert.ok(Math.abs(c.x/c.w-p.x)<1e-4&&Math.abs(c.y/c.w-p.y)<1e-4);assert.ok(p.z>-1&&p.z<1)
 const below=hit.clone().addScaledVector(plane.normal,-1).applyMatrix4(out.matrixWorldInverse).applyMatrix4(out.projectionMatrix);assert.ok(below.z<-1,'what lies under the road is cut off')
})
test('rain stays in its box and out of the covered stretch',()=>{
 assert.equal(wrap(-1,34),33);assert.ok(covered(1350)&&!covered(1300)&&!covered(1350,true))
 const r=new Rain(10,[new T.Vector4()],{value:1}),cam=new T.PerspectiveCamera(),o=new T.Vector3(),run=(n,dry)=>{for(let i=0;i<n;i++)r.tick(.05,o,cam,900,dry,o,o)}
 run(50,false);assert.equal(r.mesh.visible,false);r.on=true;run(50,false);assert.equal(r.mesh.visible,true);const d=r.u.drift.value.toArray();assert.ok(d.every((v,i)=>v>=0&&v<BOX[i]));run(60,true);assert.equal(r.mesh.visible,false);r.dispose()
})
test('the blade clears the glass it has just crossed',()=>{
 assert.ok(Math.abs(bladeAngle(0)+SWEEP)<1e-9&&Math.abs(bladeAngle(.5)-SWEEP)<1e-9)
 for(const phase of [.1,.3,.62,.9]){assert.ok(sinceWipe(phase+1e-6,bladeAngle(phase))<1e-4);assert.ok(sinceWipe(phase,0)<=.5+1e-9)}
 assert.ok(wipeTime(60)<wipeTime(0));const a=onGlass(0,0),b=onGlass(0,1.2);assert.ok(Math.abs(a.y-.649)<.01&&Math.abs(a.z-1.292)<.01&&b.y>1.05&&b.z<.2)
})
