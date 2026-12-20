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
for (const name of ['data/atlases', 'data/field', 'data/library', 'js/astro', 'js/sky', 'js/reader'])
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
test('全书段号唯一，可从诗诀跳到实际段落', () => {
  assert.equal(R.chapters.length, 60)
  const all = R.chapters.flatMap((c) => c.rows)
  assert.equal(all.length, 51190)
  assert.equal(R.byId.size, all.length)
  for (const r of all) assert.equal(R.byId.get(r.id), r)
  assert.equal(book.poems.length, 870)
  for (const p of book.poems) {
    if (!p.word) continue
    const first = Number(p.word.match(/\d+/)[0])
    assert.ok(R.byId.has(first))
  }
  assert.equal(R.query('P1360')[0].id, 1360)
  assert.ok(R.query('北斗').length > 0)
  assert.ok(R.query('天枢').length > 0)
  assert.equal(R.query('瑤光').length, R.query('摇光').length)
})
test('二十八宿、360 度、3,594 处图说交叉索引全部可解', () => {
  assert.equal(Object.keys(book.degrees).length, 28)
  assert.equal(Object.values(book.degrees).flat().length, 360)
  assert.equal(
    Object.values(book.entries)
      .flatMap((a) => Object.values(a))
      .flat().length,
    3891,
  )
  const { byMansion, sets } = book.index.lodgeBook
  let count = 0
  for (const [m, map] of Object.entries(byMansion))
    for (const links of Object.values(map))
      for (const [degree, offset, vol, chapter] of links) {
        const hit = book.entries[m][degree][offset]
        assert.equal(hit.volume, vol)
        assert.equal(hit.title, sets[chapter])
        count++
      }
  assert.equal(count, 3594)
  for (const item of Object.values(book.index.officers))
    for (const [m, d] of item.degrees) assert.ok(book.entries[m][d])
  assert.ok(!book.entries.井.二十九度.some((t) => t.title === '斡运图说'))
})
test('同名星官依星区查读，别名兼顾主文及逐度索引', () => {
  const t = (name) => R.refs(sample.atlas.lookup(name) || name)
  const missing = sample.atlas.groups
    .map(R.refs)
    .filter((r) => !r.texts.length && !r.related.length && !r.poems.length && !r.degrees.length)
  assert.deepEqual(missing.map((o) => o.name).sort(), ['内平', '听'].sort())
  assert.equal(t('北斗').poems.length, 6)
  assert.equal(t('矢').key, '弧矢')
  assert.equal(t('上民').key, '轩辕')
  assert.equal(t('天田').key, '天田(角宿)')
  assert.equal(t('五帝内座').related[0].m, '室')
  assert.equal(t('五帝内座').related[0].volume, 46)
  assert.match(t('相').texts[0].title, /与天相合提/)
  assert.equal(t('顿顽').key, '颉颃')
  assert.equal(t('顿顽').related.length, 12)
  assert.equal(t('𫓧锧').key, '铁锧')
  assert.equal(t('𫓧锧').related.length, 10)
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
