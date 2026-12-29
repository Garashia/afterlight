import inkShader from './glsl/ink.glsl?raw'
import inspect from './glsl/inspect.glsl?raw'
import halation from './glsl/halation.glsl?raw'
import denoise from './glsl/denoise.glsl?raw'
import compose from './glsl/develop.glsl?raw'
import air from './glsl/volume.glsl?raw'
import vertexShader from './glsl/fullscreen.vert.glsl?raw'
import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// All intermediate colors are linear. Convert to the display transfer function once.

function pass(fragmentShader, uniforms, toneMapped = false) {
  return new FullScreenQuad(
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped,
    }),
  )
}
export function optics(renderer, camera, studio) {
  const { scene, sun } = studio
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: Math.min(innerWidth < 740 ? 2 : 4, renderer.capabilities.maxSamples),
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  })
  target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
  const volume = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const u = (v) => ({ value: v })
  const uniforms = {
    look: u(0),
    daylight: u(0),
    ink: u(1),
    diagnostic: u(0),
    src: u(null),
    samples: u(0),
    footprint: u(1),
    texelSize: u(new T.Vector2()),
    zBuf: u(target.depthTexture),
    beauty: u(target.texture),
    shafts: u(volume.texture),
    invProj: u(camera.projectionMatrixInverse),
    camWorld: u(camera.matrixWorld),
    shadowMatrix: u(sun.shadow.matrix),
    shadowTex: u(null),
    sunCol: u(new T.Color()),
    sunDir: studio.params.uSun,
    density: u(0),
    steps: u(32),
    zNear: u(camera.near),
    zFar: u(camera.far),
    focus: u(0.25),
    coc: u(0),
    px: u(new T.Vector2()),
    fogOn: u(true),
    aoOn: u(true),
    isTrace: u(false),
    fast: u(false),
    dofOn: u(true),
    glowOn: u(true),
    divide: u(-1),
    grain: u(0.014),
    exposure: u(1),
  }
  const scatter = pass(air, uniforms),
    grade = pass(
      compose
        .replace('// INSPECT', inspect)
        .replace('// HALATION', halation)
        .replace('// INK', inkShader),
      uniforms,
      true,
    )
  const reduce = pass(denoise, uniforms)
  const buffers = [false, true].map(
    (mip) =>
      new T.WebGLRenderTarget(1, 1, {
        type: T.HalfFloatType,
        depthBuffer: false,
        generateMipmaps: mip,
        minFilter: mip ? T.LinearMipmapLinearFilter : T.LinearFilter,
      }),
  )
  function trace(target, samples, filter) {
    const { width: w, height: h } = target
    uniforms.samples.value = samples
    uniforms.texelSize.value.set(1 / w, 1 / h)
    let texture = target.texture
    for (let k = 0; k < 2; k++) {
      if (k === 0 && !filter) continue
      buffers[k].setSize(w, h)
      uniforms.footprint.value = filter ? 1 + k : 0
      uniforms.src.value = texture
      renderer.setRenderTarget(buffers[k])
      reduce.render(renderer)
      texture = buffers[k].texture
    }
    output(texture, true)
  }
  let width = 1,
    height = 1
  function output(texture, trace = false) {
    uniforms.beauty.value = texture
    uniforms.isTrace.value = trace
    renderer.setRenderTarget(null)
    grade.render(renderer)
  }
  function raster(fast = false) {
    const size = renderer.getDrawingBufferSize(new T.Vector2())
    const scale = fast ? 0.55 : 1
    width = Math.max(2, Math.round(size.x * scale))
    height = Math.max(2, Math.round(size.y * scale))
    target.setSize(width, height)
    volume.setSize(Math.ceil(width / 2), Math.ceil(height / 2))
    uniforms.px.value.set(1 / width, 1 / height)
    uniforms.fast.value = fast
    uniforms.focus.value = camera.focusDistance
    uniforms.coc.value =
      (camera.bokehSize * 0.0005 * height) /
      (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * camera.focusDistance)
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    uniforms.zBuf.value = target.depthTexture
    uniforms.shadowTex.value = sun.shadow.map.texture
    if (uniforms.fogOn.value || uniforms.diagnostic.value === 4) {
      uniforms.steps.value = fast ? 12 : 36
      uniforms.sunCol.value.copy(sun.color).multiplyScalar(sun.intensity * 0.15)
      renderer.setRenderTarget(volume)
      scatter.render(renderer)
    }
    output(target.texture)
  }
  return {
    raster,
    trace,
    output,
    uniforms,
    showTrace: () => output(buffers[1].texture, true),
    display: () => output(target.texture),
  }
}
