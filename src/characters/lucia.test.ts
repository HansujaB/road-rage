import { describe, expect, it } from 'vitest'
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { Sculpt } from './figurines'
import { sculptLuciaFace, sculptLuciaHair } from './lucia'

describe('Lucia from the follow camera', () => {
  it('covers the scalp from the nape to the crown throughout the rear orbit', () => {
    const face = new Sculpt(), hair = new Sculpt()
    sculptLuciaFace(face,'#bf896a')
    sculptLuciaHair(hair)
    const material = new MeshBasicMaterial()
    const head = new Mesh(face.bake(),material), hairstyle = new Mesh(hair.bake(),material)
    const ray = new Raycaster()
    for (const degrees of [125,150,180,210,235]) {
      const angle = degrees*Math.PI/180
      const outward = new Vector3(Math.sin(angle),0,Math.cos(angle))
      for (const y of [1.33,1.39,1.46,1.52,1.57,1.61,1.64]) {
        ray.set(new Vector3(outward.x,y,outward.z),outward.clone().negate())
        expect(ray.intersectObjects([head,hairstyle])[0]?.object,
          `scalp visible at ${degrees}°, height ${y}`).toBe(hairstyle)
      }
    }
    head.geometry.dispose(); hairstyle.geometry.dispose(); material.dispose()
  })
})
