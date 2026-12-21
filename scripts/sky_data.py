"""별자리 데이터 파일을 읽고 쓰는 공통 코드 (assign_stars.py, check_sky.py가 함께 씀).

ruamel.yaml로 읽고 써서 주석과 순서를 그대로 둔다.
"""
from datetime import datetime, timedelta, timezone
from pathlib import Path

from ruamel.yaml import YAML

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "_data"
KST = timezone(timedelta(hours=9))

yaml = YAML()  # round-trip: 주석·순서 보존
yaml.preserve_quotes = True
yaml.indent(mapping=2, sequence=4, offset=2)
yaml.width = 4096


def load(name):
    with open(DATA / name, encoding="utf-8") as f:
        return yaml.load(f) or {}


def dump(name, doc):
    with open(DATA / name, "w", encoding="utf-8") as f:
        yaml.dump(doc, f)


def today():
    return datetime.now(KST).strftime("%Y-%m-%d")


def norm_date(v):
    """'2026-11-03', date, '2026-11-03 00:00:00 +0900' → '2026-11-03' (없으면 '')."""
    if not v:
        return ""
    s = str(v)
    return s[:10] if len(s) >= 10 and s[4] == "-" and s[7] == "-" else ""


def is_done(g):
    return g.get("done") is True or str(g.get("done")).lower() == "true"


def star_order(c):
    order = c.get("order") or []
    return list(order) if order else [s["id"] for s in c.get("stars") or []]


def catalog_map(doc):
    return {c["id"]: c for c in (doc.get("constellations") or []) if c and c.get("id")}


def date_list(v):
    return sorted({norm_date(x) for x in (v or []) if norm_date(x)}) if isinstance(v, list) else []


def is_repeat(g):
    """진행하는 날(days)이 있는 반복 목표인지."""
    return bool(date_list(g.get("days")))


def day_star_list(g):
    """반복 목표가 회차마다 받은 별: [(날짜, 별자리, 별)]."""
    out = []
    for x in g.get("day_stars") or []:
        if isinstance(x, dict) and norm_date(x.get("date")) and x.get("star"):
            out.append((norm_date(x.get("date")), x.get("constellation"), x.get("star")))
    return out
