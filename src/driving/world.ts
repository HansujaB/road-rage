import * as T from 'three'
import type { DriveFrame } from './types'
import { actorModel } from './road-models'
import { createPlayerCar } from './player-car'
import { block, card } from './road-art'
import { makeDistrict } from './road-district'
import { makeMark } from './road-marks'
import { createFriends } from './friends'
import { addHomeFront, makeHome } from './home-art'
import { makeHomeGarden } from './home-garden'
import { HOME_WALLS } from './home-layout'
import type { StagingFrame } from './campaign'

function headlamps(car:T.Group){
  const beam=new T.Group()
  for(const side of [-1,1]){
    const light=card(beam,'headlamp-pool',side*.57,.042,-5.7,2.9,8.5,0,(c,w,h)=>{
      const grd=c.createLinearGradient(0,0,0,h)
      grd.addColorStop(0,'rgba(255,230,175,0)');grd.addColorStop(.76,'rgba(255,234,190,.33)')
      grd.addColorStop(1,'rgba(255,240,195,.52)')
      c.fillStyle=grd;c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w*.56,h);c.lineTo(w*.44,h);c.fill()
    })
    light.rotation.x=-Math.PI/2
    light.material.transparent=true;light.material.alphaTest=.015;light.material.depthWrite=false
  }
  car.add(beam);return beam
}
function skyDome(scene:T.Scene) {
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{horizon:{value:new T.Color('#ffc3a0')},zenith:{value:new T.Color('#77749d')}},
    vertexShader:'varying vec3 direction; void main(){direction=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 direction; uniform vec3 horizon; uniform vec3 zenith;
      void main(){float h=clamp(normalize(direction).y*1.9,0.,1.);gl_FragColor=vec4(mix(horizon,zenith,h),1.);
      #include <colorspace_fragment>
      }`
  })
  const sky=new T.Mesh(new T.SphereGeometry(290,32,16),material);scene.add(sky)
  return sky
}
function rainLayer(scene:T.Scene){
  const coords:number[]=[]
  for(let i=0;i<400;i++){
    const x=(i*131%373)/373*42-21,y=(i*83%199)/199*18,z=(i*179%397)/397*42-21
    coords.push(x,y,z,x+.08,y-.66,z+.07)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  const material=new T.LineBasicMaterial({color:'#e1e8e7',transparent:true,opacity:.48,depthWrite:false})
  const rain=new T.LineSegments(geo,material);scene.add(rain);return rain
}
export function createRoadWorld(canvas:HTMLCanvasElement){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5))
  const scene=new T.Scene()
  scene.background=new T.Color('#aa8090')
  const fog=new T.Fog('#c99393',55,160);scene.fog=fog
  const camera=new T.PerspectiveCamera(55,1,.13,320)
  const sky=skyDome(scene)
  const hemi=new T.HemisphereLight('#ffe0c4','#41546a',2.05);scene.add(hemi)
  const sun=new T.DirectionalLight('#ffba85',2.6);sun.position.set(-25,35,18);scene.add(sun)
  const ferry=makeDistrict(scene)
  addHomeFront(scene)
  const interior=new T.Scene()
  const updateFire=makeHome(interior)
  const setHomeWeather=makeHomeGarden(interior)
  const car=createPlayerCar()
  const player=car.root;scene.add(player)
  const friends=createFriends(scene,interior,player)
  const beams=headlamps(player)
  const indicators=new T.Group();player.add(indicators)
  block(indicators,'#ffb52b',-.72,.55,-2.28,.15,.055,.045)
  block(indicators,'#ffb52b',-.70,.76,2.31,.16,.052,.045)
  const rain=rainLayer(scene)
  const signalOff='#423d3e',signalColors={red:'#ff4e44',amber:'#ffbe4e',green:'#55e898'}
  const actors=new Map<string,{group:T.Group;kind:string}>()
  const models=new Map<string,T.Group>()
  const marks=new Map<string,T.Group>()
  const signalLamps:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>[]=[]
  let currentWidth=0,currentHeight=0,lastTime=0,lastPreview:boolean|undefined,lastMission=0,lastRain:boolean|undefined
  const cameraGoal=new T.Vector3(),lookGoal=new T.Vector3(),aim=new T.Vector3()
  let lastShot=''
  const markerBase=new T.Group()
  const ring=new T.Mesh(new T.RingGeometry(1.15,1.28,40),new T.MeshBasicMaterial({
    color:'#ffe0a4',transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide
  }))
  ring.rotation.x=-Math.PI/2
  markerBase.add(ring);scene.add(markerBase)
  function updateMarkers(f:DriveFrame){
    const present=new Set<string>()
    for(const mark of f.marks){
      const key=[mark.kind,mark.x,mark.d,mark.label,'heading' in mark?mark.heading:0].join('/')
      present.add(key)
      if(marks.has(key))continue
      const group=makeMark(mark);marks.set(key,group);scene.add(group)
      if(mark.kind==='signal')group.traverse(node=>{
        if(node instanceof T.Mesh && node.name.startsWith('signal-'))signalLamps.push(node as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>)
      })
    }
    for(const [key,group] of marks)if(!present.has(key)){
      group.traverse(node=>{
        if(!(node instanceof T.Mesh))return
        const slot=signalLamps.indexOf(node as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>)
        if(slot>=0){signalLamps.splice(slot,1);node.material.dispose()}
        if(node.geometry.hasAttribute('color'))node.geometry.dispose()
      })
      group.removeFromParent();marks.delete(key)
    }
    for(const lamp of signalLamps)lamp.material.color.set(lamp.name==='signal-'+f.signal?signalColors[f.signal]:signalOff)
  }
  function updateActors(f:DriveFrame,preview:boolean){
    const visible=new Set<string>()
    for(const a of f.actors){
      visible.add(a.id)
      let item=actors.get(a.id)
      if(!item||item.kind!==a.kind){
        item?.group.removeFromParent()
        const modelKey=a.kind==='officer'?a.id:a.kind==='car'?'car'+(a.id.length%3):a.kind
        let template=models.get(modelKey)
        if(!template){template=actorModel(a.kind,a.id);models.set(modelKey,template)}
        item={kind:a.kind,group:template.clone(true)};actors.set(a.id,item);scene.add(item.group)
      }
      item.group.position.set(a.x,.015,-a.d)
      item.group.rotation.y=a.kind==='officer'?Math.atan2(f.x-a.x,a.d-f.d):-a.heading+(['pedestrian','vendor'].includes(a.kind)?Math.PI:0)
      item.group.visible=!preview&&Math.hypot(a.x-f.x,a.d-f.d)<135
    }
    for(const [id,item]of actors)if(!visible.has(id)){
      item.group.removeFromParent();actors.delete(id)
    }
  }
  function render(f:DriveFrame,preview=false,stage?:StagingFrame,focus?:{x:number;d:number;height:number}){
    const width=canvas.clientWidth||window.innerWidth,height=canvas.clientHeight||window.innerHeight
    if(width!==currentWidth||height!==currentHeight){
      renderer.setSize(width,height,false);currentWidth=width;currentHeight=height
      camera.aspect=width/Math.max(1,height);camera.updateProjectionMatrix()
    }
    const portrait=camera.aspect<.9
    const wet=!preview&&f.rain
    if(lastRain!==wet){
      setHomeWeather(wet)
      fog.color.set(wet?'#899ba7':'#c99393');fog.near=wet?23:55;fog.far=wet?88:160
      sky.material.uniforms.horizon.value.set(wet?'#a6b5ba':'#ffc3a0')
      sky.material.uniforms.zenith.value.set(wet?'#657785':'#77749d')
      sun.intensity=wet?1.35:2.6;sun.color.set(wet?'#cdd9e2':'#ffba85')
      hemi.intensity=wet?1.45:2.05;lastRain=wet
    }
    const onFoot=stage && stage.phase!=='driving' && stage.phase!=='lesson' && !preview
    const inside=Boolean(onFoot && stage.inside)
    const cinematic=stage?.phase==='intro'
    const time=onFoot?stage.time:f.time
    const shot=focus?'focus'+[focus.x,focus.d,focus.height].join('/'):preview?'title':inside?(cinematic?'home-intro':'home'):onFoot?(cinematic?'street-intro':'street'):'drive'
    const roadPace = shot === 'drive' ? T.MathUtils.smoothstep(f.speed, 3.5, 11.1) : 0
    const dt=Math.max(0,time-lastTime)
    const snap=shot!==lastShot||preview!==lastPreview||f.mission!==lastMission||time<lastTime||camera.position.distanceTo(cameraGoal)>55
    lastShot=shot;lastPreview=preview;lastMission=f.mission;lastTime=time
    if(preview){
      // The waterfront portrait looks out over the original pier, city skyline
      // and observation wheel, putting the car on the unobstructed right side.
      player.position.set(-40.3,.012,-41)
      player.rotation.y=-.63
      cameraGoal.set(-34.8,portrait?2.8:2.05,-35.9)
      lookGoal.set(-41.7,portrait?1.16:1.28,portrait?-42.8:-39.7)
    }else if(inside && stage){
      if(cinematic){
        cameraGoal.set(1.12,1.62,4.58)
        lookGoal.set(portrait?-.08:-.47,1.06,1.10)
      }else{
        // Shorten the indoor follow shot near the front wall. Looking down and
        // sideways there keeps the lead visible beneath the ceiling.
        const cameraZ=Math.min(stage.z+4.65,HOME_WALLS.front-.25)
        const clearance=cameraZ-stage.z
        const close=1-T.MathUtils.smoothstep(clearance,.35,3.3)
        const sideStep=(1.8-stage.x*.62)*close
        const cameraX=T.MathUtils.clamp(stage.x*.79+sideStep,HOME_WALLS.left+.50,HOME_WALLS.right-.50)
        cameraGoal.set(cameraX,2.52+.36*close,cameraZ)
        const lookAhead=T.MathUtils.lerp(1.38,portrait?.16:.52,close)
        lookGoal.set(stage.x*(portrait?.98:.84),1.12,stage.z-lookAhead)
      }
    }else{
      player.position.set(f.x,.015,-f.d);player.rotation.y=-f.heading
      player.updateWorldMatrix(true,false)
      const sx=Math.sin(f.heading),cz=Math.cos(f.heading)
      if(onFoot && stage){
        if(cinematic){
          cameraGoal.set(stage.x+1.25,1.71,stage.z+3.02)
          lookGoal.set(stage.x-(portrait?.05:.62),.99,stage.z-.38)
        }else if(stage.phase==='opening' || stage.phase==='boarding'){
          cameraGoal.set(3.45,2.33,3.64)
          lookGoal.set(.50,.88,-.13)
        }else{
          // Keep the walking camera outside the porch wall as the player exits.
          const porch=stage.mission===1||stage.mission===3||stage.mission===5
          const back=porch?Math.min(stage.z+4.32,10.45):stage.z+4.32
          cameraGoal.set(stage.x+.91+(stage.z+4.32-back)*.55,portrait?3.09:2.82,back)
          lookGoal.set(stage.x,.86,stage.z-1.1)
        }
        player.localToWorld(cameraGoal);player.localToWorld(lookGoal)
      }else if(focus){
        // Approach from the driver's side of the object so the front of its sign reads correctly.
        const dx=f.x-focus.x,dz=focus.d-f.d
        const len=Math.hypot(dx,dz)
        const towardX=len>.2?dx/len:-sx,towardZ=len>.2?dz/len:cz
        cameraGoal.set(focus.x+towardX*4.2,focus.height+.48,-focus.d+towardZ*4.2)
        const shift=portrait?0:.70
        lookGoal.set(focus.x-shift*towardZ,focus.height-.32,-focus.d+shift*towardX)
      }else{
        // Drop closer to the road at driving speed so nearby markings pass in the foreground.
        const distance=(portrait?7.4:6.8)-roadPace*(portrait?1.6:2.15)
        cameraGoal.set(f.x-sx*distance,(portrait?4.8:3.9)-roadPace*(portrait?2:1.65),-f.d+cz*distance)
        const ahead=4.9+roadPace*3.6
        lookGoal.set(f.x+sx*ahead,1.13,-f.d-cz*ahead)
      }
    }
    car.setDoor(stage?.door??0)
    friends.placeFriends(f,preview,stage)
    // Keep both kerbs in view during the licence drive on tall phones.
    const kerbMargin=shot==='drive'&&f.mission===1?T.MathUtils.clamp((.70-camera.aspect)*55,0,18):0
    const targetFov=55+kerbMargin+roadPace*(portrait?12:17)
    const fov=T.MathUtils.lerp(camera.fov,targetFov,snap?1:1-Math.exp(-dt*5))
    if(Math.abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.position.lerp(cameraGoal,snap?1:1-Math.exp(-dt*10))
    aim.lerp(lookGoal,snap?1:1-Math.exp(-dt*13))
    camera.lookAt(aim);sky.position.copy(camera.position)
    rain.visible=wet
    rain.position.set(f.x,6-(f.time*8)%6,-f.d-5)
    beams.visible=f.lights&&!preview;indicators.visible=f.indicator&&!preview&&f.time%1<.5
    markerBase.visible=!preview&&!onFoot&&!focus&&f.mission!==5&&f.status==='driving'
    markerBase.position.set(f.target.x,.068,-f.target.d)
    markerBase.scale.setScalar(1+.045*Math.sin(f.time*2.9))
    ferry.position.y=.20+Math.sin(f.time*.73)*.055
    updateMarkers(f);updateActors(f,preview)
    if(inside)updateFire(time)
    renderer.render(inside?interior:scene,camera)
  }
  return {render,dispose(){
    car.dispose()
    friends.dispose()
    const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>()
    for(const root of [scene,interior,...models.values()])root.traverse(node=>{
      if(node instanceof T.Mesh || node instanceof T.LineSegments){
        geometries.add(node.geometry)
        for(const m of Array.isArray(node.material)?node.material:[node.material])materials.add(m)
      }
    })
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose()
  }}
}
