import test from 'node:test';import assert from 'node:assert/strict';import {resultReply} from '../src/conversation-ui.js';
test('chat surfaces specific failure and qualified past timetable evidence',()=>{
 const reply=resultReply({options:[],diagnostics:{code:'no_origin_departure',windowMinutes:240,requiredLines:['1','2']},serviceEvidence:{checked:5,incomplete:true,alternatives:[{kind:'publishedPast',date:'2026-12-20',time:'10:00',lines:['1','2']}]}},'en');assert.match(reply,/no eligible departure/);assert.match(reply,/each requested line: 1, 2/);assert.match(reply,/past published timetable/);assert.match(reply,/does not confirm it actually ran/);assert.match(reply,/incomplete/);
});
test('computation limit cannot be described as proof no trip exists',()=>assert.match(resultReply({options:[],searchLimited:true},'en'),/cannot rule out/));
test('a past match is not simultaneously described as no matching case',()=>{
 const reply=resultReply({options:[],serviceEvidence:{checked:4,alternatives:[{kind:'publishedPast',date:'2026-12-20',time:'10:00',lines:['1']}]}},'en');assert.doesNotMatch(reply,/without a match/);assert.match(reply,/past published timetable/);
});
test('an uncovered date is missing data, not proof of no service',()=>assert.match(resultReply({options:[],date:'2027-01-01',meta:{startDate:'20261119',endDate:'20261231'},diagnostics:{code:'no_origin_departure',windowMinutes:240}},'en'),/outside the loaded timetable/));
