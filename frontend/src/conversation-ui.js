export function nextQuestion(draft,from,to){
 let question=draft.clarification;
 if(question?.field==='from'&&from&&!draft.choices?.some(c=>c.field==='from'))question=null;
 if(question?.field==='to'&&to&&!draft.choices?.some(c=>c.field==='to'))question=null;
 if(question)return question;
 if(!from)return {field:'from',en:'Where are you starting from?',hu:'Honnan indulsz?'};
 if(!to)return {field:'to',en:'Where would you like to go?',hu:'Hová szeretnél menni?'};
 if(draft.needsDeadline)return {field:'time',en:'What time do you need to arrive by?',hu:'Meddig kell megérkezned?'};
 return null;
}
export function contextFromControls(state,{from,to,constraints,defaults,network,date,time,departNow}){
 const intent={...state?.intent};
 const label=v=>typeof v==='string'?network.stops.find(s=>s.id===v)?.name:[v?.name,v?.address].filter(Boolean).join(', ');
 for(const [key,value] of [['fromQuery',from],['toQuery',to]]){
  const name=label(value),field=key==='fromQuery'?'from':'to',identity=typeof value==='string'?value:value?.id;
  if(name&&/^(?:map pin|my location|your location|current location)$/i.test(name)){delete intent[key];if(field==='from'){intent.useLocation=true;delete intent.originApproximate;}continue;}
  if(identity&&state?.resolved?.[field]===identity&&intent[key])continue;
  if(name&&!/^(?:map pin|my location|your location|current location)$/i.test(name))intent[key]=name;
  else if(state?.resolved?.[field]||!intent[key])delete intent[key];
 }
 for(const key of ['requiredLine','requiredLines','objective','allowedModes','requiredModes','preferredModes','excludedLines','preferredLines','maxBusRides','maxTramRides','maxTrolleybusRides','minBusRides','minTramRides','minTrolleybusRides','maxTransfers','maxWalk','maxWalkLeg','minTransferMinutes','maxWaitMinutes','maxDuration','preferLessWalking','arriveBy']){
  if(!Object.hasOwn(intent,key)&&state?.appliedConstraints&&JSON.stringify(state.appliedConstraints[key])===JSON.stringify(constraints[key]))continue;
  if(key==='maxDuration'&&constraints.autoDuration&&!Object.hasOwn(intent,key))continue;
  if(key==='maxTransfers'&&state?.intent?.objective==='longest'&&!Object.hasOwn(intent,key)&&constraints.maxTransfers===5)continue;
  if(Object.hasOwn(intent,key)||JSON.stringify(constraints[key])!==JSON.stringify(defaults[key]))intent[key]=constraints[key];
 }
 if(constraints.limitExtraTime)intent.extraMinutes=constraints.extraMinutes;else delete intent.extraMinutes;
 if(constraints.via)intent.viaName=label(constraints.via);else if(!state?.unresolvedFields?.includes('via'))delete intent.viaName;
 if(constraints.waypoints.length&&!state?.unresolvedFields?.some(f=>f.startsWith('visit'))&&!state?.pending?.startsWith('visit'))intent.visits=constraints.waypoints.map(w=>({query:label(w.stopId||w.point),stayMinutes:w.stayMinutes}));else if(!state?.unresolvedFields?.some(f=>f.startsWith('visit'))&&!state?.pending?.startsWith('visit'))delete intent.visits;
 if(intent.timeWindow){
  if(departNow||intent.arriveBy===true)delete intent.timeWindow;
  else intent.timeWindow={...intent.timeWindow,start:time};
 }
 if(!departNow){delete intent.departNow;intent.date=date;intent.time=time;}else{intent.departNow=true;delete intent.date;delete intent.time;delete intent.arriveBy;if(intent.objective==='latestDeparture')delete intent.objective;}
 return {intent,resolved:state?.resolved||{},pending:state?.pending||null,question:state?.question||null,unresolvedFields:state?.unresolvedFields||[],tripQueue:state?.tripQueue||null};
}
export function resultReply(result,language){
 const count=result.options.length;
 if(count&&result.objective==='longest')return language==='hu'?`${count} hosszabb utazást találtam a megadott időkereten belül. Az utazási időt növelem, nem a várakozást. Válassz a lehetőségek közül.`:`Found ${count} longer-ride options within the trip budgets shown. These favour time riding, rather than extra waiting. Choose an option to see it on the map.`;
 if(!count)return noTripReply(result,language);
 return language==='hu'?(count?`${count} megfelelő útvonalat találtam. Válassz a lehetőségek közül.`:'Ezekkel az igényekkel nem találtam járható utat. Módosíthatod az időpontot vagy az igényeidet.'):(count?`Found ${count} matching trip${count===1?'':'s'}. Choose an option to see it on the map.`:'No matching trip was found with these requirements. You can change the time or adjust your trip.');
}

export function noTripReply(result,language){
 const hu=language==='hu',d=result.diagnostics,e=result.serviceEvidence;const parts=[];
 const compactDate=result.date?.replaceAll('-',''),outside=compactDate&&result.meta?.startDate&&result.meta?.endDate&&(compactDate<result.meta.startDate||compactDate>result.meta.endDate);
 if(outside)parts.push(hu?'Ez a dátum a betöltött menetrend érvényességi idején kívül esik; ebből nem állapítható meg a közlekedés.':'That date falls outside the loaded timetable’s coverage; I cannot determine service for it from this data.');
 else if(result.searchLimited)parts.push(hu?'A keresés elérte a számítási keretet; nem tudom kizárni, hogy létezik megfelelő út.':'The search reached its computation limit, so I cannot rule out a matching trip.');
 else if(d?.code==='walking_limit')parts.push(hu?`A közeli megállók elérése legalább körülbelül ${d.minimumEndpointWalk} m gyaloglást igényel, a jelenlegi összesített korlát ${d.maxWalk} m.`:`Reaching the nearby transit stops needs at least approximately ${d.minimumEndpointWalk} m of walking in total, above the current ${d.maxWalk} m limit.`);
 else if(d?.code==='walking_leg_limit')parts.push(hu?`Nem található megálló az egyik végpont ${d.maxWalkLeg} m-es szakaszonkénti gyaloglási korlátján belül.`:`One endpoint has no transit stop within the current ${d.maxWalkLeg} m walking limit per leg.`);
 else if(d?.code==='no_origin_departure')parts.push(hu?`A betöltött menetrendben nincs elérhető indulás a kiindulópont közeléből a vizsgált ${d.windowMinutes} perces időablakban.`:`The loaded timetable has no eligible departure from stops reachable near your starting point within the ${d.windowMinutes}-minute search window.`);
 else parts.push(hu?'A megadott időpontra és igényekre nem találtam megfelelő csatlakozásokat. Ez nem bizonyítja, hogy az út soha nem lehetséges.':'No matching trip was found for this time and these requirements. That does not establish that the trip is never possible.');
 if(d?.requiredLines?.length)parts.push(hu?`A keresés az összes kért járatot megköveteli: ${d.requiredLines.join(', ')}.`:`The search requires riding each requested line: ${d.requiredLines.join(', ')}.`);
 if(!outside&&!result.searchLimited&&d?.code==='requirements_or_connections')parts.push(hu?`A teljes gyaloglási keret ${d.maxWalk} m. Megengednél több gyaloglást a kért járatok megtartásával?`:`The total walking limit is ${d.maxWalk} m. Would you like to allow more walking while keeping your requested lines?`);
 if(d?.nextDeparture){const time=new Date(d.nextDeparture.at*1000).toISOString().slice(11,16);parts.push(hu?`A következő menetrendi indulás: ${d.nextDeparture.line}, ${time}, ${d.nextDeparture.stop}.`:`The next eligible published departure near the start is line ${d.nextDeparture.line} at ${time} from ${d.nextDeparture.stop}.`);}
 if(e){const next=e.alternatives?.find(a=>a.kind!=='publishedPast'),past=e.alternatives?.find(a=>a.kind==='publishedPast');
 if(next)parts.push(hu?`Másik menetrendi időpontban van találat: ${next.date}, ${next.time} (${next.lines.join(' → ')}).`:`A matching published-timetable option was found for ${next.date} at ${next.time} (${next.lines.join(' → ')}).`);
 else if(e.checked&&!past)parts.push(hu?`${e.checked} további időpontot vagy menetrendi napot is ellenőriztem, találat nélkül${e.incomplete?' (a keresés részleges volt)':''}.`:`I also checked ${e.checked} other time/service-day cases without a match${e.incomplete?'; those checks were incomplete':''}.`);
 if(e.incomplete&&(next||past))parts.push(hu?'A további menetrendi ellenőrzés részleges volt.':'The additional timetable checks were incomplete.');
 if(past)parts.push(hu?`Korábbi kiadott menetrendi találat: ${past.date}, ${past.time} (${past.lines.join(' → ')}). Ez nem igazolja, hogy a járat ténylegesen közlekedett vagy újra indulni fog.`:`A past published timetable contains a match on ${past.date} at ${past.time} (${past.lines.join(' → ')}). This does not confirm it actually ran or will run again.`);
 parts.push(hu?'Korábbi élő járműadatok archívuma nem áll rendelkezésre.':'There is no historical live-operation archive available.');}
 return parts.join(' ');
}

export function refreshPlanMessage(messages,planId,result,summary,language){
 if(!planId||!messages.some(message=>message.plan?.id===planId))return messages;
 return messages.map(message=>message.plan?.id===planId?{...message,text:message.plan.agent?message.text:resultReply(result,language),plan:{...message.plan,...summary,searchLimited:result.searchLimited,id:planId}}:message);
}
