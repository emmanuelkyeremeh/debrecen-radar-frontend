import test from 'node:test';import assert from 'node:assert/strict';
import {nextQuestion,contextFromControls,resultReply} from '../src/conversation-ui.js';
test('a consented/manual starting point prevents an unnecessary origin question',()=>{
 const r={clarification:{field:'from',en:'Where from?'},choices:[]};
 assert.equal(nextQuestion(r,{name:'Your location'},{name:'Egyetem'}),null);
 assert.equal(nextQuestion(r,{name:'Campus Hotel'},null).field,'to');
});
test('an unresolved new place cannot be hidden by an old selected place',()=>{
 const q={field:'to',en:'Which destination?'};
 assert.equal(nextQuestion({clarification:q,choices:[{field:'to'}]},'origin','old destination'),q);
});
test('manual control edits are carried into a follow-up without sending device coordinates to AI',()=>{
 const defaults={maxWalk:800,waypoints:[],limitExtraTime:false};const r=contextFromControls({intent:{maxWalk:500}},{from:{name:'Your location',lat:47.5,lon:21.6},to:'b',constraints:{...defaults,maxWalk:250},defaults,network:{stops:[{id:'b',name:'Egyetem'}]},departNow:true});
 assert.equal(r.intent.maxWalk,250);assert.equal(r.intent.toQuery,'Egyetem');assert.equal(r.intent.fromQuery,undefined);assert.ok(!JSON.stringify(r).includes('47.5'));
});
test('the completion message reports actual results rather than claiming success for an empty search',()=>{
 assert.match(resultReply({options:[]},'en'),/No matching trip/);assert.match(resultReply({options:[{}]},'en'),/1 matching trip/);
});

test('follow-ups retain the street-qualified query for an unchanged verified branch',()=>{
 const defaults={maxWalk:800,waypoints:[],limitExtraTime:false};
 const state={intent:{toQuery:'Aldi Vincellér utca'},resolved:{to:'osm:branch'}};
 const base={constraints:defaults,defaults,network:{stops:[]},departNow:true};
 const r=contextFromControls(state,{...base,to:{id:'osm:branch',name:'Aldi',address:'Vincellér utca 5'}});
 assert.equal(r.intent.toQuery,'Aldi Vincellér utca');
 const changed=contextFromControls(state,{...base,to:{id:'osm:other',name:'Aldi',address:'Kishatár utca 7'}});
 assert.equal(changed.intent.toQuery,'Aldi, Kishatár utca 7');
});
test('longer-route replies disclose the bounded riding interpretation',()=>{
 assert.match(resultReply({objective:'longest',options:[{}]},'en'),/trip budgets/);
});

for(const [time,departNow,arriveBy] of [['11:00',false,false],['10:00',true,false],['12:00',false,true]])test('manual clock controls keep outing window consistent: '+[time,departNow,arriveBy],()=>{
 const defaults={waypoints:[],limitExtraTime:false,arriveBy:false};
 const state={intent:{timeWindow:{start:'10:00',end:'13:00'},time:'10:00',arriveBy:false}};
 const result=contextFromControls(state,{constraints:{...defaults,arriveBy},defaults,network:{stops:[]},date:'2026-12-29',time,departNow});
 if(departNow||arriveBy)assert.equal(result.intent.timeWindow,undefined);
 else assert.deepEqual(result.intent.timeWindow,{start:time,end:'13:00'});
 assert.deepEqual(state.intent.timeWindow,{start:'10:00',end:'13:00'});
});
test('immediate departure controls remove stale dates, clocks and deadlines before the next model turn',()=>{
 const defaults={waypoints:[],limitExtraTime:false,arriveBy:false};
 const state={intent:{fromQuery:'Campus Hotel',toQuery:'Forum',date:'2026-12-29',time:'19:00',arriveBy:true,objective:'latestDeparture'}};
 const result=contextFromControls(state,{constraints:defaults,defaults,network:{stops:[]},departNow:true,date:'2026-12-29',time:'19:00'});
 assert.equal(result.intent.departNow,true);for(const field of ['date','time','arriveBy','objective'])assert.equal(result.intent[field],undefined);
});
