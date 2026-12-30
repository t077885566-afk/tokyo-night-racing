import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {normalizeMirrors,loadMirrors,saveMirrors} from '../src/mirrors.js';
import {mirrorPose} from '../src/cockpit.js';
test('mirror settings survive broken saves, clamp angles and round-trip',()=>{
 const base=normalizeMirrors();assert.deepEqual(base,{mode:'both',zoom:1,left:{yaw:0,pitch:0},center:{yaw:0,pitch:0},right:{yaw:0,pitch:0}});
 for(const bad of [null,5,'x',{mode:'huh',zoom:NaN,left:7}])assert.deepEqual(normalizeMirrors(bad),base);
 assert.deepEqual(normalizeMirrors({left:{yaw:99,pitch:-99}}).left,{yaw:25,pitch:-12});
 const box={},store={getItem:k=>box[k]??null,setItem:(k,v)=>{box[k]=v}},mine=normalizeMirrors({mode:'glass',right:{yaw:4,pitch:-3}});
 saveMirrors(mine,store);assert.deepEqual(loadMirrors(store),mine);
 assert.deepEqual(loadMirrors({getItem:()=>'{oops'}),base);
});
test('mirror trim turns the view to the car\'s left and up, and zero keeps the default aim',()=>{
 const pos=new T.Vector3(),ahead=new T.Vector3(0,0,1),left=new T.Vector3(1,0,0),aim=trim=>mirrorPose(pos,ahead,left,'center',trim).direction;
 assert.ok(aim().distanceTo(aim({yaw:0,pitch:0}))<1e-9);
 const l=aim({yaw:10,pitch:0}),u=aim({yaw:0,pitch:10});
 assert.ok(l.x>.1&&l.z<0,'yaw to the left');assert.ok(u.y>.1&&u.z<0,'pitch up');
 assert.ok(Math.abs(l.length()-1)<1e-9);
});
