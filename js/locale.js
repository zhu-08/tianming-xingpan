/*! 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。 */
// Keep astronomical identifiers stable. Only the display strings change with the locale.
;((X) => {
  'use strict'
  const { groups, proper, stars, plate } = X.lexicon
  const storageKey = 'tianming-xingpan.language'
  const codes = ['zh-Hans', 'zh-Hant', 'en']
  function identify(value) {
    const s = String(value || '')
      .toLowerCase()
      .replaceAll('_', '-')
    if (/^en($|-)/.test(s)) return 'en'
    if (/^(zh-(hant|tw|hk|mo)|tw|hk|hant)($|-)/.test(s)) return 'zh-Hant'
    if (/^(zh|cn|hans)($|-)/.test(s)) return 'zh-Hans'
    return ''
  }
  function startup() {
    if (typeof document === 'undefined') return 'zh-Hans'
    const forced = identify(new URL(location.href).searchParams.get('lang'))
    if (forced) return forced
    try {
      const saved = identify(localStorage.getItem(storageKey))
      if (saved) return saved
    } catch {}
    return (navigator.languages || [navigator.language]).map(identify).find(Boolean) || 'en'
  }
  let current = startup()
  const english = () => current === 'en',
    traditional = () => current === 'zh-Hant'
  const safely = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined)
  const chars = (s) => {
    const list = Array.from(s),
      m = new Map()
    for (let i = 0; i < list.length; i += 2) m.set(list[i], list[i + 1])
    return m
  }
  const toHan = chars(X.scripts.toHan),
    toSimple = chars(X.scripts.toSimple)
  const first = new Map()
  for (const pair of Object.entries(X.scripts.phrases)) {
    if (!first.has(pair[0][0])) first.set(pair[0][0], [])
    first.get(pair[0][0]).push(pair)
  }
  for (const list of first.values()) list.sort((a, b) => b[0].length - a[0].length)
  function traditionalText(value) {
    const s = String(value ?? '')
    let out = ''
    for (let i = 0; i < s.length; ) {
      const ch = String.fromCodePoint(s.codePointAt(i))
      const match = first.get(ch)?.find(([word]) => s.startsWith(word, i))
      out += match ? match[1] : (toHan.get(ch) ?? ch)
      i += match ? match[0].length : ch.length
    }
    return out
  }
  const han = (s) => (traditional() ? traditionalText(s) : String(s ?? ''))
  const fold = (s) => Array.from(String(s ?? ''), (ch) => toSimple.get(ch) ?? ch).join('')
  const key = (s) =>
    fold(s)
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[\p{Mark}\p{Punctuation}\s]/gu, '')
  function t(s) {
    if (!s || current === 'zh-Hans') return s
    const exact = safely(X.messages, s)
    return english() ? (exact?.[0] ?? s) : (exact?.[1] ?? traditionalText(s))
  }
  function count(n, cn, en, plural = en + 's') {
    return (
      n.toLocaleString(english() ? 'en-US' : current) +
      ' ' +
      (english() ? (n === 1 ? en : plural) : han(cn))
    )
  }
  function textCount(n, cn, en, plural = en + 's') {
    return english() ? count(n, cn, en, plural) : n + ' ' + han(cn)
  }
  const stateNames = {
    齐: 'Qi',
    卫: 'Wey',
    鲁: 'Lu',
    赵: 'Zhao',
    魏: 'Wei',
    秦: 'Qin',
    周: 'Zhou',
    楚: 'Chu',
    郑: 'Zheng',
    宋: 'Song',
    燕: 'Yan',
    吴越: 'Wu and Yue',
    代: 'Dai',
    韩: 'Han',
    越: 'Yue',
  }
  const cities = {
    青州: 'Qingzhou',
    并州: 'Bingzhou',
    兖州: 'Yanzhou',
    冀州: 'Jizhou',
    益州: 'Yizhou',
    雍州: 'Yongzhou',
    三河: 'Sanhe',
    荆州: 'Jingzhou',
    豫州: 'Yuzhou',
    幽州: 'Youzhou',
    扬州: 'Yangzhou',
  }
  const sectorNames = {
    玄枵: 'Xuanxiao',
    娵訾: 'Juzi',
    降娄: 'Jianglou',
    大梁: 'Daliang',
    实沈: 'Shichen',
    鹑首: 'Chunshou',
    鹑火: 'Chunhuo',
    鹑尾: 'Chunwei',
    寿星: 'Shouxing',
    大火: 'Dahuo',
    析木: 'Ximu',
    星纪: 'Xingji',
  }
  const signs = '甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥'
  const sounds =
    'Jia Yi Bing Ding Wu Ji Geng Xin Ren Gui Zi Chou Yin Mao Chen Si Wu Wei Shen You Xu Hai'.split(' ')
  const sign = (s) => (english() ? sounds[signs.indexOf(s)] || s : han(s))
  const stemPair = (s) => Array.from(s, sign).join(english() ? ' ' : '')
  const sectorName = (s) => (english() ? sectorNames[s.name] : han(s.name))
  const sector = (s) => sign(s.branch) + ' · ' + sectorName(s)
  const lands = (s) =>
    english()
      ? stateNames[s.country] + ' · ' + cities[s.place]
      : han(s.country + '分 · ' + s.place + '野')
  const aliases = {
    北斗: ['Big Dipper', 'Plough', 'Ursa Major', 'Great Dipper'],
    勾陈: ['North Star', 'Polaris', 'Gouchen'],
    斗宿: ['Southern Ladle', 'Dipper mansion', 'Nandou', 'Sagittarius'],
    织女: ['Weaving Girl', 'Vega', 'Lyra', 'Zhinü'],
    河鼓: ['Cowherd', 'Altair', 'Niulang', 'Drum at the River'],
    参宿: ['Orion', 'Orion’s Belt', 'Belt of Orion', 'Shen'],
    昴宿: ['Pleiades', 'Seven Sisters', 'M45', 'Mao'],
    毕宿: ['Hyades', 'Taurus'],
    角宿: ['Spica', 'Virgo'],
    心宿: ['Antares', 'Scorpius', 'Heart of the Dragon'],
    大角: ['Arcturus'],
    轩辕: ['Regulus', 'Leo'],
    天狼: ['Sirius', 'Dog Star', 'Canis Major'],
    狼: ['Sirius', 'Dog Star', 'Canis Major', '天狼'],
    北落师门: ['Fomalhaut'],
    老人: ['Canopus'],
    十字架: ['Crux', 'Southern Cross'],
    鬼宿: ['Cancer', 'Beehive', 'M44'],
    积尸气: ['Beehive Cluster', 'Praesepe', 'M44'],
    天津: ['Deneb', 'Cygnus'],
    太阳守: ['Taiyangshou', '阳守'],
    女宿: ['Girl'],
    牛宿: ['Oxherd'],
    天棓: ['Tianbang', '天棒'],
    紫微左垣: ['Purple Forbidden Enclosure'],
    紫微右垣: ['Purple Forbidden Enclosure'],
  }
  const id = (g) => (typeof g === 'string' ? g : g?.name || '')
  const root = (g) => id(g).split(/[(（]/)[0]
  const word = (g) => safely(groups, root(g)) || []
  const englishPlace = (k) =>
    safely(stateNames, k) || safely(plate, k) || safely(X.messages, k)?.[0] || k
  const locationName = (k) => (english() ? englishPlace(k) : han(k))
  function group(g, form = 'full') {
    const raw = id(g),
      k = root(g)
    if (!english()) return han(form === 'short' ? k : raw)
    return groupEnglish(g, form)
  }
  function groupEnglish(g, form = 'full') {
    const raw = id(g),
      k = root(g)
    const meta = word(k)
    const tail = raw.match(/[(（]([^()（）]+)[）)]$/)?.[1]
    if (k === '十二国' && tail)
      return form === 'short' ? englishPlace(tail) : 'Twelve States · ' + englishPlace(tail)
    if (k === '三台' && tail) return englishPlace(tail)
    const base = meta[form === 'short' ? 1 : 0] || safely(plate, k) || k
    if (form !== 'full' || !tail || tail.startsWith('附')) return base
    return base + ' · ' + (safely(groups, tail)?.[0] || englishPlace(tail))
  }
  const region = (k) =>
    english() && k?.endsWith('宿') && word(k).length ? group(k) + ' Mansion' : t(k)
  const mansion = (s, short = false) =>
    english() ? group(s + '宿', short ? 'short' : 'plain') : han(s)
  const mansionPos = (m, compact = false) =>
    (english() && compact ? word(m.name + '宿')[2].split(' ')[0] : mansion(m.name)) +
    ' ' +
    X.Astro.degrees(m.offset)
  function degree(r, compact = false) {
    if (!english()) return han(r[2])
    const en = mansion(r[0])
    if (r[1] === 0) return compact ? 'Start' : en + ' · Opening degree'
    return compact ? String(r[1]) : en + ' · Degree ' + r[1]
  }
  function star(s, g, compact = false) {
    const fallback = X.Astro.memberName(s, g)
    if (!english()) return han(fallback)
    const named = safely(proper, s.hip)
    if (named) return named
    if (fallback === g?.core && g.members.length > 1 && /^\d+$/.test(s.hip)) return 'HIP ' + s.hip
    let en = safely(stars, fallback) || safely(stars, s.names[0]) || safely(plate, fallback)
    if (!en) en = s.cluster ? group(g, 'plain') : s.hip ? 'HIP ' + s.hip : group(g, 'plain')
    if (compact && en.length > 17) {
      const suffix = en.match(/ \+?[IVXLCDM]+$/)?.[0]
      if (suffix) return group(g, 'short') + suffix
    }
    return en
  }
  const dataTags = (s) =>
    [s.hip, 'HIP' + s.hip, proper[s.hip], ...s.names, ...s.names.map((v) => stars[v])].filter(Boolean)
  const starTags = new WeakMap(),
    groupTags = new WeakMap(),
    allTags = new WeakMap()
  function starKeys(s) {
    if (!starTags.has(s)) starTags.set(s, [...new Set(dataTags(s).map(key))])
    return starTags.get(s)
  }
  function groupKeys(g) {
    if (!groupTags.has(g)) {
      const k = g.core,
        extra = aliases[k] || [],
        [en, compact, py] = word(g)
      const tail = g.name.match(/\((.+)\)/)?.[1]
      groupTags.set(g, [
        ...new Set(
          [
            g.name,
            k,
            g.region,
            g.zone,
            g.school,
            X.library.names[g.name],
            en,
            compact,
            py,
            py?.replace(/\s+Xiù$/, ''),
            groupEnglish(g),
            g.region.endsWith('宿') && word(g.region).length
              ? word(g.region)[0] + ' Mansion'
              : X.messages[g.region]?.[0],
            X.messages[g.zone]?.[0],
            X.messages[g.school]?.[0],
            tail && englishPlace(tail),
            ...extra,
          ]
            .filter(Boolean)
            .map(key),
        ),
      ])
    }
    return groupTags.get(g)
  }
  function matchGroup(g, atlas, q) {
    if (!allTags.has(g))
      allTags.set(g, [...groupKeys(g), ...g.members.flatMap((i) => starKeys(atlas.stars[i]))])
    return !q || allTags.get(g).some((t) => t.includes(q))
  }
  const englishLookup = new Map()
  for (const [k, [en, brief, py]] of Object.entries(groups)) {
    for (const item of [
      en,
      py,
      ...(aliases[k] || []),
      k.endsWith('宿') ? py.replace(/\s+Xiù$/, '') : '',
    ]) {
      if (item && !englishLookup.has(key(item))) englishLookup.set(key(item), k)
    }
  }
  for (const [k, en] of Object.entries(plate))
    if (!englishLookup.has(key(en))) englishLookup.set(key(en), k)
  function bookTerm(g) {
    const index = safely(X.library.names, id(g)) || id(g)
    const rows = safely(X.library.stars, index)
    const label = index.replace(/（.*?）/g, '')
    if (!rows || rows.some((r) => r[3] === label)) return label
    return rows[0]?.[3] || label
  }
  const englishGroups = new WeakMap()
  function original(q, atlas) {
    const s = String(q || '').trim()
    if (
      !/^[\p{Script=Latin}\p{Mark} .·’'\-\d+]+$/u.test(s) ||
      /^p\s*\d+$/i.test(s) ||
      !/[A-Za-z]/.test(s)
    )
      return s
    const k = key(s)
    if (atlas && !englishGroups.has(atlas)) {
      const byName = new Map()
      for (const g of atlas.groups)
        if (!byName.has(key(groupEnglish(g)))) byName.set(key(groupEnglish(g)), g)
      englishGroups.set(atlas, byName)
    }
    const exact = englishGroups.get(atlas)?.get(k)
    if (exact) return bookTerm(exact)
    const found = englishLookup.get(k)
    if (found) return bookTerm(found)
    const star = atlas?.stars.find((a) => starKeys(a).includes(k))
    const g = atlas?.groups[star?.owners[0]]
    return g ? bookTerm(g) : s
  }
  const otherNames = [
    'Sun',
    'Moon',
    'Mercury',
    'Venus',
    'Mars',
    'Jupiter',
    'Saturn',
    'True ascending node',
    'Descending node',
    'Uniform-motion point',
    'Mean lunar apogee',
  ]
  const historicNames = ['Taiyang', 'Taiyin', 'Chenxing', 'Taibai', 'Yinghuo', 'Suixing', 'Zhenxing']
  const nick = (p) => (english() ? (historicNames[p.i] ?? otherNames[p.i]) : han(p.nick))
  const pillarLegend = ['Year', 'Month', 'Day', 'Hour']
  const pillar = (i) => (english() ? pillarLegend[i] : han('年月日时'[i] + '柱'))
  const mapBody = (p) => t(p.name)
  const volumeNames = [
    'Prologue',
    'First principles',
    'Essays and rhapsodies',
    'The father',
    'The mother',
    'Great Power',
    'Great Restraint',
    'Great Possession',
    'Great Excess',
    'Biting Through',
    'Small Restraint',
    'Innocence',
    'Small Excess',
    'Gradual Progress',
    'Progress',
    'Duration',
    'Rising',
    'Difficulty at the Beginning',
    'Youthful Folly',
    'Stagnation',
    'Stripping Away',
    'Increase',
    'Abundance',
    'Peace',
    'Enthusiasm',
    'The Family',
    'Fellowship',
    'Limits',
    'Grace',
    'Darkening of the Light',
    'The Marrying Maiden',
    'Before Completion',
    'After Completion',
    'Obstruction',
    'Holding Together',
    'The Army',
    'Revolution',
    'Approach',
    'Contemplation',
    'The joy of meditation',
    'Retreat',
    'Gathering',
    'The Well',
    'Influence',
    'Modesty',
    'Conduct',
    'The Traveler',
    'The Cauldron',
    'Return',
    'Life',
    'Appearance',
    'Property and wealth',
    'Siblings',
    'Service',
    'Marriage',
    'Children',
    'Travel',
    'Health',
    'Fortune',
    'Career',
    'Chronology and yearly records',
  ]
  const topics = [
    'Circulation',
    'Revolution',
    'Formation',
    'Origins',
    'Rising yang',
    'Interweaving',
    'Decline and growth',
    'Rank and advancement',
    'Hidden and revealed',
    'Cycles',
    'Intercalation',
  ]
  function volume(v, part = 'full') {
    const title = X.library.volumes[v][0],
      bits = title.split(' · ')
    if (!english())
      return han(
        part === 'brief'
          ? bits.at(-1)
          : part === 'chapter'
            ? bits[0]
            : part === 'series'
              ? bits[1] || bits[0]
              : title,
      )
    if (!v) return volumeNames[0]
    const chap = 'Vol. ' + v,
      series = v >= 5 && v <= 48 ? topics[Math.floor((v - 5) / 4)] : ''
    if (part === 'chapter') return chap
    if (part === 'series') return series
    if (part === 'brief') return volumeNames[v]
    return [chap, series, volumeNames[v]].filter(Boolean).join(' · ')
  }
  function chartTitle(i, brief = false) {
    const x = ['Upper', 'Middle', 'Lower'][Math.floor(i / 3)]
    const y = ['Midpoints', 'Endings', 'Beginnings'][i % 3]
    return brief ? x + ' · ' + y : x + ' cycle · Four ' + y.toLowerCase()
  }
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ]
  function calendarDate(iso, withYear = true) {
    const [y, m, d] = iso.split('T')[0].split('-')
    if (!english()) return withYear ? [y, m, d].join('.') : [m, d].join('/')
    return +d + ' ' + monthNames[m - 1] + (withYear ? ' ' + y : '')
  }
  function lunar(c) {
    return english()
      ? 'Lunar ' + (c.leap ? 'leap ' : '') + 'month ' + c.lunarMonth + ', day ' + c.lunarDay
      : han(c.lunar)
  }
  const fixedBindings = []
  function staticLabels() {
    document.documentElement.lang = current
    document.title = t('天命星盘')
    document.querySelector('meta[name=description]').content = t(
      '在天命星盘切换平面与立体星图，观三垣二十八宿，辨十二辰次，查读《词林》。',
    )
    document.querySelector('#langChoice').value = current
    document.querySelector('#langBadge').textContent = { en: 'EN', 'zh-Hant': '繁', 'zh-Hans': '简' }[
      current
    ]
    for (const [node, attr, label] of fixedBindings) {
      if (attr) node.setAttribute(attr, t(label))
      else node.nodeValue = t(label)
    }
  }
  function bind(fn) {
    const selector = document.querySelector('#langChoice')
    if (!selector) return
    selector.addEventListener('change', () => {
      if (!codes.includes(selector.value)) return
      current = selector.value
      try {
        localStorage.setItem(storageKey, current)
      } catch {}
      try {
        const url = new URL(location.href)
        url.searchParams.set('lang', current)
        history.replaceState(history.state, '', url)
      } catch {}
      staticLabels()
      fn()
    })
  }
  X.Locale = Object.freeze({
    get code() {
      return current
    },
    get en() {
      return english()
    },
    get trad() {
      return traditional()
    },
    t,
    han,
    fold,
    key,
    traditionalText,
    identify,
    bind,
    group,
    groupEnglish,
    word,
    region,
    mansion,
    mansionPos,
    degree,
    sign,
    stemPair,
    sector,
    sectorName,
    lands,
    star,
    starKeys,
    groupKeys,
    matchGroup,
    original,
    nick,
    pillar,
    mapBody,
    volume,
    chartTitle,
    calendarDate,
    lunar,
    count,
    textCount,
    locationName,
    place: (s) => (safely(X.messages, s) ? t(s) : s),
    sectorKeys: (s) =>
      [
        s.name,
        s.branch,
        s.branch + '辰',
        s.name + '次',
        s.place,
        s.country,
        sectorNames[s.name],
        sounds[signs.indexOf(s.branch)],
        stateNames[s.country],
        cities[s.place],
      ].map(key),
    aliases: (s) => [...new Set(s.names.map((x) => (english() ? stars[x] || han(x) : han(x))))],
    chartName: (s) => (english() ? plate[s] || word(s)[0] || stars[s] || s : han(s)),
    proper: (s) => safely(proper, s.hip),
    bodyKeys: (p) =>
      [
        p.name,
        p.nick,
        X.messages[p.name]?.[0],
        otherNames[p.i],
        historicNames[p.i],
        ...([
          'Taiyang',
          'Taiyin',
          'Shuixing',
          'Jinxing',
          'Huoxing',
          'Muxing',
          'Tuxing',
          'Ji du',
          'Luo hou',
          'Zi qi',
          'Yue bei',
        ][p.i]?.split('|') || []),
      ]
        .filter(Boolean)
        .map(key),
  })
  if (typeof document !== 'undefined') {
    for (const node of document.querySelectorAll('body *:not(template,script,style,noscript)')) {
      if (node.closest('#langChoice option') || node.id === 'langBadge' || node.id === 'city') continue
      for (const attr of ['title', 'aria-label', 'placeholder']) {
        const value = node.getAttribute(attr)
        if (value && safely(X.messages, value)) fixedBindings.push([node, attr, value])
      }
      for (const c of node.childNodes) {
        if (c.nodeType === 3 && safely(X.messages, c.nodeValue.trim()))
          fixedBindings.push([c, '', c.nodeValue.trim()])
      }
    }
    staticLabels()
  }
})(globalThis.XH)
