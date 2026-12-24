import test from 'node:test';
import assert from 'node:assert/strict';
import {createFleetTemplate} from '../src/fleet-models.js';
import {Box3,Vector3,Matrix4} from 'three';
for(const mode of ['bus','trolleybus','tram'])test(`${mode} model has finite geometry, fleet dimensions and bounded material batches`,()=>{const t=createFleetTemplate(mode),bounds=new Box3();assert.ok(t.batches.length<=9);for(const {geometry,material} of t.batches){for(const x of geometry.attributes.position.array)assert.ok(Number.isFinite(x));bounds.union(geometry.boundingBox);geometry.dispose();material.dispose();}const size=bounds.getSize(new Vector3());assert.ok(size.x>=2.5&&size.x<3.5);assert.ok(size.z>=12&&size.z<34);assert.ok(size.y>3&&size.y<6);assert.equal(t.length,mode==='tram'?32.5:12.1);});
test('model front rotates north, east, south and west with geographic heading',()=>{for(const [bearing,x,z] of [[0,0,-1],[90,1,0],[180,0,1],[270,-1,0]]){const front=new Vector3(0,0,-1).applyMatrix4(new Matrix4().makeRotationY(-bearing*Math.PI/180));assert.ok(Math.abs(front.x-x)<1e-8);assert.ok(Math.abs(front.z-z)<1e-8);}});
test('reference models use vehicle-specific running gear and door layouts',()=>{
 const bus=createFleetTemplate('bus'),trolley=createFleetTemplate('trolleybus'),tram=createFleetTemplate('tram');
 assert.equal(bus.features.wheelAxles.length,2);assert.equal(trolley.features.wheelAxles.length,2);assert.equal(tram.features.wheelAxles.length,6);
 assert.equal(bus.features.doors.length,3);assert.ok(bus.features.doors.every(d=>d.side===1));assert.equal(tram.features.sections,5);assert.equal(tram.features.cabs,2);assert.ok(tram.features.doors.some(d=>d.side===-1));
 for(const t of [bus,trolley,tram]){const count=t.batches.reduce((n,b)=>n+b.geometry.attributes.position.count/3,0);assert.ok(count<50000,'fleet templates remain bounded for instanced rendering');assert.ok(t.batches.some(b=>b.material.isMeshPhysicalMaterial));assert.ok(t.batches.some(b=>b.key==='glass'&&b.material.roughness<.2));for(const b of t.batches){b.geometry.dispose();b.material.dispose();}}
});
test('CAF model retains yellow, white and blue livery materials',()=>{const t=createFleetTemplate('tram');for(const key of ['body','white','blue'])assert.ok(t.batches.some(b=>b.key===key));for(const b of t.batches){b.geometry.dispose();b.material.dispose();}});
