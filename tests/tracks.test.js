import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACKS,getTrack,createTrackCurve,trackMap} from '../src/tracks.js';
import {newCars,stepCar,aiDrive,resolveCollisions,wrap} from '../src/race.js';
test('three closed tracks, with Fuji scaled to 4.563 km',()=>{
 assert.deepEqual(TRACKS.map(t=>t.id),['bay','fuji','c1']);assert.equal(getTrack('unknown').id,'bay');
 const bay=createTrackCurve(getTrack('bay')),fuji=createTrackCurve(getTrack('fuji'));
 assert.ok(Math.abs(bay.getLength()-1574.5)<1);assert.ok(Math.abs(fuji.getLength()-4563)<.1);
 for(const c of [bay,fuji]){assert.ok(c.getPoint(0).distanceTo(c.getPoint(1))<1e-6);const m=trackMap(c);assert.equal(m.points.length,220);assert.ok(m.width>0&&m.height>0)}
});
test('Fuji circuit has enough separation between distant track sections and AI can finish all three laps',()=>{
 const c=createTrackCurve(getTrack('fuji')),len=c.getLength(),n=800,m=trackMap(c,n);
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){if(Math.min(j-i,n-j+i)*len/n>100)assert.ok(m.points[i].distanceTo(m.points[j])>26)}
 const cars=newCars().slice(1),tangent=s=>c.getTangentAt(wrap(s,len)/len);
 for(let i=0;i<9000&&cars.some(c=>c.finish===null);i++){
  const time=i*.05;
  for(const car of cars){const a=tangent(car.distance-3),b=tangent(car.distance+3),k=(a.z*b.x-a.x*b.z)/6;stepCar(car,aiDrive(car,cars,k,len,time),.05,k,len,time)}
  resolveCollisions(cars,len);
 }
 assert.ok(cars.every(c=>Number.isFinite(c.finish)&&c.lapCount===3));
});
