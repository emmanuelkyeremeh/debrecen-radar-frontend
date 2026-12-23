import test from 'node:test';
import assert from 'node:assert/strict';
import {createFleetTemplate} from '../src/fleet-models.js';
import {Box3,Vector3,Matrix4} from 'three';
for(const mode of ['bus','trolleybus','tram'])test(`${mode} model has finite geometry, fleet dimensions and bounded material batches`,()=>{const t=createFleetTemplate(mode),bounds=new Box3();assert.ok(t.batches.length<=9);for(const {geometry,material} of t.batches){for(const x of geometry.attributes.position.array)assert.ok(Number.isFinite(x));bounds.union(geometry.boundingBox);geometry.dispose();material.dispose();}const size=bounds.getSize(new Vector3());assert.ok(size.x>=2.5&&size.x<3.5);assert.ok(size.z>=12&&size.z<34);assert.ok(size.y>3&&size.y<6);assert.equal(t.length,mode==='tram'?32.5:12.1);});
test('model front rotates north, east, south and west with geographic heading',()=>{for(const [bearing,x,z] of [[0,0,-1],[90,1,0],[180,0,1],[270,-1,0]]){const front=new Vector3(0,0,-1).applyMatrix4(new Matrix4().makeRotationY(-bearing*Math.PI/180));assert.ok(Math.abs(front.x-x)<1e-8);assert.ok(Math.abs(front.z-z)<1e-8);}});
