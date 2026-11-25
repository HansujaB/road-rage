import * as THREE from 'three'
import { mergeStatic } from './mergeStatic'

/** Street-level layers: stone paving, palm canopies, neon and the lit quay. */
export function addWaterfront(scene:THREE.Scene) {
  const g=new THREE.Group();g.name='Waterfront detail';scene.add(g)
  const cube=new THREE.BoxGeometry(1,1,1), cyl=new THREE.CylinderGeometry(1,1,1,8)
  const concrete=new THREE.MeshStandardMaterial({color:'#b69d94',roughness:1})
  const stone=new THREE.MeshStandardMaterial({color:'#d4b7a1',roughness:1})
  const seam=new THREE.MeshBasicMaterial({color:'#867d82'})
  const coral=new THREE.MeshBasicMaterial({color:'#ff776a'})
  const aqua=new THREE.MeshBasicMaterial({color:'#80e3ce'})
  const warm=new THREE.MeshBasicMaterial({color:'#ffe0a2'})
  const trunk=new THREE.MeshStandardMaterial({color:'#856556',roughness:1})
  const leaf=new THREE.MeshStandardMaterial({color:'#376b59',roughness:.9,side:THREE.DoubleSide})
  const item=(x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material)=>{const v=new THREE.Mesh(cube,m);v.position.set(x,y,z);v.scale.set(w,h,d);g.add(v);return v}
  // Sidewalk ribbons, curb lines and subtle tile rhythm establish places to walk.
  item(0,.015,22.3,90,.04,2.2,concrete);item(0,.04,21.1,90,.09,.16,stone)
  item(0,.015,-15,90,.04,3,concrete);item(0,.04,-13.45,90,.09,.16,stone)
  item(28,.02,-3,4,.05,39,concrete);item(30,.06,-3,.12,.12,39,stone)
  const marks:THREE.Matrix4[]=[];const o=new THREE.Object3D()
  function mark(x:number,y:number,z:number,w:number,h:number,d:number){o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,0,0);o.updateMatrix();marks.push(o.matrix.clone())}
  for(let x=-44;x<=44;x+=2){mark(x,.045,22.3,.035,.012,2.2);mark(x,.045,-15,.035,.012,3)}
  for(let z=-20;z<=16;z+=2)mark(28,.05,z,4,.015,.035)
  const seams=new THREE.InstancedMesh(cube,seam,marks.length);marks.forEach((m,i)=>seams.setMatrixAt(i,m));g.add(seams)
  // Low walls, bollards and strips make the pier legible at pedestrian height.
  item(29.4,.28,-28,.24,.56,22,stone);item(44.6,.28,-27,.24,.56,20,stone)
  for(let z=-35;z<=-19;z+=3){item(29.4,.7,z,.25,1.4,.25,concrete);item(44.6,.7,z,.25,1.4,.25,concrete);item(29.4,1.05,z,.28,.14,.28,warm);item(44.6,1.05,z,.28,.14,.28,warm)}
  // Staggered reflections and lane markings break up the asphalt surface.
  for(let z=2;z<=18;z+=5){item(-34,.027,z,1.8,.02,.07,coral);item(23,.027,z,1.8,.02,.07,aqua)}
  for(let x=-38;x<=38;x+=5)item(x,.028,10,.9,.018,.055,seam)
  // Sculpted palms: segmented leaning trunks and tapered, curved frond fans.
  function palm(x:number,z:number,lean:number,height:number){
    for(let i=0;i<7;i++){const t=(i+.5)/7;const part=new THREE.Mesh(cyl,trunk);part.position.set(x+lean*t*t,t*height,z);part.scale.set(.29-t*.12,height/7+.06,.29-t*.12);part.rotation.z=-lean*t/height;g.add(part)}
    const topX=x+lean
    for(let i=0;i<9;i++){const a=i*Math.PI*2/9;const points:number[]=[];for(let j=0;j<=5;j++){const t=j/5;const r=t*3.4;const yy=height+Math.sin(t*Math.PI)*.65-t*1.15;const width=Math.sin(Math.PI*t)*.5;const px=topX+Math.sin(a)*r,pz=z+Math.cos(a)*r;points.push(px+Math.cos(a)*width,yy,pz-Math.sin(a)*width,px-Math.cos(a)*width,yy,pz+Math.sin(a)*width)}const idx:number[]=[];for(let j=0;j<5;j++){const k=j*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geom.setIndex(idx);geom.computeVertexNormals();g.add(new THREE.Mesh(geom,leaf))}
  }
  palm(-31,19,-1.2,8);palm(-9,21,.9,7.5);palm(22,20,-.8,8.5);palm(39,12,1,8);palm(27,-13,-1,8)
  // Neon trim and sidewalk fixtures are viewed as light, not emissive point lights.
  item(13,4.18,23.8,13.7,.12,.13,coral);item(13,3.15,23.75,13.7,.09,.13,warm)
  item(-17,4.18,28.35,7.4,.11,.13,coral)
  for(let x=7;x<20;x+=.7)item(x,3.25,23.75,.13,.13,.1,warm)
  mergeStatic(g)
  return g
}
