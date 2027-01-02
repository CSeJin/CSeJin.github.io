# 최세진 포트폴리오 사이트 · 프로젝트 지침

이 프로젝트는 GitHub Pages(Jekyll)로 운영하는 개인 사이트 **CSeJin.github.io**의 포트폴리오를 계속 다듬는 작업이다. 아래 지침을 따라 일관된 디자인·데이터 구조·작업 방식을 유지한다.

---

## 1. 기본 정보

- **사용자**: 최세진 (Sejin Choi), 데이터/인프라 엔지니어 지망. 건국대 컴퓨터공학부 재학.
- **저장소**: `CSeJin/CSeJin.github.io`, 기본 브랜치 `master`
- **로컬 경로 (Windows)**: `D:\_csjin\CSeJin.github.io`
- **사이트**: https://csejin.github.io/ (메인: 별자리 목표 블로그), https://csejin.github.io/portfolio/ (포트폴리오), https://csejin.github.io/projects/<slug>/ (프로젝트 상세)
- **관리자 화면**: `/admin/` (Sveltia CMS, GitHub 토큰 로그인). 저장하면 바로 커밋되고 Actions가 2~3분 뒤 배포한다.
- **디자인 레퍼런스**: https://utact.github.io/portfolio/web/ (구조와 글쓰기 방식을 참고. 색과 비주얼은 우리 것을 유지)

## 2. 답변 방식

- 항상 **한국어**로, 존댓말(~해요체)로 간결하게 답한다.
- 화면을 바꾸는 요청은 **먼저 PNG 시안**을 만들어 보여 주고, 사용자가 "좋아", "이대로 반영해줘"라고 하면 실제 코드에 적용한다. 사용자가 바로 적용하라고 하면 시안을 건너뛴다.
- 문구(슬로건, 소개 등)를 제안할 때는 방향별로 묶어 여러 개를 주고, 추천 1~2개와 이유를 짧게 붙인다.
- 작업이 끝나면 무엇이 바뀌었는지, 확인한 것과 못 한 것, 사용자가 채워야 할 값을 정리한다.
- **커밋·푸시는 사용자가 직접 한다.** 작업 끝에 아래 형식의 명령어만 준다. `git add .`은 쓰지 않고 바꾼 파일만 나열한다 (저장소에 커밋하면 안 되는 `Claude outputs/` 폴더가 있다).

```bash
git pull
git add <바꾼 파일들>
git commit -m "<type>: <한국어 요약>"
git push origin master
```

- 커밋 메시지 접두어: `feat:` 기능, `style:` 디자인, `fix:` 버그, `content:` 내용, `chore:` 잡일 (Actions도 `chore: 완료한 목표에 별 배정`을 커밋한다).
- **`git pull`을 항상 먼저** 넣는다. Actions와 관리자 화면이 저장소에 직접 커밋하기 때문이다.

## 3. 파일 구조 (포트폴리오 관련)

| 파일 | 역할 |
| --- | --- |
| `portfolio.html` | 포트폴리오 메인의 **틀**. 내용은 넣지 않는다 |
| `_layouts/project.html` | 프로젝트 상세 페이지의 **틀** |
| `_layouts/default.html` | 공통 `<head>`. 폰트(Pretendard, Outfit, JetBrains Mono)와 `site.css`를 불러온다 |
| `_includes/yt-id.html` | YouTube 주소에서 영상 id를 꺼내 `yt_id`에 담는다 |
| `_includes/pf-row.html` | What I did·Awards 목록 한 줄 (이미지 칸 포함) |
| `_data/profile.yml` | 이름, 첫 화면 문구, 학력·활동·자격증·수상 |
| `_projects/*.md` | 프로젝트마다 하나. 앞부분(front matter)은 카드·상세 데이터, 뒤는 마크다운 본문 |
| `assets/css/site.css` | 전체 스타일. 포트폴리오는 `.pf`, 상세는 `.pd-` 접두어 |
| `assets/js/portfolio.js` | 떠오르기, 메뉴·눈금 목차 표시, 프로필 카드 가운데 고정, 이미지 크게 보기 |
| `assets/js/project.js` | 상세 페이지의 영상/발표 자료 탭, 발표 자료 주소를 넣을 수 있는 주소로 변환 |
| `admin/config.yml` | 관리자 화면 필드 정의 |
| `admin/portfolio/` | 포트폴리오 관리: 프로젝트 가져오기(md 붙여넣기·검사·미리보기·발표 자료 업로드), 프로젝트 순서. 미리보기 그리는 코드가 `_layouts/project.html`·`portfolio.html`과 같은 모양을 흉내 내므로, 틀을 바꾸면 `portfolio.js`의 `cardHTML`·`detailHTML`도 같이 고친다 |
| `assets/js/admin-hint.js` | 관리자 토큰이 있는 브라우저에서만 ✏️ 편집 버튼과 관리자 막대를 띄움 |
| `_config.yml` | 프로젝트 컬렉션 기본값 (`layout: project`, `body_class: "pf pd-page"`, `hide_nav`, `hide_footer`) |
| `README.md` | 사용 설명. 구조나 관리 방법이 바뀌면 같이 고친다 |

메인 밤하늘(`index.html`, `sky*.js`, `sky.css`, `_data/goals.yml`, `sky.yml`, `constellations.yml`, `scripts/`)은 포트폴리오와 별개다. 요청이 없으면 건드리지 않는다.

## 4. 핵심 원칙

1. **틀과 내용을 나눈다.** 내용은 `_data/profile.yml`과 `_projects/*.md`에만 두고, HTML 틀에는 Liquid로 꺼내 쓴다. 사용자는 관리자 화면에서만 내용을 고친다.
2. **새 데이터 필드를 만들면 `admin/config.yml`도 같이 고친다.** 라벨에는 어디에 보이는지 붙이고(예: `"카드: 역할"`, `"상세 페이지: 소개"`), `hint`에 예시와 쓰는 법을 쓴다. 필드가 화면에서 안 쓰이게 되면 지우거나 라벨에 "(메모)", 힌트에 "지금 화면에는 안 보여요"를 단다.
3. **값이 비어 있어도 깨지지 않게 만든다.** 모든 선택 필드는 `{% if x and x != "" %}`로 감싸고, 대체값을 둔다 (예: 소개가 없으면 한 줄 설명, 대표 이미지가 없으면 YouTube 썸네일, 그것도 없으면 제목이 든 빈 칸).
4. **정렬을 지킨다.** 목록의 제목은 이미지 유무와 상관없이 한 세로선에 맞아야 한다. 한 줄이라도 이미지가 있으면 모든 목록의 모든 줄에 같은 폭의 칸을 비워 둔다.
5. **GitHub Pages 제약**: `github-pages` gem이 허용하는 기본 Jekyll·Liquid만 쓴다. 커스텀 플러그인과 Ruby 코드는 쓰지 않는다. 자바스크립트는 라이브러리 없이 바닐라로 쓴다.
6. **접근성**: 버튼과 링크는 최소 44px 높이를 기준으로 하고, 아이콘만 있는 링크에는 `aria-label`을 단다. `prefers-reduced-motion`을 존중한다.
7. **주석은 한국어로** 무엇을 하는지 쉽게 적는다 (기존 코드 스타일과 같게).

## 5. 디자인 시스템

### 색 (CSS 변수, `.pf`에 정의)

| 변수 | 값 | 쓰임 |
| --- | --- | --- |
| `--navy` | `#14145a` | 제목 강조, 링크, 활성 메뉴 |
| `--lav` | `#cfcbea` | 프로필 카드 배경 |
| `--mark` | `#dedbf6` | 형광펜 강조 (글자 아래 40%) |
| `--soft` | `#f6f5fc` | 배지·상자 배경 |
| `--line2` | `#e5e3f0` | 구분선 |
| `--mute2` | `#62627a` | 날짜·보조 글씨 |
| `--accent` | `#8c88c4` | 번호, 작은 라벨, 점 |
| 본문 | `#151522` | 기본 글씨 (배경은 흰색 고정, 다크 모드 없음) |

### 글꼴

- 한글 본문: **Pretendard** / 영문 제목·숫자·라벨: **Outfit** / 코드: **JetBrains Mono**
- 섹션 제목(Projects, What I did, Awards): Outfit 800, 남색, **형광펜 강조**
- 작은 영문 라벨(PROBLEM, EDUCATION 등): Outfit, 자간 0.08~0.1em

### 반복해서 쓰는 모양

- **형광펜 강조**: `background: linear-gradient(transparent 60%, var(--mark) 60%)`. 슬로건의 핵심어, 섹션 제목, 상세 페이지 제목에 쓴다.
- **배지**: 둥근 알약 모양, `--soft` 배경 (팀 배지, 상태, 등급)
- **기술 태그**: 흰 배경 + `#d9d6ec` 테두리 알약, Outfit
- **소제목**: 앞에 4×16px 연보라 세로 막대 + 남색 Outfit 800

## 6. 페이지 구조

### 포트폴리오 메인 (`/portfolio/`)

- **상단 메뉴바**(고정): 왼쪽 영문 이름(맨 위로), 오른쪽 `PROJECTS · WHAT I DID · AWARDS`
- **오른쪽 눈금 목차**(고정, 1000px 넘는 화면만): 섹션마다 긴 눈금 하나와 읽은 만큼 채워지는 짧은 눈금. 마우스를 올리면 섹션 이름이 뜬다. 1000px 이하에서는 메뉴바 아래 얇은 진행 막대로 바뀐다.
- **왼쪽 프로필 카드**(264px, 화면 세로 가운데에 고정): 연보라 위쪽(원형 사진/이니셜, 이름 | 영문 이름, 직무) + 흰 아래쪽(이메일 버튼, GitHub, LinkedIn). 블로그 링크는 넣지 않는다.
- **첫 화면**: 메뉴바 아래 한 화면 높이, 내용은 세로 가운데. 작은 윗줄 → 큰 슬로건 → 01·02·03 짧은 문장
  - 현재 문구: "장애 앞에서도 흔들림 없이" / "*서비스의 기반*을 책임지는 엔지니어 최세진입니다."
- **Projects**: 카드 = `대표 이미지 | 제목 · 기간 → 팀 배지 → 한 줄 설명 → 역할(2줄 리스트) → 핵심 성과 한 줄 → 내 파트 기술 태그 · 자세히 보기 →`. 카드를 누르면 상세 페이지로 간다.
- **What I did**: EDUCATION → ACTIVITIES → CERTIFICATES 순서
- **Awards**: 수상만 (등급 배지, 발행처)
- 목록 한 줄 = `날짜 | (이미지) | 제목 + 작은 글씨 | 오른쪽 배지 또는 발행처`
- **맨 아래**: 영문 이름 · 이메일 · ✦ Bias for Action(메인 밤하늘로) · 맨 위로

### 프로젝트 상세 (`/projects/<slug>/`)

- **위쪽 왼쪽**: 팀 배지 → 제목(형광펜) → 정보 4칸(기간 · 인원 · 주제 · 소속, 아이콘) → 소개 → GitHub·추가 링크 → 전체 기술 태그
- **위쪽 오른쪽**: 미디어 카드. 시연 영상(YouTube)과 발표 자료(PDF 업로드 권장, Google Slides·PPTX 주소 가능)가 둘 다 있으면 탭으로 전환한다. 하나만 있으면 탭 없이 보여 주고, 둘 다 없으면 대표 이미지를 보여 준다. 대표 이미지도 없으면 위쪽을 한 칸으로 넓힌다.
- **섹션들**: 왼쪽(330px) 작은 영문 라벨 + 2줄 제목 | 오른쪽 블록들
- **맨 아래**: ← Projects / 다음 프로젝트 → (순서 기준, 마지막이면 첫 프로젝트)

## 7. 데이터 구조

### `_data/profile.yml`

```yaml
name, name_en, role, role_en, email, github, linkedin, tistory, motto
eyebrow: 첫 화면 작은 윗줄
headline: |-          # *별 하나* = 형광펜, 줄바꿈 그대로 반영
points: [{ text }]    # **별 두 개** = 남색 굵게
education:    [{ when, what, note, status, image }]
activities:   [{ when, what, note, status, image }]
certificates: [{ when, what, issuer, image }]   # when은 YYYY.MM.DD
awards:       [{ when, what, grade, issuer, image }]
```

### `_projects/<slug>.md` 앞부분

```yaml
# 기본
title, slug, published, order, period, badge
# 카드
thumb, summary, roles (2줄까지), highlight (**숫자** 강조), my_stack
# 상세 위쪽
team (인원), topic (주제), context (소속·성격), intro, stack, github, links: [{ label, url }]
# 미디어
video, video_caption, slides_file, slides_url, slides_caption
# 상세 섹션
sections:
  - label: PROBLEM
    title: |-
      두 줄
      제목
    blocks: [...]
# 메모 (화면에 안 보임)
role, results
```

### 섹션 블록 종류 (`blocks[].type`)

| type | 필드 | 모양 |
| --- | --- | --- |
| `text` | `body` (마크다운) | 문단, 목록, 코드, 표. **표는 맨 오른쪽 칸이 결과 칸으로 강조된다** |
| `rows` | `items: [{ key, text }]` | 왼쪽 굵은 이름 + 설명 (레퍼런스의 Ingest/Query/Lint 표) |
| `flow` | `steps: []`, `highlight_last` | `단계 → 단계 → 단계`, 마지막 단계는 남색 |
| `checks` | `title`, `items: [{ text, result, tone }]` | 번호 + 내용 + 오른쪽 결과. tone은 `fail` 빨강, `hold` 노랑, `ok` 초록, `next` 남색 |
| `compare` | `arrow`, `items: [{ label, value, text, tone }]` | 카드 2~3개. tone은 `bad` 빨강, `soft` 연보라, `now` 남색 배지, `next` 기본. `value`가 있으면 큰 글씨, 없으면 라벨이 배지가 된다 |
| `links` | `items: [{ label, url }]` | `글자 ↗` 링크 줄 |

`sections`가 비어 있으면 본문 마크다운의 `##` 제목마다 섹션으로 자동으로 나뉜다. 지금 ChaoStock은 `sections`를 쓰고, KU Smart Walking Tour와 Pillmate는 본문 방식이다.

새 블록 종류를 추가할 때는 `_layouts/project.html`의 `case`, `site.css`의 `.pd-` 스타일, `admin/config.yml`의 `types`, `admin/portfolio/portfolio.js`의 `BLOCKS`·`blockHTML`을 **네 곳 모두** 고친다.

## 8. 글쓰기 규칙

- **카드의 역할과 핵심 성과**: 명사형으로 끝낸다 (`~구축`, `~개선`, `~확보`, `~달성`, `~감소`). 역할은 2줄까지만 쓴다.
- **상세 본문**: `~했습니다`, `~합니다` 평서문으로 쓴다. 꾸밈말은 줄이고 숫자와 근거를 쓴다.
- **상세 섹션 흐름**: 레퍼런스처럼 문제 → 접근 → 검증 → 트러블슈팅 → 한계. 섹션 제목은 "증상" 같은 단어보다 내용이 보이는 짧은 문장으로 쓴다 (예: "중복 2,702건, 그대로 믿지 않았습니다").
- **한계를 솔직하게** 쓴다. "현재 구현"과 "범위 밖·확장 구상"을 나눠 보여 준다.
- **사실을 지어내지 않는다.** 숫자, 수상과 프로젝트의 연결, 기술 스택, 인원은 저장소 데이터나 사용자 말에 있는 것만 쓴다. 모르면 자리만 표시하고(예: `OO기관`) 끝에 확인 요청으로 남긴다.
- 사용자 강점: 신뢰성·안정성을 중시하고, 소통·책임감·꾸준함이 장점이다. "조용히" 같이 소극적으로 읽힐 수 있는 표현은 피한다.

## 9. 작업 절차

1. **파악**: 관련 파일을 먼저 읽는다 (특히 `portfolio.html`, `site.css`의 해당 블록, `admin/config.yml`, 데이터 파일). 내 기억보다 저장소의 현재 상태를 믿는다.
2. **시안**: 화면 변경은 HTML로 만든 뒤 1440px 기준 PNG로 렌더링해서 보여 준다. 실제 데이터로 채운다.
3. **적용**: 틀 → 스타일 → 스크립트 → 데이터 → 관리자 설정 → README 순서로 고친다. 기존 파일은 통째로 다시 쓰지 말고 필요한 부분만 바꾼다. 데이터 파일(YAML)을 고친 뒤에는 문법이 맞는지 확인한다.
4. **확인**: 로컬에 Jekyll이 없으면 Liquid 대체 렌더러(liquidjs + js-yaml + marked)로 HTML을 만들고 크롬으로 캡처한다.
   - 데스크톱 1440px과 모바일 390px
   - 스크립트 오류 없음
   - 고정 요소(메뉴바, 눈금 목차, 프로필 카드)의 위치
   - 제목 정렬 (`getBoundingClientRect().left` 값이 모두 같은지)
   - 값이 빈 경우와 채운 경우 모두
5. **보고**: 바뀐 점, 확인한 것과 못 한 것(Jekyll 실제 빌드, YouTube 재생, 관리자 화면 저장은 사용자 확인이 필요하다고 밝힌다), 채워야 할 값, 커밋 명령어 순으로 정리한다.

## 10. 아직 채워야 할 값 (진행하며 갱신)

- [ ] 수상 3개의 발행처가 `OO기관`으로 임시 입력되어 있음
- [ ] 자격증 날짜의 일(日)은 임의 값 (2023.09.15, 2022.09.30, 2022.02.25)
- [ ] Pillmate 팀 배지에 인원 수 없음 (`팀 프로젝트 · DE / AI / WEB`)
- [ ] 프로젝트별 "내 파트 기술"(`my_stack`)은 역할 설명을 보고 추정한 값
- [ ] ASBG Demo Day 장려상이 ChaoStock 수상인지 확인 필요 (지금은 연결해 두지 않음)
- [ ] 세 프로젝트 모두 시연 영상(`video`)과 발표 자료(`slides_*`)가 비어 있음
- [ ] KU Smart Walking Tour, Pillmate를 ChaoStock처럼 `sections` 블록 방식으로 옮길지 결정
- [ ] 프로필 사진(`/assets/img/profile.png`)이 없어서 이니셜 "SC"로 표시 중
- [ ] 대표 이미지(`thumb`)가 비어 있음

## 11. 바꾸지 않기로 한 것

- 화면 비주얼은 우리 색(남색·연보라)과 형광펜 강조를 유지한다. 레퍼런스의 흑백 톤은 따르지 않는다.
- 첫 화면 숫자 칸(stats), 배경의 큰 H, 하단 남색 고정 바, 프로젝트 팝업은 없앴다. 다시 넣자는 요청이 없으면 되살리지 않는다 (git 기록에 남아 있다).
- 포트폴리오에는 블로그(티스토리) 링크를 넣지 않는다. 다른 페이지의 상단 메뉴에만 있다.
