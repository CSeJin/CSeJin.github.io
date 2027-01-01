// 포트폴리오 관리
// ① 프로젝트 가져오기: 지시서(portfolio_project.md)로 받은 md를 붙여 넣으면 검사 → 사이트 모양 미리보기 → 저장(커밋)
//    발표 자료(PDF·PPTX)를 같이 올리면 같은 커밋에 넣고 slides_file을 채움
// ② 프로젝트 순서: 끌어서 순서를 바꾸고 공개/비공개를 바꾼 뒤, 바뀐 파일만 한 번에 커밋
// 로그인·저장 방식은 목표 관리(/admin/goals/)와 같음 (같은 토큰을 씀)
import { load } from 'https://unpkg.com/js-yaml@5.6.1/dist/js-yaml.mjs';
import { marked } from 'https://cdn.jsdelivr.net/npm/marked@15/lib/marked.esm.js';

const REPO = 'CSeJin/CSeJin.github.io';
const BRANCH = 'master';
const API = `https://api.github.com/repos/${REPO}`;
const TOKEN_KEY = 'goals-admin.token';
const DIR = '_projects';
const UPLOADS = 'assets/img/uploads';
const BASE = window.PA_BASE || '/';
const ORIGIN = location.origin;
const BLOCKS = ['text', 'rows', 'flow', 'checks', 'compare', 'links'];
const TONES = { checks: ['fail', 'hold', 'ok', 'next'], compare: ['bad', 'soft', 'now', 'next'] };
const REQUIRED = ['slug', 'published', 'title', 'order', 'period', 'badge', 'summary', 'roles', 'highlight', 'my_stack', 'team', 'topic', 'context', 'intro', 'stack'];

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* 이번 창에서만 */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* 무시 */ } },
};
const filled = v => v !== undefined && v !== null && !(typeof v === 'string' && v.trim() === '') && !(Array.isArray(v) && v.length === 0);

let token = null;
let projects = [];       // [{ path, slug, text, fm, body }] 저장소의 현재 파일
let tab = 'import';

/* ---------- GitHub API ---------- */
async function gh(path, opts = {}) {
  const res = await fetch(API + path, {
    ...opts,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) },
  });
  if (!res.ok) {
    const err = new Error(`${res.status} ${(await res.json().catch(() => ({}))).message || res.statusText}`);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}
const b64ToText = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), c => c.charCodeAt(0)));
const bytesToB64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const textToB64 = text => bytesToB64(new TextEncoder().encode(text));

// 여러 파일을 커밋 하나로 저장 (파일마다 따로 커밋하면 배포가 여러 번 돌아서)
// files: [{ path, text }] 또는 [{ path, b64 }]
async function commitFiles(files, message, retry = true) {
  const ref = await gh(`/git/ref/heads/${BRANCH}`);
  const head = ref.object.sha;
  const commit = await gh(`/git/commits/${head}`);
  const tree = [];
  for (const f of files) {
    const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: f.b64 ?? textToB64(f.text), encoding: 'base64' }) });
    tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
  }
  const t = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: commit.tree.sha, tree }) });
  const c = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [head] }) });
  try {
    await gh(`/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) });
  } catch (e) {
    // 그사이 Actions·관리자 화면이 먼저 커밋했으면 최신 상태 위에 한 번 더
    if (retry && (e.status === 422 || e.status === 409)) return commitFiles(files, message, false);
    throw e;
  }
  return c.sha;
}

/* ---------- md 나누기 · 앞부분 값 바꾸기 ---------- */
const norm = t => String(t ?? '').replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
function split(text) {
  const m = norm(text).match(/^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)([\s\S]*)$/);
  return m ? { head: m[1], body: m[2] } : null;
}
// 맨 앞 칸(들여쓰기 없는 줄)의 값만 바꿈. 나머지 글은 한 글자도 안 건드림
function setFM(text, key, value) {
  const t = norm(text);
  const m = t.match(/^---\n([\s\S]*?)\n---([ \t]*(?:\n|$))/);
  if (!m) return t;
  const line = `${key}: ${value}`;
  const re = new RegExp(`^${key}:.*$`, 'm');
  const head = re.test(m[1]) ? m[1].replace(re, line) : `${m[1]}\n${line}`;
  return `---\n${head}\n---${m[2]}${t.slice(m[0].length)}`;
}
function parse(text) {
  const s = split(text);
  if (!s) return { error: { msg: '맨 위가 ---로 시작하고, 앞부분 끝에 --- 줄이 있어야 해요.', line: 1 } };
  try {
    const fm = load(s.head) || {};
    if (typeof fm !== 'object' || Array.isArray(fm)) return { error: { msg: '앞부분이 "이름: 값" 형식이 아니에요.', line: 2 } };
    return { fm, body: s.body, headLines: s.head.split('\n').length + 2 };
  } catch (e) {
    return { error: { msg: e.reason || e.message, line: (e.mark?.line ?? 0) + 2 } };
  }
}

/* ---------- YouTube · 발표 자료 ---------- */
function ytId(u) {
  u = String(u ?? '').trim(); let m;
  if ((m = u.match(/youtu\.be\/([^?&/#]+)/))) return m[1];
  if ((m = u.match(/\/shorts\/([^?&/#]+)/))) return m[1];
  if ((m = u.match(/\/embed\/([^?&/#]+)/))) return m[1];
  if ((m = u.match(/[?&]v=([^&#]+)/))) return m[1];
  return /^[\w-]{11}$/.test(u) ? u : '';
}
const slideKind = u => /docs\.google\.com\/presentation/.test(u) ? 'google' : /\.pdf($|[?#])/i.test(u) ? 'pdf' : /\.pptx?($|[?#])/i.test(u) ? 'pptx' : 'other';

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
    showTab(location.hash === '#order' ? 'order' : 'import');
  } catch (e) {
    if (e.status === 401 || e.status === 403 || e.status === 404) { token = null; store.del(TOKEN_KEY); showLogin('토큰으로 저장소를 열 수 없어요. 토큰의 저장소와 권한을 확인해 주세요.'); }
    else setStatus(`불러오지 못했어요: ${e.message}`);
  }
}
function showLogin(msg = '') {
  $('app').hidden = true; $('login').hidden = false; $('logout').hidden = true; $('save').disabled = true;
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
  if (dirty() && !confirm('저장하지 않은 변경이 있어요. 로그아웃할까요?')) return;
  store.del(TOKEN_KEY); token = null; showLogin();
});

/* ---------- 불러오기 ---------- */
async function reload() {
  setStatus('불러오는 중…');
  const list = await gh(`/contents/${DIR}?ref=${BRANCH}&t=${Date.now()}`);
  const files = list.filter(f => f.type === 'file' && /\.md$/.test(f.name));
  projects = await Promise.all(files.map(async f => {
    const d = await gh(`/contents/${f.path}?ref=${BRANCH}&t=${Date.now()}`);
    const text = norm(b64ToText(d.content));
    const p = parse(text);
    return { path: f.path, slug: f.name.replace(/\.md$/, ''), text, fm: p.fm || {}, body: p.body || '' };
  }));
  projects.sort((a, b) => (+a.fm.order || 0) - (+b.fm.order || 0));
  fillExisting();
  initOrder();
  validate();
  setStatus(`프로젝트 ${projects.length}개 · ${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}에 불러옴`);
}

/* ---------- 탭 ---------- */
function showTab(name) {
  tab = name;
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  $('tab-import').hidden = name !== 'import';
  $('tab-order').hidden = name !== 'order';
  history.replaceState(null, '', '#' + name);
  syncSave();
  if (name === 'import') fitPreview();
}
document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
$('save').addEventListener('click', () => (tab === 'import' ? saveImport() : saveOrder()));
function syncSave() { $('save').disabled = tab === 'import' ? $('save-import').disabled : $('save-order').disabled; }
const dirty = () => (tab === 'import' ? !!$('md').value.trim() && !imp.saved : orderChanges().length > 0);
window.addEventListener('beforeunload', e => { if (($('md').value.trim() && !imp.saved) || orderChanges().length) { e.preventDefault(); e.returnValue = ''; } });

/* =====================================================================
   ① 프로젝트 가져오기
   ===================================================================== */
const imp = { slides: null, mode: 'new', msgEdited: false, saved: false, pv: 'detail', result: null };

// md 입력: 붙여 넣기 · 파일 고르기 · 끌어다 놓기 · 기존 프로젝트 불러오기
let vt;
$('md').addEventListener('input', () => { imp.saved = false; clearTimeout(vt); vt = setTimeout(validate, 250); });
$('md-file').addEventListener('change', async e => { const f = e.target.files[0]; if (f) setMd(await f.text()); e.target.value = ''; });
dropZone($('md'), async f => { if (/\.(md|markdown|txt)$/i.test(f.name)) setMd(await f.text()); else toast('md 파일만 넣을 수 있어요'); });
function setMd(text) { $('md').value = norm(text); imp.saved = false; imp.msgEdited = false; validate(); }
function fillExisting() {
  const sel = $('load-existing');
  sel.replaceChildren(new Option('기존 프로젝트 불러오기…', ''), ...projects.map(p => new Option(p.fm.title || p.slug, p.slug)));
}
$('load-existing').addEventListener('change', e => {
  const p = projects.find(x => x.slug === e.target.value);
  e.target.value = '';
  if (!p) return;
  if ($('md').value.trim() && !imp.saved && !confirm('지금 칸의 내용을 지우고 불러올까요?')) return;
  setMd(p.text);
});

// 발표 자료 파일
$('slides-file').addEventListener('change', e => { const f = e.target.files[0]; if (f) setSlides(f); e.target.value = ''; });
dropZone($('slides-drop'), f => setSlides(f));
$('slides-clear').addEventListener('click', () => setSlides(null));
function setSlides(f) {
  if (f && !/\.(pdf|pptx?)$/i.test(f.name)) return toast('PDF나 PPTX 파일만 올릴 수 있어요');
  if (f && f.size > 50 * 1024 * 1024) return toast('50MB보다 큰 파일은 올릴 수 없어요. PDF로 줄여 주세요');
  imp.slides = f; imp.saved = false;
  $('slides-picked').textContent = f ? `${f.name} · ${(f.size / 1024 / 1024).toFixed(1)}MB` : 'PDF · PPTX 파일을 여기로 끌어다 놓기';
  $('slides-drop').classList.toggle('has', !!f);
  $('slides-clear').hidden = !f;
  validate();
}
function dropZone(el, onFile) {
  el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', e => { e.preventDefault(); el.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) onFile(f); });
}
const slidesPath = (slug, f) => `${UPLOADS}/${slug}-slides.${f.name.split('.').pop().toLowerCase()}`;

// 저장 방식
document.querySelectorAll('#mode [data-mode]').forEach(b => b.addEventListener('click', () => { if (!b.disabled) { imp.mode = b.dataset.mode; renderMode(); autoMsg(); } }));
function renderMode() { document.querySelectorAll('#mode [data-mode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.mode === imp.mode))); }
$('msg').addEventListener('input', () => { imp.msgEdited = true; });
function autoMsg() {
  if (imp.msgEdited) return;
  const fm = imp.result?.fm;
  $('msg').value = fm?.title ? `content: ${fm.title} 프로젝트 ${imp.mode === 'overwrite' ? '수정' : '추가'}` : '';
}

// 검사
function validate() {
  const text = $('md').value;
  const out = [];
  const add = (level, title, detail = '', fix = null) => out.push({ level, title, detail, fix });
  imp.result = null;
  if (!text.trim()) {
    add('info', 'md를 붙여 넣으면 검사해요');
    return finish(out, false);
  }
  const p = parse(text);
  if (p.error) {
    add('err', 'YAML 문법 오류', `${p.error.line}번째 줄 근처: ${p.error.msg}`);
    return finish(out, false);
  }
  const { fm } = p;
  imp.result = p;
  add('ok', 'YAML 문법 이상 없음', `${norm(text).split('\n').length}줄, 앞부분 ${p.headLines}줄`);

  // 주소(slug)
  let fatal = false;
  if (!filled(fm.slug) || !/^[a-z0-9-]+$/.test(String(fm.slug))) { add('err', '파일 이름(slug)이 없거나 형식이 달라요', '영문 소문자, 숫자, -만 쓸 수 있어요. 예: pdm-ontology'); fatal = true; }
  if (!filled(fm.title)) { add('err', '제목(title)이 없어요'); fatal = true; }

  // 필수 칸
  const missing = REQUIRED.filter(k => !filled(fm[k]) && typeof fm[k] !== 'boolean' && typeof fm[k] !== 'number');
  if (missing.length) add('warn', `비어 있는 칸 ${missing.length}개`, missing.join(', ') + ' · 비워 둬도 저장할 수 있어요');
  else add('ok', `필수 칸 ${REQUIRED.length}개 모두 있음`);
  if (Array.isArray(fm.roles) && fm.roles.length > 2) add('warn', `역할이 ${fm.roles.length}줄이에요`, '카드에는 2줄이 가장 보기 좋아요');
  if (Array.isArray(fm.my_stack) && Array.isArray(fm.stack)) {
    const extra = fm.my_stack.filter(t => !fm.stack.includes(t));
    if (extra.length) add('warn', "'내 파트 기술'에만 있는 기술이 있어요", `${extra.join(', ')} · '전체 기술'에도 넣으면 상세 페이지에 보여요`);
  }

  // 섹션과 블록
  const secs = Array.isArray(fm.sections) ? fm.sections : [];
  if (secs.length) {
    const bad = [];
    let count = 0;
    secs.forEach((s, i) => (Array.isArray(s?.blocks) ? s.blocks : []).forEach((b, j) => {
      count++;
      const where = `섹션 ${i + 1}(${s.label || s.title || ''}) 블록 ${j + 1}`;
      if (!BLOCKS.includes(b?.type)) bad.push(`${where}: 종류 "${b?.type ?? ''}"`);
      else if (TONES[b.type]) (b.items || []).forEach((it, k) => { if (it?.tone && !TONES[b.type].includes(it.tone)) bad.push(`${where} ${k + 1}번째 칸: 색 "${it.tone}"`); });
    }));
    if (bad.length) add('err', '쓸 수 없는 블록 종류나 색 값이 있어요', bad.join(' / ') + ` · 종류: ${BLOCKS.join(', ')}`);
    else add('ok', `섹션 ${secs.length}개 · 블록 ${count}개`, '블록 종류와 색 값이 모두 정해진 값이에요');
    if (bad.length) fatal = true;
  } else add('info', '섹션이 없어요', '본문의 ## 제목마다 섹션으로 나눠 보여 줘요');

  // 시연 영상
  if (filled(fm.video)) {
    const id = ytId(fm.video);
    if (id) add('ok', '시연 영상 주소 확인', `영상 id ${id}${filled(fm.thumb) ? '' : ' · 카드 썸네일로도 쓰여요'}`);
    else add('err', '시연 영상 주소에서 YouTube 영상을 찾지 못했어요', String(fm.video));
  }

  // 발표 자료
  const slug = String(fm.slug || '');
  if (imp.slides) {
    const isPdf = /\.pdf$/i.test(imp.slides.name);
    add(isPdf ? 'ok' : 'warn', `발표 자료 파일을 같이 올려요 (${isPdf ? 'PDF' : 'PPTX'})`,
      `${slug ? slidesPath(slug, imp.slides) : '(slug가 정해지면 경로가 정해져요)'}${isPdf ? ' · 페이지 안에서 바로 보여요' : ' · 오피스 뷰어로 열려 느릴 수 있어요. PDF로 바꿔 올리면 더 빨라요'}`);
  } else if (filled(fm.slides_file)) {
    const k = slideKind(fm.slides_file);
    add(k === 'pptx' ? 'warn' : 'ok', '발표 자료 파일 경로가 있어요', `${fm.slides_file}${k === 'pptx' ? ' · PDF면 더 빨리 열려요' : ''} · 이 파일이 저장소에 있어야 보여요`);
  } else if (filled(fm.slides_url)) {
    const k = slideKind(fm.slides_url);
    if (k === 'google') add('warn', '발표 자료: Google Slides 주소', '공유가 "링크가 있는 모든 사용자"로 열려 있어야 보여요');
    else if (k === 'pdf') add('ok', '발표 자료: PDF 주소', '페이지 안에서 바로 보여요');
    else if (k === 'pptx') add('warn', '발표 자료: PPTX 주소', '오피스 뷰어로 열려요. 공개 주소여야 보여요');
    else add('warn', '발표 자료 주소 형식을 모르겠어요', `${fm.slides_url} · 화면에 넣을 수 없는 사이트일 수 있어요`);
  }
  if (!filled(fm.video) && !filled(fm.slides_url) && !filled(fm.slides_file) && !imp.slides) add('info', '영상·발표 자료 없음', '상세 페이지 위쪽이 한 칸으로 넓게 보여요');

  // 같은 주소가 있나 → 저장 방식
  const exists = projects.find(x => x.slug === slug);
  $('mode').querySelector('[data-mode=new]').disabled = !!exists;
  $('mode').querySelector('[data-mode=overwrite]').disabled = !exists;
  imp.mode = exists ? 'overwrite' : 'new';
  $('mode-new-note').textContent = exists ? '같은 주소의 파일이 이미 있어요' : `${DIR}/${slug || '주소'}.md (처음 쓰는 주소)`;
  $('mode-over-note').textContent = exists ? `${exists.path}를 새 내용으로 바꿔요` : '같은 주소의 파일이 있을 때만 고를 수 있어요';
  renderMode();
  if (exists) add('warn', `기존 파일을 덮어써요`, `${exists.path} · 지금 사이트의 "${exists.fm.title || slug}"`);

  // 순서
  const others = projects.filter(x => x.slug !== slug);
  const ord = +fm.order;
  if (!Number.isFinite(ord)) add('warn', '순서(order)가 숫자가 아니에요', '목록 맨 뒤에 들어가요', { label: '맨 앞으로', run: () => setOrderInMd(1) });
  else {
    // 프로젝트 수보다 큰 숫자(예: 99)는 '맨 뒤'로 보고 다른 프로젝트는 건드리지 않음
    const shift = others.filter(x => (+x.fm.order || 0) >= ord);
    if (ord > others.length) add('warn', `순서가 ${ord}라서 목록 맨 뒤에 들어가요`, '원하는 자리가 있으면 숫자를 고치거나 저장 뒤 "프로젝트 순서"에서 바꿔요', { label: '맨 앞으로', run: () => setOrderInMd(1) });
    else if (shift.some(x => +x.fm.order === ord)) add('info', `순서 ${ord}번 자리에 들어가요`, `${shift.map(x => x.fm.title || x.slug).join(', ')}이(가) 한 칸씩 뒤로 가요 (같은 커밋에 저장)`);
    else add('ok', `순서 ${ord}번`);
  }
  autoMsg();
  return finish(out, !fatal);
}
function setOrderInMd(n) { $('md').value = setFM($('md').value, 'order', n); validate(); }
function finish(out, ok) {
  const ul = $('checks');
  ul.replaceChildren(...out.map(c => {
    const li = document.createElement('li'); li.className = c.level;
    li.innerHTML = `<i>${{ ok: '✓', warn: '!', err: '×', info: '·' }[c.level]}</i><span>${esc(c.title)}${c.detail ? `<small>${esc(c.detail)}</small>` : ''}</span>`;
    if (c.fix) { const b = document.createElement('button'); b.type = 'button'; b.className = 'fix'; b.textContent = c.fix.label; b.addEventListener('click', c.fix.run); li.append(b); }
    else li.append(document.createElement('span'));
    return li;
  }));
  $('save-import').disabled = !ok || !imp.result;
  syncSave();
  renderPreview();
  return ok;
}

// 저장
$('save-import').addEventListener('click', saveImport);
async function saveImport() {
  if (!validate()) return toast('검사에서 빨간 항목을 먼저 고쳐 주세요');
  const fm = imp.result.fm;
  const slug = String(fm.slug);
  let text = norm($('md').value);
  const files = [];
  if (imp.slides) {
    const path = slidesPath(slug, imp.slides);
    text = setFM(text, 'slides_file', '/' + path);
    files.push({ path, b64: bytesToB64(new Uint8Array(await imp.slides.arrayBuffer())) });
  }
  if (!text.endsWith('\n')) text += '\n';
  files.push({ path: `${DIR}/${slug}.md`, text });
  // 같은 순서 번호가 있으면 그 뒤 프로젝트를 한 칸씩 뒤로
  const ord = +fm.order;
  if (Number.isFinite(ord)) {
    const others = projects.filter(x => x.slug !== slug);
    if (ord <= others.length && others.some(x => +x.fm.order === ord)) others.filter(x => (+x.fm.order || 0) >= ord).forEach(x => files.push({ path: x.path, text: setFM(x.text, 'order', (+x.fm.order || 0) + 1) }));
  }
  const msg = $('msg').value.trim() || `content: ${fm.title} 프로젝트 ${imp.mode === 'overwrite' ? '수정' : '추가'}`;
  $('save-import').disabled = true; $('save').disabled = true;
  setStatus('저장하는 중…');
  try {
    await commitFiles(files, msg);
    imp.saved = true;
    if (imp.slides) { $('md').value = text; setSlides(null); }
    toast(`저장했어요 · 2~3분 뒤 /projects/${slug}/ 에 반영돼요`);
    await reload();
  } catch (e) {
    setStatus(`저장하지 못했어요: ${e.message}`);
    toast('저장하지 못했어요. 잠시 뒤 다시 눌러 주세요');
    validate();
  }
}

/* ---------- 미리보기: 사이트 틀(_layouts/project.html, portfolio.html)과 같은 모양으로 그림 ---------- */
document.querySelectorAll('[data-pv]').forEach(b => b.addEventListener('click', () => { imp.pv = b.dataset.pv; document.querySelectorAll('[data-pv]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderPreview(); }));
const mdIn = s => marked.parseInline(String(s ?? ''));
const mdBlock = s => marked.parse(String(s ?? ''));
const url = u => (/^https?:/.test(u) ? u : ORIGIN + (String(u).startsWith('/') ? u : BASE + u));
const ICON = {
  period: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  team: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c1.8.7 3 2.4 3.5 5.2"/></svg>',
  topic: '<svg viewBox="0 0 24 24"><path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16"/></svg>',
  context: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
};
const list = v => (Array.isArray(v) ? v : []);
function cardHTML(fm) {
  const id = ytId(fm.video);
  const thumb = filled(fm.thumb) ? `<img src="${esc(url(fm.thumb))}" alt="">` : id ? `<img src="https://i.ytimg.com/vi/${esc(id)}/hqdefault.jpg" alt="">` : `<span class="pr-ph">${esc(String(fm.title || '').split(':')[0])}</span>`;
  const tags = filled(fm.my_stack) ? fm.my_stack : list(fm.stack);
  const roles = filled(fm.roles) ? `<span class="pr-line"><b>역할</b><ul>${list(fm.roles).map(r => `<li>${esc(r)}</li>`).join('')}</ul></span>` : filled(fm.role) ? `<span class="pr-line"><b>역할</b><span>${esc(fm.role)}</span></span>` : '';
  return `<a class="pr"><span class="pr-thumb">${thumb}</span><span class="pr-body">
    <span class="pr-top"><h3>${esc(fm.title)}</h3><span class="pr-period">${esc(fm.period)}</span></span>
    ${filled(fm.badge) ? `<span class="pr-badge">${esc(fm.badge)}</span>` : ''}
    <span class="pr-sum">${esc(fm.summary)}</span>${roles}
    ${filled(fm.highlight) ? `<span class="pr-line"><b>핵심 성과</b><span>${mdIn(fm.highlight)}</span></span>` : ''}
    <span class="pr-foot"><span class="pr-tags">${list(tags).map(t => `<span>${esc(t)}</span>`).join('')}</span><span class="pr-more">자세히 보기 →</span></span>
  </span></a>`;
}
function blockHTML(b) {
  switch (b?.type) {
    case 'text': return `<div class="prose">${mdBlock(b.body)}</div>`;
    case 'rows': return `<div class="pd-rows">${list(b.items).map(it => `<div><b>${esc(it.key)}</b><span>${mdIn(it.text)}</span></div>`).join('')}</div>`;
    case 'flow': return `<div class="pd-flow">${list(b.steps).map((s, i, a) => `${i ? '<i>→</i>' : ''}<span${i === a.length - 1 && b.highlight_last ? ' class="last"' : ''}>${esc(s)}</span>`).join('')}</div>`;
    case 'checks': return `<div class="pd-box">${filled(b.title) ? `<h4>${esc(b.title)}</h4>` : ''}${list(b.items).map((it, i) => `<div class="r"><span><b>${i + 1}</b>${esc(it.text)}</span><span class="st ${esc(it.tone)}">${esc(it.result)}</span></div>`).join('')}</div>`;
    case 'compare': return `<div class="pd-compare${b.arrow ? ' arrow' : ''}">${list(b.items).map((it, i) => `${b.arrow && i ? '<i>→</i>' : ''}<div class="c ${esc(it.tone)}">${filled(it.value) ? `<small>${esc(it.label)}</small><b>${esc(it.value)}</b>` : `<em>${esc(it.label)}</em>`}${filled(it.text) ? `<p>${esc(it.text)}</p>` : ''}</div>`).join('')}</div>`;
    case 'links': return `<div class="pd-links">${list(b.items).map(l => `<a>${esc(l.label)} ↗</a>`).join('')}</div>`;
    default: return '';
  }
}
function detailHTML(fm, body) {
  const id = ytId(fm.video);
  const slides = imp.slides ? imp.slides.name : (fm.slides_file || fm.slides_url || '');
  const media = id || slides || filled(fm.thumb);
  const mediaFrame = id ? `<img src="https://i.ytimg.com/vi/${esc(id)}/hqdefault.jpg" alt=""><span class="pa-pv-play"></span>`
    : slides ? `<span class="pa-pv-slides">발표 자료<br><small>${esc(String(slides).split('/').pop())}</small></span>` : `<img src="${esc(url(fm.thumb))}" alt="">`;
  const tabs = id && slides ? `<div class="pd-tabs"><button aria-selected="true">시연 영상</button><button aria-selected="false">발표 자료</button></div>` : '';
  const facts = ['period', 'team', 'topic', 'context'].filter(k => filled(fm[k])).map(k => `<span>${ICON[k]}${esc(fm[k])}</span>`).join('');
  let secs = '';
  if (filled(fm.sections)) {
    secs = list(fm.sections).map(s => `<section class="pd-sec"><h2>${filled(s.label) ? `<small>${esc(s.label)}</small>` : ''}${esc(s.title).replace(/\n/g, '<br>')}</h2><div class="pd-body">${list(s.blocks).map(blockHTML).join('')}</div></section>`).join('');
  } else {
    const html = mdBlock(body);
    secs = html.split('<h2').map((part, i) => {
      if (i === 0) return part.trim() ? `<section class="pd-sec"><h2></h2><div class="pd-body prose">${part}</div></section>` : '';
      const hdr = part.split('</h2>')[0];
      return `<section class="pd-sec"><h2>${hdr.split('>').pop()}</h2><div class="pd-body prose">${part.slice(hdr.length + 5)}</div></section>`;
    }).join('');
  }
  return `<header class="pf-top"><div class="w"><a class="pf-logo">Sejin Choi</a><a class="pd-back">← 프로젝트 목록</a></div></header>
  <main class="w pd"><section class="pd-hero${media ? '' : ' solo'}">
    <div class="pd-head">${filled(fm.badge) ? `<span class="pr-badge">${esc(fm.badge)}</span>` : ''}<h1><em>${esc(fm.title)}</em></h1><div class="pd-facts">${facts}</div></div>
    <div class="pd-info"><div class="pd-desc">${mdBlock(fm.intro || fm.summary)}</div>
      <div class="pd-links">${filled(fm.github) ? '<a>GitHub 저장소 ↗</a>' : ''}${list(fm.links).map(l => `<a>${esc(l.label)} ↗</a>`).join('')}</div>
      <div class="pr-tags">${list(fm.stack).map(t => `<span>${esc(t)}</span>`).join('')}</div></div>
    ${media ? `<div class="pd-media">${tabs}<div class="pd-frame">${mediaFrame}</div><div class="pd-cap"><span>${esc(id ? fm.video_caption : fm.slides_caption)}</span><a>${id ? 'YouTube에서 보기 ↗' : '새 창에서 보기 ↗'}</a></div></div>` : ''}
  </section>${secs}</main>`;
}
function renderPreview() {
  const f = $('preview');
  const fm = imp.result?.fm;
  const inner = !fm ? '<p style="padding:40px;font:15px Pretendard,sans-serif;color:#777">검사를 통과하면 여기에 미리 보여요.</p>'
    : imp.pv === 'card' ? `<div class="w" style="padding-top:40px"><div class="pf-projects">${cardHTML(fm)}</div></div>` : detailHTML(fm, imp.result.body);
  f.srcdoc = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/pretendard.min.css">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@100;400;600;800&family=JetBrains+Mono:wght@500&display=swap">
    <link rel="stylesheet" href="${ORIGIN}${BASE}assets/css/site.css?t=${Math.floor(Date.now() / 60000)}">
    <style>html{cursor:auto}.pf-top{position:static}.pa-pv-play{position:absolute;left:50%;top:50%;width:68px;height:48px;margin:-24px 0 0 -34px;border-radius:14px;background:#ff0033}
    .pa-pv-play::after{content:"";position:absolute;left:26px;top:13px;border-left:20px solid #fff;border-top:11px solid transparent;border-bottom:11px solid transparent}
    .pa-pv-slides{position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#fff;font:700 20px Pretendard,sans-serif}.pa-pv-slides small{font-weight:500;font-size:13px;opacity:.8}</style>
    </head><body class="pf pd-page">${inner}</body></html>`;
  f.onload = fitPreview;
}
function fitPreview() {
  const f = $('preview'), box = $('pv-box');
  if (!f || !box.clientWidth) return;
  const k = box.clientWidth / 1440;
  let h = 1200;
  try { h = f.contentDocument.documentElement.scrollHeight || h; } catch { /* 무시 */ }
  f.style.height = h + 'px';
  f.style.transform = `scale(${k})`;
  box.style.setProperty('--h', h * k + 'px');
  f.parentElement.querySelector('.pa-pv-spacer')?.remove();
  const sp = document.createElement('div'); sp.className = 'pa-pv-spacer'; sp.style.height = h * k + 'px'; box.append(sp);
}
addEventListener('resize', fitPreview);

/* =====================================================================
   ② 프로젝트 순서
   ===================================================================== */
let orderRows = [];   // [{ slug, published }] 화면의 순서
function initOrder() {
  orderRows = projects.map(p => ({ slug: p.slug, published: p.fm.published !== false }));
  renderOrder();
}
const bySlug = s => projects.find(p => p.slug === s);
function orderChanges() {
  return orderRows.map((r, i) => {
    const p = bySlug(r.slug); if (!p) return null;
    const was = +p.fm.order, now = i + 1, pubWas = p.fm.published !== false;
    return was !== now || pubWas !== r.published ? { p, was, now, pubWas, pub: r.published } : null;
  }).filter(Boolean);
}
function renderOrder() {
  const ol = $('order-list');
  ol.replaceChildren(...orderRows.map((r, i) => {
    const p = bySlug(r.slug), fm = p.fm, id = ytId(fm.video);
    const li = document.createElement('li');
    li.draggable = true; li.dataset.slug = r.slug; li.className = r.published ? '' : 'off';
    const th = filled(fm.thumb) ? `<img src="${esc(url(fm.thumb))}" alt="">` : id ? `<img src="https://i.ytimg.com/vi/${esc(id)}/mqdefault.jpg" alt="">` : esc(String(fm.title || r.slug).split(':')[0]);
    li.innerHTML = `<span class="o-hd" aria-hidden="true">⋮⋮</span><span class="o-no">${i + 1}</span><span class="o-th">${th}</span>
      <span class="o-ti"><b>${esc(fm.title || r.slug)}</b><small>${esc([fm.period, fm.badge].filter(Boolean).join(' · '))}</small></span>
      <span class="o-acts"><button type="button" class="mv" data-mv="-1" aria-label="위로" ${i ? '' : 'disabled'}>↑</button><button type="button" class="mv" data-mv="1" aria-label="아래로" ${i < orderRows.length - 1 ? '' : 'disabled'}>↓</button>
      <button type="button" class="pub${r.published ? '' : ' off'}" data-pub>${r.published ? '공개' : '비공개'}</button>
      <a href="${BASE}admin/#/collections/projects/entries/${encodeURIComponent(r.slug)}" target="_blank" rel="noopener">✏️ 편집</a></span>`;
    li.querySelectorAll('[data-mv]').forEach(b => b.addEventListener('click', () => move(i, i + +b.dataset.mv)));
    li.querySelector('[data-pub]').addEventListener('click', () => { r.published = !r.published; renderOrder(); });
    li.addEventListener('dragstart', e => { li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); });
    li.addEventListener('dragend', () => li.classList.remove('dragging'));
    li.addEventListener('dragover', e => e.preventDefault());
    li.addEventListener('drop', e => { e.preventDefault(); const from = +e.dataTransfer.getData('text/plain'); if (Number.isFinite(from)) move(from, i); });
    return li;
  }));
  const ch = orderChanges();
  $('order-diff').replaceChildren(...(ch.length ? ch.map(c => {
    const li = document.createElement('li');
    const parts = [];
    if (c.was !== c.now) parts.push(`${Number.isFinite(c.was) ? c.was : '?'} → ${c.now}`);
    if (c.pubWas !== c.pub) parts.push(c.pub ? '공개로' : '비공개로');
    li.innerHTML = `<span>${esc(c.p.fm.title || c.p.slug)}</span><b>${esc(parts.join(' · '))}</b>`;
    return li;
  }) : [Object.assign(document.createElement('li'), { className: 'none', textContent: '아직 바뀐 게 없어요' })]));
  $('save-order').disabled = !ch.length;
  syncSave();
}
function move(from, to) {
  if (to < 0 || to >= orderRows.length || from === to) return;
  const [r] = orderRows.splice(from, 1); orderRows.splice(to, 0, r); renderOrder();
}
$('save-order').addEventListener('click', saveOrder);
async function saveOrder() {
  const ch = orderChanges();
  if (!ch.length) return;
  const files = ch.map(c => {
    let t = c.p.text;
    if (c.was !== c.now) t = setFM(t, 'order', c.now);
    if (c.pubWas !== c.pub) t = setFM(t, 'published', c.pub);
    return { path: c.p.path, text: t };
  });
  $('save-order').disabled = true; $('save').disabled = true;
  setStatus('저장하는 중…');
  try {
    await commitFiles(files, `content: 프로젝트 순서·공개 ${ch.length}개 수정`);
    toast('저장했어요 · 2~3분 뒤 포트폴리오에 반영돼요');
    await reload();
  } catch (e) { setStatus(`저장하지 못했어요: ${e.message}`); toast('저장하지 못했어요. 잠시 뒤 다시 눌러 주세요'); renderOrder(); }
}

/* ---------- 알림 ---------- */
function setStatus(t) { $('status').textContent = t; }
let toastTimer;
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 3500); }

start();
