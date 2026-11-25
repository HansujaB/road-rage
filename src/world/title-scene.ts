import { Group, PerspectiveCamera, PointLight, Scene } from 'three'
import { makeFigure } from '../characters/figurines'
import type { Lead } from '../contracts'

/** A street-level two-shot on the same waterfront used for the shift. */
export function makeTitleScene(scene: Scene) {
  const cast = new Group()
  cast.name = 'Vice City night shift'
  const jason = makeFigure('jason', '#f3e4c6', '#d89972')
  const lucia = makeFigure('lucia', '#cc496c', '#bf896a')
  jason.g.rotation.y = -.19
  lucia.g.rotation.y = -.24
  jason.left.rotation.x = .12
  jason.right.rotation.x = -.08
  jason.arms[1].rotation.z = .10
  lucia.arms[0].rotation.x = -.22
  lucia.right.rotation.x = .11
  lucia.g.scale.setScalar(.96)
  cast.add(jason.g, lucia.g)
  const fill = new PointLight('#fff0d8', 21, 13, 2)
  fill.position.set(18,3.3,-8.6)
  const rim = new PointLight('#ec9cae', 14, 10, 2)
  rim.position.set(22,2.9,-14.8)
  cast.add(fill, rim)
  scene.add(cast)
  return {
    frame(camera: PerspectiveCamera, selected: Lead) {
      const portrait = camera.aspect < .85
      const distance = portrait ? 4.4 : 2.85
      const offset = portrait ? .58 : camera.aspect * .63
      const lead = selected === 'lucia' ? lucia : jason
      const partner = selected === 'lucia' ? jason : lucia
      lead.g.position.set(18.5 + offset,0,-11.98)
      partner.g.position.set(19.23 + offset,0,-12.52)
      camera.position.set(18.5,1.18,-12.1 + distance)
      camera.lookAt(18.5,portrait ? .94 : 1.03,-12.1)
      camera.updateMatrixWorld()
    },
    close() { scene.remove(cast) }
  }
}
