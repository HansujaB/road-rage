import * as T from 'three'

/** The segmented palms used along the quay and in the Ocean Beach gardens. */
export function addPalms(group:T.Group, locations: [number, number, number, number][]) {
  const cylinder = new T.CylinderGeometry(1, 1, 1, 8)
  const trunk = new T.MeshStandardMaterial({color:'#856556', roughness:1})
  const leaf = new T.MeshStandardMaterial({color:'#376b59', roughness:.9, side:T.DoubleSide})
  for (const [x, z, lean, height] of locations) {
    for (let i = 0; i < 7; i++) {
      const t = (i + .5) / 7
      const section = new T.Mesh(cylinder, trunk)
      section.position.set(x + lean*t*t, t*height, z)
      section.scale.set(.29 - t*.12, height/7 + .06, .29 - t*.12)
      section.rotation.z = -lean*t/height
      group.add(section)
    }
    for (let i = 0; i < 9; i++) {
      const angle = i*2*Math.PI/9
      const sin = Math.sin(angle), cos = Math.cos(angle)
      const positions:number[] = [], indices:number[] = []
      for (let j = 0; j <= 5; j++) {
        const t = j/5, arch = Math.sin(t*Math.PI)
        const px = x + lean + sin*t*3.4, pz = z + cos*t*3.4
        const y = height + arch*.65 - t*1.15, width = arch*.5
        positions.push(px + cos*width, y, pz - sin*width, px - cos*width, y, pz + sin*width)
        if (j < 5) {
          const k = j*2
          indices.push(k,k+1,k+2, k+1,k+3,k+2)
        }
      }
      const frond = new T.BufferGeometry()
      frond.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      frond.setIndex(indices)
      frond.computeVertexNormals()
      group.add(new T.Mesh(frond, leaf))
    }
  }
}
