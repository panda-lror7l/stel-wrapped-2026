#!/usr/bin/env python3
"""스텔 노트·스텔 방송 기록·스텔 노래찾기 자료를 모아 assets/js/data.js를 만든다."""
import datetime
import json
import os
import sys
import urllib.request
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "js", "data.js")
KST = datetime.timezone(datetime.timedelta(hours=9))

RAW = "https://raw.githubusercontent.com/panda-lror7l/{repo}/main/{path}"
SOURCES = [
    ("stelnote", "assets/js/data.js", "PORTAL_DATA"),
    ("stelnote", "assets/data/broadcasts.json", None),
    ("stel-monthly-live", "data/broadcasts.json", None),
    ("stel-song-finder", "data/songs.json", None),
]


def load(repo, path):
    local = os.path.join(ROOT, "..", repo, path)
    if os.path.exists(local):
        with open(local, encoding="utf-8") as f:
            return f.read()
    url = RAW.format(repo=repo, path=path)
    req = urllib.request.Request(url, headers={"User-Agent": "stel-wrapped-data/1.0"})
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read().decode("utf-8")


def portal_data():
    raw = load("stelnote", "assets/js/data.js")
    return json.loads(raw[raw.index("{"): raw.rindex("}") + 1])


def pick(portal):
    members = {}
    founder = portal.get("founder") or {}
    if founder:
        members[founder["id"]] = dict(founder)
    for m in portal.get("members") or []:
        members[m["id"]] = dict(m)
    return members


def h(sec):
    return round(sec / 3600, 1)


def build():
    portal = portal_data()
    info = pick(portal)
    monthly = json.loads(load("stel-monthly-live", "data/broadcasts.json"))
    song_data = json.loads(load("stel-song-finder", "data/songs.json"))
    sn_broadcasts = json.loads(load("stelnote", "assets/data/broadcasts.json"))

    raw_members = monthly["members"]
    streams = []
    for row in monthly["streams"]:
        mi, end, dur, title, no = row
        if dur <= 0 or mi < 0 or mi >= len(raw_members):
            continue
        start = end - dur
        sd = datetime.datetime.fromtimestamp(start, KST)
        ed = datetime.datetime.fromtimestamp(end, KST)
        streams.append({
            "mi": mi, "start": start, "end": end, "dur": dur,
            "title": (title or "").strip(), "no": no, "sd": sd, "ed": ed,
        })
    streams.sort(key=lambda s: s["start"])

    year = 2026
    y26 = [s for s in streams if s["sd"].year == year]
    total_sec = sum(s["dur"] for s in y26)
    total_cnt = len(y26)
    first_day = datetime.date(year, 1, 1)
    last_day = max(s["sd"].date() for s in y26)
    days = (last_day - first_day).days + 1

    per = defaultdict(lambda: {"sec": 0, "n": 0, "longest": None})
    for s in y26:
        p = per[s["mi"]]
        p["sec"] += s["dur"]
        p["n"] += 1
        if p["longest"] is None or s["dur"] > p["longest"]["dur"]:
            p["longest"] = s

    # 노래찾기 2026년 영상
    songs = song_data["songs"]
    s26 = [x for x in songs if x.get("publishedAt", "").startswith(str(year))]
    s26_types = Counter(x.get("type") for x in s26)
    cover26 = [x for x in s26 if x.get("type") == "cover"]
    cover_by_member = Counter(x.get("member") for x in cover26)
    songs_by_member = defaultdict(Counter)
    for x in s26:
        songs_by_member[x.get("member")][x.get("type")] += 1

    # 스텔 노트가 정리한 2026 오리지널 발매
    releases = []
    for s in portal.get("songs") or []:
        rd = s.get("releaseDate") or ""
        if rd.startswith(str(year)):
            releases.append({
                "date": rd, "title": s.get("title", ""),
                "artist": s.get("artist", ""), "orig": s.get("orig", ""),
            })
    releases.sort(key=lambda x: x["date"])

    member_rows = []
    for i, raw in enumerate(raw_members):
        p = per.get(i, {"sec": 0, "n": 0, "longest": None})
        extra = info.get(raw["id"], {})
        name = raw["name"]
        short = extra.get("short") or (name.split(" ")[-1] if " " in name else name)
        longest = p["longest"]
        sc = songs_by_member.get(short, Counter())
        member_rows.append({
            "index": i,
            "id": raw["id"],
            "name": name,
            "short": short,
            "nameEn": extra.get("nameEn", ""),
            "gen": raw.get("gen", extra.get("gen", "")),
            "unit": raw.get("unit", extra.get("unit", "")),
            "color": raw.get("color") or extra.get("color", "#888888"),
            "emoji": extra.get("emoji", ""),
            "img": "assets/img/members/%s.webp" % raw["id"],
            "birthday": extra.get("birthday", ""),
            "debut": extra.get("debut", ""),
            "fan": extra.get("fan", ""),
            "seconds": p["sec"],
            "hours": h(p["sec"]),
            "count": p["n"],
            "avgHours": round(p["sec"] / p["n"] / 3600, 1) if p["n"] else 0,
            "share": round(p["sec"] / total_sec * 100, 1) if total_sec else 0,
            "longest": {
                "title": longest["title"] if longest else "",
                "date": longest["sd"].strftime("%Y-%m-%d") if longest else "",
                "hours": h(longest["dur"]) if longest else 0,
            } if longest else None,
            "songs2026": {
                "total": sum(sc.values()),
                "cover": sc.get("cover", 0),
                "original": sc.get("original", 0),
                "live": sc.get("live_clip", 0) + sc.get("live_timestamp", 0),
            },
        })

    ranking = sorted(member_rows, key=lambda m: -m["seconds"])
    for rank, m in enumerate(ranking, 1):
        m["rank"] = rank

    # 달별
    month_sec = defaultdict(int)
    month_cnt = Counter()
    for s in y26:
        k = s["sd"].strftime("%Y-%m")
        month_sec[k] += s["dur"]
        month_cnt[k] += 1
    months = []
    for mo in range(1, 13):
        key = "%d-%02d" % (year, mo)
        if key not in month_sec and mo > last_day.month:
            continue
        months.append({
            "key": key,
            "label": "%d월" % mo,
            "hours": h(month_sec.get(key, 0)),
            "count": month_cnt.get(key, 0),
            "partial": key == "%d-%02d" % (year, last_day.month) and last_day.day < 28,
        })
    hottest = max(months, key=lambda m: m["hours"])

    # 하루 최다
    day_sec = defaultdict(int)
    day_cnt = Counter()
    for s in y26:
        k = s["sd"].strftime("%Y-%m-%d")
        day_sec[k] += s["dur"]
        day_cnt[k] += 1
    busiest_key = max(day_sec, key=lambda k: day_sec[k])

    # 4기
    gen4 = [m for m in member_rows if m["gen"] == "4기"]
    gen4_sec = sum(m["seconds"] for m in gen4)
    gen4_cnt = sum(m["count"] for m in gen4)

    long17 = sum(1 for s in y26 if s["dur"] >= 17 * 3600)
    long16 = sum(1 for s in y26 if s["dur"] >= 16 * 3600)

    cover_rank = []
    for name, n in cover_by_member.most_common():
        if name == "공식":
            continue
        src = next((m for m in member_rows if m["short"] == name or m["name"] == name), None)
        if not src:
            continue
        cover_rank.append({
            "name": src["short"], "fullName": src["name"], "count": n,
            "color": src["color"], "emoji": src["emoji"], "id": src["id"],
        })

    data = {
        "meta": {
            "year": year,
            "from": first_day.isoformat(),
            "to": last_day.isoformat(),
            "days": days,
            "dataUpdated": monthly.get("updated", ""),
            "songsUpdated": song_data.get("generatedAt", ""),
            "songsUpdatedKst": datetime.datetime.fromisoformat(
                song_data["generatedAt"].replace("Z", "+00:00")
            ).astimezone(KST).strftime("%Y-%m-%d"),
            "note": "치지직 공개 다시보기가 남아 있는 방송만 셉니다. 자정을 넘긴 방송은 시작한 날짜에 넣었어요.",
        },
        "totals": {
            "hours": h(total_sec),
            "seconds": total_sec,
            "count": total_cnt,
            "members": len(member_rows),
            "avgPerDayHours": round(total_sec / 3600 / days, 1),
            "avgPerDayCount": round(total_cnt / days, 1),
            "avgStreamHours": round(total_sec / total_cnt / 3600, 1),
            "long17": long17,
            "long16": long16,
        },
        "months": months,
        "highlights": {
            "hottestMonth": hottest,
            "busiestDay": {
                "date": busiest_key,
                "hours": h(day_sec[busiest_key]),
                "count": day_cnt[busiest_key],
            },
            "gen4": {
                "names": [m["short"] for m in gen4],
                "hours": h(gen4_sec),
                "count": gen4_cnt,
                "debut": min((m["debut"] for m in gen4 if m["debut"]), default=""),
            },
        },
        "songs": {
            "total": song_data.get("total", len(songs)),
            "stats": song_data.get("stats", {}),
            "new2026": {
                "total": len(s26),
                "cover": s26_types.get("cover", 0),
                "original": s26_types.get("original", 0),
                "live": s26_types.get("live_clip", 0) + s26_types.get("live_timestamp", 0),
                "liveClip": s26_types.get("live_clip", 0),
                "liveTimestamp": s26_types.get("live_timestamp", 0),
            },
            "coverRank2026": cover_rank,
            "officialCover2026": cover_by_member.get("공식", 0),
            "releases2026": releases,
        },
        "members": member_rows,
        "ranking": [{"rank": r["rank"], "id": r["id"]} for r in ranking],
        "recent": {
            "generated": sn_broadcasts.get("generated", ""),
            "items": len(sn_broadcasts.get("items", [])),
            "days": sn_broadcasts.get("days", 7),
        },
    }
    return data


def main():
    data = build()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    body = json.dumps(data, ensure_ascii=False, indent=1)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("window.WRAPPED_DATA = ")
        f.write(body)
        f.write(";\n")
    print("wrote", OUT, "members=%d hours=%s count=%d" % (
        len(data["members"]), data["totals"]["hours"], data["totals"]["count"]))


if __name__ == "__main__":
    main()
