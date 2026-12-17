"""GitHub 활동과 티스토리 글을 모아 assets/data/status.json을 만든다.

- 원칙: 한 출처가 실패해도 나머지는 갱신하고, 실패한 출처는 이전 값과 이전 fetched_at을 그대로 둔다.
  그래야 페이지가 "갱신 지연"을 스스로 알아챌 수 있다.
- 표준 라이브러리만 쓴다 (pip 설치 없음).

환경 변수
  GITHUB_TOKEN  Actions가 자동으로 주는 토큰
  GH_USER       GitHub 아이디 (예: CSeJin)
  TISTORY_BLOG  티스토리 주소의 앞부분 (예: mytech → mytech.tistory.com). 비우면 건너뜀
  SITE_URL      배포된 사이트 주소. 이전 status.json을 여기서 먼저 읽는다
"""
import datetime as dt
import json
import os
import pathlib
import sys
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

KST = dt.timezone(dt.timedelta(hours=9))
OUT = pathlib.Path("assets/data/status.json")
UA = {"User-Agent": "turtle-status/1.0"}


def now():
    return dt.datetime.now(dt.timezone.utc)


def iso(t):
    return t.astimezone(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def http(url, data=None, headers=None, timeout=20):
    req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def previous():
    """마지막으로 배포된 status.json을 우선 쓰고, 없으면 저장소의 파일을 쓴다."""
    site = os.environ.get("SITE_URL", "").rstrip("/")
    if site:
        try:
            return json.loads(http(f"{site}/assets/data/status.json"))
        except Exception as e:  # 첫 배포 전에는 없을 수 있다
            print(f"이전 status.json을 사이트에서 읽지 못함: {e}")
    try:
        return json.loads(OUT.read_text(encoding="utf-8"))
    except Exception:
        return {}


def github(user, token):
    today = now().astimezone(KST).date()
    start = lambda days: dt.datetime.combine(today - dt.timedelta(days=days), dt.time(), KST).isoformat()
    query = """
    query($login:String!, $w:DateTime!, $m:DateTime!, $to:DateTime!) {
      user(login:$login) {
        week: contributionsCollection(from:$w, to:$to) { totalCommitContributions }
        recent: contributionsCollection(from:$m, to:$to) {
          contributionCalendar { weeks { contributionDays { date contributionCount } } }
        }
      }
    }"""
    body = json.dumps({"query": query, "variables": {
        "login": user, "w": start(6), "m": start(60), "to": iso(now())}}).encode()
    res = json.loads(http("https://api.github.com/graphql", body,
                          {"Authorization": f"bearer {token}", "Content-Type": "application/json"}))
    if res.get("errors") or not res.get("data", {}).get("user"):
        raise RuntimeError(f"GraphQL 오류: {res.get('errors')}")
    u = res["data"]["user"]
    commits = u["week"]["totalCommitContributions"]
    days = [d for w in u["recent"]["contributionCalendar"]["weeks"] for d in w["contributionDays"]]
    active = [d["date"] for d in days if d["contributionCount"] > 0]
    if not isinstance(commits, int) or commits < 0:
        raise RuntimeError(f"커밋 수가 이상함: {commits}")
    return {"user": user, "commits_7d": commits, "last_active": max(active) if active else None}


def tistory(blog):
    root = ET.fromstring(http(f"https://{blog}.tistory.com/rss"))
    items = root.findall("./channel/item")
    if root.find("./channel") is None:
        raise RuntimeError("RSS 형식이 아님")
    dates = []
    for it in items:
        text = it.findtext("pubDate")
        if text:
            dates.append(parsedate_to_datetime(text).astimezone(KST))
    cutoff = now().astimezone(KST) - dt.timedelta(days=30)
    return {
        "blog": blog,
        "posts_30d": sum(1 for d in dates if d >= cutoff),
        "last_post": max(dates).date().isoformat() if dates else None,
    }


def main():
    prev = previous()
    out = {"generated_at": iso(now())}
    sources = {
        "github": (lambda: github(os.environ["GH_USER"], os.environ["GITHUB_TOKEN"]))
        if os.environ.get("GH_USER") and os.environ.get("GITHUB_TOKEN") else None,
        "tistory": (lambda: tistory(os.environ["TISTORY_BLOG"]))
        if os.environ.get("TISTORY_BLOG") else None,
    }
    for name, fetch in sources.items():
        if fetch is None:
            out[name] = {"enabled": False}
            print(f"{name}: 설정이 없어 건너뜀")
            continue
        try:
            out[name] = {**fetch(), "enabled": True, "ok": True, "fetched_at": iso(now())}
            print(f"{name}: {out[name]}")
        except Exception as e:
            old = prev.get(name) or {}
            out[name] = {**old, "enabled": True, "ok": False}  # fetched_at은 이전 값 그대로
            print(f"::warning::{name} 수집 실패, 이전 값을 유지합니다: {e}")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{OUT} 저장 완료")
    return 0


if __name__ == "__main__":
    sys.exit(main())
