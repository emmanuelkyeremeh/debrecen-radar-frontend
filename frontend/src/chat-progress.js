const labels={
 queued:['Waiting for a request slot','Várakozás a kérés indítására'],
 model:['Reading your message','Az üzeneted értelmezése'],
 reviewing:['Reviewing the results','A találatok áttekintése'],
 search_places:['Looking up places','Helyek keresése'],
 update_trip:['Updating your trip','Az utazás módosítása'],
 plan_tour:['Building a tour within your time window','Városnéző út tervezése az időkereten belül'],
 plan_round_trip:['Planning outbound and return journeys','Az oda- és visszaút tervezése'],
 plan_trip:['Comparing timetable routes','Menetrendi útvonalak összehasonlítása'],
 inspect_no_match:['Checking alternatives','Alternatívák ellenőrzése'],
 get_live_vehicles:['Checking live vehicles','Élő járműadatok ellenőrzése'],
 get_departures:['Looking up departures','Indulások keresése'],
 get_line:['Checking the line and stops','A járat és a megállók ellenőrzése'],
 manage_trips:['Organising your trips','Az utazások rendezése'],
 apply_alternative:['Applying your chosen change','A választott módosítás alkalmazása'],
 show_route:['Displaying your route','Az útvonal megjelenítése'],
 routes_found:['Routes are ready','Az útvonalak elkészültek'],
 no_match:['Checking the search result','A keresési eredmény ellenőrzése'],
 tool_error:['Checking a detail','Egy részlet ellenőrzése']
};
export function progressLabel(event,language='en'){
 const index=language==='hu'?1:0;
 if(event?.stage==='routes_found'&&Number.isInteger(event.count)&&event.count>=0)return index?`${event.count} útvonalat találtam`:`Found ${event.count} route option${event.count===1?'':'s'}`;
 return labels[event?.stage]?.[index]||(index?'Dolgozom a válaszon':'Working on your reply');
}
export function addProgress(previous,event,at=Date.now()){
 if(!event||!Object.hasOwn(labels,event.stage))return previous;
 const current={stage:event.stage,...(Number.isInteger(event.count)?{count:event.count}:{}),at};
 if(previous?.current?.stage===current.stage&&previous.current.count===current.count)return previous;
 const history=previous?.current?[...(previous.history||[]),previous.current].slice(-8):[];
 return {startedAt:previous?.startedAt||at,current,history};
}
export function friendlyNotice(notice,language='en'){
 const legacy=['Some alternative searches were incomplete; more options may exist.','Néhány alternatíva keresése részleges volt.'];
 return legacy.includes(notice)?(language==='hu'?'További alternatívák is elérhetők lehetnek.':'More alternatives may be available.'):notice;
}
