import * as THREE from 'three'
import { getStone, type Cut } from '../stones'
import { createCabochon } from './cabochon'
import { createCutGem } from './faceted'

export function centerStone(id: string, cut: Cut, env: THREE.Texture, open: boolean) {
  const s = getStone(id)
  if (s.cuts.length === 1 && s.cuts[0] === 'smooth') return createCabochon(id, s.color, env)
  return createCutGem(id, cut, s.color, env, open)
}

// The Large black star sapphire uses its own panel (p. 13).
export function createGem(
  id: string,
  cut: Cut,
  env: THREE.Texture,
  open: boolean,
  panel: boolean,
  metal: THREE.Material,
) {
  const group = new THREE.Group()
  const stone = centerStone(id, cut, env, open)
  group.add(stone)
  if (panel) {
    stone.scale.set(0.84, 1, 0.85)
    const surround = new THREE.Mesh(new THREE.TorusGeometry(4.52, 0.48, 32, 128), metal)
    surround.rotation.x = Math.PI / 2
    surround.scale.y = 1.2
    surround.position.y = 14.04
    group.add(surround)
    const claw = new THREE.SphereGeometry(0.31, 24, 16)
    for (const sign of [-1, 1])
      for (const other of [-1, 1]) {
        const tip = new THREE.Mesh(claw, metal)
        tip.scale.set(1.16, 1, 1.38)
        tip.position.set(sign * 2.98, 14.48, other * 3.62)
        group.add(tip)
      }
  }
  return group
}
