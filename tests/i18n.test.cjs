/*! 天命星盘 · 个人非商用许可 1.0 · 详见 LICENSE。 */
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')
const root = resolve(__dirname, '..')
const load = (name) => require(resolve(root, name + '.js'))
globalThis.Astronomy = load('lib/astronomy')
Object.assign(globalThis, load('lib/lunar'))
for (const file of [
  'data/atlases',
  'data/field',
  'data/library',
  'data/asterisms',
  'data/reading-en',
  'data/scripts',
  'js/messages',
  'js/locale',
  'js/astro',
  'js/readings',
  'js/reader',
])
  load(file)
const { Astro: A, Reader: R, library: book, lexicon: dict } = globalThis.XH
load('js/publish')
load('js/routes')
const routing = globalThis.XH.Routes
const src = readFileSync(resolve(root, 'js/locale.js'), 'utf8')
function locale(language = '', saved = '', languages = ['en-GB']) {
  const env = {
    URL,
    XH: { ...globalThis.XH },
    document: { documentElement: {}, querySelectorAll: () => [], querySelector: () => ({}) },
    location: { href: 'https://example.org/?lang=' + encodeURIComponent(language) },
    localStorage: { getItem: () => saved },
    navigator: { languages },
  }
  vm.runInNewContext(src, env)
  return env.XH.Locale
}
const en = locale('en'),
  tw = locale('zh-Hant')
const atlases = ['naoc', 'song', 'qing'].map(A.makeAtlas)
const noRaw = (s) =>
  assert.ok(
    typeof s === 'string' && s.trim() && !/[\p{Script=Han}]|undefined|\bNaN\b/u.test(s),
    String(s),
  )
test('Language selection respects links, preferences and browser language in order', () => {
  assert.equal(locale('zh-Hant', 'zh-Hans').code, 'zh-Hant')
  assert.equal(locale('zh-TW', 'en').code, 'zh-Hant')
  assert.equal(locale('', 'zh-HK').code, 'zh-Hant')
  assert.equal(locale('', '', ['zh-CN', 'en-US']).code, 'zh-Hans')
  assert.equal(locale('', '', ['zh-MO']).code, 'zh-Hant')
  assert.equal(locale('', '', ['zh-SG']).code, 'zh-Hans')
  assert.equal(locale('en-GB', 'zh-Hant').code, 'en')
  assert.equal(locale('xx', '', ['en-AU']).code, 'en')
  assert.equal(locale('', '', ['es-MX']).code, 'en')
  assert.equal(en.t('天命星盘'), 'Tianming Star Chart')
  assert.equal(tw.t('天命星盘'), '天命星盤')
})
test('Every chart entry has a searchable English name, a reading and an explanation', () => {
  assert.equal(Object.keys(dict.groups).length, 321)
  const text = book.paragraphs.map(([, t]) => t).join('\n')
  const names = new Set()
  for (const atlas of atlases) {
    for (const g of atlas.groups) {
      const [name, compact, romanization, gloss] = en.word(g)
      for (const s of [
        name,
        compact,
        romanization,
        en.group(g),
        en.region(g.region),
        en.t(g.zone),
        en.t(g.school),
      ])
        noRaw(s)
      assert.ok(gloss.length > 20, g.name)
      assert.ok(en.matchGroup(g, atlas, en.key(en.group(g))), g.name)
      assert.ok(en.matchGroup(g, atlas, en.key(romanization)), g.name)
      assert.equal(en.key(g.name), en.key(tw.group(g)))
      if (R.entries(g).length) assert.ok(text.includes(en.original(en.group(g), atlas)), g.name)
      for (const i of g.members) noRaw(en.star(atlas.stars[i], g))
      names.add(g.core)
    }
  }
  assert.equal(names.size, Object.keys(dict.groups).length)
  for (const r of book.degrees) noRaw(en.degree(r))
  for (const i of book.volumes.keys()) noRaw(en.volume(i))
  for (const [k, t] of book.paragraphs)
    if (k === 'diagram') {
      for (const w of t
        .split('\n')
        .slice(1)
        .flatMap((s) => s.split('、')))
        noRaw(en.chartName(w))
    }
})
test('Common English, pinyin, HIP and traditional names lead to the same asterisms', () => {
  const atlas = atlases[0]
  for (const [chinese, keys] of [
    ['北斗', ['Big Dipper', 'Plough', 'Běi Dǒu', 'bei dou', '北斗', 'HIP 54061', 'Dubhe']],
    ['勾陈', ['Polaris', 'Gouchen', 'North Star', '勾陳一']],
    ['织女', ['Vega', 'Zhinü', '織女']],
    ['参宿', ["Orion's Belt", 'Betelgeuse', 'Shen Xiu', '參宿']],
    ['天狼', ['Sirius', 'Dog Star']],
  ]) {
    const g = atlas.lookup(chinese)
    for (const q of keys) {
      assert.ok(en.matchGroup(g, atlas, en.key(q)), q)
      if (/[A-Za-z]/.test(q)) assert.equal(en.original(q, atlas), chinese, q)
    }
  }
  assert.equal(en.original('P1360', atlas), 'P1360')
  assert.equal(en.original('Guardian of the Sun', atlas), '阳守')
  assert.equal(en.original('Minister of Works · Chariot', atlas), '土司空')
  assert.notEqual(R.resolve(atlas.lookup('土司空')), R.resolve(atlas.lookup('土司空(轸宿)')))
  assert.ok(book.paragraphs[31][1].includes('北斗掌生死之权'))
  assert.ok(book.paragraphs[60][1].includes('织女力桑'))
  assert.ok(book.paragraphs[98][1].includes('参赞军机'))
})
test('The displayed traditional script and the underlying text share search keys', () => {
  assert.equal(
    tw.han('北斗、斗宿、东咸、西咸、卷舌、勾陈、天干、癸丑'),
    '北斗、斗宿、東咸、西咸、卷舌、勾陳、天干、癸丑',
  )
  for (const [, s] of book.paragraphs) assert.equal(tw.fold(tw.han(s)), tw.fold(s))
  for (const q of ['北斗掌生死之权', '天机', '天垒城', '三垣主事图', '勾陈', '经纬', '听', '𫓧钺'])
    assert.deepEqual(R.search(tw.han(q)), R.search(q))
  assert.deepEqual(R.search('P1360'), [[1359, 1360]])
})
test('All twelve sectors, moving objects and mansion labels are localized', () => {
  const f = A.compute(
    Date.UTC(2026, 11, 17, 14, 14),
    { lat: 39.93, lon: 116.4, name: '北京', zone: 8 },
    'song',
  )
  assert.equal(f.frame.chen.length, 12)
  for (const s of f.frame.chen) {
    noRaw(en.sector(s))
    noRaw(en.lands(s))
    assert.ok(en.sectorKeys(s).includes(en.key(en.sectorName(s))))
  }
  for (const p of f.planets) {
    noRaw(en.t(p.name))
    noRaw(en.nick(p))
    noRaw(en.mansionPos(p.mansion))
    assert.ok(en.bodyKeys(p).includes(en.key(en.t(p.name))))
  }
  assert.equal(en.calendarDate('2026-12-17T22:14:00'), '17 Dec 2026')
  assert.equal(en.textCount(1, '星', 'star'), '1 star')
  assert.equal(en.textCount(7, '星', 'star'), '7 stars')
})

test('Share links round-trip every asterism without location, time or other parameters', () => {
  const href = 'https://example.org/map/?time=13&city=sample&lat=1&lon=2&lang=en#x'
  for (const atlas of atlases)
    for (const g of atlas.groups) {
      const url = routing.link(href, atlas, g, 'lore')
      const data = routing.read(url)
      assert.equal(data.chart, atlas.id)
      assert.equal(data.view, 'lore')
      assert.equal(routing.find(atlas, data.star), g)
      assert.ok(/^[a-z0-9-]+$/.test(data.star), data.star)
      const u = new URL(url)
      assert.equal(u.hash, '')
      assert.ok(
        [...u.searchParams.keys()].every((k) => ['chart', 'star', 'view', 'lang'].includes(k)),
      )
      assert.equal(u.searchParams.get('lang'), 'zh-Hans')
    }
  const atlas = atlases[0]
  for (const [tag, name] of [
    ['big-dipper', '北斗'],
    ['vega', '织女'],
    ['polaris', '勾陈'],
    ['orion', '参宿'],
    ['sirius', '天狼'],
  ]) {
    assert.equal(routing.find(atlas, tag).name, name)
  }
  assert.equal(routing.find(atlas, '__unknown__'), null)
  const config = globalThis.XH.publishing
  try {
    globalThis.XH.publishing = { site: '', related: {} }
    assert.equal(routing.base('file:///example/index.html'), '')
    assert.equal(routing.related(), null)
    globalThis.XH.publishing = {
      site: 'https://example.org/map/',
      related: { 'zh-Hans': { href: 'https://example.org/read', label: 'Guide' } },
    }
    assert.equal(routing.base('file:///example/index.html'), 'https://example.org/map/')
    assert.equal(routing.related().label, 'Guide')
  } finally {
    globalThis.XH.publishing = config
  }
})

test('Observing tips use the map center at the chosen place and chart time', () => {
  const samples = [
    [Date.UTC(2026, 11, 17, 14, 14, 23), { name: 'Beijing', lat: 39.93, lon: 116.4, zone: 8 }],
    [Date.UTC(2027, 2, 17, 1, 17, 13), { name: 'Sydney', lat: -33.87, lon: 151.21, zone: 11 }],
    [Date.UTC(2027, 3, 2, 19, 0, 31), { name: 'Boston', lat: 42.36, lon: -71.06, zone: -4 }],
  ]
  let seen = 0
  const hints = new Set()
  for (const atlas of atlases) {
    for (const [ms, site] of samples) {
      const f = A.compute(ms, site, atlas.id)
      for (const g of atlas.groups) {
        const note = R.observingPosition(f, g)
        const pos = A.horizontal(f.frame.groups[g.n].p, f.site)
        for (const key of ['az', 'alt', 'dir']) assert.equal(note[key], pos[key])
        assert.ok(note.az >= 0 && note.az < 360 && Math.abs(note.alt) <= 90)
        const altitudes = g.members.map((i) => A.horizontal(f.frame.points[i], f.site).alt)
        if (altitudes.every((x) => x < 0)) assert.match(note.hint, /地平线下/)
        else if (altitudes.some((x) => x < 0)) assert.match(note.hint, /部分成员星/)
        else if (f.planets[0].alt >= 0) assert.match(note.hint, /日光/)
        noRaw(en.t(note.hint))
        assert.equal(tw.fold(tw.t(note.hint)).length > 0, true)
        hints.add(note.hint)
        seen++
      }
    }
  }
  assert.equal(seen, 932 * samples.length)
  assert.ok(hints.size >= 5)
})

test('An optional app link uses only its own locale and never inherits chart parameters', () => {
  const original = globalThis.XH.publishing
  const routeSource = readFileSync(resolve(root, 'js/routes.js'), 'utf8')
  for (const code of ['zh-Hans', 'zh-Hant', 'en']) {
    const env = { URL, XH: { ...globalThis.XH, Locale: locale(code) } }
    vm.runInNewContext(routeSource, env)
    const routes = env.XH.Routes
    const item = original.related[code]
    if (item) {
      const selected = routes.related()
      assert.equal(selected.label, item.label)
      assert.equal(selected.href, new URL(item.href).href)
      assert.equal(new URL(selected.href).protocol, 'https:')
    } else assert.equal(routes.related(), null)
    env.XH.publishing = { site: '', related: {} }
    assert.equal(routes.related(), null)
    env.XH.publishing.related[code] = { label: '', href: 'https://example.org/' }
    assert.equal(routes.related(), null)
    env.XH.publishing.related[code] = { label: 'Local guide', href: 'http://example.org/' }
    assert.equal(routes.related(), null)
    const href = 'https://example.org/guide/'
    env.XH.publishing.related[code] = { label: 'Local guide', href }
    assert.equal(routes.related().href, href)
    const share = routes.link(
      'https://example.org/sky/?lat=44&time=05',
      atlases[0],
      atlases[0].lookup('北斗'),
      'lore',
    )
    assert.equal(share, 'https://example.org/sky/?lang=' + code + '&star=big-dipper&view=lore')
  }
})

const { Readings: guide, readingNotes: notes } = globalThis.XH
test('Every English reading points to its exact line in the unmodified book', () => {
  assert.ok(notes.notes.length >= 700)
  for (const [id, [p, line, text]] of notes.notes.entries()) {
    const reading = guide.byId(id)
    assert.ok(reading, 'P' + p)
    assert.equal(p, reading.i + 1)
    assert.ok(book.paragraphs[p - 1][1].includes(line))
    assert.ok(text.length > 6 && /[a-z]/i.test(text))
    assert.ok(guide.forRange(p - 1, p, line).includes(id))
  }
  assert.equal(guide.byId(-1), null)
  assert.equal(guide.byId(null), null)
  assert.equal(guide.byId('toString'), null)
  assert.deepEqual(guide.forStar('__proto__'), [])
  assert.equal(guide.search('wooden ladle')[0].i, 10)
  assert.ok(guide.search('MULBERRY').some((r) => r.quote === '织女力桑'))
  assert.equal(guide.wordsIn('北斗为木杓').find((r) => r.word === '木杓').pinyin, 'mù sháo')
})
test('All three sky catalogs link English notes only to documented asterisms', () => {
  assert.deepEqual(Object.keys(notes.stars).sort(), Object.keys(book.stars).sort())
  for (const atlas of atlases) {
    for (const g of atlas.groups)
      assert.equal(
        Boolean(guide.forStar(R.resolve(g)).length),
        Boolean(R.entries(g).length),
        g.name,
      )
  }
  assert.deepEqual(
    guide.forStar('北斗').map((id) => guide.byId(id).i + 1),
    [11, 32, 28],
  )
  assert.deepEqual(guide.forStar('听'), [])
  const a = guide.forStar(R.resolve({ name: '土司空', region: '奎宿' }))
  const b = guide.forStar(R.resolve({ name: '土司空', region: '轸宿' }))
  assert.ok(a.length && b.length && a[0] !== b[0])
  assert.equal(guide.byId(a[0]).i + 1, 111)
  assert.equal(guide.byId(b[0]).i + 1, 28280)
})
test('Selections stay within the requested volume, verse collection or degree', () => {
  for (const v of book.volumes.keys()) {
    const ids = guide.forVolume(v)
    assert.equal(ids.length, 1)
    assert.equal(R.volumeOf(guide.byId(ids[0]).i), v)
  }
  for (const v of new Set(book.poems.map(([a]) => R.volumeOf(a)))) {
    const i = guide.byId(guide.forVerse(v)[0]).i
    assert.ok(book.poems.some(([a, b]) => a <= i && i < b && R.volumeOf(a) === v))
  }
  for (const [d, [, , , rows]] of book.degrees.entries()) {
    const ids = guide.forDegree(d)
    assert.ok(ids.length > 0)
    for (const id of ids) {
      const { i } = guide.byId(id)
      assert.ok(rows.some(([v, a, b]) => a <= i && i < b && guide.forDegree(d, v).includes(id)))
    }
    for (const [v, a, b] of rows) {
      for (const id of guide.forDegree(d, v)) {
        const { i } = guide.byId(id)
        assert.ok(a <= i && i < b)
      }
      assert.ok(guide.degreeHelp(a), 'P' + (a + 1))
    }
  }
  assert.match(guide.degreeHelp(2410)[1], /Fire \(Mars\).*Water \(Mercury\)/)
  assert.match(guide.degreeHelp(5746)[1], /daytime and nighttime/)
  assert.match(guide.degreeHelp(5163)[1], /seasons separately/)
  assert.equal(guide.degreeHelp(10), null)
})
test('A changed line cannot silently acquire the reading of an earlier passage', () => {
  const env = {
    XH: {
      ...globalThis.XH,
      library: {
        ...book,
        paragraphs: book.paragraphs.map((p, i) => (i === 10 ? ['text', 'changed'] : p)),
      },
    },
  }
  vm.runInNewContext(readFileSync(resolve(root, 'js/readings.js'), 'utf8'), env)
  const edit = env.XH.Readings
  assert.equal(edit.byId(guide.forStar('北斗')[0]), null)
  assert.equal(edit.forStar('北斗').length, 2)
  assert.equal(edit.search('wooden ladle').length, 0)
})

test('Browse, search and passage shortcuts use the same set of distinct anchored notes', () => {
  const cards = guide.browse(0)
  assert.equal(cards.length, notes.notes.length)
  assert.equal(new Set(cards.map(({ i, quote }) => JSON.stringify([i, quote]))).size, cards.length)
  assert.equal(guide.browse(4).length, 61)
  assert.equal(guide.browse(3).length, 13)
  assert.ok(guide.browse(2).length >= 360)
  assert.ok(guide.browse(1, 'Vega', '织女').some((r) => r.quote === '织女力桑'))
  assert.equal(guide.browse(0, 'P11').length, 1)
  assert.equal(guide.browse(1, 'wooden ladle')[0].quote, '北斗为木杓')
  assert.equal(guide.browse(0, 'P999999').length, 0)
  for (const [p, term] of [
    [32, '北斗掌生死之权'],
    [61, '织女力桑'],
    [99, '参赞军机'],
  ])
    assert.ok(guide.byId(guide.forRange(p - 1, p)[0]).quote.includes(term))
})
