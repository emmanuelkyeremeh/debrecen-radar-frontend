// A cartographic size floor keeps the fleet readable at city scale. Physical models
// grow naturally once zoomed close enough. No zoom threshold makes vehicles vanish.
export function fleetScale(width,height,mode){
 const pixels=mode==='tram'?54:38;
 return Math.max(1,pixels/Math.max(.001,width,height));
}
export function hitFleet(rectangles,point){
 let best=null,score=Infinity;
 for(const [id,r] of rectangles){if(point.x<r.left-5||point.x>r.right+5||point.y<r.top-5||point.y>r.bottom+5)continue;
 const distance=Math.hypot(point.x-(r.left+r.right)/2,point.y-(r.top+r.bottom)/2);
 if(distance<score){score=distance;best=id;}}
 return best;
}
