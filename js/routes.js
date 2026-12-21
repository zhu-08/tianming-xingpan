/*! 天命星盘 · 个人非商用许可 1.0 · 详见 LICENSE。 */
// Share a named asterism, with no location, time, saved settings or incoming query data.
;((X) => {
  'use strict'
  const L = X.Locale
  const known = new Map([
    ['北斗', 'big-dipper'],
    ['织女', 'vega'],
    ['参宿', 'orion'],
    ['勾陈', 'polaris'],
    ['河鼓', 'altair'],
    ['天狼', 'sirius'],
    ['昴宿', 'pleiades'],
    ['角宿', 'spica'],
    ['心宿', 'antares'],
    ['井宿', 'well'],
  ])
  const tables = new WeakMap()
  function table(atlas) {
    if (!tables.has(atlas)) {
      const byName = new Map(),
        bySlug = new Map()
      for (const g of atlas.groups) {
        const label = L.groupEnglish(g)
          .normalize('NFKD')
          .replace(/\p{Mark}/gu, '')
          .toLowerCase()
        const stem =
          known.get(g.name) ||
          label
            .replace(/[’']/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') ||
          'pattern'
        let slug = stem
        for (let n = 2; bySlug.has(slug); n++) slug = stem + '-' + n
        bySlug.set(slug, g)
        byName.set(g.name, slug)
      }
      tables.set(atlas, { byName, bySlug })
    }
    return tables.get(atlas)
  }
  function read(href) {
    const q = new URL(href).searchParams
    const star = (q.get('star') || '').trim().slice(0, 120)
    const chart = q.get('chart')
    return {
      star,
      chart: star && ['song', 'qing', 'naoc'].includes(chart) ? chart : star ? 'naoc' : null,
      view: q.get('view') === 'lore' ? 'lore' : 'sky',
    }
  }
  function find(atlas, star) {
    if (!star) return null
    const groups = table(atlas)
    const token = L.key(star)
    return (
      groups.bySlug.get(star.toLowerCase()) ||
      atlas.byName.get(star) ||
      atlas.groups.find((g) => L.key(g.name) === token || L.key(L.groupEnglish(g)) === token) ||
      atlas.groups.find((g) => L.groupKeys(g).includes(token)) ||
      null
    )
  }
  function valid(text, local = false) {
    if (!text) return null
    try {
      const url = new URL(text)
      if (
        url.username ||
        url.password ||
        !(url.protocol === 'https:' || (local && url.protocol === 'http:'))
      )
        return null
      return url
    } catch {
      return null
    }
  }
  function base(href) {
    const url = valid(X.publishing.site) || valid(href, true)
    if (!url) return ''
    url.hash = ''
    url.search = ''
    return url.href
  }
  function link(href, atlas, g, view) {
    const root = base(href)
    const slug = g && table(atlas).byName.get(g.name)
    if (!root || !slug) return ''
    const url = new URL(root)
    url.searchParams.set('lang', L.code)
    url.searchParams.set('star', slug)
    if (atlas.id !== 'naoc') url.searchParams.set('chart', atlas.id)
    if (view === 'lore') url.searchParams.set('view', 'lore')
    return url.href
  }
  function related() {
    const item = X.publishing.related?.[L.code]
    const url = valid(item?.href)
    return url && typeof item.label === 'string' && item.label.trim()
      ? { href: url.href, label: item.label.trim() }
      : null
  }
  X.Routes = Object.freeze({ base, read, find, link, related })
})(globalThis.XH)
