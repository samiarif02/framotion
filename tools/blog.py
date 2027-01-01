#!/usr/bin/env python3
"""Turns site/blog/*.md into pages: python3 tools/blog.py. Knows only the Markdown that the posts use."""
import html, pathlib, re

SITE = "https://framotion.vercel.app"
HERE = pathlib.Path(__file__).resolve().parent.parent / "site"
# Newest first.
POSTS = ["edit-a-phone-video-with-your-agent", "text-behind-person-in-video", "whisper-cpp-word-level-timestamps", "pictures-that-fit-the-words", "loudness-of-each-clip", "instanced-mesh-slow-without-gpu", "used-our-own-tool-like-strangers", "claude-directory-refused-twice", "check-remotion-video", "ffmpeg-silence-freeze-loudness", "agents-cannot-watch-video"]


def inline(t):
    parts = re.split(r"(`[^`]+`)", t)
    for i, p in enumerate(parts):
        if p.startswith("`"):
            parts[i] = f"<code>{html.escape(p[1:-1])}</code>"
            continue
        p = html.escape(p, quote=False)
        p = re.sub(r"!\[([^\]]*)\]\(([^)]+)\)", r'<img src="\2" alt="\1" loading="lazy">', p)
        p = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', p)
        parts[i] = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", p)
    return "".join(parts)


def body(md):
    out = []
    for i, piece in enumerate(re.split(r"^```\n(.*?)^```\n?", md, flags=re.S | re.M)):
        if i % 2:
            out.append(f'<pre tabindex="0"><code>{html.escape(piece.rstrip())}</code></pre>')
            continue
        for b in filter(None, (x.strip() for x in piece.split("\n\n"))):
            if b.startswith("## "):
                out.append(f"<h2>{inline(b[3:])}</h2>")
            elif b.startswith("- "):
                out.append("<ul>" + "".join(f"<li>{inline(x[2:])}</li>" for x in b.split("\n")) + "</ul>")
            elif b.startswith("1. "):
                out.append("<ol>" + "".join(f"<li>{inline(x.split('. ', 1)[1])}</li>" for x in b.split("\n")) + "</ol>")
            elif b.startswith("| "):
                rows = [[inline(c.strip()) for c in x.strip("| ").split("|")] for x in b.split("\n")]
                line = lambda r, t: "<tr>" + "".join(f"<{t}>{c}</{t}>" for c in r) + "</tr>"
                out.append('<div class="table" tabindex="0"><table>' + line(rows[0], "th") + "".join(line(r, "td") for r in rows[2:]) + "</table></div>")
            elif b.startswith("> "):
                out.append(f"<blockquote>{inline(b[2:])}</blockquote>")
            else:
                out.append(f"<p>{inline(b)}</p>")
    return "\n".join(out)


def page(title, about, url, main, extra=""):
    t, a = html.escape(title), html.escape(about)
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{t}</title>
<meta name="description" content="{a}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{t}">
<meta property="og:description" content="{a}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/hall.jpg">
{extra}<link rel="stylesheet" href="/blog/blog.css">
</head>
<body>
<nav><a class="name" href="/">Framotion</a><a href="/#films">Films</a><a href="/blog">Journal</a><a href="https://github.com/samiarif02/framotion">GitHub</a></nav>
{main}
<footer><span>Films and tool by Framotion. Free to use.</span><a href="/#films">See the films</a><a href="https://github.com/samiarif02/framotion">GitHub</a></footer>
</body>
</html>
"""


cards = []
for slug in POSTS:
    md = (HERE / "blog" / f"{slug}.md").read_text()
    title, line, rest = md.split("\n\n", 2)
    title = title[2:]
    about, date = line.strip("*").rsplit(". ", 1)
    url = f"{SITE}/blog/{slug}"
    extra = f'<link rel="alternate" type="text/markdown" href="/blog/{slug}.md">\n<meta property="og:type" content="article">\n'
    main = f'<header><h1>{inline(title)}</h1><p>{inline(about)}.</p><p class="date">{date}</p></header>\n<article>\n{body(rest)}\n</article>'
    (HERE / "blog" / f"{slug}.html").write_text(page(title, about + ".", url, main, extra))
    cards.append(f'<li><a href="/blog/{slug}">{inline(title)}</a><p>{inline(about)}.</p><p class="date">{date}</p></li>')
(HERE / "blog" / "index.html").write_text(page("Framotion blog", "Notes on checking videos that agents make.", f"{SITE}/blog",
    '<header><h1>Journal</h1><p>Notes on checking videos that agents make.</p></header>\n<ul class="list">\n' + "\n".join(cards) + "\n</ul>"))
urls = ["/", "/talk", "/moves", "/guide.md", "/blog"] + [f"/blog/{s}" for s in POSTS]
(HERE / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
    + "".join(f"<url><loc>{SITE}{u}</loc></url>" for u in urls) + "</urlset>\n")
