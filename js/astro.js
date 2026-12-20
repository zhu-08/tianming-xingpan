/*! 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。 */
// Spherical geometry in equatorial axes of date. Angles in degrees, time in UTC milliseconds.
;((X, A) => {
  'use strict'
  const D = Math.PI / 180,
    DAY = 86400000,
    mod = (x, m = 360) => ((x % m) + m) % m
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
    short = (x) => mod(x + 180) - 180
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const unit = (v) => {
    const n = Math.hypot(...v) || 1
    return v.map((x) => x / n)
  }
  const cross = ([x, y, z], [i, j, k]) => [y * k - z * j, z * i - x * k, x * j - y * i]
  const gap = (u, v) => Math.atan2(Math.hypot(...cross(u, v)), dot(u, v)) / D
  const sum = (vs) => unit(vs.reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0]))
  const sphere = (ra, dec) => [
    Math.cos(ra * D) * Math.cos(dec * D),
    Math.sin(ra * D) * Math.cos(dec * D),
    Math.sin(dec * D),
  ]
  const read = ([x, y, z]) => ({
    ra: mod(Math.atan2(y, x) / D),
    dec: Math.atan2(z, Math.hypot(x, y)) / D,
  })
  const rotate = (r, [x, y, z]) => [
    r[0][0] * x + r[1][0] * y + r[2][0] * z,
    r[0][1] * x + r[1][1] * y + r[2][1] * z,
    r[0][2] * x + r[1][2] * y + r[2][2] * z,
  ]
  const cardinal = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
  function horizontal(p, site) {
    const z = dot(p, site.zenith),
      east = dot(p, site.east),
      north = dot(p, site.north)
    const az = mod(Math.atan2(east, north) / D),
      alt = Math.asin(clamp(z, -1, 1)) / D
    return { az, alt, dir: cardinal[Math.floor((az + 22.5) / 45) % 8] }
  }
  const mansions = Array.from('角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸')
  const startingHips = [
    65474, 69427, 72622, 78265, 80112, 82514, 88635, 92041, 100345, 102618, 106278, 109074, 113963, 1067,
    4463, 8903, 12719, 17499, 20889, 26207, 26727, 30343, 41822, 42313, 46390, 48356, 53740, 59803,
  ]
  const zodiac = ['苍龙', '玄武', '白虎', '朱雀']
  const sectors = [
    ['子', '玄枵', '齐', '青州'],
    ['亥', '娵訾', '卫', '并州'],
    ['戌', '降娄', '鲁', '兖州'],
    ['酉', '大梁', '赵', '冀州'],
    ['申', '实沈', '魏', '益州'],
    ['未', '鹑首', '秦', '雍州'],
    ['午', '鹑火', '周', '三河'],
    ['巳', '鹑尾', '楚', '荆州'],
    ['辰', '寿星', '郑', '豫州'],
    ['卯', '大火', '宋', '兖州'],
    ['寅', '析木', '燕', '幽州'],
    ['丑', '星纪', '吴越', '扬州'],
  ]
  // In the equatorial divisions the centre of 子 is six degrees past the start of 虚.
  function divisions(xu) {
    return sectors.map(([branch, name, country, place], i) => {
      const center = mod(xu + 6 + i * 30)
      return {
        i,
        branch,
        name,
        country,
        place,
        center,
        start: mod(center - 15),
        end: mod(center + 15),
        zone: ['玄武', '白虎', '朱雀', '苍龙'][Math.floor(((i + 1) % 12) / 3)],
      }
    })
  }
  const regions = ['紫微垣', '太微垣', '天市垣', ...zodiac, '近南极', '未分宿']
  const vaults = { naoc: '中国星空', song: '宋代星表', qing: '清代星表' }
  const planetNames = [
    '太阳',
    '太阴',
    '水星',
    '金星',
    '火星',
    '木星',
    '土星',
    '计都',
    '罗睺',
    '紫炁',
    '月孛',
  ]
  const nicknames = [
    '日',
    '月亮',
    '辰星',
    '太白',
    '荧惑',
    '岁星',
    '填星',
    '月升交点',
    '月降交点',
    '紫气',
    '月远地点',
  ]
  const bodies = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']
  const shortName = (n) => n.split('(')[0]
  const normal = (n) =>
    String(n)
      .toLowerCase()
      .replace(/[\s·()（）]/g, '')
      .replaceAll('搖', '摇')
      .replaceAll('瑤', '瑶')
      .replaceAll('瑶光', '摇光')
      .replaceAll('聽', '听')
      .replaceAll('軒轅', '轩辕')
      .replaceAll('內', '内')
      .replaceAll('廿', '二十')
      .replaceAll('參', '参')
      .replaceAll('臺', '台')
      .replaceAll('畢', '毕')
      .replaceAll('張', '张')
      .replaceAll('鬥', '斗')
  const atlasCache = new Map()
  const field = X.field.map(([hip, ra, dec, mag, ci]) => ({ hip, ra, dec, mag, ci, p: sphere(ra, dec) }))
  const catalog = new Map(field.filter((x) => x.hip).map((s) => [String(s.hip), s]))
  const keyFor = (n) => X.atlases.aliases[n] || n
  function makeAtlas(id) {
    if (atlasCache.has(id)) return atlasCache.get(id)
    const raw = X.atlases.catalogues[id]
    const starMap = new Map(),
      groups = [],
      stars = raw.stars.map(([hip, names, x, y, z, a, b, c, plx, rv], i) => {
        const v = unit([x, y, z]),
          base = catalog.get(hip)
        const drift = [a, b, c].map(
          (speed, k) => ((speed + (v[k] * (plx * 0.02) * (rv * 0.1)) / 4.74047) * D) / 3600000000,
        )
        const entry = {
          i,
          hip,
          names,
          mag: parseInt(raw.mag[i], 36) / 4 - 1.5,
          ci: base?.ci ?? 0.38,
          v,
          drift,
          owners: [],
        }
        starMap.set(hip, entry)
        return entry
      })
    const registered = new Set(starMap.keys())
    const others = field.filter((s) => !registered.has(String(s.hip)))
    for (const [name, region, school, paths, points] of raw.groups) {
      const lines = paths.map((path) => [...path])
      for (const [title, ra, dec] of points) {
        const i = stars.length
        const s = {
          i,
          names: [title],
          hip: '',
          ci: 0.6,
          mag: 3.4,
          v: sphere(ra, dec),
          drift: [0, 0, 0],
          owners: [],
          cluster: true,
        }
        stars.push(s)
        lines.push([i])
      }
      const index = mansions.indexOf(region[0]),
        zone = region.endsWith('宿') && index >= 0 ? zodiac[Math.floor(index / 7)] : region
      const members = [...new Set(lines.flat())],
        n = groups.length
      for (const i of members) stars[i].owners.push(n)
      const core = shortName(name)
      const terms = [
        name,
        region,
        zone,
        school,
        keyFor(name),
        ...members.flatMap((i) => [stars[i].hip, 'HIP' + stars[i].hip, ...stars[i].names]),
      ]
      groups.push({
        n,
        name,
        region,
        zone,
        school,
        lines,
        members,
        core,
        mansion: mansions.indexOf(name[0]) >= 0 && name.endsWith('宿') && name.length === 2,
        terms: terms.map(normal),
      })
    }
    const byName = new Map(groups.map((g) => [g.name, g]))
    const lookup = (name) =>
      byName.get(name) ||
      groups.find((g) => keyFor(g.name) === keyFor(name)) ||
      groups.find((g) => g.core === shortName(name))
    const value = { id, stars, groups, starMap, others, byName, lookup, epoch: raw.epoch }
    atlasCache.set(id, value)
    return value
  }
  function memberName(s, g, prefer = true) {
    let labels = s.names.filter((n) => !n.includes('HIP') && !n.includes('（') && !n.includes('['))
    const matches = labels.find((n) => n.startsWith(g?.core || ''))
    const own = labels.find(
      (n) => !/[一二三四五六七八九十增]$/.test(n) && !n.includes('增') && n !== g?.core,
    )
    return (prefer && own) || matches || labels[0] || s.names[0].split('（')[0] || s.hip
  }
  function makeSite(ms, observer) {
    const t = A.MakeTime(new Date(ms)),
      lst = mod(A.SiderealTime(t) * 15 + observer.lon)
    const zenith = sphere(lst, observer.lat),
      east = sphere(lst + 90, 0)
    return { t, lst, zenith, east, north: cross(zenith, east), ...observer }
  }
  // Stars are propagated at the observation instant. The input tangent velocities use microarcseconds / year.
  function fixedFrame(atlas, site) {
    const t = site.t,
      y = (t.tt + 2451545 - atlas.epoch) / 365.25
    const rot = A.Rotation_EQJ_EQD(t).rot
    const points = atlas.stars.map(({ v, drift }) =>
      rotate(rot, unit([v[0] + drift[0] * y, v[1] + drift[1] * y, v[2] + drift[2] * y])),
    )
    const groups = atlas.groups.map((g) => {
      const p = sum(g.members.map((i) => points[i]))
      const radius = Math.max(0, ...g.members.map((i) => gap(points[i], p)))
      return { p, radius, ...read(p) }
    })
    const limits = startingHips.map((hip, i) => {
      const s = atlas.starMap.get(String(hip))
      const p = s ? points[s.i] : rotate(rot, catalog.get(String(hip)).p)
      return { name: mansions[i], angle: read(p).ra, hip, index: i }
    })
    const sorted = [...limits].sort((a, b) => a.angle - b.angle)
    sorted.forEach((t, i) => (t.width = mod(sorted[(i + 1) % 28].angle - t.angle)))
    const mansionAt = (p) => {
      const ra = read(p).ra
      const m = sorted.findLast((v) => v.angle <= ra) || sorted[27]
      return { ...m, offset: mod(ra - m.angle) }
    }
    const chen = divisions(limits[mansions.indexOf('虚')].angle)
    const sectorAt = (ra) => chen[Math.floor(mod(ra - chen[0].start + 1e-10) / 30) % 12]
    return { rot, points, groups, limits, sorted, mansionAt, chen, sectorAt }
  }
  // Minor arc distance via projection onto the plane spanned by two unit endpoints.
  function nearest(atlas, frame, p, opt = {}) {
    let best = { i: -1, dot: -2, member: -1 }
    for (const g of atlas.groups) {
      if (opt.hideMansions && g.mansion) continue
      if (opt.region && g.region !== opt.region) continue
      const ids = g.members
      for (const n of ids) {
        const v = dot(frame.points[n], p)
        if (v > best.dot + 1e-14) best = { i: g.n, dot: v, member: n, p: frame.points[n] }
      }
      if (opt.starsOnly) continue
      for (const line of g.lines)
        for (let j = 1; j < line.length; j++) {
          const a = frame.points[line[j - 1]],
            b = frame.points[line[j]]
          if (a === b) continue
          const ab = dot(a, b),
            pa = dot(p, a),
            pb = dot(p, b)
          const x = pa - pb * ab,
            y = pb - pa * ab
          if (x <= 0 || y <= 0 || Math.abs(ab) > 1 - 1e-15) continue
          const q = unit([a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y])
          const v = dot(q, p)
          if (v > best.dot + 1e-14)
            best = { i: g.n, dot: v, p: q, edge: [line[j - 1], line[j]], member: -1 }
        }
    }
    if (best.i < 0) return null
    const angle = gap(p, best.p)
    return angle > (opt.limit ?? 180) ? null : { ...best, angle, group: atlas.groups[best.i] }
  }
  function pointsOfOrbit(t) {
    const T = t.tt / 36525
    const d = A.RotateState(A.Rotation_EQJ_ECT(t), A.GeoMoonState(t))
    const n = cross([d.x, d.y, d.z], [d.vx, d.vy, d.vz])
    const node = mod(Math.atan2(n[0], -n[1]) / D)
    const apogee = mod(83.3532465 + 4069.0137287 * T - 0.01032 * T * T + 180)
    const qi = mod(230.5 + (360 * (t.ut + 9059.8333333)) / 10227.1792)
    return [node, mod(node + 180), qi, apogee]
  }
  const moonNames = ['朔月', '蛾眉月', '上弦月', '盈凸月', '望月', '亏凸月', '下弦月', '残月']
  function extraPoint(t, i) {
    return rotate(A.Rotation_ECT_EQD(t).rot, sphere(pointsOfOrbit(t)[i - 7], 0))
  }
  function phase(t) {
    const angle = A.MoonPhase(t),
      p = A.Illumination('Moon', t)
    const k = Math.round(angle / 90)
    const id = Math.abs(angle - 90 * k) < 6 ? (2 * k) % 8 : Math.floor(angle / 90) * 2 + 1
    return { angle, light: p.phase_fraction, name: moonNames[id], distance: p.geo_dist * A.KM_PER_AU }
  }
  const lpad = (n) => String(n).padStart(2, '0')
  const dateTime = (ms, zone) => new Date(ms + zone * 3600000).toISOString().slice(0, 19)
  const fromLocal = (v, zone) => Date.parse(v + 'Z') - zone * 3600000
  function calendric(ms, zone) {
    const s = dateTime(ms, zone),
      arr = s.split(/[-T:]/).map(Number)
    const l = globalThis.Solar.fromYmdHms(...arr).getLunar(),
      p = l.getEightChar()
    return {
      date: s.slice(0, 10),
      clock: s.slice(11),
      lunar: l.getMonthInChinese() + '月' + l.getDayInChinese(),
      pillars: p.toString().split(' '),
    }
  }
  function compute(ms, observer, id, options = {}) {
    const atlas = makeAtlas(id),
      site = makeSite(ms, observer),
      { t } = site
    const frame = fixedFrame(atlas, site),
      ob = new A.Observer(site.lat, site.lon, 0)
    const orbit = A.Rotation_ECT_EQD(t).rot,
      extras = pointsOfOrbit(t)
    const planets = planetNames.map((name, i) => {
      const body = bodies[i]
      let p,
        lon,
        lat = 0,
        geo,
        retro = false,
        mag
      if (body) {
        const ec = A.Ecliptic(A.GeoVector(body, t, true)),
          eq = A.Equator(body, t, ob, true, true)
        lon = ec.elon
        lat = ec.elat
        p = sphere(eq.ra * 15, eq.dec)
        geo = rotate(orbit, sphere(lon, lat))
        mag = A.Illumination(body, t).mag
        if (i >= 2) retro = short(A.Ecliptic(A.GeoVector(body, t.AddDays(0.02), true)).elon - lon) < 0
      } else {
        lon = extras[i - 7]
        p = geo = rotate(orbit, sphere(lon, 0))
      }
      return {
        i,
        body,
        name,
        nick: nicknames[i],
        lon,
        lat,
        p,
        geo,
        mag,
        retro,
        hit: nearest(atlas, frame, geo, options),
        mansion: frame.mansionAt(geo),
        ...read(p),
        ...horizontal(p, site),
      }
    })
    const calendar = calendric(ms, site.zone)
    const clockBranch = Math.floor((Number(calendar.clock.slice(0, 2)) + 1) / 2) % 12
    const bases = [mod(planets[0].lon + 30 * (clockBranch - 3)), planets[1].lon]
    const pillars = bases.map((lon) => {
      const p = rotate(orbit, sphere(lon, 0))
      return { lon, p, hit: nearest(atlas, frame, p, options), mansion: frame.mansionAt(p) }
    })
    const moon = phase(t)
    return { ms, atlas, site, frame, planets, orbit, moon, calendar, pillars, options }
  }
  const houses = [
    '命宫',
    '财帛',
    '兄弟',
    '田宅',
    '男女',
    '奴仆',
    '夫妻',
    '疾厄',
    '迁移',
    '官禄',
    '福德',
    '相貌',
  ]
  function palaceRows(f, origin = 0) {
    return houses.map((name, i) => {
      const lon = mod(f.pillars[origin].lon + 30 * i),
        p = rotate(f.orbit, sphere(lon, 0))
      return { name, lon, p, hit: nearest(f.atlas, f.frame, p, f.options), mansion: f.frame.mansionAt(p) }
    })
  }
  function degrees(d) {
    let v = Math.round(Math.abs(d) * 60)
    return (d < 0 ? '−' : '') + Math.floor(v / 60) + '°' + lpad(v % 60) + '′'
  }
  function hours(d) {
    let v = Math.round(mod(d) * 4)
    return lpad(Math.floor(v / 60) % 24) + 'ʰ ' + lpad(v % 60) + 'ᵐ'
  }
  const formatMansion = (m) => m.name + ' ' + degrees(m.offset)
  const formatAlt = (d) => (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2) + '°'
  X.Astro = {
    D,
    DAY,
    mod,
    clamp,
    short,
    dot,
    unit,
    cross,
    gap,
    sum,
    sphere,
    read,
    rotate,
    horizontal,
    mansions,
    zodiac,
    regions,
    vaults,
    planetNames,
    nicknames,
    bodies,
    shortName,
    normal,
    keyFor,
    field,
    makeAtlas,
    memberName,
    makeSite,
    fixedFrame,
    nearest,
    extraPoint,
    phase,
    dateTime,
    fromLocal,
    calendric,
    compute,
    palaceRows,
    degrees,
    hours,
    formatMansion,
    formatAlt,
  }
})(globalThis.XH, globalThis.Astronomy)
