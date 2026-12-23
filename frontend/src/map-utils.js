import {matchVehiclePath,pointAlong,slicePath,preparePath} from '../../shared/path-geometry.js';
import {matchRouteProgress,metresBetween} from '../../shared/route-geometry.js';
export function interpolatePosition(a,b,progress){
 const p=Math.max(0,Math.min(1,progress)),eased=p*p*(3-2*p),g=b.tripRoute?.geometry;
 if(g&&a.tripId===b.tripId&&a.tripRoute?.geometry?.id===g.id){
  const first=matchVehiclePath(a.tripRoute,a),last=matchVehiclePath(b.tripRoute,b),dt=b.timestamp-a.timestamp;
  if(first&&last&&first.distance<=30&&last.distance<=30&&dt>0&&last.progressMetres>=first.progressMetres-5&&last.progressMetres-first.progressMetres<=dt*45+20){
   const at=pointAlong(g.coordinates,first.progressMetres+(Math.max(first.progressMetres,last.progressMetres)-first.progressMetres)*eased);
   return {lon:at.lon,lat:at.lat,pathBearing:at.bearing,pathProgress:at.progressMetres};
  }
 }
 return {lon:a.lon+(b.lon-a.lon)*eased,lat:a.lat+(b.lat-a.lat)*eased};
}
export function interpolateBearing(a,b,progress){if(!Number.isFinite(a))return b;if(!Number.isFinite(b))return a;return (a+(((b-a+540)%360)-180)*progress+360)%360;}
export function cardPlacement(point,size,viewport,path=[]){
 const {x,y}=point,{width:w,height:h}=size,margin=12,gap=28;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,Math.max(lo,hi)));
 const raw=[{x:x+gap,y:y-h/2},{x:x-w-gap,y:y-h/2},{x:x-w/2,y:y-h-gap},{x:x-w/2,y:y+gap}];
 // Sliding along map edges can reveal clear space beyond the four immediate sides.
 const xs=[margin,viewport.width-w-margin,x-w/2],ys=[margin,viewport.height-h-margin,y-h/2];
 for(const edgeX of xs)for(const edgeY of ys)raw.push({x:edgeX,y:edgeY});
 const choices=raw.map(c=>{const left=clamp(c.x,margin,viewport.width-w-margin),top=clamp(c.y,margin,viewport.height-h-margin);const inside=p=>p.x>left-8&&p.x<left+w+8&&p.y>top-8&&p.y<top+h+8;const overlap=path.reduce((n,p)=>n+Number(inside(p)),0);const coversPoint=inside(point);const distance=Math.hypot(x-clamp(x,left,left+w),y-clamp(y,top,top+h));return {left,top,originX:x-left,originY:y-top,score:overlap*10000+Number(coversPoint)*100000+distance+Math.hypot(left-c.x,top-c.y)};});
 return choices.sort((a,b)=>a.score-b.score)[0];
}

export function movementBearing(a,b){
 if(!a||!b||!(b.timestamp>a.timestamp)||b.timestamp-a.timestamp>180)return null;
 const rad=Math.PI/180,delta=(b.lon-a.lon)*rad,p=a.lat*rad,q=b.lat*rad;
 const metres=Math.hypot(delta*Math.cos((p+q)/2),(b.lat-a.lat)*rad)*6371000;
 if(metres<5||metres>(b.timestamp-a.timestamp)*45+20)return null;
 return (Math.atan2(Math.sin(delta)*Math.cos(q),Math.cos(p)*Math.sin(q)-Math.sin(p)*Math.cos(q)*Math.cos(delta))/rad+360)%360;
}

export function splitVehicleRoute(route,point){
 if(!route?.stops||route.stops.length<2)return null;
 if(route.geometry){
 const g=route.geometry,match=matchVehiclePath(route,point);if(match){const at=match.progressMetres,total=preparePath(g.coordinates).total,current=[match.point.lon,match.point.lat];
 const count=route.complete?route.stops.length:g.stopProgress.filter(d=>d<=at+3).length;
 return {completed:route.notStarted?[]:slicePath(g.coordinates,0,route.complete?total:at),remaining:route.complete?[]:slicePath(g.coordinates,route.notStarted?0:at),connector:metresBetween(point,match.point)>8?[[point.lon,point.lat],current]:[],completedStops:count,remainingStops:route.stops.length-count};}}
 const coordinates=route.stops.map(s=>[s.lon,s.lat]);const match=matchRouteProgress(route.stops,point,{hintIndex:route.segmentIndex});if(!match)return null;
 const i=match.segmentIndex,current=[match.point.lon,match.point.lat];
 const connector=metresBetween(point,match.point)>8?[[point.lon,point.lat],current]:[];
 if(route.notStarted&&i===0&&match.rawFraction<0)return {completed:[],remaining:coordinates,connector,completedStops:0,remainingStops:coordinates.length};
 if(route.complete&&metresBetween(point,route.stops.at(-1))<=30)return {completed:coordinates,remaining:[],connector,completedStops:route.stops.length,remainingStops:0};
 return {completed:[...coordinates.slice(0,i+1),current],remaining:[current,...coordinates.slice(i+1)],connector,completedStops:i+1,remainingStops:route.stops.length-i-1};
}

export function vehicleRouteGeoJSON(vehicle,point=vehicle){
 const split=splitVehicleRoute(vehicle?.tripRoute,point);if(!split)return {type:'FeatureCollection',features:[]};
 const features=[];for(const part of ['completed','remaining','connector'])if(split[part].length>=2)features.push({type:'Feature',properties:{part},geometry:{type:'LineString',coordinates:split[part]}});
 vehicle.tripRoute.stops.forEach((s,i)=>features.push({type:'Feature',properties:{part:i<split.completedStops?'completed':'remaining',endpoint:i===0||i===vehicle.tripRoute.stops.length-1,name:s.name},geometry:{type:'Point',coordinates:[s.lon,s.lat]}}));
 return {type:'FeatureCollection',features};
}

// Keep viewport-facing circular arrows aligned with the visible road under pitch/rotation.
export function screenHeading(point,bearing,project){
 if(!Number.isFinite(bearing))return 0;const r=bearing*Math.PI/180,metres=20;
 const next={lat:point.lat+Math.cos(r)*metres/111195,lon:point.lon+Math.sin(r)*metres/(111195*Math.cos(point.lat*Math.PI/180))};
 const a=project([point.lon,point.lat]),b=project([next.lon,next.lat]);return (Math.atan2(b.x-a.x,a.y-b.y)*180/Math.PI+360)%360;
}

export function displayVehiclePosition(vehicle){
 const match=matchVehiclePath(vehicle.tripRoute,vehicle);
 return match&&match.distance<=30?{...vehicle,lon:match.point.lon,lat:match.point.lat,pathBearing:match.bearing,pathProgress:match.progressMetres}:vehicle;
}
