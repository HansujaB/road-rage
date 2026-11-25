import * as THREE from 'three'
import { mergeStatic } from './mergeStatic'

/** Distant illuminated harbor, entirely original geometry. Window grids share one draw call. */
export function addHarborSkyline(scene: THREE.Scene) {
  const group=new THREE.Group(); group.name='Harbor skyline'; scene.add(group)
  const box=new THREE.BoxGeometry(1,1,1)
  const dark=new THREE.MeshStandardMaterial({color:'#343951',roughness:.85})
  const plum=new THREE.MeshStandardMaterial({color:'#555067',roughness:.8})
  const mauve=new THREE.MeshStandardMaterial({color:'#7f6978',roughness:.8})
  const lights=new THREE.MeshBasicMaterial({color:'#ffcb8a'})
  const neon=new THREE.MeshBasicMaterial({color:'#ff796c'})
  const aqua=new THREE.MeshBasicMaterial({color:'#65d7c7'})
  const pale=new THREE.MeshBasicMaterial({color:'#ffe1a7'})
  const solid=(x:number,y:number,z:number,w:number,h:number,d:number,mat:THREE.Material)=>{const m=new THREE.Mesh(box,mat);m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);return m}
  // Ocean extends beyond the game quay and gives the sunset a place to land.
  const ocean=new THREE.Mesh(new THREE.PlaneGeometry(420,130),new THREE.MeshStandardMaterial({color:'#845d75',metalness:.42,roughness:.32}));ocean.rotation.x=-Math.PI/2;ocean.position.set(0,-.25,-104);group.add(ocean)
  const sun=new THREE.Mesh(new THREE.CircleGeometry(10,48),new THREE.MeshBasicMaterial({color:'#ffd0a1',fog:false}));sun.position.set(20,19,-151);group.add(sun)
  // Distinct stacked crowns and hundreds of warm windows, batched into two instanced meshes.
  const towers=[[-92,21,15,42],[-75,16,15,32],[-59,27,14,54],[-43,19,15,38],[-27,29,14,58],[-11,21,15,42],[6,33,16,66],[25,25,15,50],[43,31,16,62],[62,20,15,40],[80,27,15,54],[98,19,16,38]]
  const windows:THREE.Matrix4[]=[];const accents:THREE.Matrix4[]=[];const dummy=new THREE.Object3D()
  const place=(list:THREE.Matrix4[],x:number,y:number,z:number,w:number,h:number,d:number)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.set(w,h,d);dummy.updateMatrix();list.push(dummy.matrix.clone())}
  towers.forEach(([x,y,w,h],i)=>{const z=-104-(i%3)*5;solid(x,y,z,w,h,11,i%3===0?dark:i%3===1?plum:mauve);solid(x,h+.6,z,w*.8,1.2,9,dark);solid(x,h+2,z,w*.42,3,5,plum);if(i%3===0)solid(x,h+4.5,z,.25,5,.25,pale)
    for(let row=0;row<Math.floor((h-3)/2.4);row++)for(let col=0;col<Math.floor((w-2)/2);col++){if((row*7+col*11+i)%6===0)continue;place(windows,x-w/2+1.3+col*2,2+row*2.4,z+5.56,1.03,1.23,.08)}
    place(accents,x,h-1,z+5.6,w-.6,.17,.1);if(i%3===1){place(accents,x-w*.4,h*.5,z+5.6,.14,h*.8,.1);place(accents,x+w*.4,h*.5,z+5.6,.14,h*.8,.1)}
  })
  function batch(items:THREE.Matrix4[],material:THREE.Material){const m=new THREE.InstancedMesh(box,material,items.length);items.forEach((matrix,i)=>m.setMatrixAt(i,matrix));m.instanceMatrix.needsUpdate=true;group.add(m)}batch(windows,lights);batch(accents,neon)
  // The illuminated causeway makes a readable horizontal line across the bay.
  solid(0,3,-67,200,1.1,4,plum);solid(0,3.8,-65,200,.16,.2,pale)
  for(let x=-96;x<=96;x+=8){solid(x,5.4,-65,.18,4,.18,dark);solid(x,7.4,-65,.8,.14,.3,neon);solid(x,1,-67,.8,5,3,dark)}
  // Carnival wheel and boardwalk form a landmark on the right of the harbor.
  const wheel=new THREE.Group();wheel.position.set(68,17,-75);group.add(wheel)
  const ring=new THREE.Mesh(new THREE.TorusGeometry(13,.24,7,64),neon);wheel.add(ring)
  const hub=new THREE.Mesh(new THREE.SphereGeometry(.55,10,8),pale);wheel.add(hub)
  for(let i=0;i<16;i++){const a=i*Math.PI*2/16;const spoke=new THREE.Mesh(box,aqua);spoke.position.set(Math.sin(a)*6.5,Math.cos(a)*6.5,0);spoke.scale.set(.1,13,.1);spoke.rotation.z=-a;wheel.add(spoke);const car=new THREE.Mesh(box,pale);car.position.set(Math.sin(a)*13,Math.cos(a)*13,0);car.scale.set(1.05,1.1,.7);wheel.add(car)}
  const supportL=solid(64,8,-75,.3,18,.3,dark);supportL.rotation.z=-.44;const supportR=solid(72,8,-75,.3,18,.3,dark);supportR.rotation.z=.44
  // Pools of color on the water suggest reflections without expensive shaders.
  const reflection=new THREE.InstancedMesh(box,neon,44);for(let i=0;i<44;i++){dummy.position.set(-85+i*4,.005,-55-(i%5)*3);dummy.scale.set(1+(i%4),.02,.14);dummy.updateMatrix();reflection.setMatrixAt(i,dummy.matrix)}group.add(reflection)
  mergeStatic(group)
  return group
}
