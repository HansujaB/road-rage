import { BoxGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, TorusGeometry, Vector3, type Object3D, type Scene } from 'three'
import { makeFigure } from '../characters/figurines'
import { playableFigure } from '../characters/playable'
import { HOME_BED } from './home-layout'
import { block, contact } from './road-art'
import type { DriveFrame } from './types'
import { homePartner, passengerSeat, type StagingFrame } from './campaign'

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

function place(rig:{g:Group},parent:Object3D,x:number,y:number,z:number,yaw:number,scale=1){
  if(rig.g.parent!==parent)parent.add(rig.g)
  rig.g.position.set(x,y,z)
  rig.g.rotation.set(0,yaw,0)
  rig.g.scale.setScalar(scale)
}

/** The playable lead uses the same rig in the apartment, in the street and at the wheel. */
export function createFriends(scene:Scene,room:Scene,player:Group) {
  const lucia=playableFigure('lucia')
  const jason=playableFigure('jason')
  const friend=makeFigure('rider','#7c96bc','#b78060')
  const restingPlace=new Group()
  restingPlace.position.set(HOME_BED.x,0,HOME_BED.z)
  restingPlace.rotation.y=HOME_BED.yaw
  room.add(restingPlace)
  lucia.g.name='Lucia Caminos'
  jason.g.name='Jason Duval'
  friend.g.name='Their injured friend'
  const key=carKey()
  jason.rightHand.add(key)
  const parcel=new Group()
  block(parcel,'#caa073',0,.08,0,.45,.24,.27)
  block(parcel,'#e4cfa2',0,.08,0,.073,.245,.275)
  lucia.g.add(parcel)
  const otherPalm = new Vector3()
  const papers=new Group()
  block(papers,'#608b79',0,-.054,0,.16,.23,.025)
  block(papers,'#f4dfa9',0,-.050,.018,.13,.18,.012)
  papers.rotation.y=.90
  jason.leftHand.add(papers)
  const shadows=new Map<typeof lucia,Group>()
  for(const hero of [lucia,jason]){
    const shadow=new Group();contact(shadow,.84,.55)
    hero.g.add(shadow);shadows.set(hero,shadow)
  }

  function placeFriends(f:DriveFrame,preview:boolean,s?:StagingFrame){
    const lead=(s?.lead ?? (f.mission%2===0?'lucia':'jason'))==='lucia'?lucia:jason
    const partner=lead===jason?lucia:jason
    const stage=s?.phase ?? 'driving'
    const inSeat=stage==='driving'||stage==='lesson'
    const sitting=inSeat?1:MathUtils.smoothstep(s?.seat ?? 0,0,.76)
    const swing=s?.walking ? Math.sin(s.time*11)*.52 : 0
    const doorReach=stage==='opening' && s ? .78*Math.sin(s.door*Math.PI*.85) : 0
    lead.pose(swing,sitting,true,doorReach)
    partner.pose(0,preview||s?.inside?0:1,false)
    key.visible=preview || (f.mission===1 && sitting<.1)
    parcel.visible=!preview && f.mission===2 && sitting<.15
    if(parcel.visible){
      lucia.carryParcel()
      lucia.leftHand.getWorldPosition(parcel.position)
      lucia.rightHand.getWorldPosition(otherPalm)
      lucia.g.worldToLocal(parcel.position.lerp(otherPalm,.5))
    }
    papers.visible=!preview && f.mission===4
    shadows.get(lead)!.visible=preview||sitting<.1
    shadows.get(partner)!.visible=preview||Boolean(s?.inside)
    friend.g.visible=!preview && f.mission===3
    if(preview){
      jason.pose(0,0,false);lucia.pose(0,0,false)
      place(lucia,scene,-38.46,.045,-38.70,.88,1.13)
      place(jason,scene,-38.1,.045,-39.93,.76,1.13)
      return
    }
    if(s?.inside){
      place(lead,room,s.x,.042+Math.abs(swing)*.045,s.z,s.yaw)
      place(partner,room,homePartner.x,.045,homePartner.z,1.18,homePartner.scale)
      if(friend.g.visible){
        // The far pillow is at (-.61, -.90) in the bed's own x/z frame.
        place(friend,restingPlace,-.61,.92,.46,0)
        friend.g.rotation.x=-1.40
      }
      return
    }
    if(friend.g.visible)place(friend,player,-.33,.02,.59,Math.PI,.78)
    place(partner,player,passengerSeat.x,.075,passengerSeat.z,Math.PI,passengerSeat.scale)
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
  }
  return { placeFriends, dispose(){lucia.dispose();jason.dispose()} }
}
