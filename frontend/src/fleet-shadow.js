import * as THREE from 'three';
// Soft contact shading anchors enlarged map symbols without a marker or image asset.
export function fleetShadow(width,length){
 const geometry=new THREE.PlaneGeometry(width*1.65,length*1.05);geometry.rotateX(-Math.PI/2);
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,
 vertexShader:`varying vec2 point;void main(){point=uv;vec4 p=vec4(position,1.0);
 #ifdef USE_INSTANCING
 p=instanceMatrix*p;
 #endif
 gl_Position=projectionMatrix*modelViewMatrix*p;}`,
 fragmentShader:`varying vec2 point;void main(){vec2 q=abs(point-0.5);float edge=max(q.x/0.5,q.y/0.5);float alpha=0.2*(1.0-smoothstep(0.48,1.0,edge));gl_FragColor=vec4(0.08,0.12,0.17,alpha);}`});
 return {geometry,material};
}
