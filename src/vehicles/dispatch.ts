import { CatmullRomCurve3, Group, Object3D, Scene, Vector3 } from 'three'
import { buildTaxi } from './taxi'

export function createCabFleet(scene:Scene, model:Object3D|null) {
  const source=model ?? buildTaxi()
  const cabs=[-17,14].map((x,index)=>{
    const cab=new Group()
    cab.add(source.clone(true))
    scene.add(cab)
    const z=index===0?-9.2:-10.8
    const path=new CatmullRomCurve3([
      [x,0,z],[x+5,0,z],[24,0,z],[29,0,-12],[31,0,-16],
      [35,0,-17.3],[41,0,-16],[43,0,-12],[38,0,-6.5],
      [21,0,-5.2],[x-5,0,-5.2],[x-7,0,-7.9],[x-4,0,z],[x,0,z]
    ].map(([px,py,pz])=>new Vector3(px,py,pz)))
    const wheels:Object3D[]=[]
    cab.traverse(node=>{if(/^wheel(?:_?\d+)?$/.test(node.name)) wheels.push(node)})
    cab.position.copy(path.getPoint(0))
    return {cab,path,wheels,distance:0,length:path.getLength(),rolling:false}
  })
  const position=new Vector3(),tangent=new Vector3()
  return {
    depart(stand:'A'|'B') { cabs[stand==='A'?0:1].rolling=true },
    reset(){
      for(const car of cabs){
        car.distance=0;car.rolling=false
        car.cab.position.copy(car.path.getPoint(0));car.cab.rotation.y=0
      }
    },
    update(dt:number){
      for(const car of cabs){
        if(!car.rolling) continue
        const traveled=Math.min(car.length-car.distance,dt*7.2)
        car.distance+=traveled
        const t=car.distance/car.length
        car.path.getPointAt(t,position);car.path.getTangentAt(t,tangent)
        car.cab.position.copy(position)
        car.cab.rotation.y=Math.atan2(-tangent.z,tangent.x)
        for(const wheel of car.wheels)wheel.rotation.z-=traveled/.36
        if(t>=1){car.distance=0;car.rolling=false}
      }
    }
  }
}
