import test from 'node:test';import assert from 'node:assert/strict';import {contextFromControls} from '../src/conversation-ui.js';
const base={from:null,to:null,network:{stops:[]},date:'2026-12-28',time:'08:00',departNow:true,defaults:{maxTransfers:2}};
test('a server-derived transfer allowance is not promoted into a user requirement',()=>{
 const state={intent:{requiredLines:['1','2']},appliedConstraints:{maxTransfers:5}};const c=contextFromControls(state,{...base,constraints:{maxTransfers:5,waypoints:[]}});assert.equal(c.intent.maxTransfers,undefined);
 const edited=contextFromControls(state,{...base,constraints:{maxTransfers:4,waypoints:[]}});assert.equal(edited.intent.maxTransfers,4);
});
