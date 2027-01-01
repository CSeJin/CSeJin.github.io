# ✨ 별자리 목표 블로그 + 포트폴리오

GitHub Pages(Jekyll)로 만든 사이트예요.

- **메인(`/`)**: 밤하늘. 목표를 하나 달성할 때마다 진행 중인 별자리의 별이 하나씩 켜지고, 이웃한 두 별이 모두 켜지면 그 사이 선이 이어져요. 달은 오늘 날짜의 위상과 지금 시각의 위치로 그려져요.
- **포트폴리오(`/portfolio/`)**: 고정 메뉴바 + 왼쪽 프로필 카드 + 오른쪽 눈금 목차. 첫 화면 슬로건 → Projects → What I did(학력·대외활동·자격증) → Awards.
- **관리자(`/admin/`)**: 목표, 하늘 설정, 별자리 도감, 프로젝트, 내 정보를 고쳐요.


## 목표를 달성했을 때

1. `/admin/` → **목표** → 목표 목록에서 해당 목표의 **완료**를 켜요. 오른쪽 미리보기에 "이번 저장으로 켜지는 별"이 보여요.
2. **저장**하면 GitHub에 커밋돼요. 태그를 달아 두면 메인의 목표 목록에서 태그별로 거를 수 있어요.
3. Actions가 `scripts/assign_stars.py`로 다음 빈 별을 그 목표에 고정해 `_data/goals.yml`에 다시 커밋하고, 사이트를 배포해요 (2~3분).
4. 완료를 끄면 그 목표의 별만 꺼지고, 다른 별은 그대로예요. 비워진 별은 다음에 달성한 목표가 먼저 채워요.

Actions가 저장소에 직접 커밋하므로, **PC에서 작업하기 전에는 꼭 `git pull`** 을 먼저 해요.

## 처음 한 번만 하는 설정

- 저장소 **Settings → Pages → Build and deployment → Source**: **GitHub Actions**
- 저장소 **Settings → Actions → General → Workflow permissions**: **Read and write permissions** (Actions가 별 배정을 커밋하려면 필요)

## 파일 구조

| 파일 | 하는 일 |
| --- | --- |
| `index.html` | 메인 밤하늘 페이지 (화면 1: 하늘 + 링크 카드, 화면 2: 규칙·진행 중 별자리 + 목표 목록) |
| `assets/js/sky-core.js` | 계산과 그리기: 별 배정, 점등, 별자리 배치, 달 위상·위치, SVG. 메인과 관리자 미리보기가 함께 씀 |
| `assets/js/sky.js` | 메인의 화면 동작: 별 말풍선, 별자리 팝오버, 상세 모달(`#c-별자리id/별id` 주소), 목표 목록 |
| `assets/css/sky.css` | 메인 스타일 (Figma 시안 수치) |
| `assets/img/sky/` | 규칙·목표 아이콘(Figma 원본 SVG)과 나무 |
| `assets/img/cursor/` | 행성 커서 (32px, 고해상도 화면용 64px) |
| `_data/goals.yml` | 목표. `constellation`, `star`는 Actions가 채워요 |
| `_data/sky.yml` | 별자리 대기열(진행 순서), 배치 시드, 최소 간격, 자리 고정 |
| `_data/constellations.yml` | 별자리 도감: 별(좌표·밝기), 선, 점등 순서 |
| `scripts/assign_stars.py` | 완료한 목표에 별 배정, 체크 푼 목표의 별 반납, 빈 id·달성일 채우기 |
| `scripts/check_sky.py` | 데이터 검사. 규칙을 어기면 배포를 멈추고 이전 사이트를 유지 |
| `.github/workflows/pages.yml` | 별 배정 → 검사 → 커밋 → Jekyll 빌드 → 배포 |
| `portfolio.html`, `_projects/`, `_data/profile.yml` | 포트폴리오 |
| `_layouts/project.html`, `assets/js/project.js`, `_includes/yt-id.html` | 프로젝트 상세 페이지 (영상·발표 자료 탭) |
| `admin/` | 관리자 화면 설정과 미리보기 |
| `admin/portfolio/` | 포트폴리오 관리 (프로젝트 가져오기, 순서) |
| `assets/js/admin-hint.js` | 관리자 브라우저에서만 보이는 ✏️ 버튼 |

## 관리자 화면 로그인 (처음 한 번)

"GitHub로 로그인" 버튼은 별도 인증 서버가 필요해서 쓰지 않아요. **"액세스 토큰으로 로그인"**을 써요.
1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens → Generate new token**
2. Repository access: **Only select repositories → CSeJin.github.io**
3. Permissions → Repository permissions → **Contents: Read and write**
4. 만든 토큰을 /admin의 **액세스 토큰으로 로그인**에 붙여 넣어요. 토큰은 그 브라우저에만 저장돼요.

토큰은 비밀번호와 같아요. 채팅이나 다른 곳에 붙여 넣지 마세요.

## 별자리 추가하기

1. `/admin/` → **별자리 도감**에서 별자리를 추가해요. 별 좌표는 별자리 상자 안의 0~1 값(세로는 아래로 갈수록 커짐)이에요. 미리보기에 모양이 바로 보여요.
2. **선**에 이어질 두 별의 id를, **점등 순서**에 선을 따라가는 순서를 적어요.
3. **하늘 설정 → 별자리 대기열** 맨 뒤에 새 별자리의 id를 넣어요.

## 포트폴리오 고치기

### 포트폴리오 관리 화면 (`/admin/portfolio/`)
관리자 화면 오른쪽 아래 **✦ 포트폴리오 관리**로 들어가요. 목표 관리와 같은 토큰을 써요.
- **프로젝트 가져오기**: `portfolio_project.md` 지시서로 받은 md를 붙여 넣으면(또는 .md 파일을 끌어다 놓으면) 바로 검사하고 실제 사이트 모양으로 미리 보여 줘요.
  - 검사: YAML 문법(틀린 줄 번호), 필수 칸, 블록 종류·색 값, YouTube 주소, 발표 자료, 같은 주소(slug)의 파일이 있는지, 순서
  - **발표 자료**(PDF 권장, PPTX 가능)를 같이 끌어다 놓으면 `assets/img/uploads/<slug>-slides.pdf`로 올리고 `slides_file`을 채워요
  - 기존 프로젝트를 고칠 때는 "기존 프로젝트 불러오기"로 지금 파일을 꺼내 고친 뒤 덮어써요
  - 같은 순서 번호가 있으면 뒤 프로젝트를 한 칸씩 미뤄요. 파일이 여러 개여도 **커밋 하나**로 저장돼요
- **프로젝트 순서**: 끌어서(또는 ↑ ↓) 순서를 바꾸고 공개/비공개를 바꿔요. 바뀐 파일의 `order`·`published`만 고쳐요

### 사이트에서 바로 편집
관리자 토큰이 있는 브라우저(관리자 화면이나 목표 관리에 로그인한 곳)에서만 포트폴리오와 프로젝트 상세 페이지에 **✏️ 버튼**과 아래쪽 **관리자 모드 막대**가 보여요. 누르면 그 항목의 편집 화면이 새 탭으로 열려요. "숨기기"를 누르면 그 창에서는 숨겨져요. 방문자에게는 보이지 않아요.

### 관리자 화면에서 고치기

내용은 모두 `/admin/`에서 고쳐요. `portfolio.html`은 틀이라 손대지 않아도 돼요.
- **내 정보**: 첫 화면 문구(작은 윗줄, 큰 문장, 짧은 문장들), 프로필 카드, 학력·대외활동·자격증, 수상
  - 큰 문장에서 `*별 하나*`로 감싼 부분에 형광펜 강조, 짧은 문장에서 `**별 두 개**`로 감싼 부분은 남색 굵은 글씨
- **프로젝트**: 카드는 `대표 이미지 | 제목 · 기간 → 팀 배지 → 한 줄 설명 → 역할(2줄) → 핵심 성과 → 내 파트 기술` 순서
  - 핵심 성과에서 `**숫자**`는 남색 굵은 글씨, 대표 이미지를 비우면 제목이 든 빈 칸
  - 카드를 누르면 상세 페이지(`/projects/주소/`)로 이동해요 (틀: `_layouts/project.html`)
- **프로젝트 상세 페이지**
  - 위쪽: 팀 배지 · 제목 · 정보 4칸(기간, 인원, 주제, 소속) · 소개 · 링크 · 전체 기술
  - 오른쪽: **시연 영상**(YouTube 주소)과 **발표 자료**(PDF 업로드 권장, Google Slides·PPTX 주소도 가능). 둘 다 있으면 탭으로 전환
  - 아래: **섹션**마다 왼쪽 제목 + 오른쪽 블록(글·라벨 목록·흐름·판정 상자·비교 카드·링크). 섹션을 비워 두면 본문의 `##` 제목마다 섹션으로 나뉘어요
  - 카드 대표 이미지를 비워 두면 YouTube 썸네일이 대신 들어가요

## 프로젝트 본문에서 쓸 수 있는 모양
- 제목 `##`, 목록 `-`, 표, 코드 블록, 이미지
- 접었다 펴는 칸: `<details markdown="1"><summary>제목</summary> … </details>`
- 강조 상자: `<div class="callout callout--yellow" markdown="1">` … `</div>` (색: gray, blue, green, yellow, red, purple)

## 알아 두면 좋은 것
- 로컬에서 미리 보려면 Ruby가 필요해요: `bundle install` 후 `bundle exec jekyll serve` → `http://localhost:4000`.
- 달은 평균 삭망월로 계산해서 실제 삭·망 시각과 최대 반나절 정도 어긋날 수 있어요.
- 별자리 좌표와 밝기 등급은 눈으로 맞춘 근사값이에요.
- 행성 커서는 직접 받은 이미지를 좌우반전하고 배경을 지워 만들었어요.
