// Origins must be supplied by the rider. Discard legacy device locations when
// reopening a conversation; a previous GPS fix is not a user-provided origin.
const deviceLabel=value=>/^(?:my location|your location|current location|saját helyzetem)(?:$|,)/i.test(String(value||'').trim());
export function providedLocationState(state){
 const device=state.from&&typeof state.from==='object'&&(deviceLabel(state.from.name)||state.from.source==='device');
 const context=state.context?{...state.context,intent:{...state.context.intent},resolved:{...state.context.resolved}}:null;
 if(context){delete context.intent.useLocation;if(device||deviceLabel(context.intent.fromQuery)){delete context.intent.fromQuery;delete context.intent.fromEvidence;delete context.intent.originApproximate;delete context.resolved.from;}}
 const question={field:'from',en:'Where are you starting from?',hu:'Honnan indulsz?'};
 if(device&&context){context.pending='from';context.question=question.en;}
 return {...state,from:device?null:state.from,context,question:device||state.question?.field==='from'?question:state.question};
}
