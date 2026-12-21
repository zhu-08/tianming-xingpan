/*! 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。 */
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path')
const root = path.resolve(__dirname, '..')
const web = fs.existsSync(path.join(root, 'dist/index.html')) ? path.join(root, 'dist') : root
const load = (n) => require(path.join(web, n + '.js'))
globalThis.Astronomy = load('lib/astronomy')
Object.assign(globalThis, load('lib/lunar'))
for (const name of [
  'data/atlases',
  'data/field',
  'data/library',
  'data/asterisms',
  'data/scripts',
  'js/messages',
  'js/locale',
  'js/astro',
  'js/sky',
  'js/reader',
])
  load(name)
const { Astro: M, Reader: R, Sky, library: book } = globalThis.XH
const bj = { name: '北京', lat: 39.9042, lon: 116.4074, zone: 8 }
const base = Date.UTC(2026, 11, 19, 13, 42, 10),
  sample = M.compute(base, bj, 'naoc')
const near = (a, b, t = 1e-7) => assert.ok(Math.abs(a - b) < t, `${a} not within ${t} of ${b}`)
test('星官、成员星及星线索引完整，三表可独立推算', () => {
  const n = { naoc: [310, 1464], song: [309, 1462], qing: [313, 1410] }
  for (const [id, counts] of Object.entries(n)) {
    const atlas = M.makeAtlas(id)
    assert.deepEqual([atlas.groups.length, atlas.stars.length], counts)
    assert.equal(atlas.byName.size, atlas.groups.length)
    if (id === 'qing') {
      const point = atlas.lookup('御女(星宿)')
      assert.equal(point.members.length, 1)
      assert.ok(atlas.stars[point.members[0]].cluster)
    }
    assert.equal(atlas.lookup('北斗').members.length, 7)
    const f = M.compute(base, bj, id)
    for (const s of atlas.stars) {
      assert.ok(s.owners.length > 0)
      assert.ok(Number.isFinite(s.mag))
      near(Math.hypot(...f.frame.points[s.i]), 1)
      for (const i of s.owners) assert.ok(atlas.groups[i].members.includes(s.i))
    }
    for (const group of atlas.groups) {
      assert.ok(group.members.length > 0)
      for (const i of group.lines.flat()) assert.ok(atlas.stars[i].owners.includes(group.n))
      assert.ok(Number.isFinite(f.frame.groups[group.n].radius))
    }
  }
  assert.equal(M.field.length, 27095)
})
test('十二辰次以虚宿六度为子辰中度，跨零点的格子仍然完整', () => {
  for (const id of Object.keys(M.vaults))
    for (const yr of [1600, 1900, 2000, 2026, 2150, 2199]) {
      const f = M.compute(Date.UTC(yr, 5, 2), bj, id)
      const { limits, sorted, mansionAt, sectorAt, chen } = f.frame
      assert.equal(limits.length, 28)
      near(
        sorted.reduce((n, m) => n + m.width, 0),
        360,
      )
      assert.deepEqual(
        chen.map((t) => t.branch + t.name),
        [
          '子玄枵',
          '亥娵訾',
          '戌降娄',
          '酉大梁',
          '申实沈',
          '未鹑首',
          '午鹑火',
          '巳鹑尾',
          '辰寿星',
          '卯大火',
          '寅析木',
          '丑星纪',
        ],
      )
      near(M.mod(chen[0].center - limits.find((t) => t.name === '虚').angle), 6)
      for (const k of chen) {
        near(M.mod(k.end - k.start), 30)
        assert.equal(sectorAt(k.start).i, k.i)
        assert.equal(sectorAt(k.center + 720).i, k.i)
        assert.equal(sectorAt(k.end - 0.000001).i, k.i)
        assert.equal(sectorAt(k.end).i, (k.i + 1) % 12)
      }
      for (const m of sorted) assert.equal(mansionAt(M.sphere(m.angle + 0.000001, 0)).name, m.name)
    }
})
test('观测地、秒钟和固定时区按各自作用变化', () => {
  const other = M.compute(base, { ...bj, lat: 1.35, lon: 103.82, zone: 7 }, 'naoc')
  const second = M.compute(base + 1000, bj, 'naoc')
  assert.notEqual(other.calendar.clock, sample.calendar.clock)
  near(M.short(second.site.lst - sample.site.lst), 0.004178, 1e-6)
  assert.ok(Math.abs(other.planets[1].alt - sample.planets[1].alt) > 1)
  assert.ok(Math.abs(second.planets[1].az - sample.planets[1].az) > 1e-5)
  near(other.planets[1].lon, sample.planets[1].lon)
  assert.equal(sample.planets.length, 11)
  for (const p of sample.planets) {
    assert.ok(p.az >= 0 && p.az < 360 && p.alt >= -90 && p.alt <= 90)
    assert.ok(p.mansion.offset >= 0 && p.mansion.offset < p.mansion.width)
    if (p.i > 6) near(M.gap(p.p, M.extraPoint(sample.site.t, p.i)), 0, 1e-5)
  }
  for (const zone of [-12, -3.5, 0, 5.75, 8, 14])
    assert.equal(M.fromLocal(M.dateTime(base, zone), zone), base)
  assert.equal(M.palaceRows(sample).length, 12)
  assert.equal(sample.calendar.pillars.length, 4)
})
test('月相、黄经差和朔望顺序', () => {
  const A = globalThis.Astronomy
  const full = A.SearchMoonPhase(180, new Date(base), 32)
  const first = A.SearchMoonPhase(0, new Date(base), 32)
  assert.ok(M.phase(full).light > 0.997)
  assert.ok(M.phase(first).light < 0.003)
  near(M.phase(full).angle, 180, 0.0001)
  near(M.short(M.phase(first).angle), 0, 0.0001)
  // The lunar phase uses geometric longitudes. The planetary table includes aberration.
  const geom = (body) => A.Ecliptic(A.GeoVector(body, sample.site.t, false)).elon
  near(M.mod(geom('Moon') - geom('Sun')), sample.moon.angle)
})
test('平面、立体与仰观的投影可还原，外圈点击随盘转动', () => {
  for (const mode of ['disc', 'globe', 'zenith']) {
    const cam = Sky.camera(sample, mode)
    cam.ra = M.mod(cam.ra + 72)
    const p = Sky.projection(980, 740, cam)
    for (const v of sample.frame.points) {
      const xy = p.point(v)
      if (!xy) continue
      near(M.gap(v, p.inverse(xy[0], xy[1])), 0, 0.00001)
    }
    if (mode !== 'zenith') {
      p.scaleRing = { phi: -cam.ra, sectorAt: sample.frame.sectorAt }
      const r = p.outer - p.band / 2
      for (const cell of sample.frame.chen) {
        const a = (cell.center - cam.ra) * M.D
        const hit = Sky.pick({ p, hits: [], lines: [] }, p.x - r * Math.sin(a), p.y + r * Math.cos(a))
        assert.equal(hit.sector.i, cell.i)
      }
    } else near(p.band, 0)
  }
  const a = Sky.camera(sample, 'disc'),
    b = Sky.camera(sample, 'globe')
  let old
  for (let i = 0; i <= 120; i++) {
    const c = Sky.interpolate(a, b, i / 120)
    const xy = Sky.projection(900, 740, c).point(M.sphere(a.ra, 66))
    assert.ok(xy.every(Number.isFinite))
    if (old) assert.ok(Math.hypot(xy[0] - old[0], xy[1] - old[1]) < 10)
    old = xy
  }
})
test('球面角距能分别匹配星点和小弧段', () => {
  const atlas = { groups: [{ n: 0, members: [0, 1], lines: [[0, 1]] }] }
  const frame = { points: [M.sphere(350, 0), M.sphere(10, 0)] }
  const v = M.sphere(0, 2)
  near(M.nearest(atlas, frame, v).angle, 2)
  assert.equal(M.nearest(atlas, frame, v, { limit: 1 }), null)
  assert.equal(M.nearest(atlas, frame, v, { starsOnly: true, limit: 10 }), null)
  assert.ok(M.nearest(atlas, frame, v, { starsOnly: true }).angle > 10)
})
test('网页许可与随包协议一致，三项限制均有明文', () => {
  const license = fs.readFileSync(path.join(root, 'LICENSE'), 'utf8').trim().replace(/\r\n/g, '\n')
  const page = fs.readFileSync(path.join(web, 'index.html'), 'utf8').replace(/\r\n/g, '\n')
  const terms = [...page.matchAll(/<template id="projectLicense">([\s\S]*?)<\/template>/g)]
  assert.equal(terms.length, 1)
  const expected = license.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  assert.equal(terms[0][1], expected)
  for (const rule of ['禁止直接照搬', '禁止换皮发布', '禁止未经授权商用']) {
    assert.ok(license.includes(rule))
  }
  assert.ok(license.includes('第三方内容与法定权利'))
})

test('平远月点按轨道投影，黄纬随时刻变化，交点互为对点', () => {
  const site = { name: '北京', lat: 39.93, lon: 116.4, zone: 8 }
  // 参考值取独立星历的地心真黄道坐标，时刻均为 UTC。
  const examples = [
    ['2000-01-01T02:01:13Z', 263.418041, 3.424298],
    ['2026-12-17T14:14:00Z', 280.471535, -3.523059],
    ['2027-03-17T14:14:00Z', 290.479761, -2.449343],
  ]
  for (const [iso, lon, lat] of examples) {
    const f = M.compute(Date.parse(iso), site, 'song', { limit: 10 })
    const [north, south, , apogee] = f.planets.slice(7)
    assert.equal(apogee.name, '月孛')
    near(M.short(apogee.lon - lon), 0, 0.001)
    near(apogee.lat, lat, 0.00015)
    near(M.mod(south.lon - north.lon), 180)
    near(M.gap(north.geo, south.geo), 180, 0.00001)
    const dir = M.rotate(f.orbit, M.sphere(apogee.lon, apogee.lat))
    near(M.gap(dir, apogee.geo), 0, 0.00001)
  }
})
test('北京宋代星表的三个星官角距样例', () => {
  const site = { name: '北京', lat: 39.93, lon: 116.4, zone: 8 }
  for (const [date, object, group, angle] of [
    ['2026-12-17', '月孛', '斗宿', 0.357916],
    ['2027-01-17', '计都', '垒壁阵', 2.921675],
    ['2027-03-17', '月孛', '狗', 0.265304],
  ]) {
    const f = M.compute(Date.parse(date + 'T22:14:00+08:00'), site, 'song', { limit: 10 })
    const p = f.planets.find((x) => x.name === object)
    assert.equal(p.hit.group.name, group)
    near(p.hit.angle, angle, object === '计都' ? 0.005 : 0.0003)
    if (object === '计都') near(p.lon, 320.759292, 0.006)
  }
})
test('卷目与正文连续，所有逐度图说、诗诀、垣图都能定位', () => {
  const { volumes, paragraphs: ps, degrees, poems } = book
  assert.equal(book.format, 2)
  assert.equal(volumes.length, 61)
  assert.equal(ps.length, 43740)
  assert.equal(R.volumeOf(-1), -1)
  assert.equal(R.volumeOf(ps.length), -1)
  let next = 0
  for (const [v, [title, a, b]] of volumes.entries()) {
    assert.ok(title && a === next && b > a)
    for (let i = a; i < b; i++) {
      assert.equal(R.volumeOf(i), v)
      assert.ok(ps[i][1].trim().length)
    }
    next = b
  }
  assert.equal(next, ps.length)
  assert.match(volumes[39][0], /禅悦元真/)
  assert.match(volumes[60][0], /卷六十/)
  assert.equal(new Set(degrees.map((x) => x[0])).size, 28)
  assert.equal(new Set(degrees.map((x) => x[2])).size, 360)
  const starts = new Set()
  for (const [, , label, refs] of degrees) {
    assert.ok(refs.length > 0, label)
    let last = 0
    for (const [v, a, b] of refs) {
      assert.ok(v > last && a < b && !starts.has(a))
      assert.equal(ps[a][0], 'degree')
      assert.equal(R.volumeOf(a), v)
      assert.equal(R.volumeOf(b - 1), v)
      starts.add(a)
      last = v
    }
  }
  assert.equal(starts.size, 3875)
  assert.equal(starts.size, ps.filter((r) => r[0] === 'degree').length)
  const heading = (label, v) => {
    const row = degrees.find((r) => r[2] === label)[3].find((r) => r[0] === v)
    return row && ps[row[1]][1]
  }
  assert.match(heading('井十八度', 8), /^井十八度安命/)
  assert.match(heading('井七度', 44), /^井七度/)
  assert.match(heading('张四度', 44), /^张四度/)
  assert.match(heading('斗十度', 42), /^斗十度安命.+躔渐台之次/)
  assert.equal(poems.length, 3336)
  let previousEnd = 0
  for (const [a, b, title] of poems) {
    assert.ok(a >= previousEnd && a < b && title)
    assert.equal(R.volumeOf(a), R.volumeOf(b - 1))
    previousEnd = b
  }
  const charts = ps.filter((p) => p[0] === 'diagram')
  assert.equal(charts.length, 9)
  for (const [, t] of charts) assert.equal(t.split('\n').filter(Boolean).length, 13)
})
test('星官关联逐条核实关键词、范围、别名和分宿', () => {
  const counts = { naoc: 309, song: 309, qing: 290 }
  for (const [atlas, count] of Object.entries(counts)) {
    const groups = M.makeAtlas(atlas).groups
    assert.equal(groups.filter((g) => R.entries(g).length).length, count)
    for (const g of groups) {
      assert.ok(book.names[g.name])
      if (g.core === '土司空') assert.equal(R.resolve(g), '土司空（' + g.region + '）')
    }
  }
  const refs = Object.values(book.stars).flat()
  assert.equal(refs.length, 13010)
  for (const [, a, b, t] of refs) {
    assert.equal(R.volumeOf(a), R.volumeOf(b - 1))
    assert.ok(
      book.paragraphs.slice(a, b).some((r) => r[1].includes(t)),
      t,
    )
  }
  const kui = R.entries('土司空(奎宿)'),
    zhen = R.entries('土司空(轸宿)')
  assert.deepEqual([kui.length, zhen.length], [22, 22])
  assert.ok(kui.every(([, a, b]) => zhen.every(([, x, y]) => b <= x || y <= a)))
  assert.equal(R.resolve('九州殊口'), '九州殊域')
  for (const name of ['太阳守', '内平']) {
    assert.ok(R.entries(name).length)
    assert.ok(R.entries(name).every((r) => r[0] === 'related'))
  }
  assert.deepEqual(R.entries('听'), [])
  for (const [name, phrase, v] of [
    ['三师', '紫微垣外有三师', 3],
    ['亢池', '氐下平星有亢池', 4],
  ]) {
    assert.ok(
      R.entries(name).some(
        ([kind, a, b]) =>
          kind === 'poem' &&
          R.volumeOf(a) === v &&
          book.paragraphs.slice(a, b).some((p) => p[1].includes(phrase)),
      ),
    )
  }
})
test('分题、合称与包含另一星名的长名应分别定位', () => {
  const starts = (name) => new Set(book.stars[name].map(([, a]) => a + 1))
  for (const [short, full] of [
    ['丈人', '农丈人'],
    ['土公', '土公吏'],
    ['南门', '军南门'],
  ]) {
    const longer = starts(full)
    const overlap = [...starts(short)].filter((p) => longer.has(p))
    // P37 明确并列写出南门与军南门。
    assert.deepEqual(overlap, short === '南门' ? [37] : [])
  }
  assert.match(book.paragraphs[36][1], /南门在角宿下，军南门在奎宿/)
  for (const [name, p] of [
    ['外屏', 34422],
    ['丈人', 35570],
    ['天关', 38682],
    ['天节', 42600],
  ]) {
    assert.ok(starts(name).has(p))
    assert.ok(book.paragraphs[p - 1][1].startsWith(name))
    assert.ok(book.paragraphs[p][1].includes(name))
  }
  assert.ok(!starts('阳门').has(35824))
  assert.equal(book.paragraphs[35823][1], '摄提')
  assert.match(book.paragraphs[35824][1], /^二四宫中见摄提/)
  for (const name of ['左摄提', '右摄提']) {
    assert.ok(
      book.stars[name].some(([kind, a, , term]) => a === 35823 && kind === 'group' && term === '摄提'),
    )
  }
})
test('检索可跨行，忽略标点，支持段号并限制在单卷内', () => {
  assert.deepEqual(R.search('P1360'), [[1359, 1360]])
  assert.deepEqual(R.search('p 1'), [[0, 1]])
  assert.deepEqual(R.search('P0'), [])
  assert.deepEqual(R.search('P43741'), [])
  assert.deepEqual(R.search('……？'), [])
  assert.deepEqual(R.search('北斗 掌生死，之权。'), R.search('北斗掌生死之权'))
  assert.ok(R.search('福不亏。太阳得地严亲寿').some(([a, b]) => a === 465 && b === 467))
  const boundary = book.volumes[3][2]
  const between = book.paragraphs[boundary - 1][1].slice(-8) + book.paragraphs[boundary][1].slice(0, 8)
  assert.equal(R.search(between).length, 0)
})
