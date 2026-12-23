import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMobileAssist} from '../src/mobile-assist.js';
import {newCars,stepCar} from '../src/race.js';
const idle={accel:false,brake:false,steer:0,boost:false,drift:false};
test('nitro tap latches, auto-throttles and toggles off on next tap',()=>{
 const a=createMobileAssist();
 assert.equal(a.toggleNitro(100),true);
 assert.deepEqual(a.apply(idle),{...idle,accel:true,boost:true});
 a.step(.1,{steer:0,speed:40,energy:99});assert.equal(a.apply(idle).boost,true);
 assert.equal(a.toggleNitro(99),false);assert.deepEqual(a.apply(idle),idle);
});
test('nitro auto-stops at zero and does not restart after recharge',()=>{
 const a=createMobileAssist(),p=newCars()[0];p.boost=1;a.toggleNitro(1);
 stepCar(p,a.apply(idle),.1,0,4000,1);assert.equal(p.boost,0);
 a.finishFrame(p.boost);assert.equal(a.nitro,false);a.step(.1,{steer:0,speed:20,energy:2});assert.equal(a.apply(idle).boost,false);
 assert.equal(a.toggleNitro(0),false);
});
test('brake temporarily overrides latched nitro without cancelling it',()=>{
 const a=createMobileAssist();a.toggleNitro(100);
 assert.deepEqual(a.apply({...idle,brake:true}),{...idle,brake:true});
 assert.equal(a.nitro,true);assert.equal(a.apply(idle).boost,true);
});
test('tap brake then turn within window triggers sustained drift until steering released',()=>{
 const a=createMobileAssist();a.brakeTap();
 a.step(.2,{steer:0,speed:35,energy:90});assert.equal(a.apply(idle).drift,false);
 a.step(.1,{steer:1,speed:35,energy:90});assert.equal(a.apply({...idle,steer:1}).drift,true);
 for(let i=0;i<25;i++)a.step(.1,{steer:1,speed:35,energy:90});
 assert.equal(a.apply(idle).drift,true);
 a.step(.23,{steer:0,speed:35,energy:90});assert.equal(a.apply(idle).drift,false);
});
test('expired brake tap or low speed does not trigger drift; reset clears both assists',()=>{
 const a=createMobileAssist();a.brakeTap();
 a.step(1,{steer:0,speed:35,energy:90});a.step(.1,{steer:1,speed:35,energy:90});
 assert.equal(a.apply(idle).drift,false);
 a.brakeTap();a.step(.1,{steer:1,speed:5,energy:90});assert.equal(a.apply(idle).drift,false);
 a.toggleNitro(90);a.clear();assert.equal(a.nitro,false);assert.equal(a.driftReady,false);
});
