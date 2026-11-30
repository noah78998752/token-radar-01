// Token Radar dashboard v4 — a midnight star chart. Reads window.RADAR
// (written beside dashboard/ by main.ts) and renders the chart, the
// brightest stars, the filterable catalogue, per-protocol chart entries,
// live-token calibration and the model sandbox. No network: every byte it
// shows is in data.js. The value model is recomputed here from the snapshot
// figures, so the page's arithmetic and board.json's are visibly the
// same function.
(function () {
  'use strict';
  var DATA = window.RADAR;
  if (!DATA) return;
  var rows = DATA.rows, live = DATA.live, model = DATA.model;
  var override = { base: model.base_multiple, growth: model.growth_weight };
  var state = { q: '', cat: 'all', chain: 'all', watch: false, gainers: false, sort: 'implied', dir: -1, tab: 'board', selected: null };
  var NS = 'http://www.w3.org/2000/svg';
  var positions = {}; // slug -> {x, y} on the chart

  function $(id) { return document.getElementById(id); }
  function usd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function pct(n) { if (n === null || n === undefined || !isFinite(n)) return 'n/a'; return (n > 0 ? '+' : '') + n.toFixed(2) + '%'; }
  function age(d) { if (d === null || d === undefined) return 'unknown'; if (d >= 365) return (d / 365).toFixed(1) + 'y'; return Math.round(d) + 'd'; }
  // Deterministic hash of a string -> two pseudo-random numbers in [0, 1).
  // Same slug always lands on the same spot in the sky.
  function hash2(s) {
    var h1 = 2166136261, h2 = 5381, i;
    for (i = 0; i < s.length; i++) { h1 = (h1 ^ s.charCodeAt(i)) * 16777619 >>> 0; h2 = (h2 * 33 + s.charCodeAt(i)) >>> 0; }
    return [((h1 >>> 0) % 10000) / 10000, ((h2 >>> 0) % 10000) / 10000];
  }

  function impliedOf(r, m) {
    var g = Math.min(m.growth_cap, Math.max(m.growth_floor, r.change_7d === null ? 0 : r.change_7d));
    var gm = 1 + (g / 100) * m.growth_weight;
    var a = r.age_days === null ? m.unknown_age_days : r.age_days;
    var mm = m.maturity_floor + (Math.min(Math.max(a, 0), m.maturity_days) / m.maturity_days) * m.maturity_range;
    var bm = 1 + m.breadth_per_chain * Math.min(Math.max(r.chains.length - 1, 0), m.breadth_max_chains);
    return Math.max(1, Math.round(r.tvl_usd * m.base_multiple * gm * mm * bm));
  }
  function modelNow() {
    return { base_multiple: override.base, growth_weight: override.growth, growth_floor: model.growth_floor, growth_cap: model.growth_cap, maturity_floor: model.maturity_floor, maturity_range: model.maturity_range, maturity_days: model.maturity_days, unknown_age_days: model.unknown_age_days, breadth_per_chain: model.breadth_per_chain, breadth_max_chains: model.breadth_max_chains };
  }
  function shownImplied(r) { return impliedOf(r, modelNow()); }
  function starLine(r) {
    return '✦ Star ' + String(r.rank).padStart(3, '0') + ' — ' + r.name +
      ' — magnitude ' + usd(shownImplied(r)) + ' — TVL ' + usd(r.tvl_usd) +
      ' — ' + (r.category || 'Uncategorised') + (r.watchlist ? ' — ★ watchlist' : '');
  }

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function svgEl(tag, attrs) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  function renderHeader() {
    $('foot').textContent = 'Source: ' + DATA.source + ' · Floor $' + (DATA.floor_usd / 1e6) + 'M · Model ' + DATA.model_version +
      ' · Implied values are this atlas\u2019s claim, never a promise; a protocol that records no token may still have one, and a launch is never guaranteed.';
  }

  // ---- The star chart: categories are constellations, laid out as a
  // treemap — each category's region is sized by how many stars it holds,
  // so the sky fills evenly. Within a constellation each star's spot is
  // fixed by its slug. Star size = implied value (log); gold = watchlist.
  // Lines join each constellation's three brightest stars.
  function renderChart() {
    var cats = {};
    rows.forEach(function (r) { (cats[r.category || 'Uncategorised'] = cats[r.category || 'Uncategorised'] || []).push(r); });
    var names = Object.keys(cats).sort(function (a, b) {
      var sa = cats[a].reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
      var sb = cats[b].reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
      return sb - sa;
    });
    var X0 = 46, Y0 = 34, W = 900, H = 560;
    // Slice-and-dice treemap: regions sized by star count.
    function treemap(items, x, y, w, h, sideBySide) {
      if (items.length === 1) { var o = {}; o[items[0].name] = { x: x, y: y, w: w, h: h }; return o; }
      var total = items.reduce(function (s, it) { return s + it.weight; }, 0);
      var acc = 0, split = 1, i;
      for (i = 0; i < items.length; i++) { acc += items[i].weight; if (acc >= total / 2) { split = i + 1; break; } }
      split = Math.max(1, Math.min(items.length - 1, split));
      var left = items.slice(0, split), right = items.slice(split);
      var lw = left.reduce(function (s, it) { return s + it.weight; }, 0) / total;
      var out = {};
      function merge(o) { for (var k in o) out[k] = o[k]; }
      if (sideBySide) {
        var w1 = w * lw;
        merge(treemap(left, x, y, w1, h, !sideBySide));
        merge(treemap(right, x + w1, y, w - w1, h, !sideBySide));
      } else {
        var h1 = h * lw;
        merge(treemap(left, x, y, w, h1, !sideBySide));
        merge(treemap(right, x, y + h1, w, h - h1, !sideBySide));
      }
      return out;
    }
    var region = treemap(names.map(function (n) { return { name: n, weight: cats[n].length }; }), X0, Y0, W - 2 * X0, H - 2 * Y0, true);

    var maxImp = Math.max.apply(null, rows.map(function (r) { return r.implied_value_usd; }));
    var minImp = Math.min.apply(null, rows.map(function (r) { return r.implied_value_usd; }));
    var logImp = function (v) { return Math.log(Math.max(v, 1)); };
    var starR = function (imp) { return 2 + (logImp(imp) - logImp(minImp)) / (logImp(maxImp) - logImp(minImp)) * 6.5; };

    // Faint background stars (decorative, deterministic).
    var dec = $('decor'); dec.textContent = '';
    var i, j;
    for (i = 0; i < 90; i++) {
      var h = hash2('decor-' + i);
      dec.appendChild(svgEl('circle', { cx: (X0 + h[0] * (W - 2 * X0)).toFixed(1), cy: (Y0 + h[1] * (H - 2 * Y0)).toFixed(1), r: (0.6 + h[1] * 0.7).toFixed(2), fill: '#f2ead8', opacity: (0.14 + h[0] * 0.22).toFixed(2) }));
    }

    // Positions.
    positions = {};
    rows.forEach(function (r) {
      var rg = region[r.category || 'Uncategorised'];
      var hv = hash2(r.slug);
      var cx = rg.x + rg.w / 2, cy = rg.y + rg.h / 2;
      positions[r.slug] = {
        x: cx + (hv[0] - 0.5) * Math.max(8, rg.w - 26),
        y: cy + (hv[1] - 0.5) * Math.max(8, rg.h - 22)
      };
    });

    // Constellation lines: each category's three brightest stars, joined.
    var cl = $('constellations'); cl.textContent = '';
    names.forEach(function (name) {
      var list = cats[name].slice().sort(function (a, b) { return a.rank - b.rank; }).slice(0, 3);
      for (i = 0; i + 1 < list.length; i++) {
        var p1 = positions[list[i].slug], p2 = positions[list[i + 1].slug];
        cl.appendChild(svgEl('line', { x1: p1.x.toFixed(1), y1: p1.y.toFixed(1), x2: p2.x.toFixed(1), y2: p2.y.toFixed(1) }));
      }
    });

    // Labels for the twelve largest constellations. Every label is the
    // same size and weight, set in the group in index.html. A label is
    // placed at the first of three candidate baselines below its region's
    // top edge where no star sits within 7px of its box, so it never sits
    // on a star; it is clamped inside the chart, and a dark halo (paint
    // order stroke, in the CSS) keeps it legible over lines and faint
    // stars. Narrow or short regions get no label at all.
    var lb = $('chartLabels'); lb.textContent = '';
    // Only the 40 bright (glowing) stars can really hide a label; faint
    // dots under a label are fine behind its dark halo. Each label tries
    // four baselines and three horizontal shifts, and is drawn whole or
    // not at all — never cut mid-word, never on a bright star, never on
    // another label.
    var brightPts = rows.filter(function (r) { return r.rank <= 40; }).map(function (r) { return positions[r.slug]; });
    var placed = []; // label boxes already drawn, to keep labels off each other
    names.slice(0, 12).forEach(function (name) {
      var rg = region[name];
      if (rg.h < 34) return;
      var label = name.toUpperCase();
      var width = label.length * 8.8;
      if (width > 884) return; // cannot fit whole anywhere in the chart
      var baseX = Math.max(8, Math.min(rg.x + 6, 892 - width));
      var done = false;
      var offsets = [15, 31, 47, 63];
      for (var oi = 0; oi < offsets.length && !done; oi++) {
        var by = rg.y + offsets[oi];
        if (by > rg.y + rg.h - 4) break;
        var shifts = [0, 24, 48];
        for (var si = 0; si < shifts.length && !done; si++) {
          var lx = Math.min(baseX + shifts[si], 892 - width);
          var box = { x0: lx - 4, x1: lx + width + 4, y0: by - 12, y1: by + 4 };
          var clear = true;
          for (var bi = 0; bi < brightPts.length; bi++) {
            var bp = brightPts[bi];
            if (bp.x > box.x0 && bp.x < box.x1 && bp.y > box.y0 && bp.y < box.y1) { clear = false; break; }
          }
          if (clear) {
            for (var pi = 0; pi < placed.length; pi++) {
              var pb = placed[pi];
              if (box.x0 < pb.x1 && box.x1 > pb.x0 && box.y0 < pb.y1 && box.y1 > pb.y0) { clear = false; break; }
            }
          }
          if (clear) {
            var t = svgEl('text', { x: lx.toFixed(1), y: by });
            t.textContent = label;
            lb.appendChild(t);
            placed.push(box);
            done = true;
          }
        }
      }
      // No clear spot: the label is dropped rather than drawn over a star.
    });

    // Stars.
    var g = $('stars'); g.textContent = '';
    rows.forEach(function (r) {
      var p = positions[r.slug];
      var rad = starR(shownImplied(r));
      var bright = r.rank <= 40;
      var grp = svgEl('g', {});
      var title = svgEl('title', {});
      title.textContent = starLine(r);
      grp.appendChild(title);
      if (r.rank <= 10) {
        var s = rad + 5;
        grp.appendChild(svgEl('line', { x1: p.x - s, y1: p.y, x2: p.x + s, y2: p.y, stroke: '#e8c15a', 'stroke-width': 1, opacity: 0.85 }));
        grp.appendChild(svgEl('line', { x1: p.x, y1: p.y - s, x2: p.x, y2: p.y + s, stroke: '#e8c15a', 'stroke-width': 1, opacity: 0.85 }));
      }
      if (bright) {
        grp.appendChild(svgEl('circle', { cx: p.x, cy: p.y, r: rad + 2.5, fill: r.watchlist ? '#d4a017' : '#f2ead8', opacity: 0.28, filter: 'url(#starGlow)' }));
        grp.appendChild(svgEl('circle', { cx: p.x, cy: p.y, r: rad, fill: r.watchlist ? '#e8c15a' : '#f2ead8', 'class': 'core', filter: 'url(#starGlow)' }));
      } else {
        grp.appendChild(svgEl('circle', { cx: p.x, cy: p.y, r: Math.max(1.6, rad * 0.42), fill: '#f2ead8', opacity: 0.45 }));
      }
      grp.addEventListener('click', function () { showDetail(r.slug); });
      grp.addEventListener('mouseenter', function () { $('readout').textContent = '— ' + starLine(r); });
      grp.addEventListener('mouseleave', function () { $('readout').textContent = '— Hover a star to read it; click it to open its chart entry.'; });
      g.appendChild(grp);
    });
  }

  function renderTopStar() {
    var r = rows[0];
    var c = $('top-star'); c.textContent = '';
    c.appendChild(el('div', 'rank', '✦ No. 001'));
    c.appendChild(el('h3', '', r.name + (r.watchlist ? ' ★' : '')));
    c.appendChild(el('p', 'cat', (r.category || 'Uncategorised') + ' · ' + r.chains.length + ' chains'));
    c.appendChild(el('div', 'val', usd(shownImplied(r))));
    c.appendChild(el('p', 'vlabel', 'Implied value'));
    c.appendChild(el('p', 'meta', 'TVL ' + usd(r.tvl_usd) + ' · 7d ' + pct(r.change_7d) + ' · ' + age(r.age_days) + ' with no token'));
    c.appendChild(el('p', 'go', 'Open its chart entry →'));
    c.addEventListener('click', function () { showDetail(r.slug); });
  }

  function renderBrightest() {
    var list = $('star-list'); list.textContent = '';
    rows.slice(0, 10).forEach(function (r) {
      var li = el('li', '');
      li.appendChild(el('span', 'rn', String(r.rank).padStart(2, '0')));
      li.appendChild(el('span', 'nm', r.name + (r.watchlist ? ' ★' : '')));
      li.appendChild(el('span', 'cat', r.category || '—'));
      li.appendChild(el('span', 'mag', usd(shownImplied(r))));
      li.appendChild(el('span', 'tv', 'TVL ' + usd(r.tvl_usd)));
      if (r.watchlist) li.appendChild(el('span', 'wl', 'WATCHLIST'));
      li.addEventListener('click', function () { showDetail(r.slug); });
      list.appendChild(li);
    });
  }

  function fillSelect(id, values) {
    var s = $(id);
    values.forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v; s.appendChild(o); });
  }
  function categories() { var set = {}; rows.forEach(function (r) { set[r.category || 'Uncategorised'] = 1; }); return Object.keys(set).sort(); }
  function chains() { var set = {}; rows.forEach(function (r) { r.chains.forEach(function (c) { set[c] = 1; }); }); return Object.keys(set).sort(); }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var out = rows.filter(function (r) {
      if (state.watch && !r.watchlist) return false;
      if (state.gainers && !(r.change_7d !== null && r.change_7d > 0)) return false;
      if (state.cat !== 'all' && (r.category || 'Uncategorised') !== state.cat) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var key = state.sort, dir = state.dir;
    function val(r) {
      if (key === 'implied') return shownImplied(r);
      if (key === 'tvl') return r.tvl_usd;
      if (key === 'growth') return r.change_7d === null ? -1e9 : r.change_7d;
      if (key === 'age') return r.age_days === null ? -1 : r.age_days;
      if (key === 'name') return r.name.toLowerCase();
      return r.rank;
    }
    out.sort(function (a, b) { var x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : (a.rank - b.rank)) * dir; });
    return out;
  }

  function renderBoard() {
    var list = filtered();
    var maxTvl = rows.reduce(function (m, r) { return Math.max(m, r.tvl_usd); }, 1);
    var maxImp = shownImplied(rows[0]);
    $('count').textContent = list.length + ' of ' + rows.length + ' protocols shown · ranked by implied value · ★ = watchlist';
    var tb = document.querySelector('#board tbody');
    tb.textContent = '';
    list.forEach(function (r) {
      var tr = document.createElement('tr');
      if (r.watchlist) tr.className = 'watch';
      tr.addEventListener('click', function () { showDetail(r.slug); });
      var cells = [
        [String(r.rank).padStart(2, '0'), 'num ranknum'], [null, 'name'], [r.category || '—', ''],
        [r.chains.slice(0, 2).join(', ') + (r.chains.length > 2 ? ' +' + (r.chains.length - 2) : ''), ''],
        [usd(r.tvl_usd), 'num'], [pct(r.change_7d), 'num'], [age(r.age_days), 'num'], [usd(shownImplied(r)), 'num']
      ];
      cells.forEach(function (c, i) {
        var td = el('td', c[1]);
        if (i === 1) {
          td.appendChild(document.createTextNode(r.name));
          if (r.watchlist) { var b = el('span', 'badge', '★ WATCHLIST'); td.appendChild(b); }
        } else if (i === 4 || i === 7) {
          td.appendChild(document.createTextNode(c[0]));
          var bar = el('div', 'bar' + (i === 7 ? ' gold' : ''));
          var fill = el('i', '');
          fill.style.width = Math.max(3, Math.round((i === 4 ? r.tvl_usd / maxTvl : shownImplied(r) / maxImp) * 100)) + '%';
          bar.appendChild(fill); td.appendChild(bar);
        } else {
          td.textContent = c[0];
          if (i === 5 && r.change_7d !== null) td.className += r.change_7d >= 0 ? ' up' : ' down';
        }
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
  }

  function nearestLive(r) {
    var target = Math.log(Math.max(r.tvl_usd, 1));
    return live.slice().sort(function (a, b) {
      return Math.abs(Math.log(Math.max(a.tvl_usd, 1)) - target) - Math.abs(Math.log(Math.max(b.tvl_usd, 1)) - target);
    }).slice(0, 3);
  }

  function renderDetail(slug) {
    var r = null;
    rows.forEach(function (x) { if (x.slug === slug) r = x; });
    if (!r) { showTab('board'); return; }
    state.selected = slug;
    var d = $('detail');
    d.textContent = '';
    d.appendChild(el('p', 'stamp', 'Chart entry · No. ' + String(r.rank).padStart(3, '0')));
    d.appendChild(el('h2', '', r.name + (r.watchlist ? '  ★' : '')));
    d.appendChild(el('p', 'sub', 'Rank #' + r.rank + ' · ' + (r.category || 'Uncategorised') + ' · ' + r.chains.join(', ') + ' · TVL ' + usd(r.tvl_usd) + ' · 7d ' + pct(r.change_7d) + ' · Age ' + age(r.age_days) + ' · Records no token.'));
    d.appendChild(el('h3', '', 'Why it ranks here — the value, factor by factor'));
    var m = modelNow();
    var g = Math.min(m.growth_cap, Math.max(m.growth_floor, r.change_7d === null ? 0 : r.change_7d));
    var gm = 1 + (g / 100) * m.growth_weight;
    var a = r.age_days === null ? m.unknown_age_days : r.age_days;
    var mm = m.maturity_floor + (Math.min(Math.max(a, 0), m.maturity_days) / m.maturity_days) * m.maturity_range;
    var bm = 1 + m.breadth_per_chain * Math.min(Math.max(r.chains.length - 1, 0), m.breadth_max_chains);
    var base = r.tvl_usd * m.base_multiple;
    var tbl = el('table', 'factors');
    var head = el('tr'); head.appendChild(el('th', '', 'Factor')); head.appendChild(el('th', 'num', 'Figure')); head.appendChild(el('th', 'mean', 'What it means')); tbl.appendChild(head);
    [
      ['Base — TVL × base multiple', usd(base), 'TVL ' + usd(r.tvl_usd) + ' × ' + m.base_multiple.toFixed(3) + ' (median mcap/TVL of live protocols)'],
      ['Growth — 7-day TVL change ' + pct(r.change_7d), '× ' + gm.toFixed(3), 'Clamped to ' + m.growth_floor + '% … +' + m.growth_cap + '%, weight ' + m.growth_weight],
      ['Maturity — ' + age(r.age_days) + ' with no token', '× ' + mm.toFixed(3), '0.55 at launch, up to 1.00 after 3 years'],
      ['Breadth — ' + r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's'), '× ' + bm.toFixed(3), '+5% per extra chain, up to 6'],
      ['Implied value', usd(shownImplied(r)), 'The submitted board carries ' + usd(r.implied_value_usd)]
    ].forEach(function (row) {
      var tr = el('tr');
      row.forEach(function (c, i) { tr.appendChild(el('td', i === 0 ? '' : (i === 1 ? 'num' : 'mean'), c)); });
      tbl.appendChild(tr);
    });
    d.appendChild(tbl);
    d.appendChild(el('h3', '', 'Farm plan — seven steps'));
    var ol = el('ol', 'steps');
    r.farm_steps.forEach(function (s) { ol.appendChild(el('li', '', s)); });
    d.appendChild(ol);
    d.appendChild(el('h3', '', 'Live comparables — protocols of about this size that already trade'));
    var comp = el('p', '', nearestLive(r).map(function (x) { return x.name + ' (' + usd(x.tvl_usd) + ' TVL, mcap/TVL ' + (x.mcap_per_tvl === null ? 'n/a' : x.mcap_per_tvl) + ')'; }).join(' · '));
    d.appendChild(comp);
    var note = el('p', 'note', 'This protocol records no token in the snapshot. That is not proof it has none, and no token launch is guaranteed. Never pay anyone to claim an airdrop for you; claim only from the protocol\u2019s own published link.');
    d.appendChild(note);
  }

  function renderLive() {
    var tb = document.querySelector('#livetab tbody');
    tb.textContent = '';
    live.forEach(function (x) {
      var tr = document.createElement('tr');
      [x.name, x.category || '—', usd(x.tvl_usd), usd(x.mcap_usd), x.mcap_per_tvl === null ? 'n/a' : x.mcap_per_tvl.toFixed(3), pct(x.change_7d)].forEach(function (c, i) {
        tr.appendChild(el('td', i >= 2 ? 'num' : (i === 0 ? 'name' : ''), c));
      });
      tb.appendChild(tr);
    });
  }

  function renderModelList() {
    var ul = $('model-list');
    var items = [
      'Base multiple ' + model.base_multiple.toFixed(3) + ' — the median market-cap-to-TVL ratio of the ' + DATA.live_size + ' live-token protocols in this snapshot (CEX excluded). The model calibrates it from the file; it is not a number typed in by hand.',
      'Growth — the protocol\u2019s 7-day TVL change, clamped to ' + model.growth_floor + '% … +' + model.growth_cap + '%, weight ' + model.growth_weight + '. TVL that is still arriving counts for more.',
      'Maturity — 0.55 at launch, rising to 1.00 after ' + (model.maturity_days / 365) + ' years with no token. A long run with no token is more pent-up value — and more history to audit.',
      'Breadth — +5% per chain beyond the first, up to 6 extra chains. A token\u2019s launch value depends on how many users it can reach.',
      'Separation — live-token protocols never enter the ranked board. They appear only in the Live view, where the market\u2019s own value is shown.'
    ];
    items.forEach(function (t) { ul.appendChild(el('li', '', t)); });
    $('bm').value = override.base; $('gw').value = override.growth;
    $('bm-val').textContent = override.base.toFixed(2); $('gw-val').textContent = override.growth.toFixed(2);
  }

  function showTab(tab) {
    state.tab = tab;
    ['board', 'live', 'model'].forEach(function (t) {
      $('tab-' + t).classList.toggle('on', t === tab);
      $('view-' + t).hidden = t !== tab;
    });
    $('view-detail').hidden = true;
    if (tab === 'board') renderBoard();
    if (tab === 'live') renderLive();
    if (tab === 'model') renderModelList();
    if (tab === 'board') { if (location.hash !== '#top') location.hash = '#top'; }
    else location.hash = '#' + tab;
  }
  function showDetail(slug) {
    ['board', 'live', 'model'].forEach(function (t) { $('tab-' + t).classList.remove('on'); $('view-' + t).hidden = true; });
    $('view-detail').hidden = false;
    renderDetail(slug);
    location.hash = '#detail=' + slug;
    document.getElementById('view-detail').scrollIntoView();
  }

  function bind() {
    fillSelect('cat', categories());
    fillSelect('chain', chains());
    $('q').addEventListener('input', function (e) { state.q = e.target.value; renderBoard(); });
    $('cat').addEventListener('change', function (e) { state.cat = e.target.value; renderBoard(); });
    $('chain').addEventListener('change', function (e) { state.chain = e.target.value; renderBoard(); });
    $('watch').addEventListener('change', function (e) { state.watch = e.target.checked; renderBoard(); });
    $('gainers').addEventListener('change', function (e) { state.gainers = e.target.checked; renderBoard(); });
    $('sort').addEventListener('change', function (e) { state.sort = e.target.value; state.dir = -1; renderBoard(); });
    document.querySelectorAll('#board thead th[data-k]').forEach(function (th) {
      th.addEventListener('click', function () {
        var k = th.getAttribute('data-k');
        var map = { rank: 'rank', name: 'name', category: 'category', tvl: 'tvl', growth: 'growth', age: 'age', implied: 'implied' };
        if (state.sort === map[k]) state.dir = -state.dir; else { state.sort = map[k]; state.dir = k === 'name' ? 1 : -1; }
        $('sort').value = state.sort;
        renderBoard();
      });
    });
    $('tab-board').addEventListener('click', function () { showTab('board'); });
    $('tab-live').addEventListener('click', function () { showTab('live'); });
    $('tab-model').addEventListener('click', function () { showTab('model'); });
    $('back').addEventListener('click', function () { showTab('board'); });
    $('bm').addEventListener('input', function (e) { override.base = parseFloat(e.target.value); $('bm-val').textContent = override.base.toFixed(2); renderBoard(); renderChart(); renderBrightest(); });
    $('gw').addEventListener('input', function (e) { override.growth = parseFloat(e.target.value); $('gw-val').textContent = override.growth.toFixed(2); renderBoard(); renderChart(); renderBrightest(); });
    $('reset-model').addEventListener('click', function () {
      override.base = model.base_multiple; override.growth = model.growth_weight;
      $('bm').value = override.base; $('gw').value = override.growth;
      $('bm-val').textContent = override.base.toFixed(2); $('gw-val').textContent = override.growth.toFixed(2);
      renderBoard(); renderChart(); renderBrightest();
    });
    window.addEventListener('hashchange', route);
  }

  function route() {
    var h = location.hash || '';
    var m = h.match(/#detail=(.+)$/);
    if (m) { showDetail(decodeURIComponent(m[1])); return; }
    if (h === '#live') { showTab('live'); return; }
    if (h === '#model') { showTab('model'); return; }
    showTab('board');
  }

  renderHeader();
  renderChart();
  renderTopStar();
  renderBrightest();
  bind();
  // Query params preset a filtered view (used for the filtered screenshot).
  var qp = new URLSearchParams(location.search);
  if (qp.get('cat')) { state.cat = qp.get('cat'); $('cat').value = state.cat; }
  if (qp.get('chain')) { state.chain = qp.get('chain'); $('chain').value = state.chain; }
  if (qp.get('watch') === '1') { state.watch = true; $('watch').checked = true; }
  if (qp.get('gainers') === '1') { state.gainers = true; $('gainers').checked = true; }
  if (qp.get('q')) { state.q = qp.get('q'); $('q').value = state.q; }
  route();
})();
