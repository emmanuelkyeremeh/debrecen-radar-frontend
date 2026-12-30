import test from 'node:test';import assert from 'node:assert/strict';import {providedLocationState} from '../src/location.js';
test('legacy device coordinates are not restored as a supplied starting point',()=>{
 const old={from:{name:'My location',lat:47.49,lon:19.04},to:'forum',context:{intent:{fromQuery:'My location',toQuery:'Forum',useLocation:true},resolved:{from:'device',to:'forum'}}};
 const result=providedLocationState(old);assert.equal(result.from,null);assert.equal(result.to,'forum');assert.equal(result.context.intent.fromQuery,undefined);assert.equal(result.context.intent.useLocation,undefined);assert.equal(result.context.resolved.from,undefined);assert.equal(result.question.field,'from');assert.doesNotMatch(result.question.en,/browser|location|outside/i);assert.equal(old.from.name,'My location');
});
test('explicit stops and user-selected map pins remain available',()=>{
 for(const from of ['station',{name:'Campus Hotel',lat:47.54,lon:21.64},{name:'Map pin',lat:47.54,lon:21.64}])assert.deepEqual(providedLocationState({from}).from,from);
});
