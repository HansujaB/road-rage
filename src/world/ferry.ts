import * as THREE from 'three'

/** Painted ferry rail, lifebuoys and running lights, retained when the GLB loads. */
export function dressFerry(g:THREE.Object3D){
 const detail=new THREE.Group();detail.name='ferryDetail';g.add(detail)
 const cube=new THREE.BoxGeometry(1,1,1)
 const chrome=new THREE.MeshStandardMaterial({color:'#e8d8c2',metalness:.25,roughness:.45})
 const red=new THREE.MeshBasicMaterial({color:'#ff6a59'})
 const light=new THREE.MeshBasicMaterial({color:'#fff0bd'})
 const teal=new THREE.MeshBasicMaterial({color:'#75e6d4'})
 const add=(x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material)=>{const v=new THREE.Mesh(cube,m);v.position.set(x,y,z);v.scale.set(w,h,d);detail.add(v)}
 for(const z of [-2.1,2.1]){add(0,3.55,z,10,.09,.09,chrome);for(let x=-4.5;x<=4.5;x+=1.5)add(x,3.25,z,.08,.6,.08,chrome)}
 for(const x of [-3,0,3]){const ring=new THREE.Mesh(new THREE.TorusGeometry(.3,.07,6,16),red);ring.position.set(x,1.6,2.54);detail.add(ring)}
 for(const x of [-4,3])add(x,3.75,0,.35,.35,.35,light)
 add(-1,2.35,2.08,7,.12,.08,teal)
}
