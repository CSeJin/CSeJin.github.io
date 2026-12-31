---
slug: ku-smart-walking-tour
published: true
title: "KU Smart Walking Tour: 서버리스 아키텍처 리팩터링"
order: 2
period: 2026.10 – 2026.12
team: 3인 협업
summary: 운영 중인 도보 관광 서비스의 AWS 서버리스 백엔드를, API는 그대로 둔 채 유지보수성과 데이터 정합성 중심으로 리팩터링
role: 데이터 정합성(걷기 기록 중복, 가입·탈퇴 중 실패), 외부 의존 격리와 가용성, 품질 시나리오 검증과 dev 실측
stack: [Node.js, AWS Lambda, API Gateway, DynamoDB, Cognito, SST, Jest]
github: https://github.com/KU-smartwalkingtour/serverless-api
results:
  - 재전송해도 걷기 거리 1회만 반영
  - 외부 API가 멈춰도 약 3초 안에 부분 응답
  - 날씨 요청 실패 11/40 → 0/40
badge: 3인 팀 프로젝트
roles:
  - 걷기 기록 중복·가입/탈퇴 중 실패 방지로 데이터 정합성 확보
  - 외부 API 장애 격리로 서비스 가용성 개선
highlight: 재전송 시 걷기 거리 **1회 반영** 보장, 날씨 요청 실패 **11/40 → 0/40** 감소
my_stack: [Node.js, AWS Lambda, DynamoDB, Cognito, Jest]
thumb: ''
# ---------- 상세 페이지 (섹션을 비워 두면 본문의 ## 제목마다 섹션으로 나뉘어요) ----------
context: 소프트웨어 아키텍처 텀 프로젝트
video: ''
slides_url: ''
slides_file: ''
---

## 증상

- 2.4km를 걸었는데 응답 유실 후 재전송으로 4.8km가 기록됨
- 가입 중 실패로 로그인은 되는데 프로필은 없는 계정이 생김
- 탈퇴한 뒤에도 로그인과 API 호출이 됨
- 외부 API 하나가 멈추면 15초 뒤 날씨·대기질·의료기관 조회가 모두 실패

## 원인

재전송과 중간 실패를 처리하는 장치가 없었고, 외부 API 호출에 timeout이 없어 장애가 서비스 전체로 전파됐습니다.

## 조치

- 걷기 기록: `Idempotency-Key`와 `TransactWriteItems`로 기록 저장과 누적 거리 갱신을 한 트랜잭션으로 묶음
- 가입: 프로필 생성을 Cognito 트리거 한 곳으로 옮기고, 없으면 그 자리에서 만드는 보정 경로를 추가
- 탈퇴: 데이터 정리 → 프로필 비활성 → 계정 차단 순서로 나누고 각 단계를 멱등하게. 계정 차단을 마지막에 둬서 중간에 실패해도 다시 요청해 끝낼 수 있음
- 외부 API: 캐시 → Circuit Breaker → 재시도 → 기한을 포트·어댑터로 감싸고, 출처별 상태(`ok` / `stale` / `unavailable`)를 응답에 표시

## 검증

결함마다 측정 가능한 품질 시나리오로 완료 기준을 정했습니다. 설계 수치(기한 3초, 재시도 1회)는 dev에서 실측해 보니 재시도가 동작할 시간이 없는 구조여서, 시도당 1.5초 timeout을 따로 두고 외부 호출을 2번에서 1번으로 줄였습니다.

## 남은 한계

전체 응답이 3.01–3.03초로 3초 기준은 조건부 충족에 그쳤고, 탈퇴와 새 기록이 동시에 들어오는 경합은 후속 과제입니다.
