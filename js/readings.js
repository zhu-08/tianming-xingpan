/*! 天命星盘 · 个人非商用许可 1.0 · 详见 LICENSE。 */
// The notes never overwrite the book. A changed or missing passage disables its note.
;((X) => {
  'use strict'
  const { notes, stars, terms, volumes, degrees, verse } = X.readingNotes
  const P = X.library.paragraphs
  const lines = new Map()
  const readings = notes.map(([number, quote, text, comment], id) => {
    const i = number - 1
    if (!quote || !text || !P[i]?.[1].includes(quote)) return null
    if (!lines.has(i)) lines.set(i, [])
    lines.get(i).push(id)
    return { id, i, quote, text, comment }
  })
  const byId = (id) => (Number.isInteger(id) ? readings[id] || null : null)
  // When a reader types one of the passage numbers from the introduction,
  // show the same line first even if there are several notes on that passage.
  for (const [p, term] of [
    [32, '北斗掌生死之权'],
    [61, '织女力桑'],
    [99, '参赞军机'],
  ]) {
    const ids = lines.get(p - 1) || []
    const at = ids.findIndex((id) => byId(id).quote.includes(term))
    if (at > 0) ids.unshift(...ids.splice(at, 1))
  }
  const valid = (ids) => (Array.isArray(ids) ? ids.filter(byId) : [])
  const forStar = (name) => valid(stars[name])
  const forVolume = (v) => valid([volumes[v]])
  const forVerse = (v) => valid([verse[v]])
  const forDegree = (d, series = -1) => {
    const rows = X.library.degrees[d]?.[3] || []
    return valid(degrees[d]).filter((id) => {
      const { i } = byId(id)
      return rows.some(([v, a, b]) => (series < 0 || v === series) && a <= i && i < b)
    })
  }
  const forRange = (start, end, key = '') => {
    const ids = []
    for (let i = start; i < end; i++) {
      for (const id of lines.get(i) || []) {
        if (!key || byId(id).quote.includes(key)) ids.push(id)
      }
    }
    return ids
  }
  const fold = (s) =>
    s
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/\s+/g, ' ')
      .trim()
  const search = (s) => {
    const q = fold(s)
    if (q.length < 2 || !/[a-z]/.test(q)) return []
    return readings
      .filter((r) => r && fold(r.text + ' ' + r.comment).includes(q))
      .sort((a, b) => a.i - b.i)
  }
  const ordered = readings.filter(Boolean).sort((a, b) => a.i - b.i)
  const collections = [
    null,
    Object.values(stars).flat(),
    degrees.flat(),
    Object.values(verse),
    volumes,
  ].map((list) => {
    if (!list) return ordered
    const selection = new Set(list)
    return ordered.filter((r) => selection.has(r.id))
  })
  const browse = (section, query = '', alias = '') => {
    const items = collections[section] || ordered
    const term = fold(query)
    if (!term) return items
    const number = /^p\s*(\d+)$/i.exec(term)
    if (number) return items.filter((r) => r.i + 1 === Number(number[1]))
    const alt = alias && query !== alias ? alias : ''
    const matches = new Set(forStar(alt || query))
    return items.filter(
      (r) =>
        matches.has(r.id) ||
        (alt && r.quote.includes(alt)) ||
        fold([r.quote, r.text, r.comment].join(' ')).includes(term),
    )
  }
  // Use multi-character names only. Single characters like 日 and 人 frequently have ordinary meanings.
  const vocabulary = new Map(
    terms.map(([word, pinyin, meaning]) => [word, { word, pinyin, meaning }]),
  )
  const specific = new Set(
    (
      '北斗 南斗 天狼 织女 牵牛 轩辕 文昌 三台 紫微垣 太微垣 天市垣 ' +
      '天枢 天璇 天玑 天权 玉衡 开阳 摇光 天关 天仓 天田 天牢 王良 天津 参旗 ' +
      '天船 军井 南河 北河 河鼓 车骑 天桴 北落师门 南门 军南门 大角 弧矢 ' +
      '天苑 天街 天纪 七公 五车 玉井 太微 天棓 天枪 南极老人 老人星'
    ).split(' '),
  )
  for (const [word, [name, , pinyin]] of Object.entries(X.lexicon.groups)) {
    if (vocabulary.has(word) || !(specific.has(word) || (word.endsWith('宿') && word !== '星宿')))
      continue
    vocabulary.set(word, {
      word,
      pinyin,
      meaning: name + (word.endsWith('宿') ? ' lunar mansion.' : '.'),
      asterism: true,
    })
  }
  const termsRE = new RegExp(
    [...vocabulary.keys()]
      .sort((a, b) => b.length - a.length)
      .map((s) => s.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&'))
      .join('|'),
    'gu',
  )
  const wordsIn = (text) => Array.from(new Set(text.match(termsRE)), (word) => vocabulary.get(word))
  // Interpret only an unambiguous pair at the start of a degree heading. A rule for a
  // season or time of day must never be read as applying throughout the year.
  const phases = {
    木: 'Wood (Jupiter)',
    火: 'Fire (Mars)',
    土: 'Earth (Saturn)',
    金: 'Metal (Venus)',
    水: 'Water (Mercury)',
    月: 'the Moon',
    罗: 'Luohou',
    计: 'Jidu',
    孛: 'Yuebei',
    炁: 'Ziqi',
    气: 'Ziqi',
  }
  const translatePair = (s) => {
    const parts = s.replace(/、/g, '').split('')
    if (!parts.length || parts.length > 3 || parts.some((c) => !phases[c])) return ''
    return parts.map((c) => phases[c]).join(' and ')
  }
  function degreeHelp(i) {
    if (P[i]?.[0] !== 'degree') return null
    const text = P[i][1]
    const pair =
      /^.{1,7}度(?:安命|女命)，?(怕([水金木火土炁气计罗孛月、]+)[，。]?喜([水金木火土炁气计罗孛月、]+)曜?)(?=[，。躔入])/.exec(
        text,
      )
    if (pair) {
      const avoid = translatePair(pair[2]),
        favor = translatePair(pair[3])
      if (avoid && favor && avoid !== favor && !pair[3].endsWith('、')) {
        return [
          pair[1],
          'Here the author treats ' + avoid + ' as unfavorable and ' + favor + ' as favorable.',
        ]
      }
    }
    const part = text.slice(0, 46).split(/[躔。]/)[0]
    if (/春[夏怕]|[夏秋冬]怕/.test(part))
      return [
        '春 · 夏 · 秋 · 冬',
        'Read the seasons separately. The writer distinguishes spring, summer, fall and winter. 怕 marks a caution and 喜 a preference.',
      ]
    if (part.includes('日怕') && part.includes('夜怕'))
      return [
        '日怕 · 夜怕',
        'The writer gives different cautions for daytime and nighttime. Read the names after each phrase separately.',
      ]
    if (part.includes('同前'))
      return [
        '同前',
        '“As above.” Look back to the previous entry in this volume for the comparison.',
      ]
    if (part.includes('怕') && part.includes('喜'))
      return [
        '怕 · 喜',
        'Read 怕 as a warning and 喜 as a favorable sign in the author’s interpretation. Check the exact order of the names in this heading.',
      ]
    if (part.includes('安命'))
      return [
        '安命',
        'The opening words place the House of Life at the degree named in this heading.',
      ]
    if (text.startsWith('亢宿位在辰，为天子之内朝'))
      return [
        '为天子之内朝',
        'The Neck mansion is the emperor’s inner court. The author associates it with ritual, law and petitions.',
      ]
    return null
  }
  X.Readings = Object.freeze({
    byId,
    forStar,
    forVolume,
    forVerse,
    forDegree,
    forRange,
    search,
    wordsIn,
    degreeHelp,
    browse,
  })
})(globalThis.XH)
