import { engine, views } from './engine.js'
import { moods } from './studio.js'
import { icon } from './icons.js'
const $ = (selector) => document.querySelector(selector),
  all = (selector) => [...document.querySelectorAll(selector)]
const press = (node, yes) => node.setAttribute('aria-pressed', String(yes))
const thumb = (n) =>
  window.__assets?.['assets/' + n + '.jpg']
    ? 'data:image/jpeg;base64,' + window.__assets['assets/' + n + '.jpg']
    : './assets/' + n + '.jpg'
const loading = $('#loading')
const styleButtons = all('#styles button')
const styleNames = styleButtons.map((b) => b.dataset.style)
const hashStyle = () => Math.max(0, styleNames.indexOf(location.hash.slice(1)))
const preview = (i) => thumb(i === 0 ? 'cover' : styleNames[i])
loading.style.backgroundImage = 'url("' + preview(hashStyle()) + '")'
const canvas = $('#scene'),
  bar = $('#bar'),
  status = $('#progress')
const step = (p) => bar.style.setProperty('--pct', p + '%')
function message(str) {
  if (staticMode) return
  if (status.textContent !== str) status.textContent = str
  status.hidden = !str
  $('#save').disabled = lab?.s.mode === 'trace' && !str.includes('spp')
}
function error(err) {
  if (staticMode) return
  console.error(err)
  staticMode = true
  popup(null)
  for (const el of all('#scene, .modes, .utils, #compare, #progress, footer, #loading, #live-info'))
    el.hidden = true
  for (const el of all('#still, #static-note, #static-info')) el.hidden = false
  document.body.dataset.ready = 'static'
  showStyle(hashStyle())
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  error('WebGL context lost')
})
for (const a of all('dialog a')) {
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
}
for (const i of all('[data-icon]')) i.innerHTML = icon(i.dataset.icon)
for (const [idx, v] of views.entries()) {
  const b = document.createElement('button')
  b.title = v.name
  b.setAttribute('aria-label', v.name)
  b.innerHTML = '<img src="' + thumb('thumb' + idx) + '" alt="">'
  $('#angles').append(b)
}
const presets = ['sun', 'cloud', 'moon']
for (const [i, m] of moods.entries()) {
  const b = document.createElement('button')
  b.innerHTML = '<i>' + icon(presets[i]) + '</i>' + m.name + '<i>' + icon('check') + '</i>'
  $('#lights').append(b)
}
let first = true,
  lab,
  defaults,
  staticMode = false
function showStyle(i) {
  styleButtons.forEach((b, j) => press(b, j === i))
  if (staticMode) {
    const image = $('#still')
    image.src = preview(i)
    image.alt = styleButtons[i].textContent + 'で描いた35mmカメラとフィルム'
  }
}
function linkStyle(i) {
  const hash = '#' + styleNames[i]
  if (location.hash !== hash) history.replaceState(history.state, '', hash)
}
function selectStyle(i) {
  popup(null)
  if (staticMode) showStyle(i)
  else if (lab) {
    lab.apply('style', i)
    update()
  }
}
styleButtons.forEach((b, i) => {
  b.onclick = () => {
    linkStyle(i)
    selectStyle(i)
  }
})
window.addEventListener('hashchange', () => selectStyle(hashStyle()))
for (const b of [$('#about'), $('#learn')])
  b.onclick = () => {
    popup(null)
    $('#info').showModal()
  }
$('#info button').onclick = () => $('#info').close()
$('#info').onclick = (e) => {
  const rect = $('#info').getBoundingClientRect()
  if (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  )
    $('#info').close()
}
function changed(s) {
  if (staticMode) return
  if (first) {
    first = false
    step(100)
    requestAnimationFrame(() => {
      loading.classList.add('done')
      setTimeout(() => (loading.hidden = true), 500)
    })
    document.body.dataset.ready = 'true'
  }
  if (lab) update()
}
const fields = []
function range(tab, key, label, min, max, step, format) {
  const root = document.createElement('label')
  root.className = 'range'
  root.innerHTML =
    '<span>' +
    label +
    '</span><output></output><input type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '">'
  const input = root.querySelector('input'),
    val = root.querySelector('output')
  input.id = key
  $(tab).append(root)
  input.oninput = () => {
    val.textContent = format(+input.value)
    lab.apply(key, +input.value)
  }
  fields.push((s) => {
    input.value = s[key]
    val.textContent = format(s[key])
    input.disabled = (['aperture', 'focus'].includes(key) && !s.dof) || (key === 'filmNM' && !s.coated)
  })
}
function check(tab, key, label, mode) {
  const root = document.createElement('label')
  root.innerHTML = '<span>' + label + '</span><input type="checkbox" id="' + key + '">'
  const input = root.querySelector('input')
  $(tab).append(root)
  input.onchange = () => lab.apply(key, input.checked)
  fields.push((s) => {
    input.checked = s[key]
    root.hidden = mode && s.mode !== mode
  })
}
function choices(tab, key, label, options, mode) {
  const root = document.createElement('label')
  root.innerHTML =
    '<span>' +
    label +
    '</span><select id="' +
    key +
    '">' +
    options.map(([v, t]) => '<option value="' + v + '">' + t + '</option>').join('') +
    '</select>'
  const select = root.querySelector('select')
  $(tab).append(root)
  select.onchange = () => lab.apply(key, +select.value)
  fields.push((s) => {
    select.value = s[key]
    root.hidden = mode && s.mode !== mode
  })
}
range('#camera', 'exposure', '露出補正', -2, 2, 0.1, (x) => (x > 0 ? '+' : '') + x.toFixed(1) + ' EV')
check('#camera', 'dof', '被写界深度')
range('#camera', 'aperture', '絞り', 1.4, 22, 0.1, (x) => 'ƒ / ' + x.toFixed(1))
range('#camera', 'focus', 'ピント距離', 0, 0.55, 0.001, (x) =>
  x ? (x * 100).toFixed(1) + ' cm' : '自動追従',
)
choices('#camera', 'scale', '描画解像度', [
  [0.5, '50%'],
  [0.75, '75%'],
  [1, '100%'],
])
choices(
  '#camera',
  'bounces',
  '光線の最大バウンス数',
  [
    [1, '1'],
    [2, '2'],
    [4, '4'],
    [6, '6'],
    [8, '8'],
  ],
  'trace',
)
range('#tech', 'ink', '輪郭線の太さ', 0, 3, 0.1, (x) => (x ? x.toFixed(1) : 'オフ'))
range('#tech', 'bands', '陰影の段数', 2, 6, 1, (x) => x + ' 段')
check('#tech', 'ibl', 'HDR環境光・反射')
check('#tech', 'normal', '法線マッピング')
check('#tech', 'pom', '木目の視差と自己影（POM）', 'live')
check('#tech', 'ao', '接地影・スクリーン空間AO', 'live')
check('#tech', 'fog', '散乱光のレイマーチング', 'live')
check('#tech', 'coated', 'レンズの薄膜干渉', 'live')
range('#tech', 'filmNM', 'コーティングの膜厚', 70, 650, 1, (x) => x + ' nm')
check('#tech', 'denoise', '深度ガイド付きノイズ除去', 'trace')
check('#tech', 'glow', 'ハイライトのにじみ')
check('#tech', 'grain', 'フィルム粒子')
const photoFields = [
  'ibl',
  'normal',
  'pom',
  'coated',
  'filmNM',
  'fog',
  'glow',
  'grain',
  'dof',
  'aperture',
  'focus',
]
fields.push((s) => {
  for (const key of photoFields) {
    const liveOnly = ['pom', 'coated', 'filmNM', 'fog'].includes(key)
    $('#' + key).parentNode.hidden = s.style !== 0 || (liveOnly && s.mode === 'trace')
  }
  const inked = s.style === 1 || s.style === 3
  for (const el of all('#ink, #bands')) el.parentNode.hidden = !inked
})
const debugLabels = [
  '完成画像',
  'カメラからの深度',
  '深度から復元した法線',
  '直射光の遮蔽',
  '空気の散乱光 ×6',
  'スクリーン空間AO',
  'ピント面とボケ量',
]
$('#debug').innerHTML = debugLabels.map((d) => '<button>' + d + '</button>').join('') + '<p></p>'
function popup(which) {
  for (const [node, button] of [
    ['panel', 'settings'],
    ['lights', 'lighting'],
  ]) {
    $('#' + node).hidden = which !== node
    $('#' + button).setAttribute('aria-expanded', String(which === node))
  }
}
function update() {
  if (staticMode) return
  const s = lab.s,
    live = s.mode === 'live'
  showStyle(s.style)
  if (hashStyle() !== s.style) linkStyle(s.style)
  press($('#trace'), !live)
  press($('#live'), live)
  $('#mood').textContent = moods[s.mood].name
  $('#lighting i').innerHTML = icon(presets[s.mood])
  all('#angles button').forEach((b, i) => press(b, s.view === i))
  all('#lights button').forEach((b, i) => {
    press(b, s.mood === i)
    b.lastChild.hidden = i !== s.mood
  })
  for (const f of fields) f(s)
  all('#debug button').forEach((b, i) => {
    press(b, s.diagnostic === i)
    b.hidden = !live || (s.style !== 0 && (i === 4 || i === 6))
  })
  $('#debug p').textContent = !live
    ? '解析表示はリアルタイムで利用できます。'
    : s.diagnostic === 6
      ? '青は手前、橙は奥、暗い部分がピント面です。'
      : s.diagnostic === 3
        ? '橙は直射光が届く面、紺は影、灰は計算範囲外です。'
        : ''
  $('#split').disabled = s.diagnostic !== 0 && live
  $('#compare').hidden = s.divide < 0
  press($('#split'), s.divide >= 0)
  if (s.divide >= 0) $('#compare').style.setProperty('--at', s.divide * 100 + '%')
}
function bind() {
  const set = (key, value) => {
    lab.apply(key, value)
    update()
  }
  $('#live').onclick = () => set('mode', 'live')
  $('#trace').onclick = () => set('mode', 'trace')
  $('#lighting').onclick = () => popup($('#lights').hidden ? 'lights' : null)
  $('#settings').onclick = () => popup($('#panel').hidden ? 'panel' : null)
  $('#panel .close').onclick = () => popup(null)
  canvas.onpointerdown = () => popup(null)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      popup(null)
      if (lab.s.divide >= 0) set('divide', -1)
    }
  })
  all('#angles button').forEach(
    (b, i) =>
      (b.onclick = () => {
        popup(null)
        lab.view(i)
        update()
      }),
  )
  all('#lights button').forEach(
    (b, i) =>
      (b.onclick = () => {
        set('mood', i)
        popup(null)
      }),
  )
  all('.tabs button').forEach(
    (b, i) =>
      (b.onclick = () => {
        all('.tabs button').forEach((b, j) => press(b, i === j))
        all('#panel section').forEach((sec, j) => (sec.hidden = j !== i))
      }),
  )
  all('#debug button').forEach(
    (b, i) =>
      (b.onclick = () => {
        lab.s.divide = -1
        set('diagnostic', i)
      }),
  )
  $('#reset').onclick = () => {
    for (const [k, v] of Object.entries(defaults)) if (lab.s[k] !== v && k !== 'view') lab.apply(k, v)
    lab.view(0)
    update()
  }
  $('#split').onclick = () => {
    popup(null)
    $('#boundary').value = 50
    set('divide', lab.s.divide < 0 ? 0.5 : -1)
  }
  $('#boundary').oninput = (e) => set('divide', +e.target.value / 100)
  $('#save').onclick = () =>
    canvas.toBlob((blob) => {
      if (!blob) {
        message('PNGを保存できませんでした')
        return
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      const type = lab.s.style ? styleNames[lab.s.style] : lab.s.mode
      a.download = 'Afterlight-' + type + '-' + views[lab.s.view].name + '.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    })
  $('#full').hidden = !document.fullscreenEnabled
  $('#full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      message('このブラウザでは全画面にできません。')
    }
  }
  document.onfullscreenchange = () => {
    const on = !!document.fullscreenElement
    $('#full i').innerHTML = icon(on ? 'shrink' : 'expand')
    $('#full').title = on ? '全画面を終了' : '全画面表示'
    $('#full').setAttribute('aria-label', $('#full').title)
  }
}
window.addEventListener('error', (e) => {
  if (e.error) error(e.error)
})
engine(canvas, step, message, changed)
  .then((instance) => {
    lab = instance
    defaults = { ...lab.s }
    if (hashStyle()) lab.apply('style', hashStyle())
    bind()
    update()
    if (import.meta.env.DEV) window.lab = lab
  })
  .catch(error)
