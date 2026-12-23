import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTouchInput,combineDrive} from '../src/touch.js';
import {steeringInput} from '../src/race.js';
const read=(keys,touch)=>combineDrive(keys,touch,steeringInput);
test('multitouch holds throttle, steering and nitro independently',()=>{
 const t=createTouchInput(), k=new Set();
 t.press(1,'accel');t.press(2,'left');t.press(3,'boost');
 assert.deepEqual(read(k,t),{accel:true,brake:false,steer:1,boost:true,drift:false});
 t.release(2);assert.equal(read(k,t).steer,0);assert.equal(read(k,t).accel,true);
 t.clear();assert.equal(read(k,t).accel,false);assert.equal(read(k,t).boost,false);
});
test('opposing touch directions cancel; keyboard input remains available',()=>{
 const t=createTouchInput(),k=new Set(['KeyW','KeyD']);
 t.press(1,'left');assert.equal(read(k,t).steer,0);assert.equal(read(k,t).accel,true);
 k.clear();t.press(2,'right');assert.equal(read(k,t).steer,0);
 t.release(1);assert.equal(read(k,t).steer,-1);
});
test('two fingers on a single action do not release early',()=>{
 const t=createTouchInput(),k=new Set();
 t.press(1,'brake');t.press(2,'brake');t.press(3,'drift');
 t.release(1);assert.equal(read(k,t).brake,true);assert.equal(read(k,t).drift,true);
 t.release(2);assert.equal(read(k,t).brake,false);t.clear();assert.equal(read(k,t).drift,false);
});
