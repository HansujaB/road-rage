import {
  BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute,
  Group, Mesh, MeshStandardMaterial, TorusGeometry
} from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const enamel = (color: string, metalness=.18, roughness=.39) =>
  new MeshStandardMaterial({color,metalness,roughness})
const paint=enamel('#f5ba35'), pillar=enamel('#303644'), glass=enamel('#466678',.32,.19)
const rubber=enamel('#22242c',0,.93), rim=enamel('#b4bec0',.55), stripe=enamel('#247c7a')
const headlight=new MeshStandardMaterial({color:'#fff3cf',emissive:'#ffd688',emissiveIntensity:.85})
const brake=new MeshStandardMaterial({color:'#c8394c',emissive:'#d83240',emissiveIntensity:.5})
const cube=new BoxGeometry(1,1,1)
type V = [number,number,number]

export function buildTaxi() {
  const car=new Group()
  car.name='Vice City cab'
  const chassis=new Group()
  car.add(chassis)
  function piece(geo:BufferGeometry, material:MeshStandardMaterial, pos:V, scale:V=[1,1,1]){
    const mesh=new Mesh(geo,material)
    mesh.position.set(...pos); mesh.scale.set(...scale)
    mesh.castShadow=true; mesh.receiveShadow=true
    chassis.add(mesh)
    return mesh
  }
  function bar(x:number,y:number,z:number,w:number,h:number,d:number,material:MeshStandardMaterial){
    return piece(cube,material,[x,y,z],[w,h,d])
  }
  function panel(points:V[], material:MeshStandardMaterial){
    const vertices:number[]=[]
    for(let i=1;i<points.length-1;i++) vertices.push(...points[0],...points[i],...points[i+1])
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(vertices,3))
    geo.computeVertexNormals()
    return piece(geo,material,[0,0,0])
  }
  // Sections follow the sill, shoulder and crown of a low four-door sedan.
  type Section = [x:number, halfWidth:number, sill:number, shoulder:number, crown:number]
  function loft(sections:Section[], material:MeshStandardMaterial) {
    const rings=sections.map(([x,w,lo,m,hi]):V[]=>[
      [x,lo+.04,-w*.80],[x,lo,-w*.69],[x,lo,w*.69],[x,lo+.04,w*.8],
      [x,m-.055,w],[x,m,w*.99],[x,hi-.022,w*.81],[x,hi,w*.48],
      [x,hi,-w*.48],[x,hi-.022,-w*.81],[x,m,-w*.99],[x,m-.055,-w]
    ])
    for(let r=1;r<rings.length;r++)for(let j=0;j<rings[r].length;j++){
      const k=(j+1)%rings[r].length
      panel([rings[r-1][j],rings[r][j],rings[r][k],rings[r-1][k]],material)
    }
    panel([...rings[0]].reverse(),material); panel(rings.at(-1)!,material)
  }
  loft([[-2.19,.64,.39,.68,.72],[-2.07,.84,.32,.77,.83],[-1.78,.91,.30,.86,.90],
    [-1.35,.93,.29,.88,.95],[-.80,.92,.30,.89,.95],[.78,.92,.30,.91,.96],
    [1.32,.94,.29,.86,.92],[1.86,.85,.30,.74,.81],[2.14,.77,.34,.68,.74],[2.20,.65,.39,.59,.69]],paint)
  // Separate glazed cabin follows the slope of front and rear windshields.
  const roof:V[]=[[-.76,1.438,.626],[.35,1.438,.626],[.35,1.438,-.626],[-.76,1.438,-.626]]
  panel(roof,paint)
  panel([[.35,1.438,-.626],[.35,1.438,.626],[1.04,.936,.828],[1.04,.936,-.828]],glass)
  panel([[-1.46,.908,.813],[-.76,1.438,.626],[-.76,1.438,-.626],[-1.46,.908,-.813]],glass)
  for(const side of [-1,1]){
    const sidePanel=(poly:V[], choose:MeshStandardMaterial)=>{
      const verts=poly.map(([x,y,z]):V=>[x,y,side*z])
      panel(side<0?verts.reverse():verts,choose)
    }
    sidePanel([[-1.49,.9,.83],[1.07,.935,.84],[.36,1.44,.63],[-.78,1.44,.63]],pillar)
    sidePanel([[-1.33,.95,.829],[-.41,.96,.841],[-.41,1.383,.664],[-.75,1.383,.658]],glass)
    sidePanel([[-.328,.96,.841],[.948,.956,.835],[.32,1.386,.663],[-.328,1.386,.664]],glass)
    sidePanel([[-1.50,.904,.837],[-.8,1.427,.647],[-.691,1.435,.64],[-1.255,.923,.844]],paint)
    sidePanel([[.297,1.441,.64],[.373,1.434,.644],[1.077,.933,.848],[.985,.94,.853]],paint)
    bar(-.1,.887,side*.903,2.78,.024,.034,rim)
    bar(-.12,.704,side*.924,2.39,.082,.014,stripe)
    for(let i=0;i<14;i++)bar(-1.21+i*.166,.704+(i%2?.019:-.019),side*.936,.080,.038,.014,ivory())
    for(const x of [-.61,.60])bar(x,.815,side*.917,.168,.028,.030,rim)
    for(const x of [-.37,.97])bar(x,.646,side*.919,.014,.42,.012,pillar)
    bar(.68,1.006,side*.843,.11,.035,.15,pillar)
    const mirror=bar(.67,1.052,side*.964,.204,.090,.122,paint)
    mirror.rotation.y=side*.12
    bar(.67,1.056,side*1.023,.152,.054,.012,glass)
    const head=bar(2.126,.66,side*.573,.07,.139,.35,headlight);head.rotation.y=side*.22
    bar(-2.105,.707,side*.57,.085,.13,.382,brake)
  }
  bar(2.171,.559,0,.041,.127,.802,pillar)
  for(let i=0;i<3;i++)bar(2.197,.512+i*.035,0,.014,.012,.77,rim)
  bar(2.12,.423,0,.11,.056,1.21,rim)
  bar(-2.16,.45,0,.08,.083,1.33,pillar)
  bar(-2.161,.64,0,.048,.14,.315,ivory())
  bar(-.22,1.459,0,.59,.046,.322,pillar)
  loftSign()
  function loftSign(){
    const sign=bar(-.22,1.548,0,.52,.157,.236,headlight)
    sign.name='Illuminated taxi roof sign'
    const tiles=['111101111101111','010101101101010','010111010010010','010101101101010','010101101101111']
    for(const side of [-1,1]) tiles.forEach((row,j)=>[...row].forEach((mark,i)=>{
      if(mark!=='1') return
      const x=-.22+side*(i-7)*.023, y=1.585-j*.021, z=side*.121
      panel([[x-side*.009,y-.008,z],[x+side*.009,y-.008,z],[x+side*.009,y+.008,z],[x-side*.009,y+.008,z]],pillar)
    }))
  }
  for(const x of [-1.39,1.34])for(const side of [-1,1]){
    const wheel=new Group()
    wheel.name='wheel'
    wheel.position.set(x,.368,side*.852)
    car.add(wheel)
    const wheelPart=(geo:BufferGeometry,material:MeshStandardMaterial)=>{
      const m=new Mesh(geo,material);wheel.add(m);m.castShadow=true;return m
    }
    const tire=wheelPart(new CylinderGeometry(.36,.36,.224,24),rubber)
    tire.rotation.x=Math.PI/2
    const hub=wheelPart(new CylinderGeometry(.232,.232,.023,20),pillar)
    hub.rotation.x=Math.PI/2;hub.position.z=side*.121
    const outer=wheelPart(new TorusGeometry(.224,.020,6,24),rim)
    outer.position.z=side*.139
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      const spoke=wheelPart(cube,rim)
      spoke.scale.set(.035,.165,.024);spoke.rotation.z=-a+.13
      spoke.position.set(Math.sin(a)*.127,Math.cos(a)*.127,side*.14)
    }
    const cap=wheelPart(new CylinderGeometry(.069,.069,.038,12),rim)
    cap.rotation.x=Math.PI/2;cap.position.z=side*.152
  }
  // Batch trim and lettering once; wheel pivots remain independent for animation.
  for(const group of [chassis,...car.children.filter(g=>g.name==='wheel')]){
    const batches=new Map<MeshStandardMaterial,BufferGeometry[]>()
    for(const object of [...group.children]){
      const m=object as Mesh<BufferGeometry,MeshStandardMaterial>
      const geometry=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
      m.updateMatrix();geometry.applyMatrix4(m.matrix);geometry.deleteAttribute('uv')
      const parts=batches.get(m.material)??[]
      parts.push(geometry);batches.set(m.material,parts);group.remove(m)
    }
    for(const [material,parts] of batches){
      const merged=mergeGeometries(parts)!
      const mesh=new Mesh(mergeVertices(merged),material)
      merged.dispose()
      mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh)
      for(const p of parts)p.dispose()
    }
  }
  const wheels = car.children.filter(g=>g.name==='wheel')
  wheels.slice(2).forEach((wheel,i)=>{
    wheel.clear()
    for(const child of wheels[i].children) wheel.add(child.clone())
  })
  return car
}
const licensePlate=enamel('#e8ead7')
function ivory(){return licensePlate}
