// 메인 페이지: 밤하늘 그리기, 별 말풍선, 별자리 팝오버·상세 모달, 진행 상황과 목표 목록
import { catalogMap, normGoals, computeSky, skyPages, buildSkySVG, buildMoonSVG, buildShapeSVG, goalName, goalItem, goalDue, goalDates, tagColor, repeatStats, DAY_STATUS } from 'sky-core';

const raw = JSON.parse(document.getElementById('sky-data').textContent);
const catalog = catalogMap(raw.constellations);
const skyCfg = raw.sky || {};
const queue = (skyCfg.queue || []).filter(id => catalog[id]);
const goals = normGoals(raw.goals);
const state = computeSky(catalog, queue, goals);
const byId = Object.fromEntries(state.constellations.map(c => [c.id, c]));

const hero = document.querySelector('.sky-stage'); // 고정 배경 (말풍선 위치 기준)
const skyBox = document.getElementById('sky');
const tip = document.getElementById('sky-tip');
const dlg = document.getElementById('cm');
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const starLabel = s => `${esc(s.name)}${s.name_en ? `(${esc(s.name_en)})` : ''}`;

/* ---------- 방금 켜진 별: 지난 방문 때 켜져 있던 별과 비교 ---------- */
const litKeys = state.constellations.flatMap(c => c.stars.filter(s => s.lit).map(s => `${c.id}/${s.id}`));
let fresh = new Set();
try {
  const prev = JSON.parse(localStorage.getItem('sky-lit') || 'null');
  if (Array.isArray(prev)) fresh = new Set(litKeys.filter(k => !prev.includes(k)));
  localStorage.setItem('sky-lit', JSON.stringify(litKeys));
} catch { /* 저장소를 못 쓰는 브라우저: 애니메이션 없이 그림 */ }

/* ---------- 하늘 그리기 ---------- */
// 한 하늘에 별자리 5개. 처음에는 진행 중 별자리가 있는 마지막 하늘을 보여 줌
const PER_SKY = 5;
const pages = skyPages(state, PER_SKY);
let page = pages.length - 1;
let full = false; // 전체 하늘 보기
let size = { w: 0, h: 0 };
let tipFor = null; // 말풍선이 열려 있는 별('별자리/별') 또는 별자리 id
function draw(force) {
  const r = skyBox.getBoundingClientRect();
  const w = Math.round(r.width), h = Math.round(r.height);
  if (!w || !h || (force !== true && w === size.w && h === size.h)) return;
  size = { w, h };
  closeTip();
  skyBox.innerHTML = buildSkySVG({ w, h, state, skyCfg, fresh, bands: full ? pages : [pages[page]] });
  fresh = new Set(); // 반짝임은 처음 한 번만
}
const $id = id => document.getElementById(id);
function renderSkyNav() {
  const many = pages.length > 1;
  $id('sky-prev').hidden = $id('sky-next').hidden = !many || full;
  $id('sky-prev').disabled = page === 0;
  $id('sky-next').disabled = page === pages.length - 1;
  $id('sky-page').textContent = many ? `하늘 ${page + 1} / ${pages.length}` : '';
  $id('sky-tools').hidden = full;
  $id('sky-exit').hidden = !full;
}
function goPage(i) {
  if (full || i < 0 || i >= pages.length || i === page) return;
  page = i; renderSkyNav(); draw(true);
  skyBox.classList.remove('flip'); void skyBox.offsetWidth; skyBox.classList.add('flip');
}
function setFull(on) {
  full = on;
  document.body.classList.toggle('sky-full', on);
  document.documentElement.style.setProperty('--pages', pages.length);
  renderSkyNav();
  window.scrollTo(0, 0);
  requestAnimationFrame(() => draw(true));
  if (on) $id('sky-exit').focus(); else $id('sky-all').focus();
}
$id('sky-prev').addEventListener('click', () => goPage(page - 1));
$id('sky-next').addEventListener('click', () => goPage(page + 1));
$id('sky-all').addEventListener('click', () => setFull(true));
$id('sky-exit').addEventListener('click', () => setFull(false));
document.addEventListener('keydown', e => {
  if (dlg.open || e.target.closest('input, textarea, select, [contenteditable]')) return;
  if (e.key === 'Escape' && full) setFull(false);
  if (!full && e.key === 'ArrowLeft') goPage(page - 1);
  if (!full && e.key === 'ArrowRight') goPage(page + 1);
});
// 별자리 상세 창 등에서 다른 하늘의 별자리를 부르면 그 하늘로 넘김
function showPageOf(cid) {
  const i = pages.findIndex(list => list.some(c => c.id === cid));
  if (i >= 0 && i !== page && !full) goPage(i);
}
renderSkyNav();
new ResizeObserver(draw).observe(skyBox);
draw();
setInterval(() => { // 달 위치만 1분마다 갱신
  const m = skyBox.querySelector('#moon');
  if (m) m.outerHTML = buildMoonSVG({ w: size.w, h: size.h, now: new Date() });
}, 60_000);

/* ---------- 말풍선 (별 / 별자리 팝오버 공통) ---------- */
function placeTip(x, y) {
  const box = skyBox.getBoundingClientRect(), hb = hero.getBoundingClientRect();
  tip.hidden = false;
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  let left = box.left - hb.left + x + 16, topPx = box.top - hb.top + y - th - 12;
  if (left + tw > hb.width - 12) left = box.left - hb.left + x - tw - 16; // 오른쪽으로 넘치면 왼쪽으로
  if (topPx < 12) topPx = box.top - hb.top + y + 16;
  tip.style.left = Math.max(12, left) + 'px';
  tip.style.top = topPx + 'px';
}
function closeTip() {
  tip.hidden = true; tipFor = null;
  skyBox.querySelectorAll('.cst.focus').forEach(g => g.classList.remove('focus'));
}
function focusConstellation(cid) {
  skyBox.querySelectorAll('.cst').forEach(g => g.classList.toggle('focus', g.dataset.c === cid));
}

function showStar(el) {
  const c = byId[el.dataset.c], s = c.stars.find(x => x.id === el.dataset.s);
  const key = `${c.id}/${s.id}`;
  if (tipFor === key) return closeTip();
  let body;
  if (s.lit) body = `<p class="tip-goal">${esc(s.goal.title)}</p><p class="tip-meta">${esc(s.goal.achieved_at)} 달성</p>`;
  else body = `<p class="tip-meta">아직 꺼진 별이에요</p>`;
  tip.innerHTML = `<p class="tip-title"><b>${starLabel(s)}</b></p><p class="tip-meta">${esc(c.name)}의 ${s.index}번째 별</p>${body}`
    + `<button type="button" class="tip-more" data-open="${esc(c.id)}" data-star="${esc(s.id)}">${esc(c.name)} 기록 보기 →</button>`;
  focusConstellation(c.id);
  placeTip(+el.dataset.x, +el.dataset.y);
  tipFor = key;
}

function showPopover(cid, x, y) {
  const c = byId[cid];
  if (tipFor === cid) return closeTip();
  const done = c.stars.filter(s => s.lit);
  let body;
  if (!done.length) body = `<p>첫 번째 별을 기다리는 중이에요.</p>`;
  else {
    const items = done.slice(0, 4).map(s => `<li>${esc(s.goal.title)}</li>`).join('');
    body = `<p>아래 목표들을 달성했어요.</p><ul>${items}</ul>${done.length > 4 ? `<p class="tip-meta">외 ${done.length - 4}개</p>` : ''}`;
  }
  tip.innerHTML = `<p class="tip-title"><b>${esc(c.name)}</b> <span class="tip-meta">${c.lit}/${c.total}</span></p>${body}`
    + `<button type="button" class="tip-more" data-open="${esc(c.id)}">기록 보기 →</button>`;
  focusConstellation(cid);
  placeTip(x, y);
  tipFor = cid;
}

function activate(target) {
  const star = target.closest('.st');
  if (star) return showStar(star);
  const hit = target.closest('.chit');
  if (hit) return showPopover(hit.dataset.c, +hit.getAttribute('cx'), +hit.getAttribute('cy') - +hit.getAttribute('r') * 0.6);
  closeTip();
}
skyBox.addEventListener('click', e => activate(e.target));
skyBox.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(e.target); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !tip.hidden) closeTip(); });
document.addEventListener('click', e => {
  const more = e.target.closest('[data-open]');
  if (more) { openModal(more.dataset.open, more.dataset.star, true); return; }
  if (!tip.hidden && !tip.contains(e.target) && !skyBox.contains(e.target)) closeTip();
});

/* ---------- 별자리 상세 모달 ---------- */
function openModal(cid, starId, push) {
  const c = byId[cid];
  if (!c) return;
  showPageOf(cid);
  closeTip();
  const idx = state.constellations.indexOf(c);
  const prev = state.constellations[idx - 1], next = state.constellations[idx + 1];
  const badge = { complete: '완성', current: '진행 중', partial: '일부 켜짐', queued: '대기 중' }[c.status];
  const rows = c.stars.map(s => `<li id="cm-${esc(s.id)}" class="${s.lit ? 'on' : 'off'}${s.id === starId ? ' pick' : ''}">`
    + `<span class="cm-i">${s.index}</span><span class="cm-star">${starLabel(s)}</span>`
    + (s.lit ? `<span class="cm-goal">${esc(s.goal.title)}</span><span class="cm-date">${esc(s.goal.achieved_at)}</span>`
      : `<span class="cm-goal cm-wait">아직 꺼져 있어요</span><span class="cm-date"></span>`)
    + '</li>').join('');
  dlg.innerHTML = `<div class="cm-head"><div><p class="cm-meta"><span class="cm-badge ${c.status}">${badge}</span> 별 ${c.lit} / ${c.total}</p>`
    + `<h2 id="cm-title">${esc(c.name)} <small>${esc(c.name_en || '')}</small></h2></div>`
    + `<button type="button" class="cm-x" aria-label="닫기">×</button></div>`
    + `<div class="cm-body">${buildShapeSVG(c, { focusStar: starId, interactive: true })}<ol class="cm-list">${rows}</ol></div>`
    + `<div class="cm-foot"><span>${c.completed_at ? `${esc(c.completed_at)} 완성` : ''}</span><span class="cm-nav">`
    + (prev ? `<button type="button" data-go="${esc(prev.id)}">← ${esc(prev.name)}</button>` : '')
    + (next ? `<button type="button" data-go="${esc(next.id)}">${esc(next.name)} →</button>` : '')
    + '</span></div>';
  if (!dlg.open) dlg.showModal();
  if (starId) dlg.querySelector(`#cm-${CSS.escape(starId)}`)?.scrollIntoView({ block: 'nearest' });
  const hash = `#c-${cid}${starId ? '/' + starId : ''}`;
  if (push && location.hash !== hash) history.pushState(null, '', hash);
}
function closeModal() {
  if (dlg.open) dlg.close();
}
dlg.addEventListener('close', () => {
  if (location.hash.startsWith('#c-')) history.replaceState(null, '', location.pathname + location.search);
});
dlg.addEventListener('click', e => {
  if (e.target === dlg || e.target.closest('.cm-x')) return closeModal();
  const go = e.target.closest('[data-go]');
  if (go) return openModal(go.dataset.go, null, true);
  const st = e.target.closest('[data-row]');
  if (st) pickRow(st.dataset.row);
});
dlg.addEventListener('keydown', e => {
  const st = e.target.closest?.('[data-row]');
  if (st && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickRow(st.dataset.row); }
});
function pickRow(sid) {
  dlg.querySelectorAll('.pick').forEach(x => x.classList.remove('pick'));
  dlg.querySelector(`[data-row="${CSS.escape(sid)}"]`)?.classList.add('pick');
  const row = dlg.querySelector(`#cm-${CSS.escape(sid)}`);
  row?.classList.add('pick');
  row?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function fromHash() {
  const m = location.hash.match(/^#c-([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/);
  if (m && byId[m[1]]) openModal(m[1], m[2], false);
  else closeModal();
}
window.addEventListener('popstate', fromHash);
fromHash();

/* ---------- 둘째 화면: 진행 중 별자리, 목표 목록 ---------- */
function renderProgress() {
  const box = document.getElementById('current');
  const c = state.current;
  if (!c) {
    box.innerHTML = state.constellations.length
      ? `<p class="cur-name">모든 별자리를 완성했어요</p><p class="cur-next">관리자 화면 → 하늘 설정에서 새 별자리를 대기열에 추가해 주세요.</p>`
      : `<p class="cur-name">대기열에 별자리가 없어요</p>`;
    return;
  }
  const pct = Math.round(c.lit / c.total * 100);
  box.innerHTML = `<p class="cur-label">지금 밝히는 별자리</p>`
    + `<p class="cur-name"><button type="button" class="linkish" data-open="${esc(c.id)}">${esc(c.name)}</button> <span>${esc(c.name_en || '')}</span></p>`
    + `<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${c.total}" aria-valuenow="${c.lit}" aria-label="${esc(c.name)} 진행"><span style="width:${pct}%"></span></div>`
    + `<p class="cur-next">별 <b>${c.lit}</b> / ${c.total}개 켜짐</p>`;
}

/* ---------- 캘린더 ---------- */
const todayISO = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const mainTag = g => g.tags[0] || '기타';
// 진행하는 날을 고른 목표는 그 날들에, 나머지는 마감일 하루에 표시
const events = goals.flatMap(g => goalDates(g).map(d => ({ g, due: d.date, kind: d.kind, done: d.done, status: d.status || '', note: d.note || '' })));
const evNote = e => e.note || e.g.note || '';
const evMark = e => e.done ? '★ ' : e.status === 'missed' ? '✕ ' : e.status === 'canceled' ? '취소 · ' : '';
const md = iso => `${+iso.slice(5, 7)}/${+iso.slice(8, 10)}`;
const dday = iso => { const n = Math.round((Date.parse(iso) - Date.parse(todayISO)) / 864e5); return n > 0 ? `D-${n}` : n === 0 ? '오늘 마감' : `마감 ${-n}일 지남`; };
// 보여 줄 달: 일정이 있는 달 + 이번 달
const monthSet = new Set([todayISO.slice(0, 7)]);
for (const { due } of events) monthSet.add(due.slice(0, 7));
const months = [...monthSet].sort();
let calMonth = todayISO.slice(0, 7);
let calDay = todayISO;
const MONTH_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// 메모 버튼: 마우스를 올리면 말풍선, 누르면 바로 아래에 펼침 (목표 카드·달력 날짜 목록 공통)
const noteBtn = note => `<button type="button" class="note-btn" data-note aria-expanded="false" aria-label="메모 보기" data-tip="${esc(note)}">메모</button>`;
function toggleNote(e) {
  const b = e.target.closest('[data-note]'); if (!b) return;
  const note = b.closest('li').querySelector('.gnote');
  const open = b.getAttribute('aria-expanded') !== 'true';
  b.setAttribute('aria-expanded', open); b.setAttribute('aria-label', open ? '메모 닫기' : '메모 보기');
  note.hidden = !open;
}
document.getElementById('cal-day').addEventListener('click', toggleNote);
// 빨간 표시(기한 지남): 일반 목표는 마감일이 지났는데 미달성.
// 반복 목표는 마지막 진행일이 지났고, 체크도 '못함'도 아닌 날이 남아 있을 때만 (못한 날은 빨갛게 하지 않음)
function isLate(g, due) {
  if (g.done) return false;
  if (!g.days.length) return !!due && due < todayISO;
  const st = repeatStats(g);
  return st.last < todayISO && g.days.some(d => !g.days_done.includes(d) && !(g.day_info || []).some(x => x.date === d && x.status));
}
function repeatLabel(g) {
  const st = repeatStats(g);
  return `★ ${st.done}/${st.total}회 · ~${md(st.last)}`;
}
function dayLabel(e) {
  if (e.kind !== 'day') return e.g.done ? `${md(e.g.achieved_at)} 달성` : dday(e.due);
  const st = repeatStats(e.g);
  if (e.status === 'canceled') return '취소한 날';
  return `${st.nth(e.due)}/${st.total}회차${e.done ? ' ★ 달성' : e.status === 'missed' ? ' · 못함' : ''}`;
}
function renderCalendar() {
  const [y, m] = calMonth.split('-').map(Number);
  document.getElementById('cal-months').innerHTML = months.map(k =>
    `<button type="button" data-month="${k}" aria-pressed="${k === calMonth}">${+k.slice(5)}월</button>`).join('');
  document.getElementById('cal-month').innerHTML = `${MONTH_EN[m - 1]} <small>${y}.${String(m).padStart(2, '0')}</small>`;
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let html = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((d, i) => `<div class="dow${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}">${d}</div>`).join('');
  for (let i = 0; i < first; i++) html += '<div class="day blank"></div>';
  for (let d = 1; d <= days; d++) {
    const iso = `${calMonth}-${String(d).padStart(2, '0')}`;
    const here = events.filter(e => e.due === iso);
    const allDone = here.length && here.every(e => e.done);
    const cls = ['day', iso === todayISO ? 'today' : '', allDone ? 'done-day' : '', iso === calDay ? 'picked' : '', iso < todayISO ? 'past' : ''].filter(Boolean).join(' ');
    html += `<button type="button" class="${cls}" data-day="${iso}" aria-label="${m}월 ${d}일, 마감 ${here.length}개"><span class="n">${d}</span>`
      + here.slice(0, 3).map(e => `<span class="ev${e.done ? ' done' : ''}${e.kind === 'day' ? ' rep' : ''}${e.status ? ' ' + e.status : ''}" title="${esc(e.g.title + (e.status ? ` (${DAY_STATUS[e.status]})` : '') + (evNote(e) ? ' · ' + evNote(e) : ''))}" style="--c:${tagColor(mainTag(e.g))}">${evMark(e)}${esc(goalName(e.g))}</span>`).join('')
      + (here.length > 3 ? `<span class="more">+${here.length - 3}</span>` : '') + '</button>';
  }
  const tail = (7 - (first + days) % 7) % 7;
  for (let i = 0; i < tail; i++) html += '<div class="day blank"></div>';
  document.getElementById('cal-grid').innerHTML = html;
  renderDay();
}
function renderDay() {
  const box = document.getElementById('cal-day');
  if (calDay.slice(0, 7) !== calMonth) { box.innerHTML = ''; return; }
  const here = events.filter(e => e.due === calDay);
  const [y, m, d] = calDay.split('-').map(Number);
  const dow = '일월화수목금토'[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  box.innerHTML = `<p class="cal-day-title">${m}월 ${d}일 (${dow})${calDay === todayISO ? ' · 오늘' : ''}</p>`
    + (here.length ? `<ul>${here.map(e => `<li class="${e.done ? 'done' : ''}${e.status ? ' ' + e.status : ''}"><i style="background:${tagColor(mainTag(e.g))}"></i>`
      + `<span>${esc(e.g.title)}${evNote(e) ? noteBtn(evNote(e)) : ''}</span><em>${dayLabel(e)}</em>${evNote(e) ? `<p class="gnote" hidden>${esc(evNote(e))}</p>` : ''}</li>`).join('')}</ul>`
      : `<p class="cal-none">이날 할 목표가 없어요.</p>`);
}
document.getElementById('cal-months').addEventListener('click', e => {
  const b = e.target.closest('[data-month]'); if (!b) return;
  calMonth = b.dataset.month;
  if (calDay.slice(0, 7) !== calMonth) calDay = calMonth === todayISO.slice(0, 7) ? todayISO : `${calMonth}-01`;
  renderCalendar();
});
document.getElementById('cal-grid').addEventListener('click', e => {
  const b = e.target.closest('[data-day]'); if (!b) return;
  calDay = b.dataset.day; renderCalendar();
});
const tagSet = new Set(goals.map(mainTag));
const TAG_ORDER_L = ['자격증', '프로젝트', '영어', '취업준비'];
document.getElementById('cal-legend').innerHTML = [...tagSet].sort((a, b) => ((TAG_ORDER_L.indexOf(a) + 1) || 99) - ((TAG_ORDER_L.indexOf(b) + 1) || 99)).map(t => `<span><i style="background:${tagColor(t)}"></i>#${esc(t)}</span>`).join('') + '<span>★ 달성</span><span>✕ 못함</span><span class="lg-cancel">취소</span>';

/* ---------- 목표 카드: 태그별 → 이름별 ---------- */
const filter = { status: 'all', tag: '', q: '' };
const TAG_ORDER = ['자격증', '프로젝트', '영어', '취업준비'];
const tags = [...tagSet].sort((a, b) => ((TAG_ORDER.indexOf(a) + 1) || 99) - ((TAG_ORDER.indexOf(b) + 1) || 99) || a.localeCompare(b, 'ko'));
function renderFilter() {
  const btn = (kind, value, label, on) => `<button type="button" data-${kind}="${esc(value)}" aria-pressed="${on}">${label}</button>`;
  document.getElementById('goal-filter').innerHTML =
    `<span class="grp" role="group" aria-label="상태로 거르기">${btn('status', 'all', '전체', filter.status === 'all')}${btn('status', 'open', '진행 중', filter.status === 'open')}${btn('status', 'done', '달성', filter.status === 'done')}</span>`
    + `<span class="grp" role="group" aria-label="태그로 거르기">${tags.map(t => btn('tag', t, '#' + esc(t), filter.tag === t)).join('')}</span>`;
}
function renderCards() {
  const q = filter.q.trim().toLowerCase();
  const match = g => (filter.status === 'all' || (filter.status === 'done') === g.done)
    && (!q || [g.title, g.note, ...g.tags].some(v => String(v || '').toLowerCase().includes(q)));
  const out = [];
  for (const t of tags) {
    if (filter.tag && filter.tag !== t) continue;
    const list = goals.filter(g => mainTag(g) === t);
    const names = [...new Set(list.map(goalName))];
    const cards = [];
    for (const n of names) {
      const all = list.filter(g => goalName(g) === n);
      const shown = all.filter(match);
      if (!shown.length) continue;
      const dn = all.filter(g => g.done).length;
      const exam = all.find(g => /응시|시험/.test(goalItem(g) + ' ' + (g.note || '')) && goalDue(g));
      const link = all.find(g => g.link)?.link;
      cards.push(`<article class="gcard${dn === all.length ? ' complete' : ''}">`
        + `<div class="gc-head"><span class="gc-icon" style="background:${tagColor(t)}" aria-hidden="true">${dn === all.length ? '★' : '✦'}</span>`
        + `<div><h4>${esc(n)}</h4><p>별 ${dn}/${all.length}${exam ? ` · ${md(goalDue(exam))} 시험` : ''}</p></div></div>`
        + `<div class="gc-segs" aria-hidden="true">${all.map((g, i) => `<i${i < dn ? ' class="on"' : ''}></i>`).join('')}</div>`
        + (link ? `<a class="gc-link" href="${esc(link)}" target="_blank" rel="noopener">▸ 기록 보기</a>` : '')
        + `<ul>${shown.map(g => { const due = goalDue(g); return `<li class="${g.done ? 'done' : ''}"><span class="chk" aria-hidden="true"></span>`
          + `<span class="gi">${g.link ? `<a href="${esc(g.link)}" target="_blank" rel="noopener">${esc(goalItem(g))}</a>` : esc(goalItem(g))}<span class="sr-only">${g.done ? ' (달성)' : ''}</span>`
          + (g.note ? noteBtn(g.note) : '') + `</span>`
          + `<em${isLate(g, due) ? ' class="late"' : ''}>${g.done ? `${md(g.achieved_at)} ✓` : g.days.length ? repeatLabel(g) : due ? `~${md(due)}` : ''}</em>`
          + (g.note ? `<p class="gnote" hidden>${esc(g.note)}</p>` : '') + `</li>`; }).join('')}</ul></article>`);
    }
    if (!cards.length) continue;
    const dn = list.filter(g => g.done).length;
    out.push(`<section class="gtag"><h3><i style="background:${tagColor(t)}"></i>#${esc(t)} <small>${dn}/${list.length}</small></h3><div class="gcards">${cards.join('')}</div></section>`);
  }
  document.getElementById('goal-groups').innerHTML = out.join('')
    || `<p class="goal-none">${goals.length ? '조건에 맞는 목표가 없어요.' : '아직 목표가 없어요. 관리자 화면에서 첫 목표를 추가해 보세요.'}</p>`;
  const done = goals.filter(g => g.done).length;
  document.getElementById('stat').textContent = `${done} / ${goals.length} 달성`;
}
document.getElementById('goal-filter').addEventListener('click', e => {
  const b = e.target.closest('[data-status],[data-tag]'); if (!b) return;
  if ('status' in b.dataset) filter.status = b.dataset.status;
  if ('tag' in b.dataset) filter.tag = filter.tag === b.dataset.tag ? '' : b.dataset.tag;
  renderFilter(); renderCards();
});
document.getElementById('goal-groups').addEventListener('click', toggleNote);
document.getElementById('goal-q').addEventListener('input', e => { filter.q = e.target.value; renderCards(); });

renderProgress();
renderCalendar();
renderFilter();
renderCards();

/* ---------- 스크롤하면 카드가 아래에서 올라옴 ---------- */
const io = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
}, { threshold: 0.05 });
// 첫 화면(제목·링크)은 열자마자 올라오고, 아래 카드는 스크롤로 보일 때 올라옴
document.querySelectorAll('.screen-1 [data-reveal]').forEach(el => requestAnimationFrame(() => el.classList.add('is-in')));
document.querySelectorAll('.screen-2 [data-reveal]').forEach(el => io.observe(el));
// 내용이 말풍선을 덮지 않게: 스크롤하면 말풍선을 닫음
let lastY = scrollY;
addEventListener('scroll', () => { if (!tip.hidden && Math.abs(scrollY - lastY) > 40) closeTip(); if (tip.hidden) lastY = scrollY; }, { passive: true });
