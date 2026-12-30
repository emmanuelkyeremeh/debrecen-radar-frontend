import test from 'node:test';import assert from 'node:assert/strict';
import {contextFromControls} from '../src/conversation-ui.js';
const controls={from:null,to:null,constraints:{waypoints:[]},defaults:{},network:{stops:[]},date:'2026-12-28',time:'08:00',departNow:true};
test('unresolved endpoint wording survives browser controls until clarified',()=>{
 const state={intent:{fromQuery:'Nyiregyhaza',toQuery:'Lidl'},resolved:{},pending:'from',unresolvedFields:['from','to']};
 const context=contextFromControls(state,controls);assert.equal(context.intent.fromQuery,'Nyiregyhaza');assert.equal(context.intent.toQuery,'Lidl');
});
test('explicitly clearing a previously resolved endpoint still removes it',()=>{
 const context=contextFromControls({intent:{fromQuery:'Campus Hotel'},resolved:{from:'hotel'}},controls);assert.equal(context.intent.fromQuery,undefined);
});
test('partially resolved visits keep their original full ordering during clarification',()=>{
 const visits=[{query:'Forum',stayMinutes:10},{query:'Unknown museum',stayMinutes:20}];
 const context=contextFromControls({intent:{visits},pending:'visit1',unresolvedFields:['visit1']},{...controls,constraints:{waypoints:[{point:{name:'Forum'},stayMinutes:10}]}});assert.deepEqual(context.intent.visits,visits);
});
