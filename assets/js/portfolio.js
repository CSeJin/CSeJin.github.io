// 포트폴리오 동작 (라이브러리 없이)
// 1) [data-reveal]  화면에 들어오면 아래에서 위로 떠오름
// 2) [data-count]   화면에 들어오면 0부터 숫자가 굴러 올라감
// 3) [data-open]    프로젝트 카드를 누르면 팝업(dialog)이 열림
// 4) 상단 메뉴      스크롤하면 그림자가 생기고, 지금 보고 있는 화면의 메뉴가 표시됨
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

  // 3) 프로젝트 팝업
  const pm = document.getElementById('pm');
  if (pm) {
    let opener = null;
    document.querySelectorAll('[data-open="pm"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        opener = btn;
        document.getElementById('pm-title').textContent = btn.dataset.title || '';
        document.getElementById('pm-meta').textContent = btn.dataset.meta || '';
        pm.showModal();
        document.documentElement.classList.add('pm-open');
        pm.querySelector('.pm-body').scrollTop = 0;
      });
    });
    pm.addEventListener('close', () => {
      document.documentElement.classList.remove('pm-open');
      opener && opener.focus();
    });
    pm.querySelector('[data-close]').addEventListener('click', () => pm.close());
    // 팝업 바깥(어두운 부분)을 누르면 닫힘
    pm.addEventListener('click', (e) => { if (e.target === pm) pm.close(); });
  }

  // 4) 상단 메뉴: 그림자 + 지금 화면 표시
  const top = document.querySelector('.pf-top');
  const links = [...document.querySelectorAll('.pf-top nav a')];
  const here = new IntersectionObserver((list) => {
    list.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('.pf-screen[id]').forEach((s) => here.observe(s));
  addEventListener('scroll', () => top && top.classList.toggle('lifted', scrollY > 8), { passive: true });
}
