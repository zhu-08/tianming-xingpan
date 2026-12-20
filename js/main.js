/*! 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。 */
/* Interaction state and controls. The chart never sends observation data off-device. */
;((X, A) => {
  'use strict'
  const $ = (s, node = document) => node.querySelector(s),
    all = (s, node = document) => [...node.querySelectorAll(s)]
  const {
    D,
    DAY,
    clamp,
    mod,
    short,
    normal,
    makeAtlas,
    compute,
    dateTime,
    fromLocal,
    read,
    sphere,
    gap,
    horizontal,
    memberName,
    hours,
    degrees,
    formatAlt,
    formatMansion,
    regions,
    vaults,
  } = X.Astro
  const { icon, Orbs, Sky } = X,
    sky = $('#sky'),
    panel = $('#inspector'),
    modal = $('#modal'),
    stage = $('#stage'),
    desk = $('#desk')
  const esc = (s) =>
    String(s ?? '').replace(
      /[<>&"']/g,
      (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[ch],
    )
  const btn = (act, body, cls = '', data = '', attrs = '') =>
    '<button type="button" class="' +
    cls +
    '" data-act="' +
    act +
    '" data-arg="' +
    esc(data) +
    '" ' +
    attrs +
    '>' +
    body +
    '</button>'
  const sq = (act, name, title, data = '', on = false, size = 19) =>
    btn(
      act,
      icon(name, size, on && name === 'saved'),
      'sq',
      data,
      'aria-pressed="' + on + '" aria-label="' + esc(title) + '" title="' + esc(title) + '"',
    )
  const select = (id, options, key, label = '选项') =>
    '<label class="selectWrap"><select id="' +
    id +
    '" aria-label="' +
    label +
    '">' +
    Object.entries(options)
      .map(
        ([v, t]) =>
          '<option value="' + esc(v) + '" ' + (v == key ? 'selected' : '') + '>' + esc(t) + '</option>',
      )
      .join('') +
    '</select>' +
    icon('down', 14) +
    '</label>'
  const pref = 'tianming-xingpan.1.'
  const previousPref = 'xinghai-cilin.1.'
  const set = (k, v) => {
    try {
      localStorage.setItem(pref + k, JSON.stringify(v))
    } catch {}
  }
  const get = (k, fallback) => {
    try {
      const saved = localStorage.getItem(pref + k)
      if (saved !== null) return JSON.parse(saved) ?? fallback
      // 同一站点首次读取时沿用改名前的收藏和设置，保留旧版副本。
      const previous = JSON.parse(localStorage.getItem(previousPref + k))
      if (previous != null) set(k, previous)
      return previous ?? fallback
    } catch {
      return fallback
    }
  }
  const observatories = [
    ['北京', 39.9042, 116.4074, 8],
    ['上海', 31.2304, 121.4737, 8],
    ['广州', 23.1291, 113.2644, 8],
    ['杭州', 30.2741, 120.1551, 8],
    ['深圳', 22.5431, 114.0579, 8],
    ['成都', 30.5728, 104.0668, 8],
    ['西安', 34.3416, 108.9398, 8],
    ['南京', 32.0603, 118.7969, 8],
    ['武汉', 30.5928, 114.3055, 8],
    ['重庆', 29.563, 106.5516, 8],
    ['苏州', 31.299, 120.585, 8],
    ['昆明', 25.0389, 102.7183, 8],
    ['拉萨', 29.652, 91.1721, 8],
    ['福州', 26.0745, 119.2965, 8],
    ['长沙', 28.228, 112.938, 8],
    ['青岛', 36.067, 120.383, 8],
    ['郑州', 34.747, 113.625, 8],
    ['乌鲁木齐', 43.8256, 87.6168, 8],
    ['哈尔滨', 45.8038, 126.535, 8],
    ['香港', 22.319, 114.169, 8],
    ['台北', 25.033, 121.5654, 8],
    ['新加坡', 1.3521, 103.8198, 8],
    ['东京', 35.676, 139.65, 9],
    ['伦敦', 51.5074, -0.1278, 0],
    ['纽约', 40.7128, -74.006, -5],
    ['悉尼', -33.8688, 151.2093, 10],
  ].map(([name, lat, lon, zone]) => ({ name, lat, lon, zone }))
  const defaults = {
    lines: true,
    labels: true,
    planets: true,
    points: true,
    grid: true,
    field: true,
    galaxy: true,
    eq: true,
    ecliptic: true,
    horizon: true,
    mansions: true,
    chen: true,
    back: false,
    density: 'normal',
    limit: 7.55,
    zone: '',
  }
  const config = { ...defaults, ...get('layers', {}) }
  const obs = get('observatory', observatories[0])
  const S = {
    page: 'sky',
    tab: 'target',
    time: Date.now(),
    obs,
    atlas: get('atlas', 'naoc'),
    layers: config,
    options: { limit: 10, ...get('rules', {}) },
    mode: 'disc',
    live: true,
    playing: false,
    sel: {},
    marks: new Set(get('marks', [])),
    measure: null,
    origin: 0,
  }
  if (!Object.hasOwn(vaults, S.atlas)) S.atlas = 'naoc'
  let f = compute(S.time, S.obs, S.atlas, S.options),
    cam = Sky.camera(f, 'disc'),
    last = null,
    animation = null,
    raf = 0,
    timer = 0,
    playId = 0,
    flash = 0
  S.sel = { group: f.atlas.lookup('北斗').n }
  X.paintIcons(document)
  const setOn = (b, on) => b.setAttribute('aria-pressed', String(!!on))
  const mobile = () => matchMedia('(max-width: 850px)').matches
  const reduce = () => matchMedia('(prefers-reduced-motion:reduce)').matches
  function message(s) {
    const el = $('#note')
    el.hidden = false
    el.textContent = s
    clearTimeout(timer)
    timer = setTimeout(() => (el.hidden = true), 2350)
  }
  const hidePop = () => {
    $('#pop').hidden = true
    setOn($('[data-act=layers]'), false)
  }
  function openDialog(title, content, cls = '') {
    hidePop()
    $('#tip').hidden = true
    modal.onkeydown = null
    modal.className = cls
    modal.innerHTML =
      '<div class="modalHead"><h2 id="modalTitle">' +
      title +
      '</h2>' +
      sq('close', 'close', '关闭') +
      '</div>' +
      content
    if (!modal.open) modal.showModal()
    modal.scrollTop = 0
  }
  modal.addEventListener('close', () => {
    if (!modal.open) {
      modal.replaceChildren()
      modal.onkeydown = null
    }
  })
  const close = () => {
    if (modal.open) {
      modal.close()
      modal.replaceChildren()
    }
  }
  const planet = (i) => f.planets[i]
  const currentGroup = () => f.atlas.groups[S.sel.group]
  const forSelection = (sel = S.sel, fr = f) => {
    const g = fr.atlas.groups[sel.group],
      star = fr.atlas.stars[sel.star],
      u = fr.planets[sel.body]
    if (u) return { title: u.name, p: u.p, body: u, g: u.hit?.group }
    if (!g) return null
    return {
      title: star ? memberName(star, g) : g.name,
      g,
      star,
      p: star ? fr.frame.points[star.i] : fr.frame.groups[g.n].p,
    }
  }
  function draw(quick = false) {
    if (S.page !== 'sky' || !sky.clientWidth) return
    const ratio = flash ? clamp((performance.now() - flash) / 520, 0, 1) : 1
    const opts = {
      quick,
      highlight: ratio,
      measure: S.measure,
      scale: quick ? Math.min(1.4, devicePixelRatio) : undefined,
    }
    const sel = S.sel.body != null ? { ...S.sel, group: planet(S.sel.body)?.hit?.group.n } : S.sel
    last = Sky.render(sky, f, cam, sel, S.layers, opts)
    if (!quick) {
      sky.dataset.mode = S.mode
      sky.dataset.atlas = S.atlas
      sky.dataset.groups = f.atlas.groups.length
    }
  }
  function schedule(quick = false) {
    if (raf) cancelAnimationFrame(raf)
    raf = requestAnimationFrame(() => {
      raf = 0
      draw(quick)
    })
  }
  function switchTheme() {
    document.documentElement.toggleAttribute('data-light', !!config.light)
    const b = $('[data-act=theme]'),
      label = config.light ? '切换夜间配色' : '切换日间配色'
    b.innerHTML = icon(config.light ? 'moon' : 'sun', 19)
    b.title = label
    b.setAttribute('aria-label', label)
    $('meta[name=theme-color]').content = config.light ? '#f9fbff' : '#090d19'
  }
  function tickMarks() {
    const canvas = $('#ticks'),
      w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const dpr = clamp(devicePixelRatio, 1, 2.2)
    canvas.width = w * dpr
    canvas.height = h * dpr
    const c = canvas.getContext('2d')
    c.scale(dpr, dpr)
    const v = mod(S.time / 60000 + S.obs.zone * 60, 1440)
    const fg = config.light ? '#a6470c' : '#ffbd81',
      dim = config.light ? '#60728c' : '#8f9db9',
      raw = config.light ? '#8192a9' : '#56637d'
    const x = (i) => 10 + ((w - 20) * i) / 1440
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '11px ' + getComputedStyle(document.documentElement).getPropertyValue('--sans')
    for (let i = 0; i <= 96; i++) {
      if (w < 320 && i % 2) continue
      const pos = x(i * 15),
        big = i % 4 === 0
      const size = big ? 16 : i % 2 === 0 ? 9 : 5
      c.fillStyle = i * 15 < v ? fg : raw
      c.globalAlpha = big ? 0.86 : 0.58
      c.fillRect(pos - 0.55, 18 - size / 2, 1.1, size)
      if (i % (w < 320 ? 24 : 12) === 0) {
        c.globalAlpha = 1
        c.fillStyle = dim
        c.fillText(String(i / 4).padStart(2, '0'), pos, 40)
      }
    }
    c.fillStyle = fg
    c.fillRect(x(v) - 1, 6, 2, 24)
    c.beginPath()
    c.arc(x(v), 6, 3, 0, Math.PI * 2)
    c.fill()
    $('#timeline').value = Math.floor(v)
    $('#timeline').setAttribute('aria-valuetext', f.calendar.clock)
  }
  function rail() {
    $('#date').textContent = f.calendar.date.replaceAll('-', '.')
    $('#clock').textContent = f.calendar.clock
    $('#city').textContent = S.obs.name
    $('#when').title = f.calendar.lunar + ' · UTC' + (S.obs.zone >= 0 ? '+' : '') + S.obs.zone
    $('#phase').textContent = f.moon.name
    $('#lit').textContent = (f.moon.light * 100).toFixed(1) + '%'
    Orbs.badge($('#moon'), 1, f)
    setOn($('#now'), S.live)
    $('#now').title = S.live ? '定格当前时刻' : '回到当前时刻'
    const b = $('[data-act=play]')
    b.innerHTML = icon(S.playing ? 'pause' : 'play', 18, true)
    b.setAttribute('aria-label', S.playing ? '暂停' : '推演')
    tickMarks()
  }
  function legend() {
    $('#legend').innerHTML = [
      ['ecliptic', '黄道', '#f2bf75'],
      ['eq', '天赤道', '#83baf3'],
      ['horizon', '地平圈', '#60d2c4'],
    ]
      .map(([key, name, color]) =>
        btn(
          'toggle',
          '<i style="--c:' + color + '"></i>' + name,
          key,
          key,
          'aria-pressed="' + config[key] + '"',
        ),
      )
      .join('')
  }
  function targetInfo(p) {
    const rec = horizontal(p, f.site)
    return (
      '<div class="pair"><div><small>方位角</small><b>' +
      rec.az.toFixed(2) +
      '°</b><em>' +
      rec.dir +
      '</em></div><div><small>高度角</small><b>' +
      formatAlt(rec.alt) +
      '</b></div></div>'
    )
  }
  const markKey = (g) => S.atlas + '|' + g.name
  const bookLink = (g, caption = '查读词林') =>
    btn(
      'groupBook',
      icon('book', 17) + '<span>' + caption + '</span>' + icon('next', 15),
      'linkBook',
      g?.n ?? '',
    )
  const matchName = (p) => p.hit?.group?.core || '—'
  let thumb
  function paintThumb() {
    const group = currentGroup(),
      node = $('#finder')
    if (node && group) thumb = Sky.thumbnail(node, f, group, S.sel.star, config.light)
    for (const node of all('canvas[data-body]', panel)) Orbs.badge(node, +node.dataset.body, f)
  }
  function heading(title, items, buttons = '') {
    const cur = forSelection()
    const section = f.frame.sectorAt(read(cur.body?.geo || cur.p).ra)
    const chip = btn(
      'sector',
      section.branch + ' · ' + section.name,
      'sectorTag',
      section.i,
      'title="查看辰次与分野"',
    )
    return (
      '<div class="titleLine"><h2 class="' +
      (title.length > 4 ? 'long' : '') +
      '">' +
      esc(title) +
      '</h2><div class="row">' +
      buttons +
      '</div></div><div class="under">' +
      items
        .filter(Boolean)
        .map((s) => '<span>' + s + '</span>')
        .join('') +
      chip +
      '</div>'
    )
  }
  function props(rows) {
    return (
      '<dl class="props">' +
      rows.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('') +
      '</dl>'
    )
  }
  // Preserve focus and active taps while the second hand advances.
  function syncNodes(node, fresh) {
    if (node.nodeType === 3) {
      if (node.data !== fresh.data) node.data = fresh.data
      return
    }
    if (node.tagName === 'CANVAS' && node.dataset.body === fresh.dataset.body && node.id === fresh.id)
      return
    if (node.isEqualNode(fresh)) return
    if (
      node.tagName === 'CANVAS' ||
      (node.tagName === 'BUTTON' && node.dataset.act !== fresh.dataset.act)
    ) {
      node.replaceWith(fresh)
      return
    }
    for (const attr of [...node.attributes])
      if (!fresh.hasAttribute(attr.name)) node.removeAttribute(attr.name)
    for (const attr of fresh.attributes)
      if (node.getAttribute(attr.name) !== attr.value) node.setAttribute(attr.name, attr.value)
    syncChildren(node, fresh)
  }
  function syncChildren(node, fresh) {
    const items = [...fresh.childNodes]
    for (let i = 0; i < items.length; i++) {
      const prev = node.childNodes[i],
        next = items[i]
      if (!prev) node.append(next)
      else if (prev.nodeName !== next.nodeName) prev.replaceWith(next)
      else syncNodes(prev, next)
    }
    while (node.childNodes.length > items.length) node.lastChild.remove()
  }
  function inspector(reset = false) {
    const top = reset ? 0 : panel.scrollTop
    all('[data-tab]').forEach((el) => setOn(el, el.dataset.tab === S.tab))
    const cur = forSelection(),
      group = currentGroup()
    let html = ''
    if (S.tab === 'target' && group) {
      const star = cur.star,
        g = group,
        sub = '<i class="pip" style="color:' + Sky.hue(g, config.light) + '"></i>' + g.region
      html =
        '<div class="headInfo">' +
        heading(
          cur.title,
          star
            ? [btn('group', g.name, 'inline', g.n), star.hip ? 'HIP ' + star.hip : '参考星位']
            : [sub, g.school, g.members.length + ' 星'],
          sq(
            'pin',
            'saved',
            S.marks.has(markKey(g)) ? '取消收藏' : '收藏星官',
            g.n,
            S.marks.has(markKey(g)),
          ) + sq('focus', 'target', '在图上定位'),
        ) +
        '<canvas id="finder" title="选择成员星或定位星官" aria-label="' +
        esc(g.name) +
        '的成员星连线"></canvas>' +
        targetInfo(cur.p) +
        '</div>' +
        bookLink(g, star ? '查读「' + g.core + '」' : '查读《词林》')
      if (star) {
        const rd = read(cur.p)
        html +=
          '<div class="pad">' +
          props([
            ['星官', btn('group', g.name, 'inline', g.n)],
            ['赤经', hours(rd.ra)],
            ['赤纬', degrees(rd.dec)],
            ['视星等', star.cluster ? '—' : star.mag.toFixed(2)],
            [
              '其他星名',
              esc(star.names.filter((t) => t !== cur.title && !t.includes('HIP')).join('、') || '—'),
            ],
          ]) +
          btn('curve', '今日高度曲线', 'wide') +
          '</div>'
      } else {
        html +=
          '<div class="starList"><div class="tableHead"><span>成员星</span><span>HIP</span><span>视星等</span></div>'
        for (const id of g.members) {
          const s = f.atlas.stars[id],
            nm = memberName(s, g)
          const col = s.ci > 0.8 ? '#ffce9d' : s.ci < 0.09 ? '#accdff' : '#e2ebff'
          html += btn(
            'member',
            '<span class="sName"><i style="--s:' +
              clamp(8.7 - s.mag * 0.85, 3.5, 9) +
              'px;--c:' +
              col +
              '"></i><span>' +
              esc(nm) +
              '</span></span><span>' +
              (/^\d{1,6}$/.test(s.hip) ? s.hip : '—') +
              '</span><span>' +
              (s.cluster ? '—' : s.mag.toFixed(2)) +
              '</span>',
            'mRow',
            id,
            'title="' + esc(s.names.join(' · ')) + '"',
          )
        }
        html += '</div>'
      }
    } else if (S.tab === 'target' && cur.body) {
      const b = cur.body,
        i = b.i
      html =
        '<div class="headInfo">' +
        heading(
          b.name,
          [b.nick, b.i < 7 ? (b.retro ? '逆行' : '顺行') : '推算点'],
          sq('focus', 'target', '在图上定位'),
        ) +
        '<canvas data-body="' +
        i +
        '" class="sphere"></canvas>' +
        targetInfo(b.p) +
        '</div>'
      if (b.hit) html += bookLink(b.hit.group, '查读「' + b.hit.group.name + '」')
      html +=
        '<div class="pad">' +
        props([
          ['躔星官', b.hit ? btn('group', b.hit.group.name, 'inline', b.hit.group.n) : '—'],
          ['角距', b.hit ? b.hit.angle.toFixed(3) + '°' : '—'],
          ['宿度', formatMansion(b.mansion)],
          ['黄经', degrees(b.lon)],
          ['赤经', hours(b.ra)],
          ['赤纬', degrees(b.dec)],
          ...(i === 1
            ? [['月相', btn('moon', f.moon.name + ' ' + (100 * f.moon.light).toFixed(1) + '%', 'inline')]]
            : []),
        ]) +
        btn('curve', '今日高度曲线', 'wide') +
        btn('table', '七政四余', 'plainwide') +
        '</div>'
    } else if (S.tab === 'planets') {
      html =
        '<div class="plans"><div class="tableHead"><span>星曜</span><span>宿度</span><span>躔星官</span></div>' +
        f.planets
          .map((p) =>
            btn(
              'body',
              '<span><canvas data-body="' +
                p.i +
                '"></canvas>' +
                p.name +
                '</span><span>' +
                formatMansion(p.mansion) +
                '</span><span>' +
                matchName(p) +
                '</span>',
              'planRow',
              p.i,
              'aria-pressed="' + (S.sel.body === p.i) + '"',
            ),
          )
          .join('') +
        '</div><div class="pad">' +
        btn('ephemeris', icon('table', 17) + '完整星位表', 'wide') +
        '</div>'
    } else {
      const rows = X.Astro.palaceRows(f, S.origin)
      html =
        '<div class="pad"><div class="between"><h3>四柱</h3><span class="meta">' +
        f.calendar.lunar +
        '</span></div><div class="four">' +
        f.calendar.pillars
          .map(
            (s, i) =>
              '<div><small>' +
              '年月日时'[i] +
              '柱</small><p><span>' +
              s[0] +
              '</span><span>' +
              s[1] +
              '</span></p></div>',
          )
          .join('') +
        '</div><div class="switcher bases">' +
        f.pillars
          .map((p, i) =>
            btn(
              'origin',
              (i ? '身度' : '命度') + ' ' + formatMansion(p.mansion),
              '',
              i,
              'aria-pressed="' + (i === S.origin) + '"',
            ),
          )
          .join('') +
        '</div></div><div class="plans">' +
        rows
          .map((p, i) =>
            btn(
              'house',
              '<span>' +
                p.name +
                '</span><span>' +
                formatMansion(p.mansion) +
                '</span><span>' +
                matchName(p) +
                '</span>',
              'houseRow',
              i,
            ),
          )
          .join('') +
        '</div>'
    }
    if (reset || !panel.hasChildNodes()) panel.innerHTML = html
    else {
      const next = document.createElement('template')
      next.innerHTML = html
      syncChildren(panel, next.content)
    }
    panel.scrollTop = top
    paintThumb()
  }

  function update(ms, reset = false) {
    const local = new Date(ms + S.obs.zone * 3600000),
      year = local.getUTCFullYear()
    if (!Number.isFinite(ms) || year < 1600 || year > 2199) {
      stop()
      message('可推演 1600 至 2199 年')
      return
    }
    S.time = ms
    const prev = f
    f = compute(ms, S.obs, S.atlas, S.options)
    if (!animation && S.mode !== 'globe') {
      cam.ra = mod(cam.ra + short(f.site.lst - prev.site.lst))
      if (S.mode === 'zenith') cam.dec = f.site.lat
    }
    if (S.page === 'sky') {
      rail()
      if (!animation) schedule()
      inspector(reset)
    }
  }
  function cancelMotion() {
    if (animation) {
      cancelAnimationFrame(animation.token)
      cam = animation.to
      animation = null
    }
    sky.removeAttribute('data-moving')
  }
  function motion(to, duration = 690) {
    const start = performance.now(),
      from = { ...cam }
    cancelMotion()
    cam = from
    flash = 0
    $('#tip').hidden = true
    if (reduce()) {
      cam = to
      draw()
      return
    }
    sky.dataset.moving = 'true'
    const step = (now) => {
      const t = clamp((now - start) / duration, 0, 1)
      cam = Sky.interpolate(from, to, t * t * (3 - 2 * t))
      if (t >= 1) {
        cam = to
        cancelMotion()
        draw()
        return
      }
      draw(true)
      animation.token = requestAnimationFrame(step)
    }
    animation = { to, token: requestAnimationFrame(step) }
  }
  function showModes() {
    all('button[data-mode]').forEach((b) =>
      setOn(b, S.mode === 'disc' ? b.dataset.mode === 'disc' : b.dataset.mode === 'globe'),
    )
    const lens = $('#perspective')
    lens.hidden = S.mode === 'disc'
    setOn(lens, S.mode === 'zenith')
    lens.innerHTML =
      icon(S.mode === 'zenith' ? 'globe' : 'zenith', 16) + (S.mode === 'zenith' ? '球外' : '仰观')
  }
  function mode(which, reset = false) {
    if (which === S.mode && !reset) return
    const to = Sky.camera(f, which)
    const selected = forSelection()
    if (which === 'globe' && selected) {
      const center = read(selected.p)
      to.ra = center.ra
      to.dec = clamp(center.dec + 7, -80, 80)
    }
    S.mode = which
    showModes()
    motion(to)
  }
  function zoom(scale, cx, cy, fast = false) {
    cancelMotion()
    const w = sky.clientWidth * 0.5,
      h = sky.clientHeight * 0.5,
      k = clamp(cam.zoom * scale, 0.68, 8) / cam.zoom
    cam.dx = (cx ?? w) - w - ((cx ?? w) - w - cam.dx) * k
    cam.dy = (cy ?? h) - h - ((cy ?? h) - h - cam.dy) * k
    cam.zoom *= k
    if (cam.zoom <= 1) {
      cam.dx = cam.dy = 0
    }
    bound()
    schedule(fast)
  }
  function bound() {
    const lim = Math.min(sky.clientHeight, sky.clientWidth) * Math.max(0, cam.zoom - 0.6) * 0.54
    cam.dx = clamp(cam.dx, -lim, lim)
    cam.dy = clamp(cam.dy, -lim, lim)
  }
  function focus(force = true) {
    const target = forSelection()
    if (!target) return
    const view = Sky.projection(sky.clientWidth, sky.clientHeight, cam, config)
    const at = view.point(target.p)
    const on = at && at[0] > 16 && at[1] > 16 && at[0] < view.w - 16 && at[1] < view.h - 16
    if (!force && on) return
    const zoom = force ? clamp(target.g ? 27 / (f.frame.groups[target.g.n].radius + 2) : 3, 1.55, 4.8) : 1
    if (S.mode === 'globe' || !at) {
      if (S.mode !== 'globe') {
        S.mode = 'globe'
        showModes()
      }
      const pt = read(target.p)
      motion({ ...Sky.camera(f, 'globe'), ...{ ra: pt.ra, dec: pt.dec }, zoom }, 520)
    } else {
      const factor = zoom / cam.zoom
      motion({ ...cam, dx: (view.x - at[0]) * factor, dy: (view.y - at[1]) * factor, zoom }, 430)
    }
  }
  function choose(sel, auto = true) {
    const clean =
      sel.body != null
        ? { body: +sel.body }
        : { group: +sel.group, ...(sel.star != null ? { star: +sel.star } : {}) }
    if (!forSelection(clean)) return
    close()
    if (S.page !== 'sky') go('sky')
    cancelMotion()
    S.sel = clean
    S.tab = 'target'
    inspector(true)
    if (auto) focus(false)
    flash = reduce() ? 0 : performance.now()
    if (!animation) {
      const flashAt = flash
      const animate = () => {
        if (flash !== flashAt || animation || S.page !== 'sky') return
        draw()
        if (flashAt && performance.now() - flashAt < 520) requestAnimationFrame(animate)
      }
      animate()
    }
    if (mobile() && auto) stage.scrollIntoView({ block: 'nearest' })
  }
  function useAtlas(id) {
    if (!vaults[id]) return
    const old = currentGroup(),
      prev = f.atlas.stars[S.sel.star]
    S.atlas = id
    set('atlas', id)
    $('#source').value = id
    const atlas = makeAtlas(id)
    if (old) {
      const next = atlas.lookup(old.name)
      const star = prev?.hip ? atlas.starMap.get(prev.hip) : null
      S.sel = { group: (next || atlas.lookup('北斗')).n }
      if (next && star && next.members.includes(star.i)) S.sel.star = star.i
      if (!next) message('此表未收「' + old.name + '」，已定位北斗')
    }
    cancelMotion()
    S.measure = null
    measureUI()
    update(S.time, true)
    if (S.page === 'atlas') catalogPage()
    else if (S.page === 'compare') comparePage()
    else focus(false)
  }
  function playStop() {
    S.playing = false
    clearInterval(playId)
    if (S.page === 'sky') rail()
  }
  function stop() {
    S.live = false
    playStop()
  }
  function manual(ms) {
    if (S.playing) playStop()
    S.live = false
    update(ms)
  }
  function advance(d) {
    const step = $('#step').value
    if (+step) {
      update(S.time + d * +step * 60000)
      return
    }
    const date = new Date(S.time + S.obs.zone * 3600000),
      day = date.getUTCDate()
    date.setUTCDate(1)
    date.setUTCMonth(date.getUTCMonth() + (step === 'month' ? 1 : 12) * d)
    const end = new Date(date)
    end.setUTCMonth(date.getUTCMonth() + 1)
    end.setUTCDate(0)
    date.setUTCDate(Math.min(end.getUTCDate(), day))
    update(date.getTime() - S.obs.zone * 3600000)
  }
  function measureUI() {
    const box = $('#measure'),
      m = S.measure
    setOn($('[data-act=measure]'), m !== null)
    sky.classList.toggle('measuring', !!m)
    box.hidden = !m
    if (m)
      box.innerHTML =
        '<div class="between"><span>' +
        (m.length === 0
          ? '选择测角起点'
          : m.length === 1
            ? '选择测角终点'
            : '角距 ' + gap(...m).toFixed(3) + '°') +
        '</span>' +
        sq('measure', 'close', '结束测角', '', false, 16) +
        '</div>'
  }
  function toggleLayer(k) {
    config[k] = !config[k]
    set('layers', config)
    legend()
    draw()
    const input = $('input[data-layer="' + k + '"]')
    if (input) input.checked = config[k]
  }
  function controls() {
    const box = $('#pop')
    if (!box.hidden) {
      hidePop()
      return
    }
    setOn($('[data-act=layers]'), true)
    box.hidden = false
    const check = (k, t) =>
      '<label class="toggle"><span>' +
      t +
      '</span><input type="checkbox" role="switch" data-layer="' +
      k +
      '" ' +
      (config[k] ? 'checked' : '') +
      '></label>'
    box.innerHTML =
      '<div class="between"><h3>图层</h3>' +
      btn('resetLayers', '重置', 'inline') +
      '</div>' +
      Object.entries({
        lines: '星官连线',
        labels: '星官名称',
        planets: '日月五星',
        points: '四余',
        grid: '赤道坐标网',
        ecliptic: '黄道',
        eq: '天赤道',
        horizon: '地平圈',
        mansions: '二十八宿外环',
        chen: '十二辰次外环',
        field: '背景恒星',
        galaxy: '银河',
        back: '立体背面星点',
      })
        .map(([k, t]) => check(k, t))
        .join('') +
      '<div class="between"><span>标注密度</span>' +
      select('density', { low: '稀疏', normal: '标准', high: '密集' }, config.density, '标注密度') +
      '</div><div class="between"><span>突出星区</span>' +
      select(
        'zone',
        Object.fromEntries([['', '全部'], ...regions.map((n) => [n, n])]),
        config.zone,
        '突出星区',
      ) +
      '</div><label class="rangeLabel">背景极限星等 <span id="magnitude">' +
      config.limit +
      '</span><input type="range" min="3" max="7.55" value="' +
      config.limit +
      '" step=".05" id="limit"></label>'
    $('#density').onchange = (e) => {
      config.density = e.target.value
      set('layers', config)
      draw()
    }
    $('#zone').onchange = (e) => {
      config.zone = e.target.value
      set('layers', config)
      draw()
    }
    $('#limit').oninput = (e) => {
      config.limit = +e.target.value
      $('#magnitude').textContent = config.limit
      set('layers', config)
      schedule()
    }
    all('[data-layer]', box).forEach((n) => (n.onchange = () => toggleLayer(n.dataset.layer)))
  }
  const gestures = new Map()
  let drag = null,
    settle,
    tap = null
  const xy = (e) => {
    const b = sky.getBoundingClientRect()
    return [e.clientX - b.left, e.clientY - b.top]
  }
  function actionPoint(pointerType, pt) {
    const hit = Sky.pick(last, ...pt, pointerType === 'touch' ? 6 : 0)
    if (hit?.sector) {
      sectorDialog(hit.sector)
      return
    }
    if (S.measure) {
      const v = (hit && forSelection(hit.sel)?.p) || last.p.inverse(...pt)
      if (!v) return
      if (S.measure.length === 2) S.measure = []
      S.measure.push(v)
      measureUI()
      draw()
      return
    }
    if (hit) {
      if (
        S.sel.group != null &&
        hit.sel.group === S.sel.group &&
        hit.sel.star == null &&
        S.sel.star == null
      ) {
        readGroup(currentGroup())
        return
      }
      if (hit.sel.body != null && hit.sel.body === S.sel.body) {
        if (hit.sel.body === 1) moonDialog()
        else curve()
        return
      }
      choose(hit.sel, false)
    }
  }
  sky.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || !last) return
    hidePop()
    $('#tip').hidden = true
    cancelMotion()
    tap = null
    flash = 0
    sky.setPointerCapture(e.pointerId)
    const pos = xy(e)
    gestures.set(e.pointerId, pos)
    drag = { pos, cam: { ...cam }, moved: false }
    if (gestures.size === 2) {
      const [a, b] = [...gestures.values()]
      drag.len = Math.hypot(b[0] - a[0], b[1] - a[1])
      drag.moved = true
    }
  })
  sky.addEventListener('pointermove', (e) => {
    if (!last) return
    const v = xy(e),
      [x, y] = v
    if (!gestures.has(e.pointerId) || !drag) {
      if (e.pointerType === 'touch' || animation) return
      const hit = Sky.pick(last, x, y),
        el = $('#tip')
      sky.style.cursor = S.measure ? 'crosshair' : hit ? 'pointer' : 'grab'
      if (!hit) {
        el.hidden = true
        return
      }
      if (hit.sector) {
        const r = hit.sector
        el.innerHTML =
          '<b>' +
          r.branch +
          ' · ' +
          r.name +
          '</b><small>' +
          r.country +
          '分 · ' +
          r.place +
          '野 · ' +
          r.zone +
          '　赤经 ' +
          degrees(hit.ra) +
          '</small>'
      } else {
        const obs = forSelection(hit.sel),
          hz = horizontal(obs.p, f.site)
        el.innerHTML =
          '<b>' +
          esc(obs.title) +
          '</b><small>' +
          hz.dir +
          ' ' +
          hz.az.toFixed(1) +
          '° · 高度 ' +
          formatAlt(hz.alt) +
          '</small>'
      }
      el.hidden = false
      el.style.left = clamp(x + 14, 8, sky.clientWidth - el.offsetWidth - 10) + 'px'
      el.style.top = sky.offsetTop + (y > 86 ? y - el.offsetHeight - 14 : y + 16) + 'px'
      return
    }
    gestures.set(e.pointerId, v)
    if (gestures.size === 2) {
      const [a, b] = [...gestures.values()]
      const len = Math.max(6, Math.hypot(b[0] - a[0], b[1] - a[1]))
      zoom(len / (drag.len || len), (b[0] + a[0]) / 2, (b[1] + a[1]) / 2, true)
      drag.len = len
      return
    }
    const dx = x - drag.pos[0],
      dy = y - drag.pos[1],
      c = drag.cam
    if (Math.hypot(dx, dy) < 4 && !drag.moved) return
    drag.moved = true
    sky.style.cursor = 'grabbing'
    if (S.mode === 'globe') {
      const rate = 61 / Math.max(40, last.p.r)
      cam.ra = mod(c.ra + (dx * rate) / Math.max(0.35, Math.cos(c.dec * D)))
      cam.dec = clamp(c.dec + dy * rate, -90, 90)
    } else if (c.zoom > 1.04 || e.shiftKey) {
      cam.dx = c.dx + dx
      cam.dy = c.dy + dy
      bound()
    } else {
      const angle = (x, y) => Math.atan2(y - last.p.y, x - last.p.x) / D
      const delta = angle(x, y) - angle(...drag.pos)
      if (S.mode === 'zenith') cam.roll = mod(c.roll + delta)
      else cam.ra = mod(c.ra - delta)
    }
    schedule(true)
  })
  function endDrag(e) {
    if (!gestures.has(e.pointerId)) return
    gestures.delete(e.pointerId)
    const saved = drag
    if (gestures.size) {
      drag = { pos: [...gestures.values()][0], cam: { ...cam }, moved: true }
      return
    }
    drag = null
    sky.style.cursor = ''
    if (saved && !saved.moved && e.type === 'pointerup') tap = { type: e.pointerType, at: xy(e) }
    else schedule()
  }
  for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture'])
    sky.addEventListener(evt, endDrag)
  // Touch browsers synthesize a click after pointerup. Opening a dialog in
  // pointerup would allow that same tap to activate a button inside the dialog.
  sky.addEventListener('click', () => {
    const point = tap
    tap = null
    if (point) actionPoint(point.type, point.at)
  })
  sky.onpointerleave = () => {
    $('#tip').hidden = true
  }
  sky.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      $('#tip').hidden = true
      zoom(Math.exp(clamp(-e.deltaY * 0.002, -0.28, 0.28)), ...xy(e), true)
      clearTimeout(settle)
      settle = setTimeout(() => schedule(), 115)
    },
    { passive: false },
  )
  $('#source').onchange = (e) => useAtlas(e.target.value)
  $('#timeline').oninput = (e) =>
    manual(fromLocal(f.calendar.date + 'T00:00:00', S.obs.zone) + Number(e.target.value) * 60000)
  function saveMark(i) {
    const g = f.atlas.groups[+i],
      key = markKey(g)
    if (S.marks.has(key)) S.marks.delete(key)
    else S.marks.add(key)
    set('marks', [...S.marks])
    if (S.page === 'sky') inspector()
    else if (S.page === 'atlas') listGroups()
  }
  function go(page) {
    hidePop()
    close()
    playStop()
    cancelMotion()
    atlasObserver?.disconnect()
    S.page = page
    desk.onclick = null
    desk.scrollTop = 0
    $('#space').hidden = page !== 'sky'
    desk.hidden = page === 'sky'
    all('[data-page]').forEach((b) => setOn(b, b.dataset.page === page))
    if (page === 'sky') {
      desk.innerHTML = ''
      update(S.live ? Date.now() : S.time)
    }
    if (page === 'atlas') catalogPage()
    if (page === 'book') X.Reader.open(desk, null, f.atlas)
    if (page === 'compare') comparePage()
    window.scrollTo(0, 0)
  }
  function full() {
    const on = document.body.classList.toggle('immersive')
    $('[data-act=full]').innerHTML = icon(on ? 'shrink' : 'full')
    if (on) window.scrollTo(0, 0)
    if (on && document.documentElement.requestFullscreen)
      document.documentElement.requestFullscreen().catch(() => {})
    if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {})
  }
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && document.body.classList.contains('immersive')) full()
  })

  function readGroup(g) {
    if (!g) return
    openDialog(icon('book', 20) + '《词林》', '<div id="excerpt"></div>', 'bookModal')
    X.Reader.open($('#excerpt'), g, f.atlas)
  }

  function findDialog() {
    openDialog(
      icon('search') + '查找星体与星官',
      `<div class="modalBody">
    <label class="field">${icon('search', 16)}<input id="finderQuery" placeholder="星官、星名、辰次或 HIP 编号" type="search" maxlength="48" autocomplete="off" aria-label="查找星名"></label>
    <div id="matches"></div></div>`,
      'finderModal',
    )
    const box = $('#matches'),
      input = $('#finderQuery')
    function match() {
      const q = normal(input.value),
        list = []
      const add = (name, info, go, score, color = 'var(--primary)') =>
        list.push({ name, info, go, score, color })
      const rank = (terms) =>
        !q
          ? 0
          : terms.includes(q)
            ? 100
            : terms.some((t) => t.startsWith(q))
              ? 52
              : terms.some((t) => t.includes(q))
                ? 20
                : -1
      const fr = f
      for (const p of fr.planets) {
        const score = rank([
          p.name,
          p.nick,
          ...(p.i === 1 ? ['月', '月球'] : []),
          ...(p.i === 0 ? ['日'] : []),
        ])
        if (score >= 0)
          add(
            p.name,
            p.nick + ' · ' + formatMansion(p.mansion),
            () => choose({ body: p.i }),
            score + 3,
            Orbs.base[p.i],
          )
      }
      for (const s of fr.frame.chen) {
        const score = rank([s.name, s.branch, s.branch + '辰', s.name + '次', s.place, s.country])
        if (q && score >= 0)
          add(
            s.branch + '辰 · ' + s.name + '次',
            s.country + '分 · ' + s.place + '野',
            () => sectorDialog(s),
            score,
          )
      }
      const often = [
        '北斗',
        '南斗',
        '天狼',
        '参宿',
        '心宿',
        '牛宿',
        '织女',
        '河鼓',
        '昴宿',
        '三台',
        '紫微左垣',
      ]
      for (const g of fr.atlas.groups) {
        const score = rank(
          [g.name, g.core, X.Astro.keyFor(g.name), X.Reader.resolve(g), g.region, g.zone].map(normal),
        )
        if ((score >= 0 && q) || (!q && (S.marks.has(markKey(g)) || often.includes(g.name)))) {
          add(
            g.name,
            g.region + ' · ' + g.members.length + ' 星',
            () => choose({ group: g.n }),
            q ? score + 1 : S.marks.has(markKey(g)) ? 60 : 10,
            Sky.hue(g, config.light),
          )
        }
      }
      if (q)
        for (const star of fr.atlas.stars) {
          const score = rank([...star.names, star.hip, star.hip && 'HIP' + star.hip].map(normal))
          if (score < 0 || !star.owners.length) continue
          const g = fr.atlas.groups[star.owners[0]]
          add(
            memberName(star, g),
            g.name + (star.hip ? ' · HIP ' + star.hip : ''),
            () => choose({ group: g.n, star: star.i }),
            score,
            Sky.hue(g, config.light),
          )
        }
      list.sort((a, b) => b.score - a.score)
      box.innerHTML =
        `<p class="searchMeta">${q ? list.length + ' 项匹配' + (list.length > 80 ? ' · 展示前 80 项' : '') : '收藏与常用'}</p>` +
        list
          .slice(0, 80)
          .map(
            (item, i) =>
              `<button class="findHit" data-match="${i}"><i class="pip" style="color:${item.color}"></i><span>${esc(item.name)}</span><small>${esc(item.info)}</small>${icon('next', 14)}</button>`,
          )
          .join('') +
        (list.length ? '' : '<div class="noHits">当前星表没有相符的条目</div>')
      for (const b of all('[data-match]', box)) b.onclick = () => list[+b.dataset.match].go()
      box.scrollTop = 0
    }
    input.oninput = match
    match()
    input.focus()
    modal.onkeydown = (e) => {
      if (e.isComposing) return
      if (e.key === 'Enter' && e.target === input) {
        e.preventDefault()
        $('.findHit', box)?.click()
      }
      if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
        const results = [input, ...all('.findHit', box)]
        const k = results.indexOf(document.activeElement)
        e.preventDefault()
        results[mod(k + (e.key === 'ArrowDown' ? 1 : -1), results.length)].focus()
      }
    }
  }
  let atlasObserver
  const filters = { term: '', region: '', saved: false, order: 'table' }
  function catalogPage() {
    const counts = new Map()
    for (const g of f.atlas.groups) counts.set(g.zone, (counts.get(g.zone) || 0) + 1)
    if (!counts.has(filters.region)) filters.region = ''
    desk.innerHTML = `<section class="gallery">
    <div class="deskHead"><div><h1>星官图录</h1><p class="meta">${f.atlas.groups.length} 组星官　${f.atlas.stars.length} 个星位</p></div>
    <div class="row wrap filterTools"><label class="field">${icon('search', 17)}<input id="filterName" type="search" placeholder="搜索星官、星名或 HIP" maxlength="50" aria-label="筛选星官" value="${esc(filters.term)}"></label>
     ${select('atlasSource', vaults, S.atlas, '选择星表')}${select('order', { table: '星表顺序', stars: '星数从多到少', alt: '高度从高到低' }, filters.order, '排列方式')}
     ${button('favorites', icon('saved', 16, filters.saved) + '收藏', 'ghost')}</div></div>
    <div id="zoneBar" class="chips">${pills([['', '全部星区'], ...regions.filter((n) => counts.has(n)).map((n) => [n, n + ' ' + counts.get(n)])], filters.region, 'region')}</div>
    <div id="cards"></div></section>`
    $('#atlasSource').onchange = (e) => useAtlas(e.target.value)
    $('#order').onchange = (e) => {
      filters.order = e.target.value
      listGroups(true)
    }
    $('#filterName').oninput = (e) => {
      filters.term = e.target.value
      listGroups(true)
    }
    $('#favorites').onclick = () => {
      filters.saved = !filters.saved
      listGroups(true)
    }
    for (const b of all('[data-region]', desk))
      b.onclick = () => {
        filters.region = b.dataset.region
        listGroups(true)
      }
    listGroups(true)
  }
  function listGroups(reset = false) {
    if (S.page !== 'atlas') return
    atlasObserver?.disconnect()
    const grid = $('#cards'),
      pos = reset ? 0 : desk.scrollTop
    const q = normal(filters.term)
    const groups = f.atlas.groups.filter(
      (g) =>
        (!filters.saved || S.marks.has(markKey(g))) &&
        (!filters.region || filters.region === g.zone) &&
        (!q || g.terms.some((t) => t.includes(q)) || normal(X.Reader.resolve(g)).includes(q)),
    )
    const altitude = (g) => horizontal(f.frame.groups[g.n].p, f.site).alt
    if (filters.order === 'alt') groups.sort((a, b) => altitude(b) - altitude(a))
    else if (filters.order === 'stars') groups.sort((a, b) => b.members.length - a.members.length)
    else if (q) groups.sort((a, b) => Number(b.terms.includes(q)) - Number(a.terms.includes(q)))
    setOn($('#favorites'), filters.saved)
    $('#favorites').innerHTML = icon('saved', 16, filters.saved) + '收藏'
    for (const b of all('[data-region]', desk)) setOn(b, b.dataset.region === filters.region)
    grid.innerHTML =
      groups
        .map((g) => {
          const color = Sky.hue(g, config.light),
            on = S.marks.has(markKey(g))
          return `<article class="entryCard" style="--ink:${color}">
      <div class="between">${btn('group', esc(g.name), 'cardHeading', g.n)}${sq('pin', 'saved', on ? '取消收藏' : '收藏', g.n, on, 17)}</div>
      <div class="metadata"><i class="pip"></i>${esc(g.region)} · ${g.members.length} 星 <span>高度 ${formatAlt(altitude(g))}</span></div>
      ${btn('group', '<canvas data-thumb="' + g.n + '"></canvas>', 'diagram', g.n, 'aria-label="在星图上查看' + esc(g.name) + '"')}
      <div class="between cardLinks">${btn('groupBook', icon('book', 15) + '查读词林', '', g.n)}${btn('group', icon('target', 15) + '星图定位', '', g.n)}</div>
      </article>`
        })
        .join('') ||
      `<div class="noHits">${filters.saved ? '这个范围内还没有收藏的星官' : '没有找到对应的星官'}<br>${button('clearFilters', '清除筛选', 'inline')}</div>`
    if (!groups.length)
      $('#clearFilters').onclick = () => {
        Object.assign(filters, { saved: false, term: '', region: '' })
        catalogPage()
      }
    const fr = f
    atlasObserver = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting && target.isConnected)
            Sky.thumbnail(target, fr, fr.atlas.groups[+target.dataset.thumb], null, config.light, true)
        }
      },
      { root: desk, rootMargin: '180px' },
    )
    all('[data-thumb]', grid).forEach((el) => atlasObserver.observe(el))
    desk.scrollTop = pos
  }

  // Each side owns a time and a star table. Object IDs are resolved again in each table.
  let pair = null,
    twinMode = 'disc',
    aligned = true,
    pairSel = null,
    pairViews = []
  function comparePage() {
    const c = forSelection()
    if (!pair) {
      const other = new Date(S.time)
      other.setUTCFullYear(other.getUTCFullYear() + (f.calendar.date.startsWith('2199') ? -1 : 1))
      pair = [
        { time: S.time, atlas: S.atlas },
        { time: +other, atlas: S.atlas },
      ]
      pairSel = c.body ? { body: c.body.i } : { name: c.g.name, hip: c.star?.hip }
    }
    const frameBox = (q, i) => `<section class="chartBox">
     <div class="comparisonHead"><span>${'甲乙'[i]}</span>${datetime('clock' + i, q.time, '盘' + (i + 1) + '时间')}${select('vault' + i, vaults, q.atlas, '盘' + (i + 1) + '星表')}</div>
     <canvas class="twin" id="twin${i}" aria-label="${'甲乙'[i]}盘星图"></canvas>
     <div class="pairSummary" id="summary${i}"></div>
     <div class="cardLinks between">${button('current' + i, '同步当前星图', 'inline')}${button('apply' + i, '在星图中打开' + icon('next', 14), 'inline')}</div>
     </section>`
    desk.innerHTML = `<section class="compareWrap">
    <div class="deskHead"><div><h1>双盘对照</h1><p class="meta">${esc(S.obs.name)}　${zoneLabel(S.obs.zone)}　点击星体，两盘联动</p></div>
     <div class="row wrap twinTools">${button('swap', icon('compare', 17) + '交换', 'ghost')}
      <label class="toggle"><span>对齐视角</span><input role="switch" id="aligned" type="checkbox" ${aligned ? 'checked' : ''}></label>
      <div class="switcher">${pills(
        [
          ['disc', '平面'],
          ['globe', '立体'],
        ],
        twinMode,
        'pose',
        '',
      )}</div></div></div>
    <div class="twinGrid">${pair.map(frameBox).join('')}</div>
    <section class="compareReport"><div class="between"><h3>七政四余</h3><span class="meta" id="offset"></span></div><div id="differences" class="tableContent"></div></section>
   </section>`
    $('#swap').onclick = () => {
      pair.reverse()
      comparePage()
    }
    $('#aligned').onchange = (e) => {
      aligned = e.target.checked
      paintCompare()
    }
    for (const b of all('[data-pose]'))
      b.onclick = () => {
        twinMode = b.dataset.pose
        all('[data-pose]').forEach((t) => setOn(t, t === b))
        paintCompare()
      }
    for (const [i, q] of pair.entries()) {
      const el = $('#clock' + i)
      const revise = () => {
        const t = readInput(el)
        if (!Number.isFinite(t)) return
        q.time = t
        q.atlas = $('#vault' + i).value
        paintCompare()
      }
      el.onchange = revise
      $('#vault' + i).onchange = revise
      $('#current' + i).onclick = () => {
        pair[i] = { time: S.live ? Date.now() : S.time, atlas: S.atlas }
        comparePage()
      }
      $('#apply' + i).onclick = () => {
        if (!Number.isFinite(readInput(el))) return
        const pick = pairViews[i].sel
        S.live = false
        go('sky')
        if (q.atlas !== S.atlas) useAtlas(q.atlas)
        manual(q.time)
        mode(twinMode, true)
        if (pick.body != null || pick.group != null) choose(pick)
      }
      $('#twin' + i).onclick = (e) => {
        const { shot, fr } = pairViews[i],
          target = Sky.pick(shot, e.offsetX, e.offsetY, 3)
        if (!target) return
        if (target.sector) {
          sectorDialog(target.sector, fr)
          return
        }
        const obj = forSelection(target.sel, fr)
        if (!obj) return
        pairSel = obj.body ? { body: obj.body.i } : { name: obj.g.name, hip: obj.star?.hip }
        paintCompare()
      }
    }
    paintCompare()
  }
  function paintCompare() {
    if (S.page !== 'compare' || !$('#twin0')) return
    const states = pair.map(({ time, atlas }) => {
      const fr = compute(time, S.obs, atlas, S.options)
      const g = fr.atlas.lookup(pairSel.name || '')
      const s = pairSel.hip ? fr.atlas.starMap.get(pairSel.hip) : null
      const sel =
        pairSel.body != null
          ? { body: pairSel.body }
          : s
            ? { group: g?.members.includes(s.i) ? g.n : s.owners[0], star: s.i }
            : g
              ? { group: g.n }
              : {}
      const obj = forSelection(sel, fr)
      const camera = Sky.camera(fr, twinMode)
      if (twinMode === 'globe' && obj) {
        const rd = read(obj.p)
        camera.ra = rd.ra
        camera.dec = rd.dec
      }
      return { fr, sel, obj, camera }
    })
    pairViews = states.map(({ fr, sel, obj, camera }, i) => {
      const cam = aligned ? states[0].camera : camera
      const shot = Sky.render($('#twin' + i), fr, cam, sel, { ...config, density: 'low' })
      let card = ''
      if (obj) {
        const hz = horizontal(obj.p, fr.site),
          p = obj.body?.geo || obj.p
        const m = fr.frame.mansionAt(p),
          s = fr.frame.sectorAt(read(p).ra)
        card = `<div><b>${esc(obj.title)}</b><small>${s.branch} · ${s.name}　${formatMansion(m)}</small></div><div><small>${hz.dir}　${hz.az.toFixed(2)}°</small><span>${formatAlt(hz.alt)}</span></div>`
      } else card = `<p class="meta">此表未收「${esc(pairSel.name)}」</p>`
      $('#summary' + i).innerHTML = card
      return { fr, shot, sel, obj, cam }
    })
    const [a, b] = states.map((s) => s.fr)
    $('#offset').textContent =
      '相差 ' +
      (Math.abs(b.ms - a.ms) / DAY).toLocaleString('zh-CN', { maximumFractionDigits: 3 }) +
      ' 天'
    $('#differences').innerHTML =
      `<table class="records"><thead><tr><th>星曜</th><th>甲 · 宿度</th><th>乙 · 宿度</th><th>甲 · 星官</th><th>乙 · 星官</th><th>黄经差</th><th>高度差</th></tr></thead>
     <tbody>${a.planets
       .map((p, i) => {
         const u = b.planets[i]
         return `<tr data-row="${i}" class="${pairSel.body === i ? 'activeRow' : ''}"><td>${button('inspect' + i, p.name, 'inline')}</td><td>${formatMansion(p.mansion)}</td><td>${formatMansion(u.mansion)}</td><td>${matchName(p)}</td><td>${matchName(u)}</td><td class="place">${formatAlt(short(u.lon - p.lon))}</td><td>${formatAlt(u.alt - p.alt)}</td></tr>`
       })
       .join('')}</tbody></table>`
    for (const row of all('[data-row]', desk))
      row.onclick = () => {
        pairSel = { body: Number(row.dataset.row) }
        paintCompare()
      }
  }

  const zoneLabel = (z) =>
    'UTC' +
    (z >= 0 ? '+' : '−') +
    Math.floor(Math.abs(z)) +
    (z % 1 ? ':' + String(Math.round(Math.abs(z % 1) * 60)).padStart(2, '0') : '')
  const readable = (ms, zone = S.obs.zone) => dateTime(ms, zone).replace('T', ' ')
  const button = (id, text, cls = 'solid') =>
    `<button type="button" id="${id}" class="${cls}">${text}</button>`
  const pills = (arr, active, k, cls = 'chip') =>
    arr
      .map(
        ([id, label]) =>
          `<button type="button" class="${cls}" data-${k}="${esc(id)}" aria-pressed="${String(id) === String(active)}">${esc(label)}</button>`,
      )
      .join('')
  const datetime = (id, ms, name = '观测时间') =>
    `<input id="${id}" aria-label="${name}" type="datetime-local" class="control" step="1" min="1600-01-01T00:00:00" max="2199-12-31T23:59:59" value="${dateTime(ms, S.obs.zone)}">`
  function readInput(el) {
    if (!el.value || !el.checkValidity()) {
      el.required = true
      el.reportValidity()
      return NaN
    }
    return fromLocal(el.value, S.obs.zone)
  }
  function fields(name, iconName, html, ok = '应用', extra = '', cls = '') {
    openDialog(
      icon(iconName) + esc(name),
      `<div class="modalBody">${html}<div class="error" role="alert"></div><div class="commands">${extra}<div class="flex1"></div>${btn('close', '取消', 'ghost')}${button('accept', ok)}</div></div>`,
      cls,
    )
    modal.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target.matches('input') && !e.isComposing) {
        e.preventDefault()
        $('#accept')?.click()
      }
    }
  }
  function sectorDialog(s, fr = f) {
    const begin = fr.frame.mansionAt(sphere(s.start, 0)),
      end = fr.frame.mansionAt(sphere(s.end, 0))
    const inside = fr.planets.filter((u) => fr.frame.sectorAt(read(u.geo).ra).i === s.i)
    const crossings = fr.frame.limits.filter((m) => mod(m.angle - s.start) < 30)
    const stars = fr.atlas.groups.filter((g) => fr.frame.sectorAt(fr.frame.groups[g.n].ra).i === s.i)
    const body =
      inside.map((u) => btn('body', u.name + '　' + formatMansion(u.mansion), 'chip', u.i)).join('') ||
      '<span class="meta">此时没有星曜落在这一次内</span>'
    const area = stars.map((g) => btn('group', esc(g.name), 'chip', g.n)).join('')
    openDialog(
      icon('compass') + '十二辰次　' + s.branch + ' · ' + s.name,
      `<div class="modalBody">
    <div class="sectorGrid">${pills(
      fr.frame.chen.map((p) => [p.i, p.branch + ' ' + p.name]),
      s.i,
      'sector',
    )}</div>
    ${props([
      ['分野', s.country + '分 · ' + s.place + '野 · ' + s.zone],
      ['中度赤经', degrees(s.center) + '　' + hours(s.center)],
      ['赤经范围', degrees(s.start) + ' – ' + degrees(s.end)],
      ['宿度范围', formatMansion(begin) + ' – ' + formatMansion(end)],
      ['所跨宿界', crossings.map((t) => t.name + '宿').join(' · ') || '—'],
    ])}
    <h3>七政四余</h3><div class="chips">${body}</div>
    <h3>星官 <small class="meta">${stars.length} 组</small></h3><div class="chips">${area}</div>
    <p class="callout">以虚宿起点后六度为子辰中度，沿赤经平分十二次。星官按成员星的中心划分，星曜按地心赤经划分。立体视图的外圈仍以北极为轴标示赤经。</p>
   </div>`,
    )
    for (const item of all('[data-sector]', modal))
      item.onclick = () => sectorDialog(fr.frame.chen[+item.dataset.sector], fr)
    if (fr !== f)
      for (const item of all('[data-act=group],[data-act=body]', modal))
        item.onclick = (ev) => {
          ev.stopPropagation()
          S.live = false
          go('sky')
          useAtlas(fr.atlas.id)
          manual(fr.ms)
          choose({ [item.dataset.act]: +item.dataset.arg })
        }
  }
  function timeDialog() {
    fields(
      '观测时刻',
      'calendar',
      `<label class="cap">${esc(S.obs.name)}　${zoneLabel(S.obs.zone)}${datetime('timeValue', S.time)}</label>
    <div class="chips" style="margin-top:14px">${pills(
      [
        [-24, '前一天'],
        [-1, '前一小时'],
        [1, '后一小时'],
        [24, '后一天'],
      ],
      null,
      'jump',
    )}</div>
    <div id="clockPreview" class="callout"></div>`,
      '定位时间',
      button('timeLive', '回到实时', 'inline'),
    )
    const input = $('#timeValue')
    const show = () => {
      const ms = fromLocal(input.value, S.obs.zone)
      if (!input.checkValidity() || !Number.isFinite(ms)) {
        $('#clockPreview').textContent = '请选择 1600 至 2199 年之间的时刻'
        return
      }
      const cal = X.Astro.calendric(ms, S.obs.zone)
      $('#clockPreview').textContent = cal.lunar + '　' + cal.pillars.join('　')
    }
    show()
    input.oninput = show
    all('[data-jump]', modal).forEach(
      (node) =>
        (node.onclick = () => {
          const t = readInput(input)
          if (Number.isFinite(t)) {
            input.value = dateTime(t + +node.dataset.jump * 3600000, S.obs.zone)
            show()
          }
        }),
    )
    $('#accept').onclick = () => {
      const t = readInput(input)
      if (Number.isFinite(t)) {
        close()
        manual(t)
      }
    }
    $('#timeLive').onclick = () => {
      close()
      playStop()
      S.live = true
      update(Date.now())
    }
  }
  function locationDialog() {
    const num = (id, cap, min, max, value, step = 'any') =>
      `<label class="cap">${cap}<input class="control" required type="number" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`
    fields(
      '观测地点',
      'pin',
      `<div class="cities">${pills(
        observatories.map((o, i) => [i, o.name]),
        observatories.findIndex((o) => o.name === S.obs.name),
        'place',
        '',
      )}</div>
    <div class="pairInputs">
    <label class="cap">地点名称<input class="control" id="placeName" value="${esc(S.obs.name)}" maxlength="16" placeholder="自定义"></label>
    ${num('tz', '时区偏移（小时）', -12, 14, S.obs.zone, 0.25)}
    ${num('lat', '纬度（北正南负）', -90, 90, S.obs.lat)}
    ${num('lon', '经度（东正西负）', -180, 180, S.obs.lon)}</div>
    <p class="callout">按固定的 UTC 偏移显示当地时间，夏令时请手动调节。更换地点会保留同一观测瞬间。</p>`,
      '更换地点',
    )
    const places = all('[data-place]', modal)
    for (const n of places)
      n.onclick = () => {
        const o = observatories[+n.dataset.place]
        $('#placeName').value = o.name
        $('#lat').value = o.lat
        $('#lon').value = o.lon
        $('#tz').value = o.zone
        places.forEach((b) => setOn(b, b === n))
      }
    for (const input of all('input', modal)) input.oninput = () => places.forEach((b) => setOn(b, false))
    $('#accept').onclick = () => {
      for (const n of all('input', modal)) if (!n.reportValidity()) return
      const o = {
        name: $('#placeName').value.trim() || '自定义',
        lat: +$('#lat').value,
        lon: +$('#lon').value,
        zone: +$('#tz').value,
      }
      if (!/^(1[6-9]|2[01])/.test(dateTime(S.time, o.zone))) {
        $('.error', modal).textContent = '换算后超出时间范围，请先调整观测时刻。'
        return
      }
      S.obs = o
      set('observatory', o)
      close()
      update(S.time, true)
      $('#city').textContent = o.name
      if (S.page === 'compare') comparePage()
      else if (S.page === 'atlas') listGroups()
    }
  }
  function licensePanel() {
    const text = $('#projectLicense').content.textContent.trim()
    const parts = text.split(/\n{2,}/).map((block, i) => {
      if (!i) {
        const [title, owner] = block.split('\n')
        return '<h3>' + esc(title) + '</h3><small>' + esc(owner) + '</small>'
      }
      if (/^[一二三四五六七八九十]+、/.test(block)) return '<h4>' + esc(block) + '</h4>'
      const rule = block.match(/^(\d+\. [^。]+。)([\s\S]*)$/)
      if (rule) return '<p><strong>' + esc(rule[1]) + '</strong>' + esc(rule[2]) + '</p>'
      return '<p>' + esc(block) + '</p>'
    })
    return `<details id="licensePanel">
      <summary>使用许可 <small>个人非商用</small>${icon('down', 15)}</summary>
      <article class="licenseBody">${parts.join('')}</article>
    </details>`
  }
  function settings() {
    const flag = (name, label) =>
      `<label class="toggle"><span>${label}</span><input type="checkbox" id="${name}" role="switch" ${S.options[name] ? 'checked' : ''}></label>`
    fields(
      '观测设置',
      'tune',
      `
   <div class="between"><h3>星曜与星官的最大角距</h3><b class="accent" id="angleValue">${S.options.limit}°</b></div>
   <input id="angleRange" type="range" aria-label="最大角距" min=".5" max="30" step=".5" value="${S.options.limit}">
   ${flag('starsOnly', '只匹配成员星，忽略连线') + flag('hideMansions', '匹配时排除二十八宿主星官')}
   <hr class="splitLine"><h3>盘面读法</h3>
   <p class="desc">方位角从正北起向东递增。高度为几何高度，负值表示天体位于地平线下。盘面星点按观测地绘制，宿度与星官匹配按地心位置计算。</p>
   <p class="desc">点外圈的辰次可查分野与星官。平面模式以北天极为中心，立体模式拖动可查看背面，仰观模式显示当地地平线以上的星空。</p>
   <p class="desc">命度按卯时从太阳黄经起算，每个时辰递增三十度。身度取月亮黄经。十二宫等分，四余为推算位置，四柱按所选时区换日。</p>
   <h3>快捷键</h3><p class="desc"><kbd>/</kbd> 搜索　<kbd>R</kbd> 还原　<kbd>L</kbd> 图层　<kbd>M</kbd> 测角<br><kbd>F</kbd> 全屏　<kbd>空格</kbd> 播放　<kbd>Esc</kbd> 返回</p>
   ${licensePanel()}`,
      '保存设置',
      button('ruleReset', '恢复默认', 'inline'),
    )
    const legal = $('#licensePanel')
    legal.ontoggle = () => {
      if (legal.open)
        modal.scrollTop +=
          legal.getBoundingClientRect().top - $('.modalHead', modal).getBoundingClientRect().bottom - 12
    }
    const range = $('#angleRange')
    range.oninput = () => ($('#angleValue').textContent = range.value + '°')
    $('#ruleReset').onclick = () => {
      range.value = 10
      range.oninput()
      $('#starsOnly').checked = $('#hideMansions').checked = false
    }
    $('#accept').onclick = () => {
      S.options = {
        limit: +range.value,
        starsOnly: $('#starsOnly').checked,
        hideMansions: $('#hideMansions').checked,
      }
      set('rules', S.options)
      close()
      update(S.time)
      if (S.page === 'compare') paintCompare()
    }
  }

  function moonDialog() {
    const snap = S.time,
      obs = { ...S.obs }
    let ms = snap,
      monthStart,
      monthEnd
    fields(
      '月相推演',
      'moon',
      `
    <div class="phaseHero"><canvas id="fullMoon" aria-label="当前月面"></canvas><div>
    <h3 id="moonName"></h3><strong id="illumination"></strong><span id="orbDate"></span></div></div>
    <div id="moonInfo"></div>
    <div class="between">
     ${button('lastMonth', icon('prior', 17) + '上一朔望月', 'inline')}
     ${button('nextMonth', '下一朔望月' + icon('next', 17), 'inline')}</div>
    <input type="range" min="0" max="10000" value="0" step="1" id="daySlider" aria-label="月相时刻">
    <div id="lunarPhases"></div>`,
      '应用到星图',
      button('resetMoon', '回到盘面', 'inline'),
    )
    const slide = $('#daySlider')
    const show = () => {
      const site = X.Astro.makeSite(ms, obs),
        moon = X.Astro.phase(site.t)
      $('#moonName').textContent = moon.name
      $('#illumination').textContent = '照明 ' + (moon.light * 100).toFixed(2) + '%'
      $('#orbDate').textContent = readable(ms, obs.zone).slice(0, 16)
      $('#moonInfo').innerHTML = props([
        ['月龄', ((ms - monthStart) / DAY).toFixed(2) + ' 天'],
        ['地月距离', Math.round(moon.distance).toLocaleString('zh-CN') + ' km'],
        ['日月黄经差', degrees(moon.angle)],
      ])
      slide.value = Math.round(((ms - monthStart) / (monthEnd - monthStart)) * 10000)
      slide.setAttribute('aria-valuetext', readable(ms))
      Orbs.badge($('#fullMoon'), 1, { site, moon })
      const year = +dateTime(ms, obs.zone).slice(0, 4)
      $('#accept').disabled = year < 1600 || year > 2199
      $('#lastMonth').disabled = +dateTime(monthStart, obs.zone).slice(0, 4) < 1600
      $('#nextMonth').disabled = +dateTime(monthEnd, obs.zone).slice(0, 4) > 2199
      for (const node of all('[data-lunar]', modal))
        setOn(node, Math.abs(ms - Number(node.dataset.lunar)) < DAY * 0.015)
    }
    const cycle = (base) => {
      const first = A.SearchMoonPhase(0, new Date(base), -32)
      const times = [
        first,
        ...[90, 180, 270, 0].map((angle) => A.SearchMoonPhase(angle, first.AddDays(1), 32)),
      ]
      monthStart = first.date.getTime()
      monthEnd = times[4].date.getTime()
      ms = clamp(base, monthStart, monthEnd)
      $('#lunarPhases').innerHTML = times
        .map(
          ({ date }, i) =>
            `<button data-lunar="${date.getTime()}"><canvas></canvas><span>${['朔', '上弦', '望', '下弦', '朔'][i]}</span><small>${dateTime(+date, obs.zone).slice(5, 10).replace('-', '/')}</small></button>`,
        )
        .join('')
      for (const item of all('[data-lunar]', modal)) {
        const t = Number(item.dataset.lunar),
          site = X.Astro.makeSite(t, obs)
        Orbs.badge($('canvas', item), 1, { site, moon: X.Astro.phase(site.t) })
        item.title = readable(t, obs.zone)
        item.onclick = () => {
          ms = t
          show()
        }
      }
      show()
    }
    cycle(snap)
    slide.oninput = () => {
      ms = monthStart + ((monthEnd - monthStart) * Number(slide.value)) / 10000
      show()
    }
    $('#lastMonth').onclick = () => cycle(monthStart - 15 * DAY)
    $('#nextMonth').onclick = () => cycle(monthEnd + 14 * DAY)
    $('#resetMoon').onclick = () => cycle(snap)
    $('#accept').onclick = () => {
      close()
      manual(ms)
      choose({ body: 1 })
    }
  }
  function curve() {
    const fr = f,
      obj = forSelection(),
      { body } = obj,
      obs = { ...S.obs }
    const start = fromLocal(fr.calendar.date + 'T00:00:00', obs.zone)
    const siteObserver = new A.Observer(obs.lat, obs.lon, 0)
    const observe = (ms) => {
      const site = X.Astro.makeSite(ms, obs)
      let p = obj.p
      if (body?.body) {
        const u = A.Equator(body.body, site.t, siteObserver, true, true)
        p = sphere(u.ra * 15, u.dec)
      } else if (body) p = X.Astro.extraPoint(site.t, body.i)
      return { ms, ...horizontal(p, site) }
    }
    const path = Array.from({ length: 145 }, (_, i) => observe(start + (i * DAY) / 144))
    const crossings = []
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      if (a.alt < 0 === b.alt < 0) continue
      let lo = a.ms,
        hi = b.ms
      for (let j = 0; j < 14; j++) {
        const t = (lo + hi) / 2
        if (observe(t).alt < 0 === a.alt < 0) lo = t
        else hi = t
      }
      crossings.push([a.alt < 0 ? '升起' : '落下', readable(Math.round(hi / 1000) * 1000).slice(11)])
    }
    const high = path.reduce((q, z) => (z.alt > q.alt ? z : q))
    let t = fr.ms
    fields(
      obj.title + ' · 高度曲线',
      'compass',
      `
     <div class="between"><span class="meta">${esc(obs.name)} · ${fr.calendar.date}</span><span class="meta">${zoneLabel(obs.zone)}</span></div>
     <div id="heightReadout"></div><canvas id="graph" aria-label="一日高度曲线"></canvas>
     <input aria-label="查看当日高度" id="atMinute" type="range" min="0" max="1439" step="1" value="${Math.floor((t - start) / 60000)}">
     ${props([...crossings, ...(!crossings.length ? [['可见区间', high.alt > 0 ? '全天在地平线上方' : '全天在地平线下方']] : []), ['最高采样点', readable(high.ms).slice(11, 16) + ' · ' + formatAlt(high.alt)]])}
     <p class="desc">拖动曲线或滑块查看时刻。高度角按当地几何地平线计算。</p>`,
      '应用到星图',
    )
    const canvas = $('#graph'),
      slide = $('#atMinute')
    function drawGraph() {
      const q = observe(t)
      $('#heightReadout').innerHTML =
        `<strong>${readable(t).slice(11)}</strong><span>${q.dir}　${q.az.toFixed(2)}°</span><b>${formatAlt(q.alt)}</b>`
      const g = canvas.getContext('2d'),
        w = canvas.clientWidth,
        h = canvas.clientHeight,
        r = Math.min(2, devicePixelRatio)
      canvas.width = Math.round(w * r)
      canvas.height = Math.round(h * r)
      g.scale(r, r)
      const x = (ms) => 34 + ((ms - start) * (w - 49)) / DAY,
        y = (d) => 12 + ((90 - d) * (h - 39)) / 180
      const style = getComputedStyle(document.documentElement)
      const dim = style.getPropertyValue('--dim'),
        fg = style.getPropertyValue('--primary')
      const at = (a, b, c, d, col, width = 1) => {
        g.strokeStyle = col
        g.lineWidth = width
        g.beginPath()
        g.moveTo(a, b)
        g.lineTo(c, d)
        g.stroke()
      }
      g.font = '11px system-ui,sans-serif'
      g.textAlign = 'right'
      g.textBaseline = 'middle'
      g.fillStyle = dim
      for (const d of [-90, -45, 0, 45, 90]) {
        at(34, y(d), w - 15, y(d), dim + (d === 0 ? 'c2' : '30'))
        g.fillText(d + '°', 28, y(d))
      }
      g.textAlign = 'center'
      for (let i = 0; i <= 24; i += 4)
        g.fillText(String(i).padStart(2, '0'), x(start + (DAY * i) / 24), h - 10)
      const color = style.getPropertyValue('--aqua')
      g.beginPath()
      for (const q of path) g.lineTo(x(q.ms), y(q.alt))
      g.strokeStyle = color
      g.lineWidth = 1.8
      g.stroke()
      g.lineTo(x(start + DAY), y(-90))
      g.lineTo(34, y(-90))
      g.closePath()
      const fill = g.createLinearGradient(0, y(90), 0, y(-90))
      fill.addColorStop(0, color + '57')
      fill.addColorStop(1, color + '04')
      g.fillStyle = fill
      g.fill()
      at(x(t), y(-90), x(t), y(90), fg, 1)
      g.beginPath()
      g.arc(x(t), y(q.alt), 4, 0, 2 * Math.PI)
      g.fillStyle = fg
      g.fill()
    }
    slide.oninput = () => {
      t = start + Number(slide.value) * 60000
      drawGraph()
    }
    const change = (e) => {
      slide.value = Math.round(((e.offsetX - 34) / (canvas.clientWidth - 49)) * 1440)
      slide.oninput()
    }
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId)
      change(e)
    }
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) change(e)
    }
    $('#accept').onclick = () => {
      close()
      manual(t)
    }
    drawGraph()
  }

  function ephemeris() {
    const fr = f
    openDialog(
      icon('table') + '七政四余星位',
      `<div class="modalBody">
    <div class="between wrap"><span class="desc">${esc(fr.site.name)} · ${readable(fr.ms)} · ${zoneLabel(fr.site.zone)}</span>${button('savePositions', icon('download', 16) + '星位表', 'ghost')}</div>
     <div class="tableContent"><table class="records"><thead>
     <tr>${['星曜', '辰次', '宿度', '躔星官', '角距', '黄经', '赤经', '赤纬', '方位角', '高度角'].map((k) => '<th>' + k + '</th>').join('')}</tr></thead>
     <tbody>${fr.planets
       .map((p) => {
         const t = fr.frame.sectorAt(read(p.geo).ra)
         return `<tr><td>${btn('body', '<canvas data-eph="' + p.i + '"></canvas>' + p.name, '', p.i)}${p.retro ? ' <small class="accent">逆</small>' : ''}</td><td>${t.branch} · ${t.name}</td>
       <td>${formatMansion(p.mansion)}</td><td>${p.hit ? btn('group', esc(p.hit.group.name), 'inline', p.hit.i) : '—'}</td>
       <td>${p.hit ? p.hit.angle.toFixed(3) + '°' : '—'}</td><td>${degrees(p.lon)}</td><td>${hours(p.ra)}</td><td>${degrees(p.dec)}</td>
       <td>${p.az.toFixed(2)}°</td><td class="${p.alt >= 0 ? 'place' : ''}">${formatAlt(p.alt)}</td></tr>`
       })
       .join(
         '',
       )}</tbody></table></div><p class="desc" style="margin-top:13px">赤经、赤纬和地平坐标为观测地所见位置。辰次、宿度、黄经和星官按地心位置计算。</p>
    </div>`,
      'fullTable',
    )
    all('canvas[data-eph]', modal).forEach((canvas) => Orbs.badge(canvas, +canvas.dataset.eph, fr))
    $('#savePositions').onclick = () => saveCsv(fr)
  }
  function saveFile(content, name) {
    const url = URL.createObjectURL(content),
      anchor = document.createElement('a')
    anchor.href = url
    anchor.download = name
    modal.append(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 35000)
  }
  const suffix = (fr) => dateTime(fr.ms, fr.site.zone).replace(/[-:]/g, '').replace('T', '-')
  function saveCsv(fr) {
    const rows = [
      [
        '当地时间',
        'UTC偏移(h)',
        '纬度(°)',
        '经度(°)',
        '星表',
        '星曜',
        '状态',
        '辰',
        '次',
        '宿',
        '入宿度(°)',
        '星官',
        '角距(°)',
        '地心黄经(°)',
        '地心黄纬(°)',
        '站心赤经(°)',
        '站心赤纬(°)',
        '方位角(°)',
        '高度角(°)',
      ],
    ]
    for (const p of fr.planets) {
      const t = fr.frame.sectorAt(read(p.geo).ra)
      rows.push([
        readable(fr.ms, fr.site.zone),
        fr.site.zone,
        fr.site.lat,
        fr.site.lon,
        vaults[fr.atlas.id],
        p.name,
        p.i >= 7 ? '推算点' : p.retro ? '逆行' : '顺行',
        t.branch,
        t.name,
        p.mansion.name,
        p.mansion.offset.toFixed(6),
        p.hit?.group.name || '',
        p.hit?.angle.toFixed(6) || '',
        ...[p.lon, p.lat, p.ra, p.dec, p.az, p.alt].map((v) => v.toFixed(6)),
      ])
    }
    const str = rows
      .map((r) => r.map((s) => '"' + String(s).replaceAll('"', '""') + '"').join(','))
      .join('\r\n')
    saveFile(
      new Blob(['\ufeff', str], { type: 'text/csv;charset=utf-8' }),
      '天命星盘-星位表-' + suffix(fr) + '.csv',
    )
  }
  function exportDialog() {
    const fr = f,
      view = { ...cam },
      sel = S.sel.body != null ? { ...S.sel, group: planet(S.sel.body).hit?.group.n } : { ...S.sel }
    const dual = S.page === 'compare' && pairViews.length === 2
    const items = dual ? pairViews : [{ fr, cam: view, sel }]
    const title = dual
      ? '双盘对照'
      : vaults[S.atlas] + ' · ' + { disc: '平面', globe: '立体', zenith: '仰观' }[S.mode]
    openDialog(
      icon('download') + '导出星图',
      `<div class="modalBody">
      <div class="between"><span>${title}</span>${select('exportScale', { 1: '标准', 2: '高清', 3: '超清' }, 2, '图片清晰度')}</div>
      <canvas id="imagePreview" aria-label="导出预览"></canvas>
      <label class="toggle"><span>附上观测地点与时间</span><input type="checkbox" role="switch" id="stamp" checked></label>
      <label class="toggle"><span>显示选中星体</span><input type="checkbox" role="switch" id="emphasis" checked></label>
      <div class="commands">${button('csv', '星位表 CSV', 'ghost')}${button('makeImage', icon('download', 16) + '保存 PNG', 'solid')}</div><div class="error" role="alert"></div></div>`,
    )
    function paint(ratio, canvas) {
      const span = dual ? 780 : 900,
        foot = $('#stamp').checked ? 84 : 0,
        w = span * items.length,
        h = span + foot
      canvas.width = Math.round(ratio * w)
      canvas.height = Math.round(ratio * h)
      const g = canvas.getContext('2d')
      g.scale(ratio, ratio)
      const mark = $('#emphasis').checked
      const color = config.light ? '#ebf0f6' : '#080c18'
      g.fillStyle = color
      g.fillRect(0, 0, w, h)
      for (const [i, o] of items.entries()) {
        const cam = { ...o.cam },
          tile = document.createElement('canvas')
        const orig = dual ? o.shot.p : last.p
        const factor = span / Math.min(orig.w, orig.h)
        cam.dx *= factor
        cam.dy *= factor
        Sky.render(tile, o.fr, cam, mark ? o.sel : {}, config, {
          width: span,
          height: span,
          scale: ratio,
          solid: true,
          measure: dual ? null : S.measure,
        })
        g.drawImage(tile, i * span, 0, span, span)
        if (foot) {
          const u = o.fr,
            center = (i + 0.5) * span
          g.fillStyle = config.light ? '#223758' : '#f9dfbf'
          g.textAlign = 'center'
          g.font = '600 23px "Songti SC",serif'
          g.fillText('天命星盘　·　' + vaults[u.atlas.id], center, span + 25)
          g.font = '16px system-ui,sans-serif'
          g.fillStyle = config.light ? '#566884' : '#c1cbdf'
          g.fillText(
            u.site.name + '　' + readable(u.ms, u.site.zone) + '　' + zoneLabel(u.site.zone),
            center,
            span + 56,
          )
        }
      }
      return canvas
    }
    const save = $('#makeImage'),
      image = $('#imagePreview'),
      error = $('.error', modal)
    let generation = 0,
      ready = null
    function preview() {
      const number = ++generation
      ready = null
      save.disabled = true
      error.textContent = ''
      const ratio = Number($('#exportScale').value)
      // Prepare the image before the click to keep the download within the user gesture.
      try {
        paint(ratio, image)
        image.toBlob((blob) => {
          if (number !== generation || !image.isConnected) return
          if (!blob) {
            error.textContent = '图像生成失败，请改用较低清晰度'
            return
          }
          ready = blob
          save.disabled = false
        }, 'image/png')
      } catch {
        error.textContent = '图像生成失败，请改用较低清晰度'
      }
    }
    $('#stamp').onchange = $('#emphasis').onchange = $('#exportScale').onchange = preview
    $('#csv').onclick = () => saveCsv(items[0].fr)
    if (dual) {
      $('#csv').textContent = '甲 CSV'
      $('#csv').insertAdjacentHTML('afterend', button('csvB', '乙 CSV', 'ghost'))
      $('#csvB').onclick = () => saveCsv(items[1].fr)
    }
    save.onclick = () => {
      if (!ready) return
      saveFile(ready, '天命星盘-' + (dual ? '双盘-' : '') + suffix(items[0].fr) + '.png')
      close()
    }
    preview()
  }

  const actions = {
    brand: () => {
      go('sky')
      mode('disc', true)
    },
    theme: () => {
      config.light = !config.light
      set('layers', config)
      switchTheme()
      if (S.page === 'sky') {
        legend()
        rail()
        draw()
        inspector()
      } else if (S.page === 'atlas') listGroups()
      else if (S.page === 'compare') paintCompare()
    },
    pin: saveMark,
    focus: () => focus(true),
    home: () => mode(S.mode, true),
    full,
    member: (id) => choose({ group: currentGroup().n, star: +id }),
    group: (n) => choose({ group: +n }),
    body: (i) => choose({ body: +i }),
    sector: (i) => sectorDialog(f.frame.chen[+i]),
    table: () => {
      S.tab = 'planets'
      inspector(true)
    },
    house: (i) => {
      const a = X.Astro.palaceRows(f, S.origin)[+i]
      if (a.hit) choose({ group: a.hit.i })
      else message('没有角距范围内的星官')
    },
    origin: (v) => {
      S.origin = +v
      inspector()
    },
    now: () => {
      const live = !S.live
      playStop()
      S.live = live
      update(live ? Date.now() : S.time)
    },
    back: () => {
      stop()
      advance(-1)
    },
    forward: () => {
      stop()
      advance(1)
    },
    play: () => {
      if (S.playing) {
        playStop()
        return
      }
      S.live = false
      S.playing = true
      advance(1)
      if (S.playing) playId = setInterval(() => advance(1), 620)
    },
    plus: () => zoom(1.28),
    minus: () => zoom(1 / 1.28),
    layers: controls,
    toggle: toggleLayer,
    resetLayers: () => {
      Object.assign(config, defaults)
      set('layers', config)
      hidePop()
      controls()
      legend()
      draw()
    },
    measure: () => {
      S.measure = S.measure ? null : []
      measureUI()
      draw()
    },
    zenith: () => mode(S.mode === 'zenith' ? 'globe' : 'zenith'),
    close,
    time: () => timeDialog(),
    location: () => locationDialog(),
    config: () => settings(),
    find: () => findDialog(),
    groupBook: (n) => readGroup(f.atlas.groups[n]),
    moon: () => moonDialog(),
    curve: () => curve(),
    export: () => exportDialog(),
    ephemeris: () => ephemeris(),
  }
  document.addEventListener('click', (e) => {
    const node = e.target.closest('button')
    if (!e.target.closest('#pop,[data-act="layers"]')) hidePop()
    if (e.target.id === 'finder' && thumb) {
      const [dist, n] = [...thumb]
        .map(([i, [x, y]]) => [Math.hypot(e.offsetX - x, e.offsetY - y), i])
        .sort((a, b) => a[0] - b[0])[0]
      if (dist < 12) actions.member(n)
      else focus(true)
    }
    if (!node) return
    const d = node.dataset
    if (d.page) go(d.page)
    else if (d.tab) {
      S.tab = d.tab
      inspector(true)
    } else if (d.mode) mode(d.mode)
    else if (d.act && actions[d.act]) actions[d.act](d.arg, node)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.open) {
      if (!$('#pop').hidden) hidePop()
      else if (S.measure) actions.measure()
      else if (document.body.classList.contains('immersive')) full()
      else if (S.page !== 'sky') go('sky')
      return
    }
    if (modal.open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
    if (e.key === '/' || (e.key === 'k' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault()
      findDialog()
      return
    }
    if (S.page !== 'sky' || e.ctrlKey || e.metaKey) return
    if (e.key === ' ' && e.target.tagName === 'BUTTON') return
    const act = {
      '+': 'plus',
      '=': 'plus',
      '-': 'minus',
      ' ': 'play',
      r: 'home',
      f: 'full',
      m: 'measure',
      l: 'layers',
    }[e.key.toLowerCase()]
    if (act) {
      e.preventDefault()
      actions[act]()
    }
    if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      cancelMotion()
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const n = e.key === 'ArrowRight' ? 6 : -6
        if (S.mode === 'zenith') cam.roll = mod(cam.roll + n)
        else cam.ra = mod(cam.ra + n)
      } else if (S.mode === 'globe') cam.dec = clamp(cam.dec + (e.key === 'ArrowUp' ? 6 : -6), -90, 90)
      else zoom(e.key === 'ArrowUp' ? 1.15 : 1 / 1.15)
      schedule()
    }
  })
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      const b = modal.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) close()
    }
  })
  const resize = () => {
    if (S.page === 'sky') {
      schedule()
      tickMarks()
      paintThumb()
    } else if (S.page === 'atlas' && atlasObserver) {
      for (const el of all('[data-thumb]', desk)) {
        atlasObserver.unobserve(el)
        atlasObserver.observe(el)
      }
    } else if (S.page === 'compare') paintCompare()
  }
  new ResizeObserver(resize).observe(stage)
  new ResizeObserver(() => {
    if (S.page === 'sky') paintThumb()
  }).observe(panel)
  window.addEventListener('resize', resize)
  const liveRefresh = () => {
    if (!document.hidden && S.live && S.page === 'sky' && !animation && !drag) update(Date.now())
  }
  // Follow wall-clock boundaries even after pausing, resuming or changing the system time.
  let tickTimer
  function queueTick() {
    clearTimeout(tickTimer)
    if (document.hidden) return
    tickTimer = setTimeout(
      () => {
        liveRefresh()
        queueTick()
      },
      1010 - (Date.now() % 1000),
    )
  }
  document.addEventListener('visibilitychange', () => {
    liveRefresh()
    queueTick()
  })
  queueTick()
  $('#source').value = S.atlas
  switchTheme()
  legend()
  showModes()
  inspector()
  rail()
  draw()
  Orbs.ready.then(() => {
    schedule()
    paintThumb()
    rail()
  })
})(globalThis.XH, globalThis.Astronomy)
