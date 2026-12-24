import {startVehiclePolling} from './vehicle-polling.js';
import SearchSelect from './SearchSelect.jsx';
import {requestCurrentLocation,locationFeedback} from './location.js';
import RadarMap from './RadarMap.jsx';
import VehicleCard from './VehicleCard.jsx';
import PlaceInput from './PlaceInput.jsx';
import { LanguageProvider, useLanguage } from './i18n.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import maplibregl from 'maplibre-gl';
import { Radar, ArrowUpDown, LocateFixed, MapPin, ArrowRight, ChevronRight, Clock3, Footprints, BusFront, TramFront, SlidersHorizontal, X, Sparkles, RefreshCw, Navigation, Layers, CircleHelp } from 'lucide-react';
import 'maplibre-gl/dist/maplibre-gl.css';
import './styles.css';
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
const clock = s => s == null ? '—' : `${String(Math.floor(s / 3600) % 24).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}${s >= 86400 ? ' +1d' : ''}`;
const mins = s => Math.round(s / 60);
const clean = s => (s || '').replace(/^Debrecen,\s*/, '');
async function api(url, body, signal) {
  const r = await fetch('/api/' + url, {
    ...(body ? {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    } : {}),
    signal
  });
  const data = await r.json();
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
  const lastQuery=useRef(null),selectedKey=useRef('');
  const [departNow,setDepartNow]=useState(true);
  const [mapView,setMapView]=useState('3d');
  const [mobilePanel,setMobilePanel]=useState('map'),[resetVersion,setResetVersion]=useState(0),[locationStatus,setLocationStatus]=useState(null);
  const geoRequest=useRef(0),aiRevision=useRef(0);
  const [now, setNow] = useState(new Date()),
    [locating, setLocating] = useState(false);
  const originRevision=useRef(0);
  const selectFrom=value=>{originRevision.current++;setFrom(value);setError('');setLocationStatus(null);};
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
    [aiMessage, setAiMessage] = useState(''),
    [aiBusy, setAiBusy] = useState(false),
    [showInfo, setShowInfo] = useState(false),
    [dirty, setDirty] = useState(false);
  const mapRef = useRef(null),
    requestId = useRef(0);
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
    [key]: value
  }));
  async function findTrips(c = constraints) {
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
      const r=await api('plan',query);
      if (id === requestId.current) {
        setResults(r);
        setSelectedIndex(0);
        setVehicle(null);setMobilePanel('trips');
      }
    } catch (e) {
      if (id === requestId.current) setError(e.message);
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  }
  async function locate() {
    const revision=originRevision.current,id=++geoRequest.current;
    setLocating(true);setLocationStatus(null);
    try{const point=await requestCurrentLocation();
      if(id!==geoRequest.current)return;setLocating(false);
      if(revision!==originRevision.current)return;
      if(point.lat<47.3||point.lat>47.8||point.lon<21.3||point.lon>22){setLocationStatus({kind:'info',message:'Your location was found. This planner covers Debrecen; choose a starting point in Debrecen.'});return;}
      selectFrom(point);setLocationStatus({kind:'info',message:'Your location is ready as the starting point.'});
      mapRef.current?.flyTo({center:[point.lon,point.lat],zoom:14});
    }catch(error){if(id!==geoRequest.current)return;setLocating(false);if(revision===originRevision.current)setLocationStatus({kind:'error',message:locationFeedback(error)});}
  }
  function resetAll(){
    originRevision.current++;geoRequest.current++;aiRevision.current++;requestId.current++;
    lastQuery.current=null;selectedKey.current='';
    setFrom(null);setTo(null);setConstraints({...defaults});setResults(null);setSelectedIndex(0);
    const current=localNow();setDate(current.date);setTime(current.time);setDepartNow(true);
    setVehicle(null);setPinMode('');setNl('');setAiMessage('');setAiBusy(false);setError('');setBusy(false);setLocating(false);setLocationStatus(null);setDirty(false);
    setFilters({bus:true,tram:true,trolleybus:true,stops:true});setMapView('3d');setShowInfo(false);setMobilePanel('plan');setResetVersion(n=>n+1);
  }
  function chooseTrip(index){setSelectedIndex(index);setVehicle(null);setMobilePanel('map');}
  async function interpret() {
    const revision=++aiRevision.current;
    setAiBusy(true);
    setAiMessage('');
    try {
      const r = await api('interpret', {
        text: nl
      });
      if(revision!==aiRevision.current)return;
      if (r.constraints) setConstraints(c => ({
        ...c,
        ...r.constraints
      }));
      setAiMessage(r.message);
    } catch (e) {
      if(revision===aiRevision.current)setAiMessage(e.message);
    } finally {
      if(revision===aiRevision.current)setAiBusy(false);
    }
  }
  useEffect(()=>{
    if(!results||dirty)return;let active=true,pending=false;const controller=new AbortController();
    const refresh=async()=>{if(pending||!lastQuery.current)return;pending=true;const revision=requestId.current;const query={...lastQuery.current,...(departNow?liveDeparture():{})};
      try{const r=await api('plan',query,controller.signal);if(!active||revision!==requestId.current)return;const index=r.options.findIndex(o=>tripKey(o)===selectedKey.current);setResults(r);setSelectedIndex(index<0?0:index);}catch{/* Background updates stay quiet; keep the last rendered result. */}finally{pending=false;}};
    const timer=setInterval(refresh,20000);return()=>{active=false;controller.abort();clearInterval(timer);};
  },[!!results,dirty,departNow]);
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
  if (!network) return <div className="loading"><Logo /><h1>Debrecen Radar</h1><p>{(loadError&&t(loadError)) || t("Loading the city\u2019s network\u2026")}</p>{loadError && <button onClick={() => location.reload()}>{t("Try again")}</button>}</div>;
  return <div className="app-shell">
  <header className="topbar"><a className="brand" href="/" aria-label="Debrecen Radar home"><span className="brand-mark"><Logo /></span><span>Debrecen <strong>Radar</strong><small>{t("DKV \xB7 CITY TRANSIT")}</small></span></a><div className="top-context"><span>{t("DEBRECEN, HUNGARY")}</span><span className="context-divider" /> <Clock3 size={14} /> <time dateTime={now.toISOString()}>{now.toLocaleTimeString(language === 'hu' ? 'hu-HU' : 'en-GB', {
            timeZone: 'Europe/Budapest',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
          })}</time> <span>Debrecen</span></div><nav className="header-actions"><div className="view-switch" role="group" aria-label={language==='hu'?'Térképnézet':'Map view'}>{['2d','3d'].map(view=><button key={view} type="button" aria-pressed={mapView===view} onClick={()=>setMapView(view)}>{view.toUpperCase()}</button>)}</div><div className="language-switch" role="group" aria-label="Language / Nyelv"><button type="button" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button><button type="button" aria-pressed={language === 'hu'} onClick={() => setLanguage('hu')}>HU</button></div><button className="about-button" aria-label={t("About the data")} onClick={() => setShowInfo(!showInfo)}><CircleHelp size={18} /><span>{t("About the data")}</span></button></nav></header>
  <nav className="mobile-workspace-nav" aria-label={t('Workspace')}>
   {['plan','map','trips'].map(panel=><button type="button" key={panel} aria-pressed={mobilePanel===panel} aria-controls={panel+'-panel'} onClick={()=>setMobilePanel(panel)}>{t(panel==='plan'?'Plan':panel==='map'?'Map':'Trips')}{panel==='trips'&&results?` (${results.options.length})`:''}</button>)}
  </nav>
  <main className={'workspace mobile-panel-'+mobilePanel}>
   <aside className="planner" id="plan-panel"><div className="planner-heading"><span className="eyebrow">{t("YOUR CITY, YOUR WAY")}</span><h1>{t("Where are we going?")}</h1><p>{t("A trip that fits your plans.")}</p></div>
    {network.meta.demo && <div className="notice demo">{t("DEMO \xB7 Original synthetic services. These are not real departures.")}</div>}
    <button type="button" className="reset-button" onClick={resetAll}><RefreshCw size={14}/>{t('Reset everything')}</button>
    <form key={resetVersion} onSubmit={e => {
          e.preventDefault();
          findTrips();
        }}>
     <div className="places"><PlaceInput label={t("From")} id="from" value={from} onChange={selectFrom} network={network} onPin={() => {setPinMode('from');setMobilePanel('map');}} /><div className="place-connector" /><PlaceInput label={t("To")} id="to" value={to} onChange={setTo} network={network} onPin={() => {setPinMode('to');setMobilePanel('map');}} /><button type="button" className="swap" title={t("Swap origin and destination")} onClick={() => {
              selectFrom(to);
              setTo(from);
            }}><ArrowUpDown size={16} /></button></div>
     <button type="button" className="location-button" onClick={locate} disabled={locating}><LocateFixed size={14} /> {t(locating ? t("Locating\u2026") : t("Use my location"))}</button>
     {locationStatus&&<div className={'location-feedback '+locationStatus.kind} role={locationStatus.kind==='error'?'alert':'status'}>{t(locationStatus.message)}</div>}
     <div className="departure-row"><label>{t("Departure date")}<input aria-label={t("Departure date")} type="date" value={departNow?localNow().date:date} onChange={e => {setDepartNow(false);setDate(e.target.value);}} /></label><label>{t("Time \xB7 Debrecen")}<input aria-label={t("Departure time")} type="time" value={departNow?localNow().time:time} onChange={e => {setDepartNow(false);setTime(e.target.value);}} /></label><button type="button" title={t("Set departure to now")} className="icon-button" onClick={() => {
              const n = localNow();setDepartNow(true);
              setDate(n.date);
              setTime(n.time);
            }}><RefreshCw size={17} /></button></div>
     <label className="depart-now"><input type="checkbox" checked={departNow} onChange={e=>{setDepartNow(e.target.checked);if(!e.target.checked){const current=localNow();setDate(current.date);setTime(current.time);}}}/>{t('Leave now')}</label>
     <details className="preferences" open><summary><SlidersHorizontal size={16} /> {t("Make it your trip")} <ChevronRight className="details-chevron" size={15} /></summary><div className="constraint-grid">
      <SearchSelect label={t('Use a particular line')} value={constraints.requiredLine} onChange={value=>change('requiredLine',value)} options={[{value:'',label:t('Any line')},...[...new Set(network.routes.map(r=>r.name))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(n=>({value:n,label:n}))]}/>
      <SearchSelect label={t('Maximum transfers')} value={constraints.maxTransfers} onChange={value=>change('maxTransfers',value)} options={[0,1,2,3].map(n=>({value:n,label:n===0?t('Direct only'):language==='hu'?`${n} átszállás`:`${n} transfer${n>1?'s':''}`}))}/>
      <div className="full"><SearchSelect label={t('Transfer at')} value={constraints.via} onChange={value=>change('via',value)} options={[{value:'',label:t('Any stop')},...[...new Map(network.stops.map(s=>[s.name,s])).values()].sort((a,b)=>a.name.localeCompare(b.name)).map(s=>({value:s.id,label:clean(s.name)}))]}/></div>
      <label>{t("Walking limit")}<select value={constraints.maxWalk} onChange={e => change('maxWalk', +e.target.value)}>{[...new Set([0, 250, 500, 800, 1200, 2000, constraints.maxWalk])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n} m {language==='hu'?'összesen':'total'}</option>)}</select></label>
      <label>{t("Extra time allowed")}<select value={constraints.extraMinutes} onChange={e => change('extraMinutes', +e.target.value)}>{[...new Set([0, 5, 10, constraints.extraMinutes])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n === 0 ? t("Fastest only") : language==='hu'?`Legfeljebb ${n} perc`:`Up to ${n} min`}</option>)}</select></label>
      <label className="checkbox full"><input type="checkbox" checked={constraints.preferLessWalking} onChange={e => change('preferLessWalking', e.target.checked)} /> {t("Rank by less walking")}</label>
     </div></details>
     <div className="natural-language"><div><Sparkles size={14} /><span>{t("Describe your preferences")}</span><span className="beta">{network.aiAvailable ? 'AI' : t("COMING NEXT")}</span></div><textarea aria-label={t("Describe your trip preferences")} placeholder={t("Try: Take tram 1, with less walking")} value={nl} onChange={e => setNl(e.target.value)} maxLength={500} disabled={!network.aiAvailable} />{network.aiAvailable ? <button type="button" className="text-button" disabled={aiBusy || !nl.trim()} onClick={interpret}>{aiBusy ? t("Reading preferences\u2026") : t("Suggest editable preferences")} <ArrowRight size={14} /></button> : <p>{t("Trip controls work now. Natural-language input is waiting for server credentials.")}</p>}{aiMessage && <p role="status">{t(aiMessage)}</p>}</div>
     {error && <div className="notice error" role="alert">{t(error)}</div>}
     <button className="search-button" disabled={busy} type="submit">{busy ? t("Finding feasible trips\u2026") : t("Find my trips")}{busy ? <RefreshCw size={18} className="spin" /> : <ArrowRight size={18} />}</button>
    </form>
    <div className="planner-footnote"><span className="schedule-dot" /> {t('Live times when available · Timetable fallback')}</div>
   </aside>
   <section className="map-section" id="map-panel"><RadarMap resetToken={resetVersion} viewMode={mapView} network={network} live={live} selected={dirty ? null : selected} onPoint={point} pinMode={pinMode} filters={filters} setVehicle={setVehicle} mapRef={mapRef} positionRef={positionRef} from={from} to={to} selectedVehicle={vehicle} />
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
   <aside className="results-panel" id="trips-panel"><div className="results-heading"><span className="eyebrow">{t("THE OPTIONS, COMPARED")}</span><h2>{results ? language==='hu'?`${results.options.length} útvonal`:`${results.options.length} ${results.options.length===1?'way':'ways'} to go` : t("Your next move")}</h2><p>{results ? (language==='hu'?'Indulások · ':'Departures · ')+(results.date||date) : t("Choose your stops. Keep your preferences.")}</p></div>
    {dirty && results && <div className="notice">{t("Preferences changed. Find trips again to update your options.")}</div>}
    {!results ? <div className="empty-results"><div className="route-art"><span>A</span><i /><TramFront size={30} /><i /><span>B</span></div><h3>{t("A little choice goes a long way.")}</h3><p>{t("Compare distinct routes, see the trade-offs, and choose the journey that works for you.")}</p><div className="feature"><Clock3 size={17} /><span>{t("Real timetable departures")}</span></div><div className="feature"><Footprints size={17} /><span>{t("Walking, waiting and riding")}</span></div><div className="feature"><SlidersHorizontal size={17} /><span>{t("Your line. Your transfer. Your call.")}</span></div></div> : !results.options.length ? <div className="no-results"><span className="no-trip-face" role="img" aria-label={language==='hu'?'Szomorú arc':'Sad face'}>😔</span><h3>{t("No matching trip")}</h3><p>{t(results.reason)}</p><button className="secondary-button" onClick={() => {
            const c = {
              ...defaults,
              maxWalk: 2000,
              maxTransfers: 3
            };
            setConstraints(c);
            setResults(null);
          }}>{t("Try more options")}</button><small>{t("Resets line and transfer preferences, allows 2 km walking and 10 extra minutes. Find trips again to search.")}</small></div> : <div className={'trip-list ' + (dirty ? 'outdated' : '')}>{results.options.map((trip, i) => <div className="trip-option" key={i}><button className={'trip-card ' + (selectedIndex === i ? 'selected' : '')} onClick={() => chooseTrip(i)} aria-pressed={selectedIndex===i} title={t('Show on map')}><div className="trip-top"><span className="trip-tag">{i === 0 ? constraints.preferLessWalking ? t("Least walking found") : t("Earliest arrival found") : `${language==='hu'?'Alternatíva':'Alternative'} ${i}`}</span><strong>{mins(trip.totalSeconds)}<small> {language==='hu'?'perc':'min'}</small></strong></div><div className="timing-source">{t(trip.scheduled?'Scheduled times':'Live arrival estimates')}</div><div className="trip-times">{clock(trip.departure)} <ArrowRight size={15} /> {clock(trip.arrival)}<span>{trip.transfers === 0 ? t("Direct") : language==='hu'?`${trip.transfers} átszállás`:`${trip.transfers} transfer${trip.transfers>1?'s':''}`}</span></div><div className="trip-lines">{trip.legs.filter(l => l.type === 'ride').map((l, j) => <React.Fragment key={j}>{j > 0 && <ChevronRight size={13} />}<Badge route={l.route} /></React.Fragment>)}<span>{trip.walk} m {language==='hu'?'gyalog':'walk'}</span></div><div className="time-bar"><i style={{
                  flex: Math.max(trip.walkSeconds, 1),
                  background: '#8694ae'
                }} /><i style={{
                  flex: Math.max(trip.waitSeconds, 1),
                  background: '#d9e0eb'
                }} /><i style={{
                  flex: Math.max(trip.rideSeconds, 1),
                  background: '#3b5794'
                }} /></div><div className="time-breakdown"><span>{mins(trip.walkSeconds)} {language==='hu'?'p gyalog':'m walk'}</span><span>{mins(trip.waitSeconds)} {language==='hu'?'p várakozás':'m wait'}</span><span>{mins(trip.rideSeconds)} {language==='hu'?'p utazás':'m ride'}</span></div>{selectedIndex === i && <div className="trip-legs">{trip.legs.map((l, j) => <div className="leg" key={j}><span>{clock(l.departure)}</span><div>{l.type === 'ride' ? <><strong><Badge route={l.route} /> {clean(l.from.name)}</strong><p>{language==='hu'?'Cél:':'To'} {clean(l.to.name)} · {language==='hu'?'érkezés':'arrive'} {clock(l.arrival)}</p></> : <><strong><Footprints size={13} /> {language==='hu'?'Gyaloglás kb.':'Walk approximately'} {l.meters} m</strong><p>{clean(l.from.name)} → {clean(l.to.name)}</p></>}</div></div>)}</div>}</button></div>)}</div>}
    <div className="results-note"><Footprints size={15} /><p>{t("Walking links are approximate. Check paths and crossings. Times use live updates where available and the timetable otherwise.")}</p></div>
   </aside>
  </main>
  <footer className="statusbar"><span><span className="status-dot" /> {network.meta.demo ? t("SYNTHETIC DEMO") : t("DKV TIMETABLE")} <b>{network.stops.length} {language==='hu'?'megálló':'stops'} · {network.routes.length} {language==='hu'?'járat':'routes'}</b></span><span>{language==='hu'?'Érvényes:':'Service through'} {network.meta.endDate?.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')}<span className="desktop-only"> · {t("Cosmo Hacks build")}</span></span></footer>
  {showInfo && <div className="modal-backdrop" onClick={() => setShowInfo(false)}><section className="info-modal" role="dialog" aria-modal="true" aria-label={t("About the data")} onClick={e => e.stopPropagation()}><button autoFocus className="close" onClick={() => setShowInfo(false)} aria-label={t("Close data information")}><X /></button><Logo /><h2>{t("A radar for your everyday city.")}</h2><p>{t("Citywide DKV buses, trams and trolleybuses. Timetables compute the trips. Live markers show reported positions. AI only suggests preferences for your review.")}</p><p>{language==='hu'?'A 3D-térkép épületmagasságai becslések. A járművek a közeli térképezett útvonalhoz illeszkedhetnek; az animáció nem jelez előre mozgást.':'The 3D map uses approximate building heights. Vehicles may be matched to a nearby mapped route; animation does not predict movement.'} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors · ODbL</a> · <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a></p><p>{language==='hu'?'A 3D járművek a DKV flottája által ihletett, stilizált modellek, nem az egyes járművek pontos másolatai. Mindkét térképnézet ugyanazokat a modelleket használja. Városi léptékben is jól láthatók, és nagyításkor tovább nőnek.':'3D vehicles are stylized models inspired by the DKV fleet, rather than exact models of individual vehicles. Both map views use the same models. They stay enlarged at city scale and grow as you zoom in.'}</p><h3>{t("Timetable & positions")}</h3><p>{network.meta.agency}. {language==='hu'?'Letöltve:':'Retrieved'} {new Date(network.meta.fetchedAt).toLocaleString(language==='hu'?'hu-HU':'en-GB')}. {language==='hu'?'A nyilvános újrafelhasználási feltételek nem tisztázottak; egyelőre csak helyi fejlesztésre.':network.meta.reuse}</p><p>{(language==='hu'?'Az illeszkedő járatok térképezett közúti és vágányútvonalat használnak; más járatoknál a megállók közötti vonal becslés. A gyalogos kapcsolatok becslések. Az időpontok friss járatadatokon, egyébként menetrenden alapulnak.':'Matching trip variants use mapped road and track paths; other routes use approximate stop-to-stop lines. Walking links are approximate. Fresh trip updates adjust times; other trips use the timetable.')}</p><p>{t("The search covers the next four hours, up to three transfers and distinct bounded alternatives. Extra time is measured against the earliest result found with up to 2 km walking and three transfers.")}</p><p><a href="https://github.com/public-transport/transitous/blob/main/feeds/hu.json" target="_blank" rel="noreferrer">{t("Feed discovery: Transitous Hungary")}</a> · <a href="https://www.dkv.hu" target="_blank" rel="noreferrer">{t("Check official DKV information")}</a></p><p>{t("Geolocation is optional and used only for the current search. No accounts or database. Natural-language requests, when enabled, go to Cloudflare Workers AI.")}</p></section></div>}
 </div>;
}
const appRoot=import.meta.hot?.data.appRoot||createRoot(document.getElementById('root'));
if(import.meta.hot)import.meta.hot.data.appRoot=appRoot;
appRoot.render(<LanguageProvider><App /></LanguageProvider>);
