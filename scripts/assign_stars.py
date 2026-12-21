"""완료한 목표에 빈 별을 고정 배정해 _data/goals.yml에 적는다 (GitHub Actions에서 빌드 전에 실행).

규칙
1. 체크를 푼 목표는 별을 반납한다 (constellation/star를 비움). 다른 목표의 별은 그대로.
2. 대기열 순서 × 별자리 점등 순서로 빈 별을 늘어놓는다.
3. 별이 없는 완료 목표를 (달성일, id) 순으로 정렬해 빈 별을 앞에서부터 준다.
4. id가 비면 g-YYYY-NNN을, 완료인데 달성일이 비면 오늘(한국 시간)을 채운다.
5. 달성일이 적혀 있으면 '완료'를 켜지 않았어도 완료로 본다 (달성일이 기준).
   완료를 취소하려면 관리자 화면에서 달성일을 지우고 완료도 끈다.
바뀐 것이 있으면 파일을 쓰고, GITHUB_OUTPUT에 changed=true를 남긴다.
"""
import os
import sys

from sky_data import catalog_map, dump, is_done, load, norm_date, star_order, today


def assign(catalog, queue, goals, now):
    log = []
    # id, 달성일 채우기
    used = {str(g.get("id")) for g in goals if g.get("id")}
    year = now[:4]
    n = 1
    for g in goals:
        if not g.get("id"):
            while f"g-{year}-{n:03d}" in used:
                n += 1
            g["id"] = f"g-{year}-{n:03d}"
            used.add(g["id"])
            log.append(f"id 채움: {g['id']} ({g.get('title')})")
        if not is_done(g) and norm_date(g.get("achieved_at")):
            g["done"] = True
            log.append(f"완료로 표시: {g['id']} (달성일 {norm_date(g.get('achieved_at'))})")
        if is_done(g) and not norm_date(g.get("achieved_at")):
            g["achieved_at"] = now
            log.append(f"달성일 채움: {g['id']} → {now}")

    # 1) 완료가 풀린 목표(완료 꺼짐 + 달성일 없음) → 별 반납
    for g in goals:
        if not is_done(g) and (g.get("star") or g.get("constellation")):
            log.append(f"별 반납: {g['id']} ({g.get('constellation')}/{g.get('star')})")
            g["constellation"] = ""
            g["star"] = ""

    # 2) 빈 별 목록 (손으로 적은 별도 주인으로 인정)
    taken = {(g.get("constellation"), g.get("star")) for g in goals if is_done(g) and g.get("star")}
    free = [(cid, sid) for cid in queue if cid in catalog
            for sid in star_order(catalog[cid]) if (cid, sid) not in taken]

    # 3) 달성 순서대로 앞에서부터
    pending = sorted((g for g in goals if is_done(g) and not g.get("star")),
                     key=lambda g: (norm_date(g.get("achieved_at")), str(g["id"])))
    for g, (cid, sid) in zip(pending, free):
        g["constellation"], g["star"] = cid, sid
        log.append(f"별 배정: {g['id']} ({g.get('title')}) → {cid}/{sid}")
    short = len(pending) - len(free)
    if short > 0:
        log.append(f"경고: 빈 별이 {short}개 모자라요. 관리자 화면 → 하늘 설정에서 별자리를 대기열에 추가해 주세요.")
    return log


def main():
    catalog = catalog_map(load("constellations.yml"))
    queue = list(load("sky.yml").get("queue") or [])
    doc = load("goals.yml")
    goals = doc.get("goals") or []
    log = assign(catalog, queue, goals, today())
    changed = any(not line.startswith("경고") for line in log)
    for line in log:
        print(line)
    if changed:
        dump("goals.yml", doc)
        print("goals.yml을 고쳤어요.")
    else:
        print("바꿀 것이 없어요.")
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(f"changed={'true' if changed else 'false'}\n")


if __name__ == "__main__":
    sys.exit(main())
