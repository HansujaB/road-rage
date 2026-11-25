import * as THREE from 'three'
import { addHarborSkyline } from './harbor'
import { addWaterfront } from './waterfront'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { anchors, type Obstacle, type WorldEffect, type WorldFrame } from '../contracts'

// Original, meter-scaled Brine Bay scenery. Collision proxies are independent of visual meshes.
export async function createWorld(scene: THREE.Scene, onProgress?: (fraction: number) => void) {
  const obstacles: Obstacle[] = []
  const loader = new GLTFLoader()
  // Scenery has a procedural fallback so a failed decorative download cannot block play.
  const [boothAsset, taxiAsset] = await Promise.all(['booth', 'taxi'].map(name => loader.loadAsync(`/art/${name}.glb`).then(gltf => gltf.scene).catch(() => null)))
  onProgress?.(.5)
  const mat = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: .82, ...extra })
  const M = { road: mat('#273746'), sidewalk: mat('#827d80'), cream: mat('#f3e4c6'), coral: mat('#f26658'), teal: mat('#38a99e'), yellow: mat('#ffd264', {emissive:'#7a4610', emissiveIntensity:.22}), dark: mat('#283544'), glass: mat('#55818a', {metalness:.1, roughness:.25}), white: mat('#fff2cf'), roof: mat('#714b55'), water: mat('#487b87', {metalness:.2, roughness:.35}), foliage: mat('#446c5c'), trunk: mat('#7d6252'), black: mat('#182833') }
  const boxGeo = new THREE.BoxGeometry(1,1,1), sphereGeo = new THREE.SphereGeometry(1, 10, 7), cylGeo = new THREE.CylinderGeometry(1,1,1,10)
  function box(parent: THREE.Object3D, x:number,y:number,z:number,w:number,h:number,d:number, material:THREE.Material, rotation=0) { const m=new THREE.Mesh(boxGeo,material); m.position.set(x,y,z); m.scale.set(w,h,d); m.rotation.y=rotation; m.castShadow=true; m.receiveShadow=true; parent.add(m); return m }
  function ball(parent:THREE.Object3D,x:number,y:number,z:number,r:number,material:THREE.Material){ const m=new THREE.Mesh(sphereGeo,material);m.position.set(x,y,z);m.scale.setScalar(r);m.castShadow=true;parent.add(m);return m }
  function column(parent:THREE.Object3D,x:number,y:number,z:number,r:number,h:number,material:THREE.Material){const m=new THREE.Mesh(cylGeo,material);m.position.set(x,y,z);m.scale.set(r,h,r);m.castShadow=true;parent.add(m);return m}
  function solid(x:number,z:number,w:number,d:number,h:number){obstacles.push({x,z,width:w,depth:d,height:h})}
  function label(parent:THREE.Object3D,text:string,x:number,y:number,z:number,w:number,h:number,bg:string,fg='#fff4df', rotation=0){
    const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d')!;ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 68px sans-serif';ctx.fillText(text,256,67,480);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const p=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,side:THREE.FrontSide}));p.position.set(x,y,z);p.rotation.y=rotation;parent.add(p);return p
  }
  scene.background = new THREE.Color('#aa8090')
  scene.fog = new THREE.Fog('#c99393', 65, 165)
  const hemi=new THREE.HemisphereLight('#ffe0c4','#41546a',2.05);scene.add(hemi)
  const sun=new THREE.DirectionalLight('#ffba85',2.6);sun.position.set(-25,35,18);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-55;sun.shadow.camera.right=55;sun.shadow.camera.top=55;sun.shadow.camera.bottom=-55;sun.shadow.normalBias=.03;scene.add(sun)
  addHarborSkyline(scene)
  addWaterfront(scene)
  // Atmospheric gradient dome, warmer at the horizon.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{},vertexShader:'varying vec3 vWorld; void main(){ vec4 w=modelMatrix*vec4(position,1.); vWorld=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',fragmentShader:'varying vec3 vWorld; void main(){ float h=clamp(normalize(vWorld).y*1.8,0.,1.); gl_FragColor=vec4(mix(vec3(1.0,.67,.51),vec3(.31,.28,.46),h),1.); }'}));scene.add(sky)
  box(scene,0,-.35,0,100,.6,90,M.road);box(scene,0,-.48,0,320,.2,320,mat('#6b7379'));box(scene,0,-.05,33,90,.1,14,M.sidewalk);box(scene,0,-.05,-17,90,.1,5,M.sidewalk)
  box(scene,0,-.16,-43,110,.2,18,M.water)
  // Road markings establish the long street and pedestrian crossings.
  for(let x=-40;x<40;x+=8) box(scene,x,.012,-.5,3,.025,.12,M.cream)
  for(let z=12;z<21;z+=1.5) box(scene,-2,.02,z,3,.03,.55,M.cream)
  const boothGroup=new THREE.Group();boothGroup.position.x=-5;scene.add(boothGroup)
  // Radio booth: the recognizable opening landmark, door facing north.
  if (boothAsset) { boothAsset.position.set(-12,0,31); boothGroup.add(boothAsset) } else { box(boothGroup,-12,2.1,31,8,4.2,5,M.cream); box(boothGroup,-12,4.3,31,8.6,.35,5.5,M.roof); box(boothGroup,-12,2.4,28.46,8,.65,.1,M.coral) }; solid(-17,31,8,5,4.2)
  box(boothGroup,-10.2,1.5,28.42,1.5,2.6,.08,M.glass);box(boothGroup,-14,2,28.42,2.2,1.5,.08,M.glass)
  label(boothGroup,'LAST EXIT FM',-12,3.7,28.38,5.8,.8,'#f26658','#fff4df',Math.PI);box(boothGroup,-12,4.15,28.35,6.2,.07,.08,M.yellow);for(let x=-14.7;x<=-9.3;x+=.6)ball(boothGroup,x,3.23,28.32,.06,M.yellow)
  column(boothGroup,-15.6,6.3,31.8,.08,4,M.coral);ball(boothGroup,-15.6,8.35,31.8,.18,M.yellow)
  // Turntable visible through the window.
  box(boothGroup,-14,1.45,28.3,1.4,.12,.6,M.dark); const disc=column(boothGroup,-14,1.54,28.22,.28,.04,M.black)
  // Cinema and modular shop fronts frame the boulevard without blocking the pedestrian route.
  function building(x:number,z:number,w:number,h:number,color:THREE.Material,name:string){box(scene,x,h/2,z,w,h,7,color);solid(x,z,w,7,h);box(scene,x,h+.12,z,w+.4,.25,7.3,M.roof);for(let dx=-w/2+1.2;dx<w/2;dx+=2.4){box(scene,x+dx,2.3,z-3.53,1.45,2,.08,M.glass);box(scene,x+dx,5,z-3.53,1.45,1.4,.08,M.glass)}label(scene,name,x,3.85,z-3.57,w-.6,.65,'#5c5261','#fff4df',Math.PI)}
  building(13,29,13,8,M.cream,'THE TIDELINE');box(scene,13,3.4,24.9,14,.25,2,M.coral);label(scene,'TONIGHT • LAST SHOW',13,3.05,23.86,10,.55,'#473b4b','#fff4df',Math.PI)
  building(28,29,11,7,mat('#cc9b87'),'SEA GLASS');building(-29,30,10,7,mat('#c08e80'),'BAIT & BLOOM');building(-40,30,10,8,mat('#d5b299'),'NIGHT MARKET')
  for(let x=-40;x<=12;x+=11){const h=7+(Math.abs(x*7)%11);box(scene,x,h/2,-31,8,h,5,mat(x%2?'#8e7a84':'#a8898d'));box(scene,x,h+.35,-31,3,.7,3,M.roof);for(let j=-2;j<=2;j+=2)box(scene,x+j,h*.55,-28.45,1,h*.35,.06,M.glass)}
  // Interactive split box and its luminous beacon.
  const switchGroup=new THREE.Group();switchGroup.position.set(anchors.splitBox.x,0,anchors.splitBox.z);scene.add(switchGroup)
  box(switchGroup,0,1.05,0,1.45,2.1,.8,M.yellow);box(switchGroup,0,2.15,0,1.7,.14,1.05,M.dark);box(switchGroup,0,1.25,-.42,1.05,.55,.05,M.dark);box(switchGroup,-.3,1.27,-.46,.3,.1,.04,M.teal);box(switchGroup,.3,1.27,-.46,.3,.1,.04,M.coral);label(switchGroup,'SPLIT',0,1.8,.42,1.1,.28,'#493c38');solid(-5,8,1.45,.8,2.2)
  function stand(x:number, type:'A'|'B') {const z=-6;const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);for(const dx of [-2,2])for(const dz of [-1.3,1.3])column(g,dx,1.45,dz,.09,2.9,M.cream);if(type==='A'){box(g,0,3,0,4.8,.35,3.4,M.teal);box(g,0,3.45,0,1.1,1.1,.15,M.cream)}else{for(let i=0;i<9;i++){const a=Math.PI*i/8;const px=Math.cos(a)*2,py=2.5+Math.sin(a)*1.3;ball(g,px,py,0,.18,M.coral)}box(g,0,3.5,0,.5,.5,.2,M.cream)}label(g,`STAND ${type}`,0,2.65,1.45,3,.45,type==='A'?'#267b78':'#bd625b');return g}
  stand(-19,'A');stand(12,'B')
  function lamp(x:number,z:number){column(scene,x,2.5,z,.08,5,M.dark);box(scene,x,5,z,1.1,.15,.4,M.dark);ball(scene,x+.4,4.88,z,.15,M.yellow);const glow=new THREE.Mesh(new THREE.CircleGeometry(2.5,20),new THREE.MeshBasicMaterial({color:'#ffd294',transparent:true,opacity:.08,depthWrite:false}));glow.rotation.x=-Math.PI/2;glow.position.set(x,.025,z);scene.add(glow)}
  for(const x of [-34,-23,0,20,33]){lamp(x,20);lamp(x,-14)}
  function palm(x:number,z:number){column(scene,x,3,z,.22,6,M.trunk);for(let i=0;i<7;i++){const a=i*Math.PI*2/7;const leaf=box(scene,x+Math.sin(a)*1.15,6,z+Math.cos(a)*1.15,.55,.14,2.7,M.foliage,a);leaf.rotation.x=.22}solid(x,z,.5,.5,6)}
  // Palm trunks have independent collision proxies.
  for(const [x,z] of [[-31,19],[-9,21],[22,20],[39,12],[27,-13]])solid(x,z,.6,.6,8)
  // Pier silhouette remains present before its detail is requested.
  box(scene,37,-.04,-25,15,.2,22,M.cream);box(scene,45,-.04,-34,14,.2,8,M.cream)
  const ferry=new THREE.Group();ferry.position.set(43,0,-39);scene.add(ferry)
  box(ferry,0,1,0,17,2,5,M.coral);box(ferry,-1,2.6,0,9,1.6,4,M.cream);box(ferry,-1,3.45,0,9.4,.15,4.3,M.dark);box(ferry,-1,2.9,2.05,6,.8,.08,M.glass);column(ferry,2,5,0,.08,3,M.dark);ball(ferry,-4,3.7,-1.5,.22,M.yellow);ball(ferry,2,3.7,1.5,.22,M.yellow);label(ferry,'BRINE BAY',0,1.1,2.52,7,.6,'#dd665b')
  // Named interactables are visible even if deferred decorative detail fails.
  const pier=new THREE.Group();scene.add(pier);pier.visible=false
  box(pier,32,3,-22,.35,6,.4,M.cream);box(pier,40,3,-22,.35,6,.4,M.cream);box(pier,36,6,-22,8.4,.4,.4,M.cream);label(pier,'FERRY TERMINAL',36,5.55,-21.75,6,.55,'#397d7b')
  box(pier,36,1,-22,1.4,2,.9,M.teal);box(pier,36,1.5,-21.51,1,.5,.05,M.dark);const tallyOn=mat('#ffcf5c',{emissive:'#ff9d22',emissiveIntensity:1.3});const tallyOff=mat('#3b5352');const tallyLamps: THREE.Mesh[]=[];for(let i=0;i<3;i++)tallyLamps.push(ball(pier,35.65+i*.35,1.95,-21.48,.11,tallyOff));box(pier,39,1,-24,.2,2,.2,M.dark);const gate=new THREE.Group();gate.position.set(39,1,-24);pier.add(gate);box(gate,1.5,0,0,3,.12,.12,M.coral)
  solid(36,-22,1.4,.9,2)
  for(let z=-34;z<-18;z+=3){column(pier,30,z? .6:.6,z,.08,1.2,M.dark);column(pier,44,.6,z,.08,1.2,M.dark)}
  // Low polygon cast: shared primitives, pivoted limbs and warm contact shadows.
  function person(jacket:THREE.Material, pants:THREE.Material, skin:THREE.Material, bag=false){const g=new THREE.Group(); const body=box(g,0,1.05,0,.62,.75,.34,jacket);ball(g,0,1.67,0,.25,skin);box(g,0,1.88,0,.42,.13,.4,M.dark);const left=new THREE.Group(),right=new THREE.Group();left.position.set(-.2,.7,0);right.position.set(.2,.7,0);g.add(left,right);box(left,0,-.3,0,.23,.6,.25,pants);box(right,0,-.3,0,.23,.6,.25,pants);box(left,0,-.59,.07,.25,.13,.36,M.dark);box(right,0,-.59,.07,.25,.13,.36,M.dark);box(g,-.42,1.1,0,.22,.65,.25,jacket);box(g,.42,1.1,0,.22,.65,.25,jacket);if(bag){box(g,.36,.95,-.24,.38,.42,.18,M.coral);box(g,0,1.15,-.19,.64,.08,.08,M.coral,.5)}const shadow=new THREE.Mesh(new THREE.CircleGeometry(.48,16),new THREE.MeshBasicMaterial({color:'#17242d',transparent:true,opacity:.22,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;g.add(shadow);return {g,left,right,body}}
  const kit=person(M.cream,M.dark,mat('#d89972'),true);scene.add(kit.g);kit.g.name='Kit'
  const passengers: ReturnType<typeof person>[]=[];const colors=['#cf7869','#d7b68a','#637b82','#b5888c','#79957f','#dfb16f'];for(let i=0;i<16;i++){const p=person(mat(colors[i%6]),M.dark,mat(i%2?'#e3ae85':'#986f5c'));const standIndex=Math.floor(i/8), q=i%8;p.g.position.set((standIndex?11:-20)+(q%2)*.75,0,-3+Math.floor(q/2)*.8);scene.add(p.g);passengers.push(p)}
  const inez=person(mat('#557d81'),M.dark,mat('#b77c60'));inez.g.position.set(34,0,-27);box(inez.g,.5,.55,0,.25,1.05,.55,M.roof);scene.add(inez.g)
  function taxi(x:number,z:number){const g=new THREE.Group();g.position.set(x,0,z);if(taxiAsset){g.add(taxiAsset.clone())}else{box(g,0,.7,0,3.4,.8,1.5,M.yellow);box(g,0,1.3,0,1.8,.65,1.38,M.cream);box(g,0,1.35,.7,1.3,.45,.06,M.glass);box(g,0,1.75,0,.8,.2,.4,M.dark);for(const dx of [-1,1])for(const dz of [-.75,.75]){const wheel=column(g,dx,.38,dz,.35,.2,M.black);wheel.rotation.x=Math.PI/2}}scene.add(g);return g}
  const cabs=[taxi(-17,-9),taxi(14,-9)];let clock=0, depart=[-1,-1], ferryGoing=false, gateTime=0, pendingGateCycles=0, previousPhase: WorldFrame['phase'] | null=null
  onProgress?.(1)
  return { obstacles, async loadPier(){pier.visible=true; if (!ferry.userData.detailLoaded) { ferry.userData.detailLoaded=true; try { const detail=await loader.loadAsync('/art/ferry.glb'); for(const child of [...ferry.children]) child.visible=false; ferry.add(detail.scene) } catch { /* retain the procedural silhouette */ } }}, effect(event:WorldEffect){if(event.type==='cabDeparted')depart[event.stand==='A'?0:1]=0;if(event.type==='ferryDeparted')ferryGoing=true;if(event.type==='gateOpened')pendingGateCycles++}, update(dt:number,frame:WorldFrame){clock+=dt;if(previousPhase===null && frame.phase==='ending')ferry.position.x=100;if((frame.phase==='booth' && previousPhase!==null && previousPhase!=='booth')||(frame.phase==='promenade' && previousPhase==='ending')){ferryGoing=false;ferry.position.x=43;depart=[-1,-1];pendingGateCycles=0;gateTime=0;cabs[0].position.x=-17;cabs[1].position.x=14}previousPhase=frame.phase;const atPier=frame.phase==='promenade'||frame.phase==='trace'||frame.phase==='crossing';inez.g.visible=atPier;disc.rotation.y+=dt;kit.g.position.set(frame.pose.x,frame.pose.y,frame.pose.z);kit.g.rotation.y=frame.pose.facing;const gait=Math.sin(clock*(frame.pose.speed>4?12:8))*Math.min(frame.pose.speed/4,.8);kit.left.rotation.x=gait;kit.right.rotation.x=-gait;kit.body.position.y=1.05+(frame.pose.grounded?Math.abs(gait)*.035:0);for(let i=0;i<passengers.length;i++){const p=passengers[i];const count=i<8?frame.queueA:frame.queueB;const q=i%8;if(atPier){p.g.visible=i<6;p.g.position.set(33+(i%3)*.9,0,-25-Math.floor(i/3)*.9)}else{p.g.visible=frame.phase!=='ending'&&q<Math.min(8,count);p.g.position.set((i>=8?11:-20)+(q%2)*.75,0,-3+Math.floor(q/2)*.8)}p.g.rotation.y=Math.sin(clock*.7+i)*.1}for(let i=0;i<2;i++)if(depart[i]>=0){depart[i]+=dt;cabs[i].position.x+=(i===0?1:1)*dt*4;if(depart[i]>8){depart[i]=-1;cabs[i].position.x=i===0?-17:14}}if(ferryGoing)ferry.position.x+=dt*1.8;if(gateTime<=0&&pendingGateCycles>0){pendingGateCycles--;gateTime=1.4}if(gateTime>0)gateTime=Math.max(0,gateTime-dt);const gateTarget=gateTime>.7?1.25:0;gate.rotation.z=THREE.MathUtils.lerp(gate.rotation.z,gateTarget,Math.min(1,dt*7));for(let i=0;i<tallyLamps.length;i++)tallyLamps[i].material=frame.admissions>i?tallyOn:tallyOff}}
}

