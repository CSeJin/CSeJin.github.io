// 목표 관리: 왼쪽 목록(검색·필터)에서 고르면 오른쪽에서 바로 편집, 저장하면 _data/goals.yml을 GitHub에 커밋
import { load, dump } from 'https://unpkg.com/js-yaml@5.6.1/dist/js-yaml.mjs';

const REPO = 'CSeJin/CSeJin.github.io';
const BRANCH = 'master';
const PATH = '_data/goals.yml';
const API = `https://api.github.com/repos/${REPO}`;
const TOKEN_KEY = 'goals-admin.token';
const EDITABLE = ['title', 'note', 'tags', 'done', 'achieved_at', 'link', 'start', 'due', 'days', 'days_done', 'day_info'];
const DAY_STATUS = { missed: '못함', canceled: '취소' };

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜
const normDate = v => (String(v ?? '').match(/\d{4}-\d{2}-\d{2}/) || [''])[0];
const dateList = v => [...new Set((Array.isArray(v) ? v : []).map(normDate).filter(Boolean))].sort();
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* 저장 못 하면 이번 창에서만 */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* 무시 */ } },
};

/* ---------- 별 이름 (배포된 도감 기준) ---------- */
const catalog = Object.fromEntries((JSON.parse($('catalog').textContent || '[]') || []).map(c => [c.id, c]));
function starName(cid, sid) {
  const c = catalog[cid], s = c && (c.stars || []).find(x => x.id === sid);
  return c && s ? `${c.name} · ${s.name}(${s.name_en || s.id})` : `${cid}/${sid}`;
}

/* ---------- 상태 ---------- */
let token = null;
let header = '';           // 파일 맨 위 주석
let goals = [];            // 편집 중인 목록 (각 항목에 _key)
const changed = new Set(); // 고친 목표의 _key
const deleted = new Set(); // 지운 목표의 id
let selected = null;       // 고른 목표의 _key
const view = { q: '', status: 'all', tag: '' };
let keySeq = 0;

/* ---------- GitHub API ---------- */
async function gh(path, opts = {}) {
  const res = await fetch(API + path, {
    ...opts,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.headers || {}) },
  });
  if (!res.ok) {
    const err = new Error(`${res.status} ${(await res.json().catch(() => ({}))).message || res.statusText}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}
const b64ToText = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), c => c.charCodeAt(0)));
const textToB64 = text => { let s = ''; for (const b of new TextEncoder().encode(text)) s += String.fromCharCode(b); return btoa(s); };

async function fetchFile() {
  const f = await gh(`/contents/${PATH}?ref=${BRANCH}&t=${Date.now()}`);
  const text = b64ToText(f.content);
  const head = [];
  for (const line of text.split('\n')) { if (line.startsWith('#')) head.push(line); else break; }
  const data = load(text) || {};
  return { sha: f.sha, header: head.join('\n'), goals: Array.isArray(data.goals) ? data.goals.filter(Boolean) : [] };
}

/* ---------- 로그인 ---------- */
function findToken() {
  const own = store.get(TOKEN_KEY);
  if (own) return own;
  try { return JSON.parse(store.get('sveltia-cms.user') || 'null')?.token || null; } catch { return null; }
}
async function start() {
  token = findToken();
  if (!token) return showLogin();
  try {
    await reload();
    $('login').hidden = true; $('app').hidden = false; $('logout').hidden = false;
  } catch (e) {
    if (e.status === 401 || e.status === 403 || e.status === 404) { token = null; store.del(TOKEN_KEY); showLogin('토큰으로 저장소를 열 수 없어요. 토큰의 저장소와 권한을 확인해 주세요.'); }
    else setStatus(`불러오지 못했어요: ${e.message}`);
  }
}
function showLogin(msg = '') {
  $('app').hidden = true; $('login').hidden = false; $('logout').hidden = true;
  $('login-error').textContent = msg; setStatus('로그인이 필요해요');
}
$('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const t = $('token').value.trim();
  if (!t) return;
  store.set(TOKEN_KEY, t); $('token').value = '';
  await start();
});
$('logout').addEventListener('click', () => {
  if (dirtyCount() && !confirm('저장하지 않은 변경이 있어요. 로그아웃할까요?')) return;
  store.del(TOKEN_KEY); token = null; changed.clear(); deleted.clear(); showLogin();
});

/* ---------- 불러오기 ---------- */
async function reload() {
  setStatus('불러오는 중…');
  const f = await fetchFile();
  header = f.header;
  goals = f.goals.map(g => withKey(g));
  changed.clear(); deleted.clear();
  if (selected && !goals.some(g => g._key === selected)) selected = null;
  renderAll();
  setStatus(`목표 ${goals.length}개 · ${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}에 불러옴`);
}
function withKey(g) {
  const tags = Array.isArray(g.tags) ? g.tags : String(g.tags || '').split(',');
  return derive({ ...g, tags: tags.map(t => String(t).trim()).filter(Boolean), achieved_at: normDate(g.achieved_at), start: normDate(g.start), due: normDate(g.due),
    days: dateList(g.days), days_done: dateList(g.days_done), day_info: infoList(g.day_info),
    done: g.done === true || g.done === 'true' || !!normDate(g.achieved_at), _key: g.id ? `id:${g.id}` : `k:${++keySeq}` });
}
// 회차별 상태·메모: [{date, status: '' | 'missed' | 'canceled', note}]
function infoList(v) {
  const out = [];
  for (const x of Array.isArray(v) ? v : []) {
    const date = normDate(x && x.date);
    if (!date || out.some(y => y.date === date)) continue;
    out.push({ date, status: DAY_STATUS[x.status] ? x.status : '', note: String((x && x.note) || '') });
  }
  return out.sort((a, b) => a.date < b.date ? -1 : 1);
}
const dayInfo = (g, d) => g.day_info.find(x => x.date === d) || { date: d, status: '', note: '' };
function setInfo(g, d, patch) {
  const x = { ...dayInfo(g, d), ...patch };
  g.day_info = g.day_info.filter(y => y.date !== d);
  if (x.status || x.note.trim()) g.day_info = [...g.day_info, x].sort((a, b) => a.date < b.date ? -1 : 1);
}
const activeDays = g => g.days.filter(d => dayInfo(g, d).status !== 'canceled');
// 반복 목표(진행하는 날이 있음)는 날마다 달성: 모든 날에 상태(완료·못함·취소)가 있으면 목표 완료(못한 날이 있어도), 달성일 = 취소하지 않은 마지막 날
// 못함·취소한 날은 완료가 될 수 없음
function derive(g) {
  g.day_info = g.day_info.filter(x => g.days.includes(x.date));
  g.days_done = g.days_done.filter(d => g.days.includes(d) && !dayInfo(g, d).status);
  if (g.days.length) {
    const act = activeDays(g);
    const all = act.length > 0 && g.days.every(d => g.days_done.includes(d) || dayInfo(g, d).status);
    g.done = all; g.achieved_at = all ? act.at(-1) : '';
  }
  return g;
}

/* ---------- 목록 ---------- */
const isDone = g => g.done || !!g.achieved_at;
function filtered() {
  const q = view.q.trim().toLowerCase();
  return goals.filter(g =>
    (view.status === 'all' || (view.status === 'done') === isDone(g))
    && (!view.tag || g.tags.includes(view.tag))
    && (!q || [g.title, g.note, ...g.tags, g.id].some(v => String(v || '').toLowerCase().includes(q))));
}
function renderList() {
  const items = filtered();
  const open = items.filter(g => !isDone(g)).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const done = items.filter(isDone).sort((a, b) => (b.achieved_at || '').localeCompare(a.achieved_at || ''));
  const row = g => `<li><button type="button" class="item${g._key === selected ? ' on' : ''}${isDone(g) ? ' done' : ''}" data-key="${esc(g._key)}">`
    + `<span class="chk" aria-hidden="true"></span><span class="item-main"><span class="item-title">${esc(g.title || '(제목 없음)')}`
    + `${changed.has(g._key) ? ' <i class="dot" title="저장하지 않음"></i>' : ''}</span>`
    + (g.tags.length ? `<span class="item-tags">${g.tags.map(t => `#${esc(t)}`).join(' ')}</span>` : '')
    + `</span><span class="item-date${!isDone(g) && g.due && g.due < today() ? ' late' : ''}">${isDone(g) ? `${esc(g.achieved_at.slice(5))} ✓` : g.days.length ? `${g.days_done.length}/${g.days.length}회` : g.due ? `~${esc(g.due.slice(5))}` : ''}</span></button></li>`;
  $('list').innerHTML = (open.length ? `<li class="group">진행 중 ${open.length}</li>${open.map(row).join('')}` : '')
    + (done.length ? `<li class="group">달성 ${done.length}</li>${done.map(row).join('')}` : '')
    + (!items.length ? `<li class="none">${view.q ? `"${esc(view.q)}"에 맞는 목표가 없어요.` : '목표가 없어요.'}</li>` : '');
  $('count').textContent = view.q || view.tag || view.status !== 'all' ? `${items.length}개 / 전체 ${goals.length}개` : `전체 ${goals.length}개`;
}
function renderTags() {
  const counts = new Map();
  goals.forEach(g => g.tags.forEach(t => counts.set(t, (counts.get(t) || 0) + 1)));
  const tags = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b, 'ko'));
  if (view.tag && !counts.has(view.tag)) view.tag = '';
  $('tag-filter').innerHTML = tags.length
    ? [`<button type="button" data-tag="" aria-pressed="${!view.tag}">모든 태그</button>`,
      ...tags.map(t => `<button type="button" data-tag="${esc(t)}" aria-pressed="${view.tag === t}">#${esc(t)} <span>${counts.get(t)}</span></button>`)].join('')
    : '';
  $('tag-options').innerHTML = tags.map(t => `<option value="${esc(t)}">`).join('');
}
$('q').addEventListener('input', e => { view.q = e.target.value; renderList(); });
document.querySelector('.seg').addEventListener('click', e => {
  const b = e.target.closest('[data-status]'); if (!b) return;
  view.status = b.dataset.status;
  document.querySelectorAll('.seg [data-status]').forEach(x => x.setAttribute('aria-pressed', x === b));
  renderList();
});
$('tag-filter').addEventListener('click', e => {
  const b = e.target.closest('[data-tag]'); if (!b) return;
  view.tag = b.dataset.tag; renderTags(); renderList();
});
$('list').addEventListener('click', e => {
  const b = e.target.closest('[data-key]'); if (!b) return;
  select(b.dataset.key);
});

/* ---------- 편집 ---------- */
const cur = () => goals.find(g => g._key === selected);
function select(key) {
  selected = key;
  renderList(); renderEditor();
  document.body.classList.add('editing'); // 좁은 화면: 편집 칸으로 전환
  $('f-title').focus({ preventScroll: true });
}
function renderEditor() {
  const g = cur();
  $('empty').hidden = !!g; $('editor').hidden = !g;
  if (!g) return;
  $('f-title').value = g.title || '';
  $('f-note').value = g.note || '';
  $('f-link').value = g.link || '';
  $('f-done').checked = isDone(g);
  $('f-date').value = g.achieved_at || '';
  const rep = g.days.length > 0;
  $('f-done').disabled = rep; $('f-date').disabled = rep;
  $('done-hint').textContent = rep
    ? `진행하는 날이 있는 목표는 하루씩 달성해요. 아래 '회차 체크'에서 그날을 체크하고 저장하면 별이 하나씩 켜지고, 모든 날에 완료·못함·취소 중 하나를 정하면 목표 전체가 완료돼요(못한 날이 있어도 돼요).`
    : '달성일을 적거나 완료를 켜고 저장하면, 다음 빈 별이 이 목표의 별이 돼요. 취소하려면 완료를 끄면 돼요(달성일도 함께 지워져요). 취소하면 그 뒤의 별들이 한 칸씩 당겨져요.';
  $('f-start').value = g.start || '';
  $('f-due').value = g.due || '';
  renderSpan();
  if (!miniMonth || miniFor !== g._key) { miniMonth = (g.days[0] || g.start || g.due || today()).slice(0, 7); miniFor = g._key; selDay = ''; }
  renderPlan();
  $('done-text').textContent = isDone(g) ? '달성' : '진행 중';
  renderChips();
  if (rep) {
    const got = (Array.isArray(g.day_stars) ? g.day_stars : []).filter(x => x && g.days_done.includes(normDate(x.date)) && x.star).length;
    const wait = g.days_done.length - got;
    $('m-star').textContent = `★ ${got}개 켜짐 (회차마다 하나)${wait > 0 ? ` · ${wait}개는 저장하면 배정돼요` : ''}`;
  } else $('m-star').textContent = g.star ? `★ ${starName(g.constellation, g.star)}` : isDone(g) ? '저장하면 다음 빈 별이 배정돼요' : '달성하면 배정돼요';
  $('m-created').textContent = normDate(g.created) || '-';
  $('m-id').textContent = g.id || '저장할 때 정해져요';
  $('dirty-note').textContent = changed.has(g._key) ? '저장하지 않은 변경이 있어요' : '';
}
function renderChips() {
  const g = cur();
  $('tag-chips').innerHTML = g.tags.map((t, i) => `<span class="chip">#${esc(t)}<button type="button" data-rm="${i}" aria-label="${esc(t)} 태그 빼기">×</button></span>`).join('');
}
function touch() {
  const g = cur(); if (!g) return;
  changed.add(g._key);
  renderList(); renderTags(); updateSave();
  $('dirty-note').textContent = '저장하지 않은 변경이 있어요';
}
$('f-title').addEventListener('input', e => { cur().title = e.target.value; touch(); });
$('f-note').addEventListener('input', e => { cur().note = e.target.value; touch(); });
$('f-link').addEventListener('input', e => { cur().link = e.target.value.trim(); touch(); });
$('f-done').addEventListener('change', e => {
  const g = cur();
  g.done = e.target.checked;
  g.achieved_at = g.done ? (g.achieved_at || today()) : '';
  touch(); renderEditor();
});
$('f-date').addEventListener('change', e => {
  const g = cur();
  g.achieved_at = e.target.value; g.done = !!e.target.value;
  touch(); renderEditor();
});
function addTag(raw) {
  const g = cur();
  const parts = raw.split(',').map(t => t.trim().replace(/^#/, '')).filter(Boolean);
  let added = false;
  for (const t of parts) if (!g.tags.includes(t)) { g.tags.push(t); added = true; }
  $('f-tag').value = '';
  if (added) { renderChips(); touch(); }
}
function renderSpan() {
  const g = cur(); if (!g) return;
  const d = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  let t = '';
  if (g.start && g.due) t = g.start > g.due ? '시작일이 마감일보다 늦어요' : `${d(g.start, g.due) + 1}일 동안`;
  if (g.due && !isDone(g)) { const n = d(today(), g.due); t += (t ? ' · ' : '') + (n > 0 ? `D-${n}` : n === 0 ? '오늘 마감' : `마감 ${-n}일 지남`); }
  $('span-text').textContent = t;
}
/* 진행하는 날: 요일 고르기 + 미니 달력 (한 번 누르면 일정, 두 번 완료, 세 번 지우기) */
let miniMonth = '', miniFor = null, selDay = '';
const wkSel = new Set();
const WK = '일월화수목금토';
const isoOf = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
function renderPlan() {
  const g = cur(); if (!g) return;
  $('wk').innerHTML = [...WK].map((w, i) => `<button type="button" data-wk="${i}" aria-pressed="${wkSel.has(i)}">${w}</button>`).join('');
  const [y, m] = miniMonth.split('-').map(Number);
  $('mini-title').textContent = `${y}년 ${m}월`;
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let h = [...WK].map(w => `<span class="mini-dow">${w}</span>`).join('');
  for (let i = 0; i < first; i++) h += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const iso = isoOf(y, m, d);
    const on = g.days.includes(iso), dn = g.days_done.includes(iso), ds = on ? dayInfo(g, iso).status : '';
    const inRange = g.start && g.due && g.start <= iso && iso <= g.due;
    const st = dn ? '완료' : ds ? DAY_STATUS[ds] : on ? '일정' : '없음';
    h += `<button type="button" data-d="${iso}" class="${on ? 'on' : ''}${dn ? ' dn' : ''}${ds === 'missed' ? ' ms' : ds === 'canceled' ? ' cx' : ''}${inRange ? ' rng' : ''}${iso === g.due ? ' due' : ''}${iso === today() ? ' td' : ''}" aria-label="${m}월 ${d}일 ${st}">${d}</button>`;
  }
  $('mini-grid').innerHTML = h;
  $('checks-box').hidden = !g.days.length;
  const act = activeDays(g);
  if (selDay && !g.days.includes(selDay)) selDay = '';
  $('checks').innerHTML = g.days.map(d => {
    const dn = g.days_done.includes(d), w = WK[new Date(d + 'T00:00:00Z').getUTCDay()], inf = dayInfo(g, d);
    const n = act.indexOf(d) + 1, st = dn ? '완료' : inf.status ? DAY_STATUS[inf.status] : '예정';
    return `<li><button type="button" data-chk="${d}" class="${dn ? 'dn' : ''}${inf.status === 'missed' ? ' ms' : inf.status === 'canceled' ? ' cx' : ''}${d === selDay ? ' sel' : ''}${d === today() ? ' td' : ''}${d < today() ? ' past' : ''}" aria-pressed="${dn}" title="${n ? n + '회차' : '취소한 날'} · ${st}${inf.note ? ' · ' + esc(inf.note) : ''}">`
      + `<i data-tick>${dn ? '✓' : inf.status === 'missed' ? '✕' : inf.status === 'canceled' ? '–' : ''}</i>${+d.slice(5, 7)}/${+d.slice(8)} ${w}${inf.note ? '<b aria-label="메모 있음">✎</b>' : ''}</button></li>`;
  }).join('');
  renderDayEdit(g);
  $('plan-sum').textContent = g.days.length
    ? `일정 ${activeDays(g).length}일 · 완료 ${g.days_done.length}일${g.day_info.filter(x => x.status === 'missed').length ? ` · 못함 ${g.day_info.filter(x => x.status === 'missed').length}일` : ''}${g.days.length - activeDays(g).length ? ` · 취소 ${g.days.length - activeDays(g).length}일` : ''} · ${g.days[0].slice(5)} ~ ${g.days.at(-1).slice(5)}  (달력에서 날짜를 누르면 일정에 넣거나 빼요)`
    : '요일을 고르고 "채우기"를 누르거나, 달력에서 날짜를 눌러 골라요.';
}
$('wk').addEventListener('click', e => { const b = e.target.closest('[data-wk]'); if (!b) return; const i = +b.dataset.wk; wkSel.has(i) ? wkSel.delete(i) : wkSel.add(i); renderPlan(); });
$('fill').addEventListener('click', () => {
  const g = cur();
  if (!g.start || !g.due) return toast('시작일과 마감일을 먼저 정해 주세요.');
  if (!wkSel.size) return toast('요일을 하나 이상 골라 주세요.');
  const out = [];
  for (let t = Date.parse(g.start); t <= Date.parse(g.due); t += 864e5) { const d = new Date(t); if (wkSel.has(d.getUTCDay())) out.push(d.toISOString().slice(0, 10)); }
  g.days = [...new Set([...g.days, ...out])].sort();
  derive(g); touch(); renderEditor();
  toast(`${out.length}일을 일정에 넣었어요.`);
});
// 기록이 있는 날: 완료했거나, 못함·취소·메모가 적힌 날. 지우면 그날 별과 메모도 사라지므로 따로 묻는다
const hasRecord = (g, d) => g.days_done.includes(d) || g.day_info.some(x => x.date === d && (x.status || x.note.trim()));
$('clear-days').addEventListener('click', () => {
  const g = cur(); if (!g.days.length) return;
  const keep = g.days.filter(d => hasRecord(g, d));
  if (!confirm(keep.length ? `기록(완료·못함·취소·메모)이 없는 날만 지울까요?\n기록이 있는 ${keep.length}일(${keep.map(d => d.slice(5)).join(', ')})은 남겨 둬요.` : '진행하는 날을 모두 지울까요?')) return;
  g.days = keep; derive(g); touch(); renderEditor();
  if (keep.length) toast(`기록이 있는 ${keep.length}일은 남겼어요. 꼭 지우려면 작은 달력에서 하루씩 눌러 지워요.`);
});
$('mini-grid').addEventListener('click', e => {
  const b = e.target.closest('[data-d]'); if (!b) return;
  const g = cur(), d = b.dataset.d;
  if (!g.days.includes(d)) g.days = [...g.days, d].sort(); // 달력: 일정 넣기/빼기만. 달성은 '회차 체크'에서
  else {
    if (hasRecord(g, d) && !confirm(`${+d.slice(5, 7)}/${+d.slice(8)}에는 기록(${g.days_done.includes(d) ? '완료 ★' : DAY_STATUS[dayInfo(g, d).status] || '메모'})이 있어요.\n일정에서 빼면 그날 기록${g.days_done.includes(d) ? '과 별' : ''}이 사라져요. 뺄까요?`)) return;
    g.days = g.days.filter(x => x !== d); g.days_done = g.days_done.filter(x => x !== d);
  }
  derive(g); touch(); renderEditor();
});
function renderDayEdit(g) {
  const box = $('day-edit');
  box.hidden = !selDay;
  if (!selDay) return;
  const inf = dayInfo(g, selDay), dn = g.days_done.includes(selDay), n = activeDays(g).indexOf(selDay) + 1;
  const [, m, d] = selDay.split('-').map(Number);
  $('day-edit-title').textContent = `${m}/${d} (${WK[new Date(selDay + 'T00:00:00Z').getUTCDay()]}) · ${n ? n + '회차' : '취소한 날'}`;
  const st = dn ? 'done' : inf.status;
  $('day-st').querySelectorAll('[data-st]').forEach(b => b.setAttribute('aria-pressed', b.dataset.st === st));
  if (document.activeElement !== $('day-note')) $('day-note').value = inf.note;
  $('day-hint').textContent = { done: '이날 별이 하나 켜져요.', missed: '못한 날: 횟수에는 남고 별은 켜지지 않아요. 사이트 달력에 ✕로 보여요.',
    canceled: '취소한 날: 전체 횟수에서 빠져요. 사이트 달력에 줄 그은 칸으로 보여요.', '': '아직 하지 않은 날이에요.' }[st];
}
$('checks').addEventListener('click', e => {
  const b = e.target.closest('[data-chk]'); if (!b) return;
  const g = cur(), d = b.dataset.chk;
  if (e.target.closest('[data-tick]')) { // 네모: 완료 바로 켜고 끄기
    if (g.days_done.includes(d)) g.days_done = g.days_done.filter(x => x !== d);
    else { setInfo(g, d, { status: '' }); g.days_done = [...g.days_done, d].sort(); }
    derive(g); touch();
  }
  selDay = selDay === d && !e.target.closest('[data-tick]') ? '' : d;
  renderEditor();
});
$('day-st').addEventListener('click', e => {
  const b = e.target.closest('[data-st]'); if (!b || !selDay) return;
  const g = cur(), st = b.dataset.st;
  g.days_done = g.days_done.filter(x => x !== selDay);
  setInfo(g, selDay, { status: st === 'done' ? '' : st });
  if (st === 'done') g.days_done = [...g.days_done, selDay].sort();
  derive(g); touch(); renderEditor();
});
$('day-note').addEventListener('input', e => { const g = cur(); if (!selDay) return; setInfo(g, selDay, { note: e.target.value }); touch(); });
$('day-note').addEventListener('change', () => renderPlan());
const shiftMonth = k => { let [y, m] = miniMonth.split('-').map(Number); m += k; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } miniMonth = `${y}-${String(m).padStart(2, '0')}`; renderPlan(); };
$('mini-prev').addEventListener('click', () => shiftMonth(-1));
$('mini-next').addEventListener('click', () => shiftMonth(1));

$('f-start').addEventListener('change', e => { cur().start = e.target.value; touch(); renderSpan(); renderPlan(); });
$('f-due').addEventListener('change', e => { cur().due = e.target.value; touch(); renderSpan(); renderPlan(); });
$('f-tag').addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ',') && !e.isComposing) { e.preventDefault(); addTag(e.target.value); }
  else if (e.key === 'Backspace' && !e.target.value && cur().tags.length) { cur().tags.pop(); renderChips(); touch(); }
});
$('f-tag').addEventListener('change', e => { if (e.target.value.trim()) addTag(e.target.value); }); // 자동완성에서 고른 경우
$('f-tag').addEventListener('blur', e => { if (e.target.value.trim()) addTag(e.target.value); });
$('tag-chips').addEventListener('click', e => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  cur().tags.splice(+b.dataset.rm, 1); renderChips(); touch();
});
$('tag-box').addEventListener('click', e => { if (e.target === e.currentTarget) $('f-tag').focus(); });
$('editor').addEventListener('submit', e => e.preventDefault());
$('back').addEventListener('click', () => document.body.classList.remove('editing'));

$('add').addEventListener('click', () => {
  const g = withKey({ title: '', note: '', tags: view.tag ? [view.tag] : [], done: false, achieved_at: '', start: '', due: '', days: [], days_done: [], created: today(), link: '', constellation: '', star: '' });
  g._new = true;
  goals.unshift(g);
  view.q = ''; $('q').value = '';
  changed.add(g._key);
  select(g._key); renderTags(); updateSave();
});
$('delete').addEventListener('click', () => {
  const g = cur(); if (!g) return;
  if (!confirm(`"${g.title || '(제목 없음)'}" 목표를 지울까요?${g.star ? '\n켜져 있던 별도 함께 꺼져요.' : ''}`)) return;
  if (g.id) deleted.add(g.id);
  changed.delete(g._key);
  goals = goals.filter(x => x !== g);
  selected = null;
  document.body.classList.remove('editing');
  renderAll(); updateSave();
});

/* ---------- 저장 ---------- */
const dirtyCount = () => changed.size + deleted.size;
function updateSave() {
  const n = dirtyCount();
  $('save').disabled = !n;
  $('save').textContent = n ? `저장 (${n})` : '저장';
  if (n) setStatus(`저장하지 않은 변경 ${n}개`);
}
function nextId(list) {
  const used = new Set(list.map(g => g.id).filter(Boolean));
  const year = today().slice(0, 4);
  let n = 1;
  while (used.has(`g-${year}-${String(n).padStart(3, '0')}`)) n++;
  return `g-${year}-${String(n).padStart(3, '0')}`;
}
function clean(g) {
  const out = { ...g };
  delete out._key; delete out._new;
  out.title = (out.title || '').trim();
  out.done = !!(out.done || out.achieved_at);
  out.achieved_at = out.achieved_at || '';
  if (!out.days?.length) { delete out.days; delete out.days_done; delete out.day_stars; delete out.day_info; }
  else {
    if (!out.days_done?.length) out.days_done = [];
    out.day_info = (out.day_info || []).map(x => ({ date: x.date, ...(x.status ? { status: x.status } : {}), ...(x.note.trim() ? { note: x.note.trim() } : {}) }))
      .filter(x => x.status || x.note);
    if (!out.day_info.length) delete out.day_info;
  }
  return out;
}
$('save').addEventListener('click', async () => {
  const bad = goals.find(g => changed.has(g._key) && !(g.title || '').trim());
  if (bad) { select(bad._key); toast('제목을 적어 주세요.'); return; }
  $('save').disabled = true; setStatus('저장 중…');
  try {
    // 저장 직전에 최신 파일을 받아, 고친 칸만 덮어씀 (그사이 Actions가 배정한 별은 그대로)
    const latest = await fetchFile();
    let list = latest.goals.filter(g => !deleted.has(g.id));
    const fresh = [];
    for (const g of goals) {
      if (!changed.has(g._key)) continue;
      if (g._new || !g.id) {
        const n = clean(g); n.id = nextId([...list, ...fresh]); fresh.push(n);
      } else {
        const i = list.findIndex(x => x.id === g.id);
        const src = clean(g);
        if (i >= 0) {
          for (const k of EDITABLE) { if (src[k] === undefined) delete list[i][k]; else list[i][k] = src[k]; }
          if (!src.done || src.days?.length) { list[i].constellation = ''; list[i].star = ''; } // 반복 목표는 회차별 별만 가짐
          if (!src.days?.length) delete list[i].day_stars; // 체크를 푼 날의 별은 반납
          else if (Array.isArray(list[i].day_stars)) list[i].day_stars = list[i].day_stars.filter(x => x && src.days_done.includes(normDate(x.date)));
        }
        else fresh.push(src); // 그사이 다른 곳에서 지워진 경우 다시 추가
      }
    }
    list = [...fresh, ...list];
    const text = (latest.header || header) + (latest.header || header ? '\n' : '') + dump({ goals: list });
    const n = dirtyCount();
    await gh(`/contents/${PATH}`, {
      method: 'PUT',
      body: JSON.stringify({ message: `content: 목표 ${n}개 수정 (목표 관리)`, content: textToB64(text), sha: latest.sha, branch: BRANCH }),
    });
    await reload();
    toast('저장했어요. 2~3분 뒤 사이트에 반영되고, 달성한 목표에는 별이 배정돼요.');
  } catch (e) {
    setStatus(`저장하지 못했어요: ${e.message}`);
    toast(e.status === 409 ? '그사이 파일이 바뀌었어요. 한 번 더 저장해 주세요.' : `저장하지 못했어요 (${e.message})`);
    updateSave();
  }
});
window.addEventListener('beforeunload', e => { if (dirtyCount()) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (!$('save').disabled) $('save').click(); }
});

/* ---------- 공통 ---------- */
function renderAll() { renderTags(); renderList(); renderEditor(); updateSave(); }
function setStatus(t) { $('status').textContent = t; }
let toastTimer;
function toast(t) {
  const el = $('toast'); el.textContent = t; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 4500);
}

start();
