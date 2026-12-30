import test from 'node:test';import assert from 'node:assert/strict';import {refreshPlanMessage} from '../src/conversation-ui.js';
test('a refreshed successful route replaces the active failure text and cards without rewriting history',()=>{
 const old={role:'assistant',text:'Previous plan',plan:{id:'old',options:[]}},active={role:'assistant',text:'Search limit reached',plan:{id:'active',options:[],query:{from:'A',to:'B'}}};
 const messages=[old,{role:'user',text:'my request'},active],option={totalSeconds:1800};const r=refreshPlanMessage(messages,'active',{options:[option]},{id:'temporary',options:[option]},'en');assert.equal(r[0],old);assert.equal(r[1],messages[1]);assert.match(r[2].text,/1 matching trip/);assert.equal(r[2].plan.options.length,1);assert.equal(r[2].plan.id,'active');assert.deepEqual(r[2].plan.query,{from:'A',to:'B'});
});
test('background updates cannot rewrite another saved conversation',()=>{const messages=[{role:'assistant',plan:{id:'other',options:[]}}];assert.equal(refreshPlanMessage(messages,'deleted',{options:[]},{options:[]},'en'),messages);});

test('agent explanation is retained when route cards refresh and completeness remains explicit',()=>{
 const messages=[{role:'assistant',text:'My grounded explanation',plan:{id:'agent-plan',agent:true,options:[]}}];
 const next=refreshPlanMessage(messages,'agent-plan',{options:[],searchLimited:true},{options:[]},'en');
 assert.equal(next[0].text,'My grounded explanation');assert.equal(next[0].plan.searchLimited,true);assert.equal(next[0].plan.agent,true);
});
