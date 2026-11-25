import {
  BufferGeometry, CatmullRomCurve3, Color, Euler, Float32BufferAttribute, Group,
  Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, TubeGeometry, Vector3
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { sculptLuciaFace, sculptLuciaHair } from './lucia'

type XYZ = [number, number, number]
type Ring = [height: number, halfWidth: number, halfDepth: number, forward?: number, sideways?: number]
type Cast = 'jason' | 'lucia' | 'rider'
const studioPaint = new MeshStandardMaterial({ vertexColors: true, roughness: .79 })
const sphere = new SphereGeometry(1, 22, 14)
const smallSphere = new SphereGeometry(1, 12, 8)
const tinySphere = new SphereGeometry(1, 8, 6)
const cache = new Map<string, BufferGeometry>()

// Each painted sculpture is baked into one draw per independently moving joint.
export class Sculpt {
  parts: BufferGeometry[] = []
  add(geometry: BufferGeometry, tint: string, at: XYZ, scale: XYZ = [1,1,1], angle: XYZ = [0,0,0]) {
    const shape = geometry.clone()
    shape.deleteAttribute('uv')
    const transform = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...angle)), new Vector3(...scale))
    shape.applyMatrix4(transform)
    const color = new Color(tint)
    const count = shape.attributes.position.count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3)
    shape.setAttribute('color', new Float32BufferAttribute(colors,3))
    this.parts.push(shape)
  }
  oval(at: XYZ, scale: XYZ, tint: string, angle: XYZ = [0,0,0]) {
    const size = Math.max(...scale)
    this.add(size < .03 ? tinySphere : size < .09 ? smallSphere : sphere, tint, at, scale, angle)
  }
  form(rings: Ring[], tint: string, at: XYZ = [0,0,0], sides = 28) {
    const points: number[] = [], indices: number[] = []
    for (const [y,w,d,z=0,x=0] of rings) {
      for (let i=0; i<sides; i++) {
        const a = 2*Math.PI*i/sides
        points.push(x+w*Math.sin(a),y,z+d*Math.cos(a))
      }
    }
    for (let j=0; j<rings.length-1; j++) for (let i=0; i<sides; i++) {
      const a=j*sides+i, b=j*sides+(i+1)%sides
      indices.push(a,b,a+sides,b,b+sides,a+sides)
    }
    const shape=new BufferGeometry()
    shape.setAttribute('position',new Float32BufferAttribute(points,3)); shape.setIndex(indices)
    shape.computeVertexNormals()
    this.add(shape,tint,at); shape.dispose()
  }
  line(points: XYZ[], radius: number, tint: string, sides=6) {
    const path=new CatmullRomCurve3(points.map(p=>new Vector3(...p)))
    const tube=new TubeGeometry(path,Math.max(5,points.length*3),radius,sides,false)
    this.add(tube,tint,[0,0,0]); tube.dispose()
  }
  limb(a: XYZ,b: XYZ,width: number,depth: number,tint: string) {
    const start=new Vector3(...a),end=new Vector3(...b),axis=end.clone().sub(start)
    const rotation=new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),axis.clone().normalize()))
    this.oval(start.lerp(end,.5).toArray() as XYZ,[width,axis.length()*.60,depth],tint,[rotation.x,rotation.y,rotation.z])
  }
  bake() {
    const geometry=mergeGeometries(this.parts)!
    for(const part of this.parts) part.dispose()
    geometry.computeBoundingSphere()
    return geometry
  }
}

function part(key:string, build:(sculpt:Sculpt)=>void) {
  let geo=cache.get(key)
  if(!geo){const s=new Sculpt();build(s);geo=s.bake();cache.set(key,geo)}
  const mesh=new Mesh(geo,studioPaint)
  mesh.castShadow=true; mesh.receiveShadow=true
  return mesh
}
const hair='#332321', hairLight='#654437', edge='#29272a', ivory='#f6ebd6'
function drawFace(s:Sculpt,kind:Cast,skin:string) {
  const female=kind==='lucia'
  const cheek=new Color(skin).lerp(new Color('#b65e4d'),.25).getStyle()
  const lip=female?'#b25754':'#986257'
  // Profile rings narrow through the chin and swell beneath the cheekbones.
  s.form([[1.078,.033,.043,.074],[1.107,.097,.103,.066],[1.145,.151,.14,.043],
    [1.216,.202,.17,.022],[1.285,.229,.19,.014],[1.37,.242,.202,.005],
    [1.465,.24,.213,-.004],[1.55,.207,.193,-.009],[1.615,.13,.134,-.011],[1.642,.004,.004]],skin)
  for(const side of [-1,1]) {
    s.oval([side*.234,1.322,.01],[.043,.065,.038],skin,[0,0,side*.14])
    s.oval([side*.254,1.323,.033],[.020,.038,.016],cheek)
    if(female) s.oval([side*.248,1.266,.035],[.014,.016,.014],'#e0b25e')
    const x=side*.097
    // Almond whites overlap the lid just enough to create a clean lash silhouette.
    s.oval([x,1.345,.178],[.072,.038,.028],edge,[0,side*.27,side*.09])
    s.oval([x,1.34,.182],[.067,.031,.03],'#eee2ce',[0,side*.27,side*.08])
    s.oval([x-side*.005,1.34,.209],[.026,.028,.008],female?'#694d31':'#64705a')
    s.oval([x-side*.005,1.34,.215],[.014,.020,.006],'#201c20')
    s.oval([x-.008,1.350,.221],[.006,.006,.004],'#fff6e2')
    s.line([[side*.036,1.383,.203],[side*.085,1.399,.200],[side*.134,1.409,.177],[side*.17,1.402,.151]],female?.009:.012,hair)
    s.line([[side*.042,1.345,.203],[side*.097,1.369,.206],[side*.157,1.351,.171]],.005,edge)
    s.line([[side*.055,1.306,.197],[side*.104,1.303,.19],[side*.146,1.314,.17]],.003,cheek)
    s.oval([side*.024,1.268,.213],[.025,.018,.026],skin)
    s.oval([side*.025,1.259,.230],[.008,.004,.006],'#865749')
  }
  s.oval([0,1.31,.196],[.033,.072,.042],skin,[-.16,0,0])
  s.oval([0,1.275,.226],[.035,.028,.029],skin)
  s.line([[-.066,1.203,.187],[-.025,1.207,.202],[0,1.204,.207],[.024,1.207,.202],[.061,1.209,.19]],female?.009:.006,lip)
  s.oval([0,1.191,.194],[.046,.011,.011],female?'#ca7770':'#bb8271')
  if(kind==='jason'){
    const stubble='#795747'
    for(const side of [-1,1]){
      s.line([[side*.212,1.32,.087],[side*.196,1.249,.108],[side*.164,1.198,.138],[side*.116,1.155,.158],[side*.063,1.128,.148]],.012,stubble)
      for(let i=0;i<30;i++){
        const f=(i%10)/10, row=Math.floor(i/10)
        const x=side*(.055+.125*f),y=1.137+.080*f+row*.009
        const z=.16-.035*f+row*.004
        s.oval([x,y,z],[.0028,.005,.003],stubble)
      }
    }
    s.oval([0,1.135,.169],[.054,.022,.007],stubble)
  }
}

function drawHair(s:Sculpt,kind:Cast) {
  const female=kind==='lucia'
  s.form([[1.41,.236,.203,-.013],[1.485,.249,.211,-.01],[1.56,.229,.198,-.011],
    [1.625,.181,.16,-.014],[1.674,.1,.094,-.014],[1.685,.004,.004]],hair)
  for(const side of [-1,1]){
    s.oval([side*.218,1.403,-.025],[.033,.09,.109],hair,[0,0,-side*.12])
    s.oval([side*.21,1.365,.08],[.018,.06,.033],hair)
  }
  if(kind==='jason'){
    const cap='#3b4042'
    s.form([[1.452,.243,.222,-.01],[1.467,.254,.225,-.011],[1.51,.255,.227,-.011],
      [1.581,.235,.214,-.014],[1.646,.177,.177,-.016],[1.683,.101,.109,-.017],[1.697,.005,.006]],cap)
    s.form([[1.45,.245,.224,-.009],[1.466,.256,.228,-.011],[1.477,.254,.227,-.011]],'#292f31')
    s.oval([0,1.461,-.227],[.197,.022,.161],cap,[.085,0,0])
    s.oval([0,1.698,-.019],[.019,.009,.02],cap)
    for(const sign of [-1,1]){
      s.line([[0,1.689,-.015],[sign*.105,1.65,.103],[sign*.146,1.566,.167],[sign*.152,1.47,.171]],.003,'#74716b')
      s.oval([sign*.056,1.463,.215],[.059,.010,.007],'#555855')
    }
    s.oval([0,1.47,.215],[.041,.02,.007],'#2b2524')
  } else {
    const strands=female?20:10
    for(let i=0;i<strands;i++){
      const a=(i/strands)*Math.PI*2,dx=Math.sin(a),dz=Math.cos(a)
      s.line([[dx*.22,1.422,.187*dz],[dx*.241,1.50,.205*dz],[dx*.178,1.607,.16*dz-.022],[dx*.06,1.65,-.095]],female?.013:.009,i%3===0?hairLight:hair)
    }
    if(female){
      s.oval([0,1.657,-.137],[.125,.084,.125],hair)
      for(let i=0;i<12;i++){
        const a=i*.524,px=Math.sin(a)*.105,pz=Math.cos(a)*.066
        s.line([[px*.35,1.687,-.123],[px*.95,1.655,-.224+pz],[px*1.2,1.55,-.298+pz],[px*.9+.04,1.4,-.272+pz],[px*.56+.062,1.30,-.234+pz]],.026,i%4===0?hairLight:hair)
      }
      for(const j of [-1,1]) s.line([[j*.082,1.60,.164],[j*.17,1.52,.173],[j*.19,1.431,.163],[j*.17,1.369,.18],[j*.188,1.302,.154]],.017,hair)
    }
  }
}

export function makeFigure(kind:Cast,jacket='#e8e1cb',skin='#c99778'){
  const female=kind==='lucia',hero=kind!=='rider'
  const top=kind==='jason'?ivory:female?'#d02c70':jacket
  const pants=kind==='jason'?'#545849':female?'#304771':'#464e5b'
  const key=[kind,top,skin].join('-')
  const g=new Group(), upper=new Group(),left=new Group(),right=new Group()
  const arms=[new Group(),new Group()]
  g.add(upper,left,right,...arms)
  upper.add(part(key+'-body',s=>{
    if(female) s.form([[.56,.146,.101],[.63,.137,.102],[.69,.125,.091],[.75,.134,.099]],skin)
    else s.form([[.50,.13,.09],[.54,.16,.112],[.61,.145,.109],[.69,.127,.095],[.80,.15,.10],[.94,.18,.118],[1.035,.178,.098],[1.066,.095,.068]],skin)
    s.oval([0,1.059,-.006],[.088,.11,.074],skin)
    if(female) {
      s.form([[.706,.136,.105],[.722,.137,.108],[.762,.141,.112],[.823,.157,.119],
        [.89,.174,.131,.008],[.941,.174,.123,.005],[.980,.187,.106],[1.002,.161,.087],[1.014,.087,.071]],top)
      s.form([[.71,.138,.107],[.726,.14,.109]],'#b62760')
      s.line([[-.113,1.004,.041],[-.074,.985,.092],[0,.977,.108],[.074,.985,.092],[.113,1.004,.041]],.006,'#a92754')
    } else s.form([[.582,.149,.108],[.78,.145,.11],[.86,.166,.12],[.943,.185,.123],[.994,.151,.103]],top)
    for(const j of [-1,1]){
      if (!female) {
        s.limb([j*.123,.945,.048],[j*.097,1.036,-.005],.037,.073,top)
        s.line([[j*.116,1.026,.049],[j*.083,.984,.088],[j*.035,.966,.122],[0,.961,.128]],.009,top)
        s.line([[j*.124,.675,.052],[j*.08,.671,.09],[j*.05,.658,.103]],.004,'#c9bfae')
      }
    }
    s.form([[.48,.126,.099],[.515,.154,.116],[.582,.154,.109],[.603,.148,.107]],pants)
    if(female) {
      s.form([[.55,.167,.116],[.586,.162,.116],[.65,.137,.103],[.667,.131,.099]],pants)
      s.form([[.639,.142,.105],[.661,.136,.102],[.671,.13,.10]],'#425c83')
      s.oval([0,.652,.107],[.008,.008,.005],'#cb9868')
      for(const side of [-1,1])s.line([[side*.057,.638,.095],[side*.084,.609,.090],[side*.131,.593,.068]],.003,'#9b927b')
    } else {
      s.form([[.576,.155,.111],[.598,.156,.113],[.609,.15,.108]],'#473c32')
      s.oval([0,.594,.117],[.029,.018,.006],'#a99a78')
    }
    if(kind==='jason'){
      s.line([[-.065,1.034,.066],[-.048,.985,.112],[.011,.913,.13],[.066,1.025,.077]],.004,'#a69e87')
      s.oval([.009,.905,.131],[.013,.021,.005],'#b8b9ab',[0,0,-.25])
    }
    if (female) sculptLuciaFace(s,skin)
    else drawFace(s,kind,skin)
    if (female) sculptLuciaHair(s)
    else drawHair(s,kind)
  }))
  for(const [i,side] of [-1,1].entries()){
    const leg=i===0?left:right
    leg.position.set(side*.084,.53,0)
    leg.add(part(key+'-leg'+side,s=>{
      s.form([[-.414,.073,.073,.004],[-.397,.087,.081,.005],[-.36,.077,.072,.002],[-.319,.083,.071,-.01],
        [-.274,.075,.068],[-.236,.084,.077,.012],[-.207,.084,.083,.013],[-.157,.086,.087,.004],[-.092,.098,.094],[.001,.095,.092],[.031,.064,.061]],pants)
      if(!female) {
        s.oval([side*.079,-.124,.009],[.022,.059,.052],'#616451')
        s.line([[side*.077,-.148,.049],[side*.095,-.117,.042],[side*.084,-.095,-.024]],.004,'#93836a')
      } else s.line([[side*.088,-.055,.018],[side*.081,-.18,.014],[side*.073,-.305,.006],[side*.077,-.38,.006]],.0027,'#7589a4')
      s.line([[side*.06,-.208,.063],[side*.015,-.226,.08],[-side*.045,-.226,.062]],.005,female?'#52637a':'#676b56')
      s.oval([0,-.474,.027],[.087,.046,.146],ivory)
      s.oval([0,-.445,.023],[.085,.067,.136],kind==='jason'?'#343438':ivory,[-.12,0,0])
      s.oval([0,-.44,.101],[.074,.037,.071],female?'#dfdbcf':'#555353')
      for(let lace=0;lace<3;lace++)s.line([[-.045,-.399-lace*.006,.032+lace*.028],[0,-.388-lace*.008,.038+lace*.028],[.044,-.399-lace*.006,.044+lace*.028]],.004,ivory)
    }))
    const arm=arms[i]
    arm.position.set(side*.172,.989,-.004)
    arm.add(part(key+'-arm'+side,s=>{
      if(female) {
        const hipSide=side>0
        const elbow:XYZ=hipSide?[.124,-.157,-.001]:[-.047,-.174,.009]
        const wrist:XYZ=hipSide?[.047,-.262,.061]:[-.08,-.331,.054]
        const sleeve:Ring[]=[
          [wrist[1]-.004,.043,.041,wrist[2],wrist[0]],
          [wrist[1]+.027,.038,.039,wrist[2]-.006,wrist[0]+(elbow[0]-wrist[0])*.18],
          [(elbow[1]+wrist[1])/2,.039,.040,(elbow[2]+wrist[2])/2,(elbow[0]+wrist[0])/2],
          [elbow[1],.046,.045,elbow[2],elbow[0]],
          [elbow[1]*.55,.050,.052,elbow[2]*.5,elbow[0]*.55],
          [-.035,.057,.062,0,side*.014],[-.006,.056,.058,0,side*.004],
          [.019,.030,.042,0,-side*.011],[.022,.008,.016,0,-side*.018]]
        s.form(sleeve,top)
        s.oval(wrist,[.044,.027,.044],'#b92a62',[0,0,hipSide?-.30:.12])
        const [x,y,z]=wrist
        s.oval([x-.002,y-.035,z+.008],[.034,.039,.028],skin,[0,0,hipSide?-.23:.10])
        for(let f=0;f<4;f++)s.oval([x-.017+f*.011,y-.059+(f===3?.007:0),z+.013],[.008,.020,.012],skin)
        s.oval([x-side*.027,y-.036,z+.029],[.011,.022,.013],skin,[.3,0,-side*.28])
        return
      }
      s.oval([side*.027,-.034,0],[.073,.077,.073],skin,[0,0,side*.16])
      s.limb([side*.025,-.038,0],[side*.076,-.208,.007],female?.054:.066,.056,skin)
      s.oval([side*.077,-.2,.009],[.048,.053,.052],skin)
      s.limb([side*.075,-.199,.012],[side*.073,-.342,.052],.044,.046,skin)
      if(!hero)s.oval([side*.03,-.05,0],[.076,.085,.08],top)
      if(kind==='jason'&&side<0){
        s.oval([side*.078,-.296,.04],[.047,.021,.048],'#343739')
        s.oval([side*.103,-.295,.063],[.022,.018,.022],'#a6a99f')
      }
      s.oval([side*.073,-.36,.057],[.041,.052,.038],skin)
      s.oval([side*.041,-.358,.083],[.015,.029,.016],skin,[.26,0,side*.25])
      for(let f=0;f<4;f++)s.oval([side*(.051+.013*f),-.389+(f===3?.009:0),.055],[.009,.025,.016],skin,[.15,0,0])
    }))
  }
  if(kind==='rider') {
    let idle=cache.get(key+'-idle')
    if(!idle){
      const pieces:BufferGeometry[]=[]
      g.updateMatrixWorld(true)
      g.traverse(object=>{
        if(object instanceof Mesh) pieces.push(object.geometry.clone().applyMatrix4(object.matrixWorld))
      })
      idle=mergeGeometries(pieces)!
      pieces.forEach(geometry=>geometry.dispose())
      cache.set(key+'-idle',idle)
    }
    const stationary=new Mesh(idle,studioPaint)
    stationary.castShadow=true; stationary.receiveShadow=true
    g.clear().add(stationary)
  }
  return {g,left,right,body:upper,arms}
}

