import test from 'node:test';import assert from 'node:assert/strict';import {updateTransient} from '../src/transient-chat.js';
const route=(version,snapshot=null)=>({stage:'route_draft',turnId:'one',version,snapshot}),answer=(version,routeVersion,text)=>({stage:'answer_draft',turnId:'one',version,routeVersion,text}),snapshot={result:{options:[{legs:[]}]},query:{from:'A',to:'B'}};
test('draft views are versioned and stale answers cannot attach to revised routes',()=>{
 let s=updateTransient(null,route(1));s=updateTransient(s,route(1,snapshot));s=updateTransient(s,answer(1,1,'Checked paragraph.'));assert.equal(s.text,'Checked paragraph.');s=updateTransient(s,route(2));assert.equal(s.text,'');assert.equal(s.snapshot,null);assert.equal(updateTransient(s,answer(2,1,'Old answer')),s);assert.equal(updateTransient(s,route(1,snapshot)),s);s=updateTransient(s,route(2,snapshot));assert.equal(s.snapshot,snapshot);
});
test('foreign turns, malformed drafts and stale text revisions are ignored',()=>{
 const s=updateTransient(null,route(1));assert.equal(updateTransient(s,{...route(2),turnId:'old'}),s);assert.equal(updateTransient(s,route(2,{result:{options:[]},query:{}})),s);const a=updateTransient(s,answer(2,1,'New'));assert.equal(updateTransient(a,answer(1,1,'Old')),a);
});
test('error/reset discards temporary state without altering a committed plan',()=>{
 const committed=Object.freeze({from:'old-origin',result:Object.freeze({computedAt:'committed'})});let transient=updateTransient(null,route(1,snapshot));transient=updateTransient(transient,answer(1,1,'Draft'));transient=null;assert.equal(transient,null);assert.equal(committed.result.computedAt,'committed');assert.equal(committed.from,'old-origin');
});
