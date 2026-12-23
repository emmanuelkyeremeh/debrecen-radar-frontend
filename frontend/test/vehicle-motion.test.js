import test from 'node:test';
import assert from 'node:assert/strict';
import {createVehicleMotion} from '../src/vehicle-motion.js';
import {fleetScale,hitFleet} from '../src/fleet-layout.js';
const report=(timestamp,lon,extra={})=>({id:'bus',tripId:'t',lon,lat:47.53,timestamp,bearing:90,route:{mode:'bus'},stale:false,...extra});
test('age-only updates while details are open do not snap or restart observed motion',()=>{
 const motion=createVehicleMotion();motion.reconcile([report(100,21.62)],0);motion.reconcile([report(120,21.621)],1000);const before=motion.sample(4000).get('bus');assert.ok(before.lon>21.62&&before.lon<21.621);
 motion.reconcile([report(120,21.621,{ageSeconds:30})],4000);assert.equal(motion.sample(4000).get('bus').lon,before.lon);assert.ok(motion.sample(5000).get('bus').lon>before.lon);assert.equal(motion.sample(9000).get('bus').lon,21.621);assert.equal(motion.sample(9000).get('bus').ageSeconds,30);
});
test('the next live report starts at the currently drawn position and remains present throughout',()=>{
 const motion=createVehicleMotion();motion.reconcile([report(100,21.62)],0);motion.reconcile([report(120,21.621)],1000);const p=motion.sample(4000).get('bus');motion.reconcile([report(140,21.622)],4000);assert.equal(motion.sample(4000).get('bus').lon,p.lon);
 for(let t=4000;t<=12000;t+=100){const v=motion.sample(t).get('bus');assert.ok(v&&v.lon>=p.lon&&v.lon<=21.622);}assert.equal(motion.sample(12000).get('bus').lon,21.622);
});
test('late reports cannot rewind vehicles, and metadata does not prolong animation',()=>{
 const motion=createVehicleMotion();motion.reconcile([report(100,21.62)],0);motion.reconcile([report(120,21.621)],1000);motion.reconcile([report(110,21.619)],3000);assert.ok(motion.sample(3000).get('bus').lon>=21.62);motion.reconcile([report(120,21.621,{ageSeconds:50})],5000);assert.equal(motion.isMoving(9000),false);
});
test('reduced motion goes directly to reported locations without extrapolation',()=>{const motion=createVehicleMotion({reduced:true});motion.reconcile([report(100,21.62)],0);motion.reconcile([report(120,21.621)],1000);assert.equal(motion.sample(1000).get('bus').lon,21.621);assert.equal(motion.sample(50000).get('bus').lon,21.621);});
test('all three fleet symbols retain a readable floor and transition to physical scale',()=>{for(const mode of ['bus','trolleybus','tram']){const target=mode==='tram'?54:38;for(const length of [.3,1,6,20,36])assert.ok(length*fleetScale(length,length/3,mode)>=target-1e-8);assert.equal(fleetScale(100,30,mode),1);assert.ok(fleetScale(1,.3,mode)>fleetScale(8,2,mode));}});
test('picking uses the displayed model footprint rather than a tiny GPS-center circle',()=>{const boxes=new Map([['tram',{left:10,right:64,top:10,bottom:25}],['bus',{left:100,right:138,top:10,bottom:30}]]);assert.equal(hitFleet(boxes,{x:61,y:20}),'tram');assert.equal(hitFleet(boxes,{x:135,y:25}),'bus');assert.equal(hitFleet(boxes,{x:80,y:100}),null);});
test('zooming in enlarges all fleet symbols without changing their city-scale size',()=>{for(const mode of ['bus','trolleybus','tram']){const city=mode==='tram'?54:38;assert.equal(fleetScale(1,.3,mode,12.8),city);let previous=city;for(let zoom=13;zoom<=18;zoom+=.25){const pixels=fleetScale(1,.3,mode,zoom);assert.ok(pixels>=previous);previous=pixels;}assert.equal(previous,city*2.5);assert.equal(fleetScale(1,.3,mode,20),city*2.5);}});
