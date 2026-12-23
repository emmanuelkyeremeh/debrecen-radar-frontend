import {metresBetween,projectSegment,bearingBetween} from './route-geometry.js';
const prepared=new WeakMap();
export function preparePath(coordinates){
 if(prepared.has(coordinates))return prepared.get(coordinates);
 const points=coordinates.map(c=>({lon:c[0],lat:c[1]})),distances=[0];
 for(let i=1;i<points.length;i++)distances.push(distances.at(-1)+metresBetween(points[i-1],points[i]));
 const path={points,distances,total:distances.at(-1)||0};prepared.set(coordinates,path);return path;
}
export function pointAlong(coordinates,progress){
 const path=preparePath(coordinates),d=Math.max(0,Math.min(path.total,progress));let lo=0,hi=path.points.length-1;
 while(lo+1<hi){const mid=(lo+hi)>>1;if(path.distances[mid]<=d)lo=mid;else hi=mid;}
 const a=path.points[lo],b=path.points[hi]||a,len=path.distances[hi]-path.distances[lo],f=len>0?(d-path.distances[lo])/len:0;
 return {lon:a.lon+(b.lon-a.lon)*f,lat:a.lat+(b.lat-a.lat)*f,bearing:bearingBetween(a,b),segmentIndex:lo,progressMetres:d};
}
export function projectPath(coordinates,point,{hintProgress=null,minProgress=0,maxProgress=Infinity}={}){
 const path=preparePath(coordinates);let best=null;
 for(let i=0;i<path.points.length-1;i++){
  if(path.distances[i+1]<minProgress||path.distances[i]>maxProgress)continue;
  const p=projectSegment(point,path.points[i],path.points[i+1]);if(!p)continue;
  const progressMetres=path.distances[i]+p.fraction*(path.distances[i+1]-path.distances[i]);if(progressMetres<minProgress||progressMetres>maxProgress)continue;
  const score=p.distance+(hintProgress===null?0:Math.min(100,Math.abs(progressMetres-hintProgress)*0.025));
  if(!best||score<best.score)best={...p,segmentIndex:i,progressMetres,score};
 }
 return best;
}
export function slicePath(coordinates,start=0,end=Infinity){
 const path=preparePath(coordinates),a=Math.max(0,Math.min(path.total,start)),b=Math.max(a,Math.min(path.total,end));
 const first=pointAlong(coordinates,a),last=pointAlong(coordinates,b),result=[[first.lon,first.lat]];
 for(let i=1;i<coordinates.length-1;i++)if(path.distances[i]>a&&path.distances[i]<b)result.push(coordinates[i]);
 if(metresBetween(first,last)>0.01||result.length>1)result.push([last.lon,last.lat]);return result;
}
// Monotonic matching distinguishes opposite directions and repeated stops on loops.
export function alignStops(coordinates,stops,maxDistance=75){
 if(stops.length<2||coordinates.length<2)return null;const path=preparePath(coordinates);let states=[{progress:-Infinity,cost:0,chain:[]}];
 for(const stop of stops){const candidates=[];
  for(let i=0;i<path.points.length-1;i++){const p=projectSegment(stop,path.points[i],path.points[i+1]);if(p&&p.distance<=maxDistance)candidates.push({progress:path.distances[i]+p.fraction*(path.distances[i+1]-path.distances[i]),distance:p.distance});}
  const next=[];for(const c of candidates){let best=null;for(const prev of states)if(prev.progress<=c.progress+1&&(!best||prev.cost<best.cost))best=prev;if(best)next.push({progress:Math.max(c.progress,best.progress),cost:best.cost+c.distance*c.distance,chain:[...best.chain,Math.max(c.progress,best.progress)]});}
  if(!next.length)return null;states=next;
 }
 const best=states.sort((a,b)=>a.cost-b.cost)[0];if(best.chain.at(-1)-best.chain[0]<20)return null;return {stopProgress:best.chain,rmsDistance:Math.sqrt(best.cost/stops.length)};
}
export function matchVehiclePath(route,point){
 const g=route?.geometry;if(!g)return null;const progress=g.stopProgress,i=Math.max(0,Math.min(route.segmentIndex??0,progress.length-2));
 return projectPath(g.coordinates,point,{hintProgress:(progress[i]+progress[i+1])/2,minProgress:Math.max(0,progress[Math.max(0,i-1)]-40),maxProgress:progress[Math.min(progress.length-1,i+3)]+40});
}
