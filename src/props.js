import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Add a blackened iris and black light trap behind the existing convex element.
// The decorative brass accessory itself was modelled in tools/filter.py.
export function iris() {
  const obj = new T.Group()
  obj.position.set(0.00992255, 0.03380896 - 0.000255, 0.0582)
  for (const [inner, outer, z, color, roughness] of [
    [0, 0.017, -0.004, 0x030508, 0.84],
    [0.008, 0.0188, 0, 0x242325, 0.39],
    [0.016, 0.0189, 0.0005, 0x0c0c10, 0.24],
    [0.014, 0.01435, 0.0006, 0x53504b, 0.26],
    [0.0129, 0.01315, 0.00065, 0x171819, 0.19],
  ]) {
    const g = new T.RingGeometry(inner, outer, inner === 0.008 ? 10 : 96)
    const m = new T.MeshStandardMaterial({ color, metalness: 0.45, roughness, side: T.DoubleSide })
    const ring = new T.Mesh(g, m)
    ring.position.z = z
    obj.add(ring)
  }
  return obj
}

// Subtle, out-of-focus foreground/background cues. No billboard photography.
export function folios() {
  const stack = new T.Group()
  const cloth = new T.MeshStandardMaterial({ color: 0x223432, roughness: 0.72 })
  const leather = new T.MeshStandardMaterial({ color: 0x442018, roughness: 0.58 })
  const gold = new T.MeshStandardMaterial({ color: 0xb38743, roughness: 0.48, metalness: 0.87 })
  const paper = new T.MeshStandardMaterial({ color: 0x94826a, roughness: 0.85 })
  let h = 0
  for (const [x, yaw, cover, t] of [
    [-0.01, -0.38, leather, 0.032],
    [0.024, -0.16, cloth, 0.044],
  ]) {
    const book = new T.Group()
    function part(w, d, z, px, py, pz, mat, r) {
      const mesh = new T.Mesh(new RoundedBoxGeometry(w, d, z, 2, r), mat)
      mesh.position.set(px, py, pz)
      book.add(mesh)
    }
    part(0.216, t - 0.005, 0.145, 0, t / 2, 0, paper, 0.002)
    for (const edge of [0.0015, t - 0.0015]) part(0.224, 0.003, 0.154, 0, edge, 0, cover, 0.001)
    part(0.224, t, 0.013, 0, t / 2, 0.071, cover, 0.005)
    for (const offset of [-0.096, -0.089, 0.086, 0.093])
      part(0.001, t - 0.005, 0.004, offset, t / 2, 0.076, gold, 0.0004)
    book.position.set(x, h, 0)
    book.rotation.y = yaw
    stack.add(book)
    h += t
  }
  stack.position.set(0.304, 0, -0.166)
  return stack
}
