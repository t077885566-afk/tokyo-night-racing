import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {normalizeEffects,loadEffects,saveEffects,resolveEffects} from '../src/effects.js'
import {pyramid,glows} from '../src/c1/post.js'
import {Smoke,PUFF} from '../src/c1/smoke.js'
test('effect switches survive broken saves and follow the quality until they are touched',()=>{
 const none=normalizeEffects();assert.deepEqual(none,{bloom:null,grade:null,smoke:null,mirror:null})
 for(const bad of [null,3,'x',{bloom:'yes',grade:1}])assert.deepEqual(normalizeEffects(bad),none)
 const box={},store={getItem:k=>box[k]??null,setItem:(k,v)=>{box[k]=v}};saveEffects({...none,bloom:false},store);assert.deepEqual(loadEffects(store),{...none,bloom:false});assert.deepEqual(loadEffects({getItem:()=>'{'}),none)
 assert.deepEqual(resolveEffects(none,'high'),{bloom:true,grade:true,smoke:true,mirror:true});assert.equal(resolveEffects(none,'low').bloom,false);assert.equal(resolveEffects(none,'low').mirror,false);assert.equal(resolveEffects(none,'high',true).mirror,false)
 assert.equal(resolveEffects(none,'low',true).grade,false);assert.equal(resolveEffects({...none,bloom:true},'low',true).bloom,true)
})
test('the blur pyramid halves and ends before it vanishes',()=>{
 const p=pyramid(1600,900,.5,6);assert.deepEqual(p[0],[800,450]);assert.equal(p.length,6);for(let i=1;i<p.length;i++)assert.ok(p[i][0]<=p[i-1][0]/2+1)
 assert.ok(pyramid(300,140,.25,7).every(s=>Math.min(...s)>=6));assert.deepEqual(pyramid(4,4,.5,7),[])
})
test('only lights write the glow mask, and earlier shader changes are kept',()=>{
 const m=new T.MeshStandardMaterial(),s={fragmentShader:'A\n#include <dithering_fragment>'};m.onBeforeCompile=x=>{x.fragmentShader=x.fragmentShader.replace('A','B')};m.customProgramCacheKey=()=>'mine'
 glows(m,.4).onBeforeCompile(s);assert.match(s.fragmentShader,/^B/);assert.match(s.fragmentShader,/gl_FragColor\.a=1\.-clamp\(0\.400/);assert.equal(m.customProgramCacheKey(),'mineglow0.4')
})
test('smoke rises from the sliding wheels only and never outgrows its pool',()=>{
 const time={value:0},s=new Smoke(40,time,[new T.Vector4()],{value:1}),p={x:5,y:2,z:10,yaw:0,speed:30}
 s.add(p,[0,0,.1,.1],1/120);assert.equal(s.used,0)
 for(let i=0;i<600;i++){time.value+=1/120;s.add(p,[.3,.3,1,1],1/120)}
 assert.equal(s.used,40);for(let i=0;i<40;i++){assert.ok(Math.abs(s.birth.array[i*4]-(5-1.32))<1e-4);assert.ok(s.birth.array[i*4+1]>10)}
 const ages=Array.from({length:40},(_,i)=>time.value-s.birth.array[i*4+3]);assert.ok(Math.max(...ages)>PUFF,'old puffs are gone before they are reused')
 s.flush();assert.equal(s.geometry.instanceCount,40);s.on=false;s.clear();s.add(p,[1,1,1,1],1);assert.equal(s.used,0)
})
