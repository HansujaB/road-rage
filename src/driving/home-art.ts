import * as T from 'three'
import { bakePaint, block, card, lettering, oval, paint, rod, tube } from './road-art'
import { HOME_BED, HOME_WALLS } from './home-layout'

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
  const woven=card(g,'palmetto-woven-rug',-1.99,.042,.29,3.83,2.63,0,(c,w,h)=>{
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

function kitchen(room:T.Group){
  const g=new T.Group();g.position.set(.67,0,-.62);room.add(g)
  // Handmade square backsplash, set behind the sink and the shelves.
  block(g,'#c0ad96',2.91,1.39,-3.038,3.03,.95,.055)
  for(let row=0;row<3;row++)for(let col=0;col<10;col++){
    const colors=['#e1c9a2','#cadaac','#d4cab1','#c9d5c3']
    block(g,colors[(row*7+col*3)%4],1.54+col*.305,1.104+row*.287,-2.996,.291,.274,.025)
  }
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
  // Enamel icebox and a pair of recipe cards held in place by magnets.
  block(g,'#d2b389',4.21,.90,-2.76,.81,1.79,.76)
  block(g,'#e3cba3',4.21,1.46,-2.35,.78,.57,.08)
  block(g,'#dbbc94',4.21,.63,-2.35,.78,.96,.08)
  block(g,teak,3.94,.98,-2.287,.044,.29,.044)
  for(const [x,y,tilt] of [[4.21,1.41,-.12],[4.41,1.49,.11]]){
    block(g,'#f1dfba',x,y,-2.296,.16,.21,.014).rotation.z=tilt
    oval(g,'#bc6554',x,y+.08,-2.279,.025,.025,.013)
  }
  for(const [x,y,z] of [[1.58,1.015,-2.65],[1.69,1.015,-2.60],[1.62,1.08,-2.65]]){
    oval(g,'#d09b48',x,y,z,.067,.059,.063)
  }
}

function doubleBed(room:T.Group){
  const bed=new T.Group()
  bed.name='Shared double bed';bed.position.set(HOME_BED.x,0,HOME_BED.z);bed.rotation.y=HOME_BED.yaw;room.add(bed)
  for(const x of [-1.13,1.13])for(const z of [-1.22,1.22])tube(bed,dark,x,.17,z,.072,.31)
  block(bed,teak,0,.30,0,2.50,.28,2.79)
  block(bed,'#b88663',0,.40,1.39,2.55,.15,.09)
  block(bed,teak,0,.74,-1.36,2.53,1.00,.14)
  for(let i=0;i<9;i++)block(bed,'#bd9675',-1.07+i*.268,.88,-1.275,.21,.53,.055)
  block(bed,'#e7c595',0,.55,0,2.44,.32,2.66)
  block(bed,'#f4dcac',0,.70,0,2.45,.08,2.65)
  // Two separate piped linen pillows make both sides of the bed legible.
  for(const side of [-1,1]){
    const pillow=new T.Group()
    pillow.position.set(side*.61,.82,-.90);pillow.rotation.y=side*.045;bed.add(pillow)
    oval(pillow,'#cda679',0,-.012,0,.515,.125,.298)
    oval(pillow,'#f4dfb4',0,.018,0,.51,.144,.294)
    block(pillow,'#d2bc93',side*.34,.089,0,.028,.031,.37)
  }
  block(bed,'#456b79',0,.69,.39,2.51,.22,1.95)
  block(bed,'#6c9398',0,.805,.39,2.46,.058,1.96)
  for(let i=0;i<6;i++){
    const z=-.40+i*.28
    block(bed,'#90acab',0,.837,z,2.41,.012,.024)
  }
  block(bed,'#d7aa78',0,.836,-.47,2.48,.065,.28)
  block(bed,'#e6c190',0,.874,-.52,2.47,.014,.045)
  // A folded woven throw drapes over the footboard.
  block(bed,'#b76c57',0,.851,1.01,2.50,.07,.54)
  block(bed,'#ac604f',0,.72,1.296,2.50,.29,.04)
  for(const z of [.80,.86,1.20])block(bed,'#e4b183',0,.889,z,2.44,.012,.032)
}

function livingRoom(g:T.Group){
  const sofa=new T.Group()
  sofa.position.set(-4.83,0,.32);sofa.rotation.y=Math.PI/2;g.add(sofa)
  for(const x of [-1.06,1.06])for(const z of [-.26,.26])tube(sofa,dark,x,.11,z,.052,.20)
  block(sofa,'#975546',0,.34,0,2.52,.48,.78)
  block(sofa,'#b76d57',0,.72,-.35,2.54,.76,.22)
  for(const side of [-1,1]){
    block(sofa,'#c98767',side*1.21,.59,.03,.21,.49,.90)
    block(sofa,'#d69a79',side*.55,.59,.07,1.05,.20,.68)
    block(sofa,side<0?'#537a78':'#e7b76e',side*.78,.83,-.17,.45,.40,.19).rotation.z=side*.17
  }
  block(sofa,'#648a88',.94,.739,.14,.31,.078,.62)
  block(sofa,'#678e8d',.94,.505,.46,.31,.45,.056)
  for(const x of [.817,.86,1.052])block(sofa,'#e4bf88',x,.742,.14,.016,.086,.62)
  framedPrint(g,-3.15,2.01,-3.68,1.13,.79,0)
  tube(g,teak,-4.97,.70,2.22,.034,1.39)
  tube(g,brass,-4.97,.09,2.22,.21,.095)
  const shade=new T.Mesh(new T.CylinderGeometry(.15,.25,.31,16),new T.MeshBasicMaterial({color:'#f9cd8e'}))
  shade.position.set(-4.97,1.51,2.22);g.add(shade)
  plant(g,-4.96,0,3.01,1.13)
  doubleBed(g)
  // Inlaid panel behind the bed, mounted on the right wall.
  const alcove=new T.Group()
  alcove.position.set(5.28,0,.65);alcove.rotation.y=-Math.PI/2;g.add(alcove)
  block(alcove,'#78958c',0,1.81,0,3.50,2.46,.055)
  for(const x of [-1.72,1.72])block(alcove,'#e3c299',x,1.82,.04,.042,2.42,.035)
  for(const y of [.62,3.01])block(alcove,'#e3c299',0,y,.04,3.47,.042,.035)
  framedPrint(alcove,-.40,2.13,.055,.60,.74,1)
  framedPrint(alcove,.37,2.13,.055,.60,.74,0)
  // Bedside record table, plate of keys and two worn album sleeves.
  const table=new T.Group()
  table.position.set(4.93,0,2.61);table.rotation.y=-Math.PI/2;g.add(table)
  for(const x of [-.26,.26])for(const z of [-.21,.21])tube(table,teak,x,.21,z,.035,.42)
  block(table,teak,0,.50,0,.70,.44,.57)
  block(table,'#754e3c',0,.50,.296,.60,.27,.026)
  for(let i=0;i<8;i++)block(table,['#777c71','#ba8163','#c6ab8c'][i%3],-.22+i*.046,.50,.32,.035,.21,.039)
  block(table,'#65564d',0,.748,.014,.52,.062,.40)
  tube(table,'#303a3b',-.024,.79,.015,.14,.018)
  tube(table,'#bb8964',-.024,.804,.015,.043,.012)
  rod(table,brass,[.19,.79,-.11],[.062,.813,.024],.010)
}

function makeFireplace(room:T.Group){
  const hearth=new T.Group()
  hearth.name='Lit tiled fireplace';hearth.position.set(-3.14,0,-3.55);room.add(hearth)
  const tile='#bc806b',trim='#deb68d'
  block(hearth,'#5d4948',0,.63,-.04,1.99,1.19,.36)
  block(hearth,'#352f35',0,.64,.151,1.48,.92,.042)
  for(let row=0;row<3;row++)for(let i=0;i<4;i++){
    block(hearth,(row+i)%2?'#51403d':'#59443f',-.54+i*.35,.32+row*.28,.182,.33,.25,.025)
  }
  for(const side of [-1,1])for(let row=0;row<4;row++){
    block(hearth,row%2?tile:trim,side*.93,.24+row*.27,.245,.32,.26,.46)
  }
  block(hearth,trim,0,1.15,.248,2.18,.19,.44)
  block(hearth,teak,0,1.30,.22,2.43,.13,.59)
  block(hearth,dark,0,1.22,.22,2.28,.045,.53)
  block(hearth,'#ba9c89',0,.073,.33,2.43,.14,.89)
  block(hearth,'#564847',0,.169,.32,1.58,.052,.48)
  for(let i=0;i<4;i++)rod(hearth,i%2?'#6c4738':'#705442',[-.54+i*.13,.22+i*.026,.50],[.36+i*.06,.23+i*.027,.28],.058)
  const embers=new T.MeshBasicMaterial({color:'#ff964f'})
  const coal=new T.SphereGeometry(.043,7,5)
  for(let i=0;i<12;i++){
    const c=new T.Mesh(coal,embers)
    c.position.set(-.57+i*.099,.233+Math.sin(i)*.015,.41+Math.cos(i*2)*.10)
    c.scale.set(1.36,.48,1);hearth.add(c)
  }
  const shape=new T.Shape()
  shape.moveTo(0,0);shape.bezierCurveTo(-.13,.07,-.15,.18,-.067,.34)
  shape.bezierCurveTo(-.025,.43,.009,.54,-.015,.65)
  shape.bezierCurveTo(.14,.51,.05,.37,.136,.29)
  shape.bezierCurveTo(.21,.19,.135,.023,0,0)
  const flame=new T.ShapeGeometry(shape,9)
  const orange=new T.MeshBasicMaterial({color:'#ff7b31',side:T.DoubleSide})
  const gold=new T.MeshBasicMaterial({color:'#ffd874',side:T.DoubleSide})
  const tongues:T.Group[]=[]
  for(let i=0;i<5;i++){
    const tongue=new T.Group();tongue.position.set(-.42+i*.207,.255,.404+(i%2)*.028)
    const outer=new T.Mesh(flame,orange);tongue.add(outer)
    const core=new T.Mesh(flame,gold);core.position.set(.022,0,.014);core.scale.set(.50,.57,1);tongue.add(core)
    tongues.push(tongue);hearth.add(tongue)
  }
  const glow=new T.PointLight('#ffad64',1.38,4.2,2)
  glow.position.set(0,.69,.58);hearth.add(glow)
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  return (seconds:number)=>{
    const t=reduced.matches?0:seconds
    for(let i=0;i<tongues.length;i++){
      const wave=Math.sin(t*3.9+i*1.9)+.29*Math.sin(t*6.6+i)
      tongues[i].scale.set(.94+.06*wave,.70+.25*Math.sin(i*.93)+.10*wave,1)
      tongues[i].rotation.z=.10*Math.sin(t*2.8+i)
    }
    glow.intensity=1.38+.15*Math.sin(t*3.9)+.065*Math.sin(t*6.6)
  }
}

function bayWindow(room:T.Group){
  const window=new T.Group()
  window.position.set(-5.31,2.045,-.44);window.rotation.y=Math.PI/2;room.add(window)
  // Transparent glazing leaves a true line of sight through the wall to the city.
  const pane=new T.Mesh(new T.PlaneGeometry(2.86,1.43),new T.MeshStandardMaterial({
    color:'#abc7bc',transparent:true,opacity:.085,roughness:.16,depthWrite:false,side:T.DoubleSide
  }))
  pane.position.z=.024;window.add(pane)
  for(const x of [-1.46,1.46])block(window,teak,x,0,0,.091,1.56,.13)
  for(const y of [-.742,.742])block(window,teak,0,y,0,2.98,.091,.13)
  for(const x of [-.485,.485])block(window,linen,x,0,.079,.046,1.42,.035)
  block(window,linen,0,.18,.079,2.88,.044,.035)
  block(window,teak,0,-.79,.075,3.16,.10,.29)
  rod(window,brass,[-1.72,.87,.12],[1.72,.87,.12],.024)
  for(const side of [-1,1])for(let i=0;i<4;i++){
    const x=side*(1.57-i*.088)
    block(window,i%2?'#be876f':'#cc9981',x,.05,.12+i%2*.021,.109,1.53,.058)
  }
}

function breakfastNook(room:T.Group){
  const nook=new T.Group()
  nook.name='Breakfast nook for two'
  nook.position.set(-3.55,0,HOME_WALLS.front-1.04);room.add(nook)
  tube(nook,teak,0,.72,0,.65,.085)
  tube(nook,brass,0,.38,0,.058,.63)
  tube(nook,dark,0,.077,0,.32,.085)
  for(const side of [-1,1]){
    const chair=new T.Group()
    chair.position.set(side*.84,0,0);chair.rotation.y=-side*Math.PI/2;nook.add(chair)
    for(const x of [-.17,.17])for(const z of [-.17,.17])tube(chair,teak,x,.23,z,.027,.43)
    block(chair,'#638277',0,.44,0,.45,.095,.42)
    for(const x of [-.17,.17])rod(chair,teak,[x,.43,-.17],[x,.85,-.23],.024)
    block(chair,'#78968a',0,.76,-.21,.43,.16,.067)
    const mug=new T.Group();mug.position.set(side*.34,.766,side*.12);nook.add(mug)
    tube(mug,side<0?'#ce886a':'#729891',0,.067,0,.065,.132)
    tube(mug,'#624634',0,.137,0,.050,.004)
    const handle=new T.Mesh(new T.TorusGeometry(.047,.010,6,14),new T.MeshStandardMaterial({color:side<0?'#ce886a':'#729891'}))
    handle.position.set(side*.070,.073,0);mug.add(handle)
  }
  oval(nook,'#94715c',.009,.778,.03,.15,.047,.10)
  for(let i=0;i<3;i++)oval(nook,i%2?'#d79f66':'#cfb087',Math.cos(i*2.5)*.075,.838,.03+Math.sin(i)*.04,.055,.048,.055)

  const bench=new T.Group()
  bench.name='Reading bench';bench.position.set(3.22,0,HOME_WALLS.front-.37);bench.rotation.y=Math.PI;room.add(bench)
  for(const x of [-.76,.76])for(const z of [-.17,.17])block(bench,teak,x,.20,z,.08,.37,.08)
  block(bench,teak,0,.41,0,1.86,.12,.56)
  block(bench,'#9cad93',0,.50,0,1.82,.11,.53)
  for(const x of [-.76,-.66])block(bench,'#e0c398',x,.561,0,.045,.014,.51)
  block(bench,'#506d71',.51,.589,.04,.29,.045,.20).rotation.y=.25
  block(bench,'#c19f83',.49,.626,.02,.26,.034,.18).rotation.y=.08
  plant(room,4.37,0,HOME_WALLS.front-.40,1.18)
  const gallery=new T.Group()
  gallery.position.set(3.22,0,HOME_WALLS.front-.03);gallery.rotation.y=Math.PI;room.add(gallery)
  framedPrint(gallery,0,1.78,.012,1.13,.65,1)
}

export function makeHome(scene:T.Scene){
  const room=new T.Group()
  room.name='Jason and Lucia’s apartment';scene.add(room)
  const plaster='#e6b99b', lower='#8baaa1'
  const {left,right,front,back}=HOME_WALLS
  const depth=front-back,width=right-left,mid=(back+front)/2
  // Keep room-sized faces in metre-scale tiles. Long triangles through the near
  // plane can spill across the screen on software WebGL, particularly underfoot.
  function panel(color:string,x:number,y:number,z:number,w:number,h:number,d:number){
    const geo=new T.BoxGeometry(w,h,d,Math.ceil(w/1.55),Math.ceil(h/1.55),Math.ceil(d/1.55))
    const mesh=new T.Mesh(geo,paint(color))
    mesh.position.set(x,y,z);room.add(mesh)
  }
  panel('#a77956',0,-.13,mid,width+.29,.23,depth+.28)
  const rows=Math.ceil(depth/.43),pitch=depth/rows
  for(let i=0;i<rows;i++){
    const z=back+(i+.5)*pitch
    panel(['#b98d6d','#c59879','#bd906f'][i%3],0,.001,z,width+.16,.025,pitch-.012)
    for(const x of [-4.1,-1.91,.28,2.47])panel('#aa7f64',x+(i%3)*.47,.016,z,.012,.008,.414)
  }
  // Left wall is framed around the actual bay window opening.
  panel(plaster,right+.10,1.64,mid,.20,3.28,depth+.12)
  for(const [z1,z2] of [[back,-1.90],[1.02,front]]){
    panel(plaster,left-.10,1.64,(z1+z2)*.5,.2,3.28,z2-z1)
  }
  panel(plaster,left-.10,.652,-.44,.20,1.304,2.92)
  panel(plaster,left-.10,3.03,-.44,.20,.50,2.92)
  for(const x of [left,right]){
    const inward=-Math.sign(x)
    panel(lower,x+inward*.02,.47,mid,.06,.96,depth)
    panel(linen,x+inward*.06,.98,mid,.08,.065,depth)
    panel(teak,x+inward*.05,.071,mid,.07,.14,depth)
    panel('#dabf9c',x+inward*.03,3.21,mid,.16,.13,depth)
  }
  for(const z of [back,front]){
    const inward=z===back?1:-1
    panel(plaster,0,1.64,z-inward*.10,width+.29,3.28,.20)
    panel(lower,0,.49,z+inward*.015,width+.02,.96,.04)
    panel(linen,0,1.0,z+inward*.038,width+.02,.07,.06)
    panel(teak,0,.071,z+inward*.038,width+.02,.14,.06)
    panel('#dabf9c',0,3.21,z+inward*.030,width+.21,.13,.16)
  }
  panel('#ece3d0',0,3.36,mid,width+.27,.16,depth+.24)
  for(const z of [back+2.83,front-2.57])panel('#d7c7ac',0,3.25,z,width+.06,.095,.13)
  for(const x of [-3.21,3.22]){
    tube(room,dark,x,3.19,-1.62,.012,.62)
    const shade=new T.Mesh(new T.ConeGeometry(.31,.27,20),new T.MeshBasicMaterial({color:'#e9ab73'}))
    shade.position.set(x,2.84,-1.62);room.add(shade)
    oval(room,'#ffe5af',x,2.73,-1.62,.20,.047,.20)
  }
  const entry=new T.Group();entry.position.z=-.62;room.add(entry)
  block(entry,teak,0,1.16,-3.09,1.41,2.35,.12)
  block(entry,'#4b7472',0,1.10,-3.00,1.17,2.19,.09)
  for(const y of [.61,1.49])block(entry,'#658883',0,y,-2.936,.86,.71,.031)
  oval(entry,brass,.43,1.02,-2.88,.055,.055,.053)
  lettering(entry,'18','PALMETTO LANE',0,1.63,-2.904,.52,.28,0,'#365857')
  block(entry,'#a97655',.06,.03,-2.53,1.37,.042,.63)
  // The pair leave their cap and spare car key on hooks beside the door.
  block(entry,teak,-1.24,1.49,-3.075,.78,.15,.095)
  for(const x of [-1.47,-1.20,-.98])rod(entry,brass,[x,1.48,-3.0],[x,1.49,-2.91],.021)
  oval(entry,'#4f5356',-1.47,1.48,-2.89,.149,.122,.095)
  oval(entry,'#4c494b',-1.47,1.404,-2.82,.153,.033,.118)
  tube(entry,brass,-.98,1.40,-2.915,.018,.13)
  block(entry,'#b86d68',-.98,1.31,-2.915,.064,.088,.029)
  rug(room);livingRoom(room);kitchen(room);bayWindow(room);breakfastNook(room)
  const updateFire=makeFireplace(room)
  bakePaint(room)
  const ambient=new T.HemisphereLight('#e9eff0','#a3948b',1.60)
  const sun=new T.DirectionalLight('#f5e7cf',1.78);sun.position.set(-6,5,3)
  const lamp=new T.PointLight('#ffc38d',1.7,4,2);lamp.position.set(-4.77,1.49,2.20)
  scene.add(ambient,sun,lamp)

  return updateFire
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
