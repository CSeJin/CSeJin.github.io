// 목표 관리: 왼쪽 목록(검색·필터)에서 고르면 오른쪽에서 바로 편집, 저장하면 _data/goals.yml을 GitHub에 커밋
import { load, dump } from 'https://unpkg.com/js-yaml@5.6.1/dist/js-yaml.mjs';

const REPO = 'CSeJin/CSeJin.github.io';
const BRANCH = 'master';
const PATH = '_data/goals.yml';
const API = `https://api.github.com/repos/${REPO}`;
const TOKEN_KEY = 'goals-admin.token';
const EDITABLE = ['title', 'note', 'tags', 'done', 'achieved_at', 'link'];

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜
const normDate = v => (String(v ?? '').match(/\d{4}-\d{2}-\d{2}/) || [''])[0];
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
  return { ...g, tags: tags.map(t => String(t).trim()).filter(Boolean), achieved_at: normDate(g.achieved_at),
    done: g.done === true || g.done === 'true' || !!normDate(g.achieved_at), _key: g.id ? `id:${g.id}` : `k:${++keySeq}` };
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
  const open = items.filter(g => !isDone(g));
  const done = items.filter(isDone).sort((a, b) => (b.achieved_at || '').localeCompare(a.achieved_at || ''));
  const row = g => `<li><button type="button" class="item${g._key === selected ? ' on' : ''}${isDone(g) ? ' done' : ''}" data-key="${esc(g._key)}">`
    + `<span class="chk" aria-hidden="true"></span><span class="item-main"><span class="item-title">${esc(g.title || '(제목 없음)')}`
    + `${changed.has(g._key) ? ' <i class="dot" title="저장하지 않음"></i>' : ''}</span>`
    + (g.tags.length ? `<span class="item-tags">${g.tags.map(t => `#${esc(t)}`).join(' ')}</span>` : '')
    + `</span><span class="item-date">${isDone(g) ? esc(g.achieved_at) : ''}</span></button></li>`;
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
  $('done-text').textContent = isDone(g) ? '달성' : '진행 중';
  renderChips();
  $('m-star').textContent = g.star ? `★ ${starName(g.constellation, g.star)}` : isDone(g) ? '저장하면 다음 빈 별이 배정돼요' : '달성하면 배정돼요';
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
  const g = withKey({ title: '', note: '', tags: view.tag ? [view.tag] : [], done: false, achieved_at: '', created: today(), link: '', constellation: '', star: '' });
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
        if (i >= 0) { for (const k of EDITABLE) list[i][k] = src[k]; if (!src.done) { list[i].constellation = ''; list[i].star = ''; } }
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
