import {matchVehiclePath} from '../../shared/path-geometry.js';
import {matchRouteProgress,constrainHeading} from '../../shared/route-geometry.js';
import {displayVehiclePosition,interpolatePosition,movementBearing} from './map-utils.js';

// Animation state belongs to reports, not popup selection, age labels or React renders.
export function createVehicleMotion({duration=8000,reduced=false}={}){
 const tracks=new Map();
 function sampleTrack(track,now){
  const progress=track.moving?Math.min(1,Math.max(0,(now-track.started)/duration)):1;
  const point=progress<1?interpolatePosition(track.from,track.to,progress):track.to;
  const measured=point.pathBearing??track.heading;
  const route=track.to.tripRoute,match=route?(matchVehiclePath(route,point)||matchRouteProgress(route.stops,point,{hintIndex:route.segmentIndex})):null;
  return {...track.to,...point,bearing:constrainHeading(measured,match?.bearing,match?.distance??Infinity)};
 }
 return {
  reconcile(vehicles,now){const ids=new Set();for(const vehicle of vehicles){ids.add(vehicle.id);const old=tracks.get(vehicle.id);
   // Ignore late reports. Repeated reports update labels without restarting a journey.
   if(old&&vehicle.timestamp<old.to.timestamp)continue;
   if(old&&vehicle.timestamp===old.to.timestamp&&vehicle.lon===old.reportLon&&vehicle.lat===old.reportLat){old.to={...old.to,...vehicle,lon:old.to.lon,lat:old.to.lat};continue;}
   const from=old?sampleTrack(old,now):null,to=displayVehiclePosition(vehicle);
   const moving=!!(!reduced&&from&&vehicle.timestamp>old.to.timestamp&&!vehicle.stale&&Math.hypot(to.lon-from.lon,to.lat-from.lat)<.02);
   tracks.set(vehicle.id,{from:from||to,to,reportLon:vehicle.lon,reportLat:vehicle.lat,started:now,moving,heading:(moving?movementBearing(from,to):null)??to.bearing??from?.bearing??0});
  }for(const id of tracks.keys())if(!ids.has(id))tracks.delete(id);},
  sample(now){return new Map([...tracks].map(([id,track])=>[id,sampleTrack(track,now)]));},
  isMoving(now){return [...tracks.values()].some(t=>t.moving&&now<t.started+duration);}
 };
}
