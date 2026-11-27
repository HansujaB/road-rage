import * as T from 'three'
import { buildTaxi } from '../vehicles/taxi'
import { makeFigure } from '../characters/figurines'
import { bakePaint, block, contact, lettering, oval, paint, rod, tube } from './road-art'

const ink='#253442', rubber='#202632', glass='#456879', steel='#bcc9c8', cream='#fff1d2'
type Section=[z:number, width:number, sill:number, shoulder:number, top:number, roofWidth:number]
function shell(g:T.Group,color:string,sections:Section[], omit?: (z:number,face:number)=>boolean) {
  const points:number[]=[], indices:number[]=[]
  for(const [z,w,lo,side,top,rw] of sections){
    points.push(-w*.83,lo,z,w*.83,lo,z,w,lo+.11,z,w,side,z,rw,top,z,-rw,top,z,-w,side,z,-w,lo+.11,z)
  }
  const n=8
  for(let i=0;i<sections.length-1;i++)for(let j=0;j<n;j++){
    if(omit?.((sections[i][0]+sections[i+1][0])/2,j))continue
    const a=i*n+j,b=i*n+(j+1)%n
    indices.push(a,b,b+n,a,b+n,a+n)
  }
  const end=(sections.length-1)*n
  for(let j=1;j<n-1;j++) indices.push(0,j+1,j,end,end+j,end+j+1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals()
  const mesh: T.Mesh<T.BufferGeometry,T.Material> = new T.Mesh(geo,paint(color))
  g.add(mesh)
  return mesh
}

function windowPane(parent:T.Group,material:T.Material,points:number[][]) {
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
  geometry.setIndex([0,1,2,0,2,3])
  geometry.computeVertexNormals()
  parent.add(new T.Mesh(geometry,material))
}

function driverDoor(color:string,glassMaterial:T.Material) {
  const door=new T.Group()
  door.name='Driver door hinge'
  // The front pillar carries the hinge. The trailing edge swings out to the right.
  door.position.set(.915,0,-.93)
  block(door,color,.003,.64,.55,.085,.50,1.11)
  block(door,ink,-.040,.65,.55,.04,.29,.96)
  block(door,steel,.057,.824,.89,.024,.030,.17)
  block(door,ink,.006,.905,.56,.070,.052,1.09)
  rod(door,ink,[-.14,1.48,.48],[-.15,1.49,1.10],.033)
  rod(door,ink,[-.15,1.49,1.10],[-.023,.905,1.10],.033)
  windowPane(door,glassMaterial,[[-.017,.92,.04],[-.14,1.48,.48],[-.15,1.48,1.1],[-.023,.92,1.1]])
  block(door,ink,.030,1.02,.18,.20,.045,.07)
  oval(door,color,.12,1.055,.17,.12,.075,.15)
  bakePaint(door)
  return door
}
function wheel(g:T.Group,x:number,z:number,r=.34) {
  const y=r+.055,side=Math.sign(x)||1
  tube(g,rubber,x,y,z,r,.23).rotation.z=Math.PI/2
  tube(g,ink,x+side*.119,y,z,r*.70,.045).rotation.z=Math.PI/2
  tube(g,steel,x+side*.135,y,z,r*.55,.045).rotation.z=Math.PI/2
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5
    const spoke=block(g,ink,x+side*.16,y+Math.sin(a)*r*.34,z+Math.cos(a)*r*.34,.012,r*.15,r*.29)
    spoke.rotation.x=-a
  }
}
export function hatchback(color='#24aaa4',badge=true,openCabin=false) {
  const g=new T.Group()
  shell(g,color,[[-1.96,.70,.32,.64,.70,.62],[-1.76,.88,.28,.76,.81,.76],[-.93,.93,.26,.88,.95,.84],
    [.17,.94,.26,.90,.98,.85],[.84,.94,.27,.90,.98,.85],[1.59,.89,.3,.84,.92,.76],[1.72,.77,.34,.77,.82,.70]],
    openCabin ? (z,face)=>(z>-.93 && z<.84 && face===4) || (z>-.93 && z<.17 && (face===2||face===3)) : undefined)
  let door:T.Group|undefined
  if(openCabin){
    const tinted=new T.MeshStandardMaterial({color:'#83b2bd',side:T.DoubleSide,transparent:true,opacity:.19,roughness:.22,depthWrite:false})
    windowPane(g,tinted,[[-.84,.91,-1.09],[.84,.91,-1.09],[.67,1.52,-.48],[-.67,1.52,-.48]])
    windowPane(g,tinted,[[-.69,1.48,.77],[.69,1.48,.77],[.81,1.01,1.39],[-.81,1.01,1.39]])
    windowPane(g,tinted,[[-.84,.90,-1.03],[-.69,1.5,-.48],[-.69,1.5,.77],[-.82,.90,1.37]])
    windowPane(g,tinted,[[.87,.90,.19],[.75,1.49,.19],[.69,1.5,.76],[.81,.91,1.36]])
    door=driverDoor(color,tinted)
    block(g,ink,0,.34,-.01,1.68,.085,1.76)
    for(const x of [-.37,.37]){
      block(g,ink,x,.75,.08,.51,.51,.12)
      oval(g,ink,x,1.04,.10,.17,.13,.07)
    }
    block(g,ink,0,.91,-.80,1.41,.11,.24)
    const wheel=new T.Mesh(new T.TorusGeometry(.145,.022,7,22),paint(ink))
    wheel.position.set(.37,1.00,-.58)
    wheel.rotation.x=-.23
    g.add(wheel)
  }else shell(g,glass,[[-1.12,.84,.86,.90,.94,.72],[-.48,.78,.88,1.45,1.53,.64],
    [.73,.78,.88,1.48,1.55,.66],[1.42,.82,.87,1.06,1.10,.71]])
  shell(g,color,[[-.53,.66,1.46,1.50,1.54,.57],[-.38,.72,1.48,1.54,1.58,.55],[.75,.73,1.49,1.53,1.58,.59],[.91,.68,1.43,1.47,1.52,.55]])
  for(const s of [-1,1]){
    rod(g,color,[s*.835,.9,-1.09],[s*.68,1.51,-.48],.048)
    rod(g,ink,[s*.826,.94,.12],[s*.748,1.5,.12],.044)
    rod(g,color,[s*.823,.92,1.4],[s*.7,1.51,.76],.065)
    block(g,ink,s*.925,.38,-.02,.045,.12,2.54)
    if(!openCabin||s<0)block(g,steel,s*.92,.86,-.1,.035,.035,.21)
    block(g,steel,s*.923,.85,.91,.035,.035,.17)
    block(g,ink,s*.935,.64,.2,.024,.40,.018)
    if(!openCabin || s<0){
      block(g,ink,s*.845,1.05,-.68,.22,.035,.07)
      oval(g,color,s*.96,1.08,-.68,.12,.083,.15)
    }
    block(g,'#eef1d5',s*.59,.69,-1.918,.42,.125,.09).rotation.y=-s*.16
    block(g,'#a52e40',s*.67,.81,1.608,.30,.23,.18)
    block(g,'#ff6f61',s*.68,.85,1.701,.25,.067,.016)
    block(g,cream,s*.68,.76,1.704,.15,.036,.017)
    wheel(g,s*.843,-1.19);wheel(g,s*.843,1.09)
  }
  block(g,ink,0,.49,-1.942,1.28,.19,.078)
  block(g,steel,0,.55,-1.99,.76,.025,.017)
  block(g,ink,0,.43,1.708,1.49,.13,.09)
  block(g,steel,0,.83,1.66,.22,.04,.055)
  block(g,color,0,1.47,.985,1.41,.075,.24)
  block(g,ink,0,1.421,1.09,1.26,.036,.085)
  block(g,'#b33039',0,1.442,1.112,.38,.026,.015)
  rod(g,ink,[-.16,1.04,1.446],[.32,1.17,1.344],.017)
  rod(g,ink,[.09,1.55,.65],[.13,1.82,.8],.014)
  bakePaint(g)
  if(door)g.add(door)
  if(badge) lettering(g,'DL 3C 1708','',0,.627,1.735,.58,.145,0,'#f7ecd1','#243033')
  contact(g,2.5,4.8)
  return g
}
function cityPassengerCar(estate:boolean) {
  const g=new T.Group()
  const body=estate?'#7faaa4':'#ba5367'
  const tail=estate?2.18:1.99
  const roof=estate?1.58:1.23
  const shoulder=estate?.96:.77
  const roofRear=estate?1.40:.42
  shell(g,body,[
    [-2.04,.73,.32,.58,.65,.65],[-1.72,.90,.27,.68,.75,.77],
    [-.88,.94,.24,shoulder-.08,shoulder,.81],[.78,.95,.24,shoulder-.07,shoulder,.84],
    [tail-.22,.89,.28,shoulder-.08,shoulder-.03,.78],[tail,.78,.34,shoulder-.15,shoulder-.10,.70]
  ])
  shell(g,glass,[
    [-1.02,.81,shoulder-.06,shoulder-.03,shoulder,.78],
    [-.42,.72,shoulder-.04,roof-.05,roof,.63],
    [roofRear,.74,shoulder-.04,roof-.05,roof,.63],
    [estate?1.86:1.42,.79,shoulder-.06,shoulder+.03,shoulder+.06,.72]
  ])
  shell(g,estate?'#e6dac1':body,[
    [-.48,.64,roof-.03,roof,roof+.025,.57],[-.32,.68,roof-.03,roof+.02,roof+.055,.59],
    [roofRear-.08,.68,roof-.03,roof+.02,roof+.055,.59],[roofRear+.06,.64,roof-.03,roof,roof+.025,.56]
  ])
  for(const s of [-1,1]){
    const side=s*.82
    rod(g,body,[side,shoulder,-1.01],[s*.67,roof,-.42],.045)
    rod(g,ink,[side,shoulder,.16],[s*.70,roof-.02,.15],.037)
    rod(g,body,[side,shoulder,estate?1.86:1.42],[s*.67,roof,roofRear],.055)
    block(g,'#fff2d1',s*.54,.61,-2.04,.32,.09,.042)
    block(g,'#bd3749',s*.58,shoulder-.19,tail,.30,.105,.046)
    block(g,'#fa9975',s*.61,shoulder-.16,tail+.025,.19,.026,.014)
    block(g,steel,s*.93,.45,.05,.024,.033,2.66)
    block(g,steel,s*.932,shoulder-.14,estate?.60:.03,.035,.029,.18)
    oval(g,body,s*.94,shoulder+.06,-.68,.11,.06,.12)
    wheel(g,s*.84,-1.25,estate?.33:.30)
    wheel(g,s*.85,1.23,estate?.33:.30)
    if(estate){
      rod(g,ink,[s*.50,roof+.10,-.22],[s*.50,roof+.10,1.20],.028)
      rod(g,ink,[side,shoulder,.92],[s*.70,roof-.02,.92],.032)
    }else block(g,ink,s*.53,shoulder+.025,1.62,.066,.10,.14)
  }
  if(!estate)block(g,body,0,shoulder+.09,1.65,1.60,.057,.21)
  block(g,ink,0,.465,-2.05,1.13,.15,.05)
  block(g,steel,0,.495,-2.08,.76,.027,.012)
  block(g,ink,0,.37,tail-.015,1.48,.092,.11)
  block(g,cream,0,shoulder-.25,tail+.018,.36,.11,.02)
  bakePaint(g)
  contact(g,2.45,4.85)
  return g
}

function autoRickshaw(){
  const g=new T.Group(),green='#378457',yellow='#e8bd49'
  shell(g,green,[[-1.42,.31,.31,.63,.75,.26],[-1.16,.58,.29,.85,.94,.48],[-.62,.69,.25,.81,.96,.62],[.89,.73,.26,.87,.98,.65],[1.18,.61,.3,.87,.94,.51]])
  shell(g,yellow,[[-1.10,.53,.88,.91,.94,.5],[-.69,.62,1.51,1.56,1.64,.55],[.88,.73,1.47,1.62,1.68,.59],[1.23,.68,.84,1.52,1.57,.56]])
  block(g,glass,0,1.22,-.91,.91,.54,.045).rotation.x=-.55
  block(g,glass,0,1.22,1.215,.91,.41,.036)
  for(const s of [-1,1]){
    block(g,ink,s*.694,1.21,.38,.025,.48,1.15)
    block(g,steel,s*.697,1.22,.17,.052,.56,.052)
    wheel(g,s*.64,.72,.265)
  }
  wheel(g,0,-1.09,.265)
  oval(g,cream,0,.7,-1.386,.115,.115,.04)
  block(g,'#faac35',0,.54,1.18,.39,.115,.06)
  bakePaint(g);contact(g,1.9,3.3);return g
}
function van(kind:string){
  const g=new T.Group(),isBus=kind==='bus',isTruck=kind==='truck'
  const long=isBus?7.8:isTruck?6.7:4.7
  const width=isBus?2.45:2.1
  const h=isBus?2.85:isTruck?2.6:2.24
  const color=isBus?'#c17b5c':isTruck?'#ac7954':'#e8ece2'
  block(g,ink,0,.41,0,width*.9,.25,long*.97)
  block(g,color,0,h*.54,0,width,h-.42,long)
  block(g,isBus?'#c5d6bd':cream,0,h-.005,.04,width*1.02,.145,long*.985)
  const wind=isTruck?-.1:-.02
  block(g,glass,0,h*.72,-long/2+wind,width*.91,h*.38,.08)
  block(g,ink,0,.69,-long/2-.036,width*.42,.19,.07)
  for(const s of [-1,1]){
    if(isBus)for(let j=0;j<8;j++)block(g,glass,s*(width/2+.012),h*.73,-long*.43+j*long*.12,.055,h*.35,long*.10)
    else {
      block(g,glass,s*(width/2+.012),h*.71,-long*.34,.055,h*.34,.82)
      if(!isTruck){
        block(g,'#cb695c',s*(width/2+.03),.96,.02,.07,.14,long*.97)
        block(g,'#cb695c',s*(width/2+.037),1.48,.4,.09,.51,.15)
        block(g,'#cb695c',s*(width/2+.034),1.48,.4,.09,.15,.50)
      } else for(let j=0;j<11;j++) block(g,'#dfb98c',s*(width/2+.02),1.58,-1.14+j*.38,.05,1.24,.042)
    }
    block(g,cream,s*width*.34,.73,-long/2-.048,.32,.17,.06)
    block(g,'#c94949',s*width*.38,.74,long/2+.014,.26,.16,.04)
    wheel(g,s*width*.47,-long*.31,.43);wheel(g,s*width*.47,long*.31,.43)
  }
  if(kind==='ambulance')block(g,'#dc594d',0,h+.11,-.8,.87,.15,.26)
  bakePaint(g)
  if(isBus)lettering(g,'CITY BUS','',0,h*.94,-long/2-.05,1.46,.22,Math.PI,'#273d41','#ffd684')
  contact(g,width+1,long+1);return g
}
function bike(){
  const g=new T.Group()
  for(const z of [-.72,.72])wheel(g,.01,z,.28)
  block(g,'#d96f59',0,.55,-.05,.38,.25,.94)
  block(g,ink,0,.72,.17,.37,.10,.68)
  rod(g,steel,[0,.3,-.72],[0,.96,-.57],.055)
  rod(g,ink,[-.34,.96,-.57],[.34,.96,-.57],.038)
  oval(g,cream,0,.85,-.66,.11,.11,.045)
  oval(g,'#527c82',0,1.02,.08,.206,.34,.22)
  oval(g,'#ac795f',0,1.48,.04,.15,.18,.15)
  oval(g,ink,0,1.56,.045,.175,.145,.173)
  for(const s of [-1,1]){
    rod(g,'#aa795e',[s*.15,1.19,.04],[s*.27,.96,-.53],.047)
    rod(g,'#475565',[s*.14,.76,.12],[s*.22,.47,-.13],.083)
  }
  bakePaint(g);contact(g,1.15,2.2);return g
}
function cow(){
  const g=new T.Group(),hide='#b4957b'
  oval(g,hide,0,.99,0,.46,.50,.83)
  oval(g,'#e3c5a0',0,1.28,-.72,.235,.28,.33)
  for(const s of [-1,1]){
    oval(g,hide,s*.24,1.40,-.69,.15,.076,.094)
    rod(g,cream,[s*.14,1.46,-.72],[s*.21,1.66,-.68],.04)
    for(const z of [-.44,.47])rod(g,hide,[s*.22,.78,z],[s*.26,.105,z+.04],.086)
  }
  rod(g,hide,[0,1.23,.69],[.06,.52,.97],.035)
  bakePaint(g);contact(g,1.45,2.6);return g
}
export function actorModel(kind:string,id:string){
  if(kind==='coupe'||kind==='estate')return cityPassengerCar(kind==='estate')
  if(kind==='bike'||kind==='scooter')return bike()
  if(kind==='auto')return autoRickshaw()
  if(['truck','bus','ambulance'].includes(kind))return van(kind)
  if(kind==='cow'||kind==='buffalo')return cow()
  if(['pedestrian','officer','vendor','crowd','child','wedding'].includes(kind)){
    const g=makeFigure('rider',kind==='officer'?'#beaa7c':kind==='vendor'?'#d9a64f':'#ae7074','#ac7857').g
    g.scale.setScalar(kind==='child'?.85:1.1)
    if(kind==='officer'){
      oval(g,ink,0,1.6,.02,.20,.065,.205)
      block(g,ink,0,1.55,-.11,.28,.028,.17)
      const sign=id.includes('diversion')?'←':id.includes('proceed')?'↑':'STOP'
      const paddle=new T.Group()
      paddle.position.set(.35,.70,.18)
      paddle.rotation.z=sign==='STOP'?-.06:-.20
      tube(paddle,'#825b42',0,.20,0,.026,.40)
      block(paddle,ink,0,.60,0,.60,.40,.04)
      lettering(paddle,sign,'',0,.60,.026,.60,.40,0,sign==='STOP'?'#b53f3b':'#387c68')
      g.add(paddle)
    }
    return g
  }
  if(kind==='taxi'){
    const g=new T.Group(), taxi=buildTaxi();taxi.rotation.y=Math.PI/2;g.add(taxi);contact(g,2.7,5);return g
  }
  const colors=['#da896e','#98afbd','#c4d5c5']
  const g=hatchback(kind==='police'?'#e8e3cb':colors[id.length%3],false)
  if(kind==='police'){
    block(g,'#cc5658',-.18,1.64,0,.33,.13,.26)
    block(g,'#537dae',.18,1.64,0,.33,.13,.26)
  }
  return g
}
