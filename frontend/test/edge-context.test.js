import test from 'node:test';import assert from 'node:assert/strict';import {contextFromControls} from '../src/conversation-ui.js';
const controls={from:null,to:null,constraints:{waypoints:[]},defaults:{},network:{stops:[]},date:'2026-12-26',time:'08:00',departNow:true};
test('a browser point replaces an unresolved textual origin without becoming an AI place-name query',()=>{
 const c=contextFromControls({intent:{fromQuery:'somewhere near the uni',originApproximate:true},pending:'from'}, {...controls,from:{name:'My location',lat:47.54,lon:21.64}});assert.equal(c.intent.fromQuery,undefined);assert.equal(c.intent.originApproximate,undefined);assert.equal(c.intent.useLocation,true);assert.equal(c.intent.lat,undefined);
});
test('separate trip requests and active selection survive control updates',()=>{
 const tripQueue={requests:['Campus Hotel to Forum','airport to Nagyallomas'],active:1,baseDate:'2026-12-26'};const c=contextFromControls({intent:{},tripQueue},controls);assert.deepEqual(c.tripQueue,tripQueue);
});
