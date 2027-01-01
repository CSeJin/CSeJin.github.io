// 관리자 모드: 이 브라우저에 관리자 토큰이 있을 때만(방문자에게는 안 보임)
// 포트폴리오·프로젝트 상세 페이지에 ✏️ 버튼과 아래쪽 관리자 막대를 띄워 바로 편집 화면으로 가게 함
{
  const base = (document.currentScript && document.currentScript.dataset.base) || '/';
  const get = (s, k) => { try { return s.getItem(k); } catch { return null; } };
  const hasToken = () => {
    if (get(localStorage, 'goals-admin.token')) return true;
    try { return !!JSON.parse(get(localStorage, 'sveltia-cms.user') || 'null')?.token; } catch { return false; }
  };
  if (hasToken() && get(sessionStorage, 'adm-hide') !== '1') {
    const cms = base + 'admin/#/collections/';
    const profile = cms + 'profile/entries/profile';
    const project = (slug) => cms + 'projects/entries/' + encodeURIComponent(slug);
    const made = [];
    const pen = (host, label, href, cls = '') => {
      if (!host) return null;
      const a = document.createElement('a');
      a.className = 'adm-pen ' + cls; a.href = href; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = '✏️ ' + label;
      // 스티키·절대 위치인 요소는 그대로 두고, 평범한 요소만 기준점으로 만듦 (프로필 카드의 가운데 고정이 풀리지 않게)
      if (getComputedStyle(host).position === 'static') host.classList.add('adm-host');
      host.append(a); made.push(a);
      return a;
    };

    // 포트폴리오 메인
    pen(document.querySelector('.pf-eyebrow'), '첫 화면 문구', profile, 'tl');
    pen(document.querySelector('.pf-side'), '프로필 카드', profile, 'tr'); // 카드는 모서리를 잘라서(overflow) 바깥 칸에 붙임
    pen(document.querySelector('#projects .pf-sec-h'), '순서 바꾸기', base + 'admin/portfolio/#order', 'tr');
    pen(document.querySelector('#whatidid .pf-sec-h'), 'What I did 편집', profile, 'tr');
    pen(document.querySelector('#awards .pf-sec-h'), 'Awards 편집', profile, 'tr');
    // 프로젝트 카드는 그 자체가 링크라 안에 링크를 넣을 수 없어서, 목록 위에 띄워 카드 왼쪽 위에 맞춤
    const wrap = document.querySelector('.pf-projects');
    if (wrap) {
      const cards = [...wrap.querySelectorAll('.pr[data-slug]')];
      const pens = cards.map((c) => pen(wrap, '이 프로젝트 편집', project(c.dataset.slug), 'card'));
      const place = () => cards.forEach((c, i) => {
        const t = c.querySelector('.pr-thumb') || c;
        pens[i].style.top = (c.offsetTop + t.offsetTop + 10) + 'px';
        pens[i].style.left = (c.offsetLeft + t.offsetLeft + 10) + 'px';
      });
      place();
      addEventListener('resize', place);
      addEventListener('load', place);
    }

    // 프로젝트 상세
    const pd = document.querySelector('main.pd[data-slug]');
    if (pd) pen(pd.querySelector('.pd-head'), '이 프로젝트 편집', project(pd.dataset.slug), 'tr');

    // 아래쪽 관리자 막대
    const bar = document.createElement('div');
    bar.className = 'adm-bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', '관리자 모드');
    bar.innerHTML = `<b>✦ 관리자 모드</b>
      <a href="${base}admin/portfolio/#import">프로젝트 가져오기</a>
      <a href="${base}admin/portfolio/#order">순서 바꾸기</a>
      <a class="g" href="${base}admin/">관리자 화면 열기</a>
      <button type="button" aria-label="관리자 버튼 숨기기 (이 창에서만)">숨기기</button>`;
    bar.querySelector('button').addEventListener('click', () => {
      try { sessionStorage.setItem('adm-hide', '1'); } catch { /* 무시 */ }
      bar.remove(); made.forEach((a) => a.remove());
    });
    document.body.append(bar);
  }
}
