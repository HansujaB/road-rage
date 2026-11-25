import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Merge immutable meshes with the same material and vertex layout; keep instances separate. */
export function mergeStatic(group:THREE.Group) {
  group.updateMatrixWorld(true)
  const inverse=group.matrixWorld.clone().invert()
  const sets=new Map<string,{material:THREE.Material;meshes:THREE.Mesh[];geometries:THREE.BufferGeometry[]}>()
  group.traverse(object=>{
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh || Array.isArray(object.material)) return
    const geometry=object.geometry
    const layout=Object.keys(geometry.attributes).sort().map(key=>key+':'+geometry.attributes[key].itemSize).join(',')
    const key=[object.material.uuid,layout,!!geometry.index,object.castShadow,object.receiveShadow].join('|')
    let set=sets.get(key);if(!set){set={material:object.material,meshes:[],geometries:[]};sets.set(key,set)}
    set.meshes.push(object);set.geometries.push(geometry.clone().applyMatrix4(inverse.clone().multiply(object.matrixWorld)))
  })
  for(const set of sets.values()){
    if(set.meshes.length<2){set.geometries[0].dispose();continue}
    const merged=mergeGeometries(set.geometries)
    for(const geometry of set.geometries)geometry.dispose()
    if(!merged)continue
    for(const mesh of set.meshes)mesh.removeFromParent()
    const mesh=new THREE.Mesh(merged,set.material);mesh.name='Merged static scenery'
    mesh.castShadow=set.meshes[0].castShadow;mesh.receiveShadow=set.meshes[0].receiveShadow
    group.add(mesh)
  }
}
