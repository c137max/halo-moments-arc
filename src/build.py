#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
把 moments.json（Halo 公开接口原样返回）编译成单文件 index.html。
- 时间统一换算到 Asia/Shanghai（Halo 的 releaseTime 是 UTC）
- 正文 HTML 做保守清洗（去 script/style/on* 属性/style 内联色）
- 相对图片路径补全为 https://yijianhao.cn 绝对地址；本地示例图片以 data URI 内嵌
- 本地手绘字体子集以 data URI 内嵌，保证 demo 单文件离线可用
"""
import json
import re
import html as htmllib
import datetime
import base64
from pathlib import Path

BASE = Path(__file__).resolve().parent
ORIGIN = "https://yijianhao.cn"
CST = datetime.timezone(datetime.timedelta(hours=8))
WEEK = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"]


def clean_html(h: str) -> str:
    h = h or ""
    h = re.sub(r"(?is)<(script|style|iframe|object|embed)[^>]*>.*?</\1>", "", h)
    h = re.sub(r"(?is)<(script|style|iframe|object|embed)[^>]*/?>", "", h)
    h = re.sub(r'(?is)\son[a-z]+\s*=\s*"[^"]*"', "", h)
    h = re.sub(r"(?is)\son[a-z]+\s*=\s*'[^']*'", "", h)
    h = re.sub(r'(?is)\sstyle\s*=\s*"[^"]*"', "", h)
    h = re.sub(r"(?is)\sstyle\s*=\s*'[^']*'", "", h)
    h = re.sub(r"(?is)javascript\s*:", "", h)
    return h.strip()


def plain(h: str) -> str:
    t = re.sub(r"(?is)<br\s*/?>", "\n", h or "")
    t = re.sub(r"(?is)</p\s*>", "\n", t)
    t = re.sub(r"(?is)<[^>]+>", "", t)
    t = htmllib.unescape(t)
    t = re.sub(r"[ \t\u3000]+", " ", t)
    t = re.sub(r"\n{2,}", "\n", t)
    return t.strip()


def first_sentence(t: str, limit: int = 64, soft: int = 34) -> str:
    """取开头若干整句：至少 soft 字，最多 limit 字，保证摘要不是一个孤零零的短句。"""
    t = re.sub(r"\s*\n\s*", " ", t).strip()
    parts = [p for p in re.split(r"(?<=[。！？!?…])", t) if p.strip()]
    if not parts:
        parts = [t]
    out = ""
    for p in parts:
        if len(out) >= soft:
            break
        if len(out) + len(p) > limit:
            break
        out += p
    if not out:
        out = parts[0]
    if len(out) > limit:
        out = out[: limit - 1].rstrip("，,、；; ") + "…"
    return out.strip()


def resolve(url: str) -> str:
    u = (url or "").strip()
    if u.startswith("//"):
        return "https:" + u
    if u.startswith("/"):
        return ORIGIN + u
    if re.match(r"(?i)^https?://", u):
        return u
    return ORIGIN + "/" + u.lstrip("/")


MIME = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif"}


def photo_src(url: str) -> str:
    """示例数据里的本地图片内嵌成 data URI，保证 demo 单文件离线可看；外链仍按原样补全。"""
    u = (url or "").strip()
    if u.startswith("data:"):
        return u
    local = (BASE / u).resolve()
    if not re.match(r"(?i)^(https?:)?//", u) and not u.startswith("/") and local.is_file():
        mime = MIME.get(local.suffix.lower(), "application/octet-stream")
        return "data:" + mime + ";base64," + base64.b64encode(local.read_bytes()).decode("ascii")
    return resolve(u)


def parse_time(s: str) -> datetime.datetime:
    s = s.replace("Z", "+00:00")
    if "." in s:
        head, tail = s.split(".", 1)
        frac = re.match(r"\d+", tail)
        if frac:
            micro = (frac.group(0) + "000000")[:6]
            rest = tail[len(frac.group(0)):]
            s = head + "." + micro + rest
    return datetime.datetime.fromisoformat(s)


def main() -> None:
    raw = json.loads((BASE / "moments.json").read_text(encoding="utf-8"))
    items = raw["items"]

    rows = []
    for it in items:
        spec = it["spec"]
        content = spec.get("content") or {}
        dt = parse_time(spec["releaseTime"]).astimezone(CST)
        text = plain(content.get("raw") or content.get("html") or "")
        body = clean_html(content.get("html") or "")
        if not body:
            body = "<p>" + htmllib.escape(text).replace("\n", "<br>") + "</p>"
        photos = []
        for m in (content.get("medium") or []):
            if (m.get("type") or "").upper() == "PHOTO" and m.get("url"):
                photos.append(photo_src(m["url"]))
        stats = it.get("stats") or {}
        rows.append({
            "name": it["metadata"]["name"],
            "dt": dt,
            "iso": dt.isoformat(),
            "year": f"{dt.year:04d}",
            "mm": f"{dt.month:02d}",
            "dd": f"{dt.day:02d}",
            "md": f"{dt.month:02d}.{dt.day:02d}",
            "hm": f"{dt.hour:02d}:{dt.minute:02d}",
            "weekday": WEEK[dt.weekday()],
            "dateLabel": f"{dt.year} 年 {dt.month} 月 {dt.day} 日 · {WEEK[dt.weekday()]}",
            "snippet": first_sentence(text) or "（空白）",
            "html": body,
            "photos": photos,
            "upvote": int(stats.get("upvote") or 0),
            "comments": int(stats.get("totalComment") or 0),
        })

    rows.sort(key=lambda r: r["dt"], reverse=True)
    n = len(rows)
    prev_year = None
    for i, r in enumerate(rows):
        t = i / (n - 1) if n > 1 else 0.0
        r["age"] = round(t ** 0.92, 4)              # 0 最新 → 1 最旧
        r["warm"] = round(max(0.0, 1.0 - t / 0.16), 4)
        r["isYearStart"] = (r["year"] != prev_year)
        prev_year = r["year"]

    payload = []
    for r in rows:
        payload.append({
            "name": r["name"], "iso": r["iso"], "year": r["year"], "mm": r["mm"],
            "dd": r["dd"], "md": r["md"], "hm": r["hm"], "weekday": r["weekday"],
            "dateLabel": r["dateLabel"], "snippet": r["snippet"], "html": r["html"],
            "photos": r["photos"], "upvote": r["upvote"], "comments": r["comments"],
            "age": r["age"], "warm": r["warm"], "isYearStart": r["isYearStart"],
        })

    data_json = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    data_json = data_json.replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")

    tpl = (BASE / "template.html").read_text(encoding="utf-8")
    app = (BASE / "app.js").read_text(encoding="utf-8")
    font = BASE / "fonts" / "LXGWWenKai-subset.woff2"
    font_url = "data:font/woff2;base64," + base64.b64encode(font.read_bytes()).decode("ascii")

    out = tpl.replace("__COUNT__", str(n)).replace("/*__DATA__*/", data_json).replace("__DATA__", data_json)
    out = out.replace("__APP__", app).replace("__FONT_URL__", font_url)
    (BASE / "index.html").write_text(out, encoding="utf-8")

    years = {}
    for r in rows:
        years[r["year"]] = years.get(r["year"], 0) + 1
    print(f"items={n} bytes={len(out)}")
    print("years=", dict(sorted(years.items(), reverse=True)))
    print("range=", rows[-1]["iso"], "→", rows[0]["iso"])
    print("photos_total=", sum(len(r["photos"]) for r in rows))


if __name__ == "__main__":
    main()
