import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Quaternion, Vector3 } from 'three'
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

// Both sculptures use this cross-section profile so the hair follows the actual skull.
const headProfile: [number, number, number, number][] =
  [[1.075,.008,.020,.068],[1.09,.051,.076,.070],[1.116,.088,.105,.065],
    [1.157,.123,.130,.050],[1.194,.151,.147,.037],[1.235,.180,.158,.033],
    [1.277,.216,.178,.023],[1.314,.235,.186,.014],[1.352,.236,.193,.008],
    [1.397,.234,.201,.003],[1.461,.229,.209,-.002],[1.531,.210,.199,-.008],
    [1.597,.162,.159,-.013],[1.638,.082,.085,-.012],[1.65,.004,.006,0]]

export function sculptLuciaFace(s:Sculpt,skin:string){
  s.form(headProfile,skin,[0,0,0],44)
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
      p(.030,1.344,.202),p(.052,1.368,.208),p(.085,1.378,.207),
      p(.117,1.374,.196),p(.146,1.363,.176),p(.171,1.364,.150)]
    const lower=[
      p(.030,1.344,.202),p(.052,1.321,.208),p(.085,1.313,.207),
      p(.117,1.319,.196),p(.146,1.340,.176),p(.171,1.364,.150)]
    ribbon(s,outline,lower,'#f5e8d8')
    // Eyes face the player, with the upper iris tucked under the lid.
    s.oval(p(.086,1.346,.209),[.032,.030,.008],'#34282a',[0,side*.31,0])
    s.oval(p(.086,1.347,.214),[.025,.025,.006],'#201d23',[0,side*.31,0])
    s.oval([side*.086-.008,1.359,.220],[.0055,.006,.0028],'#fff5e4')
    const lashTop=outline.map(([x,y,z],i):Pt=>[x,y+[0,.003,.005,.005,.004,.002][i],z+.002])
    ribbon(s,lashTop,outline,'#382726')
    ribbon(s,[p(.143,1.366,.177),p(.166,1.368,.156),p(.185,1.377,.134)],
      [p(.143,1.360,.177),p(.166,1.357,.156),p(.185,1.377,.134)],'#382726')
    // Narrow tail and an arched outer third, rather than a full-width bar.
    ribbon(s,[p(.038,1.387,.203),p(.070,1.398,.199),p(.109,1.41,.188),p(.136,1.411,.176),p(.169,1.396,.146)],
      [p(.038,1.378,.204),p(.070,1.389,.20),p(.109,1.402,.189),p(.136,1.406,.177),p(.169,1.396,.146)],'#59382f')
    s.oval(p(.019,1.267,.213),[.018,.011,.017],skin)
    s.oval(p(.019,1.261,.223),[.007,.003,.003],'#a36b5c')
  }
  s.oval([0,1.304,.194],[.022,.057,.026],skin,[-.18,0,0])
  s.oval([0,1.273,.216],[.026,.021,.022],skin)
  const xs=[-.059,-.040,-.018,0,.018,.040,.060]
  const lipLine=[1.217,1.207,1.204,1.202,1.205,1.21,1.223]
  const upper=[1.217,1.211,1.214,1.211,1.215,1.215,1.223]
  const lowerLip=[1.217,1.202,1.196,1.193,1.198,1.206,1.223]
  const lips=(ys:number[],depth:number):Pt[]=>xs.map((x,i)=>[x,ys[i],depth-.016*(x/.06)**2])
  ribbon(s,lips(upper,.202),lips(lipLine,.209),'#a54950')
  ribbon(s,lips(lipLine,.21),lips(lowerLip,.202),'#c36b6a')
  s.line(lips(lipLine,.210),.0019,'#8b4449',5)
}

/** A lock has a broad elliptical cross section that narrows continuously to a tip. */
function lock(s:Sculpt, path:Pt[], width:number, depth:number, tint:string, thinTip=true){
  const spline=new CatmullRomCurve3(path.map(p=>new Vector3(...p)))
  const pts:Pt[]=[],faces:number[]=[]
  const steps=20,sides=10
  const previousTangent=spline.getTangent(0)
  const axis=Math.abs(previousTangent.x)>.95 ? new Vector3(0,0,1) : new Vector3(1,0,0)
  const wide=axis.clone().addScaledVector(previousTangent,-axis.dot(previousTangent)).normalize()
  const turn=new Quaternion()
  for(let i=0;i<=steps;i++){
    const t=i/steps,center=spline.getPoint(t),tangent=spline.getTangent(t)
    wide.applyQuaternion(turn.setFromUnitVectors(previousTangent,tangent))
    previousTangent.copy(tangent)
    const across=new Vector3().crossVectors(tangent,wide).normalize()
    const radius=thinTip?Math.max(.027,Math.sin(Math.PI*(.13+.87*t))**.65):.88+.12*Math.sin(Math.PI*t)
    for(let j=0;j<sides;j++){
      const a=j*2*Math.PI/sides
      const v=center.clone().addScaledVector(wide,width*radius*Math.cos(a)).addScaledVector(across,depth*radius*Math.sin(a))
      pts.push(v.toArray() as Pt)
      if(i>0){const p=(i-1)*sides+j,q=(i-1)*sides+(j+1)%sides;faces.push(p,q,p+sides,q,q+sides,p+sides)}
    }
  }
  patch(s,pts,faces,tint)
}

export function sculptLuciaHair(s:Sculpt){
  const dark='#3b2727',mid='#53332e',warm='#71463a'
  function scalp(angle:number,u:number):Pt {
    const front=Math.cos(angle)
    const hairline=1.365+.132*Math.max(front,0)**2-.132*Math.max(-front,0)+.01*Math.sin(2*angle)
    const y=hairline+(1.65-hairline)*u
    const upper=headProfile.findIndex(ring=>ring[0]>=y-1e-8)
    const [y0,w0,d0,z0]=headProfile[upper-1], [y1,w1,d1,z1]=headProfile[upper]
    const t=(y-y0)/(y1-y0)
    const cover=.018+.005*Math.sin(Math.PI*u)
    return [Math.sin(angle)*(w0+(w1-w0)*t+cover), y+.022*u*u,
      z0+(z1-z0)*t+front*(d0+(d1-d0)*t+cover)]
  }
  const vertices:Pt[]=[],tris:number[]=[]
  const rings=32,sectors=64
  for(let i=0;i<=rings;i++) for(let j=0;j<sectors;j++){
    vertices.push(scalp(j*2*Math.PI/sectors,i/rings))
    if(i<rings){const p=i*sectors+j,q=i*sectors+(j+1)%sectors;tris.push(p,q,p+sectors,q,q+sectors,p+sectors)}
  }
  const crown=vertices.push([0,1.677,0])-1
  for(let j=0;j<sectors;j++)tris.push(rings*sectors+j,rings*sectors+(j+1)%sectors,crown)
  patch(s,vertices,tris,dark)
  // Shallow swept sections carry the rear hair up from the nape to the tie.
  for(let i=0;i<9;i++){
    const angle=1.64+i*.37
    const sweep=[.04,.22,.44,.64,.78,.87].map(u=>scalp(angle+(3.57-angle)*u*.75,u))
    lock(s,sweep,.006,.004,i%3===0?'#5c3b32':'#4a302b')
  }
  // A side part sweeps across the forehead and back above the ear.
  for(let i=0;i<3;i++){
    const n=i*.012
    lock(s,[[-.083+n,1.597+n*.8,.148-n],[-.022+n,1.565+n,.180-n*.5],
      [.09+n,1.527+n,.187-n*.75],[.183+n*.5,1.499+n*.6,.152-n],
      [.224,1.454+n*.25,.084-n*.5],[.226,1.401,-.012]],.055,.025,i===1?'#563730':mid)
  }
  for(let i=0;i<4;i++){
    const n=i*.013
    lock(s,[[-.071-n,1.59+n,.154-n],[-.124-n,1.547+n,.172-n],[-.195-n*.5,1.494+n,.133-n],
      [-.225,1.448,.077-n],[-.218,1.365,.036-n]],.033,.022,i%2===0?mid:dark)
  }
  // Continually tapered face-framing curls follow the temples, clear of the eyes.
  lock(s,[[-.152,1.547,.148],[-.208,1.483,.139],[-.194,1.421,.171],[-.159,1.364,.179],
    [-.174,1.308,.160],[-.203,1.266,.122],[-.188,1.229,.106]],.022,.017,mid)
  lock(s,[[.179,1.513,.132],[.218,1.447,.109],[.211,1.385,.141],
    [.184,1.348,.154],[.190,1.315,.137]],.016,.012,mid)
  // Lift the tied crown above the scalp, then fan the ponytail out to one side.
  s.oval([-.079,1.667,-.126],[.118,.113,.117],dark)
  s.oval([-.138,1.69,-.177],[.074,.064,.061],'#8f534e')
  const swatches=[mid,dark,'#634034','#49302b',warm]
  for(let i=0;i<16;i++){
    const angle=i*2*Math.PI/16, ox=Math.cos(angle),oz=Math.sin(angle)
    const h=.031*oz
    lock(s,[[-.111+ox*.027,1.69+h*.3,-.161+oz*.024],
      [-.191+ox*.057,1.774+h,-.207+oz*.050],[-.267+ox*.068,1.721+h,-.195+oz*.063],
      [-.300+ox*.080,1.597+h,-.172+oz*.079],[-.337+ox*.080,1.49+h,-.139+oz*.087],
      [-.351+ox*.072,1.375+h,-.115+oz*.076],[-.351+ox*.060,1.262+h,-.083+oz*.065],
      [-.335+ox*.046,1.164+h,-.06+oz*.046],[-.295+ox*.018,1.097+h*.35,-.024+oz*.023]],
      .045,.041,swatches[i%swatches.length])
  }
  // A few raised highlights follow the direction of the sweep.
  for(let i=0;i<4;i++){
    const n=i*.012
    lock(s,[[-.060+n,1.597+n,.155-n],[.028+n,1.556+n,.194-n],[.115+n,1.524+n,.186-n],
      [.191+n*.4,1.491+n,.147-n],[.217,1.456,.097-n]],.004,.003,'#835647')
  }
}
