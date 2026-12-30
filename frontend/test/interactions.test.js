import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cardPlacement,interpolatePosition,interpolateBearing} from '../src/map-utils.js';
test('popup placement remains inside the map and avoids a path when another nearby side is free',()=>{
 const path=Array.from({length:10},(_,i)=>({x:540+i*10,y:300}));const p=cardPlacement({x:500,y:300},{width:250,height:250},{width:1000,height:700},path);assert.ok(p.left>=12&&p.top>=12);assert.ok(p.left+250<=988&&p.top+250<=688);assert.ok(path.every(v=>!(v.x>p.left&&v.x<p.left+250&&v.y>p.top&&v.y<p.top+250)));
});
test('motion interpolates observed endpoints and turns via the shortest angle',()=>{
 const a={lat:47.5,lon:21.6},b={lat:47.6,lon:21.7};assert.deepEqual(interpolatePosition(a,b,0),a);assert.deepEqual(interpolatePosition(a,b,1),b);assert.equal(interpolatePosition(a,b,.5).lat,47.55);assert.equal(interpolateBearing(350,10,.5),0);assert.equal(interpolateBearing(null,null,.5),null);
});
test('popup can slide to clear edge space when its immediate sides overlap the route',()=>{
 const path=Array.from({length:35},(_,i)=>({x:260+i*.9,y:145+i*7}));const p=cardPlacement({x:172,y:137},{width:290,height:300},{width:610,height:610},path);assert.ok(path.every(v=>!(v.x>p.left&&v.x<p.left+290&&v.y>p.top&&v.y<p.top+300)));
});
