import * as T from 'three'

// All the coaxial components share the same physical axis and polygon phase.
// Units are metres. Their thin walls would disappear with a uniform 3D voxel grid.
const cx = 0.00992255,
  cy = 0.03380896
const sides = 12,
  step = (2 * Math.PI) / sides
const round = Math.round

function makePrimitive(g) {
  const p = g.parameters
  // The film model defines its lathe profiles in millimetres and scales the
  // generated geometry, leaving the original construction parameters intact.
  if (g.type === 'CylinderGeometry') {
    return new T.CylinderGeometry(
      p.radiusTop,
      p.radiusBottom,
      p.height,
      sides,
      1,
      p.openEnded,
      p.thetaStart,
      p.thetaLength,
    ).scale(0.001, 0.001, 0.001)
  }
  if (g.type === 'LatheGeometry') {
    return new T.LatheGeometry(p.points, sides, p.phiStart, p.phiLength).scale(0.001, 0.001, 0.001)
  }
  if (g.type === 'RingGeometry') {
    return new T.RingGeometry(p.innerRadius, p.outerRadius, Math.min(sides, p.thetaSegments))
  }
  if (g.type === 'RoundedBoxGeometry') {
    g.computeBoundingBox()
    const size = g.boundingBox.getSize(new T.Vector3())
    return new T.BoxGeometry(size.x, size.y, size.z).translate(
      ...g.boundingBox.getCenter(new T.Vector3()).toArray(),
    )
  }
  return g
}

function clusterMesh(g, name) {
  const pos = g.attributes.position
  const barrel = name === 'Camera_01_lens_body',
    glass = name === 'Camera_01_lens'
  const rim = name === 'Anodised black' || name === 'Satin brass'
  const letter = name === 'Ivory enamel'
  const body = name === 'Camera_01_body'
  const strap = name === 'Camera_01_strap'
  const points = [],
    cells = new Map()
  const parent = new Int32Array(pos.count)
  const errors = new Float64Array(pos.count)

  for (let i = 0; i < pos.count; i++) {
    parent[i] = i
    const p = new T.Vector3().fromBufferAttribute(pos, i)
    const x = p.x - cx,
      y = p.y - cy
    let radius = Math.hypot(x, y),
      key
    const target = p.clone()
    if (rim || (barrel && p.z > 0.026) || (glass && radius < 0.02 && p.z > 0.01)) {
      const sector = round(Math.atan2(y, x) / step)
      // Replace the dense knurling of the grip with a smooth twelve-sided band.
      if (rim && p.z > 0.07075 && p.z < 0.07234 && radius > 0.025) radius = 0.02535
      target.set(cx + radius * Math.cos(sector * step), cy + radius * Math.sin(sector * step), p.z)
      key = 'r:' + ((sector + sides) % sides) + ':' + round(radius * 1e5) + ':' + round(p.z * 1e5)
    } else if (letter) {
      // Keep each glyph continuous, compressing it onto the front polygon.
      const angle = Math.atan2(y, x)
      const d = angle - (Math.floor(angle / step) + 0.5) * step
      const k = Math.cos(step * 0.5) / Math.cos(d)
      target.set(cx + x * k, cy + y * k, p.z)
      key = i
    } else if (body || strap || barrel) {
      const edge = Math.abs(p.x) - 0.05295
      const depth = p.z - 0.00094
      const curve = body && edge > 0 && Math.abs(Math.hypot(edge, depth) - 0.0156) < 0.0007
      const spacing = body ? 0.00078 : 0.00052
      if (curve) {
        // The cast body has half-round ends. Keep the original end points
        // close to the flat front and rear, and simplify the intervening arc.
        const a = round(Math.atan2(depth, edge) / step)
        const r = Math.hypot(edge, depth)
        target.set(
          Math.sign(p.x) * (0.05295 + r * Math.cos(a * step)),
          p.y,
          0.00094 + r * Math.sin(a * step),
        )
        key = 'b:' + Math.sign(p.x) + ':' + a + ':' + round(p.y * 1e4) + ':' + round(r * 5000)
      } else {
        key = [round(p.x / spacing), round(p.y / spacing), round(p.z / spacing)].join(':')
      }
    } else key = i
    if (!cells.has(key)) cells.set(key, target)
    points.push(cells.get(key))
    errors[i] = p.distanceToSquared(points[i])
  }
  // Only join UVs connected by an edge, never across atlas seams. Use the
  // texel at the surviving position to keep the aperture markings readable.
  function root(i) {
    while (i !== parent[i]) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  const n = g.index?.count ?? pos.count
  const index = (i) => (g.index ? g.index.getX(i) : i)
  for (let j = 0; j < n; j += 3) {
    for (let k = 0; k < 3; k++) {
      const a = root(index(j + k)),
        b = root(index(j + ((k + 1) % 3)))
      if (a !== b && points[a] === points[b]) {
        if (errors[a] <= errors[b]) parent[b] = a
        else parent[a] = b
      }
    }
  }
  const uv = g.attributes.uv,
    vertices = [],
    texels = [],
    seeds = []
  const u = new T.Vector3(),
    v = new T.Vector3()
  let state = 2039
  for (let j = 0; j < n; j += 3) {
    const a = root(index(j)),
      b = root(index(j + 1)),
      c = root(index(j + 2))
    if (a === b || b === c || a === c) continue
    u.subVectors(points[b], points[a])
    v.subVectors(points[c], points[a])
    if (u.cross(v).lengthSq() < 1e-24) continue
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    for (const i of [a, b, c]) {
      const p = points[i]
      vertices.push(p.x, p.y, p.z)
      texels.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0)
      seeds.push(state / 4294967296)
    }
  }
  const result = new T.BufferGeometry()
  result.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  result.setAttribute('uv', new T.Float32BufferAttribute(texels, 2))
  result.setAttribute('facetSeed', new T.Float32BufferAttribute(seeds, 1))
  result.computeVertexNormals()
  return result
}

export function facetGeometry(mesh) {
  const simple = makePrimitive(mesh.geometry)
  const result = clusterMesh(simple, mesh.material?.name)
  if (simple !== mesh.geometry) simple.dispose()
  return result
}
