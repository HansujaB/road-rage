import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { addAvenue } from '../world/avenue'
import { addHarborSkyline } from '../world/harbor'
import { addWaterfront } from '../world/waterfront'
import { dressSouthShops } from '../world/south'
import { dressFerry } from '../world/ferry'
import { bakePaint, block, lettering, oval, rod, tube } from './road-art'
import { actorModel } from './road-models'
import { makeAsphalt } from './asphalt'
import { lastDistrictJunction, licenceRoad } from './routes'

const stone='#b69d94',trim='#f3e4c6',dark='#34424c',glass='#54757e'
function shop(g:T.Group,x:number,d:number,side:number,index:number){
  const colors=['#f0b5a2','#b7d9cd','#f4d2bc','#e6a8ad','#becbd6','#eed5ad']
  const wall=colors[index%colors.length],z=-d
  const h=[8.4,11.1,7.3,13.3,9.6][index%5]
  const width=7.8+(index%3)*.5
  const face=x-side*3.2
  block(g,wall,x,h/2,z,6.4,h,width)
  block(g,trim,x,h+.12,z,6.65,.24,width+.24)
  block(g,wall,x,h+.49,z,5,.54,width*.7)
  block(g,trim,x,h+.78,z,5.12,.14,width*.74)
  for(const offset of [-1,1]){
    block(g,trim,face-side*.10,h/2,z+offset*(width/2-.28),.26,h,.34)
    block(g,glass,face-side*.07,1.35,z+offset*1.44,.14,2.56,2.48)
  }
  for(let yy=4.2;yy<h-1;yy+=2.65){
    for(const dz of [-2.42,0,2.42]){
      block(g,glass,face-side*.09,yy,z+dz,.18,1.53,1.52)
      block(g,index%3===1?'#e5be91':trim,face-side*.20,yy-.77,z+dz,.24,.13,1.74)
      block(g,trim,face-side*.19,yy,z+dz,.08,1.52,.065)
    }
    if(Math.floor(yy)%2===0){
      block(g,trim,face-side*.52,yy-.88,z,.95,.16,width-.8)
      rod(g,dark,[face-side*.93,yy-.3,z-width*.43],[face-side*.93,yy-.3,z+width*.43],.045)
      for(let i=-2;i<=2;i++)tube(g,dark,face-side*.93,yy-.56,z+i*1.35,.026,.58)
    }
  }
  const accent=index%2?'#74beae':'#e58777'
  block(g,accent,face-side*.6,2.88,z,1.28,.18,width-.4)
  for(let at=-width*.4;at<width*.43;at+=1)block(g,trim,face-side*1.22,2.83,z+at,.085,.19,.50)
  if(index%2===0){
    tube(g,'#56535a',x,h+1.5,z+.8,.79,1.43)
    for(const boost of [-.43,.43])tube(g,'#7d7879',x,h+1.5+boost,z+.8,.806,.058)
  }
}
function streetLamp(g:T.Group,x:number,d:number,side:number){
  tube(g,dark,x,2.85,-d,.085,5.7)
  rod(g,dark,[x,5.63,-d],[x-side*1.55,5.94,-d],.07)
  block(g,dark,x-side*1.48,5.88,-d,.68,.14,.39)
  block(g,'#ffe0a2',x-side*1.48,5.80,-d,.55,.048,.32)
}
function teaCart(g:T.Group,x:number,d:number){
  const z=-d
  block(g,'#307f80',x,.91,z,1.15,.77,2.2)
  block(g,'#e2b48a',x,1.34,z,1.23,.12,2.28)
  for(const dz of [-.77,.77])for(const dx of [-.46,.46]){
    const wheel=tube(g,dark,x+dx,.37,z+dz,.30,.08);wheel.rotation.z=Math.PI/2
    tube(g,'#b89b78',x+dx,1.85,z+dz,.032,1.10)
  }
  block(g,'#de8d65',x,2.47,z,1.65,.16,2.7)
  for(let k=0;k<5;k++)block(g,trim,x,2.56,z-1.08+k*.53,1.65,.035,.24)
  oval(g,'#bfc2ac',x,1.55,z+.3,.22,.22,.22)
  rod(g,'#a3a99d',[x+.1,1.58,z+.3],[x+.31,1.70,z+.3],.045)
  for(let dx=0;dx<3;dx++)tube(g,'#d99e77',x-.27+dx*.17,1.45,z-.40,.055,.14)
}
function plant(g:T.Group,x:number,d:number){
  const z=-d
  tube(g,'#8c7362',x,1.9,z,.17,3.8)
  for(let j=0;j<5;j++){
    const angle=j*2.4
    oval(g,j%2?'#577f68':'#648b70',x+Math.cos(angle)*.76,3.6+(j%3)*.37,z+Math.sin(angle)*.76,1.44,1.28,1.34)
  }
}
function oldWaterfront(scene:T.Scene){
  // Orient the same waterfront along the extended northbound road. The shop
  // block is compressed longitudinally so both ends clear the new junctions.
  const south=new T.Scene()
  dressSouthShops(south)
  const shells=new T.Group();south.add(shells)
  for(const [x,w,h,z,color] of [[13,13,8,29,'#efdbba'],[28,11,7,29,'#cc9b87'],[-29,10,7,30,'#c08e80'],[-40,10,8,30,'#d5b299']] as const)
    block(shells,color,x,h/2,z,w,h,7)
  block(shells,'#dc8177',13,3.4,24.9,14,.25,2)
  lettering(shells,'TONIGHT • LAST SHOW','',13,3.05,23.82,10,.55,Math.PI,'#473b4b')
  const booth=new T.Group();booth.position.set(-12,0,31);south.add(booth)
  const fallback=new T.Group();booth.add(fallback)
  block(fallback,trim,0,2.1,0,8,4.2,5)
  block(fallback,'#714b55',0,4.3,0,8.6,.35,5.5)
  block(fallback,glass,0,2.45,-2.55,6.2,1.24,.15)
  bakePaint(fallback)
  lettering(booth,'VICE CITY FM','',0,3.7,-2.68,5.8,.8,Math.PI,'#d86f60')
  tube(booth,'#b8796b',-3.6,5.6,.8,.08,5.4)
  oval(booth,'#ffd264',-3.6,8.34,.8,.18,.18,.18)
  new GLTFLoader().load('/art/booth.glb',asset=>{booth.remove(fallback);booth.add(asset.scene)},undefined,()=>{})
  bakePaint(shells)
  const shopBlock=new T.Group();shopBlock.add(...[...south.children]);shopBlock.rotation.y=Math.PI/2
  shopBlock.scale.set(.5,.92,.71);shopBlock.position.z=-32
  scene.add(shopBlock)
  const water=new T.Scene();addWaterfront(water)
  const quay=new T.Group();quay.add(...[...water.children]);quay.rotation.y=Math.PI/2
  quay.scale.set(.50,.92,.71);quay.position.z=-32
  // Place the original quay on the west seafront. Its decorative center path
  // stays on the promenade rather than crossing the active road at grade.
  quay.position.x=-66;scene.add(quay)
  const harborScene=new T.Scene()
  addHarborSkyline(harborScene)
  const skyline=new T.Group();skyline.add(...[...harborScene.children]);skyline.rotation.y=Math.PI/2
  skyline.position.set(-8,0,-34);scene.add(skyline)
  const pier=new T.Group();scene.add(pier)
  block(pier,stone,-60,.06,-29,27,.32,9)
  for(let x=-72;x<-47;x+=3)for(const side of [-1,1]){
    tube(pier,'#8c776a',x,.65,-29+side*4.3,.13,1.25)
    tube(pier,'#ffdf99',x,1.32,-29+side*4.3,.15,.11)
  }
  const ferry=new T.Group();ferry.position.set(-71,.2,-18);ferry.rotation.y=Math.PI/2;scene.add(ferry)
  const hull=new T.Group();ferry.add(hull)
  block(hull,'#ee8b76',0,1,0,17,2,5);block(hull,trim,-1,2.6,0,9,1.6,4)
  block(hull,dark,-1,3.45,0,9.4,.15,4.3);block(hull,glass,-1,2.9,2.05,6,.8,.08)
  bakePaint(hull);dressFerry(ferry)
  new GLTFLoader().load('/art/ferry.glb',asset=>{hull.visible=false;ferry.add(asset.scene)},undefined,()=>{})
  lettering(ferry,'VICE CITY FERRY','',0,1.1,2.54,7,.6,0,'#d97769')
  return ferry
}
function districtBlock(sector:number){
  const street=new T.Group()
  const center=30
  // Individual curb stones leave the full width of each joining road clear.
  for(const road of [-36,0,36])for(const side of [-1,1]){
    block(street,stone,road+side*10.28,.05,-center,2.56,.22,42)
    for(let d=center-20;d<=center+20;d+=2)
      block(street,Math.round((d+1)/2)%2?'#b8a995':'#536066',road+side*9.02,.12,-d,.15,.24,1.98)
    streetLamp(street,road+side*9.68,center+side*12,side)
  }
  for(const road of [-36,0,36])for(let d=center-16;d<=center+16;d+=8){
    block(street,'#dbca9d',road,.012,-d,.12,.018,3.7)
  }
  // Reflective markers and broken parking-lane lines give the eye a nearby scale reference.
  for(const road of [-36,0,36])for(const side of [-1,1]){
    for(let d=center-18;d<=center+18;d+=4.5){
      block(street,'#bcb9ab',road+side*5.85,.007,-d,.105,.012,1.42)
      block(street,'#dbd0a9',road+side*5.85,.024,-d-.90,.14,.042,.15)
    }
  }
  for(const divider of [-18,18])for(const side of [-1,1])
    block(street,stone,divider,.05,-center+side*19.92,15.5,.22,2.15)
  for(let slot=0;slot<4;slot++){
    const d=center-14.8+slot*9.7
    if(sector>0){
      shop(street,18.3,d,1,sector*3+slot)
      if(sector%2 || slot<2)shop(street,-18.3,d,-1,sector*4+slot+2)
    }
    shop(street,52.1,d,1,sector*4+slot+1)
    if(sector%2===1 || slot===3)plant(street,-48.5,d)
  }
  teaCart(street,11,center+6)
  plant(street,10.8,center-12)
  plant(street,-25.65,center-7)
  return bakePaint(street)!
}

export function makeDistrict(scene:T.Scene){
  const ferry=oldWaterfront(scene)
  const street=new T.Group();scene.add(street)
  block(street,'#776f72',3,-.49,6-lastDistrictJunction/2,108,.72,lastDistrictJunction+40)
  street.add(makeAsphalt())
  // Each block has its own bounds for frustum culling; its copies share one baked mesh.
  const blocks=[0,1,2,3].map(districtBlock)
  for(let sector=0;sector<lastDistrictJunction/60;sector++){
    const style=sector===0?0:1+(sector-1)%3
    const row=blocks[style].clone()
    row.position.z=-sector*60
    scene.add(row)
  }
  for(let d=0;d<=lastDistrictJunction;d+=60)for(const median of [-18,18]){
    for(let x=median-6.75;x<=median+6.75;x+=4.5)for(const side of [-1,1])
      block(street,'#bcb9ab',x,.007,-d+side*5.85,1.42,.012,.105)
  }
  const hotels=addAvenue(scene)
  const hotelBlock=new T.Group();hotelBlock.add(hotels);hotels.position.set(16,0,32)
  hotelBlock.position.set(-17.6,0,-30);hotelBlock.rotation.y=Math.PI/2;hotelBlock.scale.set(.65,.91,.82);scene.add(hotelBlock)
  // Water's edge extends beyond the original district as the road network grows.
  block(street,'#617e88',-102,-.56,3-lastDistrictJunction/2,108,.26,lastDistrictJunction+71)
  for(let d=-12;d<lastDistrictJunction+13;d+=12){
    block(street,trim,-47.6,.46,-d,.22,.34,11.9)
    block(street,stone,-47.6,.57,-d,.40,1.13,.43)
  }
  lettering(street,'चाय • CHAI','WATERFRONT TEA HOUSE',13.8,3.62,-95,5.3,1.12,-Math.PI/2,'#b36752')
  lettering(street,'मोटर वर्क्स','MOTOR WORKS',-14.85,4.05,-(licenceRoad.workshop-2),5.55,1.2,Math.PI/2,'#35645e')
  lettering(street,'दवा • PHARMACY','OPEN 24 HOURS',-14.9,4.05,-200,5.3,1.16,Math.PI/2,'#457b71')
  const cab=actorModel('taxi','taxi-stand')
  cab.position.set(10.55,.13,-18);cab.rotation.y=.035;scene.add(cab)
  const parked=actorModel('auto','stand-auto')
  parked.position.set(-10.65,.14,-38);scene.add(parked)
  bakePaint(street)
  return ferry
}
