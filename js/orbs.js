/*! 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。 */
// Orthographic sampling of the spherical texture. Moon north is up.
;((X, A) => {
  const { D, clamp, mod } = X.Astro
  const cache = new Map(),
    maps = [],
    base = [
      '#ffbd55',
      '#d9d6c8',
      '#c3beb9',
      '#f5daab',
      '#f68a61',
      '#eed4b4',
      '#ebdbac',
      '#79cfde',
      '#bb9ff5',
      '#d0a4fd',
      '#f4a3cb',
    ]
  const ready = Promise.all(
    X.surface.map(
      (data, i) =>
        new Promise((resolve) => {
          const img = new Image()
          img.onload = () => {
            const c = document.createElement('canvas')
            c.width = img.width
            c.height = img.height
            const g = c.getContext('2d')
            g.drawImage(img, 0, 0)
            maps[i] = { w: c.width, h: c.height, pixels: g.getImageData(0, 0, c.width, c.height).data }
            resolve()
          }
          img.onerror = () => resolve()
          img.src = 'data:image/jpeg;base64,' + data
        }),
    ),
  ).then(() => cache.clear())
  function project(i, size, f) {
    const res = size > 84 ? 384 : size > 32 ? 128 : 64
    let key = i + '-' + res,
      angle = 0,
      lib = {}
    const map = maps[i]
    if (i === 1) {
      angle = f.moon.angle
      lib = A.Libration(f.site.t)
      key +=
        '-' + Math.round(angle * 12) + '-' + Math.round(lib.elat * 5) + '-' + Math.round(lib.elon * 5)
    }
    if (cache.has(key)) return cache.get(key)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = res
    const g = canvas.getContext('2d'),
      r = res / 2
    if (map) {
      const im = g.createImageData(res, res)
      const ct = Math.cos((lib.elat || 0) * D),
        st = Math.sin((lib.elat || 0) * D)
      for (let j = 0; j < res; j++)
        for (let h = 0; h < res; h++) {
          const x = (h + 0.5 - r) / r,
            y = (r - j - 0.5) / r,
            z2 = 1 - x * x - y * y
          if (z2 < 0) continue
          const z = Math.sqrt(z2),
            long = Math.atan2(x, z * ct - y * st) / (2 * Math.PI) + (lib.elon || 0) / 360
          const lat = Math.asin(clamp(y * ct + z * st, -1, 1)) / Math.PI
          const a = Math.floor(mod(0.5 + long, 1) * map.w),
            b = clamp(Math.floor((0.5 - lat) * map.h), 0, map.h - 1)
          const src = (a + b * map.w) * 4,
            dst = (h + j * res) * 4
          const light =
            i === 1 ? x * Math.sin(angle * D) - z * Math.cos(angle * D) : 0.89 * z - 0.3 * x + 0.28 * y
          const amount =
            i === 0
              ? 1.15
              : i === 1
                ? light < 0
                  ? 0.085
                  : 0.38 + 0.78 * Math.pow(light, 0.38)
                : 0.18 + 0.99 * Math.pow(Math.max(0, light), 0.48)
          for (let c = 0; c < 3; c++) {
            const value = map.pixels[src + c]
            const surface = i === 1 ? (value - 186) * 1.14 + 184 : value
            im.data[dst + c] = surface * amount + (i === 1 && light < 0 ? 6 + c * 3 : 0)
          }
          im.data[dst + 3] = 255 * clamp(z2 * r * 0.7, 0, 1)
        }
      g.putImageData(im, 0, 0)
    } else {
      g.fillStyle = base[i]
      g.beginPath()
      g.arc(r, r, r, 0, Math.PI * 2)
      g.fill()
    }
    if (cache.size > 48) cache.delete(cache.keys().next().value)
    cache.set(key, canvas)
    return canvas
  }
  function draw(g, x, y, i, r, f, glow = true) {
    g.save()
    g.translate(x, y)
    const color = base[i]
    if (glow && i < 7) {
      let extent = r * (i === 0 ? 3.1 : 1.95)
      const halo = g.createRadialGradient(0, 0, r * 0.75, 0, 0, extent)
      halo.addColorStop(0, color + (i === 0 ? '9a' : '45'))
      halo.addColorStop(1, color + '00')
      g.fillStyle = halo
      g.fillRect(-extent, -extent, extent * 2, extent * 2)
    }
    g.lineCap = 'round'
    const ring = (front) => {
      for (const [a, opacity, w] of [
        [1.85, 0.45, 0.17],
        [1.64, 0.83, 0.24],
        [1.425, 0.37, 0.105],
      ]) {
        g.strokeStyle = color
        g.globalAlpha = opacity
        g.lineWidth = Math.max(0.6, r * w)
        g.beginPath()
        g.ellipse(0, 0, r * a, r * a * 0.28, 0, front ? 0 : Math.PI, front ? Math.PI : 2 * Math.PI)
        g.stroke()
      }
      g.globalAlpha = 1
    }
    if (i < 7) {
      if (i === 6) {
        g.rotate(-0.38)
        ring(false)
      }
      g.drawImage(project(i, r * 2, f), -r, -r, r * 2, r * 2)
      g.beginPath()
      g.arc(0, 0, r - 0.25, 0, Math.PI * 2)
      g.strokeStyle = i === 0 ? '#ffe9afce' : '#ffffff4d'
      g.lineWidth = 0.65
      g.stroke()
      if (i === 6) ring(true)
    } else {
      g.strokeStyle = color
      g.lineWidth = Math.max(1, r * 0.16)
      g.fillStyle = color
      if (i === 7 || i === 8) {
        if (i === 8) g.rotate(Math.PI)
        g.beginPath()
        g.arc(0, 0, r * 0.78, Math.PI * 0.93, Math.PI * 2.07)
        g.stroke()
        for (const u of [-1, 1]) {
          g.beginPath()
          g.arc(u * r * 0.75, r * 0.44, r * 0.26, 0, 2 * Math.PI)
          g.stroke()
        }
      } else if (i === 9) {
        g.beginPath()
        g.moveTo(0, -r)
        g.quadraticCurveTo(0.2 * r, -0.12 * r, r, 0)
        g.quadraticCurveTo(0.2 * r, 0.12 * r, 0, r)
        g.quadraticCurveTo(-0.2 * r, 0.12 * r, -r, 0)
        g.quadraticCurveTo(-0.2 * r, -0.12 * r, 0, -r)
        g.fill()
      } else {
        g.beginPath()
        g.arc(0, 0, 0.88 * r, 0, Math.PI * 2)
        g.stroke()
        g.beginPath()
        g.arc(0, 0, 0.39 * r, 0, Math.PI * 2)
        g.fill()
      }
    }
    g.restore()
  }
  function badge(canvas, i, f) {
    if (!canvas) return
    const side = canvas.clientWidth || 30
    const d = clamp(window.devicePixelRatio, 1, 2)
    canvas.height = canvas.width = Math.round(d * side)
    const g = canvas.getContext('2d')
    g.scale(d, d)
    draw(g, side / 2, side / 2, i, side * (i === 6 ? 0.24 : 0.457), f, false)
  }
  X.Orbs = { draw, badge, ready, base }
})(globalThis.XH, globalThis.Astronomy)
