/*! 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。 */
/* Polar, hemisphere and zenith views share a continuously varying projection. */
;((X, A) => {
  const { D, mod, short, unit, clamp, dot, read, rotate, cross, sphere } = X.Astro
  const L = X.Locale
  const starLabel = (star, g) => L.star(star, g, true)
  const TAU = Math.PI * 2
  const colors = {
    紫微垣: '#c2a2ff',
    太微垣: '#f3b373',
    天市垣: '#8fbbff',
    苍龙: '#5cddce',
    玄武: '#85afff',
    白虎: '#ffcf8e',
    朱雀: '#ff8f85',
    近南极: '#a3b4cc',
    未分宿: '#9cacc7',
  }
  const lightColors = {
    紫微垣: '#7349a0',
    太微垣: '#a15109',
    天市垣: '#4668a1',
    苍龙: '#09796f',
    玄武: '#275ba2',
    白虎: '#975710',
    朱雀: '#b0352c',
    近南极: '#456480',
    未分宿: '#596071',
  }
  const hue = (g, light = false) =>
    (light ? lightColors : colors)[g.zone] || (light ? '#415f75' : '#b6cced')
  const mountain = 158
  function bodyFont() {
    if (L.en) return 'system-ui, -apple-system, Segoe UI, sans-serif'
    return L.trad
      ? "'PingFang TC','Microsoft JhengHei',sans-serif"
      : "'PingFang SC','Microsoft YaHei',system-ui,sans-serif"
  }
  function termFont() {
    if (L.en) return 'Georgia, Cambria, serif'
    return L.trad
      ? "'Songti TC','Noto Serif CJK TC',serif"
      : "'Songti SC','STSong','Noto Serif CJK SC',serif"
  }

  const circle = (g, x, y, r) => {
    g.beginPath()
    g.arc(x, y, Math.max(0, r), 0, TAU)
  }
  const dotAt = (g, x, y, r, col) => {
    circle(g, x, y, r)
    g.fillStyle = col
    g.fill()
  }
  function line(g, a, b, c, w = 1) {
    g.beginPath()
    g.moveTo(...a)
    g.lineTo(...b)
    g.strokeStyle = c
    g.lineWidth = w
    g.stroke()
  }
  function halo(g, x, y, r, c, alpha) {
    const old = g.globalAlpha
    const fill = g.createRadialGradient(x, y, 0.1, x, y, r)
    fill.addColorStop(0, c)
    fill.addColorStop(0.33, c + '64')
    fill.addColorStop(1, c + '00')
    g.fillStyle = fill
    g.globalAlpha = alpha * old
    g.fillRect(x - r, y - r, r * 2, r * 2)
    g.globalAlpha = old
  }
  function glint(g, x, y, r, col, alpha = 1) {
    g.save()
    g.globalAlpha *= alpha
    g.translate(x, y)
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2)
      g.beginPath()
      g.moveTo(-r * 0.17, 0)
      g.quadraticCurveTo(-r * 0.04, -r * 0.15, 0, -r)
      g.quadraticCurveTo(r * 0.04, -r * 0.15, r * 0.17, 0)
      g.lineTo(0, 0)
      g.closePath()
      g.fillStyle = col
      g.fill()
    }
    g.restore()
  }
  const ease = (t) => t * t * (3 - 2 * t)
  const blend = (a, b, t) => a + (b - a) * t
  function camera(f, mode, spin = 0) {
    const zenith = mode === 'zenith',
      ball = mode === 'globe'
    return {
      ra: mod(f.site.lst + spin),
      dec: zenith ? f.site.lat : ball ? 42 : 90,
      ball: ball ? 1 : 0,
      limit: zenith ? 90 : mountain,
      dx: 0,
      dy: 0,
      zoom: 1,
      roll: 0,
      zen: zenith ? 1 : 0,
    }
  }
  function interpolate(a, b, t) {
    const out = {}
    for (const key of Object.keys(a)) out[key] = blend(a[key], b[key], t)
    out.ra = a.ra + short(b.ra - a.ra) * t
    out.roll = a.roll + short(b.roll - a.roll) * t
    return out
  }
  function basis(ra, dec, roll = 0) {
    const z = sphere(ra, dec),
      east = [-Math.sin(ra * D), Math.cos(ra * D), 0],
      north = cross(z, east)
    const c = Math.cos(roll * D),
      s = Math.sin(roll * D)
    const x = east.map((e, i) => -c * e + s * north[i]),
      y = north.map((n, i) => -c * n - s * east[i])
    return { x, y, z }
  }
  function projection(w, h, c, layers = {}) {
    const mobile = w < 580,
      span = Math.min(w, h)
    const outer = Math.max(25, span / 2 - (mobile ? 8 : 14))
    const rim = layers.mansions === false ? 0 : clamp(span * 0.045, 17, 41) * (1 - c.ball) * (1 - c.zen)
    const band = layers.chen === false ? 0 : clamp(span * 0.037, 19, 34) * (1 - c.zen)
    const r = Math.max(12, outer - rim - band - 4 * c.ball - 18 * c.zen) * c.zoom,
      x = w / 2 + c.dx,
      y = h / 2 + c.dy
    const b = basis(c.ra, c.dec, c.roll),
      limit = c.limit * D
    const point = (p, back = false) => {
      const z = clamp(dot(b.z, p), -1, 1)
      const u = dot(b.x, p),
        v = dot(b.y, p),
        s = Math.sqrt(Math.max(1e-15, 1 - z * z))
      if (!back && c.ball > 0.9999 && z < 0) return null
      const q = Math.atan2(s, z)
      if (!back && q > limit && c.ball < 0.001) return null
      const a = r * (c.ball + ((1 - c.ball) * q) / (limit * s))
      const fade = (z < 0 ? 1 - ease(clamp(c.ball * 1.45, 0, 1)) : 1) * (q > limit ? ease(c.ball) : 1)
      return [x + u * a, y + v * a, z, fade]
    }
    function inverse(px, py) {
      const u = (px - x) / r,
        v = (py - y) / r,
        d = Math.hypot(u, v)
      if (d > 1.0001) return null
      const q = c.ball > 0.5 ? Math.asin(Math.min(1, d)) : d * limit
      const k = Math.sin(q) / (d || 1),
        z = Math.cos(q)
      return b.z.map((a, i) => a * z + k * (b.x[i] * u + b.y[i] * v))
    }
    return {
      x,
      y,
      r,
      w,
      h,
      c,
      point,
      inverse,
      b,
      limit,
      outer: outer * c.zoom,
      rim: rim * c.zoom,
      band: band * c.zoom,
      small: mobile,
    }
  }
  // Grain is a continuous, illustrative dust band in galactic coordinates.
  // All distinct points of light, including the faint field, come from the catalogue.
  const noise = (() => {
    let seed = 17059
    const vals = Float32Array.from(
      { length: 256 * 256 },
      () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    )
    return (x, y) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = ease(x - i),
        v = ease(y - j)
      const a = i & 255,
        b = (i + 1) & 255,
        c = (j & 255) << 8,
        d = ((j + 1) & 255) << 8
      return blend(blend(vals[a + c], vals[b + c], u), blend(vals[a + d], vals[b + d], u), v)
    }
  })()
  const cache = {}
  function galaxy(p, f, light, quick) {
    const polar = p.c.ball === 0 && p.c.dec === 90 && p.c.zen === 0
    const res = polar ? 940 : quick ? 120 : Math.min(720, Math.max(220, Math.ceil(p.r * 1.15)))
    const key = polar
      ? 'polar' + light + [f.calendar.date.slice(0, 4)]
      : [
          light,
          res,
          p.c.ra.toFixed(1),
          p.c.dec.toFixed(1),
          p.c.ball.toFixed(2),
          p.c.limit.toFixed(1),
          p.c.roll.toFixed(1),
        ].join(',')
    if (key === cache[polar ? 'poleKey' : 'moveKey']) return cache[polar ? 'pole' : 'move']
    const c = document.createElement('canvas')
    c.width = c.height = res
    const g = c.getContext('2d'),
      im = g.createImageData(res, res),
      a = im.data
    const rot = A.Rotation_EQJ_GAL().rot,
      inv = A.Rotation_EQD_EQJ(f.site.t).rot
    const frame = polar ? basis(0, 90) : p.b
    const [bx, by, bz] = [frame.x, frame.y, frame.z].map((v) => rotate(rot, rotate(inv, v)))
    const rb = res * 0.5
    for (let iy = 0; iy < res; iy++)
      for (let ix = 0; ix < res; ix++) {
        const u = (ix + 0.5 - rb) / rb,
          v = (iy + 0.5 - rb) / rb,
          dist = Math.sqrt(u * u + v * v)
        if (dist >= 1) continue
        const q = blend(dist * p.limit, Math.asin(dist), p.c.ball)
        const z = Math.cos(q),
          s = Math.sin(q) / (dist || 1)
        const Z = (u * bx[2] + v * by[2]) * s + z * bz[2]
        if (Math.abs(Z) > 0.54) continue
        const X0 = (u * bx[0] + v * by[0]) * s + z * bz[0],
          Y0 = (u * bx[1] + v * by[1]) * s + z * bz[1]
        const off = (ix + iy * res) * 4
        const xx = 14 + X0 * 9 + Y0 * 4 + Z,
          yy = 23 + Y0 * 9 - X0 * 4 + Z * 8
        let a1 =
          noise(xx, yy) * 0.42 +
          noise(xx * 2, yy * 2) * 0.28 +
          noise(xx * 5, yy * 5) * 0.15 +
          noise(xx * 16, yy * 16) * 0.1 +
          noise(xx * 46, yy * 46) * 0.05
        const lane = Z + 0.115 * (noise(xx * 0.85 + 20, yy * 0.65) - 0.5),
          b = lane + (a1 - 0.5) * 0.143
        const brightness =
          Math.exp(-b * b * 25) * (0.12 + a1 * 1.4) + Math.exp(-b * b * 80) * (0.5 + X0 * 0.4)
        const dust =
          (1 - 0.83 * Math.exp(-lane * lane * 360) * noise(xx * 5, yy * 4 + 15)) *
          (0.5 + noise(xx * 1.7 + 27, yy * 1.25) * 0.7)
        const strength = Math.max(0, (a1 - 0.22) * brightness * dust)
        a[off] = light ? 77 : 136 + X0 * 54
        a[off + 1] = light ? 84 : 163 + Y0 * 21
        a[off + 2] = light ? 125 : 229
        a[off + 3] = Math.min(light ? 50 : 135, strength * (light ? 77 : 177))
      }
    g.putImageData(im, 0, 0)
    cache[polar ? 'poleKey' : 'moveKey'] = key
    return (cache[polar ? 'pole' : 'move'] = c)
  }
  function fieldColor(ci, light) {
    if (light) return ci > 0.89 ? '#8b6442' : ci < 0.2 ? '#275086' : '#41506e'
    return ci > 1.3
      ? '#ffcb99'
      : ci > 0.75
        ? '#ffe4bd'
        : ci < 0.06
          ? '#a7ccff'
          : ci < 0.35
            ? '#cde6ff'
            : '#f3f5ff'
  }
  function sprinkle(g, p, f, light, quick, limit) {
    const polar = p.c.ball === 0 && p.c.dec === 90 && p.c.zen === 0
    const res = Math.round(clamp(p.r * 3.3, 900, 2250))
    const key = [res, light, f.atlas.id, limit, f.calendar.date].join('/')
    if (polar && cache.stardustKey === key) {
      g.save()
      g.translate(p.x, p.y)
      g.rotate(-p.c.ra * D + p.c.roll * D)
      g.drawImage(cache.starDust, -p.r, -p.r, 2 * p.r, 2 * p.r)
      g.restore()
      return
    }
    let ctx = g,
      project = p
    if (polar) {
      const t = document.createElement('canvas')
      t.height = t.width = res
      ctx = t.getContext('2d')
      ctx.setTransform(res / (p.r * 2), 0, 0, res / (p.r * 2), 0, 0)
      project = projection(p.r * 2, p.r * 2, { ...p.c, ra: 0, roll: 0, dx: 0, dy: 0, zoom: 1 })
      project = projection(p.r * 2, p.r * 2, { ...project.c, zoom: p.r / project.r })
      cache.starDust = t
      cache.stardustKey = key
    }
    const r = clamp(Math.sqrt(p.r / 365), 0.72, 1.8)
    ctx.save()
    for (const s of f.atlas.others) {
      if (s.mag > limit || (quick && !polar && s.mag > 5.1)) break
      const pt = project.point(f.frame.apparent(s.p))
      if (!pt || !pt[3]) continue
      const d = clamp(1.98 - s.mag * 0.213, 0.35, 2.3) * r
      const tone = fieldColor(s.ci, light)
      ctx.globalAlpha = clamp(1.58 - s.mag * 0.147, 0.25, 0.95) * pt[3] * (light ? 0.61 : 0.9)
      if (d < 0.93) {
        ctx.fillStyle = tone
        ctx.fillRect(pt[0] - d * 0.55, pt[1] - d * 0.55, d * 1.1, d * 1.1)
      } else {
        if (s.mag < 2.1) halo(ctx, pt[0], pt[1], d * 4, tone, 0.32)
        dotAt(ctx, pt[0], pt[1], d * 0.8, tone)
      }
    }
    ctx.restore()
    if (polar) {
      g.save()
      g.translate(p.x, p.y)
      g.rotate(-p.c.ra * D + p.c.roll * D)
      g.drawImage(cache.starDust, -p.r, -p.r, 2 * p.r, 2 * p.r)
      g.restore()
    }
  }

  const gridLines = []
  for (let alt = -75; alt <= 75; alt += 15)
    gridLines.push(Array.from({ length: 181 }, (_, i) => sphere(i * 2, alt)))
  for (let ra = 0; ra < 360; ra += 15)
    gridLines.push(Array.from({ length: 91 }, (_, i) => sphere(ra, i * 2 - 90)))
  const equator = Array.from({ length: 181 }, (_, i) => sphere(i * 2, 0))
  function path(g, p, row, col, width, dash = [], alpha = 1) {
    g.save()
    g.globalAlpha *= alpha
    g.strokeStyle = col
    g.lineWidth = width
    g.setLineDash(dash)
    g.beginPath()
    let prev = null
    for (const v of row) {
      const t = p.point(v)
      if (!t || t[3] < 0.23) {
        prev = null
        continue
      }
      if (prev && Math.hypot(t[0] - prev[0], t[1] - prev[1]) < p.r * 0.31) g.lineTo(t[0], t[1])
      else g.moveTo(t[0], t[1])
      prev = t
    }
    g.stroke()
    g.restore()
  }
  const polarAt = (p, angle, r) => [p.x - r * Math.sin(angle * D), p.y + r * Math.cos(angle * D)]
  // The external scale is a polar RA reference, including when the globe tilts.
  function outerScale(g, p, f, light, phi, tick) {
    const { band, outer, x, y, c } = p
    if (band <= 0 || c.zen > 0.85) return
    const mid = outer - band * 0.5,
      sz = clamp(Math.min(mid * 0.076, band * 0.53), 8, 22)
    const ink = light ? '#263954' : '#d6def0',
      scale = clamp(1 - c.zen * 1.65, 0, 1)
    g.save()
    g.globalAlpha = scale
    g.lineCap = 'butt'
    g.textBaseline = 'middle'
    g.textAlign = 'center'
    for (const part of f.frame.chen) {
      const center = phi + part.center,
        from = center - 15,
        hi = (light ? lightColors : colors)[part.zone]
      g.beginPath()
      g.arc(x, y, mid, (from + 90) * D, (from + 120) * D)
      g.lineWidth = band * 0.95
      g.strokeStyle = hi + (part.i % 2 ? '0d' : '19')
      g.stroke()
      line(g, polarAt(p, from, outer - band * 0.96), polarAt(p, from, outer), tick + '96', 0.85)
      const sign = Math.cos(center * D) > 0 ? -1 : 1
      if (L.en) {
        const w = mid * D * 30,
          radius = Math.max(5, sz * 0.65)
        const size = clamp(Math.min(sz * 0.77, w / 9), 8, 16)
        g.save()
        g.translate(...polarAt(p, center, mid))
        g.rotate((center + (sign === 1 ? 180 : 0)) * D)
        const anchor = -w * 0.29
        const badge = L.sign(part.branch)
        g.font = '600 ' + clamp(size * 0.82, 7, 13) + 'px ' + bodyFont()
        const rw = Math.max(radius, g.measureText(badge).width * 0.55 + 3)
        g.beginPath()
        g.roundRect(anchor - rw, -radius, 2 * rw, 2 * radius, radius)
        g.fillStyle = hi + '24'
        g.fill()
        g.strokeStyle = hi + '86'
        g.lineWidth = 0.75
        g.stroke()
        g.fillStyle = hi
        g.fillText(badge, anchor, 0.5, rw * 1.75)
        g.fillStyle = ink
        g.font = '600 ' + size + 'px ' + termFont()
        g.fillText(L.sectorName(part), w * 0.115, 0.5, Math.max(w * 0.44, w * 0.71 - 2 * rw))
        g.restore()
        continue
      }
      const sep = (sz * 1.24) / mid / D
      const pos = [-1.35, 0.17, 1.25]
      for (const [j, ch] of [...L.han(part.branch + part.name)].entries()) {
        const angle = center + sign * sep * pos[j]
        const pt = polarAt(p, angle, mid)
        g.save()
        g.translate(...pt)
        g.rotate((angle + (sign === 1 ? 180 : 0)) * D)
        if (!j) {
          circle(g, 0, 0, sz * 0.676)
          g.fillStyle = hi + '24'
          g.fill()
          g.strokeStyle = hi + '86'
          g.lineWidth = 0.75
          g.stroke()
          g.fillStyle = hi
          g.font = '600 ' + sz * 0.92 + 'px ' + bodyFont()
        } else {
          g.fillStyle = ink
          g.font = '600 ' + sz + 'px ' + termFont()
        }
        g.fillText(ch, 0, 0.45)
        g.restore()
      }
    }
    circle(g, x, y, outer)
    g.strokeStyle = tick + '90'
    g.lineWidth = 0.85
    g.stroke()
    circle(g, x, y, outer + 2.6)
    g.strokeStyle = tick + '51'
    g.lineWidth = 0.5
    g.stroke()
    circle(g, x, y, outer - band)
    g.strokeStyle = tick + '58'
    g.stroke()
    if (p.targetRA != null) {
      const sector = f.frame.sectorAt(p.targetRA)
      const col = light ? '#ab440f' : '#ffbe87'
      const arc = (phi + sector.start + 90) * D
      g.strokeStyle = col
      g.lineWidth = 1.85
      g.beginPath()
      g.arc(x, y, outer, arc + 0.008, arc + 30 * D - 0.008)
      g.stroke()
      const a = p.targetRA + phi
      const anchor = polarAt(p, a, outer + 1)
      g.translate(...anchor)
      g.rotate(a * D)
      g.beginPath()
      g.moveTo(-4, 3.2)
      g.lineTo(4, 3.2)
      g.lineTo(0, -3.5)
      g.closePath()
      g.fillStyle = col
      g.fill()
    }
    g.restore()
    if (scale > 0.6) p.scaleRing = { phi, parts: f.frame.chen, sectorAt: f.frame.sectorAt }
  }
  function dial(g, p, f, light, theme, hits) {
    const { r, x, y, c } = p,
      compact = r < 245,
      lim = f.frame.sorted
    const phi = -c.ra + c.roll
    const tick = light ? '#67789a' : '#b2bed6',
      font = compact ? 10 : clamp(r * 0.04, 12, 17)
    const offset = p.rim
    g.save()
    g.lineWidth = 0.85
    const ring = (radius, col, width = 1) => {
      circle(g, x, y, radius)
      g.lineWidth = width
      g.strokeStyle = col
      g.stroke()
    }
    ring(r, light ? '#7789a7' : '#8190b1aa', 1.1)
    if (c.ball > 0.01) {
      g.save()
      g.globalAlpha = c.ball
      g.shadowBlur = 17
      g.shadowColor = '#6fa9f7'
      ring(r - 1, '#98c7ffb3', 1.25)
      ring(r + 2, '#78b9ff40')
      g.restore()
    }
    if (c.zen > 0.01) {
      g.save()
      g.globalAlpha = c.zen
      g.fillStyle = light ? '#253d5b' : '#e4edff'
      g.font = '600 14px ' + bodyFont()
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      for (let i = 0; i < 8; i++) {
        const angle = 180 + i * 45 + c.roll,
          where = polarAt(p, angle, r + 14)
        g.fillText(L.t(['北', '东北', '东', '东南', '南', '西南', '西', '西北'][i]), ...where)
      }
      g.restore()
    }
    if (theme.chen) outerScale(g, p, f, light, phi, tick)
    if (c.ball > 0.9 || c.zen > 0.9 || !theme.mansions) {
      g.restore()
      return
    }
    g.globalAlpha = 1 - ease(clamp((c.ball + c.zen) * 2.1, 0, 1))
    const mul = g.globalAlpha
    const inner = r + offset * 0.28,
      outer = r + offset * 0.89
    ring(r + offset * 0.07, tick + '5c', 0.8)
    ring(inner, tick + '62', 0.65)
    ring(outer, tick + '59', 0.65)
    ring(outer + offset * 0.095, tick + '31', 0.6)
    for (let i = 0; i < 360; i += compact ? 2 : 1) {
      const big = i % 15 === 0,
        mid = i % 5 === 0
      const a = polarAt(p, phi + i, r + offset * 0.08),
        b = polarAt(p, phi + i, r + offset * (big ? 0.27 : mid ? 0.22 : 0.15))
      line(g, a, b, tick + (big ? 'ec' : mid ? 'a7' : '68'), big ? 1.3 : 0.72)
    }
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = '600 ' + font + 'px ' + termFont()
    for (const m of lim) {
      const zone = X.Astro.zodiac[Math.floor(m.index / 7)]
      const col = (light ? lightColors : colors)[zone]
      const left = phi + m.angle + 90
      g.beginPath()
      g.arc(x, y, outer, (left + 0.11) * D, (left + m.width - 0.11) * D)
      g.strokeStyle = col
      g.lineWidth = compact ? 1.4 : 2.25
      g.globalAlpha = mul * 0.76
      g.stroke()
      g.globalAlpha = mul
      if (m.width >= 3.2)
        line(g, polarAt(p, phi + m.angle, inner), polarAt(p, phi + m.angle, outer), col + '7c', 0.85)
      let middle = m.angle + m.width / 2
      if (compact && m.width < 2) middle += 0.3
      const [tx, ty] = polarAt(p, phi + middle, r + offset * 0.59)
      g.fillStyle = col
      if (L.en) {
        const arc = (r + offset * 0.59) * D * m.width
        const label = L.word(m.name + '宿')[2].split(' ')[0]
        const size = clamp(font * 0.77, 8, 13)
        const angle = phi + middle
        g.save()
        g.translate(tx, ty)
        g.rotate((angle + (Math.cos(angle * D) > 0 ? 0 : 180)) * D)
        g.font = '600 ' + size + 'px ' + bodyFont()
        g.fillText(
          label,
          0,
          0,
          Math.max(Math.min(arc - 3, size * 4.3), Math.min(size * 1.6, 7 + arc * 0.56)),
        )
        g.restore()
      } else g.fillText(L.han(m.name), tx, ty)
      const linked = f.atlas.lookup(m.name + '宿')
      if (linked)
        hits.push({
          x: tx,
          y: ty,
          r: Math.max(9, font * 0.77),
          sel: { group: linked.n },
          title: L.group(m.name + '宿'),
        })
    }
    for (let i = 0; i < 4; i++) {
      const loc = f.frame.limits[i * 7]
      const a = phi + loc.angle,
        z = polarAt(p, a, outer)
      g.save()
      g.translate(...z)
      g.rotate(Math.PI / 4)
      g.fillStyle = light ? '#f6f7fc' : '#0b1021'
      g.fillRect(-3, -3, 6, 6)
      g.strokeStyle = tick
      g.strokeRect(-2.7, -2.7, 5.4, 5.4)
      g.restore()
    }
    g.restore()
  }
  function ringLight(g, x, y, size, col, light = false, anim = 1) {
    g.save()
    g.translate(x, y)
    g.rotate(-1.02 + (1 - anim) * 1.25)
    g.lineWidth = 1.25
    g.strokeStyle = col
    g.shadowBlur = 6
    g.shadowColor = col
    const r = size * (1 + 0.36 * (1 - anim))
    for (let i = 0; i < 4; i++) {
      g.beginPath()
      g.arc(0, 0, r, 0.17, Math.PI / 2 - 0.17)
      g.stroke()
      g.rotate(Math.PI / 2)
    }
    glint(g, r, 0, 3.8, light ? '#c96812' : '#fff2d1')
    g.restore()
  }
  // A uniform grid makes collision checks depend on the local density, not the full catalogue.
  function labelSpace() {
    const boxes = new Map(),
      cell = 40
    return (x, y, w, h, force = false, mark = true) => {
      const left = x - w / 2,
        top = y - h / 2,
        right = x + w / 2,
        bottom = y + h / 2,
        keys = []
      for (let j = Math.floor(top / cell); j <= Math.floor(bottom / cell); j++)
        for (let i = Math.floor(left / cell); i <= Math.floor(right / cell); i++) {
          const k = j * 10000 + i,
            block = boxes.get(k)
          if (!force && block?.some((b) => b[0] < right && b[1] < bottom && b[2] > left && b[3] > top))
            return false
          keys.push(k)
        }
      if (mark) {
        const rect = [left, top, right, bottom]
        for (const k of keys) {
          if (!boxes.has(k)) boxes.set(k, [])
          boxes.get(k).push(rect)
        }
      }
      return true
    }
  }
  function text(g, label, x, y, size, color, light, bold = false, family = bodyFont()) {
    g.font = (bold ? '600 ' : '400 ') + size + 'px ' + family
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = bold ? 4 : 3.1
    g.strokeStyle = light ? '#f0f3fce0' : '#0b1121d8'
    g.strokeText(label, x, y)
    g.fillStyle = color
    g.fillText(label, x, y)
  }
  function render(canvas, f, c, sel, layers, fx = {}) {
    const dpr = fx.scale || Math.min(2.35, window.devicePixelRatio || 1)
    const w = fx.width || canvas.clientWidth,
      h = fx.height || canvas.clientHeight
    if (!w || !h) return
    const renderW = Math.round(w * dpr),
      renderH = Math.round(h * dpr)
    if (canvas.width !== renderW || canvas.height !== renderH) {
      canvas.width = renderW
      canvas.height = renderH
    }
    const g = canvas.getContext('2d', { alpha: true })
    g.setTransform(renderW / w, 0, 0, renderH / h, 0, 0)
    g.clearRect(0, 0, w, h)
    const p = projection(w, h, c, layers),
      { x, y, r } = p,
      light = !!layers.light,
      quick = !!fx.quick
    const orange = light ? '#b5480d' : '#ffb974',
      ink = light ? '#163456' : '#f2f6ff'
    const space = labelSpace()
    const hits = [],
      lines = [],
      picked = f.atlas.groups[sel.group],
      faint = light ? '#8298ae' : '#839fc9'
    const highlighted = new Set(picked?.members || [])
    const scale = clamp(Math.sqrt(r / 350), 0.78, 1.52),
      compact = r < 230
    const motion = clamp(fx.highlight ?? 1, 0, 1)
    g.lineJoin = 'round'
    g.lineCap = 'round'
    if (fx.solid) {
      g.fillStyle = light ? '#ebf0f6' : '#080c18'
      g.fillRect(0, 0, w, h)
    }
    if (!light && c.zoom < 1.8) {
      const gradient = g.createRadialGradient(x, y, r * 0.86, x, y, r * 1.24)
      gradient.addColorStop(0, '#20407100')
      gradient.addColorStop(0.38, c.ball > 0.6 ? '#548ff547' : '#5979be20')
      gradient.addColorStop(1, '#34457100')
      g.fillStyle = gradient
      g.fillRect(0, 0, w, h)
    }
    g.save()
    circle(g, x, y, r)
    g.clip()
    const bg = g.createRadialGradient(x - r * 0.17, y - r * 0.19, 0, x, y, r)
    if (light) {
      bg.addColorStop(0, '#ffffff')
      bg.addColorStop(1, '#d9e4f1')
    } else {
      bg.addColorStop(0, '#161d35')
      bg.addColorStop(0.6, '#101931')
      bg.addColorStop(0.88, '#0b1227')
      bg.addColorStop(1, c.ball > 0.8 ? '#172841' : '#0a1121')
    }
    g.fillStyle = bg
    g.fillRect(0, 0, w, h)
    if (layers.galaxy) {
      g.save()
      const mw = galaxy(p, f, light, quick)
      g.translate(x, y)
      if (c.dec === 90 && c.ball === 0 && c.zen === 0) g.rotate((-c.ra + c.roll) * D)
      g.globalAlpha = 0.78
      g.drawImage(mw, -r, -r, r * 2, r * 2)
      g.restore()
    }
    if (layers.field)
      sprinkle(g, p, f, light, quick, clamp(layers.limit + (c.zoom - 1) * 0.45, 1, 7.55))
    if (layers.grid) {
      for (let i = 0; i < gridLines.length; i++)
        path(g, p, gridLines[i], faint, i === 5 ? 1 : 0.7, [], light ? 0.23 : 0.18)
      if (!compact && !quick && c.ball < 0.1 && c.zen < 0.1 && c.zoom < 1.9) {
        for (let i = 0; i < 24; i += 2) {
          const a = polarAt(p, i * 15 - c.ra, r - 14)
          text(g, i + 'ʰ', ...a, 10, light ? '#56718a' : '#8599bd', light)
        }
      }
    }
    const eqline = (xs, col, pattern) => path(g, p, xs, col, 1.04, pattern, 0.82)
    if (layers.eq) eqline(equator, light ? '#317fc0' : '#7fb9fc', [6, 5])
    if (layers.ecliptic)
      eqline(
        equator.map((v) => rotate(f.orbit, v)),
        light ? '#c37c0e' : '#e5b46a',
        [6, 3, 1, 3],
      )
    if (layers.horizon && c.zen < 0.95) {
      const row = equator.map(([a, b]) => f.site.north.map((e, i) => a * e + b * f.site.east[i]))
      eqline(row, light ? '#098c77' : '#57cdbf', [])
      if (!quick && r > 255)
        for (let i = 0; i < 4; i++) {
          const u = p.point(row[i * 45])
          if (u && u[3] > 0.8 && Math.hypot(u[0] - x, u[1] - y) < r - 14) {
            text(g, L.t('北东南西'[i]), u[0], u[1], 13, light ? '#09705e' : '#7fead5', light, true)
            space(u[0], u[1], 14, 17, true)
          }
        }
    }
    const projected = f.frame.points.map((q) => p.point(q))
    const center = f.frame.groups.map((q) => p.point(q.p))
    const allow = (g) => !layers.zone || layers.zone === g.zone
    function drawGroup(group, active = false) {
      const accent = active ? orange : hue(group, light)
      const bright = group.mansion || group.name.endsWith('垣') || group.name.endsWith('蕃')
      const weight = active ? 1.88 : bright ? 1.1 : 0.77
      const opacity = active ? 1 : bright ? 0.82 : 0.61
      if (!active && !layers.lines) return
      g.save()
      g.strokeStyle = accent
      g.lineWidth = weight * scale
      if (active && !light && !quick) {
        g.shadowColor = '#ff963e'
        g.shadowBlur = 9
      }
      for (const row of group.lines)
        for (let j = 1; j < row.length; j++) {
          const a = projected[row[j - 1]],
            b = projected[row[j]]
          if (!a || !b || a === b || Math.hypot(a[0] - b[0], a[1] - b[1]) > r * 0.68) continue
          const visible = Math.min(a[3], b[3])
          if (visible < 0.01) continue
          g.globalAlpha = visible * opacity
          g.beginPath()
          g.moveTo(a[0], a[1])
          g.lineTo(b[0], b[1])
          g.stroke()
          if (!quick) lines.push([a, b, group.n])
        }
      g.restore()
    }
    for (const group of f.atlas.groups) if (group !== picked && allow(group)) drawGroup(group)
    if (picked) drawGroup(picked, true)
    const marks = []
    for (const s of f.atlas.stars) {
      const u = projected[s.i]
      if (!u || u[3] < 0.02 || u[0] < -20 || u[1] < -20 || u[0] > w + 20 || u[1] > h + 20) continue
      const [sx, sy] = u,
        lit = highlighted.has(s.i),
        chosen = sel.star === s.i
      if (!lit && layers.zone && !s.owners.some((j) => allow(f.atlas.groups[j]))) continue
      if (lit) {
        marks.push({ s, sx, sy, chosen, depth: u[3] })
        continue
      }
      const col = fieldColor(s.ci, light)
      const size = clamp((2.5 - 0.32 * s.mag) * scale, 0.68, 3.2)
      g.globalAlpha = u[3] * clamp(1.53 - 0.105 * s.mag, 0.76, 1)
      if (!quick && !light && s.mag < 3.05) {
        halo(g, sx, sy, size * 3.5, col, s.mag < 1.9 ? 0.56 : 0.3)
        if (s.mag < 1) glint(g, sx, sy, size * 2.6, col, 0.77)
      }
      dotAt(g, sx, sy, size, col)
      if (s.mag < 2.3) {
        dotAt(g, sx, sy, size * 0.52, light ? '#203d57' : '#fff')
        space(sx, sy, 5, 5, true)
      }
      if (s.cluster) {
        circle(g, sx, sy, size * 2.3)
        g.strokeStyle = col
        g.lineWidth = 0.7
        g.stroke()
      }
      if (!quick)
        hits.push({
          x: sx,
          y: sy,
          r: size + 3.5,
          sel: { group: s.owners[0], star: s.i },
          title: starLabel(s, f.atlas.groups[s.owners[0]]),
        })
    }
    g.globalAlpha = 1
    for (const { s, sx, sy, chosen, depth } of marks) {
      const i = picked.members.indexOf(s.i),
        flash = Math.sin(Math.PI * clamp((motion - 0.045 * Math.min(i, 8)) / 0.57, 0, 1))
      const radius = (chosen ? 3.7 : 2.76) * scale + flash * 1.7
      const glow = light ? '#f58235' : '#ff9d50'
      g.save()
      g.globalAlpha = depth
      halo(g, sx, sy, 13 * scale + 4 * flash, glow, 0.88)
      if (chosen) ringLight(g, sx, sy, 9 * scale, orange, light, motion)
      else if (!compact) glint(g, sx, sy, radius * 2.32, light ? '#cd702b' : '#ffc38d', 0.96)
      dotAt(g, sx, sy, radius, light ? '#a94711' : '#ffb562')
      dotAt(g, sx, sy, radius * 0.67, '#fff8d0')
      g.restore()
      space(sx, sy, 10, 10, true)
      hits.push({
        x: sx,
        y: sy,
        r: 7.3,
        sel: { group: picked.n, star: s.i },
        title: starLabel(s, picked),
      })
    }
    const planets = []
    for (const u of f.planets) {
      const chosen = u.i === sel.body
      if (!chosen && !(u.i < 7 ? layers.planets : layers.points)) continue
      const v = p.point(u.p)
      if (!v || v[3] < 0.04) continue
      const rad =
        [8.5, 8, 4.75, 5.7, 5, 7.1, 6.6, 4.5, 4.5, 4.75, 4.7][u.i] * scale * (chosen ? 1.26 : 1)
      const size = rad * (u.i === 6 ? 1.9 : 1)
      planets.push({ u, v, size, rad, chosen })
      space(v[0], v[1], size * 2 + 4, rad * 2 + 4, true)
    }
    if (c.ball > 0.1 && layers.back) {
      g.save()
      g.globalAlpha = 0.15 * c.ball
      for (let i = 0; i < f.frame.points.length; i += 2) {
        const u = p.point(f.frame.points[i], true)
        if (u && u[2] < 0) dotAt(g, u[0], u[1], 0.9, ink)
      }
      g.restore()
    }

    const scaleLabel = compact ? 0.88 : clamp(scale, 0.97, 1.45)
    function nameAt(title, where, col, size, dx, kind, priority = 0, shiftY = 0) {
      if (!where || where[3] < 0.1) return
      if (L.en)
        g.font =
          (priority >= 1 ? '600 ' : '400 ') + size + 'px ' + (priority >= 1 ? termFont() : bodyFont())
      const [a, b] = where,
        gw = (L.en ? Math.ceil(g.measureText(title).width) : size * [...title].length) + 2,
        gh = size * 1.15
      const off = gw / 2 + dx + 3,
        vy = dx + gh * 0.55 + 3
      const places = [
        [off, shiftY],
        [-off, shiftY],
        [0, vy],
        [0, -vy],
        [off, -vy],
        [-off, vy],
        [-off, -vy],
        [off, vy],
      ]
      if (priority === 1) places.unshift([0, -vy], [0, vy])
      let target
      for (const [u, v] of places) {
        const px = a + u,
          py = b + v
        if (px < gw / 2 || px > w - gw / 2 || py < gh / 2 || py > h - gh / 2) continue
        if (Math.hypot(Math.abs(px - x) + gw * 0.44, Math.abs(py - y) + gh * 0.39) > r - 1) continue
        if (space(px, py, gw + 3, gh + 1, false)) {
          target = [px, py]
          break
        }
      }
      if (!target && priority >= 3) {
        const dir = a < x ? 1 : -1
        target = [
          clamp(a + off * dir, gw / 2 + 1, w - gw / 2 - 1),
          clamp(b + shiftY, gh / 2, h - gh / 2),
        ]
        space(...target, gw, gh, true)
      }
      if (!target) return
      g.globalAlpha = where[3]
      text(
        g,
        title,
        ...target,
        size,
        col,
        light,
        priority >= 1,
        priority >= 1 ? termFont() : bodyFont(),
      )
      g.globalAlpha = 1
      if (!quick)
        hits.push({ x: target[0], y: target[1], r: 3, hw: gw * 0.5, hh: gh * 0.5, sel: kind, title })
    }
    if (picked && marks.length) {
      let t = center[picked.n]
      if (!t || t[3] < 0.5) t = [marks[0].sx, marks[0].sy, 1, 1]
      const tar = sel.star != null ? projected[sel.star] : t
      const caption =
        sel.star != null ? starLabel(f.atlas.stars[sel.star], picked) : L.group(picked, 'short')
      nameAt(
        caption,
        tar,
        orange,
        Math.round(16 * scaleLabel),
        sel.star != null ? 9 : 6,
        { group: picked.n, star: sel.star },
        4,
        -6,
      )
    }
    for (const { u, v, size, rad, chosen } of planets.sort(
      (a, b) => Number(a.chosen) - Number(b.chosen),
    )) {
      const [a, b] = v
      g.save()
      g.globalAlpha = v[3]
      X.Orbs.draw(g, a, b, u.i, rad, f, !light)
      if (chosen) ringLight(g, a, b, size + 4, light ? '#00779b' : '#8eebff', light, motion)
      g.restore()
      if (layers.labels || chosen)
        nameAt(
          L.t(u.name),
          v,
          chosen ? (light ? '#00779b' : '#b9f0ff') : light ? '#884612' : X.Orbs.base[u.i],
          Math.round((chosen ? 15 : 13) * scaleLabel),
          size + (chosen ? 6 : 0),
          { body: u.i },
          chosen ? 4 : 2,
        )
      hits.push({
        x: a,
        y: b,
        r: Math.max(8, size + 4),
        title: L.t(u.name),
        sel: { body: u.i },
        planet: true,
      })
    }
    if (layers.labels) {
      if (!quick && r > 438 && picked) {
        for (const { s, sx, sy, chosen } of marks)
          if (!chosen)
            nameAt(
              starLabel(s, picked),
              [sx, sy, 1, 1],
              orange,
              12,
              4,
              { group: picked.n, star: s.i },
              2,
            )
      }
      const order = f.atlas.groups.filter((g) => allow(g) && g !== picked)
      order.sort((a, b) => b.mansion - a.mansion || b.members.length - a.members.length)
      const density = layers.density || 'normal'
      const min = quick
        ? 5
        : density === 'low'
          ? 7
          : density === 'high'
            ? 1
            : r < 226
              ? 6
              : r < 325
                ? 4
                : r < 418
                  ? 3
                  : r < 557
                    ? 2
                    : 1
      for (const group of order) {
        if (!group.mansion && group.members.length < min) continue
        const key = group.mansion || group.core.endsWith('垣') || group.core.endsWith('蕃')
        const where = center[group.n]
        if (!where || where[3] < 0.22 || Math.hypot(where[0] - x, where[1] - y) > r * 0.994) continue
        let label = L.group(group, 'short')
        if (!L.en && f.atlas.id === 'song' && group.name.startsWith('三台('))
          label = L.han(group.name.slice(3, -1))

        const size = Math.round((key ? 13.5 : 11.7) * scaleLabel)
        const col = key || group.members.length >= 6 || light ? hue(group, light) : '#a6b7d5'
        nameAt(
          label,
          where,
          col,
          size,
          group.members.length === 1 ? 3 : 1,
          { group: group.n },
          key ? 1 : 0,
        )
      }
    }
    if (c.ball > 0.01) {
      g.save()
      g.globalAlpha = c.ball
      const rim = g.createRadialGradient(x, y, 0.75 * r, x, y, r)
      rim.addColorStop(0, '#4d85f000')
      rim.addColorStop(0.95, '#5196ff17')
      rim.addColorStop(1, '#afe1ff58')
      g.fillStyle = rim
      g.fillRect(0, 0, w, h)
      g.restore()
    }
    if (fx.measure?.length) {
      const [a, b] = fx.measure,
        pts = [a, b].filter(Boolean).map((v) => p.point(v))
      if (b) {
        const row = Array.from({ length: 81 }, (_, i) => unit(a.map((n, j) => blend(n, b[j], i / 80))))
        path(g, p, row, ink, 1.6, [4, 4])
        const mid = p.point(row[40])
        if (mid) text(g, X.Astro.degrees(X.Astro.gap(a, b)), mid[0], mid[1] - 13, 13, ink, light, true)
      }
      for (const t of pts)
        if (t) {
          ringLight(g, t[0], t[1], 7, ink, light)
          dotAt(g, t[0], t[1], 2.5, ink)
        }
    }
    g.restore()
    const reference =
      f.planets[sel.body]?.geo || f.frame.points[sel.star] || f.frame.groups[sel.group]?.p
    if (reference) p.targetRA = read(reference).ra
    dial(g, p, f, light, layers, hits)
    g.globalAlpha = 1
    return { p, hits, lines, projected, center }
  }
  function pick(last, x, y, extra = 0) {
    if (!last) return null
    const p = last.p,
      distance = Math.hypot(x - p.x, y - p.y)
    if (p.scaleRing && distance >= p.outer - p.band && distance <= p.outer + 3) {
      const ra = Math.atan2(p.x - x, y - p.y) / D - p.scaleRing.phi
      return { sector: p.scaleRing.sectorAt(ra), ra: mod(ra) }
    }
    let result = null,
      dist = Infinity
    for (const hit of last.hits) {
      if (hit.hw && Math.abs(x - hit.x) < hit.hw + 1 && Math.abs(y - hit.y) < hit.hh + 1) {
        if (dist > 1) {
          result = hit
          dist = 1
        }
        continue
      }
      const d = Math.hypot(x - hit.x, y - hit.y)
      if (d > hit.r + extra) continue
      const cost = (d / (hit.r + extra)) * (hit.planet ? 0.6 : 1.3)
      if (cost < dist) {
        result = hit
        dist = cost
      }
    }
    if (result) return result
    let closest = 3.8 + extra
    for (const [a, b, k] of last.lines) {
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1)
      const d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t)
      if (d < closest) {
        closest = d
        result = { x, y, sel: { group: k } }
      }
    }
    return result
  }
  // A tangent-plane finder chart for the complete selected asterism.
  function thumbnail(canvas, f, group, active, light = false, labels = true) {
    if (!canvas || !group) return
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = Math.min(2.4, window.devicePixelRatio || 1)
    if (!w || !h) return
    canvas.width = w * dpr
    canvas.height = h * dpr
    const g = canvas.getContext('2d')
    g.scale(dpr, dpr)
    g.lineCap = 'round'
    const info = f.frame.groups[group.n],
      vx = basis(info.ra, info.dec)
    const points = group.members.map((i) => {
      const v = f.frame.points[i]
      return { i, u: dot(vx.x, v), v: dot(vx.y, v) }
    })
    const xr = points.map((p) => p.u),
      yr = points.map((p) => p.v)
    const x0 = Math.min(...xr),
      x1 = Math.max(...xr),
      y0 = Math.min(...yr),
      y1 = Math.max(...yr)
    const s = Math.min(
      (w - (labels ? 55 : 20)) / (x1 - x0 || 0.1),
      (h - (labels ? 45 : 20)) / (y1 - y0 || 0.1),
    )
    const positions = new Map(
      points.map(({ u, v, i }) => [
        i,
        [w / 2 + (u - 0.5 * (x0 + x1)) * s, h / 2 + (v - 0.5 * (y0 + y1)) * s],
      ]),
    )
    const col = canvas.hasAttribute('data-thumb') ? hue(group, light) : light ? '#ae5718' : '#ffc389'
    if (labels) {
      g.strokeStyle = light ? '#354e6920' : '#a6bdff1a'
      g.lineWidth = 0.65
      for (let i = 12; i < w; i += 21) line(g, [i, 0], [i, h], g.strokeStyle, 0.6)
      for (let j = 4; j < h; j += 21) line(g, [0, j], [w, j], g.strokeStyle, 0.6)
    }
    for (const path of group.lines) {
      for (let j = 1; j < path.length; j++)
        line(
          g,
          positions.get(path[j - 1]),
          positions.get(path[j]),
          col + (light ? 'd7' : 'bd'),
          labels ? 1.25 : 1,
        )
    }
    const room = labelSpace()
    for (const [i, [x, y]] of positions) room(x, y, 10, 10, true)
    for (const [i, [x, y]] of positions) {
      const star = f.atlas.stars[i],
        r = clamp(4.2 - star.mag * 0.47, 1.35, 4.2) * (labels ? 1 : 0.7)
      if (!light) halo(g, x, y, labels ? 14 : 7, col, 0.68)
      if (i === active) ringLight(g, x, y, 7.8, col, light)
      if (labels) glint(g, x, y, 2.8 * r, col, 0.77)
      dotAt(g, x, y, r, col)
      dotAt(g, x, y, r * 0.65, light ? '#ffefd4' : '#fffae8')
      if (labels && group.members.length <= 10 && group.members.length > 1) {
        const name = starLabel(star, group)
        if (name.length > (L.en ? 15 : 6)) continue
        if (L.en) g.font = '400 11.5px ' + bodyFont()
        const sign = y >= h / 2 ? 1 : -1,
          ww = L.en ? g.measureText(name).width + 3 : name.length * 11.6
        for (const [dx, dy] of [
          [0, sign * 15],
          [0, -sign * 15],
          [ww * 0.5 + 7, 0],
          [-ww * 0.5 - 7, 0],
        ]) {
          const u = clamp(x + dx, ww / 2, w - ww / 2),
            v = clamp(y + dy, 7, h - 7)
          if (room(u, v, ww, 12)) {
            text(g, name, u, v, 11.5, light ? '#33405b' : '#c9d2ea', light)
            break
          }
        }
      }
    }
    return positions
  }
  X.Sky = {
    render,
    camera,
    interpolate,
    pick,
    projection,
    thumbnail,
    hue,
    colors,
    lightColors,
    basis,
    mountain,
    halo,
    glint,
  }
})(globalThis.XH, globalThis.Astronomy)
