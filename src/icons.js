// Stroke icons for the viewer. No external font or SVG requests.
const paths = {
  cube: 'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5M12 12v10',
  rays: 'M12 2v4m0 12v4M2 12h4m12 0h4M5 5l2.5 2.5m9 9L19 19m0-14L5 19M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  compare:
    'M12 2v20M9 4H5Q3 4 3 6v12q0 2 2 2h4M15 4h4q2 0 2 2v12q0 2-2 2h-4M16 8l3-3m-3 8 5-5m-5 10 5-5m-2 7 2-2',
  expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  shrink: 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
  up: 'm6 15 6-6 6 6',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 2v1.5M2 12h1.5M12 22v-1.5M22 12h-1.5M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  cloud: 'M7 18a5 5 0 0 1-1-9.9 6 6 0 0 1 11.5 1.6A4.2 4.2 0 1 1 18 18Z',
  moon: 'M20.5 14A9 9 0 0 1 10 3 9 9 0 1 0 20.5 14Z',
  sliders:
    'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h2m4 0h12M10 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4m6 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4m-9 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  reset: 'M4 4v6h6M4.2 10a8 8 0 1 1 1 7',
  x: 'M6 6l12 12M6 18 18 6',
  check: 'm5 12 4 4L19 6',
  info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M12 11v5m0-9v.5',
  arrows: 'm8 8-4 4 4 4m8-8 4 4-4 4',
  orbit: 'M11 7v-4l4 4-4 4V7c-5 0-9 2-9 5s4 5 10 5 10-2 10-5c0-1.4-.8-2.5-2.4-3.4M12 15v4',
}
export function icon(name) {
  let body = '<path d="' + paths[name] + '"/>'
  if (name === 'iris')
    body =
      '<circle cx="12" cy="12" r="10.7"/>' +
      Array.from(
        { length: 6 },
        (_, i) => '<path transform="rotate(' + i * 60 + ' 12 12)" d="M7.9 12 13.99 1.48"/>',
      ).join('')
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
    (name === 'iris' ? 1.65 : 1.75) +
    '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    body +
    '</svg>'
  )
}
