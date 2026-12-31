// 포트폴리오 동작 (라이브러리 없이)
// 1) [data-reveal]  화면에 들어오면 아래에서 위로 떠오름
// 2) [data-count]   화면에 들어오면 0부터 숫자가 굴러 올라감 (지금 디자인에서는 안 씀)
// 3) [data-open]    프로젝트 카드를 누르면 팝업(dialog)이 열림
// 4) 상단 메뉴      스크롤하면 그림자가 생기고, 지금 보고 있는 섹션의 메뉴·눈금 목차가 표시됨
{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  // 1) 떠오르기: IntersectionObserver가 "화면에 들어왔다"를 알려 줌
  const show = new IntersectionObserver((list) => {
    list.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      show.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('[data-reveal]').forEach((el, i) => {
    el.style.transitionDelay = (i % 4) * 80 + 'ms'; // 같은 줄에 있는 것들은 조금씩 늦게
    if (still) el.classList.add('in'); else show.observe(el);
  });

  // 2) 숫자 굴리기
  const fmt = (v, d) => v.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const count = new IntersectionObserver((list) => {
    list.forEach((e) => {
      if (!e.isIntersecting) return;
      count.unobserve(e.target);
      const el = e.target, end = parseFloat(el.dataset.count), d = +el.dataset.decimals || 0;
      if (still) { el.textContent = fmt(end, d); return; }
      const t0 = performance.now(), dur = 1400;
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / dur), ease = 1 - Math.pow(1 - k, 3);
        el.textContent = fmt(end * ease, d);
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll('[data-count]').forEach((el) => {
    if (!still) el.textContent = fmt(0, +el.dataset.decimals || 0);
    count.observe(el);
  });

  // 3) 프로젝트 팝업: 카드의 slug로 <template id="pt-slug">의 본문을 꺼내 채움
  //    주소 끝에 #p-<slug>를 붙여 두므로, 그 주소로 들어오면 바로 열림
  const pm = document.getElementById('pm');
  if (pm) {
    const $ = (id) => document.getElementById(id);
    let opener = null;
    const open = (btn, push) => {
      opener = btn;
      $('pm-title').textContent = btn.dataset.title || '';
      $('pm-meta').textContent = btn.dataset.meta || '';
      const tags = $('pm-tags');
      tags.replaceChildren(...(btn.dataset.stack || '').split('|').filter(Boolean).map((t) => {
        const s = document.createElement('span'); s.className = 'tag'; s.textContent = t; return s;
      }));
      const tpl = document.getElementById('pt-' + btn.dataset.slug);
      const box = $('pm-content');
      box.replaceChildren();
      if (tpl && tpl.content.childNodes.length && tpl.innerHTML.trim()) box.append(tpl.content.cloneNode(true));
      else { const p = document.createElement('p'); p.className = 'pm-empty'; p.textContent = '아직 정리 중인 프로젝트예요.'; box.append(p); }
      box.querySelectorAll('a[href^="http"]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
      box.querySelectorAll('img').forEach((img) => { img.loading = 'lazy'; });
      if (!pm.open) pm.showModal();
      document.documentElement.classList.add('pm-open');
      pm.querySelector('.pm-body').scrollTop = 0;
      if (push) history.replaceState(null, '', '#p-' + btn.dataset.slug);
    };
    const cards = [...document.querySelectorAll('[data-open="pm"]')];
    cards.forEach((btn) => btn.addEventListener('click', () => open(btn, true)));
    pm.addEventListener('close', () => {
      document.documentElement.classList.remove('pm-open');
      if (location.hash.startsWith('#p-')) history.replaceState(null, '', location.pathname + location.search);
      opener && opener.focus();
    });
    pm.querySelector('[data-close]').addEventListener('click', () => pm.close());
    pm.addEventListener('click', (e) => { if (e.target === pm) pm.close(); });
    const fromHash = () => {
      const slug = decodeURIComponent(location.hash.slice(3));
      const btn = location.hash.startsWith('#p-') && cards.find((b) => b.dataset.slug === slug);
      if (btn) open(btn, false);
    };
    addEventListener('hashchange', fromHash);
    fromHash();
  }

  // 4) 상단 메뉴 + 오른쪽 눈금 목차 + 모바일 진행 막대
  //    스크롤할 때마다 각 섹션을 얼마나 읽었는지(0~100%) 계산해 눈금을 채우고,
  //    지금 보고 있는 섹션의 메뉴와 눈금을 표시함
  const top = document.querySelector('.pf-top');
  const sections = [...document.querySelectorAll('.pf-screen[id]')];
  const navLinks = [...document.querySelectorAll('.pf-top nav a')];
  const rulerLinks = [...document.querySelectorAll('.pf-ruler a')];
  const bar = document.querySelector('.pf-progress');
  let ticking = false;
  const update = () => {
    ticking = false;
    const mid = innerHeight * 0.4;
    let current = null;
    sections.forEach((sec) => {
      const r = sec.getBoundingClientRect();
      const fill = Math.max(0, Math.min(1, (mid - r.top) / r.height));
      if (r.top <= mid && r.bottom > mid) current = sec.id;
      const a = rulerLinks.find((l) => l.getAttribute('href') === '#' + sec.id);
      if (a) a.style.setProperty('--fill', (fill * 100).toFixed(1) + '%');
    });
    // 맨 아래까지 내리면 마지막 섹션을 지금 섹션으로
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && sections.length) current = sections[sections.length - 1].id;
    [...navLinks, ...rulerLinks].forEach((a) => {
      const on = a.getAttribute('href') === '#' + current;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    const max = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.setProperty('--read', max > 0 ? (scrollY / max).toFixed(4) : 0);
    if (top) top.classList.toggle('lifted', scrollY > 8);
  };
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  update();
}
