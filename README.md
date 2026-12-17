# 🐢 거북이 상태 페이지 포트폴리오

GitHub Pages(Jekyll)로 만든 포트폴리오예요. GitHub 커밋과 티스토리 글에 따라 모래사장의 거북이 두 마리가 블루베리와 딸기를 먹어요.

## 처음 한 번만 하는 설정

### 1. 저장소 만들기
GitHub에서 **`CSeJin.github.io`** 라는 이름으로 Public 저장소를 만들어요. 이 이름이어야 `https://csejin.github.io` 주소로 열려요.

### 2. 파일 올리기
이 폴더를 그대로 올려요 (`.github` 폴더도 꼭 함께).

```bash
cd turtle-portfolio
git init -b main
git add .
git commit -m "init: turtle status portfolio"
git remote add origin https://github.com/CSeJin/CSeJin.github.io.git
git push -u origin main
```

### 3. Pages 배포 방식 바꾸기
저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 바꿔요.

### 4. 첫 배포
**Actions 탭 → Build and deploy → Run workflow**를 눌러요. 2~3분 뒤 `https://csejin.github.io`에서 확인할 수 있어요.
그다음부터는 main에 push할 때마다, 그리고 하루 두 번(한국 시간 09:41, 21:41) 자동으로 다시 배포돼요.

### 5. 티스토리를 만든 뒤
1. **Settings → Secrets and variables → Actions → Variables 탭 → New repository variable**
   - Name: `TISTORY_BLOG`
   - Value: 블로그 주소의 앞부분 (예: `mytech.tistory.com`이면 `mytech`)
2. `_data/profile.yml`의 `tistory:`에 블로그 주소를 넣어요. 상단 메뉴에 "블로그"가 생겨요.

티스토리를 연결하기 전에는 딸기가 나오지 않고, 먹이 성공률은 75%로 고정돼요.

## 파일 구조

| 파일 | 하는 일 |
| --- | --- |
| `_data/profile.yml` | 이름, 소개, 이력, 연락처. 여기만 고치면 메인에 반영돼요 |
| `_projects/*.md` | 프로젝트 1개 = 파일 1개. 장애 보고서 형식(증상 → 원인 → 조치 → 검증 → 남은 한계) |
| `index.html` | 메인(놀이) 화면: 거북이와 "엉금엉금 기어서 가자", 포트폴리오 링크 |
| `portfolio.html` | `/portfolio/` 페이지: 프로필 카드, 소개, 이력, 프로젝트, 연락처 |
| `_layouts/` | 공통 틀(`default.html`)과 프로젝트 상세 틀(`project.html`) |
| `assets/js/turtle.js` | 거북이 장면 |
| `assets/data/status.json` | 거북이가 읽는 데이터. 배포할 때마다 새로 만들어져요 (저장소의 파일은 예시) |
| `scripts/update_status.py` | GitHub 커밋, 티스토리 글을 모아 status.json을 만드는 스크립트 |
| `.github/workflows/pages.yml` | 수집 → Jekyll 빌드 → 배포 |

## 프로필 사진 넣기
`assets/img/profile.png`로 사진을 넣으면 포트폴리오 카드의 이니셜(SC) 대신 사진이 나와요. 정사각형에 가까운 사진이 좋아요.

## 관리자 화면 (/admin)에서 글쓰기
`https://csejin.github.io/admin/`에서 프로젝트와 내 정보를 직접 쓰고 고쳐요. 저장하면 GitHub에 커밋되고, Actions가 사이트를 다시 배포해요 (2~3분).

- **프로젝트**: 카드에 보이는 제목·기간·팀·한 줄 요약·기술과, 팝업에 보이는 **본문(마크다운)**을 써요. '공개'를 끄면 초안으로 남고 사이트에는 안 나와요.
- **내 정보**: 프로필 카드, 자기소개, 숫자 칸, 학력·활동·수상·자격증을 고쳐요.
- **이미지**: 본문 편집기에서 이미지를 넣으면 `assets/img/uploads/`에 올라가요.

### 로그인 (처음 한 번)
"GitHub로 로그인" 버튼은 별도 인증 서버가 필요해서 쓰지 않아요. **"액세스 토큰으로 로그인"**을 써요.
1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens → Generate new token**
2. Repository access: **Only select repositories → CSeJin.github.io**
3. Permissions → Repository permissions → **Contents: Read and write**
4. 만든 토큰을 /admin의 **액세스 토큰으로 로그인**에 붙여 넣어요. 토큰은 그 브라우저에만 저장돼요.

/admin 주소는 누구나 열 수 있지만, 이 저장소에 쓰기 권한이 있는 토큰 없이는 아무것도 저장할 수 없어요. 토큰은 다른 사람에게 보여 주지 마세요.

### 본문에서 쓸 수 있는 모양
- 제목 `##`, 목록 `-`, 표, 코드 블록, 이미지
- 접었다 펴는 칸:
  ```html
  <details markdown="1">
  <summary>트러블슈팅: DUR만으로는 위험 조합을 못 잡음</summary>

  내용 (마크다운 그대로)

  </details>
  ```
- 강조 상자: `<div class="callout callout--yellow" markdown="1">` … `</div>` (색: gray, blue, green, yellow, red, purple)

## 프로젝트를 파일로 직접 추가하기 (관리자 화면 대신)
`_projects/새-프로젝트.md`를 만들고 맨 위에 아래 정보를 넣어요. `order`가 작을수록 앞에 나와요.

```yaml
---
title: 프로젝트 이름
order: 4
period: 2023.04 – 2023.10
team: 4인 협업
summary: 한 줄 요약
role: 내가 맡은 일
stack: [Python, ROS]
github: https://github.com/...
results:
  - 숫자로 된 성과 1
  - 숫자로 된 성과 2
---

## 증상
## 원인
## 조치
## 검증
## 남은 한계
```

## 데이터 규칙
- **블루베리**: 최근 7일 커밋 수 (최대 10). GitHub GraphQL의 `totalCommitContributions`라서 공개 저장소의 커밋만 세요.
- **딸기**: 최근 30일 티스토리 글 수 (최대 3). RSS에 나오는 글만 세요 (티스토리 관리 → 블로그 → RSS 공개 개수 확인).
- **최댓값 유지**: 커밋 10개, 글 3개 이상이면 먹힌 먹이가 15초 뒤 다시 열려요.
- **성공률**: 글 0개 30%, 1개 55%, 2개 75%, 3개 이상 90%.
- **낮잠**: 커밋과 글 모두 7일 넘게 없으면 등딱지 속에서 자요.
- **갱신 지연**: 한 출처가 수집에 실패하면 그 출처는 이전 값과 이전 수집 시각을 그대로 둬요. 수집 시각이 36시간보다 오래되면 상단 배지가 노란색 "갱신 지연"으로 바뀌어요.

숫자를 바꾸고 싶으면 `assets/js/turtle.js` 위쪽의 `MAXB`, `MAXS`, `REGROW`, `rate`를 고치면 돼요.

## 알아 두면 좋은 것
- 공개 저장소에서 60일 동안 push가 없으면 GitHub가 예약 실행(schedule)을 멈춰요. 이때는 Actions 탭에서 다시 켜거나 아무 커밋이나 하나 push하면 돼요.
- 로컬에서 미리 보려면 Ruby가 필요해요: `bundle install` 후 `bundle exec jekyll serve` → `http://localhost:4000`.
- 야자수 그림(`assets/img/palm1.png`, `palm2.png`)은 직접 받은 이미지예요. 출처 사이트의 저작자 표시 조건이 있으면 푸터에 함께 적어 주세요.
