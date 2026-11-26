import * as T from 'three'
import type { DriveFrame } from './types'
import { actorModel, hatchback } from './road-models'
import { block, card } from './road-art'
import { makeDistrict } from './road-district'
import { makeMark } from './road-marks'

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
  const player=hatchback();scene.add(player)
  const beams=headlamps(player)
  const indicators=new T.Group();player.add(indicators)
  for(const z of [-1.89,1.68])block(indicators,'#ffb52b',-.785,.77,z,.16,.10,.08)
  const rain=rainLayer(scene)
  const signalOff='#423d3e',signalColors={red:'#ff4e44',amber:'#ffbe4e',green:'#55e898'}
  const actors=new Map<string,{group:T.Group;kind:string}>()
  const models=new Map<string,T.Group>()
  const marks=new Map<string,T.Group>()
  const signalLamps:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>[]=[]
  let currentWidth=0,currentHeight=0,lastTime=0,lastPreview:boolean|undefined,lastMission=0,lastRain:boolean|undefined
  const cameraGoal=new T.Vector3(),lookGoal=new T.Vector3(),aim=new T.Vector3()
  const markerBase=new T.Group()
  const ring=new T.Mesh(new T.RingGeometry(1.15,1.28,40),new T.MeshBasicMaterial({
    color:'#ffe0a4',transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide
  }))
  ring.rotation.x=-Math.PI/2
  markerBase.add(ring);scene.add(markerBase)
  function updateMarkers(f:DriveFrame){
    const present=new Set<string>()
    for(const mark of f.marks){
      const key=[mark.kind,mark.x,mark.d,mark.label].join('/')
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
        const modelKey=a.kind==='car'?'car'+(a.id.length%3):a.kind
        let template=models.get(modelKey)
        if(!template){template=actorModel(a.kind,a.id);models.set(modelKey,template)}
        item={kind:a.kind,group:template.clone(true)};actors.set(a.id,item);scene.add(item.group)
      }
      item.group.position.set(a.x,.015,-a.d)
      item.group.rotation.y=-a.heading+(['pedestrian','vendor','officer'].includes(a.kind)?Math.PI:0)
      item.group.visible=!preview&&Math.hypot(a.x-f.x,a.d-f.d)<135
    }
    for(const [id,item]of actors)if(!visible.has(id)){
      item.group.removeFromParent();actors.delete(id)
    }
  }
  function render(f:DriveFrame,preview=false){
    const width=canvas.clientWidth||window.innerWidth,height=canvas.clientHeight||window.innerHeight
    if(width!==currentWidth||height!==currentHeight){
      renderer.setSize(width,height,false);currentWidth=width;currentHeight=height
      camera.aspect=width/Math.max(1,height);camera.updateProjectionMatrix()
    }
    const portrait=camera.aspect<.9
    const wet=!preview&&f.rain
    if(lastRain!==wet){
      fog.color.set(wet?'#899ba7':'#c99393');fog.near=wet?23:55;fog.far=wet?88:160
      sky.material.uniforms.horizon.value.set(wet?'#a6b5ba':'#ffc3a0')
      sky.material.uniforms.zenith.value.set(wet?'#657785':'#77749d')
      sun.intensity=wet?1.35:2.6;sun.color.set(wet?'#cdd9e2':'#ffba85')
      hemi.intensity=wet?1.45:2.05;lastRain=wet
    }
    const dt=Math.max(0,Math.min(.12,f.time-lastTime))
    const snap=preview!==lastPreview || f.mission!==lastMission || f.time<lastTime || camera.position.distanceTo(cameraGoal)>55
    lastPreview=preview;lastMission=f.mission;lastTime=f.time
    if(preview){
      // The waterfront portrait looks out over the original pier, city skyline
      // and observation wheel, putting the car on the unobstructed right side.
      player.position.set(-40.3,.012,-41)
      player.rotation.y=-.63
      cameraGoal.set(-34.8,portrait?2.8:2.05,-35.9)
      lookGoal.set(-41.7,portrait?1.16:1.28,portrait?-42.8:-39.7)
    }else{
      player.position.set(f.x,.015,-f.d);player.rotation.y=-f.heading
      const sx=Math.sin(f.heading),cz=Math.cos(f.heading)
      const distance=(portrait?7.4:6.8)+Math.min(1.55,Math.abs(f.speed)*.065)
      cameraGoal.set(f.x-sx*distance,portrait?4.8:3.9,-f.d+cz*distance)
      lookGoal.set(f.x+sx*4.9,1.13,-f.d-cz*4.9)
    }
    camera.position.lerp(cameraGoal,snap?1:1-Math.exp(-dt*10))
    aim.lerp(lookGoal,snap?1:1-Math.exp(-dt*13))
    camera.lookAt(aim);sky.position.copy(camera.position)
    rain.visible=wet
    rain.position.set(f.x,6-(f.time*8)%6,-f.d-5)
    beams.visible=f.lights&&!preview;indicators.visible=f.indicator&&!preview&&f.time%1<.5
    markerBase.visible=!preview&&f.mission!==5&&f.status==='driving'
    markerBase.position.set(f.target.x,.068,-f.target.d)
    markerBase.scale.setScalar(1+.045*Math.sin(f.time*2.9))
    ferry.position.y=.20+Math.sin(f.time*.73)*.055
    updateMarkers(f);updateActors(f,preview)
    renderer.render(scene,camera)
  }
  return {render,dispose(){
    const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>()
    for(const root of [scene,...models.values()])root.traverse(node=>{
      if(node instanceof T.Mesh || node instanceof T.LineSegments){
        geometries.add(node.geometry)
        for(const m of Array.isArray(node.material)?node.material:[node.material])materials.add(m)
      }
    })
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose()
  }}
}
