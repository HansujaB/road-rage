import * as T from 'three'
import type { Mark } from './types'
import { bakePaint, block, card, lettering, oval, tube } from './road-art'
import { parkingBay } from './routes'

const cream='#f8e9c9',dark='#3f5258',red='#c84139'
function symbol(parent:T.Group,kind:string,x:number,label:string){
  const bottom = kind === 'stop' ? 2.15 : 2.11
  tube(parent,dark,x,bottom/2,.08,.065,bottom)
  card(parent,'traffic:'+kind+label,x,2.72,.08,1.32,1.32,0,(c,w,h)=>{
    const r=w*.46
    c.translate(w/2,h/2)
    c.beginPath()
    if(kind==='stop'){
      for(let i=0;i<8;i++){
        const a=(i+.5)*Math.PI/4,px=Math.cos(a)*r,py=Math.sin(a)*r
        if(i===0)c.moveTo(px,py);else c.lineTo(px,py)
      }
      c.closePath()
    }else c.arc(0,0,r,0,Math.PI*2)
    c.fillStyle=kind==='limit'?'#fff4db':red;c.fill()
    c.lineWidth=kind==='limit'?w*.09:w*.028;c.strokeStyle=kind==='limit'?red:cream;c.stroke()
    c.fillStyle=kind==='limit'?dark:cream
    if(kind==='no-entry'){c.fillRect(-r*.71,-r*.18,r*1.42,r*.36);return}
    c.font='bold '+(kind==='stop'?w*.26:w*.41)+'px Arial';c.textAlign='center';c.textBaseline='middle'
    c.fillText(kind==='stop'?'STOP':label,0,3)
  })
}
export function makeMark(mark: Mark){
  const g=new T.Group()
  const postX=mark.postOffset ?? Math.round(mark.x/36)*36-8.5-mark.x
  const {kind,label}=mark
  if(kind==='stop'||kind==='signal'){
    block(g,cream,0,.024,0,7.3,.025,.31)
    if(kind==='stop')symbol(g,kind,postX,'')
    else {
      tube(g,dark,postX,2.55,0,.095,5.1)
      block(g,dark,postX+1.4,5.05,0,2.9,.12,.12)
      block(g,'#252f37',postX+2.6,4.54,0,.66,1.45,.42)
      for(let i=0;i<3;i++) {
        const globe:T.Mesh=oval(g,'#413d39',postX+2.6,4.97-i*.42,.235,.183,.183,.061)
        globe.name='signal-'+['red','amber','green'][i]
        // Signal lamps retain their own material as the controller cycles.
        globe.material=new T.MeshBasicMaterial({color:'#393833'})
      }
    }
  }else if(kind==='pole'){
    tube(g,dark,0,1.45,0,.085,2.9)
    for(const y of [.65,1.30,1.95,2.60])tube(g,cream,0,y,0,.088,.23)
  }else if(kind==='limit')symbol(g,'limit',0,label||'40')
  else if(kind==='no-entry'){
    symbol(g,kind,0,'');g.rotation.y=-Math.PI/2
  }else if(kind==='crossing'){
    for(let i=0;i<12;i++)block(g,cream,-5+i*1.34,.023,0,.66,.022,3.2)
    tube(g,dark,postX,1.025,0,.065,2.05)
    card(g,'crossing-triangle',postX,2.63,0,1.27,1.25,0,(c,w,h)=>{
      c.beginPath();c.moveTo(w/2,12);c.lineTo(w-15,h-19);c.lineTo(15,h-19);c.closePath()
      c.fillStyle=cream;c.fill();c.strokeStyle=red;c.lineWidth=15;c.lineJoin='round';c.stroke()
      c.strokeStyle=dark;c.fillStyle=dark;c.lineWidth=12;c.lineCap='round'
      c.beginPath();c.arc(.52*w,.41*h,.042*w,0,Math.PI*2);c.fill()
      for(const line of [[.50,.5,.46,.65],[.49,.54,.60,.61],[.49,.54,.39,.61],[.46,.65,.37,.76],[.46,.65,.55,.76]]){
        c.beginPath();c.moveTo(line[0]*w,line[1]*h);c.lineTo(line[2]*w,line[3]*h);c.stroke()
      }
    })
  }else if(kind==='pothole'){
    oval(g,'#82746b',0,.016,0,1.26,.026,.88)
    oval(g,'#363d40',.05,.037,.07,1.07,.028,.73)
    oval(g,'#677b7d',.18,.051,.17,.77,.021,.40)
  }else if(kind==='flood'){
    block(g,'#62858d',0,.024,0,17.8,.044,26)
    for(let i=0;i<16;i++)block(g,i%2?'#7a9999':'#88a3a3',-7+(i*7)%15,.055,-12+(i*11)%24,.9+(i%4)*.36,.012,.08)
  }else if(kind==='barricade'||kind==='rail'){
    const width=kind==='rail'?7:4.6
    for(const side of [-1,1]){
      tube(g,dark,side*width*.4,.53,0,.095,1)
      block(g,dark,side*width*.4,.16,0,.4,.15,.7)
    }
    if(label!=='CLEAR'){
      block(g,cream,0,.87,0,width,.43,.17)
      for(let j=0;j<6;j++)block(g,'#cd684d',(j-2.5)*width/6,.87,.091,width/14,.42,.023).rotation.z=-.18
    }
  }else if(kind==='speedbreaker'){
    for(let i=0;i<12;i++)oval(g,i%2?'#ad9256':'#4d4b42',-3.02+i*.55,.026,0,.31,.135,.59)
  }else{
    const bg=kind==='hospital'?'#9e514c':kind==='diversion'?'#a16d43':'#347673'
    const caption=label || ({checkpoint:'POLICE • PULL IN',diversion:'← DIVERSION',school:'SCHOOL'} as Record<string,string>)[kind] || kind.toUpperCase()
    const center = 2.97, height = .82, width = 2.87, thickness = .10
    const bottom = center - height / 2
    tube(g,dark,postX,bottom/2,0,.082,bottom)
    block(g,dark,postX,center,0,width,height,thickness)
    const face = thickness / 2 + .006
    lettering(g,caption,'',postX,center,face,width,height,0,bg)
    if (['workshop','hospital','delivery','parking'].includes(kind)) {
      lettering(g,caption,'',postX,center,-face,width,height,Math.PI,bg)
    }
    if(['workshop','delivery','hospital','parking','checkpoint'].includes(kind)){
      const color=kind==='checkpoint'?'#e5bf76':'#8ec1b2'
      const {halfWidth,halfLength}=parkingBay
      for(const x of [-halfWidth,halfWidth])block(g,color,x,.026,0,.09,.019,2*halfLength+.08)
      for(const z of [-halfLength,halfLength])block(g,color,0,.026,z,2*halfWidth+.08,.02,.1)
    }
  }
  bakePaint(g)
  g.position.set(mark.x,0,-mark.d)
  g.rotation.y -= mark.heading ?? 0
  return g
}
