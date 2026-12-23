import * as THREE from 'three';
import maplibregl from 'maplibre-gl';
import {createFleetTemplate} from './fleet-models.js';

export function createVehicleLayer(positions,filters,onPick){
 let map,renderer,scene,camera,origin,scale;const templates=[],groups=[];const dummy=new THREE.Object3D();const capacity=256;
 return {id:'fleet-3d',type:'custom',renderingMode:'3d',enabled:true,
 onAdd(m,gl){map=m;scene=new THREE.Scene();camera=new THREE.Camera();origin=maplibregl.MercatorCoordinate.fromLngLat([21.624,47.538]);scale=origin.meterInMercatorCoordinateUnits();scene.add(new THREE.AmbientLight(0xffffff,2));const sun=new THREE.DirectionalLight(0xffffff,3);sun.position.set(-100,200,-100);scene.add(sun);
 for(const mode of ['bus','trolleybus','tram']){const template=createFleetTemplate(mode);templates.push(template);const meshes=template.batches.map(({geometry,material})=>{const mesh=new THREE.InstancedMesh(geometry,material,capacity);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);return mesh;});groups.push({mode,meshes});}
 renderer=new THREE.WebGLRenderer({canvas:m.getCanvas(),context:gl,antialias:true});renderer.autoClear=false;
 this.pick=e=>{if(!this.enabled||m.getZoom()<14)return;let nearest=null,distance=22;for(const v of positions.current.values()){if(!filters.current[v.route?.mode||'bus'])continue;const p=m.project([v.lon,v.lat]);const d=Math.hypot(p.x-e.point.x,p.y-e.point.y);if(d<distance){nearest=v;distance=d;}}if(nearest)onPick.current(nearest.id);};m.on('click',this.pick);
 },
 render(gl,args){if(!this.enabled||map.getZoom()<14)return;const zoom=map.getZoom(),size=Math.max(1,Math.min(2,2**((17-zoom)*.35)));
 for(const group of groups){let count=0;for(const v of positions.current.values()){if((v.route?.mode||'bus')!==group.mode||!filters.current[group.mode]||count===capacity)continue;const point=map.project([v.lon,v.lat]);const canvas=map.getCanvas();if(point.x< -150||point.y< -150||point.x>canvas.clientWidth+150||point.y>canvas.clientHeight+150)continue;const coord=maplibregl.MercatorCoordinate.fromLngLat([v.lon,v.lat]);dummy.position.set((coord.x-origin.x)/scale,.2,(coord.y-origin.y)/scale);dummy.rotation.set(0,-(v.bearing||0)*Math.PI/180,0);dummy.scale.setScalar(size);dummy.updateMatrix();for(const mesh of group.meshes)mesh.setMatrixAt(count,dummy.matrix);count++;}for(const mesh of group.meshes){mesh.count=count;mesh.instanceMatrix.needsUpdate=true;}}
 const local=new THREE.Matrix4().makeTranslation(origin.x,origin.y,origin.z).scale(new THREE.Vector3(scale,-scale,scale)).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2));camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(local);renderer.resetState();renderer.render(scene,camera);renderer.resetState();
 },
 onRemove(){map.off('click',this.pick);for(const template of templates)for(const batch of template.batches){batch.geometry.dispose();batch.material.dispose();}renderer.dispose();}
 };
}
