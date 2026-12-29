import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { WebGLPathTracer, PhysicalCamera } from 'three-gpu-pathtracer'
import { studio, moods } from './studio.js'
import { illustrators } from './styles.js'
import { optics } from './optics.js'

const V = (...v) => new T.Vector3(...v)
export const views = [
  {
    name: '全景',
    eye: [-0.121, 0.118, 0.241],
    aim: [0.006, 0.035, 0.02],
    lens: [0.003, 0.041, 0.043],
    span: 0.168,
  },
  {
    name: 'レンズ',
    eye: [0.051, 0.063, 0.18],
    aim: [0.00992, 0.036, 0.059],
    lens: [0.01, 0.034, 0.069],
    span: 0.078,
  },
  {
    name: '俯瞰',
    eye: [-0.047, 0.27, 0.125],
    aim: [-0.003, 0.026, 0.009],
    lens: [0, 0.05, 0.015],
    span: 0.239,
  },
  {
    name: '木目',
    eye: [0.115, 0.025, 0.213],
    aim: [0.086, 0.0005, 0.078],
    lens: [0.09, 0, 0.082],
    span: 0.069,
  },
]
export async function engine(canvas, step, status, changed) {
  const r = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
  r.debug.onShaderError = (gl, p, v, f) => {
    const info = gl.getProgramInfoLog(p) + ' ' + gl.getShaderInfoLog(v) + ' ' + gl.getShaderInfoLog(f)
    console.error(info)
    throw Error(info)
  }
  if (!r.extensions.has('EXT_color_buffer_float'))
    throw Error('WebGL2 の浮動小数点バッファが必要です。')
  r.transmissionResolutionScale = 0.55
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFShadowMap
  r.shadowMap.autoUpdate = false
  r.toneMapping = T.ACESFilmicToneMapping
  const world = await studio(r, step)
  const styleScene = illustrators(r, world)
  const camera = new PhysicalCamera(34, 1, 0.004, 4)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.minDistance = 0.087
  controls.maxDistance = 0.46
  controls.maxPolarAngle = Math.PI * 0.491
  controls.minPolarAngle = 0.08
  controls.rotateSpeed = 0.62
  controls.zoomSpeed = 0.65
  const fx = optics(r, camera, world),
    u = fx.uniforms
  const s = {
    view: 0,
    mood: 0,
    mode: 'live',
    style: 0,
    ink: 1,
    bands: 3,
    exposure: 0,
    aperture: 9,
    focus: 0,
    ao: true,
    pom: true,
    ibl: true,
    fog: true,
    glow: true,
    dof: true,
    grain: true,
    coated: true,
    filmNM: 298,
    normal: true,
    scale: 1,
    bounces: 4,
    diagnostic: 0,
    denoise: true,
    divide: -1,
  }
  let pt,
    relief,
    dirty = true,
    building = false,
    settle = 0,
    queued = 0,
    preparing = false,
    active = false,
    traceReset = true,
    viewChange = false
  function framing() {
    const v = views[s.view],
      aspect = innerWidth / innerHeight
    const height = Math.max(v.span, (s.view === 2 ? 0.297 : v.span * 1.33) / aspect)
    camera.aspect = aspect
    camera.fov = T.MathUtils.radToDeg(
      2 * Math.atan((0.5 * height) / V(...v.eye).distanceTo(V(...v.aim))),
    )
    camera.updateProjectionMatrix()
  }
  function resize() {
    r.setPixelRatio(
      Math.min(
        2,
        devicePixelRatio,
        Math.sqrt((innerWidth < 740 ? 1050000 : 2300000) / (innerWidth * innerHeight)),
      ) * s.scale,
    )
    r.setSize(innerWidth, innerHeight, false)
    framing()
    refresh()
  }
  function view(i) {
    s.view = i
    const v = views[i]
    viewChange = true
    controls.target.set(...v.aim)
    camera.position.set(...v.eye)
    camera.lookAt(controls.target)
    framing()
    controls.update()
    s.focus = 0
    viewChange = false
    refresh()
  }
  function sync() {
    const v = views[s.view]
    const eye = camera.position
    camera.focusDistance =
      s.focus > 0
        ? s.focus
        : Math.max(
            0.045,
            V(...v.lens)
              .sub(eye)
              .dot(camera.getWorldDirection(V())),
          )
    camera.fStop = s.dof ? s.aperture : Infinity
    camera.apertureBlades = 9
    styleScene(s)
    u.look.value = s.style
    u.ink.value = s.ink
    u.daylight.value = s.mood
    u.diagnostic.value = s.mode === 'trace' ? 0 : s.diagnostic
    u.density.value = moods[s.mood].fog
    u.fogOn.value = s.style === 0 && s.fog
    u.dofOn.value = s.dof
    u.aoOn.value = s.ao
    u.glowOn.value = s.glow
    u.exposure.value = 2 ** s.exposure
    u.divide.value = s.divide
    u.grain.value = s.grain ? 0.011 : 0
    world.lens.uCoated.value = s.coated
    world.lens.uFilmNM.value = s.filmNM
    world.params.uOcclusion.value = s.ao
    world.params.uParallax.value = s.pom
  }
  function apply(key, value) {
    s[key] = value
    if (key === 'style') {
      s.mode = 'live'
      s.divide = -1
      s.diagnostic = 0
      status('')
    }
    if (key === 'mode' && value === 'trace') s.style = 0
    if (key === 'mode') {
      s.divide = -1
      status(value === 'trace' ? '準備中…' : '')
    }
    if (key === 'scale') return resize()
    if (key === 'mood' || key === 'ibl') {
      world.light(s.mood, s.ibl)
      if (pt) building = true
    }
    if (key === 'normal') {
      for (const mat of [...world.opaque, world.woodPBR]) {
        mat.userData.onScale ??= mat.normalScale.clone()
        mat.normalScale.copy(mat.userData.onScale).multiplyScalar(s.normal ? 1 : 0)
      }
      pt?.updateMaterials()
    }
    if (key === 'denoise' && s.mode === 'trace' && pt) {
      if (pt.samples >= 1) fx.trace(pt.target, Math.floor(pt.samples), s.denoise)
      return
    }
    if (['divide', 'exposure', 'grain', 'glow', 'ink'].includes(key) && !dirty && !active) {
      sync()
      if (s.mode === 'trace' && pt?.samples >= 1) fx.showTrace()
      else fx.display()
      return
    }
    refresh()
  }
  function refresh() {
    dirty = true
    traceReset = true
    if (!queued) queued = requestAnimationFrame(draw)
  }
  function initPT() {
    pt ??= new WebGLPathTracer(r)
    pt.textureSize.setScalar(innerWidth < 740 ? 512 : 1024)
    pt.renderDelay = 0
    pt.fadeDuration = 0
    pt.minSamples = 1
    pt.renderToCanvas = false
    pt.tiles.set(3, 3)
    pt.transmissiveBounces = 5
    pt.filterGlossyFactor = 0.35
    pt.multipleImportanceSampling = true
    relief ??= world.displace()
    const plane = world.wood.geometry
    try {
      world.wood.geometry = relief
      pt.setScene(world.scene, camera)
    } finally {
      world.wood.geometry = plane
    }
    building = false
  }
  function draw() {
    queued = 0
    if (dirty) {
      dirty = false
      sync()
      fx.raster(active)
      changed?.(s, camera)
      if (s.mode === 'trace') status(active ? '操作中' : '準備中…')
    }
    if (s.mode !== 'trace' || active) return
    if (!preparing) {
      preparing = true
      queued = requestAnimationFrame(draw)
      return
    }
    try {
      if (!pt || building) initPT()
      if (traceReset) {
        const size = r.getDrawingBufferSize(new T.Vector2())
        pt.renderScale = Math.min(
          1,
          Math.sqrt((innerWidth < 740 ? 550000 : 1100000) / (size.x * size.y)),
        )
        pt.bounces = s.bounces
        pt.updateCamera()
        traceReset = false
      }
      pt.renderSample()
      const n = Math.floor(pt.samples + 0.00001)
      if (n >= 1 && Math.abs(pt.samples - n) < 0.0001) fx.trace(pt.target, n, s.denoise)
      status(n ? n + ' / 128 spp' : pt.isCompiling ? 'シェーダーを準備中…' : '光線を追跡中…')
      if (n < 128) queued = requestAnimationFrame(draw)
    } catch (e) {
      console.error(e)
      pt = null
      building = false
      s.mode = 'live'
      status('この環境でパストレースを初期化できませんでした。')
      refresh()
    }
  }
  controls.addEventListener('change', () => {
    if (viewChange) return
    active = true
    clearTimeout(settle)
    settle = setTimeout(() => {
      active = false
      refresh()
    }, 175)
    refresh()
  })
  window.addEventListener('resize', resize)
  view(0)
  resize()
  step(90)
  return {
    s,
    view,
    apply,
    world,
    r,
    camera,
    controls,
    fx,
    refresh,
    get tracer() {
      return pt
    },
  }
}
