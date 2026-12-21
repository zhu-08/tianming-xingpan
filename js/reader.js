/*! 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。 */
// 所有导航使用同一份连续正文。区间皆为从零起的左闭右开区间，阅读时显示从一起的段号。
;((X) => {
  'use strict'
  const L = X.Locale,
    T = L.t,
    H = L.han
  const refreshers = new WeakMap()
  const refresh = (root) => refreshers.get(root)?.()
  const backLabel = (s) => (L.en ? 'Back to ' + s.toLowerCase() : T('返回') + s)
  const langOfBook = () => (L.trad ? 'zh-Hant' : 'zh-Hans')
  const volumeTitle = (v) => L.volume(v)
  const M = X.Astro,
    B = X.library,
    P = B.paragraphs,
    V = B.volumes,
    D = B.degrees
  const perPage = 60,
    batch = 12
  const textAt = (i) => P[i][1]
  const escape = (s) =>
    String(s ?? '').replace(
      /[<>&"']/g,
      (x) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[x],
    )
  const norm = (s) =>
    M.normal(L.fold(s))
      .normalize('NFKC')
      .replace(/[\s\p{P}\p{Z}]/gu, '')
  const own = (obj, k) => (Object.prototype.hasOwnProperty.call(obj, k) ? obj[k] : undefined)
  const resolve = (g) => {
    const name = typeof g === 'string' ? g : g?.name
    if (!name) return ''
    if (name === '土司空' && g?.region === '轸宿') return '土司空（轸宿）'
    return own(B.names, name) || name
  }
  const entries = (g) => own(B.stars, resolve(g)) || []
  const volumeOf = (i) => {
    if (!Number.isInteger(i) || i < 0 || i >= P.length) return -1
    let l = 0,
      r = V.length
    while (l + 1 < r) {
      const m = (l + r) >> 1
      if (i < V[m][1]) r = m
      else l = m
    }
    return l
  }
  const volumeText = (i) => volumeTitle(volumeOf(i))
  const degreeAt = new Map(D.flatMap((row, id) => row[3].map(([, a]) => [a, id])))
  const poemsByVolume = new Map()
  for (const row of B.poems) {
    const v = volumeOf(row[0])
    if (!poemsByVolume.has(v)) poemsByVolume.set(v, [])
    poemsByVolume.get(v).push(row)
  }
  // 搜索忽略句读。逐卷建立连续文本和行首偏移，支持跨原有换行检索。
  let index = null
  function search(query) {
    const raw = query.trim(),
      exact = /^p\s*([0-9]+)$/i.exec(raw)
    if (exact) {
      const i = Number(exact[1]) - 1
      return volumeOf(i) < 0 ? [] : [[i, i + 1]]
    }
    const q = norm(raw)
    if (!q || q.length > 180) return []
    if (!index)
      index = V.map(([, a, b]) => {
        const offsets = [],
          parts = []
        let n = 0
        for (let i = a; i < b; i++) {
          const line = norm(textAt(i))
          offsets.push(n)
          parts.push(line)
          n += line.length
        }
        return { offsets, run: parts.join(''), a }
      })
    const result = []
    for (const { offsets, run, a } of index) {
      let j = 0
      for (let k = run.indexOf(q); k >= 0; k = run.indexOf(q, k + 1)) {
        while (j + 1 < offsets.length && offsets[j + 1] <= k) j++
        let e = j + 1
        while (e < offsets.length && offsets[e] < k + q.length) e++
        if (result.at(-1)?.[0] !== a + j) result.push([a + j, a + e])
      }
    }
    return result
  }
  function highlighted(txt, key) {
    txt = H(txt)
    const q = norm(key || '')
    if (!q || !norm(txt).includes(q)) return escape(txt)
    const pos = []
    let run = '',
      end = 0
    for (const ch of txt) {
      const part = norm(ch)
      for (let n = 0; n < part.length; n++) pos.push([end, end + ch.length])
      run += part
      end += ch.length
    }
    let last = 0,
      out = ''
    for (let i = run.indexOf(q); i >= 0; i = run.indexOf(q, i + q.length)) {
      const a = pos[i][0],
        b = pos[i + q.length - 1][1]
      if (a < last) continue
      out += escape(txt.slice(last, a)) + '<mark>' + escape(txt.slice(a, b)) + '</mark>'
      last = b
    }
    return out + escape(txt.slice(last))
  }
  // 星官题图沿星表原始连线作局部正投影，方向不随拖动而改变。
  function diagram(g, atlas) {
    const points = g.members.map((i) => atlas.stars[i].v),
      z = M.sum(points)
    const x = M.unit(M.cross(Math.abs(z[2]) > 0.997 ? [0, 1, 0] : [0, 0, 1], z)),
      y = M.cross(z, x)
    const coords = points.map((v) => [-M.dot(v, x), -M.dot(v, y)])
    const ends = (k) => [Math.min(...coords.map((p) => p[k])), Math.max(...coords.map((p) => p[k]))]
    const [l, r] = ends(0),
      [u, d] = ends(1),
      scale = Math.min(154 / (r - l || 0.00001), 68 / (d - u || 0.00001))
    const map = new Map(
      g.members.map((n, i) => [
        n,
        [92 + (coords[i][0] - (l + r) / 2) * scale, 45 + (coords[i][1] - (d + u) / 2) * scale].map(
          (t) => +t.toFixed(1),
        ),
      ]),
    )
    const paths = g.lines
      .filter((row) => row.length > 1)
      .map((row) => `<polyline points="${row.map((n) => map.get(n).join(',')).join(' ')}" />`)
      .join('')
    const dots = g.members
      .map((i) => {
        const [cx, cy] = map.get(i),
          r = M.clamp(3.4 - 0.38 * atlas.stars[i].mag, 1.45, 3.4)
        return `<circle cx="${cx}" cy="${cy}" r="${r * 2.6}" opacity=".11"/><circle cx="${cx}" cy="${cy}" r="${r}"/>`
      })
      .join('')
    return `<svg class="folioStars" aria-hidden="true" viewBox="0 0 184 90"><g stroke="currentColor" fill="none" opacity=".15"><circle cx="92" cy="45" r="41"/><ellipse cx="92" cy="45" rx="77" ry="31" transform="rotate(-12 92 45)" stroke-dasharray="2 4"/><path d="M5 45h174M92 1v88" stroke-dasharray="2 5"/></g><g stroke="currentColor" stroke-opacity=".62" fill="none">${paths}</g><g fill="currentColor">${dots}</g></svg>`
  }

  const charts = P.flatMap(([k, t], i) => (k === 'diagram' ? [{ i, parts: t.split('\n') }] : []))

  const drawIcon = (name, n = 16) => X.icon(name, n)
  // The bearing and altitude use the same center and geometric horizon as the map.
  function observingPosition(f, g) {
    const pos = M.horizontal(f.frame.groups[g.n].p, f.site)
    const above = g.members.filter((i) => M.dot(f.frame.points[i], f.site.zenith) >= 0).length
    const sun = f.planets[0].alt
    let hint
    if (!above) hint = T('这个时刻，目标在地平线下。可以在星图里换个时间看看。')
    else if (above < g.members.length)
      hint = T('只有部分成员星在地平线上方，标注的位置是星官中心。')
    else if (sun >= 0) hint = T('太阳还在地平线上方，日光会盖过大部分星光。')
    else if (sun > -12) hint = T('暮光或晨光会让暗星难以辨认，先从亮星找起。')
    else if (pos.alt < 12) hint = T('目标贴近地平线，找一处视野开阔、没有遮挡的地方。')
    else if (pos.alt > 76) hint = T('目标接近头顶，直接抬头找比对准方位更容易。')
    else hint = T('朝标示的方向看。伸直手臂，握拳的宽度约为十度。')
    return { ...pos, hint }
  }
  function observingNote(g, atlas) {
    const extra = X.Routes.related()
    const link = extra
      ? `<div class="nextReading"><span>${T('在手机上看当地星空')}</span><a href="${escape(extra.href)}" target="_blank" referrerpolicy="no-referrer" rel="noopener noreferrer nofollow">${escape(extra.label)}${drawIcon('out', 14)}</a></div>`
      : ''
    const marks = Array.from(
      { length: 24 },
      (_, i) => `<path d="M48 15v${i % 3 === 0 ? 4 : 2}" transform="rotate(${i * 15} 48 48)"/>`,
    ).join('')
    return `<details class="observingNote" data-observe="${g.n}" data-atlas="${escape(atlas.id)}">
      <summary>${drawIcon('compass', 16)}<span>${T('观星提示')}</span>${drawIcon('down', 14)}</summary>
      <div class="observingBody">
        <div class="noteMeta"><span class="noteLocation"></span><time></time></div>
        <div class="noteSky">
          <svg viewBox="0 0 96 96" aria-hidden="true" focusable="false" class="noteDial">
            <g fill="none" stroke="currentColor" stroke-width=".95">
              <circle cx="48" cy="48" r="35" opacity=".42"/><circle cx="48" cy="48" r="21" opacity=".35" stroke-dasharray="1 3"/>
              ${marks}
            </g>
            <g fill="currentColor" font-size="10.5" text-anchor="middle" dominant-baseline="central">
              <text x="48" y="6.5" fill="var(--hot)">${T('北')}</text><text x="89.5" y="48">${T('东')}</text>
              <text x="48" y="89.5">${T('南')}</text><text x="6.5" y="48">${T('西')}</text>
            </g>
            <g class="noteNeedle"><path d="M48 17 53 48 48 45 43 48Z" fill="var(--aqua)"/>
              <path d="M48 72 43 48 48 51 53 48Z" fill="currentColor" opacity=".38"/>
              <circle cx="48" cy="48" r="2.5" fill="var(--text)"/></g>
          </svg>
          <div class="noteValues">
            <div class="noteScope">${g.members.length === 1 ? (atlas.stars[g.members[0]].cluster ? T('参考星位') : T('单星位置')) : T('星官中心')}</div>
            <div class="noteReading"><span>${T('方位角')}</span><b class="noteAz"></b></div>
            <div class="noteReading"><span>${T('高度角')}</span><b class="noteAlt"></b></div>
          </div>
          <p class="noteHint"></p>
        </div>${link}
      </div>
    </details>`
  }
  function updateObservation(panel, f) {
    if (!panel?.open || panel.dataset.atlas !== f.atlas.id) return
    const g = f.atlas.groups[Number(panel.dataset.observe)]
    if (!g) return
    const { az, alt, dir, hint } = observingPosition(f, g)
    const put = (sel, text) => {
      const n = panel.querySelector(sel)
      if (n.textContent !== text) n.textContent = text
    }
    put('.noteLocation', L.place(f.site.name))
    const time = panel.querySelector('time')
    time.dateTime = new Date(f.ms).toISOString()
    put('time', L.calendarDate(f.calendar.date) + ' · ' + f.calendar.clock)
    put('.noteAz', T(dir) + ' ' + az.toFixed(2) + '°')
    put('.noteAlt', M.formatAlt(alt))
    put('.noteHint', hint)
    panel
      .querySelector('.noteNeedle')
      .setAttribute('transform', 'rotate(' + az.toFixed(2) + ' 48 48)')
  }
  const button = (cmd, arg, content, cl = 'readLink', attrs = '') =>
    `<button type="button" class="${cl}" data-read="${cmd}" data-value="${escape(arg)}" ${attrs}>${content}</button>`
  const pressed = (b) => 'aria-pressed="' + Boolean(b) + '"'
  const option = (value, title, selected) =>
    `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(title)}</option>`
  const choose = (name, label, items, cls = '') =>
    `<label class="selectWrap ${cls}"><select aria-label="${label}" data-choose="${name}">${items}</select>${drawIcon('down', 14)}</label>`
  const storeKey = 'tianming-xingpan.reader.2.'
  const load = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(storeKey + key)) ?? fallback
    } catch {
      return fallback
    }
  }
  const save = (key, value) => {
    try {
      localStorage.setItem(storeKey + key, JSON.stringify(value))
    } catch {
      /* 私密窗口仍可阅读 */
    }
  }
  const chapter = (v) => L.volume(v, 'chapter')
  const brief = (v) => L.volume(v, 'brief')

  const spaces = Array.from(new Set(D.map((a) => a[0])))
  const poemOrders = [...poemsByVolume.keys()]

  function open(root, initial, atlas, restore = null) {
    const R = L.en && X.Readings
    const shelves = ['All readings', 'Asterisms', 'Degrees', 'Verse', 'Volume selections']
    const browsing = () => R && state.tab === 'all' && state.browse
    const original = (value) => L.original(value, atlas)
    const vals = {
      stars: L.en ? 'Asterisms' : T('星官'),
      degrees: T('逐度图说'),
      poems: T('诗诀'),
      plates: T('垣图'),
      all: T('全书'),
    }
    const types = {
      title: T('题名'),
      degree: T('逐度图说'),
      poem: T('诗诀'),
      mention: T('正文提及'),
      figure: T('垣图'),
      group: T('相关合称'),
      related: T('参读'),
    }
    const searchHints = {
      stars: T('星官名、宿名或别称'),
      degrees: T('搜宿名或度数'),
      poems: T('按题名或诗句查找'),
      plates: T('在图内找星名'),
      all: R ? 'English notes, text or P32' : T('搜全书字句或 P 段号'),
    }
    const embedded = Boolean(initial)
    const seed = initial || restore?.start || atlas.lookup('北斗') || atlas.groups[0]
    const stars = atlas.groups.map((g) => ({
      g,
      key: norm(
        [
          g.name,
          g.region,
          g.zone,
          resolve(g),
          ...new Set(
            entries(g)
              .filter((r) => r[0] !== 'group' && r[3].length < 6)
              .map((r) => r[3]),
          ),
        ].join(' '),
      ),
    }))
    let state = restore?.state ?? {
      tab: 'stars',
      plate: 0,
      cell: 0,
      star: seed.n,
      kind: 'all',
      d: 0,
      series: -1,
      poem: 3,
      v: 1,
      page: 0,
      hit: null,
      field: '',
      words: '',
      mark: '',
      limit: batch,
    }
    let prior = restore?.prior ?? null,
      timer = 0,
      size = M.clamp(Number(load('size', 18)) || 18, 15, 27)
    root.replaceChildren()
    const el = document.createElement('div')
    el.className = 'reader folio' + (embedded ? ' embedded' : '')
    el.style.setProperty('--bookSize', size + 'px')
    root.append(el)
    el.innerHTML = `<div class="readNav"><div class="navText row" role="group" aria-label="${T('词林导航')}"></div><div class="typeControls">
      ${button('font', -1, drawIcon('minus', 13) + T('字'), 'readLink', 'aria-label="' + T('减小字号') + '"')}
      ${button('font', 1, drawIcon('plus', 13) + T('字'), 'readLink', 'aria-label="' + T('增大字号') + '"')}
      </div></div><div class="readLayout"><aside class="readAside" aria-label="${T('阅读目录')}"><div class="readerTools"></div><div class="readList"></div></aside>
      <article class="readBody" aria-label="${T('词林正文')}" tabindex="0"><div class="reading"></div></article></div>`
    const $ = (s) => el.querySelector(s)
    const aside = $('.readAside'),
      list = $('.readList'),
      body = $('.readBody'),
      reading = $('.reading')
    function choices() {
      if (browsing())
        return shelves.map((name, i) => [
          i,
          name,
          String(R.browse(i).length),
          i === state.shelf,
          '',
        ])
      switch (state.tab) {
        case 'stars':
          return stars.map(({ g, key }) => [
            g.n,
            L.group(g),
            L.region(g.region),
            g.n === state.star,
            key,
          ])
        case 'degrees':
          return spaces.map((m) => [
            D.findIndex((row) => row[0] === m),
            L.en ? L.mansion(m) : H(m + '宿'),
            L.textCount(D.filter((r) => r[0] === m).length, '度', 'degree'),
            m === D[state.d][0],
            norm(
              m +
                T('宿') +
                D.filter((r) => r[0] === m)
                  .map((r) => r[2])
                  .join(''),
            ),
          ])
        case 'plates':
          return charts.map(({ parts }, i) => [
            i,
            L.en ? L.chartTitle(i, true) : H(parts[0].slice(0, 7)),
            L.en ? 'P' + (charts[i].i + 1) : H(parts[0].slice(8, -1)),
            i === state.plate,
            '',
          ])
        case 'poems':
          return [
            [-1, T('全部诗诀'), L.textCount(B.poems.length, '组', 'set'), state.poem === -1, ''],
            ...poemOrders.map((v) => [
              v,
              brief(v),
              chapter(v) + ' · ' + L.textCount(poemsByVolume.get(v).length, '组', 'set'),
              v === state.poem,
              '',
            ]),
          ]
        default:
          return V.map(([title], v) => [
            v,
            brief(v),
            L.en ? (v ? chapter(v) : '') : H(title.split(' · ').slice(0, -1).join(' · ')),
            !state.words && state.v === v,
            '',
          ])
      }
    }
    function catalog() {
      const q = norm(state.field)
      if (!q || state.tab === 'all' || state.tab === 'poems' || state.tab === 'plates')
        return choices()
      const token = L.key(state.field)
      if (state.tab === 'stars')
        return choices().filter(
          (row) => row[4].includes(q) || L.matchGroup(atlas.groups[row[0]], atlas, token),
        )
      const digits = token.match(/^([^\d]+?)(?:宿|mansion|xiu|degree)?(\d+)(?:度|°)?$/)
      return D.map((r, i) => [
        i,
        L.degree(r),
        L.textCount(r[3].length, '篇', 'entry', 'entries'),
        state.d === i,
        r,
      ]).filter(([, name, , , r]) => {
        const [englishName, short, py] = L.word(r[0] + '宿')
        const forms = [r[0], r[0] + '宿', englishName, short, py, py?.split(' ')[0]]
          .filter(Boolean)
          .map(L.key)
        if (digits) return forms.includes(digits[1]) && r[1] === Number(digits[2])
        if (/^\d+$/.test(token)) return r[1] === Number(token)
        return (
          L.key(r[2]).includes(token) ||
          L.key(name).includes(token) ||
          forms.some((v) => v.includes(token))
        )
      })
    }
    function renderList(scroll = true) {
      const rows = catalog()
      let last = '',
        html = ''
      const heads =
        state.tab === 'all' && !browsing()
          ? new Map([
              [0, T('卷首与总论')],
              [5, T('逐度图说')],
              [49, T('诸宫')],
              [60, T('卷末')],
            ])
          : null
      for (const [id, name, meta, on] of rows) {
        const region = state.tab === 'stars' ? L.region(atlas.groups[id].region) : heads?.get(id)
        if (region && region !== last) {
          html +=
            '</div><h3 class="shelfRegion">' + escape(region) + '</h3><div class="shelfItems">'
          last = region
        }
        const badge = state.tab === 'stars' ? entries(atlas.groups[id]).length || '—' : meta
        html += button(
          'pick',
          id,
          `<span>${escape(name)}</span><small>${escape(badge)}</small>`,
          'readRow',
          pressed(on),
        )
      }
      list.innerHTML = html
        ? '<div class="shelfItems">' + html + '</div>'
        : '<p class="emptyText">' + T('未找到相符的条目') + '</p>'
      if (scroll) {
        const pin = list.querySelector('[aria-pressed=true]')
        const section = pin?.parentElement?.previousElementSibling
        const high = section?.classList.contains('shelfRegion') ? section.offsetTop : 0
        list.scrollTop =
          pin && pin.offsetTop - high > list.clientHeight * 0.7
            ? Math.max(0, pin.offsetTop - list.clientHeight * 0.32)
            : high
      }
    }
    function tools() {
      const { tab, field } = state
      $('.navText').innerHTML = Object.entries(vals)
        .map(([id, n]) => {
          const brief = { stars: 'Stars', all: 'Text', plates: 'Charts' }[id]
          const label =
            L.en && brief
              ? '<span class="navLong">' + n + '</span><span class="navShort">' + brief + '</span>'
              : n
          return button(
            'tab',
            id,
            label,
            'navItem',
            pressed(tab === id) + ' aria-label="' + n + '"',
          )
        })
        .join('')
      const menu =
        (R && tab === 'all' && !browsing() && state.words
          ? '<option value="" selected disabled>All volumes</option>'
          : '') +
        choices()
          .map(([id, n, m, on]) =>
            option(
              id,
              tab === 'all' && !browsing()
                ? volumeTitle(id)
                : tab === 'plates' && !L.en
                  ? n.slice(0, 2) + ' · ' + n.slice(4, 6)
                  : n,
              on,
            ),
          )
          .join('')
      const hint = browsing() ? 'Search English readings' : searchHints[tab]
      $('.readerTools').innerHTML =
        `<label class="field">${drawIcon('search', 16)}<input type="search" autocomplete="off" maxlength="120" aria-label="${hint}" placeholder="${hint}" value="${escape(field)}"></label><div class="shortSelect">${choose('pick', T('选择目录'), menu)}</div>`
      aside.classList.remove('filtering')
      renderList()
    }

    function head(title, info, extra = '', art = '') {
      return `<header class="readTitle${art ? ' withStars' : ''}"><div class="folioName"><div class="folioMeta">${escape(info)}</div><h2>${escape(title)}</h2></div>${art}${extra}</header>`
    }
    const context = (i) =>
      button('context', i, T('阅上下文') + drawIcon('next', 13), 'readLink context')
    const ref = (r) => chapter(volumeOf(r.i)) + ' · P' + (r.i + 1)
    function noteBox(ids, label = 'English reading', focus = false) {
      if (!R || !ids?.length) return ''
      const r = R.byId(ids.includes(state.readingId) ? state.readingId : ids[0])
      const tags = {
        北斗为木杓: 'The shape',
        北斗掌生死之权: 'Life and death',
        '紫微为枢，北斗为权': 'The balance',
        织女力桑: 'Making silk',
        旧说牵牛织女天眷: 'Two lovers',
        一箭射天狼: 'The arrow',
        '愿弃毛锥，倚长剑，拂天狼': 'The sword',
      }
      const menu =
        ids.length < 2
          ? ''
          : choose(
              'readingId',
              'Choose an English reading',
              ids
                .map((id, index) => {
                  const z = R.byId(id)
                  const title = tags[z.quote] || 'Reading ' + (index + 1)
                  return option(id, title + ' · P' + (z.i + 1), id === r.id)
                })
                .join(''),
              'noteSelect',
            )
      const action = focus
        ? button('findLine', r.i, 'Find this line' + drawIcon('down', 14))
        : button('readNote', r.id, 'Read in context' + drawIcon('next', 14))
      return `<section class="readingNote${focus ? ' guideFocus' : ''}" lang="en" aria-label="${escape(label)}" data-guide-p="${r.i + 1}">
        <div class="readingMeta"><span>${drawIcon('book', 15)}${escape(label)}</span><small>${escape(ref(r))}</small></div>
        <div class="noteCopy" aria-live="polite">
          <div class="noteOriginal" lang="zh-Hans">${escape(r.quote)}</div>
          <div class="noteEnglish">${escape(r.text)}</div>
          ${r.comment ? '<div class="noteComment">' + escape(r.comment) + '</div>' : ''}
        </div>
        <div class="noteTools">${menu}${action}</div>
      </section>`
    }
    function headingNote(i) {
      const row = R && R.degreeHelp(i)
      return row
        ? `<div class="degreeReading" lang="en"><span lang="zh-Hans">${escape(row[0])}</span> ${escape(row[1])}</div>`
        : ''
    }
    function wordHelp(a, b, key, full) {
      if (!R) return ''
      const raw = P.slice(a, b)
        .map((p) => p[1])
        .join('\n')
      const words = R.wordsIn(raw)
      const ids = R.forRange(a, b, key)
      const heading = full && R.degreeHelp(a)
      if (!words.length && !ids.length && !heading) return ''
      const what =
        ids.length || heading
          ? words.length
            ? 'English notes & terms'
            : 'English notes'
          : 'Key terms in English'
      return `<details class="wordHelp${full ? ' inText' : ''}" data-start="${a}" data-end="${b}" data-term="${escape(key)}"><summary>${what} ${drawIcon('down', 13)}</summary></details>`
    }
    function explain(node) {
      const { start, end, term } = node.dataset
      const a = Number(start),
        b = Number(end)
      const words = R.wordsIn(
        P.slice(a, b)
          .map((p) => p[1])
          .join('\n'),
      )
      const lines = R.forRange(a, b, term)
        .map((id) => {
          const r = R.byId(id)
          return `<div class="wordLine"><span lang="zh-Hans">${escape(r.quote)}</span>
          <div>${escape(r.text)} ${escape(r.comment)}</div>
          ${button('readNote', id, 'Read P' + (r.i + 1) + ' in context' + drawIcon('next', 13))}</div>`
        })
        .join('')
      const items = words
        .map(({ word, pinyin, meaning, asterism }) => {
          const g = asterism && atlas.lookup(word)
          const term = `<span lang="zh-Hans">${escape(word)}</span> ${escape(pinyin)}`
          return `<dt>${g ? button('otherStar', g.n, term + drawIcon('next', 13)) : term}</dt><dd>${escape(meaning)}</dd>`
        })
        .join('')
      const header = node.classList.contains('inText') ? headingNote(a) : ''
      node.insertAdjacentHTML(
        'beforeend',
        `<div class="wordBody" lang="en">${header}${lines}${items ? '<dl>' + items + '</dl>' : ''}</div>`,
      )
    }
    if (R)
      el.addEventListener(
        'toggle',
        (e) => {
          const d = e.target
          if (d.open && d.matches('.wordHelp') && !d.querySelector('.wordBody')) explain(d)
        },
        true,
      )
    function line(i, key = '', full = false) {
      const [kind, t] = P[i]
      if (kind === 'diagram') return plateLink(i, key, full)
      const marked = full && state.hit && state.hit[0] <= i && i < state.hit[1]
      const bookmark = L.en ? 'Bookmark passage ' + (i + 1) : H('为第 ' + (i + 1) + ' 段添加书签')
      const label = 'title="' + T('在此处留书签') + '" aria-label="' + bookmark + '"'
      const focus = marked && state.hit[0] === i && R && R.byId(state.focusId)
      const box = focus && focus.i === i ? noteBox([focus.id], 'English reading', true) : ''
      const help =
        full && R && !['lead', 'end', 'credit'].includes(kind) ? wordHelp(i, i + 1, '', true) : ''
      return (
        box +
        `<div class="folioLine ${kind}${full ? ' lineText' : ''}${marked ? ' marked' : ''}" data-p="${i + 1}">${full ? button('pin', i, 'P' + (i + 1), 'pnumber', label) : ''}<p lang="${langOfBook()}">${highlighted(t, key)}</p></div>` +
        help
      )
    }
    function passage(a, b, key = '', full = false) {
      let res = ''
      for (let i = a; i < b; i++) res += line(i, key, full)
      return res
    }
    function card(a, b, key, tag = '', caption = '') {
      if (P[a][0] === 'diagram')
        return '<section class="folioEntry">' + plateLink(a, key, false, tag) + '</section>'
      const long = b - a > 8 || P.slice(a, b).reduce((total, row) => total + row[1].length, 0) > 360
      let content = ''
      if (long) {
        const primary = key ? P.slice(a, b).findIndex((row) => row[1].includes(key)) : -1
        const i = primary >= 0 ? a + primary : a
        const until = Math.min(i + 3, b)
        content = `<div class="condensed">${passage(i, until, key)}</div><details class="moreText"><summary>${T('展开全段')}</summary><div>${passage(a, b, key)}</div></details>`
      } else content = passage(a, b, key)
      const degree = degreeAt.get(a)
      const jump =
        degree === undefined
          ? ''
          : button('degree', a, L.degree(D[degree]) + drawIcon('next', 13), 'readLink degreeLink')
      return `<section class="folioEntry"><div class="entryTop"><div>${tag ? '<span class="entryTag">' + escape(tag) + '</span>' : ''}<span>${escape(volumeText(a))}</span>${caption ? '<span class="entryAlias">' + escape(caption) + '</span>' : ''}</div>${context(a)}</div>${headingNote(a)}<div class="sliceText">${content}</div>${wordHelp(a, b, key, false)}${jump}</section>`
    }
    const more = (n) =>
      n > state.limit
        ? button(
            'more',
            0,
            (L.en
              ? 'Show more · ' + (n - state.limit).toLocaleString('en') + ' left '
              : H('继续阅读 · 还有 ' + (n - state.limit) + ' 条 ')) + drawIcon('down'),
            'readLink moreEntries',
          )
        : ''
    const noMatch = (label) => `<div class="emptyText">${escape(label)}</div>`
    function starView() {
      const g = atlas.groups[state.star],
        name = resolve(g),
        items = entries(g)
      const main = g.name.replace('(', '（').replace(')', '）')
      const keyLabel =
        name !== main && name !== g.core
          ? `<div class="alsoRead">${L.en ? 'Also listed under ' : H('关联检索　')}${escape(H(name))}</div>`
          : ''
      const show = `<button type="button" class="readLink toSky" data-act="group" data-arg="${g.n}">${drawIcon('locate', 16)}${T('在星图中查看')}</button>`
      const tooltip = T('复制阅读链接')
      const sky = X.Routes.base(location.href)
        ? `<div class="readingActions">${show}<button class="copyChart" type="button" data-act="copyLore" data-arg="${g.n}" title="${tooltip}" aria-label="${tooltip}">${drawIcon('link', 17)}</button></div>`
        : show
      const back = prior
        ? '<div class="folioRoute">' +
          button(
            'back',
            0,
            drawIcon('prior', 14) + backLabel(vals[prior.state.tab]),
            'readLink returnRead',
          ) +
          '</div>'
        : ''
      let html =
        back +
        head(
          L.en ? L.group(g) : H(main),
          [
            L.region(g.region),
            L.textCount(g.members.length, '星', 'star'),
            L.textCount(items.length, '条关联', 'reference'),
          ].join(' · '),
          sky,
          diagram(g, atlas),
        ) +
        keyLabel
      if (L.en) {
        const [, short, pinyin, gloss] = L.word(g)
        const alt = short === 'Big Dipper' ? ' · Big Dipper' : ''
        html += '<div class="guidedHead">'
        html += `<section class="asterismIntro"><div><strong lang="zh-Hans">${escape(main)}</strong><span>${escape(pinyin)}${alt}</span></div><p>${escape(gloss)}</p></section>`
      }
      html += observingNote(g, atlas)
      if (R && items.length) html += noteBox(R.forStar(name))
      if (L.en) html += '</div>'
      const regions = [
        ...new Set(
          atlas.groups.filter((other) => resolve(other) === name).map((other) => other.region),
        ),
      ]
      if (regions.length > 1) {
        const where = regions.map(L.region).join(L.en ? ' and ' : '、')
        const note = L.en
          ? `The name ${name} appears in both ${where}. These entries may refer to either asterism. Check the surrounding text for clues.`
          : H(
              '同名合读　' +
                where +
                '均有「' +
                name +
                '」。下列条目按名称汇集，具体所指请结合原文判断。',
            )
        html += '<div class="folioNote">' + escape(note) + '</div>'
      }

      if (!items.length) {
        const parallel = g.name === '听' && atlas.stars[g.members[0]].hip === '21273'
        const other = parallel ? atlas.byName.get('天节') : null
        return (
          html +
          noMatch(T('尚未找到可确认的直接条目。')) +
          button(
            'word',
            g.core,
            (L.en
              ? 'Search the book for “' + escape(g.core) + '”'
              : H('在全书中查找「' + escape(g.core) + '」')) + drawIcon('next', 14),
          ) +
          (other
            ? '<p class="folioNote otherGroup">' +
              T('同一颗恒星 HIP 21273 在清代星表列作“天节二”。') +
              '</p>' +
              button('otherStar', other.n, T('另查天节') + drawIcon('next', 14))
            : '')
        )
      }
      if (items.every((r) => r[0] === 'related'))
        html +=
          '<div class="folioNote">' +
          (name === '内平'
            ? T('卷四十写作“内屏四星”。这里仅列位置和职掌相合的一段，另有同名的太微垣内屏。')
            : T('卷一及垣图写作“阳守”。以下按这一名称列出供参读。')) +
          '</div>'
      const parts = Object.keys(types).filter((t) => items.some((x) => x[0] === t))
      const selected = items.filter((item) => state.kind === 'all' || item[0] === state.kind)
      const weight = (r) => {
        const [why, a] = r
        if (volumeOf(a) === 1 && textAt(a).includes(g.core + '掌')) return -2
        if (volumeOf(a) === 1 && textAt(a).includes(g.core + '为')) return -1
        if (why === 'group' || why === 'related') return P[a][0] === 'diagram' ? 8 : 6
        if (why === 'figure') return 5
        if (why === 'title') return 0
        if (volumeOf(a) <= 2) return 1
        if (why === 'degree') return 2
        if (why === 'poem') return 3
        return 4
      }
      if (state.kind === 'all') selected.sort((a, b) => weight(a) - weight(b) || a[1] - b[1])
      if (parts.length > 1) {
        html +=
          '<div class="chips relationTabs">' +
          ['all', ...parts]
            .map((k) =>
              button(
                'kind',
                k,
                (types[k] || T('全部')) +
                  ' ' +
                  (k === 'all' ? items.length : items.filter((r) => r[0] === k).length),
                'readerChip',
                pressed(k === state.kind),
              ),
            )
            .join('') +
          '</div>'
      }
      const first = selected[0]
      if (!R && first && state.kind === 'all') {
        const [why, a, b, term] = first
        let raw = P.slice(a, b)
          .map((p) => p[1])
          .join('')
        const q = raw
          .split(/(?<=[。；！？])/u)
          .filter((s) => s.includes(term) && s.length <= 106)
          .sort((x, y) => Number(y.includes(term + '掌')) - Number(x.includes(term + '掌')))[0]
        if (
          P[a][0] !== 'diagram' &&
          why !== 'related' &&
          q &&
          q.length >= 8 &&
          raw.length > q.length + 50 &&
          why !== 'group'
        ) {
          html += `<div class="folioQuote"><p lang="${langOfBook()}">${highlighted(q, term)}</p><div><span>${escape(volumeText(a))}</span>${context(a)}</div></div>`
          selected.shift()
        }
      }
      html += selected
        .slice(0, state.limit)
        .map(([cat, a, b, t]) => {
          const label =
            cat === 'group'
              ? L.en
                ? 'Group name · ' + t
                : H('合称「' + t + '」')
              : t !== g.core && !t.startsWith(g.core) && !degreeAt.has(a)
                ? L.en
                  ? 'Listed under ' + t
                  : H('见「' + t + '」')
                : ''
          return card(a, b, t, types[cat], label)
        })
        .join('')
      return html + more(selected.length)
    }
    const gridCells = [1, 2, 3, 4, 8, 12, 16, 15, 14, 13, 9, 5]
    const positions = [
      T('左上'),
      T('上方偏左'),
      T('上方偏右'),
      T('右上'),
      T('右侧偏上'),
      T('右侧偏下'),
      T('右下'),
      T('下方偏右'),
      T('下方偏左'),
      T('左下'),
      T('左侧偏下'),
      T('左侧偏上'),
    ]
    function matchCell(id, key) {
      const q = norm(key || '')
      return Math.max(
        0,
        charts[id].parts.slice(1).findIndex((s) => norm(s).includes(q)),
      )
    }
    function plateLink(i, key = '', full = false, tag = '') {
      const id = charts.findIndex((row) => row.i === i),
        parts = charts[id].parts,
        n = matchCell(id, key)
      const marked = full && state.hit && state.hit[0] === i
      const sample =
        key && norm(parts[n + 1]).includes(norm(key))
          ? highlighted(parts[n + 1], key)
          : T('三垣主事图 · 十二格')
      return `<div class="plateLink${marked ? ' marked' : ''}" data-p="${i + 1}"><div><div class="folioMeta">${escape(tag || volumeTitle(1))}　·　P${i + 1}</div><h3>${escape(L.en ? L.chartTitle(id) : H(parts[0]))}</h3><p>${sample}</p></div>${button('plate', id + ',' + n, drawIcon('grid') + T('读图'))}</div>`
    }
    function platesView() {
      const { plate, cell } = state,
        field = original(state.field),
        parts = charts[plate].parts
      const q = norm(field)
      const names = parts.slice(1).map((s) => s.split('、'))
      const related = names[cell]
        .map((w) => {
          const linked = atlas.groups.filter((g) =>
            entries(g).some(([kind, i, , word]) => i === charts[plate].i && w === word),
          )
          const g = linked.length === 1 ? linked[0] : atlas.byName.get(w)
          const label = L.en
            ? `<span lang="zh-Hans">${highlighted(w, field)}</span> ${escape(L.chartName(w))}`
            : highlighted(w, field)
          return g ? button('otherStar', g.n, label, 'plateStar') : `<span>${label}</span>`
        })
        .join('')
      const buttons = names
        .map((row, i) => {
          const hit = q && norm(row.join('')).includes(q)
          const grid = gridCells[i]
          return button(
            'cell',
            i,
            row
              .map((w) => '<span lang="' + langOfBook() + '">' + highlighted(w, field) + '</span>')
              .join('') +
              '<small>' +
              L.textCount(row.length, '项', 'name') +
              '</small>',

            'palaceCell' + (hit ? ' found' : ''),
            pressed(i === cell) +
              ` aria-label="${positions[i]} · ${escape(row.map(L.chartName).join(L.en ? ', ' : '、'))}" style="grid-column:${1 + ((grid - 1) % 4)};grid-row:${Math.ceil(grid / 4)}"`,
          )
        })
        .join('')
      const back = prior
        ? '<div class="folioRoute">' +
          button(
            'back',
            0,
            drawIcon('prior', 14) + backLabel(vals[prior.state.tab]),
            'readLink returnRead',
          ) +
          '</div>'
        : ''
      const info =
        q && !names.some((a) => norm(a.join('')).includes(q))
          ? noMatch(T('本图未找到这个星名。'))
          : ''
      const mini = `<div class="cellReadout"><div class="folioMeta">${positions[cell]} · ${L.textCount(names[cell].length, '项', 'name')}</div><div class="cellNames">${related}</div></div>`
      return (
        back +
        head(
          L.en ? L.chartTitle(plate) : H(parts[0].slice(0, 7)),
          L.en
            ? 'Vol. 1 · Three Enclosures · ' + parts[0]
            : H('卷一　·　三垣主事图　·　' + parts[0].slice(8, -1)),
          counter('movePlate', plate, charts.length, T('垣图')),
        ) +
        '<div class="folioNote">' +
        (R
          ? 'Each of the twelve outer cells lists names from the book. Choose a cell to see them in English and Chinese. Follow an underlined name to read about it in Cilin.'
          : T('选择一格可看全部名目。点带下划线的星名可查阅词林。')) +
        '</div>' +
        info +
        `<div class="palaceGrid">${buttons}<div class="palaceCore"><div class="plateSeal" lang="${langOfBook()}">${parts[0].slice(0, 2)}<br>${parts[0].slice(4, 6)}</div>${mini}</div></div><div class="belowGrid">${mini}</div>`
      )
    }

    function degreesView() {
      const [m, n, title, records] = D[state.d]
      const notes = records.find((t) => t[0] === 47 && m === '胃' && n === 1)
        ? T('原题作“胃初度”，下接胃二度。')
        : ''
      let html =
        (prior
          ? '<div class="folioRoute">' +
            button('back', 0, drawIcon('prior', 14) + T('返回星官'), 'readLink returnRead') +
            '</div>'
          : '') +
        head(
          L.degree(D[state.d]),
          (L.en ? '28 lunar mansions · ' + title + ' · ' : H('二十八宿　·　' + m + '宿　·　')) +
            L.textCount(records.length, '篇', 'entry', 'entries'),
          counter('step', state.d, D.length, T('度位')),
        )
      const choices = D.map((x, i) => [i, x]).filter(([, r]) => r[0] === m)
      html +=
        '<div class="chips degreeNav">' +
        choices
          .map(([i, r]) =>
            button(
              'slot',
              i,
              L.en ? L.degree(r, true) : H(r[2].slice(1)),
              'readerChip',
              pressed(i === state.d),
            ),
          )
          .join('') +
        '</div>'
      const aliases = records.map(([v]) => [v, L.volume(v, 'series')])
      html += `<div class="folioSort"><span>${T('按图说查阅')}</span>${choose('series', T('选择图说'), option(-1, T('全部篇目'), state.series === -1) + aliases.map(([v, x]) => option(v, x + ' · ' + brief(v), state.series === v)).join(''))}</div>`
      if (notes) html += '<div class="folioNote">' + notes + '</div>'
      if (R) {
        const ids = R.forDegree(state.d, state.series)
        if (ids.length) html += noteBox(ids)
        else if (state.series !== -1)
          html +=
            '<div class="folioNote">The note below explains the heading in this volume. Choose <b>All volumes</b> to see a selected line from the same degree in another volume.</div>'
      }
      return (
        html +
        records
          .filter(([v]) => state.series < 0 || state.series === v)
          .map(([v, a, b]) => card(a, b, ''))
          .join('')
      )
    }
    function poemView() {
      const term = original(state.field),
        q = norm(term)
      const source = state.poem === -1 ? B.poems : poemsByVolume.get(state.poem)
      const items = !q
        ? source
        : source.filter(
            ([a, b, n]) =>
              norm(n).includes(q) ||
              norm(
                P.slice(a, b)
                  .map((r) => r[1])
                  .join(''),
              ).includes(q),
          )
      let html = head(
        state.poem === -1 ? T('全部诗诀') : brief(state.poem),
        [
          state.poem === -1 ? T('诗诀') : chapter(state.poem),
          (L.en ? '' : '共 ') + L.textCount(items.length, '组', 'set'),
        ].join(' · '),
      )
      if (!items.length)
        return (
          html +
          noMatch(T('本栏未找到相符的诗诀。')) +
          (state.poem !== -1 ? button('allPoems', 0, T('查全部诗诀') + drawIcon('next')) : '')
        )
      if (R && !q) html += noteBox(R.forVerse(state.poem === -1 ? 3 : state.poem))
      html += items
        .slice(0, state.limit)
        .map(([a, b, title]) => card(a, b, term, P[a][0] === 'topic' ? '' : H(title)))
        .join('')
      return html + more(items.length)
    }
    function counter(cmd, now, total, noun) {
      const label = (n) => T(n) + (L.en ? ' ' + (noun === 'Diagrams' ? 'diagram' : noun) : noun)
      return `<div class="readPages">${button(cmd, -1, drawIcon('prior') + T('上一个'), 'readLink', `aria-label="${label('上一个')}" ${now <= 0 ? 'disabled' : ''}`)}<span class="meta">${now + 1} / ${total}</span>${button(cmd, 1, T('下一个') + drawIcon('next'), 'readLink', `aria-label="${label('下一个')}" ${now >= total - 1 ? 'disabled' : ''}`)}</div>`
    }
    function englishHit(r, term, place = ref(r)) {
      return button(
        'readNote',
        r.id,
        `<span>${escape(place)}</span>
        <p lang="zh-Hans">${highlighted(r.quote, term)}</p><div>${highlighted(r.text, term)}</div>
        ${r.comment ? '<small>' + highlighted(r.comment, term) + '</small>' : ''}`,
        'snippet englishHit',
      )
    }
    function shelfView() {
      const found = R.browse(state.shelf, state.field, original(state.field))
      const info = L.textCount(found.length, '', 'reading') + ' · ' + shelves[state.shelf]
      const back = prior
        ? button(
            'back',
            0,
            drawIcon('prior', 14) + backLabel(vals[prior.state.tab]),
            'readLink returnRead',
          )
        : button('tab', 'all', 'Full text' + drawIcon('next', 14))
      const intro =
        '<div class="folioNote">Choose a line to see it in context. Try a word like <b>silk</b>, a name like <b>Vega</b> or a passage number like <b>P11</b>.</div>'
      let html = head('English readings', info, back) + intro
      if (!state.field && state.shelf < 2) {
        const picks = [
          ['北斗', 'Big Dipper'],
          ['织女', 'Weaver Girl'],
          ['参宿', 'Orion’s Belt'],
        ]
        html +=
          '<div class="chips shelfExamples">' +
          picks
            .map(([name, label]) => {
              const g = atlas.lookup(name)
              const id = g && R.forStar(resolve(g))[0]
              return R.byId(id)
                ? button('readNote', id, label + drawIcon('next', 13), 'readerChip')
                : ''
            })
            .join('') +
          '</div>'
      }
      if (!found.length) {
        html += noMatch('No matching readings in this section.')
        if (state.shelf) html += button('pick', 0, 'Try all readings' + drawIcon('next', 14))
        return html
      }
      const exactPassage = /^p\s*\d+$/i.test(state.field.trim())
      for (const r of exactPassage ? found : found.slice(0, state.limit)) {
        const title = volumeTitle(volumeOf(r.i)) + ' · P' + (r.i + 1)
        html += englishHit(r, state.field, title)
      }
      return html + (exactPassage ? '' : more(found.length))
    }
    function results() {
      if (R && /^[a-z]/i.test(state.words) && !/^p\s*\d+$/i.test(state.words)) {
        const found = R.search(state.words),
          pages = Math.ceil(found.length / batch)
        const first = state.page * batch
        const bar = pages > 1 ? counter('page', state.page, pages, T('结果页')) : ''
        let html = head(
          '“' + state.words + '”',
          'English readings · ' + L.textCount(found.length, '条', 'result'),
          bar,
        )
        if (!found.length)
          return (
            html +
            noMatch(
              'No match in the English readings. Try “ladle” or “silk”, an asterism name, a Chinese phrase or a passage number such as P32.',
            )
          )
        for (const r of found.slice(first, first + batch)) html += englishHit(r, state.words)
        return html + bar
      }
      const hits = search(state.words)
      const pages = Math.ceil(hits.length / batch)
      const a = state.page * batch
      const bar = pages > 1 ? counter('page', state.page, pages, T('结果页')) : ''
      const title = L.en ? '“' + state.words + '”' : H('「' + state.words + '」')
      const label = L.en
        ? 'Full text · ' + L.textCount(hits.length, '条', 'result')
        : H('全书检索　·　' + hits.length + ' 条')
      let html = head(title, label, bar)
      if (!hits.length)
        return html + noMatch(T('没有匹配的段落。可试试更短的字句，或直接输入 P 加段号。'))
      for (const [i, j] of hits.slice(a, a + batch)) {
        if (P[i][0] === 'diagram') {
          html += plateLink(i, state.words)
          continue
        }
        const raw = P.slice(i, j)
          .map((r) => r[1])
          .join('')
        const term = state.words
        const pos = raw.indexOf(term)
        const start = pos < 0 ? 0 : Math.max(0, pos - 42)
        const end = pos < 0 ? raw.length : Math.min(raw.length, pos + term.length + 58)
        const s = (start ? '…' : '') + raw.slice(start, end) + (end < raw.length ? '…' : '')
        const r = R && R.byId(R.forRange(i, j, /^p\s*\d+$/i.test(term) ? '' : term)[0])
        html += button(
          'hit',
          i + ',' + j,
          `<span>${escape(volumeText(i))}　·　P${i + 1}</span><p lang="${langOfBook()}">${highlighted(s, term)}</p>${r ? '<div class="hitReading">' + escape(r.text) + '</div>' : ''}`,
          'snippet',
        )
      }
      return html + bar
    }
    function fullView() {
      if (browsing()) return shelfView()
      if (state.words) return results()
      const [, first, last] = V[state.v],
        title = volumeTitle(state.v)
      const pages = Math.ceil((last - first) / perPage),
        p = state.page
      const a = first + p * perPage,
        b = Math.min(Math.max(a + perPage, state.hit?.[1] || 0), last)
      const pageBar =
        () => `<div class="readPages">${button('page', -1, drawIcon('prior', 13) + T('上一页'), 'readLink', a === 0 ? 'disabled' : '')}
        ${choose('page', T('选择页数'), Array.from({ length: pages }, (_, n) => option(n, n + 1 + ' / ' + pages, n === p)).join(''))}
        ${button('page', 1, T('下一页') + drawIcon('next', 13), 'readLink', b === P.length ? 'disabled' : '')}</div>`
      const bookmark = load('bookmark', -1)
      const back = prior
        ? button(
            'back',
            0,
            drawIcon('prior', 14) +
              backLabel(
                R && prior.state.browse
                  ? 'English readings'
                  : prior.state.words
                    ? T('检索结果')
                    : vals[prior.state.tab],
              ),
            'readLink returnRead',
          )
        : ''
      const resume =
        volumeOf(bookmark) >= 0
          ? button(
              'resume',
              bookmark,
              drawIcon('book', 14) + (L.en ? 'Bookmark · P' : H('书签 · P')) + (bookmark + 1),
              'readLink resumeLink',
            )
          : ''
      const lead = `<div class="folioRoute">${back}<span>${resume}</span></div>`
      const anchor = state.hit?.[0] ?? a
      const pin = button(
        'pin',
        anchor,
        drawIcon('pin', 14) + (bookmark === anchor ? T('移除书签') : T('留书签')),
        'readLink',
      )
      return (
        lead +
        head(title, T('全书') + ' · P' + (a + 1) + ' – P' + b, pageBar()) +
        (R && !state.hit && p === 0 ? noteBox(R.forVolume(state.v)) : '') +
        `<div class="folioSort"><span>${T('点段号可标记阅读位置')}</span>${pin}</div><div class="fullBook">${passage(a, b, state.mark, true)}</div>${pageBar()}`
      )
    }

    function guide() {
      if (!L.en) return ''
      const intro = {
        stars: 'Explore Chinese asterisms and their stories in Cilin.',
        degrees: 'Compare passages about the same degree across different volumes.',
        poems: 'Browse the verses by volume or search within a collection.',
        plates: 'Explore the nine diagrams of the Three Enclosures.',
        all: 'Read the classical Chinese text by volume or search the whole book.',
      }
      return `<div class="guideBar">${R && !browsing() ? button('browse', 0, 'Browse English notes' + drawIcon('next', 13), 'readLink browseNotes') : ''}<details class="readingGuide">
        <summary><span>${drawIcon('book', 15)} How to read <i>Cilin</i></span>${drawIcon('down', 15)}</summary>
        <div class="guideBody">
          <p><i>Cilin</i> <span lang="zh-Hans">《词林》</span> is a collection of Chinese writings on the stars. Its authors looked up at the night sky and saw a world of officials, farmers, soldiers and artisans. These 60 volumes explore the roles they gave the stars in human affairs. The passages are in classical Chinese.</p>
          <h3>How the English readings work</h3>
          <p>Each reading pairs a line of Chinese with its meaning in English. A short note often explains an image, a pun or a belief of the time. Select <b>Read in context</b> to find the highlighted words in the original passage. Look for <b>Key terms in English</b> under other passages to see pronunciations and definitions.</p>
          <p>In <b>Full text</b>, try an English phrase such as <b>wooden ladle</b> to search the readings. The notes cover selected lines. The full book remains in classical Chinese.</p>
          <h3>Start with a pattern you know</h3>
          <p>An <b>asterism</b> is a named star pattern. In the Chinese sky, a single star can also have a role of its own. Try <b>Big Dipper</b>, <b>Bei Dou</b> or <span lang="zh-Hans">北斗</span>. All three lead to the Northern Dipper. Searching for a star such as <b>Polaris</b> brings up the pattern it belongs to.</p>
          <blockquote><span lang="zh-Hans">北斗掌生死之权</span>“The Northern Dipper holds the power of life and death.”</blockquote>
          <p>Here the writer gives the seven stars the authority of an official. This is the language of traditional astrology. Use <b>Read in context</b> to see how the passage continues.</p>
          <div class="guideLinks">${button('otherStar', atlas.lookup('北斗').n, 'Northern Dipper' + drawIcon('next', 14))}${button('example', 31, 'Read passage P32' + drawIcon('next', 14))}</div>
          <h3>Two more patterns to explore</h3>
          <p>Look for <span lang="zh-Hans">织女</span>, the Weaver Girl. In the chapter on the Ox mansion, she tends mulberry trees for the silkworms. In another passage, the three stars you may know as Orion’s Belt take on a military role. The writer plays on the name <i>Shen</i> <span lang="zh-Hans">参</span> to describe them as military advisers.</p>
          <div class="guideLinks">${button('example', 60, 'Weaver Girl · P61' + drawIcon('next', 14))}${button('example', 98, 'Orion’s Belt · P99' + drawIcon('next', 14))}</div>
          <h3>Words to look for</h3>
          <dl class="guideTerms">
            <dt><span lang="zh-Hans">垣</span> yuán</dt><dd>An enclosure. The Three Enclosures are the Purple Palace, the Supreme Palace and the Heavenly Market.</dd>
            <dt><span lang="zh-Hans">宿</span> xiù</dt><dd>A lunar mansion. A name such as <span lang="zh-Hans">参宿</span> can refer to a pattern of stars or to the stretch of sky it marks.</dd>
            <dt><span lang="zh-Hans">度</span> dù</dt><dd>A degree. Read <span lang="zh-Hans">初度</span> as the opening degree of a mansion.</dd>
            <dt><span lang="zh-Hans">躔</span> chán</dt><dd>To pass through or occupy a position in the sky. Look for a celestial body before this character and a location after it.</dd>
            <dt><span lang="zh-Hans">掌</span> zhǎng</dt><dd>To govern. This often introduces the duties assigned to a star, as in the Northern Dipper passage above.</dd>
          </dl>
          <h3>Find your way through the book</h3>
          <p>In a degree heading, <span lang="zh-Hans">怕</span> marks what the author considers unfavorable and <span lang="zh-Hans">喜</span> marks what the author favors. The five phases can stand for their associated planets. For example, <span lang="zh-Hans">火</span> is Fire, linked with Mars, and <span lang="zh-Hans">水</span> is Water, linked with Mercury. The notes give both names. These judgments describe traditional beliefs.</p>
          <dl>
            <dt>Degrees</dt><dd>The 28 lunar mansions divide the sky into unequal stretches. Search for <b>Well 18</b> or <b>Jing 18</b> to read about the eighteenth degree of the Well. The numbers follow the book’s headings.</dd>
            <dt>Verse</dt><dd>These verses helped readers remember the lore. Pick a volume or choose <b>All verse</b> to search across collections.</dd>
            <dt>Diagrams</dt><dd>Each diagram has twelve sections. Select one for a list of names in English and Chinese. Underlined names open asterism entries.</dd>
            <dt>Full text</dt><dd>Search for a Chinese phrase or enter an English star name to look up its Chinese asterism. To jump to a passage, enter its number, such as <b>P32</b>, and press Enter. Select a passage number to save your place on this device.</dd>
          </dl>
          <p class="guideHint">${intro[state.tab]}</p></div></details></div>`
    }
    function update(top = 0, replaceTools = true) {
      if (replaceTools) tools()
      reading.innerHTML =
        guide() +
        {
          stars: starView,
          degrees: degreesView,
          poems: poemView,
          plates: platesView,
          all: fullView,
        }[state.tab]()
      body.scrollTop = top
      if (state.hit && state.tab === 'all' && !state.words && !top) {
        const target =
          reading.querySelector('.guideFocus') ||
          reading.querySelector('.marked mark') ||
          reading.querySelector('.marked')
        if (target)
          body.scrollTop = Math.max(
            0,
            target.getBoundingClientRect().top -
              body.getBoundingClientRect().top -
              (target.classList.contains('guideFocus')
                ? (reading.querySelector('.folioRoute')?.offsetHeight || 0) + 11
                : Math.min(160, body.clientHeight * 0.35)),
          )
      }
    }
    const setTab = (tab) => {
      state = {
        ...state,
        tab,
        browse: false,
        kind: 'all',
        series: -1,
        limit: batch,
        page: 0,
        field: '',
        words: '',
        hit: null,
        mark: '',
      }
      prior = null
    }
    const toDegree = (i) => {
      const chosen = state.series
      state.d = i
      state.series = D[i][3].some(([v]) => v === chosen) ? chosen : -1
    }
    function pick(n) {
      if (browsing()) {
        state.shelf = n
        state.limit = batch
        update()
        return
      }
      switch (state.tab) {
        case 'stars':
          state.star = n
          state.kind = 'all'
          state.field = ''
          break
        case 'degrees':
          toDegree(n)
          state.field = ''
          break
        case 'poems':
          state.poem = n
          break
        case 'plates':
          state.plate = n
          state.cell = matchCell(n, original(state.field))
          break
        case 'all':
          state.browse = false
          state.v = n
          state.page = 0
          state.words = ''
          state.field = ''
          state.mark = ''
          state.hit = null
          prior = null
          break
      }
      state.limit = batch
      update()
    }
    function jump(i, end = i + 1, readingId = null) {
      if (volumeOf(i) < 0) return
      if (
        !prior ||
        browsing() ||
        state.words ||
        state.tab !== 'all' ||
        (readingId != null && state.focusId !== readingId)
      )
        prior = {
          state: { ...state },
          top: body.scrollTop,
          offset: list.scrollTop,
          previous: prior,
        }
      const v = volumeOf(i)
      const key =
        state.tab === 'stars'
          ? entries(atlas.groups[state.star]).find((r) => r[1] === i)?.[3]
          : state.tab === 'poems'
            ? original(state.field)
            : state.words
      const implicit = R && R.forRange(i, i + 1, /^p\s*\d+$/i.test(key) ? '' : key || '')[0]
      const focus = R && R.byId(readingId ?? implicit)
      state = {
        ...state,
        tab: 'all',
        browse: false,
        v,
        page: Math.floor((i - V[v][1]) / perPage),
        hit: [i, end],
        focusId: focus?.id ?? null,
        mark: focus?.quote || key || '',
        words: '',
        field: '',
      }
      update()
    }
    function query(s) {
      clearTimeout(timer)
      state.field = s
      if (browsing()) {
        state.limit = batch
        update(0, false)
        return
      }
      if (state.tab === 'stars' || state.tab === 'degrees') {
        aside.classList.toggle('filtering', Boolean(s))
        renderList()
        return
      }
      if (state.tab === 'plates') state.cell = matchCell(state.plate, original(s))
      if (state.tab === 'all') {
        state.browse = false
        state.words = original(s)
        state.hit = null
        state.mark = ''
        state.page = 0
        prior = null
        renderList(false)
        if (R) {
          const menu = $('.readerTools [data-choose="pick"]')
          if (state.words) {
            if (!menu.querySelector('option:disabled'))
              menu.insertAdjacentHTML(
                'afterbegin',
                '<option value="" disabled>All volumes</option>',
              )
            menu.value = ''
          } else {
            menu.querySelector('option:disabled')?.remove()
            menu.value = String(state.v)
          }
        }
      }
      state.limit = batch
      update(0, false)
    }
    function action(cmd, arg) {
      clearTimeout(timer)
      const n = Number(arg)
      switch (cmd) {
        case 'browse': {
          if (!R || browsing()) return
          prior = {
            state: { ...state },
            top: body.scrollTop,
            offset: list.scrollTop,
            previous: prior,
          }
          state = {
            ...state,
            tab: 'all',
            browse: true,
            shelf: 0,
            hit: null,
            mark: '',
            words: '',
            field: '',
            page: 0,
            limit: batch,
          }
          break
        }
        case 'readingId': {
          if (!R || !R.byId(n)) return
          const y = body.scrollTop
          state.readingId = n
          update(y, false)
          reading.querySelector('[data-choose="readingId"]')?.focus({ preventScroll: true })
          return
        }
        case 'findLine': {
          const row = reading.querySelector('.marked mark') || reading.querySelector('.marked')
          if (row)
            body.scrollTop +=
              row.getBoundingClientRect().top -
              body.getBoundingClientRect().top -
              Math.min(body.clientHeight * 0.26, 115)
          return
        }
        case 'readNote': {
          const r = R && R.byId(n)
          if (r) jump(r.i, r.i + 1, r.id)
          return
        }
        case 'example': {
          const term = { 31: '北斗掌生死之权', 60: '织女力桑', 98: '参赞军机' }[n] || ''
          const id = R && R.forRange(n, n + 1, term)[0]
          if (Number.isInteger(id)) {
            jump(n, n + 1, id)
            return
          }
          jump(n, n + 1)
          state.mark = term
          update()
          return
        }
        case 'tab':
          setTab(arg)
          break
        case 'font': {
          const next = M.clamp(size + n, 15, 27),
            ratio = body.scrollTop / body.scrollHeight
          size = next
          save('size', size)
          el.style.setProperty('--bookSize', size + 'px')
          body.scrollTop = ratio * body.scrollHeight
          return
        }
        case 'pick':
          pick(n)
          return
        case 'plate': {
          const [id, focus] = arg.split(',').map(Number)
          prior = {
            state: { ...state },
            top: body.scrollTop,
            offset: list.scrollTop,
            previous: prior,
          }
          state = {
            ...state,
            tab: 'plates',
            plate: id,
            cell: focus,
            field: '',
            words: '',
            mark: '',
            hit: null,
          }
          break
        }
        case 'movePlate':
          pick(M.clamp(state.plate + n, 0, charts.length - 1))
          return
        case 'cell': {
          state.cell = n
          const offset = body.scrollTop
          update(offset, false)
          $('.palaceGrid [aria-pressed=true]')?.focus({ preventScroll: true })
          return
        }
        case 'otherStar': {
          prior = {
            state: { ...state },
            top: body.scrollTop,
            offset: list.scrollTop,
            previous: prior,
          }
          state = {
            ...state,
            tab: 'stars',
            browse: false,
            star: n,
            field: '',
            words: '',
            mark: '',
            hit: null,
            kind: 'all',
            limit: batch,
          }
          break
        }
        case 'word':
          setTab('all')
          state.field = state.words = arg
          break
        case 'kind':
          state.kind = arg
          state.limit = batch
          break
        case 'slot':
          toDegree(n)
          state.field = ''
          break
        case 'step':
          toDegree(M.clamp(state.d + n, 0, D.length - 1))
          state.field = ''
          break
        case 'series':
          state.series = n
          break
        case 'degree': {
          prior = {
            state: { ...state },
            top: body.scrollTop,
            offset: list.scrollTop,
            previous: prior,
          }
          state = { ...state, tab: 'degrees', field: '', d: degreeAt.get(n), series: volumeOf(n) }
          break
        }
        case 'hit': {
          const [i, j] = arg.split(',').map(Number)
          jump(i, j)
          return
        }
        case 'pin': {
          const offset = body.scrollTop
          save('bookmark', load('bookmark', -1) === n ? -1 : n)
          update(offset, false)
          body.scrollTop = offset
          return
        }
        case 'resume':
        case 'context':
          jump(n)
          return
        case 'back': {
          if (!prior) return
          const prev = prior
          state = prev.state
          prior = prev.previous || null
          update(prev.top)
          list.scrollTop = prev.offset
          return
        }
        case 'allPoems':
          state.poem = -1
          state.limit = batch
          break
        case 'more': {
          const offset = body.scrollTop
          state.limit += batch
          update(offset, false)
          return
        }
        case 'page': {
          state.hit = null
          state.mark = ''
          if (state.words) {
            state.page = M.clamp(
              state.page + n,
              0,
              Math.max(
                0,
                Math.ceil(
                  (R && /^[a-z]/i.test(state.words) && !/^p\s*\d+$/i.test(state.words)
                    ? R.search(state.words)
                    : search(state.words)
                  ).length / batch,
                ) - 1,
              ),
            )
            break
          }
          let v = state.v,
            p = state.page + n
          if (p < 0 && v > 0) {
            v--
            p = Math.floor((V[v][2] - V[v][1] - 1) / perPage)
          }
          if (V[v][1] + p * perPage >= V[v][2] && v < V.length - 1) {
            v++
            p = 0
          }
          state.v = v
          state.page = Math.max(0, p)
          break
        }
        default:
          return
      }
      update()
    }
    el.addEventListener('click', (e) => {
      const node = e.target.closest('[data-read]')
      if (node) {
        e.preventDefault()
        action(node.dataset.read, node.dataset.value)
      } else if (!aside.contains(e.target)) aside.classList.remove('filtering')
    })
    el.addEventListener('change', (e) => {
      const { choose } = e.target.dataset
      if (!choose) return
      if (choose === 'page') {
        state.hit = null
        state.mark = ''
        state.page = +e.target.value
        update()
        return
      }
      action(choose, e.target.value)
    })
    el.addEventListener('input', (e) => {
      if (!e.target.matches('input[type=search]') || e.isComposing) return
      const s = e.target.value
      clearTimeout(timer)
      if (state.tab === 'all' || state.tab === 'poems' || state.tab === 'plates')
        timer = setTimeout(() => {
          if (el.isConnected) query(s)
        }, 100)
      else query(s)
    })
    el.addEventListener('keydown', (e) => {
      if (e.isComposing) return
      if (e.key === 'Escape' && prior) {
        e.preventDefault()
        e.stopPropagation()
        action('back')
        return
      }
      if (!e.target.matches('input[type=search]')) return
      if (e.key === 'Escape' && e.target.value) {
        e.preventDefault()
        e.stopPropagation()
        e.target.value = ''
        query('')
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        query(e.target.value)
        if (state.tab === 'stars' || state.tab === 'degrees') {
          const rows = catalog(),
            q = norm(state.field)
          const token = L.key(state.field),
            term = original(state.field)
          const entry =
            rows.find((r) => L.key(r[1]) === token) ||
            (state.tab === 'stars' &&
              (rows.find((r) => L.key(atlas.groups[r[0]].name) === token) ||
                rows.find((r) => L.groupKeys(atlas.groups[r[0]]).includes(token)) ||
                rows.find((r) => atlas.groups[r[0]].core === term))) ||
            rows[0]
          if (entry) pick(entry[0])
        } else if (state.tab === 'all' && /^p\s*\d+$/i.test(state.words)) {
          const row = search(state.words)[0]
          if (row) jump(...row)
        }
      }
    })
    refreshers.set(root, () => {
      if (!el.isConnected) return
      clearTimeout(timer)
      const observing = Boolean($('.observingNote[open]'))
      open(root, initial, atlas, {
        state,
        prior,
        top: body.scrollTop,
        offset: list.scrollTop,
        observing,
      })
    })
    update(restore?.top ?? 0)
    if (restore?.observing && $('.observingNote')) $('.observingNote').open = true
    if (restore?.offset != null) list.scrollTop = restore.offset
  }
  X.Reader = Object.freeze({
    open,
    refresh,
    resolve,
    entries,
    search,
    volumeOf,
    observingPosition,
    updateObservation,
  })
})(globalThis.XH)
