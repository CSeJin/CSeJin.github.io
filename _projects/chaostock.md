---
slug: chaostock
published: true
title: ChaoStock
order: 1
period: 2026.10 – 2026.11
team: 5인 협업
summary: 장애가 나도 주문이 사라지거나 두 번 체결되지 않는지, 장애를 직접 넣어 자동으로 검증하는 Chaos Lab
role: 로컬 실험 환경 구축, 장애 주입기와 네트워크 장애 시나리오, 데모 거래 화면, 실험 사전 점검과 운영·리허설, 시연 영상
stack: [Kubernetes, Chaos Mesh, Docker, Python, PostgreSQL, Redis, Prometheus, Grafana, AWS EKS]
github: https://github.com/Container-team5-chaos/ChaoStock
results:
  - 서버 종료 중 주문 실패 0건
  - 증권사 지연·단절에서 중복 체결 0건
  - 순서 역전 8회에도 평균 매입가 오류 0건
badge: 5인 팀 프로젝트
roles:
  - 로컬 실험 환경 및 장애 주입기 구축
  - 네트워크 장애 시나리오 설계 및 실험 사전 점검·리허설 운영
highlight: 장애 5종 주입 시 **주문 실패·중복 체결 0건** 자동 판정 달성
my_stack: [Kubernetes, minikube, Chaos Mesh, Docker, Python]
thumb: ''
# ---------- 상세 페이지 ----------
topic: 장애 주입 · 자동 판정
context: AWS SBG 컨테이너 미니 프로젝트
intro: 장애가 나도 주문이 사라지거나 두 번 체결되지 않는지, 장애를 직접 넣어 자동으로 검증하는 Chaos Lab입니다. 장애 순간에만 드러나는 오류를 4가지로 정의하고, 5개 장애 시나리오를 실행해 보낸 주문과 DB 장부를 1건씩 대조했습니다.
links: []
video: ''
video_caption: 서버 종료 중에도 주문 실패 0건을 판정하는 과정
slides_url: ''
slides_file: ''
slides_caption: 발표 자료
sections:
  - label: PROBLEM
    title: |-
      응답이 사라진 주문,
      다시 보내야 할까
    blocks:
      - type: text
        body: |-
          주문 버튼을 누른 직후 응답이 오지 않으면, 사용자는 주문이 도착하지 않은 건지, 처리됐는데 응답만 사라진 건지 구분할 수 없습니다. 다시 보내면 중복 매수가 될 수 있고, 그냥 두면 주문이 사라졌을 수 있습니다.

          | 장애 순간에만 드러나는 오류 | 넣은 장애 | 판정 결과 |
          | --- | --- | --- |
          | 사라진 주문 | 서버 종료 | 실패 0건 |
          | 중복 체결 | 증권사 지연·단절 | 중복 0건 |
          | 잔고 불일치 | 처리 순서 역전 8회 | 평균 매입가 오류 0건 |

          이런 오류는 평소에는 보이지 않고 장애 순간에만 드러납니다. 그래서 여기에 **오래된 시세로 체결**까지 더해 4가지를 "돈이 틀리는 오류"로 정의하고, 장애를 일부러 넣어 확인하기로 했습니다.
  - label: APPROACH
    title: |-
      번호표 하나로
      주문은 한 번만 반영
    blocks:
      - type: rows
        items:
          - key: 멱등성
            text: 주문마다 `client_order_id` 번호표를 발급하고 DB 유니크 제약으로 1회만 반영합니다. 같은 번호로 다시 오면 기존 결과를 돌려줍니다.
          - key: 트래픽 차단
            text: readinessProbe, preStop, PDB, anti-affinity로 종료 중인 pod를 먼저 트래픽에서 뺍니다.
          - key: 장애 선언
            text: Chaos Mesh로 서버 종료·증권사 지연·단절·순서 역전·시세 정지 5개 시나리오를 YAML로 선언합니다.
      - type: text
        body: 장애를 손으로 넣고 눈으로 확인하면 매번 결과가 달라집니다. 시나리오를 코드로 남겨 **누가 돌려도 같은 실험**이 되도록 했습니다.
      - type: links
        items:
          - label: GitHub 저장소
            url: https://github.com/Container-team5-chaos/ChaoStock
  - label: VERIFICATION
    title: |-
      돈 오류가 1건이라도
      있으면 실패
    blocks:
      - type: text
        body: 실험 실행기가 아래 단계를 자동으로 진행하고, 마지막에 보낸 주문과 DB 장부를 1건씩 대조합니다.
      - type: flow
        steps: [PRECHECK, INJECTING, JUDGING, 주문 · DB 장부 1건씩 대조]
        highlight_last: true
      - type: checks
        title: 판정 순서
        items:
          - text: 돈 오류가 1건이라도 있음
            result: 실패
            tone: fail
          - text: 표본 부족 또는 장애 미적용
            result: 판정 보류
            tone: hold
          - text: 위 두 조건 통과
            result: 응답 속도 평가
            tone: next
      - type: text
        body: 속도보다 정확성을 먼저 봅니다. 장애가 제대로 들어가지 않은 실험을 "성공"으로 세지 않도록 판정 보류 단계를 따로 두었습니다.
  - label: TROUBLESHOOTING
    title: |-
      중복 2,702건,
      그대로 믿지 않았습니다
    blocks:
      - type: compare
        arrow: true
        items:
          - label: 한 번의 실험 결과
            value: 중복 2,702건
            text: ''
            tone: bad
          - label: run_id별로 직접 조회
            value: 이전 실험의 대기열이 남아 있었음
            text: ''
            tone: soft
      - type: text
        body: 결과를 그대로 믿지 않고 run_id별로 직접 조회해 원인을 찾았고, 해당 run을 무효로 처리했습니다. 이후 사전 점검(PRECHECK)에 **"대기열 비어 있음"** 항목을 추가해 같은 일이 반복되지 않게 했습니다.
  - label: LIMITS
    title: 남은 한계
    blocks:
      - type: compare
        arrow: false
        items:
          - label: 현재 구현
            value: ''
            text: 실험은 노트북의 2노드 minikube에서 돌렸고, EKS에는 데모만 배포했습니다.
            tone: now
          - label: 실험 범위 밖
            value: ''
            text: DB 연결 실패 같은 데이터 계층 장애와 노드·AZ 장애는 아직 다루지 않았습니다.
            tone: next
---

## 증상

주문 버튼을 누른 직후 응답이 오지 않으면, 사용자는 주문이 도착하지 않은 건지, 처리됐는데 응답만 사라진 건지 구분할 수 없습니다. 다시 보내면 중복 매수가 될 수 있고, 그냥 두면 주문이 사라졌을 수 있습니다. 이런 오류는 평소에는 보이지 않고 장애 순간에만 드러납니다.

## 원인

장애 순간에만 드러나는 오류를 4가지로 정의했습니다: 사라진 주문, 중복 체결, 잔고 불일치(처리 순서 역전), 오래된 시세로 체결.

## 조치

- 주문마다 `client_order_id` 번호표를 발급하고 DB 유니크 제약으로 1회만 반영, 다시 오면 기존 결과를 돌려줌
- readinessProbe, preStop, PDB, anti-affinity로 죽는 pod를 먼저 트래픽에서 뺌
- Chaos Mesh로 서버 종료·증권사 지연·단절·순서 역전·시세 정지 5개 시나리오를 YAML로 선언
- 실험 실행기가 PRECHECK → INJECTING → JUDGING 단계를 자동으로 진행하고, 보낸 주문과 DB 장부를 1건씩 대조

## 검증

판정 순서는 ① 돈 오류가 1건이라도 있으면 실패 → ② 표본 부족이나 장애 미적용이면 "판정 보류" → ③ 응답 속도입니다. 한 번은 이전 실험의 대기열이 남아 중복 2,702건이라는 잘못된 결과가 나왔는데, 그대로 믿지 않고 run_id별로 직접 조회해 원인을 찾아 해당 run을 무효로 처리했습니다. 이후 사전 점검에 "대기열 비어 있음" 항목을 추가했습니다.

## 남은 한계

DB 연결 실패 같은 데이터 계층 장애와 노드·AZ 장애는 실험 범위 밖입니다. 실험은 노트북의 2노드 minikube에서 돌렸고, EKS에는 데모만 배포했습니다.
