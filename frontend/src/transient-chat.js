// Ephemeral view state only. Never include it in saved conversations or controls.
export function updateTransient(previous,event){
 if(!['route_draft','answer_draft'].includes(event?.stage)||typeof event.turnId!=='string'||!Number.isSafeInteger(event.version)||event.version<0)return previous;
 if(previous&&previous.turnId!==event.turnId)return previous;
 const state=previous||{turnId:event.turnId,routeVersion:-1,answerVersion:-1,snapshot:null,text:''};
 if(event.stage==='route_draft'){
  if(event.version<state.routeVersion)return previous;
  const snapshot=event.snapshot;
  if(snapshot!==null&&(!snapshot?.query||!Array.isArray(snapshot?.result?.options)||!snapshot.result.options.length))return previous;
  if(event.version===state.routeVersion&&state.snapshot)return previous;
  return {...state,routeVersion:event.version,snapshot,text:event.version===state.routeVersion?state.text:''};
 }
 if(event.version<=state.answerVersion||event.routeVersion!==state.routeVersion||typeof event.text!=='string')return previous;
 return {...state,answerVersion:event.version,text:event.text};
}
