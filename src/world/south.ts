import * as THREE from 'three'
import { mergeStatic } from './mergeStatic'

/** Street-facing Ocean Beach shops and cinema, layered over the collision shells. */
export function dressSouthShops(scene:THREE.Scene){
 const g=new THREE.Group();g.name='South storefronts';scene.add(g)
 const cube=new THREE.BoxGeometry(1,1,1)
 const cream=new THREE.MeshStandardMaterial({color:'#ffe6cf',roughness:.75})
 const mint=new THREE.MeshStandardMaterial({color:'#a1d6ca',roughness:.8})
 const peach=new THREE.MeshStandardMaterial({color:'#efad9c',roughness:.8})
 const coral=new THREE.MeshStandardMaterial({color:'#df766d',roughness:.8})
 const shadow=new THREE.MeshStandardMaterial({color:'#3c5663',roughness:.55})
 const glass=new THREE.MeshStandardMaterial({color:'#6a9097',roughness:.3,metalness:.1})
 const light=new THREE.MeshBasicMaterial({color:'#ffdda1'})
 const neon=new THREE.MeshBasicMaterial({color:'#ff8a83'})
 const aqua=new THREE.MeshBasicMaterial({color:'#86dfcf'})
 const sign=(name:string,x:number,y:number,z:number,w:number)=>{const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const c=canvas.getContext('2d')!;c.fillStyle='#435c68';c.fillRect(0,0,512,96);c.fillStyle='#ffe7c7';c.font='bold 50px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(name,256,49,490);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const p=new THREE.Mesh(new THREE.PlaneGeometry(w,.65),new THREE.MeshBasicMaterial({map:texture}));p.rotation.y=Math.PI;p.position.set(x,y,z);g.add(p)}
 const b=(x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material)=>{const mesh=new THREE.Mesh(cube,m);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);g.add(mesh)}
 function shop(x:number,z:number,w:number,h:number,index:number){const face=z-3.6;const field=index===0?peach:index===1?mint:cream
  // Full-height framing covers the previously blank shell, while recessed glazing catches light.
  b(x,h/2,face,w-.3,h-.3,.16,field)
  for(const dx of [-w/2+.38,w/2-.38]){b(x+dx,h/2,face-.15,.48,h,.3,cream);b(x+dx,h/2,face-.32,.09,h*.8,.05,index%2?neon:aqua)}
  b(x,h+.3,face,w+.4,.25,.5,cream);b(x,h+.85,face,w*.6,.85,.3,field);b(x,h+1.35,face,w*.35,.18,.4,cream)
  for(let dx=-w/2+1.35;dx<w/2-1;dx+=2.3){
   b(x+dx,h-1.65,face-.2,1.5,1.9,.14,shadow);b(x+dx,h-1.65,face-.3,1.18,1.55,.08,glass);b(x+dx,h-1.65,face-.36,.07,1.55,.05,cream);b(x+dx,h-1.65,face-.36,1.18,.07,.05,cream)
   b(x+dx,1.48,face-.18,1.8,2.7,.15,shadow);b(x+dx,1.55,face-.28,1.5,2.2,.06,glass);b(x+dx,1.55,face-.33,.07,2.2,.04,cream)
  }
  b(x,3.25,face-.55,w-.4,.16,1, index%2?coral:mint);for(let dx=-w/2+.4;dx<w/2;dx+=1)b(x+dx,3.2,face-1.05,.48,.14,.08,cream)
  b(x,4.25,face-.2,w-.9,.1,.15,index%2?neon:aqua)
 }
 shop(-40,30,10,8,0);shop(-29,30,10,7,1);shop(28,29,11,7,2)
 sign('NIGHT MARKET',-40,3.85,26.03,8.5);sign('BAIT & BLOOM',-29,3.85,26.03,8.5);sign('SEA GLASS',28,3.85,25.03,9)
 // Cinema receives broad façade panels, vertical fins, poster frames and a glowing marquee.
 const x=13,face=25.38
 b(x,6.2,face,12.3,3.2,.16,mint)
 for(const dx of [-5.5,-4.5,4.5,5.5])b(x+dx,6.2,face-.15,.22,3.2,.2,cream)
 for(const dx of [-2.8,0,2.8]){b(x+dx,6.3,face-.14,1.8,2,.12,shadow);b(x+dx,6.3,face-.24,1.48,1.7,.08,glass);b(x+dx,6.3,face-.31,.07,1.7,.05,cream)}
 for(const dx of [-4.4,4.4]){b(x+dx,1.65,face-.16,2,2.8,.15,cream);b(x+dx,1.65,face-.28,1.68,2.5,.08,dx<0?coral:mint);b(x+dx,2.15,face-.34,1.25,.12,.05,light)}
 sign('LEONIDA CINEMA',13,4.3,25.0,10)
 b(x,3.35,23.72,14,.2,.15,neon);b(x,3.05,23.7,14,.08,.12,light)
 mergeStatic(g);return g
}
