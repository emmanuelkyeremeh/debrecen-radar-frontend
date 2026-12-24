import * as THREE from 'three';
import maplibregl from 'maplibre-gl';
import {createFleetTemplate} from './fleet-models.js';
import {fleetScale,hitFleet} from './fleet-layout.js';
import {fleetOutline} from './fleet-outline.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {fleetShadow} from './fleet-shadow.js';

export function createVehicleLayer(positions,filters,onPick,pinMode={current:false}){
 let map,renderer,scene,camera,origin,scale,environment;const templates=[],groups=[],outlines=[],shadows=[],rectangles=new Map();const dummy=new THREE.Object3D(),vertex=new THREE.Vector3();const capacity=256;
 function bounds(corners,width,height){let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;for(const c of corners){vertex.copy(c).applyMatrix4(dummy.matrix).applyMatrix4(camera.projectionMatrix);const x=(vertex.x+1)*width/2,y=(1-vertex.y)*height/2;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}return {left,right,top,bottom};}
 return {id:'fleet-3d',type:'custom',renderingMode:'3d',
 hitTest(point){return hitFleet(rectangles,point);},
 onAdd(m,gl){map=m;scene=new THREE.Scene();camera=new THREE.Camera();origin=maplibregl.MercatorCoordinate.fromLngLat([21.624,47.538]);scale=origin.meterInMercatorCoordinateUnits();scene.add(new THREE.HemisphereLight(0xdceafb,0x697580,1.4));const sun=new THREE.DirectionalLight(0xfff3df,2.1);sun.position.set(-100,200,-100);scene.add(sun);
 for(const mode of ['bus','trolleybus','tram']){const template=createFleetTemplate(mode);templates.push(template);const box=new THREE.Box3();for(const batch of template.batches)box.union(batch.geometry.boundingBox);const corners=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])corners.push(new THREE.Vector3(x,y,z));
 const meshes=template.batches.map(({geometry,material})=>{const mesh=new THREE.InstancedMesh(geometry,material,capacity);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);return mesh;});const body=template.batches.find(batch=>batch.key==='body');
 for(const [color,pixels,order] of [[0xffffff,2.8,-2],[{bus:0x294e76,trolleybus:0x205d49,tram:0x76511d}[mode],1.2,-1]]){const material=fleetOutline(color,pixels);outlines.push(material);const outline=new THREE.InstancedMesh(body.geometry,material,capacity);outline.instanceMatrix.setUsage(THREE.DynamicDrawUsage);outline.frustumCulled=false;outline.count=0;outline.renderOrder=order;meshes.push(outline);scene.add(outline);}
 const shadow=fleetShadow(mode==='tram'?2.65:2.55,template.length);shadows.push(shadow);const contact=new THREE.InstancedMesh(shadow.geometry,shadow.material,capacity);contact.frustumCulled=false;contact.count=0;contact.instanceMatrix.setUsage(THREE.DynamicDrawUsage);contact.renderOrder=-3;meshes.push(contact);scene.add(contact);
 groups.push({mode,meshes,corners});}
 renderer=new THREE.WebGLRenderer({canvas:m.getCanvas(),context:gl,antialias:true});renderer.autoClear=false;
 const studio=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(renderer);environment=pmrem.fromScene(studio,.04);scene.environment=environment.texture;scene.environmentIntensity=.65;studio.dispose();pmrem.dispose();renderer.resetState();
 this.pick=e=>{if(pinMode.current)return;const id=this.hitTest(e.point);if(id)onPick.current(id);};
 this.hover=e=>{if(!pinMode.current)m.getCanvas().style.cursor=this.hitTest(e.point)?'pointer':'';};
 m.on('click',this.pick);m.on('mousemove',this.hover);
 },
 render(gl,args){
 const local=new THREE.Matrix4().makeTranslation(origin.x,origin.y,origin.z).scale(new THREE.Vector3(scale,-scale,scale)).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2));camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(local);
 const canvas=map.getCanvas(),width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;rectangles.clear();for(const outline of outlines)outline.uniforms.viewport.value.set(width,height);
 for(const group of groups){let count=0;for(const v of positions.current.values()){if((v.route?.mode||'bus')!==group.mode||!filters.current[group.mode]||count===capacity)continue;const point=map.project([v.lon,v.lat]);if(point.x< -150||point.y< -150||point.x>width+150||point.y>height+150)continue;
 const coord=maplibregl.MercatorCoordinate.fromLngLat([v.lon,v.lat]);dummy.position.set((coord.x-origin.x)/scale,.2,(coord.y-origin.y)/scale);dummy.rotation.set(0,-(v.bearing||0)*Math.PI/180,0);dummy.scale.setScalar(1);dummy.updateMatrix();
 const physical=bounds(group.corners,width,height),size=fleetScale(physical.right-physical.left,physical.bottom-physical.top,group.mode,map.getZoom());dummy.scale.setScalar(size);dummy.updateMatrix();rectangles.set(v.id,bounds(group.corners,width,height));
 for(const mesh of group.meshes)mesh.setMatrixAt(count,dummy.matrix);count++;}for(const mesh of group.meshes){mesh.count=count;mesh.instanceMatrix.needsUpdate=true;}}
 // Fleet symbols stay readable above buildings while retaining their own 3D depth.
 renderer.resetState();renderer.clearDepth();renderer.render(scene,camera);renderer.resetState();
 },
 onRemove(){map.off('click',this.pick);map.off('mousemove',this.hover);for(const template of templates)for(const batch of template.batches){batch.geometry.dispose();batch.material.dispose();}outlines.forEach(material=>material.dispose());rectangles.clear();shadows.forEach(({geometry,material})=>{geometry.dispose();material.dispose();});environment?.dispose();renderer.dispose();}
 };
}
