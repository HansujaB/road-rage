export const HOME_BED = { x: 3.95, z: .65, yaw: -Math.PI / 2 }
export const HOME_DOOR = { x: 0, z: -3.35 }
export const HOME_WALLS = { left: -5.35, right: 5.35, back: -3.75, front: 6.50 }

// Footprints include clearance for the player's shoulders.
const furniture = {
  sofa: [-5.35, -4.06, -1.24, 1.95],
  fireplace: [-4.57, -1.72, -3.75, -2.44],
  kitchen: [1.72, 5.35, -3.75, -2.49],
  bed: [2.28, 5.35, -.88, 2.18],
  nightstand: [4.38, 5.35, 2.18, 3.18],
  floorLamp: [-5.35, -4.47, 2.13, 3.48],
  breakfastNook: [-4.96, -2.22, 4.63, 6.42],
  readingBench: [2.13, 4.68, 5.58, 6.43]
}
const footprints = Object.values(furniture)

export function canWalkAtHome(x: number, z: number) {
  const clearance = .30
  if (x < HOME_WALLS.left + clearance || x > HOME_WALLS.right - clearance ||
      z < HOME_WALLS.back + clearance || z > HOME_WALLS.front - clearance) return false
  return !footprints.some(([left, right, back, front]) => x >= left && x <= right && z >= back && z <= front)
}
