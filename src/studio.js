import coating from './glsl/coating.glsl?raw'
import glass from './glsl/optical-glass.glsl?raw'
import { iris, folios } from './props.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { makeWood, contactAtlas } from './wood.js'
import { makeFilm } from './film.js'

export const moods = [
  {
    name: '午後の窓辺',
    sun: 0xffddab,
    dir: [-0.85, 0.68, 0.19],
    power: 4.5,
    sky: 0.54,
    yaw: -1.08,
    strip: 0xffe0b2,
    rim: 2.7,
    fog: 0.17,
  },
  {
    name: '曇りの朝',
    sun: 0xe3efff,
    dir: [0.82, 0.84, 0.48],
    power: 1.15,
    sky: 1.02,
    yaw: 0.9,
    strip: 0xeef3ff,
    rim: 4,
    fog: 0.09,
  },
  {
    name: '夜の暗室',
    sun: 0xff8446,
    dir: [-0.8, 0.33, 0.42],
    power: 2.5,
    sky: 0.16,
    yaw: 1.5,
    strip: 0x6cadff,
    rim: 16,
    fog: 0.18,
  },
]
export async function studio(renderer, step) {
  const manager = new T.LoadingManager()
  const embeds = window.__assets
  if (embeds) {
    // Offline edition: keep the glTF's relative resource names intact.
    const blobs = {}
    manager.setURLModifier((url) => {
      const key = url.slice(url.indexOf('assets/'))
      if (!embeds[key]) return url
      if (!blobs[key]) {
        const s = atob(embeds[key]),
          bs = new Uint8Array(s.length)
        for (let i = 0; i < s.length; i++) bs[i] = s.charCodeAt(i)
        blobs[key] = URL.createObjectURL(
          new Blob([bs], { type: key.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream' }),
        )
        delete embeds[key]
      }
      return blobs[key]
    })
  }
  manager.onProgress = (_, loaded) => step(Math.min(82, 6 + loaded * 4))
  const gltf = new GLTFLoader(manager),
    tex = new T.TextureLoader(manager)
  const [model, filter, hdr, ...maps] = await Promise.all([
    gltf.loadAsync('./assets/hero/Camera_01_2k.gltf'),
    gltf.loadAsync('./assets/filter.glb'),
    new HDRLoader(manager).loadAsync('./assets/studio/studio.hdr'),
    ...['diff', 'nor_gl', 'arm', 'disp'].map((n) => tex.loadAsync('./assets/studio/' + n + '.jpg')),
  ])
  RectAreaLightUniformsLib.init()
  const scene = new T.Scene(),
    group = new T.Group(),
    film = makeFilm()
  hdr.mapping = T.EquirectangularReflectionMapping
  scene.environment = scene.background = hdr
  scene.backgroundBlurriness = 0.13
  scene.backgroundIntensity = 0.13
  scene.backgroundRotation.y = -1.24
  const opaque = [],
    lens = { uCoated: { value: true }, uFilmNM: { value: 298 } }
  model.scene.traverse((o) => {
    if (!o.isMesh) return
    const m = o.material
    if (m.name === 'Camera_01_lens') {
      m.color.set(0x527380)
      m.ior = 1.54
      m.thickness = 0.0016
      m.roughness = 0.065
      m.transmission = 0.94
      m.iridescence = 0.0
      m.iridescenceIOR = 1.38
      m.iridescenceThicknessRange = [335, 365]
      m.clearcoat = 0.19
      m.clearcoatRoughness = 0.05
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, lens)
        shader.fragmentShader =
          'uniform bool uCoated; uniform float uFilmNM;\n' +
          coating +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            glass + '\n#include <opaque_fragment>',
          )
      }
      o.renderOrder = 1
    } else {
      m.aoMap = m.roughnessMap
      m.aoMapIntensity = 0.84
      m.map.anisotropy = 4
      m.normalMap.anisotropy = 4
      m.roughness = m.name.endsWith('strap') ? 0.88 : 0.91
      opaque.push(m)
    }
  })
  film.position.set(0.108, 0, 0.047)
  film.rotation.y = -0.39
  group.add(model.scene, filter.scene, film, iris(), folios())
  model.scene.position.y = filter.scene.position.y = -0.000255
  group.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = !o.material.transmission
    o.receiveShadow = true
    const g = o.geometry
    if (!g.attributes.uv)
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
  })
  const contact = contactAtlas(renderer, group)
  const params = {
    uSun: { value: new T.Vector3() },
    uParallax: { value: true },
    uOcclusion: { value: true },
  }
  const { wood, displace } = makeWood(maps, contact, params)
  scene.add(group, wood)
  const sun = new T.DirectionalLight(),
    rim = new T.RectAreaLight(0xffd6ae, 8, 0.23, 0.17)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -0.33,
    right: 0.33,
    top: 0.33,
    bottom: -0.33,
    near: 0.06,
    far: 2.4,
  })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.00019
  sun.shadow.bias = -0.000055
  sun.shadow.radius = 4
  sun.shadow.camera.updateProjectionMatrix()
  rim.position.set(0.125, 0.125, -0.155)
  rim.lookAt(0, 0.04, 0.01)
  // Physical strips between key and tabletop cast shadows in both pipelines.
  const flags = new T.Group()
  for (const [x, w] of [
    [-0.31, 0.29],
    [-0.121, 0.026],
    [0.138, 0.018],
    [0.297, 0.208],
  ]) {
    const flag = new T.Mesh(
      new T.BoxGeometry(w, 0.004, 1.25),
      new T.MeshStandardMaterial({ color: 0x181610 }),
    )
    flag.position.x = x
    flag.castShadow = true
    flags.add(flag)
  }
  flags.rotation.y = 0.56
  scene.add(sun, sun.target, rim, flags)
  function light(idx, ibl = true) {
    const m = moods[idx]
    const l = params.uSun.value.fromArray(m.dir).normalize()
    sun.color.set(m.sun)
    sun.position.copy(l).multiplyScalar(1.35)
    sun.intensity = m.power
    rim.intensity = m.rim
    rim.color.set(m.strip)
    scene.environmentIntensity = ibl ? m.sky : 0
    scene.environmentRotation.y = m.yaw
    flags.position.copy(l).multiplyScalar(0.35 / l.y)
    flags.position.x -= (0.04 * l.x) / l.y
    flags.position.z -= (0.04 * l.z) / l.y
    renderer.shadowMap.needsUpdate = true
  }
  light(0)
  return {
    scene,
    group,
    woodPBR: wood.material,
    params,
    lens,
    sun,
    wood,
    displace,
    opaque,
    light,
    contact,
    filter: filter.scene,
  }
}
