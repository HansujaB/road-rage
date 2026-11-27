import { BoxGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, TorusGeometry, type Object3D, type Scene } from 'three'
import { makeFigure } from '../characters/figurines'
import { HOME_BED } from './home-layout'
import { block, contact } from './road-art'
import type { DriveFrame } from './types'
import type { StagingFrame } from './campaign'

type Rig = ReturnType<typeof makeFigure>

function carKey() {
  const key = new Group()
  const steel = new MeshStandardMaterial({ color: '#f2e5bc', metalness: .45, roughness: .35 })
  key.add(new Mesh(new TorusGeometry(.034, .008, 6, 16), steel))
  const blade = new Mesh(new BoxGeometry(.018, .080, .012), steel)
  blade.position.y = -.065
  key.add(blade)
  const fob = new Mesh(new BoxGeometry(.053, .065, .026), new MeshStandardMaterial({ color: '#226d68' }))
  fob.position.set(.033, -.035, .008)
  key.add(fob)
  return key
}

function place(rig:Rig,parent:Object3D,x:number,y:number,z:number,yaw:number,scale=1){
  if(rig.g.parent!==parent)parent.add(rig.g)
  rig.g.position.set(x,y,z)
  rig.g.rotation.set(0,yaw,0)
  rig.g.scale.setScalar(scale)
}

function pose(rig:Rig,swing:number,seated:number,driver:boolean){
  rig.body.rotation.set(-.11*seated,0,0)
  rig.left.rotation.x = swing*(1-seated)-1.35*seated
  rig.right.rotation.x = -swing*(1-seated)-1.35*seated
  rig.arms[0].rotation.set(-swing*.68*(1-seated)-(driver?.96:.52)*seated,0,-.04)
  rig.arms[1].rotation.set(swing*.68*(1-seated)-(driver?.96:.57)*seated,0,.04)
}

/** The playable lead uses the same rig in the apartment, in the street and at the wheel. */
export function createFriends(scene:Scene,room:Scene,player:Group) {
  const lucia=makeFigure('lucia','#d02c70','#bf896a')
  const jason=makeFigure('jason','#f3e4c6','#d89972')
  const friend=makeFigure('rider','#7c96bc','#b78060')
  const restingPlace=new Group()
  restingPlace.position.set(HOME_BED.x,0,HOME_BED.z)
  restingPlace.rotation.y=HOME_BED.yaw
  room.add(restingPlace)
  lucia.g.name='Lucia Caminos'
  jason.g.name='Jason Duval'
  friend.g.name='Their injured friend'
  const key=carKey()
  key.position.set(.072,-.405,.061);jason.arms[1].add(key)
  const parcel=new Group()
  block(parcel,'#caa073',0,.76,.18,.45,.27,.27)
  block(parcel,'#e4cfa2',0,.764,.18,.073,.28,.279)
  lucia.g.add(parcel)
  const papers=new Group()
  block(papers,'#608b79',-.27,.70,.13,.20,.29,.032).rotation.z=.18
  block(papers,'#f4dfa9',-.27,.70,.153,.16,.22,.014).rotation.z=.18
  jason.g.add(papers)
  const shadows=new Map<Rig,Group>()
  for(const hero of [lucia,jason]){
    const shadow=new Group();contact(shadow,.84,.55)
    hero.g.add(shadow);shadows.set(hero,shadow)
  }

  return (f:DriveFrame,preview:boolean,s?:StagingFrame)=>{
    const lead=(s?.lead ?? (f.mission%2===0?'lucia':'jason'))==='lucia'?lucia:jason
    const partner=lead===jason?lucia:jason
    const stage=s?.phase ?? 'driving'
    const inSeat=stage==='driving'||stage==='lesson'
    const sitting=inSeat?1:MathUtils.smoothstep(s?.seat ?? 0,0,.76)
    const swing=s?.walking ? Math.sin(s.time*11)*.52 : 0
    pose(lead,swing,sitting,true)
    pose(partner,0,preview||s?.inside?0:1,false)
    key.visible=preview || (f.mission===1 && sitting<.1)
    parcel.visible=!preview && f.mission===2 && sitting<.15
    papers.visible=!preview && f.mission===4
    shadows.get(lead)!.visible=preview||sitting<.1
    shadows.get(partner)!.visible=preview||Boolean(s?.inside)
    friend.g.visible=!preview && f.mission===3
    if(preview){
      pose(jason,0,0,false);pose(lucia,0,0,false)
      jason.arms[1].rotation.x=-1.06
      place(lucia,scene,-38.46,.045,-38.70,.88,1.13)
      place(jason,scene,-38.1,.045,-39.93,.76,1.13)
      return
    }
    if(s?.inside){
      place(lead,room,s.x,.042+Math.abs(swing)*.045,s.z,s.yaw)
      place(partner,room,-3.38,.045,-.45,1.18)
      if(friend.g.visible){
        // The far pillow is at (-.61, -.90) in the bed's own x/z frame.
        place(friend,restingPlace,-.61,.92,.46,0)
        friend.g.rotation.x=-1.40
      }
      return
    }
    if(friend.g.visible)place(friend,player,-.33,.02,.59,Math.PI,.78)
    place(partner,player,-.37,.075,-.19,Math.PI,.79)
    if(!s||inSeat){
      place(lead,player,.37,.072,-.18,Math.PI,.81)
      return
    }
    // Avoid the open trailing edge: approach the opening from behind it before
    // rotating the hips forward and lowering onto the right-hand seat.
    const approach=MathUtils.smoothstep(s.seat,0,.28)
    const x=MathUtils.lerp(MathUtils.lerp(s.x,1.17,approach),.37,sitting)
    const z=MathUtils.lerp(MathUtils.lerp(s.z,.11,approach),-.18,sitting)
    const yaw=s.seat>0 ? -Math.PI/2 - sitting*Math.PI/2 : s.yaw
    place(lead,player,x,.035 + Math.sin(s.seat*Math.PI)*.15 + sitting*.037 + Math.abs(swing)*.045,z,yaw,1-.19*sitting)
    if(stage==='opening')lead.arms[0].rotation.x=-.78*Math.sin(s.door*Math.PI*.85)
  }
}
