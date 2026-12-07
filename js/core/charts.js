// The charts: SVG written here, no library.
//
// The rules (the dataviz method, applied):
//   • One form per job: columns for an amount over time and for a distribution, horizontal
//     bars for each name's share, a split bar for the parts of one whole, a heat grid for
//     day × hour, a funnel for steps that narrow.
//   • One series = no legend (the title names it). Two or more = a legend and direct labels,
//     so identity never rests on colour alone. Never a second y-axis.
//   • Thin marks: columns at most 24px, a 4px rounded data-end square at the baseline,
//     a 2px surface gap between touching marks. Gridlines hairline and solid, recessive.
//   • Every mark has a hover tooltip (data-tip, js/main.js), and every chart card has a
//     table view (XD.ui.viz), so no value is reached by hover alone.
//   • Time runs left to right in Arabic too; the svg is LTR, the words around it RTL.
//   • Categorical colours in fixed order: the app's own orange, teal, violet, amber, pink,
//     blue — validated (dataviz validate_palette.js, light surface: all checks pass; amber is
//     under 3:1, so amber marks always carry a visible label and the table view).
(function () {
  const XD = window.XD;
  const { h, n } = XD.f;
  const W = 720;
  const SERIES = ['s1', 's2', 's3', 's4', 's5', 's6'];
  const esc = h;

  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }

  /** Columns over time, one series. rows = [{label, value, dim?, tip?}] */
  function columns(rows, { height = 160, fmt = n, tick = fmt, color = 's1', every = 0, labelMax = true } = {}) {
    if (!rows.length) return XD.ui.empty('لا شيء في هذا المدى.');
    const PAD_T = 14, PAD_B = 20, PAD_L = 40;
    const max = niceMax(Math.max(...rows.map(r => r.value), 0));
    const plot = height - PAD_T - PAD_B;
    const slot = (W - PAD_L) / rows.length;
    const bw = Math.max(2, Math.min(24, slot - 2));
    const step = every || Math.ceil(rows.length / 8);
    const y = v => PAD_T + plot - (v / max) * plot;
    const grid = [0, 0.5, 1].map(f => `<line class="grid" x1="${PAD_L}" x2="${W}" y1="${y(max * f).toFixed(1)}" y2="${y(max * f).toFixed(1)}"/><text class="axis" x="${PAD_L - 6}" y="${(y(max * f) + 4).toFixed(1)}" text-anchor="end">${esc(tick(max * f))}</text>`).join('');
    let peakI = -1, peakV = -1;
    rows.forEach((r, i) => { if (!r.dim && r.value > peakV) { peakV = r.value; peakI = i; } });
    const marks = rows.map((r, i) => {
      const x = PAD_L + i * slot + (slot - bw) / 2;
      const bh = r.value > 0 ? Math.max(2, (r.value / max) * plot) : 0;
      const tip = esc(r.tip || `${r.label}: ${fmt(r.value)}`);
      const hit = `<rect class="hit" x="${(PAD_L + i * slot).toFixed(1)}" y="${PAD_T}" width="${slot.toFixed(1)}" height="${plot}" data-tip="${tip}"/>`;
      const rx = Math.min(4, bw / 2);
      const body = bh ? `<path class="mark ${color}${r.dim ? ' faint' : ''}" d="${colPath(x, y(0), bw, bh, rx)}"/>` : `<rect class="mark empty" x="${x.toFixed(1)}" y="${(y(0) - 1).toFixed(1)}" width="${bw.toFixed(1)}" height="1"/>`;
      const lab = labelMax && i === peakI && peakV > 0 ? `<text class="axis strong" x="${(x + bw / 2).toFixed(1)}" y="${(y(r.value) - 4).toFixed(1)}" text-anchor="middle">${esc(fmt(r.value))}</text>` : '';
      return body + lab + hit;
    }).join('');
    const last = rows.length - 1;
    const ticks = rows.map((r, i) => {
      if (i % step !== 0 && i !== last) return '';
      if (i !== last && last - i < step * 0.6) return '';
      const x = PAD_L + i * slot + slot / 2;
      return `<text class="axis" x="${x.toFixed(1)}" y="${height - 4}" text-anchor="${i === 0 ? 'start' : i === last ? 'end' : 'middle'}">${esc(r.label)}</text>`;
    }).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${height}" width="100%" height="${height}" role="img" aria-label="رسم أعمدة">${grid}${marks}${ticks}</svg>`;
  }
  // A column with a rounded top and a square base.
  function colPath(x, base, w, hgt, r) {
    const top = base - hgt;
    r = Math.min(r, hgt);
    return `M${x.toFixed(1)},${base.toFixed(1)}V${(top + r).toFixed(1)}Q${x.toFixed(1)},${top.toFixed(1)} ${(x + r).toFixed(1)},${top.toFixed(1)}H${(x + w - r).toFixed(1)}Q${(x + w).toFixed(1)},${top.toFixed(1)} ${(x + w).toFixed(1)},${(top + r).toFixed(1)}V${base.toFixed(1)}Z`;
  }

  /** Stacked columns over time. series = [{key, label}], rows = [{label, values:{key:n}, dim?}] */
  function stacked(rows, series, { height = 170, fmt = n, every = 0 } = {}) {
    if (!rows.length) return XD.ui.empty('لا شيء في هذا المدى.');
    const PAD_T = 12, PAD_B = 20, PAD_L = 40;
    const tot = r => series.reduce((s, x) => s + (r.values[x.key] || 0), 0);
    const max = niceMax(Math.max(...rows.map(tot), 0));
    const plot = height - PAD_T - PAD_B;
    const slot = (W - PAD_L) / rows.length;
    const bw = Math.max(2, Math.min(24, slot - 2));
    const step = every || Math.ceil(rows.length / 8);
    const y = v => PAD_T + plot - (v / max) * plot;
    const grid = [0, 0.5, 1].map(f => `<line class="grid" x1="${PAD_L}" x2="${W}" y1="${y(max * f).toFixed(1)}" y2="${y(max * f).toFixed(1)}"/><text class="axis" x="${PAD_L - 6}" y="${(y(max * f) + 4).toFixed(1)}" text-anchor="end">${esc(fmt(max * f))}</text>`).join('');
    const marks = rows.map((r, i) => {
      const x = PAD_L + i * slot + (slot - bw) / 2;
      let acc = 0;
      const total = tot(r);
      const segs = series.map((s, k) => {
        const v = r.values[s.key] || 0;
        if (!v) return '';
        const y0 = y(acc), y1 = y(acc + v);
        acc += v;
        const isTop = series.slice(k + 1).every(t => !(r.values[t.key] || 0));
        const hgt = Math.max(1, y0 - y1 - (isTop ? 0 : 2));
        return isTop
          ? `<path class="mark ${SERIES[k]}${r.dim ? ' faint' : ''}" d="${colPath(x, y0, bw, hgt, Math.min(4, bw / 2))}"/>`
          : `<rect class="mark ${SERIES[k]}${r.dim ? ' faint' : ''}" x="${x.toFixed(1)}" y="${(y0 - hgt).toFixed(1)}" width="${bw.toFixed(1)}" height="${hgt.toFixed(1)}"/>`;
      }).join('');
      const tip = esc(`${r.label}: ` + series.map(s => `${s.label} ${fmt(r.values[s.key] || 0)}`).join(' · ') + ` · المجموع ${fmt(total)}`);
      return segs + `<rect class="hit" x="${(PAD_L + i * slot).toFixed(1)}" y="${PAD_T}" width="${slot.toFixed(1)}" height="${plot}" data-tip="${tip}"/>`;
    }).join('');
    const last = rows.length - 1;
    const ticks = rows.map((r, i) => {
      if (i % step !== 0 && i !== last) return '';
      if (i !== last && last - i < step * 0.6) return '';
      return `<text class="axis" x="${(PAD_L + i * slot + slot / 2).toFixed(1)}" y="${height - 4}" text-anchor="${i === 0 ? 'start' : i === last ? 'end' : 'middle'}">${esc(r.label)}</text>`;
    }).join('');
    return legend(series) + `<svg class="chart" viewBox="0 0 ${W} ${height}" width="100%" height="${height}" role="img" aria-label="رسم أعمدة مكدسة">${grid}${marks}${ticks}</svg>`;
  }

  function legend(series) {
    return `<div class="legend">${series.map((s, k) => `<span><i class="sw ${s.cls || SERIES[k]}"></i>${esc(s.label)}</span>`).join('')}</div>`;
  }

  /** Each name's share: a horizontal bar and its value. items = [{label, value, sub?, tip?, href?}] */
  function bars(items, { fmt = n, limit = 12, total = 0, color = 's1', showPct = true } = {}) {
    const rows = items.slice(0, limit);
    if (!rows.length) return XD.ui.empty('لا شيء في هذا المدى.');
    const max = Math.max(...rows.map(r => r.value), 0) || 1;
    const sum = total || items.reduce((s, r) => s + r.value, 0);
    return `<div class="bars">${rows.map(r => `
      <div class="bar-row"${r.go ? ` data-go="${esc(r.go)}" tabindex="0" role="button"` : ''} data-tip="${esc(r.tip || `${r.label}: ${fmt(r.value)}`)}">
        <div class="bar-top"><span class="bar-label">${r.icon || ''}${esc(r.label)}${r.sub ? `<span class="muted"> · ${r.sub}</span>` : ''}</span>
        <span class="bar-val num">${fmt(r.value)}${showPct && sum ? `<span class="muted"> · ${XD.f.pct(r.value, sum)}</span>` : ''}</span></div>
        <div class="bar-track"><div class="bar-fill ${r.cls || color}" style="width:${Math.max(r.value > 0 ? 1 : 0, r.value / max * 100).toFixed(1)}%"></div></div>
      </div>`).join('')}${items.length > limit ? `<p class="muted small">و${XD.f.bidi(items.length - limit)} غيرها في الجدول.</p>` : ''}</div>`;
  }

  /** Parts of one whole: one bar split with 2px gaps, and a legend that names and counts each part. */
  function split(parts, { fmt = n } = {}) {
    const sum = parts.reduce((s, p) => s + p.value, 0);
    if (!sum) return XD.ui.empty('لا شيء في هذا المدى.');
    return `<div class="split"><div class="split-track">${parts.filter(p => p.value > 0).map(p =>
      `<span class="${p.cls}" style="flex:${p.value}" data-tip="${esc(`${p.label}: ${fmt(p.value)} (${Math.round(p.value / sum * 100)}%)`)}"></span>`).join('')}</div>
      <div class="legend">${parts.map(p => `<span><i class="sw ${p.cls}"></i>${esc(p.label)} <b class="num">${fmt(p.value)}</b> <span class="muted">${XD.f.pct(p.value, sum)}</span></span>`).join('')}</div></div>`;
  }

  /** Day × hour, one hue light to dark. matrix[row][col] */
  function heat(matrix, rowLabels, colLabels, { fmt = n, tip } = {}) {
    const max = Math.max(1, ...matrix.flat());
    const cell = (v, r, c) => {
      const a = v ? 0.08 + 0.92 * (v / max) : 0;
      return `<td style="--a:${a.toFixed(3)}" data-tip="${esc(tip ? tip(r, c, v) : `${rowLabels[r]} ${colLabels[c]}: ${fmt(v)}`)}"></td>`;
    };
    return `<div class="heat-wrap"><table class="heat" dir="ltr"><tbody>${matrix.map((row, r) =>
      `<tr><th scope="row" dir="rtl">${esc(rowLabels[r])}</th>${row.map((v, c) => cell(v, r, c)).join('')}</tr>`).join('')}
      <tr class="heat-axis"><th></th>${colLabels.map((l, c) => `<td>${c % 3 === 0 ? esc(l) : ''}</td>`).join('')}</tr></tbody></table>
      <div class="heat-key"><span>أقل</span><i></i><span>أكثر · أعلى خانة ${esc(fmt(max))}</span></div></div>`;
  }

  /** Steps that narrow: each bar against the first, and the share kept from the step before. */
  function funnel(steps, { fmt = n } = {}) {
    if (!steps.length || !steps[0].value) return XD.ui.empty('لا شيء في هذا المدى.');
    const top = steps[0].value;
    return `<div class="funnel">${steps.map((s, i) => {
      const keep = i ? (steps[i - 1].value ? s.value / steps[i - 1].value : 0) : 1;
      return `<div class="f-row" data-tip="${esc(`${s.label}: ${fmt(s.value)} · ${Math.round(s.value / top * 100)}% من البداية`)}">
        <div class="f-label"><span>${esc(s.label)}</span><code>${esc(s.event || '')}</code></div>
        <div class="f-track"><div class="f-fill" style="width:${Math.max(0.6, s.value / top * 100).toFixed(1)}%"></div></div>
        <div class="f-val num">${fmt(s.value)}${i ? `<span class="muted"> · ${XD.f.bidi(Math.round(keep * 100) + '%')} من السابقة</span>` : ''}</div></div>`;
    }).join('')}</div>`;
  }

  /** A distribution: columns per value with its count, the peak labelled. */
  function dist(entries, { fmt = n, height = 140, color = 's1' } = {}) {
    return columns(entries.map(([label, value]) => ({ label, value })), { height, fmt, color, every: 1 });
  }

  XD.charts = { columns, stacked, bars, split, heat, funnel, dist, legend, niceMax, SERIES };
})();
