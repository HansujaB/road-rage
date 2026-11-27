import * as T from 'three'
import { addPalms } from '../world/palms'
import { mergeStatic } from '../world/mergeStatic'
import { bakePaint, block, oval } from './road-art'
import { HOME_WALLS } from './home-layout'

export function makeHomeGarden(scene:T.Scene) {
  const garden = new T.Group()
  garden.name = 'Palmetto Lane garden and bay'
  scene.add(garden)

  block(garden,'#769780',0,-.54,5,160,.29,33)
  block(garden,'#d6ccad',0,-.32,-10,160,.18,3)
  block(garden,'#efe1c2',0,-.12,-11.38,160,.27,.34)
  block(garden,'#75aba9',0,-.80,-45,180,.23,68)
  for (let i=0; i<48; i++) {
    const x=(i*43%109)-54, z=-12.5-(i*7%29)
    block(garden,i%3?'#a4c8bc':'#88b8af',x,-.677,z,1.1+i%4,.013,.11)
  }

  // A low far shore with stepped waterfront hotels visible above the roofline.
  block(garden,'#7d9e92',0,-.30,-45,155,1.4,5)
  for (let i=0; i<23; i++) {
    const x=(i-11)*5.9, z=-48-(i*7%11)
    const width=3.0+(i*2%4)*.55, height=2.2+(i*7%9)*.64
    const facade=['#aec2bc','#d7c7b0','#b4c7ca','#d5b9a8'][i%4]
    block(garden,facade,x,height*.5,z,width,height,3.4)
    block(garden,facade,x,height+.35,z,width*.68,.72,2.6)
    for (let y=1.1; y<height-.35; y+=1.15) {
      block(garden,'#869f9c',x,y,z+1.72,width*.77,.28,.07)
    }
  }

  const depth=HOME_WALLS.front-HOME_WALLS.back
  const midZ=(HOME_WALLS.front+HOME_WALLS.back)/2
  block(garden,'#c3b598',0,-.30,midZ,11.35,.20,depth+.46)
  block(garden,'#d9cdb0',0,-.27,HOME_WALLS.front+.57,13.75,.14,1.00)
  for (const side of [-1,1]) {
    block(garden,'#d9cdb0',side*6.38,-.28,midZ,1.02,.14,depth+.76)
    for(let i=0;i<6;i++){
      const x=side*(7.50+.21*Math.sin(i*1.8)), z=-4.1+i*1.45
      oval(garden,i%2?'#5e856c':'#739777',x,-.07,z,.78,.58,.91)
      oval(garden,'#82a17d',x+side*.16,.16,z-.18,.58,.43,.57)
    }
  }
  bakePaint(garden)

  const trees = new T.Group()
  garden.add(trees)
  addPalms(trees,[[-7.8,-2.2,-.65,4.9],[9.1,-5.8,-.80,5.5],[-16,-9.4,1.1,5.1],[17,-12,.8,4.8]])
  mergeStatic(trees)

  const sky = new T.Color()
  const haze = new T.Fog(sky, 16, 93)
  scene.background = sky
  scene.fog = haze
  return (rain:boolean) => {
    sky.set(rain ? '#c5d4d5' : '#c2e2e7')
    haze.color.copy(sky)
    haze.far = rain ? 76 : 93
  }
}
