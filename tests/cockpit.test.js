import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {mirrorPose,steeringWheelTarget} from '../src/cockpit.js';
import {steeringInput,trackLeftXZ} from '../src/race.js';

test('wheel turns counterclockwise for left and clockwise for right',()=>{
 assert.ok(steeringWheelTarget(steeringInput(new Set(['KeyA'])))>0);
 assert.ok(steeringWheelTarget(steeringInput(new Set(['KeyD'])))<0);
 assert.equal(steeringWheelTarget(0),0);
});
test('rear mirror cameras face backward and side mirrors look outward on all headings',()=>{
 for(const tangent of [new Vector3(1,0,0),new Vector3(0,0,1),new Vector3(-1,0,0),new Vector3(0,0,-1)]){
  const leftXZ=trackLeftXZ(tangent),left=new Vector3(leftXZ.x,0,leftXZ.z);
  const p=new Vector3(15,10,20);
  const center=mirrorPose(p,tangent,left,'center');
  assert.ok(center.direction.dot(tangent)<-.99);
  assert.ok(center.position.clone().sub(p).dot(tangent)<-2);
  const l=mirrorPose(p,tangent,left,'left'),r=mirrorPose(p,tangent,left,'right');
  assert.ok(l.direction.dot(left)>0);assert.ok(r.direction.dot(left)<0);
  assert.ok(l.direction.dot(tangent)<-.9);assert.ok(r.direction.dot(tangent)<-.9);
  assert.ok(l.position.clone().sub(p).dot(left)>1);assert.ok(r.position.clone().sub(p).dot(left)<-1);
 }
});
