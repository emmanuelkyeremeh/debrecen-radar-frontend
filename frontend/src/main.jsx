import {updateTransient} from './transient-chat.js';
import {readChatStream} from './chat-stream.js';
import {addProgress} from './chat-progress.js';
import {listTrips,saveTrip,deleteTrip,clearTrips,summarizePlan} from './trip-history.js';
import TripConversation from './TripConversation.jsx';
import {nextQuestion,contextFromControls,resultReply,refreshPlanMessage} from './conversation-ui.js';
import AdvancedPreferences,{advancedDefaults,AdvancedSummary} from './AdvancedPreferences.jsx';
import {apiUrl} from './api-url.js';
import {startVehiclePolling} from './vehicle-polling.js';
import SearchSelect from './SearchSelect.jsx';
import {providedLocationState} from './location.js';
import RadarMap from './RadarMap.jsx';
import VehicleCard from './VehicleCard.jsx';
import PlaceInput from './PlaceInput.jsx';
import { LanguageProvider, useLanguage } from './i18n.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import maplibregl from 'maplibre-gl';
import { Trash2, Radar, ArrowUpDown, MapPin, ArrowRight, ChevronRight, Clock3, Footprints, BusFront, TramFront, SlidersHorizontal, X, Sparkles, RefreshCw, Navigation, Layers, CircleHelp, ArrowUp, ChevronDown } from 'lucide-react';
import 'maplibre-gl/dist/maplibre-gl.css';
import './styles.css';
import './chat-layout.css';
const COLORS = {
  bus: '#2564a8',
  tram: '#b66b14',
  trolleybus: '#33865e'
};
const emptyGeo = {
  type: 'FeatureCollection',
  features: []
};
const defaults = {
  ...advancedDefaults,
  requiredLine: '',
  via: '',
  maxWalk: 800,
  maxTransfers: 2,
  extraMinutes: 10,
  preferLessWalking: false
};
const localNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Budapest',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    time: `${p.hour}:${p.minute}`
  };
};
const liveDeparture=()=>({date:localNow().date,time:new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Budapest',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date())});
const clock=s=>s==null?'—':`${String((Math.floor(s/3600)%24+24)%24).padStart(2,'0')}:${String((Math.floor(s/60)%60+60)%60).padStart(2,'0')}${s>=86400?' +1d':s<0?' −1d':''}`;
const mins = s => Math.round(s / 60);
const clean = s => (s || '').replace(/^Debrecen,\s*/, '');
async function api(url, body, signal, onProgress) {
  let token;
  if(url==='interpret'||url==='chat'||url==='route-selection'){try{token=localStorage.getItem('radar-session');}catch{}const session=await fetch(apiUrl('session'),{method:'POST',headers:{Authorization:'Bearer '+(token||'')}}).then(r=>r.json());token=session.token;try{localStorage.setItem('radar-session',token);}catch{}}
  const r = await fetch(apiUrl(url), {
    ...(body ? {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',...(url==='chat'?{Accept:'application/x-ndjson'}:{}),...(token?{Authorization:'Bearer '+token}:{})
      },
      body: JSON.stringify(body)
    } : {}),
    signal
  });
  let data;
  try{data=r.ok&&r.headers.get('content-type')?.includes('application/x-ndjson')?await readChatStream(r,{onProgress}):await r.json();}
  catch(error){if(error.quota)window.dispatchEvent(new CustomEvent('radar-quota',{detail:error.quota}));throw error;}
  if(data.quota)window.dispatchEvent(new CustomEvent('radar-quota',{detail:data.quota}));
  if (!r.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
function Logo(){return <img className="radar-logo" src="/brand/debrecen-radar.svg" alt=""/>;}
function Badge({
  route
}) {
  return <span className="line-badge" style={{
    background: COLORS[route.mode] || COLORS.bus
  }}>{route.name}</span>;
}
function App() {
  const {
    t,
    language,
    setLanguage
  } = useLanguage();
  const lastQuery=useRef(null),selectedKey=useRef(''),currentPlanRef=useRef(null);
  const [departNow,setDepartNow]=useState(true),[resultFocus,setResultFocus]=useState(0);
  useEffect(()=>{if(!resultFocus)return;requestAnimationFrame(()=>{const panel=document.getElementById('trips-panel');if(panel)panel.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});},[resultFocus]);
  const [aiDraft,setAiDraft]=useState(null),[queuedSearch,setQueuedSearch]=useState(false),[manualOpen,setManualOpen]=useState(false);
  const [chatTransient,setChatTransient]=useState(null);
  const [chatProgress,setChatProgress]=useState(null),[selectionBusy,setSelectionBusy]=useState(false);
  const [thread,setThread]=useState([]),[conversationContext,setConversationContext]=useState(null),[pendingQuestion,setPendingQuestion]=useState(null);
  const chatPlanning=useRef(false),agentApplied=useRef(false),agentResult=useRef(false);
  const manualRef=useRef(null);
  const editSettings=()=>{setManualOpen(true);requestAnimationFrame(()=>manualRef.current?.scrollIntoView({behavior:'smooth',block:'nearest'}));};
  const [mapView,setMapView]=useState('3d');
  const [mobilePanel,setMobilePanel]=useState('plan'),[resetVersion,setResetVersion]=useState(0);
  const aiRevision=useRef(0);
  const [now,setNow]=useState(new Date());
  const selectFrom=value=>{setFrom(value);setError('');};
  const positionRef = useRef(new Map());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const [network, setNetwork] = useState(null),
    [loadError, setLoadError] = useState(''),
    [from, setFrom] = useState(null),
    [to, setTo] = useState(null),
    [date, setDate] = useState(localNow().date),
    [time, setTime] = useState(localNow().time),
    [constraints, setConstraints] = useState(defaults),
    [live, setLive] = useState(null),
    [results, setResults] = useState(null),
    [selectedIndex, setSelectedIndex] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [filters, setFilters] = useState({
      bus: true,
      tram: true,
      trolleybus: true,stops:true
    }),
    [pinMode, setPinMode] = useState(''),
    [vehicleId, setVehicle] = useState(null),
    [nl, setNl] = useState(''),
    [aiBusy, setAiBusy] = useState(false),
    [showInfo, setShowInfo] = useState(false),
    [dirty, setDirty] = useState(false);
  const mapRef = useRef(null),
    requestId = useRef(0);
  const draftSnapshot=aiBusy&&chatTransient?.settingsRevision===requestId.current?chatTransient.snapshot:null;
  const draftIndex=Math.max(0,Number(/^option-([1-9]\d*)$/.exec(draftSnapshot?.selectedRouteId||'')?.[1]||1)-1);
  const draftSelected=draftSnapshot?.result.options[draftIndex]||draftSnapshot?.result.options[0];
  const selected = results?.options[selectedIndex],
    vehicle = live?.vehicles.find(v => v.id === vehicleId);
  const tripKey=trip=>trip?.legs.filter(l=>l.type==='ride').map(l=>l.tripId+':'+l.from.id+':'+l.to.id).join('|')||'';
  selectedKey.current=tripKey(selected);
  useEffect(() => {
    const controller = new AbortController();
    api('network', null, controller.signal).then(n => {
      setNetwork(n);
    }).catch(e => {
      if (e.name !== 'AbortError') setLoadError("Could not connect to the local backend. Start both services with npm run dev.");
    });
    return () => controller.abort();
  }, []);
  useEffect(()=>startVehiclePolling({request:signal=>api('vehicles',null,signal),onSnapshot:setLive}),[]);
  useEffect(() => {
    if(agentApplied.current){agentApplied.current=false;setDirty(false);return;}
    setDirty(true);
    requestId.current++;
    setBusy(false);
  }, [from, to, date, time, constraints,departNow]);
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setLive(v => v ? {
      ...v,
      vehicles: v.vehicles.map(x => {
        const age = x.timestamp ? Math.round(Date.now() / 1000 - x.timestamp) : null;
        return {
          ...x,
          ageSeconds: age,
          stale: age === null || age > 120 || age < -30
        };
      }),
      stale: !v.headerTimestamp || Date.now() / 1000 - v.headerTimestamp > 120 || Date.now() / 1000 < v.headerTimestamp - 30
    } : v), 10000);
    return () => clearInterval(timer);
  }, [!!live]);
  const change = (key, value) => setConstraints(c => ({
    ...c,
    ...(key==='maxDuration'?{autoDuration:false}:{}),
    [key]: value
  }));
  async function findTrips(c = constraints) {
    agentResult.current=false;
    if (!from || !to) {
      setError("Select an origin and a destination from the suggestions or the map.");
      return;
    }
    const id = ++requestId.current;
    setBusy(true);
    setError('');
    setDirty(false);
    try {
      const departure=departNow?liveDeparture():{date,time};
      const query={from,to,...departure,constraints:c};lastQuery.current=query;
      let r=await api('plan',query);
      if(!r.options.length&&id===requestId.current){try{const evidence=await api('service-options',query);r={...r,serviceEvidence:evidence};}catch{}}
      if (id === requestId.current) {
        setResults(r);setManualOpen(false);const plan={...summarizePlan(r),query:{from:query.from,to:query.to,constraints:query.constraints}};setCurrentPlan(plan.id);setHistorical(false);
        setThread(messages=>[...messages,{id:crypto.randomUUID(),role:'assistant',text:resultReply(r,language),plan}]);chatPlanning.current=false;setResultFocus(v=>v+1);
        setSelectedIndex(0);
        setVehicle(null);setMobilePanel('plan');

      }
    } catch (e) {
      if (id === requestId.current){setError(e.message);if(chatPlanning.current){setThread(messages=>[...messages,{role:'assistant',text:e.message}]);chatPlanning.current=false;}}
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  }
  function resetAll(){
    aiRevision.current++;requestId.current++;
    lastQuery.current=null;selectedKey.current='';agentResult.current=false;
    setFrom(null);setTo(null);setConstraints({...defaults});setResults(null);setSelectedIndex(0);
    const current=localNow();setDate(current.date);setTime(current.time);setDepartNow(true);
    setThread([]);setConversationContext(null);setPendingQuestion(null);chatPlanning.current=false;
    setAiDraft(null);setQueuedSearch(false);setManualOpen(false);setResultFocus(0);document.querySelector('.planning-sheet')?.scrollTo({top:0});setVehicle(null);setPinMode('');setNl('');setAiBusy(false);setChatProgress(null);setChatTransient(null);setError('');setBusy(false);setDirty(false);
    setFilters({bus:true,tram:true,trolleybus:true,stops:true});setMapView('3d');setShowInfo(false);setMobilePanel('plan');setResetVersion(n=>n+1);
  }
  async function chooseTrip(index){
    if(aiBusy||busy||selectionBusy)return false;
    if(network?.aiArchitecture==='agent'&&conversationContext?.agent&&agentResult.current&&!historical){const revision=aiRevision.current;setSelectionBusy(true);try{const r=await api('route-selection',{conversationId:tripId,tripId:conversationContext.activeTripId,routeId:'option-'+(index+1),computedAt:results?.computedAt,language});if(revision!==aiRevision.current)return false;if(r.query){agentApplied.current=true;selectFrom(r.query.from,'prompt');setTo(r.query.to);setConstraints({...defaults,...r.query.constraints});lastQuery.current=r.query;}setConversationContext(previous=>({...previous,activeTripId:r.activeTripId,trips:r.trips}));setThread(messages=>[...messages,{id:crypto.randomUUID(),role:'assistant',text:r.message}]);}catch(error){setError(error.message);return false;}finally{setSelectionBusy(false);}}
    setSelectedIndex(index);setVehicle(null);setMobilePanel('map');return true;
  }
  async function interpret(override) {
    const submitted=(typeof override==='string'?override:nl).trim();if(!submitted||aiBusy||busy||queuedSearch)return;
    const revision=++aiRevision.current,settingsRevision=requestId.current;
    const context=contextFromControls(conversationContext,{from,to,constraints,defaults,network,date,time,departNow});
    setThread(messages=>[...messages,{role:'user',text:submitted}]);setNl('');
    setManualOpen(false);setChatTransient(null);setAiBusy(true);setChatProgress(addProgress(null,{stage:'model'}));setError('');if(network?.aiArchitecture!=='agent'){setResults(null);lastQuery.current=null;}setVehicle(null);
    try {
      const r=network?.aiArchitecture==='agent'
        ?await api('chat',{text:submitted,conversationId:tripId,language,...((!conversationContext?.agent||dirty)?{controls:{from,to,date,time,departNow,constraints}}:{})},undefined,event=>{if(revision!==aiRevision.current||settingsRevision!==requestId.current)return;if(['route_draft','answer_draft'].includes(event.stage))setChatTransient(previous=>{const next=updateTransient(previous,event);return next?{...next,settingsRevision}:next;});else setChatProgress(previous=>addProgress(previous,event));})
        :await api('interpret',{text:submitted,context:{...context,recentMessages:thread.slice(-6).map(message=>({role:message.role,text:message.text.slice(0,1000)}))}});
      if(revision!==aiRevision.current||settingsRevision!==requestId.current)return;
      if(r.architecture==='agent'){
        agentApplied.current=true;
        selectFrom(r.state.from,'prompt');setTo(r.state.to);setConstraints({...defaults,...r.state.constraints});
        setDepartNow(r.state.departNow);setDate(r.state.date);setTime(r.state.time.slice(0,5));
        setAiDraft(null);setPendingQuestion(null);setConversationContext({...r.conversation,activeTripId:r.activeTripId,trips:r.trips});
        let plan;
        if(r.result){
          agentResult.current=true;
          plan={...summarizePlan(r.result),agent:true,searchLimited:r.result.searchLimited,query:r.query};lastQuery.current=r.query;
          setResults(r.result);setSelectedIndex(r.selectedRouteId?Number(r.selectedRouteId.replace('option-',''))-1:0);setCurrentPlan(plan.id);setHistorical(false);setResultFocus(v=>v+1);
        }else if(r.clearPlan){setResults(null);lastQuery.current=null;setCurrentPlan(null);}
        if(r.selectedVehicleId)setVehicle(r.selectedVehicleId);
        setThread(messages=>[...messages,{id:crypto.randomUUID(),role:'assistant',text:r.message,notices:r.notices,...(plan?{plan}:{})}]);
        setDirty(false);setMobilePanel(r.selectedRouteId||r.selectedVehicleId?'map':'plan');return;
      }
      if(!r.available||r.unsupported){setThread(messages=>[...messages,{role:'assistant',text:r.message}]);setConversationContext(r.conversation||context);setPendingQuestion(null);return;}
      setConstraints(c=>({...((r.replaceSettings||r.newTrip)?defaults:c),...r.constraints}));
      const changed=r.changedFields||[];
      const effectiveFrom=r.resetTrip||r.choices?.some(c=>c.field==='from')?r.from||null:(r.from&&(!from||changed.includes('fromQuery'))?r.from:from);
      const effectiveTo=r.resetTrip||r.choices?.some(c=>c.field==='to')?r.to||null:(r.to&&(!to||changed.includes('toQuery'))?r.to:to);
      if(effectiveFrom!==from)selectFrom(effectiveFrom,'prompt');if(effectiveTo!==to)setTo(effectiveTo);
      if(r.resetTrip&&!r.date&&!r.time)setDepartNow(true);
      if(r.departNow){const current=localNow();setDepartNow(true);setDate(current.date);setTime(current.time);}
      else if(r.date||r.time){setDepartNow(false);if(r.date)setDate(r.date);if(r.time)setTime(r.time);}
      setAiDraft(r);
      const question=nextQuestion(r,effectiveFrom,effectiveTo);
      setPendingQuestion(question);setConversationContext({...r.conversation,pending:question?.field||null});
      if(question){setThread(messages=>[...messages,{role:'assistant',text:question[language]||question.en}]);requestAnimationFrame(()=>document.getElementById('trip-description')?.focus());}
      else {chatPlanning.current=true;setQueuedSearch(true);}
    } catch(e){if(revision===aiRevision.current){setThread(messages=>[...messages,{role:'assistant',text:e.message,error:true}]);setNl(submitted);}}
    finally{if(revision===aiRevision.current){setAiBusy(false);setChatProgress(null);setChatTransient(null);}}
  }
  useEffect(()=>{if(!queuedSearch)return;setQueuedSearch(false);findTrips();},[queuedSearch]);
  useEffect(()=>{
    if(!results||dirty||agentResult.current)return;let active=true,pending=false;const controller=new AbortController();
    const refresh=async()=>{if(pending||!lastQuery.current)return;pending=true;const revision=requestId.current;const query={...lastQuery.current,...(departNow?liveDeparture():{})};
      try{const r=await api('plan',query,controller.signal);if(!active||revision!==requestId.current)return;const index=r.options.findIndex(o=>tripKey(o)===selectedKey.current);setResults(r);setSelectedIndex(index<0?0:index);const planId=currentPlanRef.current;const summary=summarizePlan(r);setThread(messages=>refreshPlanMessage(messages,planId,r,summary,language));}catch{/* Background updates stay quiet; keep the last rendered result. */}finally{pending=false;}};
    const timer=setInterval(refresh,20000);return()=>{active=false;controller.abort();clearInterval(timer);};
  },[!!results,dirty,departNow,language]);
  const point = p => {
    const target=p.endpoint||pinMode;if (!target) return;
    const v = p.stopId || {
      lat: p.lat,
      lon: p.lon,
      name: `Map pin · ${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`
    };
    (target === 'from' ? selectFrom : setTo)(v);
    setPinMode('');setMobilePanel('plan');
  };
  const [tripId,setTripId]=useState(()=>crypto.randomUUID()),[history,setHistory]=useState([]),[historyOpen,setHistoryOpen]=useState(false),[historyReady,setHistoryReady]=useState(false),[storageError,setStorageError]=useState(''),[currentPlan,setCurrentPlan]=useState(null),[historical,setHistorical]=useState(false),[detailsOpen,setDetailsOpen]=useState(false),[quota,setQuota]=useState(null);
  currentPlanRef.current=currentPlan;
  const historyGeneration=useRef(0);
  const latestSnapshot=useRef(null);
  function restoreTrip(trip){
    if(historyReady&&latestSnapshot.current){saveTrip(latestSnapshot.current).then(()=>listTrips()).then(setHistory).catch(()=>setStorageError('Your browser could not save this chat.'));}
    latestSnapshot.current=null;
    resetAll();setDetailsOpen(false);setHistoryOpen(false);setCurrentPlan(null);setHistorical(!!trip?.messages?.length);
    if(!trip){setTripId(crypto.randomUUID());return;}
    setTripId(trip.id);setThread(trip.messages||[]);const v=providedLocationState(trip.state||{});
    selectFrom(v.from||null,'saved');setTo(v.to||null);setDate(v.date||localNow().date);setTime(v.time||localNow().time);setDepartNow(v.departNow!==false);setConstraints({...defaults,...v.constraints});setConversationContext(v.context||null);setPendingQuestion(v.question||null);setNl(v.draft||'');
  }
  useEffect(()=>{let active=true;listTrips().then(rows=>{if(!active)return;setHistory(rows);let last;try{last=localStorage.getItem('radar-active-trip');}catch{}const trip=rows.find(row=>row.id===last);if(trip)restoreTrip(trip);setHistoryReady(true);}).catch(()=>{setStorageError('Chats cannot be saved in this browser. You can still plan trips.');setHistoryReady(true);});return()=>{active=false;};},[]);
  useEffect(()=>{const listener=e=>setQuota(e.detail);window.addEventListener('radar-quota',listener);return()=>window.removeEventListener('radar-quota',listener);},[]);
  useEffect(()=>{if(!historyReady)return;try{localStorage.setItem('radar-active-trip',tripId);}catch{}if(!thread.length&&!nl.trim())return;
    const generation=historyGeneration.current;
    const title=thread.find(m=>m.role==='user')?.text?.slice(0,70)||nl.trim().slice(0,70)||'New trip';
    const row={id:tripId,title,updatedAt:Date.now(),messages:thread,state:{from,to,date,time,departNow,constraints,context:conversationContext,question:pendingQuestion,draft:nl}};
    latestSnapshot.current=row;
    const timer=setTimeout(()=>{if(generation!==historyGeneration.current)return;saveTrip(row).then(()=>listTrips()).then(setHistory).catch(()=>setStorageError('Your browser could not save this chat.'));},300);return()=>clearTimeout(timer);
  },[historyReady,tripId,thread,from,to,date,time,departNow,constraints,conversationContext,pendingQuestion,nl]);
  useEffect(()=>{if(!manualOpen&&!historyOpen&&!detailsOpen)return;const previous=document.activeElement;const dialog=document.querySelector('.chat-overlay [role=dialog]');const focusable=()=>[...(dialog?.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href]')||[])].filter(el=>el.getClientRects().length);focusable()[0]?.focus();const escape=e=>{if(e.key==='Escape'){setManualOpen(false);setHistoryOpen(false);setDetailsOpen(false);}if(e.key==='Tab'){const elements=focusable(),first=elements[0],last=elements.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};window.addEventListener('keydown',escape);return()=>{window.removeEventListener('keydown',escape);previous?.focus();};},[manualOpen,historyOpen,detailsOpen]);
  useEffect(()=>{if(network?.aiProvider!=='nvidia')return;let token;try{token=localStorage.getItem('radar-session');}catch{}fetch(apiUrl('session'),{method:'POST',headers:{Authorization:'Bearer '+(token||'')}}).then(r=>r.json()).then(session=>{try{localStorage.setItem('radar-session',session.token);}catch{}setQuota(session.quota);}).catch(()=>{});},[network?.aiProvider]);
  useEffect(()=>{const flush=()=>{if(latestSnapshot.current)saveTrip(latestSnapshot.current).catch(()=>{});};const hidden=()=>{if(document.visibilityState==='hidden')flush();};document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',flush);return()=>{document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',flush);};},[]);
  const newTrip=()=>restoreTrip(null);
  async function deleteConversation(id){
    const active=id===tripId;
    if(active){historyGeneration.current++;latestSnapshot.current=null;restoreTrip(null);}
    try{await deleteTrip(id);setHistory(await listTrips());}
    catch{setStorageError(language==='hu'?'Nem sikerült törölni a beszélgetést. Próbáld újra.':'Could not delete the conversation. Please try again.');}
  }
  const renderPlan=plan=><div className="chat-route-options">{plan.tour&&<p className="route-search-note">{language==='hu'?'Városnézés időkerete':'Tour window'}: {plan.tour.window.start}–{plan.tour.window.end}</p>}{plan.searchLimited&&<p role="status" className="route-search-note" title={language==='hu'?'Ezek az utak megfelelnek az igényeidnek; további lehetőségek is lehetnek.':'These routes meet your requirements; the search did not explore every alternative.'}><span aria-hidden="true">ⓘ</span>{language==='hu'?'További útvonalak is elérhetők lehetnek.':'More routes may be available.'}</p>}<small>{new Date(plan.createdAt).toLocaleString(language==='hu'?'hu-HU':'en-GB')}{plan.id!==currentPlan||historical?' · Previous plan':''}</small>{plan.options.map((option,i)=><div className={'compact-route '+(plan.id===currentPlan&&selectedIndex===i?'chosen':'')} key={i}><button type="button" onClick={()=>{if(plan.id===currentPlan&&!historical)chooseTrip(i);}} disabled={plan.id!==currentPlan||historical||aiBusy||busy||selectionBusy}><strong>{mins(option.totalSeconds)} min</strong><span>{clock(option.departure)} → {clock(option.arrival)}</span><div>{option.lines.map((line,j)=><Badge key={j} route={line}/>)}<small>{option.transfers} transfers · {option.walk} m walk</small></div></button>{plan.id===currentPlan&&!historical&&<button className="route-steps" type="button" disabled={aiBusy||busy||selectionBusy} onClick={async()=>{if(await chooseTrip(i))setDetailsOpen(true);}}>View steps <ChevronRight size={13}/></button>}</div>)}{plan.id!==currentPlan||historical?<button type="button" className="secondary-button" onClick={()=>{if(plan.query){selectFrom(plan.query.from,'saved');setTo(plan.query.to);setConstraints({...defaults,...plan.query.constraints});}setDepartNow(true);setQueuedSearch(true);}}>Plan again now</button>:!plan.options.length&&<button type="button" className="secondary-button" onClick={()=>setDetailsOpen(true)}>See service options</button>}</div>;
  if (!network) return <div className="loading"><Logo /><h1>Debrecen Radar</h1><p>{(loadError&&t(loadError)) || t("Loading the city\u2019s network\u2026")}</p>{loadError && <button onClick={() => location.reload()}>{t("Try again")}</button>}</div>;
  return <div className="app-shell chat-first">
  <header className="topbar"><a className="brand" href="/" aria-label="Debrecen Radar home"><span className="brand-mark"><Logo /></span><span>Debrecen <strong>Radar</strong><small>{t("DKV \xB7 CITY TRANSIT")}</small></span></a><div className="top-context"><span>{t("DEBRECEN, HUNGARY")}</span><span className="context-divider" /> <Clock3 size={14} /> <time dateTime={now.toISOString()}>{now.toLocaleTimeString(language === 'hu' ? 'hu-HU' : 'en-GB', {
            timeZone: 'Europe/Budapest',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
          })}</time> <span>Debrecen</span></div><nav className="header-actions"><div className="view-switch" role="group" aria-label={language==='hu'?'Térképnézet':'Map view'}>{['2d','3d'].map(view=><button key={view} type="button" aria-pressed={mapView===view} onClick={()=>setMapView(view)}>{view.toUpperCase()}</button>)}</div><div className="language-switch" role="group" aria-label="Language / Nyelv"><button type="button" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button><button type="button" aria-pressed={language === 'hu'} onClick={() => setLanguage('hu')}>HU</button></div><button className="about-button" aria-label={t("About the data")} onClick={() => setShowInfo(!showInfo)}><CircleHelp size={18} /><span>{t("About the data")}</span></button></nav></header>
  <nav className="mobile-trip-tabs">{['plan','map'].map(panel=><button type="button" key={panel} aria-pressed={mobilePanel===panel} onClick={()=>setMobilePanel(panel)}>{panel==='plan'?(language==='hu'?'Beszélgetés':'Chat'):(language==='hu'?'Térkép':'Map')}</button>)}</nav>
  <main className={'workspace mobile-panel-'+mobilePanel+(results?' has-results':'')+(pendingQuestion?' has-question':'')}>
   <aside className="planning-sheet"><div className="planner" id="plan-panel">
    <div className="chat-header"><button type="button" onClick={()=>setHistoryOpen(true)} aria-label="Saved chats">☰</button><div><h1>{language==='hu'?'Útiterv':'Your trips'}</h1><small>Saved on this device</small></div><button type="button" onClick={newTrip}>＋ New trip</button>{(thread.length>0||nl.trim()||history.some(trip=>trip.id===tripId))&&<button type="button" className="delete-conversation" aria-label={language==='hu'?'Beszélgetés törlése':'Delete conversation'} title={language==='hu'?'Beszélgetés törlése':'Delete conversation'} onClick={()=>deleteConversation(tripId)}><Trash2 size={17}/></button>}</div>
    <div className="chat-trip-strip"><span>{results?.tour?`${typeof from==='string'?clean(network.stops.find(s=>s.id===from)?.name):from?.name} · ${language==='hu'?'Városnézés':'City tour'} ${results.tour.window.start}–${results.tour.window.end}`:[from,to].map(v=>typeof v==='string'?clean(network.stops.find(s=>s.id===v)?.name):v?.name).filter(Boolean).join(' → ')||'Let’s plan your next trip'}</span><button type="button" onClick={editSettings}><SlidersHorizontal size={14}/> Edit trip</button></div>
    {storageError&&<p className="notice" role="status">{storageError}</p>}
    {conversationContext?.tripQueue?.requests?.length>1&&<div className="conversation-actions" aria-label="Separate trips">{conversationContext.tripQueue.requests.map((request,index)=><button type="button" key={index} title={request} aria-pressed={conversationContext.tripQueue.active===index} disabled={aiBusy||busy||queuedSearch} onClick={()=>interpret(`Plan trip ${index+1}`)}>{language==='hu'?'Utazás':'Trip'} {index+1}</button>)}</div>}
    {conversationContext?.agent&&conversationContext.trips?.length>1&&<div className="conversation-actions" aria-label="Separate trips">{conversationContext.trips.map(trip=><button type="button" key={trip.id} disabled={aiBusy||busy} aria-pressed={conversationContext.activeTripId===trip.id} onClick={()=>interpret(`Switch to the saved trip named ${trip.name} (ID ${trip.id}).`)}>{trip.name}</button>)}</div>}
    <TripConversation transient={aiBusy&&chatTransient?.settingsRevision===requestId.current?chatTransient:null} renderDraft={snapshot=><div className="chat-route-options draft-route-options"><p role="status">{language==='hu'?'Az útvonalak elkészültek. Még befejezem a választ; utána választhatsz.':'Routes are ready. Finishing the answer; selection will be available shortly.'}</p>{snapshot.result.searchLimited&&<p className="route-search-note">{language==='hu'?'További útvonalak is elérhetők lehetnek.':'More routes may be available.'}</p>}{snapshot.result.options.map((o,i)=><div className="compact-route" key={i}><button type="button" disabled><strong>{mins(o.totalSeconds)} min</strong><span>{clock(o.departure)} → {clock(o.arrival)}</span><div>{o.legs.filter(l=>l.type==='ride').map((l,j)=><Badge key={j} route={l.route}/>)}<small>{o.transfers} transfers · {o.walk} m walk</small></div></button></div>)}</div>} progress={chatProgress} messages={thread} question={pendingQuestion} language={language} busy={aiBusy||busy||queuedSearch} renderPlan={renderPlan}/>
    <form className={"trip-composer"+(thread.length?" reply-composer":"")} aria-busy={aiBusy||busy||queuedSearch} onSubmit={e=>{e.preventDefault();interpret();}}>
      <label className="sr-only" htmlFor="trip-description">{language==='hu'?'Írd le az utad':'Describe your trip'}</label>
      <textarea id="trip-description" placeholder={pendingQuestion?.field==='from'?(language==='hu'?'Honnan indulsz?':'Your starting point…'):pendingQuestion?.field==='to'?(language==='hu'?'Hová szeretnél menni?':'Your destination…'):thread.length?(language==='hu'?'Válaszolj vagy módosítsd az utad…':'Reply or adjust your trip…'):(language==='hu'?'Írd le az utad…':'Describe your trip…')} value={nl} disabled={aiBusy||busy||queuedSearch} aria-describedby={pendingQuestion?'trip-question':undefined} onChange={e=>setNl(e.target.value)} maxLength={6000} rows={3} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(nl.trim()&&!aiBusy&&!busy&&!queuedSearch&&network.aiAvailable)interpret();}}}/>
      <div className="composer-tools"><span><Navigation size={14}/>{aiBusy?(language==='hu'?'Gondolkodom…':'Thinking…'):(busy||queuedSearch)?(language==='hu'?'Útvonalak keresése…':'Finding routes…'):(language==='hu'?'Debreceni útvonaltervező':'Debrecen trip planner')}</span><button type="submit" disabled={aiBusy||busy||queuedSearch||!nl.trim()||!network.aiAvailable} aria-label={language==='hu'?'Útvonaltervezés':'Plan this trip'} title={language==='hu'?'Útvonaltervezés':'Plan this trip'}>{aiBusy||busy||queuedSearch?<RefreshCw size={18} className="spin"/>:<ArrowUp size={19}/>}</button></div>
    </form>
    <div className="composer-hint">{network.aiAvailable?(language==='hu'?'Enter: tervezés · Shift + Enter: új sor':'Enter to plan · Shift + Enter for a new line'):(language==='hu'?'A szöveges tervezés csatlakoztatásra vár. A kézi tervező elérhető.':'Trip descriptions are not connected yet. Manual planning is ready.')}</div>
    {!thread.length&&!results&&!aiDraft&&<div className="prompt-examples">{(language==='hu'?['Nagyállomástól az Egyetemig, kevesebb gyaloglással','Nagyállomástól a Nagytemplomig az 1-es villamossal']:['Nagyállomás to Egyetem, with less walking','Nagyállomás to Nagytemplom, taking tram 1']).map(prompt=><button type="button" key={prompt} onClick={()=>{setNl(prompt);document.getElementById('trip-description')?.focus();}}>{prompt}<ArrowRight size={13}/></button>)}</div>}
    {!pendingQuestion&&aiDraft&&!aiDraft.needsDeadline&&!aiDraft.needsDuration&&!aiDraft.choices.length&&from&&to&&!busy&&(!results||dirty)&&<button className="secondary-button apply-trip" type="button" onClick={()=>findTrips()}>{t('Find my trips')}<ArrowRight size={14}/></button>}
    {manualOpen&&<div className="chat-overlay" onClick={()=>setManualOpen(false)}><section className="manual-settings chat-drawer" role="dialog" aria-modal="true" aria-label="Edit trip" onClick={e=>e.stopPropagation()}><div className="drawer-heading"><h2>Edit trip</h2><button autoFocus type="button" onClick={()=>setManualOpen(false)} aria-label="Close trip settings"><X/></button></div>
    <form key={resetVersion} onSubmit={e => {
          e.preventDefault();
          findTrips();
        }}>
     <div className="places"><PlaceInput label={t("From")} id="from" value={from} onChange={selectFrom} network={network} onPin={() => {setPinMode('from');setManualOpen(false);setMobilePanel('map');}} /><div className="place-connector" /><PlaceInput label={t("To")} id="to" value={to} onChange={setTo} network={network} onPin={() => {setPinMode('to');setManualOpen(false);setMobilePanel('map');}} /><button type="button" className="swap" title={t("Swap origin and destination")} onClick={() => {
              selectFrom(to);
              setTo(from);
            }}><ArrowUpDown size={16} /></button></div>

     <div className="departure-row"><label>{t("Departure date")}<input aria-label={t("Departure date")} type="date" value={departNow?localNow().date:date} onChange={e => {setDepartNow(false);setDate(e.target.value);}} /></label><label>{t("Time \xB7 Debrecen")}<input aria-label={t("Departure time")} type="time" value={departNow?localNow().time:time} onChange={e => {setDepartNow(false);setTime(e.target.value);}} /></label><button type="button" title={t("Set departure to now")} className="icon-button" onClick={() => {
              const n = localNow();setDepartNow(true);
              setDate(n.date);
              setTime(n.time);
            }}><RefreshCw size={17} /></button></div>
     <label className="depart-now"><input type="checkbox" checked={departNow} onChange={e=>{setDepartNow(e.target.checked);if(!e.target.checked){const current=localNow();setDate(current.date);setTime(current.time);}}}/>{t('Leave now')}</label>
     <details className="preferences" open><summary><SlidersHorizontal size={16} /> {t("Make it your trip")} <ChevronRight className="details-chevron" size={15} /></summary><div className="constraint-grid">
      <SearchSelect label={t('Use a particular line')} value={constraints.requiredLine} onChange={value=>change('requiredLine',value)} options={[{value:'',label:t('Any line')},...[...new Set(network.routes.map(r=>r.name))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(n=>({value:n,label:n}))]}/>
      <SearchSelect label={t('Maximum transfers')} value={constraints.maxTransfers} onChange={value=>change('maxTransfers',value)} options={[0,1,2,3,4,5,6,7,8].map(n=>({value:n,label:n===0?t('Direct only'):language==='hu'?`${n} átszállás`:`${n} transfer${n>1?'s':''}`}))}/>
      <div className="full"><SearchSelect label={t('Transfer at')} value={constraints.via} onChange={value=>change('via',value)} options={[{value:'',label:t('Any stop')},...[...new Map(network.stops.map(s=>[s.name,s])).values()].sort((a,b)=>a.name.localeCompare(b.name)).map(s=>({value:s.id,label:clean(s.name)}))]}/></div>
      <label>{t("Walking limit")}<select value={constraints.maxWalk} onChange={e => change('maxWalk', +e.target.value)}>{[...new Set([0, 250, 500, 800, 1200, 2000, constraints.maxWalk])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n} m {language==='hu'?'összesen':'total'}</option>)}</select></label>
      <label>{t("Extra time allowed")}<select value={constraints.limitExtraTime?constraints.extraMinutes:'any'} onChange={e=>setConstraints(c=>({...c,limitExtraTime:e.target.value!=='any',extraMinutes:e.target.value==='any'?10:+e.target.value}))}><option value="any">{language==='hu'?'Nincs többletidő-korlát':'No extra-time limit'}</option>{[...new Set([0, 5, 10, constraints.extraMinutes])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n === 0 ? t("Fastest only") : language==='hu'?`Legfeljebb ${n} perc`:`Up to ${n} min`}</option>)}</select></label>
      <label className="checkbox full"><input type="checkbox" checked={constraints.preferLessWalking} onChange={e => change('preferLessWalking', e.target.checked)} /> {t("Rank by less walking")}</label>
     </div></details>
     <AdvancedPreferences value={constraints} onChange={change} network={network} expanded={!!aiDraft} onDeadline={()=>setDepartNow(false)}/>
     {error && <div className="notice error" role="alert">{t(error)}</div>}
     <button className="search-button" disabled={busy} type="submit">{busy ? t("Finding feasible trips\u2026") : t("Find my trips")}{busy ? <RefreshCw size={18} className="spin" /> : <ArrowRight size={18} />}</button>
    </form><button type="button" className="reset-button" onClick={resetAll}>Reset current trip</button></section></div>}
    {error&&!manualOpen&&<div className="notice error" role="alert">{t(error)}</div>}

   </div>

   </aside>
   <section className="map-section" id="map-panel">{draftSnapshot&&<div className="draft-map-notice" role="status">{language==='hu'?'Útvonal-előnézet · A válasz készül':'Route preview · Finishing your answer'}</div>}<RadarMap resetToken={resetVersion} viewMode={mapView} network={network} live={live} selected={draftSelected||(dirty ? null : selected)} onPoint={aiBusy?()=>{}:point} pinMode={aiBusy?'':pinMode} filters={filters} setVehicle={aiBusy?()=>{}:setVehicle} mapRef={mapRef} positionRef={positionRef} from={draftSnapshot?.query.from||from} to={draftSnapshot?.query.to||to} selectedVehicle={vehicle} />
    <div className="map-top"><div className="city-label">DEBRECEN <span>47.5316° N · 21.6273° E</span></div></div>

    {pinMode && <div className="pin-notice"><MapPin size={17} /> {language==='hu'?'Kattints a térképre:':'Click the map to set your'} {pinMode === 'from' ? t('Origin') : t('Destination')}<button className="icon-button" onClick={() => setPinMode('')} aria-label={t("Cancel map selection")}><X size={17} /></button></div>}
    {vehicle && <VehicleCard key={vehicle.id} vehicle={vehicle} mapRef={mapRef} positionRef={positionRef} selected={dirty ? null : selected} onClose={() => setVehicle(null)} />}
    <div className="map-bottom"><div className="map-legend"><Layers size={15} />{Object.entries(COLORS).map(([mode, color]) => <label key={mode}><input type="checkbox" checked={filters[mode]} onChange={e => setFilters(f => ({
                ...f,
                [mode]: e.target.checked
              }))} /><span style={{
                background: color
              }} />{mode === 'trolleybus' ? t("Trolley") : mode === 'tram' ? t("Trams") : t("Buses")}</label>)}<label><input type="checkbox" checked={filters.stops} onChange={e=>setFilters(f=>({...f,stops:e.target.checked}))}/><span className="stop-key"/>{t('Stops')}</label></div><div className="map-caption">{vehicle?.tripRoute ? (vehicle.tripRoute.geometry?(language==='hu'?'Jármű útvonala · Térképezett közút / vágány':'Vehicle route · Mapped road / track'):(language==='hu'?'Jármű útvonala · Becsült vonal a megállók között':'Vehicle route · Approximate stop-to-stop line')) : selected && !dirty ? (selected.legs.filter(l=>l.type==='ride').every(l=>!l.approximate)?(language==='hu'?'Térképezett közúti / vágányútvonal · Becsült gyaloglás':'Mapped road / track route · Approximate walking'):(language==='hu'?'Egyes szakaszok becslések · Becsült gyaloglás':'Some route sections are approximate · Approximate walking')) : t("Select a vehicle for its line and position age.")}</div></div>
   </section>

   {results&&detailsOpen&&<div className="chat-overlay itinerary-overlay" onClick={()=>setDetailsOpen(false)}><button type="button" className="itinerary-close" onClick={()=>setDetailsOpen(false)} aria-label="Close itinerary"><X/></button><section onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Trip itinerary" className="results-panel" id="trips-panel"><div className="mobile-result-actions"><button type="button" onClick={()=>setMobilePanel('plan')}>{language==='hu'?'Beállítások':'Edit trip'}</button><button type="button" onClick={()=>setMobilePanel('map')}>{language==='hu'?'Térkép':'Map'}</button></div><div className="results-heading"><span className="eyebrow">{t("THE OPTIONS, COMPARED")}</span><h2>{results ? language==='hu'?`${results.options.length} útvonal`:`${results.options.length} ${results.options.length===1?'way':'ways'} to go` : t("Your next move")}</h2><p>{results ? (results.arriveBy?(language==='hu'?'Érkezési nap · ':'Arrival date · '):(language==='hu'?'Indulások · ':'Departures · '))+(results.date||date) : t("Choose your stops. Keep your preferences.")}</p></div>
    {results?.objective==='longest'&&<p className="interpretation-message">{language==='hu'?'Hasonlítsd össze a hosszabb utakat, vagy módosítsd a beállításokat bal oldalon.':'Compare longer journeys below, or adjust the settings on the left.'}</p>}
    {results?.searchLimited&&!results.options.length&&<p className="interpretation-message">{language==='hu'?'A keresés elérte a számítási keretet. Egyszerűsítsd az igényeket további találatokhoz.':'The search reached its computation limit. Simpler requirements may reveal more options.'}</p>}
    {dirty && results && <div className="notice">{t("Preferences changed. Find trips again to update your options.")}</div>}
    {!results ? <div className="empty-results"><div className="route-art"><span>A</span><i /><TramFront size={30} /><i /><span>B</span></div><h3>{t("A little choice goes a long way.")}</h3><p>{t("Compare distinct routes, see the trade-offs, and choose the journey that works for you.")}</p><div className="feature"><Clock3 size={17} /><span>{t("Real timetable departures")}</span></div><div className="feature"><Footprints size={17} /><span>{t("Walking, waiting and riding")}</span></div><div className="feature"><SlidersHorizontal size={17} /><span>{t("Your line. Your transfer. Your call.")}</span></div></div> : !results.options.length ? <div className="no-results"><span className="no-trip-face" role="img" aria-label={language==='hu'?'Szomorú arc':'Sad face'}>😔</span><h3>{t("No matching trip")}</h3><p>{t(results.reason)}</p>{results.serviceEvidence&&<div className="service-evidence"><h4>{language==='hu'?'Más menetrendi napok':'Other published service days'}</h4>{results.serviceEvidence.incomplete&&<small>{language==='hu'?'A további napok ellenőrzése részleges volt.':'The additional service-day search was partial.'}</small>}{results.serviceEvidence.alternatives.length?results.serviceEvidence.alternatives.map((a,i)=><button type="button" key={i} onClick={()=>{setDate(a.date);setTime(a.time);setDepartNow(false);setQueuedSearch(true);}}><strong>{a.date} · {clock(a.departure)}</strong><span>{a.lines.join(' → ')} · {a.kind==='publishedPast'?(language==='hu'?'Korábbi kiadott menetrend, nem előrejelzés':'Past published schedule, not a forecast'):(language==='hu'?'Kiadott menetrend':'Published schedule')}</span></button>):<p>{language==='hu'?'Az ellenőrzött napokon nem találtunk megfelelő utat.':'No matching journey found on the service days checked.'}</p>}<small>{language==='hu'?'A betöltött menetrendben ellenőrzött napok; nincs korábbi élő archívum. A kiadott múltbeli menetrend nem jelenti azt, hogy a járat újra indulni fog.':'Checked within the loaded timetable. No historical live archive is available. Past schedules do not establish when a service will run again.'}</small></div>}<button className="secondary-button" onClick={() => {
            const c = {
              ...defaults,
              maxWalk: 2000,
              maxTransfers: 3
            };
            setConstraints(c);
            setResults(null);
          }}>{t("Try more options")}</button><small>{t("Resets line and transfer preferences, allows 2 km walking and 10 extra minutes. Find trips again to search.")}</small></div> : <div className={'trip-list ' + (dirty ? 'outdated' : '')}>{results.options.map((trip, i) => i!==selectedIndex?null:<div className="trip-option" key={i}><button className={'trip-card ' + (selectedIndex === i ? 'selected' : '')} onClick={() => chooseTrip(i)} aria-pressed={selectedIndex===i} title={t('Show on map')}><div className="trip-top"><span className="trip-tag">{i === 0 ? results.tour ? (language==='hu'?'Városnézési lehetőség':'Tour option') : constraints.preferLessWalking ? t("Least walking found") : (constraints.objective==='longest'?(language==='hu'?'A legtöbb utazás a találatok között':'Most riding found'):constraints.arriveBy?(language==='hu'?'Érkezési határidőn belül':'Before your deadline'):t('Earliest arrival found')) : `${language==='hu'?'Alternatíva':'Alternative'} ${i}`}</span><strong>{mins(trip.totalSeconds)}<small> {language==='hu'?'perc':'min'}</small></strong></div>{trip.modeCounts&&<div className="transport-counts">{Object.entries(trip.modeCounts).filter(([,n])=>n).map(([m,n])=><span key={m}>{n} {language==='hu'?({bus:'busz',tram:'villamos',trolleybus:'troli'})[m]:({bus:n===1?'bus':'buses',tram:n===1?'tram':'trams',trolleybus:n===1?'trolley':'trolleys'})[m]}</span>)}</div>}{trip.budgetMinutes&&<div className="trip-budget">{language==='hu'?'Időkeret:':'Time budget:'} {trip.budgetMinutes} {language==='hu'?'perc':'min'}</div>}<div className="timing-source">{t(trip.scheduled?'Scheduled times':'Live arrival estimates')}</div><div className="trip-times">{clock(trip.departure)} <ArrowRight size={15} /> {clock(trip.arrival)}<span>{trip.transfers === 0 ? t("Direct") : language==='hu'?`${trip.transfers} átszállás`:`${trip.transfers} transfer${trip.transfers>1?'s':''}`}</span></div><div className="trip-lines">{trip.legs.filter(l => l.type === 'ride').map((l, j) => <React.Fragment key={j}>{j > 0 && <ChevronRight size={13} />}<Badge route={l.route} /></React.Fragment>)}<span>{trip.walk} m {language==='hu'?'gyalog':'walk'}</span></div><div className="time-bar"><i style={{
                  flex: Math.max(trip.walkSeconds, 1),
                  background: '#8694ae'
                }} /><i style={{
                  flex: Math.max(trip.waitSeconds, 1),
                  background: '#d9e0eb'
                }} /><i style={{
                  flex: Math.max(trip.rideSeconds, 1),
                  background: '#3b5794'
                }} />{!!trip.visitSeconds&&<i style={{flex:trip.visitSeconds,background:'#b6a384'}}/>}</div><div className="time-breakdown">{!!trip.visitSeconds&&<span>{mins(trip.visitSeconds)} {language==='hu'?'p látogatás':'m visit'}</span>}<span>{mins(trip.walkSeconds)} {language==='hu'?'p gyalog':'m walk'}</span><span>{mins(trip.waitSeconds)} {language==='hu'?'p várakozás':'m wait'}</span><span>{mins(trip.rideSeconds)} {language==='hu'?'p utazás':'m ride'}</span></div>{selectedIndex === i && <div className="trip-legs">{trip.legs.map((l, j) => <div className="leg" key={j}><span>{clock(l.departure)}</span><div>{l.type === 'visit' ? <><strong>{language==='hu'?'Megálló:':'Visit:'} {clean(l.from.name)}</strong><p>{l.minutes?`${l.minutes} ${language==='hu'?'perc ott-tartózkodás':'min visit'}`:(language==='hu'?'Érintés, várakozás nélkül':'Pass by · no stay')}</p></> : l.type === 'ride' ? <><strong><Badge route={l.route} /> {clean(l.from.name)}</strong><p>{language==='hu'?'Cél:':'To'} {clean(l.to.name)} · {language==='hu'?'érkezés':'arrive'} {clock(l.arrival)}</p></> : <><strong><Footprints size={13} /> {language==='hu'?'Gyaloglás kb.':'Walk approximately'} {l.meters} m</strong><p>{clean(l.from.name)} → {clean(l.to.name)}</p></>}</div></div>)}</div>}</button></div>)}</div>}
    <div className="results-note"><Footprints size={15} /><p>{t("Walking links are approximate. Check paths and crossings. Times use live updates where available and the timetable otherwise.")}</p></div>
   </section></div>}
  </main>
  {historyOpen&&<div className="chat-overlay" onClick={()=>setHistoryOpen(false)}><section className="chat-drawer history-drawer" role="dialog" aria-modal="true" aria-label="Saved chats" onClick={e=>e.stopPropagation()}><div className="drawer-heading"><h2>Saved chats</h2><button autoFocus type="button" onClick={()=>setHistoryOpen(false)} aria-label="Close saved chats"><X/></button></div><p>Stored in this browser. Clearing site data removes these conversations.</p><button type="button" className="secondary-button" onClick={newTrip}>＋ New trip</button>{!history.length&&<p>Your conversations will appear here.</p>}{history.map(trip=><div className="history-row" key={trip.id}><button type="button" onClick={()=>restoreTrip(trip)}><strong>{trip.title}</strong><small>{new Date(trip.updatedAt).toLocaleString()}</small></button><button type="button" className="delete-conversation" aria-label={(language==='hu'?'Törlés: ':'Delete ')+trip.title} onClick={()=>deleteConversation(trip.id)}><Trash2 size={16}/><span>{language==='hu'?'Törlés':'Delete'}</span></button></div>)}{!!history.length&&<button type="button" className="reset-button" onClick={async()=>{if(!window.confirm('Delete all saved chats from this browser?'))return;historyGeneration.current++;latestSnapshot.current=null;await clearTrips();setHistory([]);newTrip();}}>Delete all chats</button>}</section></div>}
  <footer className="statusbar"><span><span className="status-dot" /> {network.meta.demo ? t("SYNTHETIC DEMO") : t("DKV TIMETABLE")} <b>{network.stops.length} {language==='hu'?'megálló':'stops'} · {network.routes.length} {language==='hu'?'járat':'routes'}</b></span><span>{language==='hu'?'Érvényes:':'Service through'} {network.meta.endDate?.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')}<span className="desktop-only"> · {t("Cosmo Hacks build")}</span></span></footer>
  {showInfo && <div className="modal-backdrop" onClick={() => setShowInfo(false)}><section className="info-modal" role="dialog" aria-modal="true" aria-label={t("About the data")} onClick={e => e.stopPropagation()}><button autoFocus className="close" onClick={() => setShowInfo(false)} aria-label={t("Close data information")}><X /></button><Logo /><h2>{t("A radar for your everyday city.")}</h2><p>{t("Citywide DKV buses, trams and trolleybuses. Timetables compute the trips. Live markers show reported positions. AI only suggests preferences for your review.")}</p><p>{language==='hu'?'A 3D-térkép épületmagasságai becslések. A járművek a közeli térképezett útvonalhoz illeszkedhetnek; az animáció nem jelez előre mozgást.':'The 3D map uses approximate building heights. Vehicles may be matched to a nearby mapped route; animation does not predict movement.'} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors · ODbL</a> · <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a></p><p>{language==='hu'?'A 3D járművek a DKV flottája által ihletett, stilizált modellek, nem az egyes járművek pontos másolatai. Mindkét térképnézet ugyanazokat a modelleket használja. Városi léptékben is jól láthatók, és nagyításkor tovább nőnek.':'3D vehicles are stylized models inspired by the DKV fleet, rather than exact models of individual vehicles. Both map views use the same models. They stay enlarged at city scale and grow as you zoom in.'}</p><h3>{t("Timetable & positions")}</h3><p>{network.meta.agency}. {language==='hu'?'Letöltve:':'Retrieved'} {new Date(network.meta.fetchedAt).toLocaleString(language==='hu'?'hu-HU':'en-GB')}. {language==='hu'?'A nyilvános újrafelhasználási feltételek nem tisztázottak; egyelőre csak helyi fejlesztésre.':network.meta.reuse}</p><p>{(language==='hu'?'Az illeszkedő járatok térképezett közúti és vágányútvonalat használnak; más járatoknál a megállók közötti vonal becslés. A gyalogos kapcsolatok becslések. Az időpontok friss járatadatokon, egyébként menetrenden alapulnak.':'Matching trip variants use mapped road and track paths; other routes use approximate stop-to-stop lines. Walking links are approximate. Fresh trip updates adjust times; other trips use the timetable.')}</p><p>{t("The search covers the next four hours, up to three transfers and distinct bounded alternatives. Extra time is measured against the earliest result found with up to 2 km walking and three transfers.")}</p><p><a href="https://github.com/public-transport/transitous/blob/main/feeds/hu.json" target="_blank" rel="noreferrer">{t("Feed discovery: Transitous Hungary")}</a> · <a href="https://www.dkv.hu" target="_blank" rel="noreferrer">{t("Check official DKV information")}</a></p><p>{t("Provide your starting point in chat, in the controls, or on the map. Browser location is not requested. Conversations are saved in this browser using IndexedDB. Natural-language requests go to the configured AI provider. Anonymous server counters enforce the NVIDIA daily allowance; chat history is not identified by IP address.")}</p></section></div>}
 </div>;
}
const appRoot=import.meta.hot?.data.appRoot||createRoot(document.getElementById('root'));
if(import.meta.hot)import.meta.hot.data.appRoot=appRoot;
appRoot.render(<LanguageProvider><App /></LanguageProvider>);
