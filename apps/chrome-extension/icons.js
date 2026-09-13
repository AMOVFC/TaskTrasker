/**
 * Inline SVG icon factory.
 *
 * The extension's CSP forbids inline scripts and the popup has no bundler,
 * so icons are built from DOM calls rather than innerHTML. Kept apart from
 * the views so adding or restyling an icon touches nothing else.
 *
 * Attaches to self.TaskTrasker.icons.
 */

;(function () {
  self.TaskTrasker = self.TaskTrasker || {}

  var SVG_NS = 'http://www.w3.org/2000/svg'

  function svgEl(tag, attrs, children) {
    var el = document.createElementNS(SVG_NS, tag)

    if (attrs) {
      Object.keys(attrs).forEach(function (key) { el.setAttribute(key, attrs[key]) })
    }

    if (children) {
      children.forEach(function (child) { el.appendChild(child) })
    }

    return el
  }

  var STROKE = {
    fill: 'none',
    stroke: 'currentColor',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  }

  function strokeIcon(size, strokeWidth, children) {
    return svgEl(
      'svg',
      Object.assign({ width: String(size), height: String(size), viewBox: '0 0 24 24', 'stroke-width': strokeWidth }, STROKE),
      children,
    )
  }

  function createChevronIcon() {
    return strokeIcon(14, '2.5', [svgEl('polyline', { points: '9 18 15 12 9 6' })])
  }

  function createCloseIcon() {
    return strokeIcon(14, '2', [
      svgEl('line', { x1: '18', y1: '6', x2: '6', y2: '18' }),
      svgEl('line', { x1: '6', y1: '6', x2: '18', y2: '18' }),
    ])
  }

  function createPencilIcon() {
    return strokeIcon(13, '2', [
      svgEl('path', { d: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7' }),
      svgEl('path', { d: 'M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z' }),
    ])
  }

  function createGoogleIcon() {
    return svgEl('svg', { viewBox: '0 0 24 24', width: '18', height: '18', class: 'google-icon' }, [
      svgEl('path', { d: 'M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z', fill: '#4285F4' }),
      svgEl('path', { d: 'M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z', fill: '#34A853' }),
      svgEl('path', { d: 'M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z', fill: '#FBBC05' }),
      svgEl('path', { d: 'M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z', fill: '#EA4335' }),
    ])
  }

  self.TaskTrasker.icons = {
    svgEl: svgEl,
    createChevronIcon: createChevronIcon,
    createCloseIcon: createCloseIcon,
    createPencilIcon: createPencilIcon,
    createGoogleIcon: createGoogleIcon,
  }
})()
