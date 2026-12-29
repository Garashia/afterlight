import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// A flat 77 x 38 mm print. Its centre lines up with the +Z meridian.
function filmLabel() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const c = canvas.getContext('2d')
  const ink = '#191813',
    cream = '#fff2cf',
    ochre = '#f7ae21',
    red = '#b9281d'
  const fill = (color, x, y, w, h) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function text(str, y, size, color, x = 1024, wordmark = false) {
    c.font = wordmark
      ? 'italic 700 ' + size + 'px Georgia, "Times New Roman", serif'
      : 'bold ' + size + 'px Arial, sans-serif'
    c.fillStyle = color
    c.textAlign = 'center'
    c.fillText(str, x, y)
  }
  fill(ochre, 0, 0, 2048, 1024)
  fill(ink, 0, 0, 2048, 76)
  fill(red, 0, 91, 2048, 12)
  fill(ink, 0, 813, 2048, 211)
  fill(red, 0, 781, 2048, 24)
  // Sunset bands on the shoulder.
  c.save()
  c.translate(1024, 0)
  c.transform(1, -0.1, 0, 1, 0, 0)
  fill('#ef7321', -800, 304, 1600, 32)
  fill('#dc4119', -800, 336, 1600, 42)
  fill(red, -800, 378, 1600, 50)
  c.restore()
  text('Afterlight', 244, 118, ink, 1024, true)
  text('400', 674, 294, ink)
  text('C O L O R   N E G A T I V E', 743, 31, ink)
  text('36', 925, 108, cream, 874)
  text('EXPOSURES', 953, 16, cream, 874)
  fill(cream, 973, 848, 3, 105)
  text('135   /   35 mm', 885, 37, cream, 1123)
  text('PROCESS   C-41', 939, 31, ochre, 1123)
  // Back of the wrap, including a stylized DX contact pattern.
  for (const x of [0, 2048]) {
    fill(ink, x - 462, 0, 924, 1024)
    fill(cream, x - 380, 110, 760, 194)
    let pos = -350
    for (let i = 0; i < 91; i++) {
      fill(ink, x + pos, 124, 2 + ((i * 19) % 4) * 2, 118)
      pos += 5 + ((i * 41) % 6)
    }
    text('1 3 5   •   4 0 0   •   3 6   •   0 2 7 5', 287, 31, ink, x)
    text('AFTERLIGHT   /   DAYLIGHT', 422, 44, cream, x)
    for (let k = 0; k < 12; k++) {
      if (0b011001011011 & (1 << k))
        fill('#b7b5aa', x - 374 + (k % 6) * 126, 500 + Math.floor(k / 6) * 180, 118, 174)
    }
    text('ISO 400/27°     •     24 × 36 mm', 943, 36, cream, x)
  }
  // Seeded flecks and small scuffs in the printed enamel.
  let state = 1729
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 12000; i++) {
    c.globalAlpha = 0.05 + 0.29 * random()
    fill(
      random() < 0.5 ? ink : cream,
      random() * 2048,
      random() * 1024,
      random() * 2,
      1 + 16 * random() ** 14,
    )
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function makeFilm() {
  const roll = new THREE.Group()
  roll.name = 'Afterlight 400'
  // Dimensions below are in millimetres. Mesh coordinates are stored in metres.
  function add(name, geometry, material, y = 0, x = 0, z = 0) {
    geometry.scale(0.001, 0.001, 0.001)
    const part = new THREE.Mesh(geometry, material)
    part.name = name
    part.position.set(x * 0.001, y * 0.001, z * 0.001)
    part.castShadow = part.receiveShadow = true
    roll.add(part)
    return part
  }
  const lathe = (profile, segments = 64) =>
    new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      segments,
    )
  const lacquer = new THREE.MeshStandardMaterial({ color: 0x232324, roughness: 0.32, metalness: 0.52 })
  const steel = new THREE.MeshStandardMaterial({ color: 0xb5aca0, roughness: 0.33, metalness: 0.93 })
  const spool = new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.45 })
  const label = new THREE.MeshStandardMaterial({ map: filmLabel(), roughness: 0.5, metalness: 0.07 })
  add(
    'Printed shell',
    new THREE.CylinderGeometry(12.26, 12.26, 38.6, 96, 1, true, -Math.PI),
    label,
    20.6,
  )

  // Rolled steel edges and a shallow pressed recess around the central hub.
  for (const top of [false, true]) {
    const y = top ? 39.2 : 2
    const cap = add(
      'Pressed cap',
      lathe([
        [12.15, 0.02],
        [12.64, 0.02],
        [12.84, 0.24],
        [12.84, 1.65],
        [12.72, 1.9],
        [12.48, 2],
        [12.19, 2],
        [11.85, 1.8],
        [11.35, 1.13],
        [10.92, 1],
        [5.64, 1],
        [5.15, 1.38],
        [4.45, 1.38],
        [4.42, 0.42],
      ]),
      lacquer,
      y,
    )
    const edge = add(
      'Worn rim',
      lathe([
        [12.841, 1.59],
        [12.85, 1.67],
        [12.735, 1.9],
      ]),
      steel,
      y,
    )
    if (!top) cap.rotation.x = edge.rotation.x = Math.PI
  }
  add(
    'Rewind spool',
    lathe(
      [
        [4.83, 38],
        [4.83, 39.85],
        [4.23, 40.2],
        [4.23, 46.65],
        [4.03, 46.93],
        [3.84, 47],
        [3.42, 47],
        [3.13, 46.8],
        [3.11, 46.53],
        [3.11, 37],
      ],
      48,
    ),
    spool,
  )
  add('Hub floor', new THREE.CylinderGeometry(4.5, 4.5, 1, 40), spool, 37)
  add('Rewind key', new RoundedBoxGeometry(6.4, 7.7, 1.25, 1, 0.24), spool, 41.2).rotation.y = 0.54
  add('Lower hub', new THREE.CylinderGeometry(4.7, 4.7, 2, 40), spool, 1.36)
  for (const side of [-1, 1]) {
    add(
      'Film gate',
      new RoundedBoxGeometry(4.9, 37.8, 1.21, 1, 0.25),
      lacquer,
      20.6,
      13.85,
      side * 1.04,
    )
  }
  add(
    'Felt light seal',
    new THREE.BoxGeometry(4, 36.95, 1.25),
    new THREE.MeshStandardMaterial({ color: 0x1b100d, roughness: 0.96 }),
    20.6,
    14.06,
  )
  return roll
}
