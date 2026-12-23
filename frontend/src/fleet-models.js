import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Original, lightweight geometry inspired by DKV's Conecto, Trollino and CAF fleets.
// Local axes: Y up, front toward -Z. No photographs or third-party models bundled.
export function createFleetTemplate(mode){
 const parts=new Map();const colors={body:mode==='tram'?0xf1c331:mode==='trolleybus'?0x2674ad:0xc2c8ce,white:0xf1f0e9,glass:0x182b3a,rubber:0x20262b,metal:0x77838d,light:0xfff4cf,red:0xc93b35,stripe:0xedbb35};
 function add(key,g,x,y,z,rotation){g.rotateX(rotation?.[0]||0);g.rotateY(rotation?.[1]||0);g.rotateZ(rotation?.[2]||0);g.translate(x,y,z);if(g.index)g=g.toNonIndexed();g.deleteAttribute('uv');const list=parts.get(key)||[];list.push(g);parts.set(key,list);}
 const box=(key,w,h,d,x,y,z,round=false)=>add(key,round?new RoundedBoxGeometry(w,h,d,2,Math.min(.12,h/4,w/4,d/4)):new THREE.BoxGeometry(w,h,d),x,y,z);
 function rod(key,a,b,r=.04){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);const g=new THREE.CylinderGeometry(r,r,delta.length(),6);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));const p=start.add(end).multiplyScalar(.5);add(key,g,p.x,p.y,p.z);}
 const sections=mode==='tram'?[7.1,5.4,6.5,5.4,7.1]:[12.1];const total=sections.reduce((a,b)=>a+b,0)+(sections.length-1)*.25;let cursor=-total/2;
 for(let s=0;s<sections.length;s++){const length=sections[s],z=cursor+length/2,w=mode==='tram'?2.65:2.55,h=mode==='tram'?3.3:3.05;
 box('body',w,h-.65,length,0,(h+.65)/2,z,true);box('white',w+.012,.58,length-.1,0,1.18,z);box('glass',w+.025,1.05,length-.7,0,2.25,z,true);box('body',w+.035,.18,length-.08,0,2.98,z);
 // Window pillars and right-hand passenger doors.
 for(let q=-length/2+.5;q<length/2-.2;q+=1.25)box('body',w+.045,1.1,.065,0,2.25,z+q);
 for(const q of [-length*.26,length*.22]){box('rubber',.035,2.25,.95,w/2+.03,1.76,z+q);box('glass',.045,1.55,.79,w/2+.05,1.99,z+q);box('metal',.05,2.16,.025,w/2+.08,1.76,z+q);}
 box('white',w-.15,.23,length-.35,0,h+.04,z,true);box('metal',1.45,.29,Math.min(2.1,length/2),0,h+.28,z+.4,true);
 for(const q of [-length*.32,length*.32])for(const side of [-1,1]){add('rubber',new THREE.CylinderGeometry(.43,.43,.22,12),side*(w/2-.07),.46,z+q,[0,0,Math.PI/2]);add('metal',new THREE.CylinderGeometry(.22,.22,.235,10),side*(w/2-.07),.46,z+q,[0,0,Math.PI/2]);}
 if(s===0||s===sections.length-1){const front=s===0,edge=z+(front?-length/2:length/2),sign=front?-1:1;box('glass',w-.28,1.14,.055,0,2.28,edge+sign*.025,true);box('rubber',w-.25,.2,.09,0,.78,edge+sign*.05);for(const side of [-1,1])box(front?'light':'red',.36,.16,.075,side*.83,1.11,edge+sign*.065,true);if(front)for(const side of [-1,1]){rod('metal',[side*1.22,2.65,edge+.2],[side*1.55,2.65,edge-.3]);box('rubber',.17,.38,.28,side*1.55,2.5,edge-.3,true);}}
 if(s<sections.length-1){const joint=z+length/2+.125;box('rubber',w-.17,2.45,.25,0,1.75,joint);for(let q=-.08;q<=.09;q+=.055)box('metal',w-.13,2.4,.015,0,1.75,joint+q);}
 cursor+=length+.25;
 }
 if(mode==='trolleybus'){box('stripe',2.58,.15,11.9,0,1.52,0);box('metal',1.8,.35,3.8,0,3.6,.6,true);for(const side of [-1,1]){rod('rubber',[side*.47,3.75,.4],[side*.63,5.65,5.3],.045);rod('metal',[side*.63,5.65,5.3],[side*.63,5.7,5.75],.065);}}
 if(mode==='tram'){for(const side of [-1,1]){rod('metal',[side*.55,3.65,-2.5],[side*.55,4.7,-1.1]);rod('metal',[side*.55,4.7,-1.1],[side*.55,5.45,-2.5]);}rod('rubber',[-.95,5.45,-2.5],[.95,5.45,-2.5],.065);}
 const batches=[];for(const [key,geometries] of parts){const geometry=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());geometry.computeBoundingBox();const material=new THREE.MeshStandardMaterial({color:colors[key],roughness:key==='glass'?.23:.72,metalness:key==='metal'?.5:.08});batches.push({key,geometry,material});}return {mode,length:total,batches};
}
