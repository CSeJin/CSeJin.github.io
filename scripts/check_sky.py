"""별자리 데이터 검사. 규칙을 어기면 오류를 출력하고 1로 끝나서 배포를 멈춘다 (이전 사이트 유지)."""
import re
import sys

from sky_data import DAY_STATUS, catalog_map, date_list, day_star_list, is_done, is_repeat, load, norm_date, star_order

ID = re.compile(r"^[a-z0-9-]+$")


def check():
    errors = []
    cons = [c for c in (load("constellations.yml").get("constellations") or []) if c]
    catalog = catalog_map({"constellations": cons})
    if len(catalog) != len(cons):
        errors.append("별자리 id가 비었거나 겹쳐요.")
    for c in cons:
        cid = c.get("id", "?")
        where = f"별자리 {cid}"
        if not ID.match(str(cid)):
            errors.append(f"{where}: id는 영문 소문자, 숫자, -만 쓸 수 있어요.")
        if not c.get("name"):
            errors.append(f"{where}: 이름이 없어요.")
        try:
            span = float(c.get("span"))
            if not 0.1 <= span <= 0.5:
                errors.append(f"{where}: span은 0.1~0.5여야 해요 (지금 {span}).")
        except (TypeError, ValueError):
            errors.append(f"{where}: span이 숫자가 아니에요.")
        stars = c.get("stars") or []
        ids = [s.get("id") for s in stars]
        if len(stars) < 2:
            errors.append(f"{where}: 별이 2개 이상 있어야 해요.")
        if len(set(ids)) != len(ids) or not all(ids):
            errors.append(f"{where}: 별 id가 비었거나 겹쳐요.")
        for s in stars:
            for k in ("x", "y"):
                try:
                    v = float(s.get(k))
                    if not 0 <= v <= 1:
                        errors.append(f"{where}/{s.get('id')}: {k}는 0~1이어야 해요.")
                except (TypeError, ValueError):
                    errors.append(f"{where}/{s.get('id')}: {k}가 숫자가 아니에요.")
            if not s.get("name"):
                errors.append(f"{where}/{s.get('id')}: 별 이름이 없어요.")
        for e in c.get("edges") or []:
            a, b = (list(e) if isinstance(e, list) else [e.get("a"), e.get("b")])[:2]
            if a not in ids or b not in ids or a == b:
                errors.append(f"{where}: 간선 {a}–{b}의 별이 없거나 같아요.")
        if c.get("order") and sorted(c["order"]) != sorted(ids):
            errors.append(f"{where}: order에는 별 id가 빠짐없이 한 번씩 있어야 해요.")

    sky = load("sky.yml")
    queue = list(sky.get("queue") or [])
    if not queue:
        errors.append("하늘 설정: 대기열이 비었어요.")
    if len(set(queue)) != len(queue):
        errors.append("하늘 설정: 대기열에 같은 별자리가 두 번 있어요.")
    for q in queue:
        if q not in catalog:
            errors.append(f"하늘 설정: 대기열의 '{q}'가 도감에 없어요.")

    goals = load("goals.yml").get("goals") or []
    seen_id, seen_star = set(), {}
    for g in goals:
        gid = g.get("id") or "(id 없음)"
        if not g.get("title"):
            errors.append(f"목표 {gid}: 제목이 없어요.")
        if g.get("id"):
            if g["id"] in seen_id:
                errors.append(f"목표 {gid}: id가 겹쳐요.")
            seen_id.add(g["id"])
        for k in ("days", "days_done"):
            v = g.get(k)
            if v is not None and not (isinstance(v, list) and all(norm_date(x) for x in v)):
                errors.append(f"목표 {gid}: {k}는 YYYY-MM-DD 날짜 목록이어야 해요.")
        for k in ("start", "due"):
            if g.get(k) and not norm_date(g.get(k)):
                errors.append(f"목표 {gid}: {k}는 YYYY-MM-DD 날짜여야 해요.")
        if norm_date(g.get("start")) and norm_date(g.get("due")) and norm_date(g.get("start")) > norm_date(g.get("due")):
            errors.append(f"목표 {gid}: 시작일이 마감일보다 늦어요.")
        tags = g.get("tags")
        if tags is not None and not (isinstance(tags, list) and all(isinstance(t, str) and t.strip() for t in tags)):
            errors.append(f"목표 {gid}: 태그는 글자 목록이어야 해요 (예: 건강, 공부).")
        if is_done(g) and not norm_date(g.get("achieved_at")):
            errors.append(f"목표 {gid}: 완료인데 달성일이 없어요.")
        if not set(date_list(g.get("days_done"))) <= set(date_list(g.get("days"))):
            errors.append(f"목표 {gid}: 끝낸 날(days_done)에 진행하는 날(days)이 아닌 날짜가 있어요.")
        di = g.get("day_info")
        if di is not None:
            ok = isinstance(di, list) and all(isinstance(x, dict) and norm_date(x.get("date")) for x in di)
            if not ok:
                errors.append(f"목표 {gid}: day_info는 date/status/note 목록이어야 해요.")
            else:
                days = set(date_list(g.get("days")))
                for x in di:
                    if x.get("status") not in (None, "", *DAY_STATUS):
                        errors.append(f"목표 {gid}: {norm_date(x.get('date'))}의 상태는 missed(못함) 또는 canceled(취소)여야 해요.")
                    if norm_date(x.get("date")) not in days:
                        errors.append(f"목표 {gid}: day_info의 {norm_date(x.get('date'))}은 진행하는 날이 아니에요.")
        ds = g.get("day_stars")
        if ds is not None and not (isinstance(ds, list) and all(isinstance(x, dict) and norm_date(x.get("date")) and x.get("star") for x in ds)):
            errors.append(f"목표 {gid}: day_stars는 date/constellation/star 목록이어야 해요.")
        owned = [(g.get("constellation"), g.get("star"), "")] if g.get("star") else []
        if is_repeat(g):
            owned += [(c, s, f" ({d} 회차)") for d, c, s in day_star_list(g)]
        for cid, sid, what in owned:
            if cid not in catalog or sid not in star_order(catalog[cid]):
                errors.append(f"목표 {gid}{what}: 별 {cid}/{sid}가 도감에 없어요.")
            if (cid, sid) in seen_star:
                errors.append(f"목표 {gid}{what}: 별 {cid}/{sid}를 {seen_star[(cid, sid)]}도 가지고 있어요.")
            seen_star[(cid, sid)] = f"목표 {gid}{what}"
    return errors


if __name__ == "__main__":
    errs = check()
    for e in errs:
        print("오류:", e)
    print("검사 통과" if not errs else f"오류 {len(errs)}개: 배포를 멈춰요.")
    sys.exit(1 if errs else 0)
