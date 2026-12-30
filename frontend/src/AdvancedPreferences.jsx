import React from 'react';
import SearchSelect from './SearchSelect.jsx';
import {useLanguage} from './i18n.jsx';
export const advancedDefaults={limitExtraTime:false,autoDuration:false,objective:'fastest',allowedModes:['bus','tram','trolleybus'],requiredModes:[],requiredLines:[],preferredModes:[],excludedLines:[],preferredLines:[],maxBusRides:6,maxTramRides:6,maxTrolleybusRides:6,minBusRides:0,minTramRides:0,minTrolleybusRides:0,maxWalkLeg:2000,minTransferMinutes:1,maxWaitMinutes:60,maxDuration:240,arriveBy:false,waypoints:[]};
export function AdvancedSummary({value,onEdit}){
 const {language}=useLanguage(),hu=language==='hu',c={...advancedDefaults,...value};
 const names={bus:hu?'busz':'bus',tram:hu?'villamos':'tram',trolleybus:hu?'troli':'trolley'};
 const items=[];
 if(c.requiredLines.length)items.push((hu?'Kötelező járatok: ':'Required lines: ')+c.requiredLines.join(', '));
 if(c.objective!=='fastest')items.push(({longest:hu?'Több utazás':'More riding',leastWalking:hu?'Kevesebb gyaloglás':'Least walking',fewestTransfers:hu?'Kevesebb átszállás':'Fewest transfers',leastWaiting:hu?'Kevesebb várakozás':'Least waiting',latestDeparture:hu?'Legkésőbbi indulás':'Latest departure'})[c.objective]);
 if(c.autoDuration)items.push(hu?'Többféle úthossz':'Compare trip lengths');
 if(!c.autoDuration&&c.maxDuration!==240)items.push(`${c.maxDuration} ${hu?'perc teljes keret':'min total budget'}`);
 for(const [mode,key] of [['bus','maxBusRides'],['tram','maxTramRides'],['trolleybus','maxTrolleybusRides']])if(c[key]!==6)items.push(`≤ ${c[key]} ${names[mode]}`);
 if(c.minBusRides)items.push(`≥ ${c.minBusRides} ${names.bus}`);
 if(c.minTrolleybusRides)items.push(`≥ ${c.minTrolleybusRides} ${names.trolleybus}`);
 if(c.minTramRides)items.push(`≥ ${c.minTramRides} ${names.tram}`);
 for(const mode of c.requiredModes)items.push(`${hu?'Kötelező':'Require'} ${names[mode]}`);
 for(const mode of c.preferredModes)items.push(`${hu?'Előnyben':'Prefer'} ${names[mode]}`);
 if(c.allowedModes.length!==3)items.push((hu?'Csak: ':'Only: ')+c.allowedModes.map(m=>names[m]).join(', '));
 if(c.excludedLines.length)items.push((hu?'Kizárt: ':'Avoid: ')+c.excludedLines.join(', '));
 if(c.preferredLines.length)items.push((hu?'Előnyben: ':'Prefer: ')+c.preferredLines.join(', '));
 if(c.minTransferMinutes!==1)items.push(`${c.minTransferMinutes} ${hu?'perc átszálláshoz':'min to change'}`);
 if(c.maxWaitMinutes!==60)items.push(`≤ ${c.maxWaitMinutes} ${hu?'perc várakozás':'min transfer wait'}`);
 if(c.maxWalkLeg!==2000)items.push(`≤ ${c.maxWalkLeg} m ${hu?'szakaszonként':'per walk'}`);
 if(c.arriveBy)items.push(hu?'Érkezési határidő':'Arrival deadline');
 if(c.waypoints.length)items.push(`${c.waypoints.length} ${hu?'köztes helyszín':'ordered visits'}`);
 return items.map((item,i)=><button type="button" key={i} onClick={onEdit}>{item}</button>);
}
export default function AdvancedPreferences({value,onChange,network,onDeadline,expanded}){
 const {language}=useLanguage(),hu=language==='hu',c={...advancedDefaults,...value};
 const change=(key,v)=>onChange(key,v),toggle=(key,mode)=>change(key,c[key].includes(mode)?c[key].filter(m=>m!==mode):[...c[key],mode]);
 const lineOptions=[...new Set(network.routes.map(r=>r.name))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(n=>({value:n,label:n}));
 const stopOptions=[...new Map(network.stops.map(s=>[s.name,s])).values()].map(s=>({value:s.id,label:s.name}));
 const number=(key,label,min,max)=><label key={key}>{label}<input type="number" min={min} max={max} value={c[key]} onChange={e=>{if(e.target.value!=='')change(key,Number(e.target.value));}}/></label>;
 return <details className="advanced-preferences" open={expanded}><summary>{hu?'További utazási igények':'Journey goals, transport and visits'}</summary><div className="constraint-grid">
 <label className="full">{hu?'Cél':'Journey goal'}<select value={c.objective} onChange={e=>change('objective',e.target.value)}>{Object.entries({fastest:hu?'Legkorábbi érkezés':'Earliest arrival',longest:hu?'Több utazás az időkereten belül':'Most riding within time budget',leastWalking:hu?'Legkevesebb gyaloglás':'Least walking',fewestTransfers:hu?'Legkevesebb átszállás':'Fewest transfers',leastWaiting:hu?'Legkevesebb várakozás':'Least waiting',latestDeparture:hu?'Legkésőbbi indulás (érkezési határidővel)':'Latest departure (set arrival deadline)'}).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
 {number('maxDuration',hu?'Teljes időkeret (perc)':'Total time budget (min)',10,240)}{number('maxWalkLeg',hu?'Gyaloglás szakaszonként (m)':'Each walk limit (m)',0,2000)}
 {number('minBusRides',hu?'Legalább ennyi busz':'Minimum bus boardings',0,6)}{number('minTrolleybusRides',hu?'Legalább ennyi troli':'Minimum trolley boardings',0,6)}
 {number('maxBusRides',hu?'Legfeljebb ennyi busz':'Maximum bus boardings',0,9)}{number('minTramRides',hu?'Legalább ennyi villamos':'Minimum tram boardings',0,6)}
 {number('maxTramRides',hu?'Legfeljebb ennyi villamos':'Maximum tram boardings',0,9)}{number('maxTrolleybusRides',hu?'Legfeljebb ennyi troli':'Maximum trolley boardings',0,9)}
 {number('minTransferMinutes',hu?'Átszállási idő (perc)':'Minimum change time (min)',0,30)}{number('maxWaitMinutes',hu?'Max. várakozás (perc)':'Maximum transfer wait (min)',1,180)}
 <label className="checkbox full"><input type="checkbox" checked={c.arriveBy} onChange={e=>{change('arriveBy',e.target.checked);if(e.target.checked){change('objective','latestDeparture');onDeadline();}else if(c.objective==='latestDeparture')change('objective','fastest');}}/>{hu?'A fenti időpont érkezési határidő':'Use the time above as an arrival deadline'}</label>
 {['allowedModes','requiredModes','preferredModes'].map(key=><fieldset className="mode-settings full" key={key}><legend>{({allowedModes:hu?'Engedélyezett járművek':'Allowed transport',requiredModes:hu?'Kötelező járművek':'Must include',preferredModes:hu?'Előnyben részesített':'Prefer, if feasible'})[key]}</legend>{[['bus',hu?'Busz':'Bus'],['tram',hu?'Villamos':'Tram'],['trolleybus',hu?'Troli':'Trolley']].map(([m,name])=><label key={m}><input type="checkbox" checked={c[key].includes(m)} onChange={()=>toggle(key,m)}/>{name}</label>)}</fieldset>)}
 {['excludedLines','preferredLines'].map(key=><div className="full" key={key}><SearchSelect label={key==='excludedLines'?(hu?'Járat kizárása':'Avoid a line'):(hu?'Járat előnyben':'Prefer a line')} value="" options={[{value:'',label:hu?'Járat hozzáadása':'Add a line'},...lineOptions]} onChange={v=>{if(v&&!c[key].includes(v))change(key,[...c[key],v]);}}/><div className="editable-tags">{c[key].map(n=><button type="button" key={n} onClick={()=>change(key,c[key].filter(v=>v!==n))}>{n} ×</button>)}</div></div>)}
 <div className="full waypoint-controls"><span>{hu?'Sorrendben érintendő helyek':'Visit these stops in order'}</span>{c.waypoints.map((w,i)=><div key={i}>{w.point?<p>{i+1}. {w.point.name}</p>:<SearchSelect label={`${i+1}. ${hu?'helyszín':'visit'}`} value={w.stopId} options={stopOptions} onChange={v=>change('waypoints',c.waypoints.map((x,j)=>i===j?{...x,stopId:v}:x))}/>}<label>{hu?'Ott töltött perc':'Stay minutes'}<input type="number" min="0" max="120" value={w.stayMinutes} onChange={e=>change('waypoints',c.waypoints.map((x,j)=>i===j?{...x,stayMinutes:+e.target.value}:x))}/></label><button type="button" aria-label={hu?'Helyszín törlése':'Remove visit'} onClick={()=>change('waypoints',c.waypoints.filter((_,j)=>i!==j))}>×</button></div>)}{c.waypoints.length<3&&<SearchSelect label={hu?'Helyszín hozzáadása':'Add a visit'} value="" options={[{value:'',label:hu?'Megálló kiválasztása':'Choose a stop'},...stopOptions]} onChange={v=>{if(v)change('waypoints',[...c.waypoints,{stopId:v,stayMinutes:0}]);}}/>}<small>{hu?'0 perc: érintés. A gyalogos kapcsolatok becslések.':'0 minutes means pass through. Walking links are approximate.'}</small></div>
 </div></details>;
}
