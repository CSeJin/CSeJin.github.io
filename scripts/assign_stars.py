"""완료한 목표에 빈 별을 고정 배정해 _data/goals.yml에 적는다 (GitHub Actions에서 빌드 전에 실행).

규칙
1. 체크를 푼 목표는 별을 반납한다 (constellation/star를 비움). 다른 목표의 별은 그대로.
2. 대기열 순서 × 별자리 점등 순서로 빈 별을 늘어놓는다.
3. 별이 없는 완료 목표를 (달성일, id) 순으로 정렬해 빈 별을 앞에서부터 준다.
4. id가 비면 g-YYYY-NNN을, 완료인데 달성일이 비면 오늘(한국 시간)을 채운다.
5. 달성일이 적혀 있으면 '완료'를 켜지 않았어도 완료로 본다 (달성일이 기준).
   완료를 취소하려면 관리자 화면에서 달성일을 지우고 완료도 끈다.
6. 진행하는 날(days)이 있는 반복 목표는 체크한 날(days_done)마다 별을 하나씩 받는다 (day_stars).
   회차 상태(day_info)가 '못함'이나 '취소'인 날은 체크가 있어도 별을 주지 않는다.
   취소한 날은 횟수에서 빠진다. 모든 날에 상태(완료·못함·취소)가 있으면 목표 완료다(못한 날이 있어도).
   달성일은 취소하지 않은 마지막 날. 모든 날을 취소했으면 완료가 아니다.
   체크를 푼 날의 별은 반납한다. 모든 날을 체크하면 목표 전체가 달성(달성일 = 마지막 날)이 되고,
   목표 자체에는 따로 별을 주지 않는다.
바뀐 것이 있으면 파일을 쓰고, GITHUB_OUTPUT에 changed=true를 남긴다.
"""
import os
import sys

from ruamel.yaml.comments import CommentedMap
from ruamel.yaml.scalarstring import SingleQuotedScalarString as Q

from sky_data import (active_days, catalog_map, date_list, day_status, done_days, day_star_list, dump, is_done, is_repeat, load,
                      norm_date, star_order, today)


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
        if is_repeat(g):
            days, dd, st = active_days(g), done_days(g), day_status(g)
            all_done = bool(days) and all(d in dd or d in st for d in date_list(g.get("days")))
            want = (all_done, max(days) if all_done else "")
            if (is_done(g), norm_date(g.get("achieved_at"))) != want:
                g["done"], g["achieved_at"] = want[0], Q(want[1]) if want[1] else ""
                log.append(f"반복 목표 {'완료' if all_done else '진행 중'}: {g['id']} ({len(dd)}/{len(days)}회)")
            continue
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

    # 1-2) 반복 목표: 목표 자체의 별은 반납, 체크를 푼 날의 별도 반납
    for g in goals:
        if not is_repeat(g):
            continue
        if g.get("star") or g.get("constellation"):
            log.append(f"별 반납(반복 목표는 회차별로 받음): {g['id']} ({g.get('constellation')}/{g.get('star')})")
            g["constellation"], g["star"] = "", ""
        dd = set(done_days(g))
        keep = [x for x in (g.get("day_stars") or []) if isinstance(x, dict) and norm_date(x.get("date")) in dd and x.get("star")]
        for x in g.get("day_stars") or []:
            if x not in keep:
                log.append(f"별 반납: {g['id']} {norm_date(x.get('date')) if isinstance(x, dict) else x}")
        if g.get("day_stars") is not None and len(keep) != len(g.get("day_stars") or []):
            g["day_stars"] = keep
    for g in goals:  # 반복이 아닌데 day_stars가 남은 경우 정리
        if not is_repeat(g) and g.get("day_stars"):
            log.append(f"회차 별 반납(진행하는 날이 없어짐): {g['id']}")
            del g["day_stars"]

    # 2) 빈 별 목록 (손으로 적은 별도 주인으로 인정)
    taken = {(g.get("constellation"), g.get("star")) for g in goals if is_done(g) and g.get("star")}
    taken |= {(c, s) for g in goals if is_repeat(g) for _, c, s in day_star_list(g)}
    free = [(cid, sid) for cid in queue if cid in catalog
            for sid in star_order(catalog[cid]) if (cid, sid) not in taken]

    # 3) 달성 순서대로 앞에서부터
    #    한 번에 하나: (날짜, id, 목표, 회차 날짜 또는 None)
    pending = [(norm_date(g.get("achieved_at")), str(g["id"]), g, None)
               for g in goals if not is_repeat(g) and is_done(g) and not g.get("star")]
    for g in goals:
        if is_repeat(g):
            have = {d for d, _, _ in day_star_list(g)}
            pending += [(d, str(g["id"]), g, d) for d in done_days(g) if d not in have]
    pending.sort(key=lambda t: (t[0], t[1]))
    for (_, _, g, day), (cid, sid) in zip(pending, free):
        if day is None:
            g["constellation"], g["star"] = cid, sid
            log.append(f"별 배정: {g['id']} ({g.get('title')}) → {cid}/{sid}")
        else:
            if g.get("day_stars") is None:
                g["day_stars"] = []
            m = CommentedMap()
            m["date"], m["constellation"], m["star"] = Q(day), cid, sid
            g["day_stars"].append(m)
            g["day_stars"] = sorted(g["day_stars"], key=lambda x: norm_date(x.get("date")))
            log.append(f"별 배정: {g['id']} ({g.get('title')}) {day} 회차 → {cid}/{sid}")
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
