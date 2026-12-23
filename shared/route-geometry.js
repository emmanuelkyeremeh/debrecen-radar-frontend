const rad=Math.PI/180,R=6371000;
export function metresBetween(a,b){const x=(b.lon-a.lon)*rad*Math.cos((a.lat+b.lat)*rad/2),y=(b.lat-a.lat)*rad;return Math.hypot(x,y)*R;}
export function bearingBetween(a,b){if(!a||!b||metresBetween(a,b)<0.5)return null;const p=a.lat*rad,q=b.lat*rad,d=(b.lon-a.lon)*rad;return (Math.atan2(Math.sin(d)*Math.cos(q),Math.cos(p)*Math.sin(q)-Math.sin(p)*Math.cos(q)*Math.cos(d))/rad+360)%360;}
export const angleDifference=(a,b)=>Math.abs(((a-b+540)%360)-180);
export function projectSegment(point,a,b){const cos=Math.cos(point.lat*rad),ax=(a.lon-point.lon)*rad*cos*R,ay=(a.lat-point.lat)*rad*R,dx=(b.lon-a.lon)*rad*cos*R,dy=(b.lat-a.lat)*rad*R,den=dx*dx+dy*dy;if(den<0.25)return null;const rawFraction=-(ax*dx+ay*dy)/den,fraction=Math.max(0,Math.min(1,rawFraction));return {fraction,rawFraction,distance:Math.hypot(ax+fraction*dx,ay+fraction*dy),point:{lon:a.lon+(b.lon-a.lon)*fraction,lat:a.lat+(b.lat-a.lat)*fraction},bearing:bearingBetween(a,b)};}
export function matchRouteProgress(stops,point,{hintIndex=null}={}){
 let best=null,travelled=0;
 for(let i=0;i<stops.length-1;i++){const a=stops[i],b=stops[i+1],length=metresBetween(a,b),projection=projectSegment(point,a,b);if(projection){
  // Stop references may lag behind the GPS position. Geography can advance beyond them;
  // a modest topology preference only disambiguates overlapping loop segments.
  const preference=Number.isInteger(hintIndex)?Math.min(120,12*Math.abs(i-hintIndex)):0;
  const score=projection.distance+preference;
  if(!best||score<best.score)best={...projection,segmentIndex:i,score,progressMetres:travelled+length*projection.fraction};
 }travelled+=length;}
 return best?{...best,totalMetres:travelled}:null;
}
export function constrainHeading(measured,routeBearing,distance){return Number.isFinite(measured)&&Number.isFinite(routeBearing)&&distance<=80&&angleDifference(measured,routeBearing)>100?routeBearing:measured;}
