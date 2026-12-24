import React,{useEffect,useRef,useState} from 'react';
import maplibregl from 'maplibre-gl';
import {useLanguage} from './i18n.jsx';
import {vehicleRouteGeoJSON} from './map-utils.js';
import {createVehicleMotion} from './vehicle-motion.js';
const COLORS={bus:'#2564a8',tram:'#b66b14',trolleybus:'#33865e'};
const emptyGeo={type:'FeatureCollection',features:[]};
export default function RadarMap({viewMode='3d',resetToken=0,network,live,selected,onPoint,pinMode,filters,setVehicle,mapRef,positionRef,from,to,selectedVehicle}){
 const {t,language}=useLanguage();const motion=useRef(null);const routeUpdated=useRef({key:'',at:0});const animation=useRef(null),filterRef=useRef(filters);filterRef.current=filters;
 const selectedVehicleRef=useRef(selectedVehicle);selectedVehicleRef.current=selectedVehicle;
 const fleetLayer=useRef(null);const fitKey=useRef('');const endpointMarkers=useRef([]),vehicleMarkers=useRef(new Map()),languageRef=useRef(language),pinRef=useRef(pinMode);languageRef.current=language;pinRef.current=pinMode;
 const container=useRef(null),map=useRef(null),callback=useRef(onPoint),pickVehicle=useRef(setVehicle);const [error,setError]=useState(false);
 useEffect(()=>{callback.current=onPoint;pickVehicle.current=setVehicle;},[onPoint,setVehicle]);
 useEffect(()=>{
  const m=new maplibregl.Map({container:container.current,center:[21.624,47.538],zoom:12.8,pitch:50,minPitch:0,minZoom:10,maxZoom:20,maxPitch:60,style:{version:8,sources:{osm:{type:'raster',tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],tileSize:256,maxzoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>'}},layers:[{id:'base',type:'raster',source:'osm',paint:{'raster-saturation':-0.85,'raster-opacity':0.82,'raster-contrast':-0.22,'raster-brightness-min':0.1}}]},attributionControl:{compact:true}});
  map.current=m;mapRef.current=m;m.addControl(new maplibregl.NavigationControl({showCompass:true}),'bottom-right');
  m.on('error',()=>setError(true));
  m.on('style.load',()=>{
   if(m.getSource('stops'))return;
   m.addSource('stops',{type:'geojson',data:{type:'FeatureCollection',features:network.stops.map(s=>({type:'Feature',geometry:{type:'Point',coordinates:[s.lon,s.lat]},properties:{id:s.id,name:s.name}}))}});
   m.addLayer({id:'stops',type:'circle',source:'stops',minzoom:12,paint:{'circle-radius':['interpolate',['linear'],['zoom'],12,1.7,15,3.8,18,5],'circle-color':'#fff','circle-stroke-color':'#6b85aa','circle-stroke-width':1.1,'circle-opacity':['interpolate',['linear'],['zoom'],12,0.55,15,1],'circle-stroke-opacity':['interpolate',['linear'],['zoom'],12,0.5,15,1]}});
   m.addLayer({id:'stop-centers',type:'circle',source:'stops',minzoom:14,paint:{'circle-radius':1.2,'circle-color':'#6b85aa'}});
   let hint=null,stopPopup=null;
   m.on('radar:reset',()=>{hint?.remove();stopPopup?.remove();});
   m.on('mouseenter','stops',e=>{m.getCanvas().style.cursor='pointer';const f=e.features?.[0];if(!f)return;const el=document.createElement('span');el.textContent=f.properties.name;hint=new maplibregl.Popup({closeButton:false,offset:9,className:'stop-tooltip'}).setLngLat(f.geometry.coordinates).setDOMContent(el).addTo(m);});
   m.on('mouseleave','stops',()=>{m.getCanvas().style.cursor='';hint?.remove();});
   m.on('click',e=>{const hit=m.queryRenderedFeatures(e.point,{layers:['stops']})[0];if(pinRef.current){callback.current({lat:e.lngLat.lat,lon:e.lngLat.lng,stopId:hit?.properties.id,name:hit?.properties.name});return;}if(fleetLayer.current?.hitTest(e.point)||!hit)return;pickVehicle.current(null);hint?.remove();stopPopup?.remove();const stop=network.stops.find(s=>s.id===hit.properties.id);if(!stop)return;
    const el=document.createElement('div');el.className='stop-detail';const title=document.createElement('h3');title.textContent=stop.name.replace(/^Debrecen,\s*/,'');el.append(title);const caption=document.createElement('p');caption.textContent=languageRef.current==='hu'?'DKV-megálló':'DKV stop';el.append(caption);
    const badges=document.createElement('div');badges.className='stop-lines';for(const routeId of (stop.routeIds||[])){const route=network.routes.find(r=>r.id===routeId);if(!route)continue;const badge=document.createElement('span');badge.className='line-badge';badge.style.background=COLORS[route.mode];badge.textContent=route.name;badges.append(badge);}el.append(badges);
    for(const endpoint of ['from','to']){const button=document.createElement('button');button.type='button';button.textContent=languageRef.current==='hu'?(endpoint==='from'?'Indulás innen':'Érkezés ide'):(endpoint==='from'?'Start here':'Go here');button.onclick=()=>{callback.current({stopId:stop.id,endpoint});stopPopup.remove();};el.append(button);}
    stopPopup=new maplibregl.Popup({offset:12,maxWidth:'270px'}).setLngLat([stop.lon,stop.lat]).setDOMContent(el).addTo(m);
   });
   m.addSource('journey',{type:'geojson',data:emptyGeo});
   m.addLayer({id:'ride-halo',type:'line',source:'journey',filter:['==',['get','type'],'ride'],paint:{'line-color':'#fff','line-width':9,'line-opacity':0.9}});
   m.addLayer({id:'ride',type:'line',source:'journey',filter:['==',['get','type'],'ride'],paint:{'line-color':['get','color'],'line-width':5}});
   m.addLayer({id:'walk',type:'line',source:'journey',filter:['==',['get','type'],'walk'],paint:{'line-color':'#374d71','line-width':3,'line-dasharray':[2,2]}});
   m.addSource('vehicle-route',{type:'geojson',data:emptyGeo});
   m.addLayer({id:'vehicle-route-halo',type:'line',source:'vehicle-route',filter:['all',['==',['geometry-type'],'LineString'],['!=',['get','part'],'connector']],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':10,'line-opacity':0.9}});
   m.addLayer({id:'vehicle-completed',type:'line',source:'vehicle-route',filter:['all',['==',['geometry-type'],'LineString'],['==',['get','part'],'completed']],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#96a4b9','line-width':4,'line-dasharray':[2,2],'line-opacity':0.85}});
   m.addLayer({id:'vehicle-remaining',type:'line',source:'vehicle-route',filter:['all',['==',['geometry-type'],'LineString'],['==',['get','part'],'remaining']],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#2564a8','line-width':6}});
   m.addLayer({id:'vehicle-route-connector',type:'line',source:'vehicle-route',filter:['==',['get','part'],'connector'],paint:{'line-color':'#70839f','line-width':1.5,'line-dasharray':[2,3],'line-opacity':0.65}});
   m.addLayer({id:'vehicle-route-stops',type:'circle',source:'vehicle-route',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':['case',['get','endpoint'],6,3.8],'circle-color':'#fff','circle-stroke-color':'#617fa7','circle-stroke-width':2}});
   m.addSource('vehicles',{type:'geojson',data:emptyGeo});
  });
  return()=>{vehicleMarkers.current.forEach(v=>v.marker.remove());vehicleMarkers.current.clear();m.remove();motion.current=null;fleetLayer.current=null;map.current=null;mapRef.current=null;};
 },[network]);
 useEffect(()=>{const m=map.current;if(!m)return;let cancelled=false;const update=async()=>{
  m.addSource('buildings',{type:'vector',url:'https://tiles.openfreemap.org/planet',attribution:'<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> · <a href="https://www.openmaptiles.org" target="_blank" rel="noreferrer">© OpenMapTiles</a>'});
  m.addLayer({id:'buildings-3d',type:'fill-extrusion',source:'buildings','source-layer':'building',minzoom:13,filter:['!',['to-boolean',['get','hide_3d']]],paint:{'fill-extrusion-color':'#d7dce3','fill-extrusion-height':['interpolate',['linear'],['zoom'],13,0,14,['coalesce',['get','render_height'],4]],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':0.72,'fill-extrusion-vertical-gradient':true}},'stops');
  try{const {createVehicleLayer}=await import('./vehicle-layer.js');if(cancelled)return;const layer=createVehicleLayer(positionRef,filterRef,pickVehicle,pinRef);m.addLayer(layer);fleetLayer.current=layer;m.triggerRepaint();}catch(error){console.error('3D fleet could not load',error);setError(true);}
 };if(m.getSource('stops'))update();else m.once('style.load',update);return()=>{cancelled=true;m.off('style.load',update);};},[network]);
 useEffect(()=>{const m=map.current;if(!m)return;const update=()=>{if(m.getLayer('buildings-3d'))m.setLayoutProperty('buildings-3d','visibility',viewMode==='3d'?'visible':'none');m.easeTo({pitch:viewMode==='3d'?50:0,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:500});};if(m.getSource('buildings'))update();else m.once('style.load',update);return()=>m.off('style.load',update);},[viewMode,network]);
 useEffect(()=>{const m=map.current;if(!m||!resetToken)return;fitKey.current='';m.fire('radar:reset');m.easeTo({center:[21.624,47.538],zoom:12.8,pitch:50,bearing:0,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:500});},[resetToken]);
 useEffect(()=>{const m=map.current,el=container.current;if(!m||!el)return;let frame;const observer=new ResizeObserver(()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(el.clientWidth&&el.clientHeight)m.resize();});});observer.observe(el);return()=>{cancelAnimationFrame(frame);observer.disconnect();};},[network]);
 useEffect(()=>{const m=map.current;if(!m)return;for(const [selector,en,hu] of [['.maplibregl-ctrl-zoom-in','Zoom in','Nagyítás'],['.maplibregl-ctrl-zoom-out','Zoom out','Kicsinyítés'],['.maplibregl-ctrl-compass','Face north','Északi irány']]){const button=m.getContainer().querySelector(selector);if(button){button.title=language==='hu'?hu:en;button.setAttribute('aria-label',language==='hu'?hu:en);}}},[language,network]);
 useEffect(()=>{const m=map.current;if(!m)return;endpointMarkers.current.forEach(marker=>marker.remove());endpointMarkers.current=[];for(const [value,letter] of [[from,'A'],[to,'B']]){const point=typeof value==='string'?network.stops.find(s=>s.id===value):value;if(!point)continue;const el=document.createElement('div');el.className='endpoint-marker';el.textContent=letter;el.title=point.name;el.setAttribute('aria-label',`${letter==='A'?t('Origin'):t('Destination')}: ${point.name}`);endpointMarkers.current.push(new maplibregl.Marker({element:el,anchor:'bottom'}).setLngLat([point.lon,point.lat]).addTo(m));}return()=>endpointMarkers.current.forEach(marker=>marker.remove());},[from,to,network,language]);
 useEffect(()=>{const m=map.current;if(!m)return;const update=()=>{
 cancelAnimationFrame(animation.current);const started=performance.now();
 if(!motion.current)motion.current=createVehicleMotion({reduced:matchMedia('(prefers-reduced-motion: reduce)').matches});
 motion.current.reconcile(live?.vehicles||[],started);
 function frame(now){positionRef.current=motion.current.sample(now);const visible=new Set();
  for(const [id,v] of positionRef.current){if(!filterRef.current[v.route?.mode||'bus'])continue;visible.add(id);
   let item=vehicleMarkers.current.get(id);if(!item){const el=document.createElement('button');el.type='button';el.className='vehicle-hit-target';el.onclick=e=>{e.stopPropagation();pickVehicle.current(id);};const marker=new maplibregl.Marker({element:el,anchor:'center'}).setLngLat([v.lon,v.lat]).addTo(m);item={marker,el};vehicleMarkers.current.set(id,item);}
   item.marker.setLngLat([v.lon,v.lat]);const label=(languageRef.current==='hu'?'Járat ':'Line ')+(v.route?.name||'?')+(v.headsign?' · '+v.headsign:'');item.el.title=label;item.el.setAttribute('aria-label',label);
  }
  for(const [id,item] of vehicleMarkers.current)if(!visible.has(id)){item.marker.remove();vehicleMarkers.current.delete(id);}
  const active=selectedVehicleRef.current,point=active&&positionRef.current.get(active.id);
  // Route geometry is expensive and independent of the model's 60fps position.
  const key=active&&point?`${active.id}:${point.lon.toFixed(7)}:${point.lat.toFixed(7)}`:'';
  if(active?.tripRoute&&key!==routeUpdated.current.key&&now-routeUpdated.current.at>=200){m.getSource('vehicle-route')?.setData(vehicleRouteGeoJSON(active,point||active));routeUpdated.current={key,at:now};}
  m.triggerRepaint();if(motion.current.isMoving(now))animation.current=requestAnimationFrame(frame);
 }
 frame(started);};if(m.getSource('vehicles'))update();else m.once('style.load',update);return()=>{m.off('style.load',update);cancelAnimationFrame(animation.current);};},[live,filters,network]);
 useEffect(()=>{const m=map.current;if(!m)return;const update=()=>{const v=selectedVehicle;const hasRoute=!!v?.tripRoute;const color=COLORS[v?.route?.mode]||COLORS.bus;
  m.getSource('vehicle-route')?.setData(hasRoute?vehicleRouteGeoJSON(v,positionRef.current.get(v.id)||v):emptyGeo);
  m.setPaintProperty('vehicle-remaining','line-color',color);m.setPaintProperty('vehicle-route-stops','circle-stroke-color',['case',['==',['get','part'],'remaining'],color,'#96a4b9']);
  m.setPaintProperty('ride','line-opacity',hasRoute?0.18:1);m.setPaintProperty('ride-halo','line-opacity',hasRoute?0.18:0.9);m.setPaintProperty('walk','line-opacity',hasRoute?0.18:1);
 };if(m.getSource('vehicle-route'))update();else m.once('style.load',update);return()=>m.off('style.load',update);},[selectedVehicle,network]);
 useEffect(()=>{const m=map.current;if(!m)return;const update=()=>{for(const id of ['stops','stop-centers'])if(m.getLayer(id))m.setLayoutProperty(id,'visibility',filters.stops===false?'none':'visible');};if(m.getSource('stops'))update();else m.once('style.load',update);return()=>m.off('style.load',update);},[filters.stops]);
 useEffect(()=>{const m=map.current;if(!m)return;const update=()=>{m.getSource('journey')?.setData(selected?{type:'FeatureCollection',features:selected.legs.map(l=>({type:'Feature',properties:{type:l.type,color:COLORS[l.route?.mode]||'#374d71'},geometry:{type:'LineString',coordinates:l.coordinates||[[l.from.lon,l.from.lat],[l.to.lon,l.to.lat]]}}))}:emptyGeo);const geometryKey=selected?JSON.stringify(selected.legs.map(l=>[l.type,l.coordinates||[[l.from.lon,l.from.lat],[l.to.lon,l.to.lat]]])):'';if(selected&&geometryKey!==fitKey.current&&m.getContainer().clientWidth&&m.getContainer().clientHeight){fitKey.current=geometryKey;m.resize();const coords=selected.legs.flatMap(l=>l.coordinates||[[l.from.lon,l.from.lat],[l.to.lon,l.to.lat]]);if(coords.length){const bounds=coords.reduce((b,c)=>b.extend(c),new maplibregl.LngLatBounds(coords[0],coords[0]));m.fitBounds(bounds,{padding:70,maxZoom:15,duration:700});}}};if(m.getSource('journey'))update();else m.once('style.load',update);const resize=()=>{if(m.getSource('journey'))update();};m.on('resize',resize);return()=>{m.off('style.load',update);m.off('resize',resize);};},[selected,network]);
 return <><div ref={container} className={'map '+(pinMode?'picking':'')} aria-label={language==='hu'?'Debreceni járművek és a kiválasztott útvonal térképe':(viewMode==='3d'?'3D':'2D')+' map of Debrecen transit vehicles and selected journey'}/>{error&&<div className="map-error">{t('Some map tiles could not load. Stops, vehicles and trip planning remain available.')}</div>}</>;
}
