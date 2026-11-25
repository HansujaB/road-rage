import * as THREE from 'three'
import { mergeStatic } from './mergeStatic'

/** Original Ocean Beach Art Deco frontage, with individually varied silhouettes. */
export function addAvenue(scene:THREE.Scene){
 const g=new THREE.Group();g.name='Ocean Beach avenue';scene.add(g)
 const cube=new THREE.BoxGeometry(1,1,1)
 const colors=['#f0b5a2','#f4d2bc','#b7d9cd','#e6a8ad','#eed5ad','#becbd6']
 const shells=colors.map(color=>new THREE.MeshStandardMaterial({color,roughness:.88}))
 const trim=new THREE.MeshStandardMaterial({color:'#fff0d8',roughness:.8})
 const shadow=new THREE.MeshStandardMaterial({color:'#5a6272',roughness:.75})
 const glass=new THREE.MeshStandardMaterial({color:'#456d79',metalness:.1,roughness:.35,emissive:'#6a6757',emissiveIntensity:.15})
 const lit=new THREE.MeshBasicMaterial({color:'#ffdaa0'})
 const pink=new THREE.MeshBasicMaterial({color:'#ff8d82'})
 const mint=new THREE.MeshBasicMaterial({color:'#89e3d0'})
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material)=>{const v=new THREE.Mesh(cube,m);v.position.set(x,y,z);v.scale.set(w,h,d);g.add(v);return v}
 // West-to-east, hotels are compact and stepped, with generous visual gaps toward the terminal.
 const buildings=[[-41,13,9],[-31,16,9],[-21,12,9],[-11,18,9],[-1,14,9],[9,16,9]]
 buildings.forEach(([x,h,w],i)=>{
  const z=-32;const front=z+3.6;const shell=shells[i]
  box(x,h/2,z,w,h,7,shell)
  // Vertical pilasters and stepped central crown are hallmarks of the district.
  for(const dx of [-w/2+.35,w/2-.35]){box(x+dx,h/2,front,.42,h,.26,trim);box(x+dx,h*.55,front+.16,.09,h*.7,.1,i%2?mint:pink)}
  box(x,h+.18,z,w+.3,.36,7.3,trim);box(x,h+.8,z,w*.68,1.1,6,shell);box(x,h+1.42,z,w*.4,.2,5,trim)
  if(i%2===0){box(x,h+2.1,z,.36,1.5,.4,trim);box(x,h+3,z,.15,1,.15,pink)}
  // Ground floor shaded arcade and striped canvas awnings.
  box(x,1.6,front+.1,w-.9,2.6,.12,shadow);box(x,1.65,front+.2,w-1.4,2.05,.08,glass)
  box(x,3.2,front+.7,w-.7,.16,1.4,i%2?mint:pink)
  for(let a=-w/2+.6;a<w/2-.3;a+=1.15)box(x+a,3.18,front+1.4,.55,.18,.1,trim)
  box(x,3.55,front+.2,w-.8,.18,.3,trim)
  // Deep balconies, mullions and warm windows create depth at a distance.
  const floors=Math.floor((h-4)/2.8)
  for(let floor=0;floor<floors;floor++){const yy=5.1+floor*2.8
    for(let col=-1;col<=1;col++){const xx=x+col*2.45;box(xx,yy,front+.04,1.65,1.75,.12,glass);box(xx,yy+.15,front+.12,1.3,1.35,.04,(floor+col+i)%3===0?lit:glass);box(xx,yy,front+.17,.07,1.6,.04,trim);box(xx,yy-.05,front+.19,1.5,.07,.04,trim)}
    if((floor+i)%2===0){box(x,yy-.9,front+.45,w-.95,.14,.9,trim);box(x,yy-.42,front+.84,w-1,.08,.08,trim);for(let dx=-3;dx<=3;dx+=1.5)box(x+dx,yy-.65,front+.84,.06,.5,.06,trim)}
  }
  box(x,h-.5,front+.2,w-1,.12,.14,i%2?pink:mint)
 })
 mergeStatic(g);return g
}
