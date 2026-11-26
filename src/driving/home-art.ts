import * as T from 'three'
import { bakePaint, block, card, lettering, oval, rod, tube } from './road-art'

const teak = '#996342', dark = '#583b37', brass = '#c49a60', linen = '#f3d5a4'

function plant(g:T.Group,x:number,y:number,z:number,s:number) {
  const pot=new T.Group()
  pot.position.set(x,y,z);pot.scale.setScalar(s);g.add(pot)
  tube(pot,'#bb7152',0,.14,0,.16,.28)
  tube(pot,'#d68a67',0,.28,0,.182,.057)
  for(let i=0;i<7;i++){
    const a=i*2.4,h=.53+(i%3)*.12
    rod(pot,'#4c7259',[0,.27,0],[Math.cos(a)*.15,h,Math.sin(a)*.15],.013)
    const leaf=oval(pot,i%2?'#55876b':'#386756',Math.cos(a)*.17,h,Math.sin(a)*.17,.065,.17,.045)
    leaf.rotation.set(.55,a,.48)
  }
}

function framedPrint(g:T.Group,x:number,y:number,z:number,w:number,h:number,variant:number) {
  block(g,teak,x,y,z,w+.09,h+.09,.07)
  card(g,'palmetto-print-'+variant,x,y,z+.04,w,h,0,(c,cw,ch)=>{
    const tones=variant===0 ? ['#f2cc97','#e29a78','#ae706e','#567471'] : ['#efccab','#92aca0','#c28368','#476769']
    c.fillStyle=tones[0];c.fillRect(0,0,cw,ch)
    c.fillStyle=tones[1];c.beginPath();c.arc(cw*.62,ch*.33,cw*.22,0,2*Math.PI);c.fill()
    for(let i=0;i<3;i++){
      c.fillStyle=tones[(i+1)%3+1];c.beginPath()
      c.moveTo(0,ch*(.53+i*.14))
      c.bezierCurveTo(cw*.24,ch*(.32+i*.19),cw*.55,ch*(.9+i*.1),cw,ch*(.43+i*.17))
      c.lineTo(cw,ch);c.lineTo(0,ch);c.fill()
    }
    c.strokeStyle='#f5dfbc';c.lineWidth=cw*.035;c.strokeRect(0,0,cw,ch)
  })
}

function rug(g:T.Group){
  const woven=card(g,'palmetto-woven-rug',-.45,.042,.12,3.35,2.1,0,(c,w,h)=>{
    c.fillStyle='#b96557';c.fillRect(0,0,w,h)
    for(const [n,color] of [[.027,'#e4ba8e'],[.075,'#517d79'],[.115,'#edcc97']] as const){
      c.lineWidth=h*.022;c.strokeStyle=color;c.strokeRect(w*n,h*n,w*(1-n*2),h*(1-n*2))
    }
    for(let row=0;row<3;row++)for(let col=0;col<7;col++){
      const x=w*(.17+col*.11),y=h*(.25+row*.24),r=h*(row===1?.095:.055)
      c.fillStyle=(col+row)%2?'#efc593':'#694954'
      c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.fill()
    }
  })
  woven.rotation.x=-Math.PI/2
}

function kitchen(g:T.Group){
  block(g,'#7da297',2.58,.43,-2.76,2.32,.85,.77)
  block(g,linen,2.58,.90,-2.72,2.48,.12,.93)
  for(let i=0;i<4;i++){
    const x=1.73+i*.56
    block(g,'#63887e',x,.46,-2.36,.49,.68,.04)
    block(g,brass,x,.67,-2.32,.18,.036,.035)
  }
  oval(g,'#446168',2.1,.97,-2.68,.33,.027,.23)
  rod(g,brass,[2.15,.95,-2.91],[2.15,1.28,-2.91],.027)
  rod(g,brass,[2.15,1.28,-2.91],[2.15,1.28,-2.68],.027)
  block(g,'#444951',3.16,.972,-2.68,.62,.04,.44)
  oval(g,'#ba6850',3.16,1.10,-2.69,.20,.17,.18)
  rod(g,dark,[3,1.15,-2.69],[3.03,1.34,-2.69],.025)
  rod(g,dark,[3.03,1.34,-2.69],[3.27,1.34,-2.69],.025)
  rod(g,dark,[3.27,1.34,-2.69],[3.30,1.15,-2.69],.025)
  for(const y of [1.72,2.26]){
    block(g,teak,2.63,y,-2.99,2.18,.075,.38)
    for(let i=0;i<4;i++)tube(g,['#eac590','#c48164','#658984','#f1d7a0'][i],1.81+i*.27,y+.14,-2.95,.087,.21)
  }
  plant(g,3.38,2.30,-2.98,.57)
}

function livingRoom(g:T.Group){
  // Upholstered bench and cushions sit along the back wall, facing the braided rug.
  block(g,'#975546',-2.42,.34,-2.29,2.55,.48,.78)
  block(g,'#b76d57',-2.42,.72,-2.66,2.56,.76,.22)
  for(const side of [-1,1]){
    block(g,'#c98767',-2.42+side*1.22,.59,-2.26,.22,.49,.90)
    block(g,'#d69a79',-2.42+side*.55,.59,-2.22,1.05,.20,.68)
    block(g,side<0?'#537a78':'#e7b76e',-2.42+side*.78,.83,-2.48,.45,.40,.19).rotation.z=side*.17
  }
  framedPrint(g,-2.73,2.02,-3.095,.88,1.04,0)
  framedPrint(g,-1.82,1.95,-3.095,.65,.79,1)
  // The record cabinet holds LP jackets, a turntable and a lit reading lamp.
  block(g,teak,-3.62,.40,.51,.59,.78,2.16)
  for(let i=0;i<11;i++)block(g,['#d99166','#5f7475','#77545b','#e0b881'][i%4],-3.303,.36,-.40+i*.071,.045,.56,.055)
  block(g,'#534748',-3.59,.84,.42,.49,.08,.56)
  tube(g,'#2e3542',-3.58,.896,.43,.19,.022)
  tube(g,'#dd9a61',-3.58,.91,.43,.060,.016)
  rod(g,brass,[-3.42,.91,.60],[-3.54,.93,.49],.013)
  tube(g,brass,-3.6,1.0,1.33,.036,.39)
  const shade=new T.Mesh(new T.CylinderGeometry(.15,.25,.31,16),new T.MeshBasicMaterial({color:'#f9cd8e'}))
  shade.position.set(-3.6,1.33,1.33);g.add(shade)
  // Low daybed, indigo quilt and pillows at the foot of the kitchen.
  block(g,teak,3.16,.29,.96,1.24,.32,2.55)
  block(g,linen,3.13,.53,.96,1.22,.22,2.51)
  block(g,'#5f8490',3.12,.67,1.32,1.25,.095,1.78)
  for(let i=0;i<6;i++)block(g,i%2?'#c3aa82':'#749798',3.12,.721,.63+i*.23,1.22,.018,.044)
  oval(g,'#ebcb9c',3.12,.72,.0,.50,.129,.244)
  plant(g,-3.47,0,2.29,1.48)
}

function bayWindow(room:T.Group){
  const window=new T.Group()
  window.position.set(-3.91,1.99,-.40);window.rotation.y=Math.PI/2;room.add(window)
  block(window,teak,0,0,0,2.64,1.49,.075)
  card(window,'palmetto-bay-view',0,0,.055,2.44,1.30,0,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#7f82a5');sky.addColorStop(.60,'#edac88');sky.addColorStop(1,'#e3b092')
    c.fillStyle=sky;c.fillRect(0,0,w,h)
    c.fillStyle='#fadcab';c.beginPath();c.arc(w*.70,h*.43,h*.16,0,2*Math.PI);c.fill()
    const heights=[.20,.28,.17,.38,.31,.22,.45,.34,.12,.26,.17,.32]
    for(let i=0;i<heights.length;i++){
      const x=i*w/12,top=h*(.72-heights[i])
      c.fillStyle=i%2?'#68627b':'#746e82';c.fillRect(x,top,w*.065,h*.72-top)
      c.fillStyle='#e7c092'
      for(let k=0;k<4;k++)c.fillRect(x+w*.02,top+h*.038+k*h*.043,w*.026,h*.015)
    }
    c.fillStyle='#819b9d';c.fillRect(0,h*.72,w,h*.28)
    c.fillStyle='#d7bb9e'
    for(let k=0;k<15;k++)c.fillRect(w*((k*7%19)/20),h*(.77+.06*(k%3)),w*.067,h*.011)
  })
  for(const x of [-.42,.42])block(window,linen,x,0,.079,.046,1.34,.035)
  block(window,linen,0,.07,.079,2.48,.049,.035)
  block(window,teak,0,-.75,.075,2.75,.10,.24)
  rod(window,brass,[-1.51,.82,.12],[1.51,.82,.12],.024)
  for(const side of [-1,1])for(let i=0;i<4;i++){
    const x=side*(1.27-i*.088)
    block(window,i%2?'#be876f':'#cc9981',x,.05,.12+i%2*.021,.109,1.53,.058)
  }
}

export function makeHome(scene:T.Scene){
  const room=new T.Group()
  room.name='Jason and Lucia’s apartment';scene.add(room)
  const plaster='#e6b99b', lower='#8baaa1'
  block(room,'#a77956',0,-.13,0,8.35,.23,6.65)
  for(let i=0;i<15;i++){
    const z=-3.08+i*.44
    block(room,['#bd8c68','#bc8867','#c89670'][i%3],0,.001,z,8.15,.025,.423)
    for(const x of [-2.6,-.2,2.2])block(room,'#a77a5d',x+(i%2)*.83,.016,z,.011,.008,.41)
  }
  for(const side of [-1,1]){
    block(room,plaster,side*4.05,1.58,-.04,.19,3.18,6.53)
    block(room,lower,side*3.94,.47,-.04,.06,.96,6.53)
    block(room,linen,side*3.89,.98,-.04,.08,.065,6.53)
  }
  block(room,plaster,0,1.58,-3.24,8.23,3.18,.20)
  block(room,lower,0,.49,-3.12,8.04,.96,.04)
  block(room,linen,0,1.00,-3.10,8.04,.07,.06)
  // Small ceiling light pendants keep the cutaway roof open for the game camera.
  for(const x of [-2.5,2.5]){
    tube(room,dark,x,3.19,-1.62,.012,.62)
    const shade=new T.Mesh(new T.ConeGeometry(.31,.27,20),new T.MeshBasicMaterial({color:'#e9ab73'}))
    shade.position.set(x,2.84,-1.62);room.add(shade)
    oval(room,'#ffe5af',x,2.73,-1.62,.20,.047,.20)
  }
  block(room,teak,0,1.16,-3.09,1.41,2.35,.12)
  block(room,'#4b7472',0,1.10,-3.00,1.17,2.19,.09)
  for(const y of [.61,1.49])block(room,'#658883',0,y,-2.936,.86,.71,.031)
  oval(room,brass,.43,1.02,-2.88,.055,.055,.053)
  lettering(room,'18','PALMETTO LANE',0,1.63,-2.904,.52,.28,0,'#365857')
  block(room,'#a97655',.06,.03,-2.53,1.37,.042,.63)
  rug(room);livingRoom(room);kitchen(room);bayWindow(room)
  bakePaint(room)
  const ambient=new T.HemisphereLight('#ffe8c9','#bb9588',1.92)
  const sun=new T.DirectionalLight('#ffe5bb',2.15);sun.position.set(-2,5,4)
  const lamp=new T.PointLight('#ffc38d',1.7,4,2);lamp.position.set(-3.42,1.46,1.32)
  scene.add(ambient,sun,lamp)
  scene.background=new T.Color('#584e54')
  return room
}

export function addHomeFront(scene:T.Scene){
  const facade=new T.Group();facade.name='18 Palmetto Lane, Ocean Beach'
  facade.position.set(-3.5,0,13.6);facade.rotation.y=Math.PI;scene.add(facade)
  block(facade,'#e5bfa5',0,1.58,0,7.65,3.16,4.9)
  block(facade,'#b3c8ba',0,3.21,0,7.94,.19,5.15)
  block(facade,'#eacbb1',0,3.43,.06,6.39,.31,4.72)
  block(facade,linen,0,3.61,.06,6.49,.10,4.79)
  block(facade,'#5a7770',0,1.11,2.48,1.36,2.22,.11)
  block(facade,'#416862',0,1.09,2.55,1.11,2.09,.07)
  block(facade,'#d3a26d',0,2.40,2.68,2.14,.16,.74)
  lettering(facade,'18','PALMETTO LANE',0,1.61,2.60,.70,.39,0,'#385b58')
  for(const x of [-2.47,2.47]){
    block(facade,linen,x,1.63,2.49,1.62,1.33,.09)
    block(facade,'#9daaa1',x,1.63,2.56,1.44,1.16,.05)
    block(facade,'#e4b484',x,1.56,2.595,1.29,.91,.018)
    block(facade,linen,x,1.63,2.615,.056,1.22,.032)
    block(facade,linen,x,1.63,2.62,1.51,.065,.035)
    block(facade,'#68968b',x,2.38,2.62,1.97,.15,.66)
  }
  plant(facade,-1.18,.2,2.66,1.05)
  block(facade,'#d5b598',0,.095,2.85,4.55,.18,1.02)
  bakePaint(facade)
}
