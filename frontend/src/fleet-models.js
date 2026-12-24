import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Original reference-modelled fleet. Metres; Y up, front -Z. Photos inform shapes
// and livery only: no downloaded photo textures or third-party models are bundled.
export function createFleetTemplate(mode){
 const tram=mode==='tram',trolley=mode==='trolleybus',parts=new Map();
 const colors={body:tram?0xf3cc25:trolley?0x318ac5:0xb8c3ce,white:0xe9ecea,glass:0x183040,rubber:0x1d242a,metal:0x899aa6,light:0xfff1cc,red:0xb9252f,accent:0xe9b827,blue:0x2785bb};
 const features={wheelAxles:[],doors:[],sections:tram?5:1,cabs:tram?2:1,profiledCab:true};
 function add(key,geometry,x=0,y=0,z=0,rotation=null){
  if(rotation){geometry.rotateX(rotation[0]||0);geometry.rotateY(rotation[1]||0);geometry.rotateZ(rotation[2]||0);}
  geometry.translate(x,y,z);if(geometry.index){const expanded=geometry.toNonIndexed();geometry.dispose();geometry=expanded;}
  geometry.deleteAttribute('uv');const list=parts.get(key)||[];list.push(geometry);parts.set(key,list);
 }
 function box(key,w,h,d,x,y,z,radius=0){add(key,radius?new RoundedBoxGeometry(w,h,d,2,Math.min(radius,w/3,h/3,d/3)):new THREE.BoxGeometry(w,h,d),x,y,z);}
 function rod(key,a,b,r=.025){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);const geometry=new THREE.CylinderGeometry(r,r,delta.length(),8);geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));const p=start.add(end).multiplyScalar(.5);add(key,geometry,p.x,p.y,p.z);}
 function polygon(key,points){points=[...points].reverse();const geometry=new THREE.BufferGeometry();const vertices=[];for(let i=1;i<points.length-1;i++)vertices.push(...points[0],...points[i],...points[i+1]);geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();add(key,geometry);}
 // Rounded cross-sections form a tapered, sloping cab instead of a box-shaped end.
 function shell(key,rings){const vertices=[],indices=[],segments=16;
  for(const ring of rings){const [z,w,bottom,top,r]=ring;for(let i=0;i<segments;i++){const corner=Math.floor(i/4),angle=(-90+corner*90+(i%4)*30)*Math.PI/180;const cx=corner<2?w-r:-w+r,cy=corner===0||corner===3?bottom+r:top-r;vertices.push(cx+Math.cos(angle)*r,cy+Math.sin(angle)*r,z);}}
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){const a=j*segments+i,b=j*segments+(i+1)%segments,c=a+segments,d=b+segments;indices.push(a,b,c,b,d,c);}
  for(let i=1;i<segments-1;i++){indices.push(0,i+1,i);const start=(rings.length-1)*segments;indices.push(start,start+i,start+i+1);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();add(key,geometry);
 }
 function wheel(z,w=.0,rail=false){features.wheelAxles.push(z);for(const side of [-1,1]){
  const radius=rail?.32:.48,x=side*(w/2-.09),y=rail?.42:.49;
  add('rubber',new THREE.CylinderGeometry(radius,radius,.23,20),x,y,z,[0,0,Math.PI/2]);
  add('metal',new THREE.CylinderGeometry(radius*.7,radius*.7,.245,20),x,y,z,[0,0,Math.PI/2]);
  add('rubber',new THREE.CylinderGeometry(radius*.48,radius*.48,.255,16),x,y,z,[0,0,Math.PI/2]);
  add('metal',new THREE.CylinderGeometry(radius*.29,radius*.29,.27,14),x,y,z,[0,0,Math.PI/2]);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;add('rubber',new THREE.CylinderGeometry(.032,.032,.26,6),x,y+Math.sin(a)*radius*.56,z+Math.cos(a)*radius*.56,[0,0,Math.PI/2]);}
 }}
 function door(side,z,width=1.15,top=2.68){const x=side*(tram?1.339:1.291);features.doors.push({side,z});
  box('rubber',.035,top-.36,width,x,(top+.36)/2,z,.012);
  for(const sign of [-1,1]){box('glass',.04,top-.65,width/2-.07,x+side*.012,(top+.65)/2,z+sign*width/4,.013);box('metal',.05,.075,width/2-.1,x+side*.026,.57,z+sign*width/4);}
  box(tram?'body':'accent',.06,.035,width-.03,x+side*.03,.37,z);box('metal',.06,top-.38,.027,x+side*.04,(top+.38)/2,z);
  box('accent',.065,.07,.07,x+side*.045,1.22,z-width/2+.1,.015);
 }
 function roofVent(z,y,length=2.25,width=1.65){box('white',width,.23,length,0,y,z,.1);box('metal',width-.18,.055,length-.22,0,y+.14,z,.02);for(let q=-length/2+.18;q<length/2-.12;q+=.13)box('rubber',width-.28,.012,.025,0,y+.173,z+q);}
 function bus(){const length=12.1,half=length/2,w=2.55,axles=[-3.28,2.62];
  // Raised lower skirt with real semicircular wheel openings, extruded across width.
  const shape=new THREE.Shape();shape.moveTo(-half+.12,.3);
  for(const axle of axles){shape.lineTo(axle-.56,.3);for(let i=0;i<=16;i++){const a=Math.PI-i*Math.PI/16;shape.lineTo(axle+Math.cos(a)*.56,.49+Math.sin(a)*.56);}}
  shape.lineTo(half-.12,.3);shape.lineTo(half-.12,1.3);shape.lineTo(-half+.12,1.3);shape.closePath();
  const skirt=new THREE.ExtrudeGeometry(shape,{depth:w-.1,bevelEnabled:false,steps:1});skirt.rotateY(-Math.PI/2);add('body',skirt,(w-.1)/2,0,0);
  const front=half*-1;
  shell('body',[[front,1.08,.38,2.79,.16],[front+.25,1.25,.32,2.91,.16],[front+.78,1.275,.32,2.96,.14],[half-.24,1.275,.32,2.96,.14],[half,1.12,.4,2.89,.13]].map(r=>[r[0],r[1],1.22,r[3],r[4]]));
  // Continuous black glazing, with a small silver roof rail and yellow DKV belt.
  for(const side of [-1,1]){box('glass',.035,1.22,length-1.08,side*1.282,2.05,.11,.015);box('accent',.045,.055,length-1.1,side*1.307,1.415,.12);box('rubber',.035,.04,length-.8,side*1.29,1.32,.08);
   for(let z=front+1.25;z<half-.55;z+=1.38){box('rubber',.05,1.2,.045,side*1.302,2.05,z);box('metal',.052,.018,.95,side*1.307,2.55,z+.53);}
   for(const z of [-1.4,1.1,4.35])box('metal',.022,.025,1.6,side*1.288,.53,z);
  }
  // Curved front windshield with a raked upper edge, separated destination panel.
  polygon('glass',[[-1.09,1.36,front-.012],[1.09,1.36,front-.012],[1.17,2.69,front-.025],[-1.17,2.69,front-.025]]);
  box('rubber',2.2,.27,.055,0,2.72,front-.03,.04);box('glass',1.8,.16,.065,0,2.73,front-.065,.02);
  for(const side of [-1,1]){rod('rubber',[side*.24,1.4,front-.04],[side*.78,2.25,front-.065],.018);box('rubber',.4,.15,.06,side*.88,.91,front+.02,.05);box('light',.31,.055,.075,side*.9,.94,front-.025,.025);box('light',.14,.07,.075,side*.84,.84,front-.025,.02);rod('rubber',[side*1.12,2.65,front+.48],[side*1.5,2.55,front+.17],.035);box('rubber',.17,.43,.22,side*1.5,2.33,front+.17,.07);}
  box('rubber',2.11,.1,.07,0,.49,front+.025,.035);box('rubber',.82,.13,.06,0,.75,front+.015,.02);box('white',.36,.1,.075,0,.56,front-.014,.01);
  // Engine hatch, rear glazing, cooling grilles and vertical round light clusters.
  box('glass',2.15,1.11,.035,0,2.12,half+.01,.06);box('accent',2.15,.055,.04,0,1.53,half+.025);box('metal',1.92,.025,.04,0,.66,half+.02);
  for(let y=.8;y<1.17;y+=.055)box('rubber',.73,.014,.04,.45,y,half+.027);
  for(const side of [-1,1])for(let i=0;i<3;i++)add(i===0?'red':i===1?'accent':'light',new THREE.CylinderGeometry(.065,.065,.04,12),side*1.07,1.24-i*.19,half+.04,[Math.PI/2,0,0]);
  for(const z of [-4.94,-.55,4.43])door(1,z);
  box('white',2.23,.14,10.9,0,2.96,.09,.07);roofVent(.4,3.015,2.8,1.68);box('metal',1.25,.1,1.05,0,3.01,4.8,.04);for(const z of [-3.6,3.15])box('glass',.7,.035,.68,0,3.05,z,.08);
  for(const z of axles)wheel(z,w);
  if(trolley){
   // Solaris roof fairing, deep wraparound screen and white/yellow/blue waist.
   for(const side of [-1,1]){box('white',.05,.5,10.8,side*1.3,1.08,.12);box('accent',.055,.075,10.8,side*1.33,.81,.12);box('body',.05,.12,10.8,side*1.31,2.79,.12);}
   box('white',2.08,.32,9.9,0,3.12,.3,.13);roofVent(-2.2,3.32,2.5,1.7);box('metal',1.48,.28,2.1,0,3.51,1.45,.09);
   box('white',2.13,.45,.065,0,1.05,front-.035,.08);box('accent',2.08,.07,.075,0,.81,front-.075);box('body',2.17,.28,.16,0,.59,front+.015,.08);
   for(const side of [-1,1]){box('metal',.57,.21,.08,side*.78,.89,front-.08,.09);for(let i=0;i<3;i++)add('light',new THREE.CylinderGeometry(.055,.055,.055,12),side*(.57+i*.17),.89,front-.14,[Math.PI/2,0,0]);
    box('rubber',.28,.14,.38,side*.47,3.65,1.55,.04);rod('metal',[side*.47,3.71,1.5],[side*.63,5.55,5.25],.035);rod('rubber',[side*.63,5.55,5.25],[side*.63,5.61,5.79],.05);rod('rubber',[side*.47,3.62,2.0],[side*.47,4.38,3.0],.025);
   }
  }
  return length;
 }
 function tramModel(){const lengths=[7.1,5.4,6.5,5.4,7.1],total=32.5,w=2.65;let cursor=-total/2;
  for(let section=0;section<5;section++){
   const length=lengths[section],z=cursor+length/2,start=cursor,end=cursor+length,front=section===0,back=section===4;
   const rings=[[start,front?1.04:1.28,.36,front?2.45:3.34,.17],[start+.55,1.32,.31,3.34,.17],[end-.55,1.32,.31,3.34,.17],[end,back?1.04:1.28,.36,back?2.45:3.34,.17]];
   shell('body',rings);
   const usable=length-(front||back?1.0:.15),center=z+(front?.4:back?-.4:0);
   for(const side of [-1,1]){box('blue',.035,.43,usable,side*1.327,.57,center);box('white',.04,.42,usable,side*1.336,1.0,center);box('glass',.045,1.43,usable,side*1.338,1.99,center,.02);box('rubber',.05,.065,usable,side*1.35,1.27,center);
    for(let q=-usable/2+.7;q<usable/2-.3;q+=1.1)box('rubber',.055,1.42,.045,side*1.36,1.99,center+q);
   }
   box('body',2.38,.22,length-.25,0,3.28,z,.1);box('metal',1.45,.15,Math.min(3,length-.8),0,3.46,z,.05);
   for(const side of [-1,1]){if(section===1||section===3){for(const q of [-1.2,1.2])door(side,z+q,1.15,2.7);}else if(section===2)door(side,z,1.2,2.7);}
   if(section===0||section===2||section===4){for(const q of [-.65,.65])wheel(z+q,w,true);for(const side of [-1,1])box('blue',.055,.3,2.5,side*1.355,.48,z,.04);}
   if(front||back){const sign=front?-1:1,tip=front?start:end;
    const bottom=tip+sign*.03,top=tip-sign*.27;
    // Broad trapezoid screen and swept yellow cab pillars, two driving cabs.
    const middle=tip+sign*.025;
    for(const points of [[[-.91,1.24,bottom],[.91,1.24,bottom],[1.05,2.4,middle],[-1.05,2.4,middle]],[[-1.05,2.4,middle],[1.05,2.4,middle],[1.08,3.0,top],[-1.08,3.0,top]]])polygon('glass',front?points:[...points].reverse());
    box('rubber',1.9,.26,.055,0,2.89,top+sign*.1,.05);
    for(const side of [-1,1]){rod('rubber',[side*.3,1.27,bottom+sign*.025],[side*.81,2.24,tip+sign*.06],.019);for(let i=0;i<3;i++)add(i===0?'red':i===1?'light':'accent',new THREE.CylinderGeometry(.065,.065,.045,12),side*1.03,1.26-i*.19,tip-sign*.03,[Math.PI/2,0,0]);}
    box('white',1.94,.45,.12,0,.65,tip-sign*.025,.16);box('rubber',1.45,.1,.13,0,.38,tip-sign*.01,.03);
   }
   if(section<4){const joint=end+.125;box('rubber',2.48,2.6,.25,0,1.72,joint,.05);for(let q=-.1;q<.11;q+=.05)box('metal',2.5,2.47,.012,0,1.72,joint+q);}
   cursor+=length+.25;
  }
  // Single asymmetric diamond pantograph, roof insulators and equipment cabinets.
  box('rubber',1.35,.17,1.5,0,3.61,-2.1,.05);for(const side of [-1,1]){rod('metal',[side*.43,3.72,-2.7],[side*.43,4.48,-1.45],.028);rod('metal',[side*.43,4.48,-1.45],[side*.43,5.05,-2.65],.028);add('white',new THREE.CylinderGeometry(.09,.09,.19,8),side*.43,3.73,-2.7);}rod('rubber',[-.88,5.05,-2.65],[.88,5.05,-2.65],.045);
  for(const z of [-10.3,10.3])roofVent(z,3.54,2.15,1.7);
  return total;
 }
 const length=tram?tramModel():bus();
 const batches=[];for(const [key,geometries] of parts){const geometry=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());geometry.computeBoundingBox();const paint=['body','white','accent','blue'].includes(key);
  const options={color:colors[key],roughness:key==='glass'?.13:key==='metal'?.32:key==='rubber'?.92:.4,metalness:key==='metal'?.72:key==='body'&&!tram&&!trolley?.42:.02};
  const material=paint||key==='glass'?new THREE.MeshPhysicalMaterial({...options,clearcoat:key==='glass'?1:.65,clearcoatRoughness:key==='glass'?.1:.22}):new THREE.MeshStandardMaterial(options);
  if(key==='light'||key==='red'){material.emissive=new THREE.Color(colors[key]);material.emissiveIntensity=.3;}
  material.name=key;batches.push({key,geometry,material});
 }
 return {mode,length,batches,features};
}
