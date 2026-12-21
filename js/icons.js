/*! 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。 */
;((X) => {
  const paths = {
    link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.8 1.8M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.8-1.8',
    out: 'M13 4h7v7M20 4 10 14M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
    sky: 'M12 2v3m0 14v3m-10-10h3m14 0h3 M13 6l1.5 4.5L19 12l-4.5 1.5L13 18l-1.5-4.5L7 12l4.5-1.5Z M6 4a10 10 0 0 0 0 16m11 0a10 10 0 0 0 0-16',
    grid: 'M4 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm11 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM4 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1Zm13.5-.9.95 3.45L22 17.5l-3.55.95L17.5 22l-.95-3.55L13 17.5l3.55-.95Z',
    compare:
      'M9 4a8 8 0 1 0 0 16M15 4a8 8 0 1 1 0 16 M12 2v20M8 8c-2 2.5-2 5.5 0 8m8-8c2 2.5 2 5.5 0 8',
    book: 'M12 6c-3-2-6-2.8-10-2v15c4-.8 7 0 10 2 3-2 6-2.8 10-2V4c-4-.8-7 0-10 2Zm0 0v15',
    search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM16 16l5 5',
    pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19m0-14-1.5 1.5m-11 11L5 19m12-7a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
    moon: 'M21 14a9.3 9.3 0 1 1-11-11c-1.9 7.3 3.8 13 11 11Z',
    down: 'M6 9l6 6 6-6',
    next: 'M9 6l6 6-6 6',
    prior: 'm15 6-6 6 6 6',
    info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.4',
    download: 'M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
    tune: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h3m4 0h11M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm-7 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    disc: 'M22 12c0 4-4.5 7-10 7S2 16 2 12s4.5-7 10-7 10 3 10 7Zm-5 0c0 1.5-2 3-5 3s-5-1.5-5-3 2-3 5-3 5 1.5 5 3Z',
    globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20m-10-10c-6 5-6 15 0 20 6-5 6-15 0-20Z',
    zenith: 'M2 18a10 10 0 0 1 20 0M2 18h20M12 10v6M9 13l3-3 3 3',
    layers: 'M2 7l10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
    ruler: 'M2 16 16 2l6 6L8 22zM6 12l3 3m1-7 2 2m2-6 3 3',
    home: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
    full: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
    shrink: 'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6',
    plus: 'M5 12h14M12 5v14',
    minus: 'M5 12h14',
    target:
      'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM12 1v4m0 14v4M1 12h4m14 0h4',
    saved: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1Z',
    close: 'm5 5 14 14M19 5 5 19',
    check: 'm4 12 5 5L20 6',
    prev: 'M5 5v14M19 5 8 12l11 7Z',
    skip: 'M19 5v14M5 5l11 7-11 7Z',
    play: 'M6 4.5v15a.8.8 0 0 0 1.2.7l12.5-7.5a.8.8 0 0 0 0-1.4L7.2 3.8a.8.8 0 0 0-1.2.7Z',
    pause: 'M7 5h3v14H7zm7 0h3v14h-3z',
    clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l4 2',
    calendar:
      'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM8 3v4m8-4v4M3 10h18',
    compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM8 16l2-6 6-2-2 6Z',
    spark: 'M12 2c1.3 7 3 8.6 10 10-7 1.3-8.7 3-10 10-1.3-7-3-8.7-10-10C9 10.6 10.7 9 12 2Z',
    panel: 'M5 4H19a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM10 4v16',
    list: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
    locate: 'M3 11 21 3l-8 18-2-8Z',
    table: 'M3 5h18v15H3zm0 5h18m-12 0v10m6-10v10M3 15h18',
    image: 'M4 4h16v16H4zm0 13 4-4 4 4 4-7 4 5M11 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    star: 'm12 2 3 6 7 1-5 5 1.3 7-6.3-3.5L5.7 21 7 14 2 9l7-1Z',
  }
  X.icon = (key, s = 20, fill = false) =>
    ' <svg width="' +
    s +
    '" height="' +
    s +
    '" viewBox="0 0 24 24" fill="' +
    (fill ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    paths[key] +
    '"/></svg>'
  X.paintIcons = (node) =>
    node
      .querySelectorAll('[data-ico]')
      .forEach((el) => (el.outerHTML = X.icon(el.dataset.ico, +(el.getAttribute('size') || 19))))
})(globalThis.XH)
