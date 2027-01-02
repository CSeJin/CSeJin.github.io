// 밤하늘 계산과 그리기. 메인 페이지(sky.js)와 관리자 미리보기(admin/index.html)가 함께 쓴다.
// 화면(DOM)을 직접 만지지 않고, 계산 결과와 SVG 문자열만 돌려준다.

/* ---------- 시드 고정 난수 ---------- */
export function hash32(s) {
  let h = 2166136261 >>> 0;
  for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- 데이터 정리 ---------- */
// YAML 날짜가 '2026-11-03', '2026-11-03 00:00:00 +0900', Date 무엇으로 와도 'YYYY-MM-DD'로
export function normDate(v) {
  if (!v) return '';
  if (v instanceof Date) return isNaN(v) ? '' : v.toISOString().slice(0, 10);
  const m = String(v).match(/\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : '';
}
const asBool = v => v === true || v === 'true';

// 도감 목록 → {id: 별자리}. edges는 {a,b} 또는 [a,b] 모두 받는다.
export function catalogMap(list) {
  const map = {};
  for (const c of list || []) {
    if (!c || !c.id) continue;
    map[c.id] = {
      ...c,
      span: Number(c.span) || 0.3,
      stars: (c.stars || []).map(s => ({ ...s, x: Number(s.x), y: Number(s.y), mag: s.mag == null ? 2.5 : Number(s.mag) })),
      edges: (c.edges || []).map(e => Array.isArray(e) ? e : [e.a, e.b]).filter(e => e[0] && e[1]),
    };
  }
  return map;
}
export const starOrder = c => (c.order && c.order.length ? c.order : c.stars.map(s => s.id));

export function normGoals(list) {
  return (list || []).filter(Boolean).map(normRepeat).map(g => ({
    ...g,
    id: g.id ? String(g.id) : '',
    title: g.title || '(제목 없음)',
    done: asBool(g.done) || !!normDate(g.achieved_at), // 달성일이 있으면 완료 (assign_stars.py와 같은 규칙)
    achieved_at: normDate(g.achieved_at),
    created: normDate(g.created),
    start: normDate(g.start),   // 관리자 화면에서만 쓰는 시작일
    due: normDate(g.due),       // 마감일
    // days(진행하는 날), days_done(그중 끝낸 날), day_info(회차별 상태·메모)는 normRepeat에서 정리됨
    constellation: g.repeat ? '' : g.constellation || '',
    star: g.repeat ? '' : g.star || '',
    day_stars: g.repeat ? (Array.isArray(g.day_stars) ? g.day_stars : [])
      .map(x => ({ date: normDate(x && x.date), constellation: (x && x.constellation) || '', star: (x && x.star) || '' }))
      .filter(x => x.date && x.star && g.days_done.includes(x.date)) : [],
    tags: [...new Set((Array.isArray(g.tags) ? g.tags : String(g.tags || '').split(','))
      .map(t => String(t).trim().replace(/^#/, '')).filter(Boolean))],
  }));
}

// 회차 상태: 못함(missed)은 횟수에 남고 별 없음, 취소(canceled)는 횟수에서 빠짐
export const DAY_STATUS = { missed: '못함', canceled: '취소' };
// 반복 목표(진행하는 날이 있음): 모든 날에 상태(완료·못함·취소)가 있으면 목표 완료. 못한 날이 있어도 완료.
// 달성일 = 취소하지 않은 마지막 날. 모든 날을 취소했으면 완료가 아님
function normRepeat(g) {
  const list = v => [...new Set((Array.isArray(v) ? v : []).map(normDate).filter(Boolean))].sort();
  const days = list(g.days);
  const info = [];
  for (const x of Array.isArray(g.day_info) ? g.day_info : []) {
    const date = normDate(x && x.date);
    if (!date || !days.includes(date) || info.some(y => y.date === date)) continue;
    const status = DAY_STATUS[x.status] ? x.status : '', note = String((x && x.note) || '').trim();
    if (status || note) info.push({ date, status, note });
  }
  info.sort((a, b) => a.date < b.date ? -1 : 1);
  const off = new Set(info.filter(x => x.status).map(x => x.date));
  const dd = list(g.days_done).filter(d => days.includes(d) && !off.has(d));
  if (!days.length) return { ...g, days, days_done: dd, day_info: [], repeat: false };
  const active = days.filter(d => !info.some(x => x.date === d && x.status === 'canceled'));
  const all = active.length > 0 && days.every(d => dd.includes(d) || off.has(d));
  return { ...g, days, days_done: dd, day_info: info, repeat: true, done: all, achieved_at: all ? active.at(-1) : '' };
}

export const dayInfo = (g, d) => (g.day_info || []).find(x => x.date === d) || { date: d, status: '', note: '' };
// 반복 목표 집계: 횟수(취소 제외), 끝낸 날, 못한 날, 회차 번호(취소 날은 0)
export function repeatStats(g) {
  const active = g.days.filter(d => dayInfo(g, d).status !== 'canceled');
  return { total: active.length, done: g.days_done.length, missed: g.days.filter(d => dayInfo(g, d).status === 'missed').length,
    canceled: g.days.length - active.length, nth: d => active.indexOf(d) + 1, last: active.at(-1) || g.days.at(-1) };
}

// 별 한 개 = 달성 하나. 일반 목표는 목표 하나, 반복 목표는 체크한 날 하루.
export function starUnits(goals) {
  const out = [];
  for (const g of goals) {
    if (!g.repeat) { if (g.done) out.push(g); continue; }
    const st = repeatStats(g);
    for (const d of g.days_done) {
      const s = g.day_stars.find(x => x.date === d);
      out.push({ ...g, title: `${g.title} (${+d.slice(5, 7)}/${+d.slice(8)} · ${st.nth(d)}회차)`, done: true,
        achieved_at: d, note: dayInfo(g, d).note || g.note, constellation: s ? s.constellation : '', star: s ? s.star : '', goal: g, day: d });
    }
  }
  return out;
}

/* ---------- 별 배정 (scripts/assign_stars.py와 같은 규칙) ---------- */
// 체크 풀린 목표의 별은 반납, 별 없는 완료 목표는 (달성일, id) 순으로 빈 별을 앞에서부터 받는다.
// 미리보기에서만 쓴다. 실제 저장은 Actions가 한다.
export function assignStars(catalog, queue, goals) {
  for (const g of goals) if (!g.done && (g.star || g.constellation)) { g.star = ''; g.constellation = ''; }
  const taken = new Set(goals.filter(g => g.done && g.star).map(g => `${g.constellation}/${g.star}`));
  const free = [];
  for (const cid of queue) {
    const c = catalog[cid];
    if (!c) continue;
    for (const sid of starOrder(c)) if (!taken.has(`${cid}/${sid}`)) free.push([cid, sid]);
  }
  const pending = goals.filter(g => g.done && !g.star)
    .sort((a, b) => (a.achieved_at || '').localeCompare(b.achieved_at || '') || a.id.localeCompare(b.id));
  pending.forEach((g, i) => { if (free[i]) [g.constellation, g.star] = free[i]; });
  return goals;
}

/* ---------- 점등 상태 계산 (저장된 짝을 읽기만 함) ---------- */
export function computeSky(catalog, queue, allGoals) {
  const goals = starUnits(allGoals);
  const owner = {};
  for (const g of goals) if (g.done && g.star) owner[`${g.constellation}/${g.star}`] = g;
  let currentFound = false;
  const list = queue.filter(id => catalog[id]).map(cid => {
    const c = catalog[cid];
    const order = starOrder(c);
    const goalOf = sid => owner[`${cid}/${sid}`] || null;
    const lit = order.filter(goalOf).length;
    let status = 'queued';
    if (lit === order.length) status = 'complete';
    else if (!currentFound) { status = 'current'; currentFound = true; }
    else if (lit > 0) status = 'partial'; // 앞 별자리에 빈 별이 생겨도, 이미 켜진 별이 있는 별자리는 하늘에 계속 보임
    const done = order.map(goalOf).filter(Boolean).map(g => g.achieved_at).sort();
    return {
      id: cid, name: c.name, name_en: c.name_en, span: c.span, status, lit, total: order.length,
      stars: c.stars.map(s => ({ ...s, index: order.indexOf(s.id) + 1, lit: !!goalOf(s.id), goal: goalOf(s.id) }))
        .sort((a, b) => a.index - b.index),
      edges: c.edges.map(([a, b]) => ({ a, b, lit: !!goalOf(a) && !!goalOf(b) })),
      next_star: status === 'current' ? order.find(sid => !goalOf(sid)) : null,
      completed_at: status === 'complete' ? done.at(-1) || '' : '',
    };
  });
  const unplaced = goals.filter(g => g.done && (!g.star || !owner[`${g.constellation}/${g.star}`] || owner[`${g.constellation}/${g.star}`] !== g));
  return { constellations: list, current: list.find(c => c.status === 'current') || null, unplaced };
}

/* ---------- 별자리 배치 ---------- */
// list: [{id, span, pin?}] 대기열 순서, sky: {w, h}. 위쪽 70%에만 놓는다.
export function placeConstellations(list, sky, { seed = 'sky', gap = 24, pad = 16, tries = 40, shrink = [1, 0.85, 0.7], top = 0.70, density = 0.32 } = {}) {
  const area = { x: pad, y: pad, w: sky.w - 2 * pad, h: sky.h * top - 2 * pad };
  // 별자리가 많아지면 모두 같은 비율로 작게: 별자리 원 넓이의 합이 배치 영역의 density를 넘지 않게
  const total = list.reduce((sum, c) => sum + Math.PI * (c.span * Math.min(sky.w, sky.h) / 2) ** 2, 0);
  const fit = total ? Math.min(1, Math.sqrt(density * area.w * area.h / total)) : 1;
  const base = Math.min(sky.w, sky.h) * fit;
  const placed = [];
  for (const c of list) {
    if (c.pin) {
      placed.push({ id: c.id, cx: c.pin.x * sky.w, cy: c.pin.y * sky.h, r: c.span * base / 2, scale: 1, rot: 0, ok: true });
      continue;
    }
    const rnd = mulberry32(hash32(seed + ':' + c.id));
    let best = null;
    for (const s of shrink) {
      const r = c.span * base / 2 * s;
      if (2 * r > area.w || 2 * r > area.h) continue;
      for (let i = 0; i < tries; i++) {
        const cx = area.x + r + rnd() * (area.w - 2 * r);
        const cy = area.y + r + rnd() * (area.h - 2 * r);
        let clear = Infinity;
        for (const p of placed) clear = Math.min(clear, Math.hypot(cx - p.cx, cy - p.cy) - p.r - r);
        // 간격을 지키는 첫 후보를 그대로 쓴다 (가장 먼 후보를 고르면 늘 모서리로 밀려남)
        if (clear >= gap) { best = { cx, cy, r, clear, scale: s }; break; }
        if (!best || clear > best.clear) best = { cx, cy, r, clear, scale: s };
      }
      if (best && best.clear >= gap) break;
    }
    if (!best) { // 하늘이 너무 작음: 가운데에 작게
      const r = Math.min(area.w, area.h) / 2;
      best = { cx: area.x + area.w / 2, cy: area.y + area.h / 2, r, clear: -Infinity, scale: 0 };
    }
    const rot = (mulberry32(hash32(seed + ':rot:' + c.id))() - 0.5) * 30;
    placed.push({ id: c.id, cx: best.cx, cy: best.cy, r: best.r, scale: best.scale, rot, ok: best.clear >= gap });
  }
  return placed;
}

// 별자리 상자 좌표(0~1) → 화면 좌표
export function starXY(s, p) {
  const k = 2 * p.r * 0.9;
  const dx = (s.x - 0.5) * k, dy = (s.y - 0.5) * k;
  const t = p.rot * Math.PI / 180;
  return [p.cx + dx * Math.cos(t) - dy * Math.sin(t), p.cy + dx * Math.sin(t) + dy * Math.cos(t)];
}
export const starRadius = mag => Math.max(1.8, 2.2 + (4 - mag) * 0.9);

/* ---------- 달 ---------- */
const SYNODIC = 29.530588853;
const NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14);
export function moonPhase(date = new Date()) {
  const days = (date.getTime() - NEW_MOON_REF) / 864e5;
  const age = ((days % SYNODIC) + SYNODIC) % SYNODIC;
  const p = age / SYNODIC;
  return { age, p, k: (1 - Math.cos(2 * Math.PI * p)) / 2, waxing: p < 0.5 };
}
export function moonPath(p, r) {
  const waxing = p < 0.5;
  const rx = r * Math.abs(Math.cos(2 * Math.PI * p));
  const gibbous = (1 - Math.cos(2 * Math.PI * p)) / 2 > 0.5;
  const s1 = waxing ? 1 : 0;
  const s2 = waxing === gibbous ? 1 : 0;
  return `M0 ${-r} A${r} ${r} 0 0 ${s1} 0 ${r} A${rx.toFixed(2)} ${r} 0 0 ${s2} 0 ${-r}Z`;
}
// band = {x, y, w, h}: 하늘의 아래 30% 띠. 지평선 아래면 띠 바닥에 반쯤 걸쳐 흐리게.
export function moonPlacement(now, p, band) {
  const hours = now.getHours() + now.getMinutes() / 60;
  let H = (hours - (12 + p * 24)) * 15;
  H = ((H + 540) % 360) - 180;
  const visible = Math.abs(H) <= 90;
  const t = Math.max(-1, Math.min(1, H / 90));
  const alt = Math.max(0, Math.cos(H * Math.PI / 180));
  return {
    x: band.x + band.w * (0.5 + 0.42 * t),
    y: visible ? band.y + band.h * (1 - alt) : band.y + band.h,
    opacity: visible ? 1 : 0.35,
    visible,
  };
}

/* ---------- SVG 만들기 ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const f1 = n => Math.round(n * 10) / 10;

export function visibleConstellations(state, { max = Infinity } = {}) {
  const shown = state.constellations.filter(c => c.status !== 'queued');
  if (shown.length <= max) return shown;
  // 진행 중 1개 + 최근 완성부터
  const cur = shown.filter(c => c.status === 'current');
  const done = shown.filter(c => c.status === 'complete').sort((a, b) => b.completed_at.localeCompare(a.completed_at));
  const keep = new Set([...cur, ...done].slice(0, max).map(c => c.id));
  return shown.filter(c => keep.has(c.id));
}

// 별자리 사이 최소 간격(px): sky.yml의 gap을 화면 너비 1440px 기준으로 늘리고 줄임 (0.45배~1.6배)
export const skyGap = (skyCfg, w) => (Number(skyCfg.gap) || 24) * Math.min(1.6, Math.max(0.45, w / 1440));

// 하늘 나누기: 하늘에 나온 별자리(완성 + 진행 중)를 대기열 순서로 한 하늘에 per개씩
export function skyPages(state, per = 5) {
  const shown = state.constellations.filter(c => c.status !== 'queued');
  const pages = [];
  for (let i = 0; i < shown.length; i += per) pages.push(shown.slice(i, i + per));
  return pages.length ? pages : [[]];
}

// opts: {w, h, state, skyCfg, now, moon(bool), bgStars(bool), fresh(Set "c/s"), interactive(bool), max, top,
//        bands: [[별자리…], …] 여러 하늘을 위에서 아래로 이어 그림 (한 하늘 높이 = h / bands.length, 달은 맨 아래 하늘에만)}
export function buildSkySVG(o) {
  const { w, h, state, skyCfg = {}, now = new Date(), moon = true, bgStars = true, fresh = new Set(), interactive = true, max = Infinity, top = 0.70 } = o;
  const bands = o.bands || [visibleConstellations(state, { max })];
  const bh = h / bands.length;
  const shown = bands.flat();
  const pins = Object.fromEntries((skyCfg.pins || []).filter(p => p && p.id).map(p => [p.id, { x: Number(p.x), y: Number(p.y) }]));
  const P = {}, bandOf = {};
  bands.forEach((list, i) => {
    const place = placeConstellations(list.map(c => ({ id: c.id, span: c.span, pin: bands.length === 1 ? pins[c.id] : null })), { w, h: bh },
      { seed: skyCfg.seed || 'sky', gap: skyGap(skyCfg, w), top });
    for (const p of place) { P[p.id] = { ...p, cy: p.cy + i * bh }; bandOf[p.id] = i; }
  });
  const out = [];
  out.push(`<svg class="sky-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f1(w)} ${f1(h)}" width="${f1(w)}" height="${f1(h)}" role="group" aria-label="밤하늘: 목표를 달성할 때마다 별이 켜지는 별자리">`);
  out.push(`<defs><radialGradient id="sg-glow"><stop offset="0" stop-color="#fff6d8" stop-opacity=".85"/><stop offset=".35" stop-color="#ffe9a8" stop-opacity=".28"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="sg-moon"><stop offset=".45" stop-color="#fffbe8" stop-opacity=".35"/><stop offset="1" stop-color="#fffbe8" stop-opacity="0"/></radialGradient></defs>`);

  // 배경 잔별
  if (bgStars) {
    const rnd = mulberry32(hash32((skyCfg.seed || 'sky') + ':bg'));
    const n = Math.round(w * h / 7000);
    out.push('<g class="bg-stars" aria-hidden="true">');
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, r = 0.4 + rnd() * 0.9, a = 0.25 + rnd() * 0.5, tw = rnd() < 0.25;
      out.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="#fff" opacity="${f1(a)}"${tw ? ` class="tw" style="animation-delay:${f1(rnd() * 6)}s"` : ''}/>`);
    }
    out.push('</g>');
  }

  // 달
  if (moon) out.push(buildMoonSVG({ w, h, now }));

  // 별자리
  for (const c of shown) {
    const p = P[c.id];
    const xy = Object.fromEntries(c.stars.map(s => [s.id, starXY(s, p)]));
    const label = `${c.name}, 별 ${c.total}개 중 ${c.lit}개 켜짐`;
    out.push(`<g class="cst ${c.status}" data-c="${esc(c.id)}">`);
    if (interactive) out.push(`<circle class="chit" data-c="${esc(c.id)}" cx="${f1(p.cx)}" cy="${f1(p.cy)}" r="${f1(p.r)}" fill="transparent" tabindex="0" role="button" aria-label="${esc(label)}"/>`);
    for (const e of c.edges) {
      const A = xy[e.a], B = xy[e.b];
      if (!A || !B) continue;
      const isNew = e.lit && (fresh.has(`${c.id}/${e.a}`) || fresh.has(`${c.id}/${e.b}`));
      out.push(`<line class="ed ${e.lit ? 'on' : 'off'}${isNew ? ' new' : ''}" x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}"${isNew ? ` pathLength="1"` : ''}/>`);
    }
    for (const s of c.stars) {
      const [x, y] = xy[s.id];
      const r = starRadius(s.mag) * Math.max(0.75, p.scale || 1);
      const key = `${c.id}/${s.id}`;
      const cls = ['st', s.lit ? 'on' : 'off', fresh.has(key) ? 'new' : ''].filter(Boolean).join(' ');
      const aria = `${s.name}(${s.name_en || ''}), ${c.name}의 ${s.index}번째 별, ${s.lit ? '켜짐: ' + s.goal.title : '꺼짐'}`;
      out.push(`<g class="${cls}" data-c="${esc(c.id)}" data-s="${esc(s.id)}" data-x="${f1(x)}" data-y="${f1(y)}" transform="translate(${f1(x)} ${f1(y)})"${interactive ? ` tabindex="0" role="button" aria-label="${esc(aria)}"` : ''}>`
        + (s.lit ? `<circle class="glow" r="${f1(r * 4.2)}" fill="url(#sg-glow)"/>` : '')
        + `<circle class="core" r="${f1(s.lit ? r : r * 0.7)}"/>`
        + (interactive ? `<circle class="hit" r="14" fill="transparent"/>` : '')
        + '</g>');
    }
    const ys = Object.values(xy).map(v => v[1]);
    const ly = Math.min(bandOf[c.id] * bh + bh * top - 4, Math.max(...ys) + 26);
    const tag = c.status === 'complete' ? esc(c.name) : `${esc(c.name)} · ${c.lit}/${c.total}`;
    out.push(`<text class="cname" x="${f1(p.cx)}" y="${f1(ly)}" text-anchor="middle">${tag}</text>`);
    out.push('</g>');
  }
  out.push('</svg>');
  return out.join('');
}

// 달은 하늘 맨 아래에서 높이 20%(moonMax)까지만 뜬다
export function buildMoonSVG({ w, h, now = new Date(), moonMax = 0.20 }) {
  const ph = moonPhase(now);
  const band = { x: 0, y: h * (1 - moonMax), w, h: h * moonMax };
  const r = Math.max(14, Math.min(30, Math.min(w, h) * 0.035));
  const pos = moonPlacement(now, ph.p, band);
  const pct = Math.round(ph.k * 100);
  const name = ph.age < 1.5 || ph.age > 28 ? '그믐/삭' : ph.age < 7 ? '초승달' : ph.age < 8.4 ? '상현달' : ph.age < 14 ? '차오르는 볼록달'
    : ph.age < 15.8 ? '보름달' : ph.age < 22 ? '기우는 볼록달' : ph.age < 23.4 ? '하현달' : '그믐달';
  return `<g class="moon" id="moon" transform="translate(${f1(pos.x)} ${f1(pos.y)})" opacity="${pos.opacity}" role="img" aria-label="달: ${name}, 월령 ${ph.age.toFixed(1)}일, 밝기 ${pct}%">`
    + `<title>${name} · 월령 ${ph.age.toFixed(1)}일 · 밝기 ${pct}%${pos.visible ? '' : ' (지금은 지평선 아래)'}</title>`
    + `<circle r="${f1(r * 2.6)}" fill="url(#sg-moon)" opacity="${f1(0.25 + ph.k * 0.75)}"/>`
    + `<path d="${moonPath(ph.p, r)}" fill="#f4f1de"/>`
    + '</g>';
}

// 별자리 하나만 크게 (상세 모달, 관리자 미리보기). c는 computeSky 결과의 별자리 하나.
export function buildShapeSVG(c, { focusStar = null, interactive = false, gradId = 'sg-glow-m' } = {}) {
  const p = { cx: 150, cy: 150, r: 150, rot: 0 };
  const xy = Object.fromEntries(c.stars.map(s => [s.id, starXY(s, p)]));
  const edges = c.edges.map(e => {
    const A = xy[e.a], B = xy[e.b];
    return A && B ? `<line class="ed ${e.lit ? 'on' : 'off'}" x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}"/>` : '';
  }).join('');
  const stars = c.stars.map(s => {
    const [x, y] = xy[s.id], r = starRadius(s.mag) * 1.3;
    return `<g class="st ${s.lit ? 'on' : 'off'}${s.id === focusStar ? ' pick' : ''}" data-row="${esc(s.id)}" transform="translate(${f1(x)} ${f1(y)})"`
      + (interactive ? ` tabindex="0" role="button" aria-label="${esc(s.name)} 줄로 이동"` : '') + '>'
      + (s.lit ? `<circle class="glow" r="${f1(r * 4)}" fill="url(#${gradId})"/>` : '')
      + `<circle class="core" r="${f1(s.lit ? r : r * 0.7)}"/>` + (interactive ? '<circle class="hit" r="14" fill="transparent"/>' : '') + '</g>';
  }).join('');
  return `<svg class="cm-shape" viewBox="0 0 300 300" role="img" aria-label="${esc(c.name)} 모양"><defs><radialGradient id="${gradId}"><stop offset="0" stop-color="#fff6d8" stop-opacity=".85"/><stop offset=".35" stop-color="#ffe9a8" stop-opacity=".28"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs>${edges}${stars}</svg>`;
}

/* ---------- 목표 이름·기간 (캘린더, 목표 카드) ---------- */
// "PCCP: 응시" → 카드 이름 "PCCP", 항목 "응시". 콜론이 없으면 제목 전체가 이름이자 항목.
export const goalName = g => (g.title.includes(':') ? g.title.slice(0, g.title.indexOf(':')).trim() : g.title.trim());
export const goalItem = g => (g.title.includes(':') ? g.title.slice(g.title.indexOf(':') + 1).trim() : g.title.trim());

// (예전 데이터용) 메모의 "12/28~1/3", "1/22 시험"에서 기간을 읽는다. 연도는 만든 날 기준으로 추정.
export function goalPeriod(g, today = new Date()) {
  const m = String(g.note || '').match(/(\d{1,2})\/(\d{1,2})(?:\s*~\s*(?:(\d{1,2})\/)?(\d{1,2}))?/);
  if (!m) return g.achieved_at ? [g.achieved_at, g.achieved_at] : null;
  const base = g.created || today.toISOString().slice(0, 10);
  const by = +base.slice(0, 4), bm = +base.slice(5, 7);
  const iso = (y, mo, d) => `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const sm = +m[1], sd = +m[2];
  const sy = sm < bm - 1 ? by + 1 : by;               // 12월에 만든 목표의 "1/22"는 다음 해
  let em = m[3] ? +m[3] : sm, ed = m[4] ? +m[4] : sd, ey = sy;
  if (em < sm || (em === sm && ed < sd)) ey = sy + 1;
  if (sm < 1 || sm > 12 || em < 1 || em > 12) return null;
  return [iso(sy, sm, sd), iso(ey, em, ed)];
}

// 태그 색: 자주 쓰는 태그는 고정, 나머지는 이름으로 골라 늘 같은 색
const TAG_COLORS = { 자격증: '#6e66c9', 프로젝트: '#e6a04f', 영어: '#3fa7bd', 취업준비: '#d77fb0' };
const PALETTE = ['#7aa35c', '#c56a6a', '#5c8fd6', '#a875c9', '#c9a04a', '#4fa38a'];
export const tagColor = t => TAG_COLORS[t] || PALETTE[hash32(t || '-') % PALETTE.length];

// 마감일: due 칸, 없으면 예전 방식으로 메모의 기간 끝 날짜
export const goalDue = g => g.due || (goalPeriod(g) || [])[1] || '';

// 캘린더에 올릴 날짜: 진행하는 날을 골랐으면 그 날들, 아니면 마감일 하루 (끝낸 목표는 마감일이 없으면 달성일)
export function goalDates(g) {
  if (g.days && g.days.length) return g.days.map(d => { const i = dayInfo(g, d);
    return { date: d, kind: 'day', done: (g.days_done || []).includes(d), status: i.status, note: i.note }; });
  const due = goalDue(g) || (g.done ? g.achieved_at : '');
  return due ? [{ date: due, kind: 'due', done: g.done }] : [];
}
