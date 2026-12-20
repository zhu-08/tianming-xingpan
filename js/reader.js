/*! 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。 */
/* Cross references, volume navigation and full-text lookup are all local. */
;((X) => {
  'use strict'
  const { normal, keyFor, shortName } = X.Astro
  const { index, entries, poems, volumes, degrees } = X.library
  const {
    officers,
    bookKeys,
    lodgeBook: { byMansion, sets },
  } = index
  const aliases = { '御女(星宿)': '御女', 顿顽: '颉颃', '𫓧锧': '铁锧' }
  const canonical = new Set([
    ...Object.keys(officers),
    ...Object.values(byMansion).flatMap((o) => Object.keys(o).map((k) => aliases[k] || k)),
  ])
  const keys = [...canonical]
  const mOrder = Object.keys(degrees)
  const poemSections = { 3: '父基', 4: '母道', 49: '命宫' }
  const e = (s) =>
    String(s ?? '').replace(
      /[<>&"']/g,
      (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c],
    )
  function resolve(g) {
    if (typeof g === 'string') g = { name: g }
    const { name, region = '' } = g,
      base = shortName(name)
    for (const k of [aliases[name], name, keyFor(name), bookKeys[region[0]]?.[name], base]) {
      if (k && canonical.has(k)) return k
    }
    const matches = keys.filter((n) => shortName(n) === base)
    return matches.find((n) => region && n.includes(region)) || (matches.length === 1 ? matches[0] : name)
  }
  const refMap = new Map()
  for (const [m, map] of Object.entries(byMansion)) {
    for (const [original, rows] of Object.entries(map)) {
      const name = aliases[original] || original
      if (!refMap.has(name)) refMap.set(name, [])
      for (const [degree, offset, volume, section] of rows) {
        refMap.get(name).push({ m, degree, offset, volume, section, title: sets[section] })
      }
    }
  }
  const poetry = new Map()
  for (const p of poems)
    for (const key of p.keys) {
      if (!poetry.has(key)) poetry.set(key, [])
      poetry.get(key).push(p)
    }
  function refs(g) {
    if (typeof g === 'string') g = { name: g }
    const key = resolve(g)
    const row = officers[key] || {}
    const attached = poemsFor(key, g.name)
    return {
      name: g.name,
      key,
      texts: row.texts || [],
      degrees: row.degrees || [],
      related: refMap.get(key) || [],
      poems: attached,
    }
  }
  function poemsFor(key, name) {
    const found = poetry.get(key) || []
    if (name === key || !poetry.has(name)) return found
    const matches = poetry
      .get(name)
      .filter(
        (p) => !p.keys.some((q) => canonical.has(q) && shortName(q) === shortName(key) && q !== key),
      )
    return [...new Set([...found, ...matches])].sort((a, b) => a.id.localeCompare(b.id))
  }
  const plain = (s) =>
    s
      .toLowerCase()
      .replaceAll('瑤', '摇')
      .replaceAll('搖', '摇')
      .replaceAll('瑶光', '摇光')
      .replaceAll('鬥', '斗')
      .replaceAll('內', '内')
      .replaceAll('軒', '轩')
      .replaceAll('轅', '辕')
      .replaceAll('參', '参')
      .replaceAll('張', '张')
      .replaceAll('畢', '毕')
      .replaceAll('羅', '罗')
      .replaceAll('聽', '听')
  const byId = new Map(),
    rows = []
  const chapters = volumes.map((volume, n) => {
    const list = []
    for (const section of volume.sections)
      section.paragraphs.forEach((text, i) => {
        const id = section.start + i
        const row = { v: n, i: list.length, id, text, fold: plain(text) }
        list.push(row)
        rows.push(row)
        byId.set(id, row)
      })
    return { ...volume, rows: list }
  })
  function query(raw) {
    const q = plain(raw.trim())
    if (!q) return []
    if (/^p\d+$/.test(q)) return [byId.get(Number(q.slice(1)))].filter(Boolean)
    return rows.filter((p) => p.fold.includes(q))
  }
  function highlight(s, q) {
    if (!q) return e(s)
    const word = plain(q),
      value = plain(s)
    let cursor = 0,
      out = '',
      next
    while ((next = value.indexOf(word, cursor)) !== -1) {
      out += e(s.slice(cursor, next)) + '<mark>' + e(s.slice(next, next + q.length)) + '</mark>'
      cursor = next + q.length
    }
    return out + e(s.slice(cursor))
  }
  const pg = 50
  function snippet(row, q) {
    if (row.text.length < 180) return highlight(row.text, q)
    const start = Math.max(0, row.fold.indexOf(plain(q)) - 56)
    const end = start + Math.max(148, q.length + 90)
    return (
      (start ? '…' : '') + highlight(row.text.slice(start, end), q) + (end < row.text.length ? '…' : '')
    )
  }
  const circleName = (m, d) => m + '宿 · ' + d
  const textBlock = (title, pars) =>
    `<article class="classic"><h3>${e(title)}</h3>${pars.map((t) => `<p>${e(t)}</p>`).join('')}</article>`
  const choose = (k, value, label, cls = 'readerChip', on = false) =>
    `<button type="button" class="${cls}" data-read="${k}" data-value="${e(value)}" aria-pressed="${on}">${label}</button>`
  const drop = (id, items, value, title) =>
    `<label class="selectWrap"><select aria-label="${title}" data-select="${id}">${items.map(([k, l]) => `<option value="${e(k)}" ${String(k) === String(value) ? 'selected' : ''}>${e(l)}</option>`).join('')}</select>${X.icon('down', 15)}</label>`
  const heading = (word, caption, tools = '') =>
    `<div class="readTitle"><div><h2>${e(word)}</h2>${caption ? `<p class="desc">${e(caption)}</p>` : ''}</div>${tools}</div>`
  const nothing = (s) => `<p class="noHits">${e(s)}</p>`
  const goText = (word) => choose('search', word, X.icon('search', 14) + ' 检索「' + e(word) + '」')
  function verse(p, q = '') {
    const word = Number(p.word?.match(/\d+/)?.[0])
    const destination = byId.has(word)
      ? choose('passage', word, '阅上下文 ' + X.icon('next', 13), 'readLink')
      : ''
    const variant = (p.excel && p.excel !== p.text) || p.note
    return `<article class="classic verse"><div class="between"><h3>${poemSections[p.volume]} · ${e(p.name)}</h3>${destination}</div><p>${highlight(p.text, q)}</p>
   ${variant ? `<details><summary>异文与校记</summary>${p.excel && p.excel !== p.text ? `<p>${e(p.excel)}</p>` : ''}${p.note ? `<p>${e(p.note)}</p>` : ''}</details>` : ''}</article>`
  }
  function open(root, group = null, atlas = X.Astro.makeAtlas('naoc')) {
    let state = {
      tab: 'officer',
      officer: group?.name || atlas.lookup('北斗').name,
      m: mOrder[0],
      degree: degrees[mOrder[0]][0][0],
      set: -1,
      v: 0,
      part: 0,
      vol: 'all',
      q: '',
      resultPage: 0,
      poemPage: 0,
      passage: null,
      focusQ: '',
      filter: '',
    }
    const tabs = { officer: '星官', degree: '逐度图说', poem: '诗诀', text: '全书' }
    const stack = []
    const initial = new Map(atlas.groups.map((g) => [g.name, g]))
    const known = new Set(atlas.groups.map(resolve))
    const list = [
      ...atlas.groups,
      ...keys.filter((k) => !known.has(k) && !initial.has(k)).map((name) => ({ name, region: '词林' })),
    ]
    const allKeys = new Map(list.map((g) => [g.name, g]))
    const termGroups = list.map((g) => ({
      g,
      terms: [normal(g.name), normal(resolve(g)), ...(g.terms || [])],
    }))
    const local = (s, n = root) => n.querySelector(s)
    const buttons = (s, n = root) => [...n.querySelectorAll(s)]
    let searchTimer = 0
    const rootClass = 'reader' + (group ? ' embedded' : '')
    const findGroup = (k) => initial.get(k) || atlas.groups.find((g) => resolve(g) === k)
    function locate(g) {
      if (!g) return ''
      return `<button class="ghost" data-act="group" data-arg="${g.n}">${X.icon('target', 16)}星图定位</button>`
    }
    function outline() {
      const sub = local('.readList')
      const k = normal(state.filter.trim())
      if (state.tab === 'officer') {
        const filtered = termGroups
          .filter((t) => !k || t.terms.some((x) => x.includes(k)))
          .sort((a, b) => Number(b.terms.includes(k)) - Number(a.terms.includes(k)))
        sub.innerHTML =
          filtered
            .map(({ g }) =>
              choose(
                'officer',
                g.name,
                `<span>${e(g.name)}</span><small>${e(g.region)}</small>`,
                'readRow',
                g.name === state.officer,
              ),
            )
            .join('') || nothing('没有相符星官')
      }
      if (state.tab === 'degree') {
        sub.innerHTML = `<div class="mansionList">${mOrder.map((m) => choose('mansion', m, m + '宿', 'readerChip', m === state.m)).join('')}</div>`
      }
      if (state.tab === 'poem') {
        sub.innerHTML = [['all', '全部诗诀'], ...Object.entries(poemSections)]
          .map(([k, v]) =>
            choose(
              'poemVol',
              k,
              `<span>${v}</span><small>${k === 'all' ? poems.length : poems.filter((p) => p.volume === +k).length} 首</small>`,
              'readRow',
              k === String(state.vol),
            ),
          )
          .join('')
      }
      if (state.tab === 'text')
        sub.innerHTML = volumes
          .map((v, i) => choose('chapter', i, e(v.title), 'readRow', state.v === i && !state.q))
          .join('')
      if (!k) {
        const active = local('[aria-pressed=true]', sub)
        if (active) sub.scrollTop = Math.max(0, active.offsetTop - sub.clientHeight * 0.3)
      }
    }
    function officer() {
      const g = allKeys.get(state.officer) || { name: state.officer }
      const r = refs(g)
      const title = heading(
        g.name,
        [
          g.region && g.region !== '词林' ? g.region : '',
          g.name !== r.key ? '同查「' + r.key + '」' : '',
          r.poems.length ? r.poems.length + ' 首诗诀' : '',
          r.related.length ? r.related.length + ' 处图说' : '',
        ]
          .filter(Boolean)
          .join('　'),
        locate(findGroup(g.name)),
      )
      let html = r.texts.map((t) => textBlock(t.title, t.paragraphs)).join('')
      if (r.degrees.length)
        html += `<div class="readBlock"><h4>所躔宿度</h4><div class="chips">${r.degrees.map(([m, d]) => choose('degree', m + '|' + d, circleName(m, d))).join('')}</div></div>`
      if (r.related.length) {
        const byTitle = new Map()
        for (const t of r.related) {
          if (!byTitle.has(t.title)) byTitle.set(t.title, [])
          byTitle.get(t.title).push(t)
        }
        html += `<div class="readBlock"><h4>相关图说</h4>${[...byTitle].map(([name, items]) => `<div class="relation"><span>${name}</span><div class="chips">${items.map((t) => choose('degree', [t.m, t.degree, t.offset].join('|'), t.m + t.degree)).join('')}</div></div>`).join('')}</div>`
      }
      if (r.poems.length) {
        html += '<div class="readBlock"><h4>诗诀</h4>' + r.poems.map((p) => verse(p)).join('') + '</div>'
      }
      return (
        title +
        (html || '<p class="callout">没有与此星官直接对应的条目。可在全书中检索星名和相关字句。</p>') +
        '<div class="readBlock">' +
        goText(shortName(g.name)) +
        '</div>'
      )
    }
    function degreePage() {
      const { m, degree: d, set } = state
      const choices = Object.keys(entries[m])
      const seq = entries[m][d],
        info = degrees[m].find((r) => r[0] === d)
      const links = info?.[2]?.map((k) => bookKeys[m]?.[k] || k) || []
      const list = choices.map((k) => choose('degree', m + '|' + k, k, 'readerChip', k === d)).join('')
      const nav = `<div class="degreeNav"><div class="chips">${list}</div><div class="chips sets">${choose('set', -1, '全部', 'readerChip', set === -1)}${seq.map((t, j) => choose('set', j, t.title.replace('图说', ''), 'readerChip', j === set)).join('')}</div></div>`
      const jump = links
        .map((k) =>
          choose('officer', findGroup(k)?.name || k, e(k) + ' ' + X.icon('next', 13), 'readLink'),
        )
        .join('')
      const blocks = seq
        .filter((_, i) => set === -1 || set === i)
        .map((t) => textBlock(t.title, t.paragraphs))
        .join('')
      return heading(circleName(m, d), info?.[1] || '', `<div class="chips">${jump}</div>`) + nav + blocks
    }
    function pager(i, n, k, desc = '') {
      const count = Math.max(1, Math.ceil(n / pg))
      if (count <= 1 && !desc) return ''
      return `<div class="readPages">${i ? choose(k, i - 1, X.icon('prior', 15) + ' 上页') : ''}<span class="meta">${e(desc)} ${count > 1 ? i + 1 + ' / ' + count : ''}</span>${i + 1 < count ? choose(k, i + 1, '下页 ' + X.icon('next', 15)) : ''}</div>`
    }
    function poemPage() {
      const { vol, poemPage: i, q } = state,
        v = plain(q)
      const data = poems.filter(
        (p) =>
          (vol === 'all' || p.volume === Number(vol)) &&
          (!v || plain([p.name, p.text, p.house, ...p.keys].join(' ')).includes(v)),
      )
      const nav = pager(i, data.length, 'poemPage')
      return (
        heading(vol === 'all' ? '诗诀' : poemSections[vol] + '诗诀', data.length + ' 首', nav) +
        (data
          .slice(i * pg, (i + 1) * pg)
          .map((r) => verse(r, q))
          .join('') || nothing('没有找到相符诗诀')) +
        nav
      )
    }
    function volumePage() {
      const { q, v, part, passage, focusQ } = state
      if (q) {
        const hits = query(q),
          i = state.resultPage
        const nav = pager(i, hits.length, 'resultPage')
        return (
          heading('检索「' + q + '」', hits.length + ' 段', nav) +
          (hits
            .slice(i * pg, (i + 1) * pg)
            .map((row) =>
              choose(
                'passage',
                row.id,
                `<span>${e(chapters[row.v].title)} · P${row.id}</span><p>${snippet(row, q)}</p>`,
                'snippet',
              ),
            )
            .join('') || nothing('未找到相符字句')) +
          nav
        )
      }
      const chapter = chapters[v],
        slice = chapter.rows.slice(part * pg, (part + 1) * pg)
      const nav = pager(part, chapter.rows.length, 'part')
      const html = slice
        .map(({ text, id }) =>
          text
            ? `<p class="lineText${id === passage ? ' marked' : ''}" id="para-${id}"><small>${id}</small><span>${highlight(text, focusQ)}</span></p>`
            : `<div id="para-${id}" class="lineBreak"></div>`,
        )
        .join('')
      return (
        heading(chapter.title, chapter.rows.length + ' 段', nav) +
        `<article class="fullBook">${html}</article>${nav}<div class="between">
     ${v ? choose('chapter', v - 1, '上一卷') : ''}<span></span>${v < chapters.length - 1 ? choose('chapter', v + 1, '下一卷') : ''}</div>`
      )
    }

    function renderArticle() {
      const el = local('.readBody')
      el.innerHTML =
        '<div class="reading">' +
        { officer, degree: degreePage, text: volumePage, poem: poemPage }[state.tab]() +
        '</div>'
      el.scrollTop = 0
      if (state.tab === 'text' && !state.q && state.passage != null) {
        const marked = local('#para-' + state.passage)
        if (marked) {
          const target = marked.querySelector('mark') || marked
          el.scrollTop =
            target.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientHeight * 0.27
        }
      }
      const jump = el.querySelector('.marked')
      if (jump) jump.tabIndex = 0
    }
    function render() {
      const bar =
        state.tab === 'degree'
          ? ''
          : `<label class="field">${X.icon('search', 16)}<input type="search" maxlength="70" placeholder="${{ officer: '筛选星官、星名', poem: '查星名或诗句', text: '全文检索或输入 P 段号' }[state.tab]}" aria-label="书内搜索" value="${e(state.tab === 'officer' ? state.filter : state.q)}"></label>`
      const compact =
        state.tab === 'degree'
          ? drop(
              'mansion',
              mOrder.map((m) => [m, m + '宿']),
              state.m,
              '选择宿',
            )
          : state.tab === 'poem'
            ? drop(
                'poemVol',
                [['all', '全部诗诀'], ...Object.entries(poemSections)],
                state.vol,
                '选择诗诀',
              )
            : state.tab === 'text'
              ? drop(
                  'chapter',
                  chapters.map((v, k) => [k, v.title]),
                  state.q ? '' : state.v,
                  '选择卷目',
                )
              : drop(
                  'officer',
                  list.map((g) => [g.name, g.name]),
                  state.officer,
                  '选择星官',
                )
      root.innerHTML = `<div class="${rootClass}"><div class="readNav">
     ${stack.length ? choose('prev', '', X.icon('prior', 15) + ' 返回', 'readLink returnRead') : ''}
     <div class="row navText">${Object.entries(tabs)
       .map(([k, n]) => choose('tab', k, n, 'navItem', state.tab === k))
       .join('')}</div>
     <div class="typeControls">${choose('size', -1, '字−', 'readLink')}${choose('size', 1, '字＋', 'readLink')}</div>
     </div><div class="readLayout">
     <aside class="readAside"><div class="readerTools">${bar}<div class="shortSelect">${compact}</div></div><div class="readList"></div></aside>
     <section class="readBody" aria-label="词林正文" tabindex="0"></section></div></div>`
      outline()
      renderArticle()
      const search = local('input')
      if (search) {
        function filter() {
          if (state.tab === 'officer') {
            state.filter = search.value
            local('.readAside').classList.toggle('filtering', !!state.filter)
            outline()
          } else {
            state.q = search.value.trim()
            state.resultPage = state.poemPage = 0
            state.passage = null
            state.focusQ = ''
            if (state.tab === 'text') outline()
            renderArticle()
          }
        }
        search.oninput = (evt) => {
          clearTimeout(searchTimer)
          if (!evt.isComposing) searchTimer = setTimeout(filter, 95)
        }
        search.onkeydown = (evt) => {
          if (evt.key !== 'Enter' || evt.isComposing) return
          evt.preventDefault()
          clearTimeout(searchTimer)
          filter()
          if (state.tab === 'officer') local('.readRow')?.click()
          else if (state.tab === 'text') local('.snippet')?.click()
        }
      }
      for (const el of buttons('select[data-select]'))
        el.onchange = () => dispatch(el.dataset.select, el.value)
    }
    function dispatch(k, v) {
      clearTimeout(searchTimer)
      if (k === 'size') {
        const size =
          parseFloat(getComputedStyle(root).getPropertyValue('--bookSize')) ||
          (matchMedia('(max-width:850px)').matches ? 17 : 18)
        root.style.setProperty('--bookSize', Math.max(14, Math.min(28, size + Number(v))) + 'px')
        return
      }
      if (k === 'prev') {
        const previous = stack.pop()
        if (!previous) return
        state = previous.state
        render()
        local('.readBody').scrollTop = previous.top
        local('.readList').scrollTop = previous.list
        return
      }
      const old = {
        state: { ...state },
        top: local('.readBody').scrollTop,
        list: local('.readList').scrollTop,
      }
      if (k === 'tab') {
        if (v === state.tab) return
        Object.assign(state, {
          tab: v,
          filter: '',
          q: '',
          focusQ: '',
          passage: null,
          resultPage: 0,
          poemPage: 0,
        })
      }
      if (k === 'officer') Object.assign(state, { tab: 'officer', officer: v, filter: '', q: '' })
      if (k === 'mansion')
        Object.assign(state, { tab: 'degree', m: v, degree: degrees[v][0][0], set: -1 })
      if (k === 'degree') {
        const [m, d, off] = v.split('|')
        if (!entries[m]?.[d]) return
        Object.assign(state, { tab: 'degree', m, degree: d, set: off === undefined ? -1 : Number(off) })
      }
      if (k === 'set') state.set = Number(v)
      if (k === 'poemVol') Object.assign(state, { vol: v, poemPage: 0 })
      if (k === 'poemPage' || k === 'resultPage' || k === 'part') {
        state[k] = Number(v)
        state.passage = null
      }
      if (k === 'chapter')
        Object.assign(state, { tab: 'text', q: '', v: Number(v), part: 0, focusQ: '', passage: null })
      if (k === 'passage') {
        const row = byId.get(Number(v))
        if (!row) return
        Object.assign(state, {
          tab: 'text',
          v: row.v,
          part: Math.floor(row.i / pg),
          passage: row.id,
          focusQ: state.q,
          q: '',
        })
      }
      if (k === 'search')
        Object.assign(state, { tab: 'text', q: v, resultPage: 0, focusQ: '', passage: null })
      stack.push(old)
      if (stack.length > 50) stack.shift()
      render()
    }
    root.onclick = (ev) => {
      const el = ev.target.closest('[data-read]')
      if (el && root.contains(el)) {
        ev.stopPropagation()
        dispatch(el.dataset.read, el.dataset.value)
      }
    }
    render()
  }
  X.Reader = { open, resolve, refs, chapters, byId, query }
})(globalThis.XH)
