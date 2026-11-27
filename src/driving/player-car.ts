import { Group, Mesh, TorusGeometry } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { bakePaint, block, contact, lettering, oval, paint, rod } from './road-art'
import { hatchback } from './road-models'

function trimCabin(model: Group, door: Group) {
  const cabin = new Group()
  const upholstery = '#333941', piping = '#50565c', chrome = '#abb5c2'
  for (const x of [-.37, .37]) {
    oval(cabin, upholstery, x, .58, -.06, .29, .085, .29)
    const seat = block(cabin, upholstery, x, .81, .12, .52, .46, .12)
    seat.rotation.x = .13
    oval(cabin, piping, x, 1.09, .16, .15, .105, .07)
  }
  block(cabin, upholstery, 0, .56, .72, 1.37, .14, .49)
  block(cabin, upholstery, 0, .80, .96, 1.38, .44, .10)
  block(cabin, '#252e38', 0, .93, -.68, 1.45, .12, .36)
  const wheel = new Mesh(new TorusGeometry(.145, .021, 8, 32), paint(upholstery))
  wheel.rotation.x = -.23
  wheel.position.set(.37, 1.01, -.47)
  cabin.add(wheel)
  for (const dx of [-.12, .12]) rod(cabin, chrome, [.37, 1.01, -.47], [.37 + dx, 1.04, -.47], .011)
  oval(cabin, upholstery, .37, 1.01, -.47, .045, .031, .016)
  block(cabin, '#32353b', 0, .51, -.28, .17, .23, .52)
  block(cabin, '#343a45', 0, .46, .12, 1.65, .04, 1.75)
  block(cabin, '#4d515a', 0, 1.50, .13, 1.22, .035, 1.04)
  block(cabin, upholstery, -.80, .74, -.08, .052, .30, .91)
  for (const x of [-.80, .80]) block(cabin, upholstery, x, .74, .59, .052, .30, .57)
  rod(cabin, upholstery, [0, 1.46, -.43], [0, 1.36, -.47], .012)
  block(cabin, piping, 0, 1.34, -.47, .18, .056, .034)
  // Thin brightwork picks out the recessed wheel spokes on the original scan.
  for (const side of [-1, 1]) for (const z of [-1.56, 1.25]) {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5
      rod(cabin, chrome, [.821 * side, .398, z], [.828 * side, .398 + Math.cos(a) * .157, z + Math.sin(a) * .134], .014)
    }
  }
  bakePaint(cabin)
  model.add(cabin)
  const lining = new Group()
  // Hinge-local coordinates keep the inside trim attached when the door swings out.
  block(lining, upholstery, -.047, -.071, .45, .04, .31, .81)
  block(lining, piping, -.079, -.04, .48, .055, .057, .40)
  bakePaint(lining)
  door.add(lining)
  lettering(model, 'DL 3C 1708', '', 0, .64, 2.35, .49, .12, 0, '#f0e9d8', '#303742')
  contact(model, 2.6, 5.5)
}

export function createPlayerCar() {
  const root = new Group()
  const placeholder = hatchback('#24497d', true, true)
  root.add(placeholder)
  let hinge = placeholder.getObjectByName('Driver door hinge')!
  let disposed = false
  const release = (model: Group) => model.traverse(part => {
    if (!(part instanceof Mesh)) return
    part.geometry.dispose()
    for (const material of Array.isArray(part.material) ? part.material : [part.material]) material.dispose()
  })
  new GLTFLoader().loadAsync('/art/fastback.glb').then(({ scene }) => {
    if (disposed) { release(scene); return }
    const door = scene.getObjectByName('driverDoor')
    if (!(door instanceof Group)) {
      release(scene)
      throw new Error('The fastback is missing its articulated door')
    }
    trimCabin(scene, door)
    door.rotation.y = hinge.rotation.y
    hinge = door
    root.remove(placeholder)
    // The generated body geometry is unique. Its paints and placards are shared across the district.
    placeholder.traverse(part => {
      if (part instanceof Mesh && part.geometry.hasAttribute('color')) part.geometry.dispose()
    })
    root.add(scene)
  }).catch(error => { if (!disposed) console.warn('Using the compact backup car.', error) })
  return {
    root,
    setDoor(open: number) { hinge.rotation.y = open * 1.17 },
    dispose() { disposed = true }
  }
}
