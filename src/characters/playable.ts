import { Bone, Group, Mesh, SkinnedMesh, Texture, type Object3D } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { makeFigure } from './figurines'

interface Joints {
  torso: Object3D
  legs: Object3D[]
  arms: Object3D[]
  shins?: Object3D[]
  forearms?: Object3D[]
}

function bone(model: Group, name: string): Bone {
  const node = model.getObjectByName(name)
  if (!(node instanceof Bone)) throw new Error(`Missing character joint: ${name}`)
  return node
}

function releaseModel(model: Group) {
  model.traverse(node => {
    if (!(node instanceof Mesh)) return
    if (node instanceof SkinnedMesh) node.skeleton.dispose()
    node.geometry.dispose()
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) {
          value.dispose()
          value.source.data?.close?.()
        }
      }
      material.dispose()
    }
  })
  model.removeFromParent()
}

/** Keep the actor, its carried items and its current scene stable while its GLB streams in. */
export function playableFigure(name: 'jason' | 'lucia') {
  const fallback = name === 'jason'
    ? makeFigure('jason', '#f3e4c6', '#d89972')
    : makeFigure('lucia', '#d02c70', '#bf896a')
  const g = fallback.g
  const leftHand = new Group()
  const rightHand = new Group()
  leftHand.position.set(-.072, -.405, .061)
  rightHand.position.set(.072, -.405, .061)
  fallback.arms[0].add(leftHand)
  fallback.arms[1].add(rightHand)
  let joints: Joints = { torso: fallback.body, legs: [fallback.left, fallback.right], arms: fallback.arms }
  let model: Group | undefined
  let disposed = false
  new GLTFLoader().loadAsync(`/art/${name}.glb`).then(asset => {
    const scene = asset.scene
    if (disposed) { releaseModel(scene); return }
    try {
      const skin: Joints = {
        torso: bone(scene, 'torso'),
        legs: [bone(scene, 'legL'), bone(scene, 'legR')],
        shins: [bone(scene, 'shinL'), bone(scene, 'shinR')],
        arms: [bone(scene, 'armL'), bone(scene, 'armR')],
        forearms: [bone(scene, 'forearmL'), bone(scene, 'forearmR')]
      }
      const leftPalm = bone(scene, 'handL'), rightPalm = bone(scene, 'handR')
      leftPalm.add(leftHand)
      rightPalm.add(rightHand)
      leftHand.position.set(0, 0, 0)
      rightHand.position.set(0, 0, 0)
      g.remove(fallback.body, fallback.left, fallback.right, ...fallback.arms)
      g.add(scene)
      model = scene
      joints = skin
    } catch (error) {
      releaseModel(scene)
      throw error
    }
  }).catch(error => {
    if (!disposed) console.warn(`Using the lightweight ${name} figure.`, error)
  })

  function pose(stride: number, seated: number, driver: boolean, reachLeft = 0, reachRight = 0) {
    joints.torso.rotation.x = -.09 * seated
    for (let i = 0; i < 2; i++) {
      const step = (i === 0 ? stride : -stride) * (1 - seated)
      joints.legs[i].rotation.x = step - 1.37 * seated
      joints.arms[i].rotation.x = -step * .68 - (driver ? .83 : .26) * seated
      joints.arms[i].rotation.y = 0
      // Fold the lower legs into the footwell and bring the hands forward to the wheel or lap.
      if (joints.shins) joints.shins[i].rotation.x = Math.max(0, step) * .65 + 1.10 * seated
      if (joints.forearms) joints.forearms[i].rotation.x = -.06 - (driver ? .69 : .87) * seated
      const side = i === 0 ? -1 : 1
      joints.arms[i].rotation.z = -side * .15 * seated
    }
    joints.arms[0].rotation.x -= reachLeft
    joints.arms[1].rotation.x -= reachRight
  }

  function carryParcel() {
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1
      joints.arms[i].rotation.set(joints.forearms ? -.22 : -.63, -side * .14, -side * .16)
      if (joints.forearms) joints.forearms[i].rotation.x = -.98
    }
  }

  return { g, leftHand, rightHand, pose, carryParcel, dispose() {
    disposed = true
    leftHand.removeFromParent()
    rightHand.removeFromParent()
    if (model) releaseModel(model)
  } }
}
