import { anchors, type Pose } from './contracts'
export const idlePlayer: Pose = { ...anchors.spawn, y: 0, facing: 0, speed: 0, grounded: true, interacting: false }
export const backedUpStand = { queueA: 4, queueB: 0, arrivals: 12, capacityA: 5, capacityB: 9 }
export const missingAcknowledgment = { band: 'LUCIA-01', firstDelivery: 'arrived', acknowledgment: 'lost' } as const

