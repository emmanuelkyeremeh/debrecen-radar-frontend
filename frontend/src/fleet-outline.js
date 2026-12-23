import * as THREE from 'three';
// A constant CSS-pixel silhouette, batched with the fleet. No full-screen
// postprocessing or extra canvas is needed on MapLibre's shared GL context.
export function fleetOutline(color,pixels){return new THREE.ShaderMaterial({
 uniforms:{viewport:{value:new THREE.Vector2(1,1)},edgeColor:{value:new THREE.Color(color)},pixels:{value:pixels}},
 side:THREE.BackSide,depthWrite:false,toneMapped:false,
 vertexShader:`uniform vec2 viewport;
uniform float pixels;
void main(){
 vec4 p=vec4(position,1.0);vec3 n=normal;
 #ifdef USE_INSTANCING
 p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
 #endif
 vec4 clip=projectionMatrix*modelViewMatrix*p;
 vec4 tip=projectionMatrix*modelViewMatrix*vec4(p.xyz+normalize(n),1.0);
 vec2 direction=(tip.xy/tip.w-clip.xy/clip.w)*viewport;
 float magnitude=length(direction);
 if(magnitude>0.00001)clip.xy+=direction/magnitude*pixels*2.0/viewport*clip.w;
 gl_Position=clip;
}`,
 fragmentShader:`uniform vec3 edgeColor;void main(){gl_FragColor=vec4(edgeColor,1.0);}`
});}
