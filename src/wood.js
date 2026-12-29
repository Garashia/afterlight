import relief from './glsl/height-field.glsl?raw'
import * as T from 'three'

// In this scene 1 unit = 1 m. The board is in XZ, with UV axes +X, -Z.
// Orthographic depth from below captures the actual separation from the receiver.
export function contactAtlas(renderer, group) {
  const cam = new T.OrthographicCamera(-0.25, 0.25, 0.25, -0.25, 0.01, 0.21)
  cam.position.set(0, -0.02, 0)
  cam.up.set(0, 0, 1)
  cam.lookAt(0, 0, 0)
  const rt = new T.WebGLRenderTarget(1024, 1024)
  rt.depthTexture = new T.DepthTexture(1024, 1024)
  const scene = new T.Scene()
  scene.add(group)
  scene.overrideMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide })
  renderer.setRenderTarget(rt)
  renderer.render(scene, cam)
  renderer.setRenderTarget(null)
  scene.overrideMaterial.dispose()
  scene.remove(group)
  return rt
}

export function makeWood([color, normal, arm, height], contact, params) {
  color.colorSpace = T.SRGBColorSpace
  for (const t of [color, normal, arm, height]) {
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.setScalar(2)
    t.offset.set(0.09, 0.06)
    t.anisotropy = 4
  }
  const mat = new T.MeshStandardMaterial({
    map: color,
    normalMap: normal,
    roughnessMap: arm,
    roughness: 0.84,
    aoMap: arm,
    normalScale: new T.Vector2(0.68, 0.68),
  })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uHeight: { value: height },
      uContact: { value: contact.depthTexture },
      ...params,
    })
    shader.vertexShader =
      'varying vec3 wPos;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nwPos=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    let f =
      relief +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        'float woodLight; vec2 hitUV=reliefUV(vMapUv,normalize(cameraPosition-wPos),woodLight);\n#include <map_fragment>',
      )
    for (const k of [
      'map_fragment',
      'normal_fragment_maps',
      'roughnessmap_fragment',
      'aomap_fragment',
    ]) {
      f = f.replace(
        '#include <' + k + '>',
        T.ShaderChunk[k].replace(/v(Map|NormalMap|RoughnessMap|AoMap)Uv/g, 'hitUV'),
      )
    }
    shader.fragmentShader = f
      .replace(
        '#include <lights_fragment_begin>',
        T.ShaderChunk.lights_fragment_begin.replace(
          'getDirectionalLightInfo( directionalLight, directLight );',
          '$&\n directLight.color*=woodLight;',
        ),
      )
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight*=contactAO(wPos.xz);\n#include <opaque_fragment>',
      )
  }
  const wood = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), mat)
  wood.rotation.x = -Math.PI / 2
  wood.receiveShadow = true
  wood.name = 'Worn table / ray-intersected height field'
  return {
    wood,
    displace() {
      // The path tracer only reads geometry + PBR data. Tessellate the hero region
      // densely and stretch the outermost rows over the less visible table edges.
      const n = 240,
        g = new T.PlaneGeometry(1.1, 1.1, n, n)
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.canvas.width = ctx.canvas.height = 1024
      ctx.drawImage(height.image, 0, 0, 1024, 1024)
      const pixels = ctx.getImageData(0, 0, 1024, 1024).data
      const { position: a, uv } = g.attributes
      const mod = (v) => Math.floor((v - Math.floor(v)) * 1024)
      const stretch = (v) => v * (0.29 + 0.71 * Math.pow(Math.abs(v) / 0.55, 5))
      for (let i = 0; i < a.count; i++) {
        const x = stretch(a.getX(i)),
          y = stretch(a.getY(i)),
          u = x / 1.1 + 0.5,
          v = y / 1.1 + 0.5
        const h = pixels[4 * (mod(u * 2 + 0.09) + 1024 * mod(1 - v * 2 - 0.06))] / 255
        a.setXYZ(i, x, y, T.MathUtils.clamp((h - 0.344) * 0.0018, -0.0005, 0.00022))
        uv.setXY(i, u, v)
      }
      g.computeVertexNormals()
      return g
    },
  }
}
