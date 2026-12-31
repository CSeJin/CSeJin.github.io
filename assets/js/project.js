// 프로젝트 상세 페이지 동작 (라이브러리 없이)
// 1) 시연 영상 / 발표 자료 탭 전환
// 2) 발표 자료 주소를 화면에 넣을 수 있는 주소로 바꿔서, 탭을 처음 열 때 불러옴
//    - Google Slides: .../presentation/d/ID/edit → .../presentation/d/ID/embed
//    - PDF: 그대로 (브라우저가 바로 보여 줌)
//    - PPT/PPTX: Microsoft 오피스 뷰어로 (사이트에 올라간 공개 주소여야 보여요)
{
  const embedUrl = (raw) => {
    const abs = new URL(raw, location.href).href;
    const g = abs.match(/docs\.google\.com\/presentation\/d\/(e\/)?([^/?#]+)/);
    if (g) return `https://docs.google.com/presentation/d/${g[1] || ''}${g[2]}/embed?start=false&loop=false`;
    if (/\.pptx?($|[?#])/i.test(abs)) return 'https://view.officeapps.live.com/op/embed.aspx?src=' + encodeURIComponent(abs);
    return abs;
  };
  const load = (panel) => {
    const f = panel && panel.querySelector('iframe[data-slides]');
    if (f && !f.src) f.src = embedUrl(f.dataset.slides);
  };
  document.querySelectorAll('[data-media]').forEach((box) => {
    const tabs = [...box.querySelectorAll('[data-tab]')];
    const panels = [...box.querySelectorAll('[data-panel]')];
    const show = (name) => {
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
      panels.forEach((p) => { p.hidden = p.dataset.panel !== name; });
      load(panels.find((p) => p.dataset.panel === name));
    };
    tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
    // 탭이 없으면(발표 자료만 있으면) 바로 불러옴
    load(panels.find((p) => !p.hidden && p.dataset.panel === 'slides'));
  });
  // 상단 메뉴 그림자
  const top = document.querySelector('.pf-top');
  addEventListener('scroll', () => top && top.classList.toggle('lifted', scrollY > 8), { passive: true });
}
