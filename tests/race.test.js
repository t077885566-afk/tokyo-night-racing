import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {newCars,stepCar,aiDrive,resolveCollisions,ranking,lap,wrap,delta,trackLeftXZ,steeringInput} from '../src/race.js';
const drive={accel:true,steer:0,brake:false,boost:false,drift:false}; 
test('six unique drivers, staggered grid and correct initial ranking',()=>{let cars=newCars();assert.equal(cars.length,6);assert.equal(new Set(cars.map(c=>c.name)).size,6);assert.equal(ranking(cars)[0].name,'YOU');assert.equal(lap(cars[0],1000),1)});
test('accelerate, boost drain and recharge, braking',()=>{let c=newCars()[0];for(let i=0;i<300;i++)stepCar(c,drive,.02,0,10000,i*.02);assert.ok(c.speed>40);let speed=c.speed;stepCar(c,{...drive,boost:true},.5,0,10000,6.5);assert.ok(c.speed>speed);assert.ok(c.boost<100);let energy=c.boost;stepCar(c,{...drive,accel:false,brake:true},.5,0,10000,7);assert.ok(c.speed<speed);assert.ok(c.boost>energy)});
test('drift and barrier collision',()=>{let c=newCars()[0];c.speed=40;c.lateral=7.4;stepCar(c,{...drive,steer:1,drift:true},.2,0,1000,1);assert.equal(c.drift,true);assert.ok(c.lateral<=7.44);assert.ok(c.impact>0)});
test('three-lap finish, timer, leaderboard',()=>{let c=newCars()[0];c.distance=2998;c.speed=50;c.lapCount=2;c.lapStart=30;stepCar(c,drive,.1,0,1000,42);assert.equal(c.finish,42);assert.equal(c.distance,3000);assert.equal(lap(c,1000),3);assert.equal(c.best,12);assert.equal(ranking([newCars()[1],c])[0],c)});
test('collision slows rear car and separates cars at loop seam',()=>{let [a,b]=newCars();a.distance=999;b.distance=1;a.lateral=b.lateral=0;a.speed=70;b.speed=40;resolveCollisions([a,b],1000);assert.ok(a.speed<40);assert.ok(Math.abs(delta(a.distance,b.distance,1000))>=4.3);assert.equal(wrap(-1,1000),999)});
test('five AI complete a simulated 3-lap race without NaN',()=>{let cars=newCars().slice(1);let length=1600;for(let tick=0;tick<16000&&cars.some(c=>c.finish===null);tick++){for(let c of cars)stepCar(c,aiDrive(c,cars,.002,length,tick*.02),.02,.002,length,tick*.02);resolveCollisions(cars,length)}assert.ok(cars.every(c=>Number.isFinite(c.finish)));assert.ok(cars.every(c=>c.lapCount===3))});

test('A and left arrow steer left; D and right arrow steer right; opposing keys cancel',()=>{
 for(const key of ['KeyA','ArrowLeft'])assert.equal(steeringInput(new Set([key])),1);
 for(const key of ['KeyD','ArrowRight'])assert.equal(steeringInput(new Set([key])),-1);
 assert.equal(steeringInput(new Set(['KeyA','ArrowRight'])),0);
 assert.equal(steeringInput(new Set()),0);
});
test('steering moves toward the correct screen side across four track headings',()=>{
 for(const tangent of [new Vector3(1,0,0),new Vector3(0,0,1),new Vector3(-1,0,0),new Vector3(0,0,-1)]){
  const camera=new PerspectiveCamera(65,16/9,.2,100);camera.position.copy(tangent).multiplyScalar(-9).add(new Vector3(0,4,0));camera.lookAt(tangent.clone().multiplyScalar(12));camera.updateMatrixWorld(true);
  const left=trackLeftXZ(tangent),offset=new Vector3(left.x,0,left.z);
  for(const [key,sign] of [['KeyA',-1],['ArrowLeft',-1],['KeyD',1],['ArrowRight',1]]){
   const car=newCars()[0];car.lateral=0;car.speed=30;stepCar(car,{...drive,steer:steeringInput(new Set([key]))},.1,0,1000,.1);
   const projected=offset.clone().multiplyScalar(car.lateral).project(camera);const center=new Vector3().project(camera);
   assert.equal(Math.sign(projected.x-center.x),sign,key);
  }
 }
});
