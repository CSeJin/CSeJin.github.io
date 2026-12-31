---
slug: pillmate
published: true
title: "Pillmate: Agentic RAG 기반 일반의약품 복약 추천"
order: 3
period: 2026.04 – 2026.12
team: DE / AI / WEB 3개 파트 협업
summary: 증상과 복용 중인 약을 말하면, 같이 먹어도 되는지 근거 문장과 출처와 함께 알려주는 일반의약품 복약 챗봇
role: DE 파트 전반(수집·정제, S3 데이터레이크, Neo4j 약물 그래프, 병용 주의 추출 ETL, Airflow 파이프라인·배포 자동화), AI 파트 일부
stack: [Python, Airflow, AWS S3, Neo4j, PostgreSQL, Docker]
github: https://github.com/grilledbacon09/Pillmate
results:
  - 병용 주의 관계 11,284개 추가 (DUR만 쓸 때의 약 9배)
  - 일반의약품 성분 연결률 99.3%
  - 검증을 통과한 그래프만 서비스에 반영
badge: 팀 프로젝트 · DE / AI / WEB
roles:
  - 공공 의약품 데이터 수집·정제 및 S3 데이터레이크 구축
  - Neo4j 약물 그래프 설계 및 Airflow 파이프라인 구축
highlight: 병용 주의 관계 **11,284개** 추가(DUR 대비 약 9배), 성분 연결률 **99.3%** 달성
my_stack: [Python, Airflow, AWS S3, Neo4j, Docker]
thumb: ''
# ---------- 상세 페이지 (섹션을 비워 두면 본문의 ## 제목마다 섹션으로 나뉘어요) ----------
context: 졸업 프로젝트
video: ''
slides_url: ''
slides_file: ''
---

## 증상

70대 와파린 복용자가 이부프로펜을 물으면 그래프가 "상호작용 없음"을 돌려줬습니다. 중증 위장관 출혈 위험이 알려진 조합입니다.

## 원인

그래프에는 DUR 병용금기만 있었고, 이 조합은 금기가 아니라 허가정보 '사용상의 주의사항' 자유 문장 속 병용 주의로만 적혀 있었습니다.

## 조치

- LLM 없이 규칙만으로 자유 문장에서 성분 쌍을 뽑는 ETL을 만들고, 규칙 버전을 간선마다 기록
- 데이터가 없을 때는 "문제 없음"이 아니라 "확인하지 못했습니다"로 답하도록 판정 우선순위를 설계
- S3 업로드는 모든 배치가 성공했을 때만 마지막에 `_manifest.json`을 써서, 끊긴 업로드가 적재되지 않게 함
- Airflow DAG를 구축(`drug_rag_pipeline`)과 서비스 교체(`drug_rag_publish`)로 분리하고, 교체는 `dry_run=false`와 `confirm="PUBLISH"`가 모두 있어야 진행

## 검증

`check_silver`, `check_graph` 태스크가 건수, 필수 필드, 성분 연결률, 대표 판정 시나리오를 확인하고 하나라도 어긋나면 DAG가 멈춥니다. 건너뛴 배포 대상은 success가 아니라 skipped로 보이게 했습니다.

## 남은 한계

전문의약품 공공데이터가 좁아 근거의 상당수를 적은 문서에 기대야 했고, 사람이 검수한 쌍은 상위 317개입니다. LLM이 약 조합의 안전성을 단정하는 경로를 막는 출력 검증이 다음 과제입니다.
