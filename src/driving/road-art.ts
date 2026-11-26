import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const materials = new Map<string, T.MeshStandardMaterial>()
const box = new T.BoxGeometry(1,1,1)
const cylinder = new T.CylinderGeometry(1,1,1,14)
const ball = new T.SphereGeometry(1,12,8)

export function paint(color: string) {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({color, roughness:.76}))
  return materials.get(color)!
}
export function piece(parent:T.Object3D, geometry:T.BufferGeometry, color:string, x:number,y:number,z:number,w:number,h:number,d:number) {
  const mesh = new T.Mesh(geometry, paint(color))
  mesh.position.set(x,y,z)
  mesh.scale.set(w,h,d)
  parent.add(mesh)
  return mesh
}
export function block(parent:T.Object3D, color:string, x:number,y:number,z:number,w:number,h:number,d:number) {
  return piece(parent,box,color,x,y,z,w,h,d)
}
export function tube(parent:T.Object3D, color:string, x:number,y:number,z:number,r:number,h:number) {
  return piece(parent,cylinder,color,x,y,z,r,h,r)
}
export function oval(parent:T.Object3D, color:string, x:number,y:number,z:number,w:number,h:number,d:number) {
  return piece(parent,ball,color,x,y,z,w,h,d)
}
export function rod(parent:T.Object3D,color:string,a:number[],b:number[],r:number) {
  const start=new T.Vector3(...a),end=new T.Vector3(...b)
  const delta=end.clone().sub(start)
  const mesh=tube(parent,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,delta.length())
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize())
  return mesh
}

// Bake painted miniatures to one draw; lettering and moving parts remain independent.
const enamel = new T.MeshStandardMaterial({vertexColors:true, roughness:.64})
export function bakePaint(group:T.Group) {
  group.updateWorldMatrix(true,true)
  const inverse = group.matrixWorld.clone().invert()
  const pieces:T.BufferGeometry[]=[]
  const originals:T.Mesh[]=[]
  group.traverse(child=>{
    if (!(child instanceof T.Mesh) || child instanceof T.InstancedMesh || ![...materials.values()].includes(child.material)) return
    const geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone()
    geo.applyMatrix4(inverse.clone().multiply(child.matrixWorld))
    for(const key of Object.keys(geo.attributes)) if(key!=='normal' && key!=='position') geo.deleteAttribute(key)
    const colors=new Float32Array(geo.getAttribute('position').count*3)
    for(let at=0;at<colors.length;at+=3) child.material.color.toArray(colors,at)
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
    pieces.push(geo)
    originals.push(child)
  })
  if(!pieces.length) return
  const geo=mergeGeometries(pieces)!
  for(const original of originals) original.removeFromParent()
  pieces.forEach(p=>p.dispose())
  const shape=new T.Mesh(geo,enamel)
  group.add(shape)
  return shape
}

const placards = new Map<string,T.MeshBasicMaterial>()
const plane=new T.PlaneGeometry(1,1)
export function card(parent:T.Object3D,key:string,x:number,y:number,z:number,w:number,h:number,yaw:number,draw:(c:CanvasRenderingContext2D,w:number,h:number)=>void) {
  let material=placards.get(key)
  if(!material) {
    const canvas=document.createElement('canvas')
    const ratio=w/h
    canvas.width=Math.max(32,Math.round(384*Math.min(1,ratio)))
    canvas.height=Math.max(32,Math.round(384*Math.min(1,1/ratio)))
    draw(canvas.getContext('2d')!,canvas.width,canvas.height)
    const texture=new T.CanvasTexture(canvas)
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=4
    material=new T.MeshBasicMaterial({map:texture,alphaTest:.4,side:T.DoubleSide})
    placards.set(key,material)
  }
  const mesh=new T.Mesh(plane,material)
  mesh.scale.set(w,h,1);mesh.position.set(x,y,z);mesh.rotation.y=yaw
  parent.add(mesh)
  return mesh
}
export function lettering(parent:T.Object3D,text:string,sub:string,x:number,y:number,z:number,w:number,h:number,yaw:number,bg='#246c67',fg='#fff3cf') {
  return card(parent,bg+fg+text+sub,x,y,z,w,h,yaw,(c,cw,ch)=>{
    c.fillStyle=bg;c.fillRect(0,0,cw,ch)
    c.strokeStyle=fg;c.lineWidth=2;c.strokeRect(4,4,cw-8,ch-8)
    c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle'
    c.font='bold '+ch*(sub?.46:.6)+'px "Nirmala UI", Arial, sans-serif'
    c.fillText(text,cw/2,ch*(sub?.37:.52),cw*.91)
    if(sub){c.font='bold '+ch*.24+'px Arial, sans-serif';c.fillText(sub,cw/2,ch*.76,cw*.92)}
  })
}
export function contact(group:T.Group, width:number, length:number) {
  const mesh=card(group,'contact-shadow',0,.025,0,width,length,0,(c,w,h)=>{
    c.scale(w,h)
    const gradient=c.createRadialGradient(.5,.5,.04,.5,.5,.5)
    gradient.addColorStop(0,'rgba(26,23,32,.78)');gradient.addColorStop(.62,'rgba(26,23,32,.48)')
    gradient.addColorStop(1,'rgba(26,23,32,0)');c.fillStyle=gradient;c.fillRect(0,0,1,1)
  })
  mesh.material.transparent=true;mesh.material.alphaTest=.015;mesh.material.depthWrite=false
  mesh.rotation.x=-Math.PI/2
}
