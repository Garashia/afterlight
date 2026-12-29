import * as T from 'three'
import { facetGeometry } from './facets.js'
import vertexShader from './glsl/stylized.vert.glsl?raw'
import fragmentShader from './glsl/stylized.frag.glsl?raw'

// The original meshes and materials must return intact before building a path-tracing BVH.
function floorFacets() {
  const grid = new T.PlaneGeometry(1.1, 1.1, 40, 40)
  let state = 12438
  const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  const p = grid.attributes.position
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getX(i)) < 0.54 && Math.abs(p.getY(i)) < 0.54)
      p.setXY(i, p.getX(i) + 0.018 * (random() - 0.5), p.getY(i) + 0.018 * (random() - 0.5))
  }
  const g = grid.toNonIndexed()
  grid.dispose()
  const seed = new Float32Array(g.attributes.position.count)
  for (let i = 0; i < seed.length; i += 3) seed.fill(random(), i, i + 3)
  g.setAttribute('facetSeed', new T.BufferAttribute(seed, 1))
  return g
}
function classify(mesh, material, wood) {
  if (mesh === wood) return 5
  if (material.name === 'Camera_01_body') return 1
  if (material.name === 'Camera_01_lens_body') return 2
  if (material.name === 'Camera_01_strap') return 3
  if (material.name === 'Camera_01_lens') return 4
  if (mesh.name === 'Printed shell') return 6
  if (material.name.includes('brass')) return 7
  if (material.name.includes('black')) return 8
  return 0
}
export function illustrators(renderer, world) {
  const { group, wood, scene, contact, params } = world
  const hdr = scene.background,
    sky = new T.Color(0x203040)
  const shared = {
    look: { value: 0 },
    levels: { value: 3 },
    day: { value: 0 },
    keyDir: params.uSun,
    occlude: params.uOcclusion,
    contact: { value: contact.depthTexture },
  }
  const slots = []
  function record(mesh) {
    if (!mesh.isMesh) return
    slots.push({ mesh, source: mesh.material, geometry: mesh.geometry })
  }
  group.traverse(record)
  record(wood)
  function paint(mesh, source) {
    const uniforms = {
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      ...shared,
      albedo: { value: source.color },
      paint: { value: source.map || null },
      painted: { value: !!source.map },
      metal: { value: source.metalness ?? 0 },
      part: { value: classify(mesh, source, wood) },
    }
    const m = new T.ShaderMaterial({
      lights: true,
      uniforms,
      vertexShader,
      fragmentShader,
      side: source.side,
    })
    m.defaultAttributeValues.facetSeed = [0.5]
    return m
  }
  return (s) => {
    shared.levels.value = s.bands
    shared.day.value = s.mood
    if (s.style === shared.look.value) return
    const faceted = s.style >= 2
    // Prepare the full set before switching any references.
    if (faceted)
      for (const slot of slots) {
        if (!slot.facets)
          slot.facets =
            slot.mesh === wood
              ? floorFacets()
              : facetGeometry({ geometry: slot.geometry, material: slot.source })
      }
    for (const slot of slots) {
      const { mesh, source, geometry } = slot
      mesh.material = s.style ? (slot.illustrated ??= paint(mesh, source)) : source
      mesh.geometry = faceted ? slot.facets : geometry
    }
    shared.look.value = s.style
    scene.background = s.style ? sky : hdr
    renderer.shadowMap.needsUpdate = true
  }
}
