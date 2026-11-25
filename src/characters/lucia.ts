import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import type { Sculpt } from './figurines'

type Pt = [number,number,number]

function patch(s:Sculpt, points:Pt[], indices:number[], color:string) {
  const surface=new BufferGeometry()
  surface.setAttribute('position',new Float32BufferAttribute(points.flat(),3))
  surface.setIndex(indices)
  surface.computeVertexNormals()
  s.add(surface,color,[0,0,0]);surface.dispose()
}

/** Front-facing, slightly convex ink and makeup shapes follow the curvature of the cheek. */
function ribbon(s:Sculpt, top:Pt[], bottom:Pt[], tint:string) {
  const pts:Pt[]=[], faces:number[]=[]
  for(let i=0;i<top.length;i++){
    pts.push(bottom[i],top[i])
    if(i>0){const j=i*2;faces.push(j-2,j,j-1,j,j+1,j-1)}
  }
  if(top[0][0]>top.at(-1)![0]) faces.reverse()
  patch(s,pts,faces,tint)
}

export function sculptLuciaFace(s:Sculpt,skin:string){
  // High cheekbones break inward below the cheek, ending in a rounded, narrow chin.
  s.form([[1.075,.008,.020,.068],[1.09,.051,.076,.070],[1.116,.088,.105,.065],
    [1.157,.123,.130,.050],[1.194,.151,.147,.037],[1.235,.180,.158,.033],
    [1.277,.216,.178,.023],[1.314,.235,.186,.014],[1.352,.236,.193,.008],
    [1.397,.234,.201,.003],[1.461,.229,.209,-.002],[1.531,.210,.199,-.008],
    [1.597,.162,.159,-.013],[1.638,.082,.085,-.012],[1.65,.004,.006]],skin,[0,0,0],44)
  const geo=s.parts.at(-1)!,color=geo.getAttribute('color'),pos=geo.getAttribute('position')
  const blush=new Color('#aa655d'),base=new Color(skin),paint=new Color()
  for(let i=0;i<pos.count;i++){
    const x=Math.abs(pos.getX(i)),y=pos.getY(i),z=pos.getZ(i)
    const flush=z>.09 ? .24*Math.exp(-((x-.156)**2/.002+(y-1.287)**2/.0008)):0
    paint.copy(base).lerp(blush,flush);color.setXYZ(i,paint.r,paint.g,paint.b)
  }
  // The almond apertures are drawn on the face, with tapered canthi and upper lashes.
  for(const side of [-1,1]){
    const p=(x:number,y:number,z:number):Pt=>[side*x,y,z]
    s.oval(p(.226,1.300,.015),[.032,.054,.030],skin,[0,0,side*.18])
    s.oval(p(.248,1.303,.031),[.013,.031,.013],'#ae7466')
    s.line([p(.232,1.263,.043),p(.228,1.243,.045),p(.242,1.234,.047),p(.255,1.248,.041),p(.247,1.266,.035)],.0046,'#d9ac69',9)
    const outline=[
      p(.033,1.335,.201),p(.053,1.348,.206),p(.083,1.359,.205),
      p(.112,1.358,.193),p(.141,1.350,.173),p(.161,1.350,.154)]
    const lower=[
      p(.033,1.335,.201),p(.053,1.327,.206),p(.083,1.321,.205),
      p(.112,1.324,.193),p(.141,1.336,.173),p(.161,1.350,.154)]
    ribbon(s,outline,lower,'#f5e8d8')
    // Eyes face the player, with the upper iris tucked under the lid.
    s.oval(p(.085,1.339,.205),[.021,.020,.006],'#45382e',[0,side*.31,0])
    s.oval(p(.085,1.338,.209),[.016,.016,.005],'#836142',[0,side*.31,0])
    s.oval(p(.084,1.341,.213),[.0095,.012,.0034],'#251c20')
    s.oval([side*.085-.004,1.348,.216],[.0045,.0047,.0024],'#ffefdf')
    const lashTop=outline.map(([x,y,z],i):Pt=>[x,y+[0,.003,.005,.005,.004,.002][i],z+.002])
    ribbon(s,lashTop,outline,'#382726')
    ribbon(s,[p(.139,1.354,.175),p(.162,1.353,.156),p(.179,1.357,.139)],
      [p(.139,1.349,.175),p(.162,1.346,.156),p(.179,1.357,.139)],'#382726')
    s.line([p(.053,1.36,.202),p(.09,1.373,.197),p(.125,1.368,.18)],.0025,'#aa7769')
    // Narrow tail and an arched outer third, rather than a full-width bar.
    ribbon(s,[p(.038,1.387,.203),p(.070,1.398,.199),p(.109,1.41,.188),p(.136,1.411,.176),p(.169,1.396,.146)],
      [p(.038,1.378,.204),p(.070,1.389,.20),p(.109,1.402,.189),p(.136,1.406,.177),p(.169,1.396,.146)],'#59382f')
    s.oval(p(.019,1.267,.213),[.018,.011,.017],skin)
    s.oval(p(.019,1.261,.223),[.007,.003,.003],'#a36b5c')
  }
  s.oval([0,1.304,.194],[.022,.057,.026],skin,[-.18,0,0])
  s.oval([0,1.273,.216],[.026,.021,.022],skin)
  const xs=[-.059,-.040,-.018,0,.018,.040,.060]
  const lipLine=[1.202,1.203,1.202,1.201,1.202,1.204,1.206]
  const upper=[1.202,1.209,1.217,1.212,1.217,1.211,1.206]
  const lowerLip=[1.202,1.195,1.19,1.189,1.192,1.198,1.206]
  const lips=(ys:number[],depth:number):Pt[]=>xs.map((x,i)=>[x,ys[i],depth-.016*(x/.06)**2])
  ribbon(s,lips(upper,.202),lips(lipLine,.209),'#a54950')
  ribbon(s,lips(lipLine,.21),lips(lowerLip,.202),'#c36b6a')
  s.line(lips(lipLine,.210),.0019,'#8b4449',5)
}
