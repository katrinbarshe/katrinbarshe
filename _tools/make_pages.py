"""
Makes the parts of the site that are built from works.js and the images:
  - a page for each work: katrinbarshe.com/shell-13/ (own title, description and preview picture),
  - sitemap.xml and robots.txt for search engines,
  - lighter WebP copies of the photos and assets/img/webp.js (the list of photos that have one).
Run it after adding or changing a work or a photo:   python _tools/make_pages.py
Needs Python 3 with Pillow, and Node.js (to read works.js).
"""
import html, io, json, os, re, subprocess, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://www.katrinbarshe.com/"
os.chdir(ROOT)

works = json.loads(subprocess.check_output(
    ["node", "-e", "const fs=require('fs');eval(fs.readFileSync('works.js','utf8')+';process.stdout.write(JSON.stringify(WORKS))')"]))

def slug(w): return re.sub(r"\.[a-z]+$", "", w["img"].split("/")[-1], flags=re.I)
e = lambda s: html.escape(str(s), quote=True)

# ---------- WebP copies ----------
webp = []
for folder, _, files in os.walk("assets/img"):
    for f in sorted(files):
        if not re.search(r"\.(jpe?g|png)$", f, re.I):
            continue
        p = os.path.join(folder, f).replace("\\", "/")
        if p.endswith(("favicon.png", "apple-touch-icon.png", "logo-kd.png", "og-shells.jpg")):
            continue
        out = re.sub(r"\.(jpe?g|png)$", ".webp", p, flags=re.I)
        if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(p):
            im = Image.open(p)
            alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
            buf = io.BytesIO()
            im.convert("RGBA" if alpha else "RGB").save(buf, "WEBP", quality=82, method=6)
            if buf.tell() >= os.path.getsize(p):
                continue          # the WebP would not be lighter: keep only the original
            open(out, "wb").write(buf.getvalue())
        webp.append(p)
with open("assets/img/webp.js", "w", encoding="utf-8", newline="\n") as fh:
    fh.write("// Made by _tools/make_pages.py: photos that have a lighter .webp copy next to them.\n")
    fh.write("window.WEBP = " + json.dumps(webp, indent=0) + ";\n")

# ---------- pages of the works ----------
SERIES = {
    "shells": ("The Shell", "index.html", "index.html"),
    "components": ("Components", "components.html", "components.html"),
    "other": ("Other works", "out-of-series.html", "out-of-series.html"),
    "io": ("Impossible objects", "out-of-series.html#impossible-objects", "out-of-series.html"),
}
NAV = [("index.html", "Shells"), ("components.html", "Components"), ("out-of-series.html", "Other works"), ("info.html", "Info")]

def describe(w):
    t = w["title"] + (", " + w["subtitle"] if w.get("subtitle") else "")
    d = "%s. %s, %s. By Katrin Barshe." % (t, w["size"], w["date"])
    o, p = w.get("original") or {}, w.get("print") or {}
    has_print = bool(p.get("url") or p.get("options"))
    if o.get("status") == "available" and has_print: d += " Original and prints."
    elif o.get("status") == "available": d += " Original available."
    elif has_print: d += " Prints available."
    return d

TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <base href="/">
  <title>{title} | Katrin Barshe</title>
  <meta name="description" content="{desc}">
  <link rel="canonical" href="{url}">
  <link rel="prev" href="{prev_url}">
  <link rel="next" href="{next_url}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Katrin Barshe">
  <meta property="og:title" content="{title} | Katrin Barshe">
  <meta property="og:description" content="{desc}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{image}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="favicon.ico" sizes="any">
  <link rel="icon" type="image/png" href="assets/img/favicon.png">
  <link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png">
  <link rel="stylesheet" href="styles.css">
  <script type="application/ld+json">{ld}</script>
</head>
<body id="top"{body}>
<!-- Made by _tools/make_pages.py from works.js. Edit works.js, then run the script again. -->

<header class="topbar">
  <a class="brand" href="index.html"><img src="assets/img/favicon.png" alt="" width="30" height="30"><span>Katrin Barshe</span></a>
  <nav class="navbar" aria-label="Main">
{nav}
  </nav>
</header>

<main class="work-page">
  <nav class="work-nav"><a class="crumb" href="{back}">&#8249; {series}</a></nav>
  <article class="tile solo" id="{slug}" data-work="{slug}">
    <img src="{img}" alt="{title_e}">
    <div class="tile-text"><h1 class="work-title">{title_e}</h1><p class="work-meta">{size}<br>{date}</p></div>
  </article>
  <nav class="series-strip" aria-label="{series}">
{strip}
  </nav>
</main>

<footer class="footer">
  <div class="footer-links">
    <a href="#top" class="back-to-top" aria-label="Back to top">&#8593;</a>
  </div>
</footer>

<script src="assets/img/webp.js"></script>
<script src="works.js"></script>
<script src="main.js"></script>
</body>
</html>
"""

urls = [SITE, SITE + "components.html", SITE + "out-of-series.html", SITE + "info.html"]
made = []
# Previous / next painting: in the order of the series page (Other works and Impossible objects
# share one page), round in a circle.
def group(w): return SERIES[w["series"]][2]
for w in works:
    same = [x for x in works if group(x) == group(w)]
    k = same.index(w)
    w["_prev"], w["_next"] = same[k - 1], same[(k + 1) % len(same)]
    w["_same"] = same

# small pictures for the row of the series under each work (240 px high)
os.makedirs("assets/img/thumbs", exist_ok=True)
for w in works:
    out = "assets/img/thumbs/%s.webp" % slug(w)
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(w["img"]):
        im = Image.open(w["img"]).convert("RGB")
        im.thumbnail((10000, 240), Image.LANCZOS)
        im.save(out, "WEBP", quality=80, method=6)
for w in works:
    s = slug(w)
    name, back, navpage = SERIES[w["series"]]
    url = SITE + s + "/"
    image = SITE + w["img"]
    desc = describe(w)
    ld = {
        "@context": "https://schema.org", "@type": "VisualArtwork",
        "name": w["title"], "url": url, "image": image, "description": desc,
        "artMedium": w["size"].split(",")[0],
        "creator": {"@type": "Person", "name": "Katrin Barshe", "url": SITE},
    }
    nav = "\n".join('    <a href="%s"%s>%s</a>' % (h, ' aria-current="page"' if h == navpage else "", t) for h, t in NAV)
    os.makedirs(s, exist_ok=True)
    with open(os.path.join(s, "index.html"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(TEMPLATE.format(
            title=e(w["title"]), title_e=e(w["title"]), desc=e(desc), url=url, image=e(image),
            ld=json.dumps(ld, ensure_ascii=False), body=' class="light"' if w["series"] == "components" else "",
            nav=nav, back=back, series=e(name), slug=e(s),
            prev_url=slug(w["_prev"]) + "/", next_url=slug(w["_next"]) + "/",
            strip="\n".join('    <a href="%s/"%s><img src="assets/img/thumbs/%s.webp" alt="%s" loading="lazy"></a>'
                             % (slug(x), ' aria-current="page"' if x is w else "", slug(x), e(x["title"])) for x in w["_same"]), img=e(w["img"]), size=e(w["size"]), date=e(w["date"])))
    urls.append(url)
    made.append(s)

with open("sitemap.xml", "w", encoding="utf-8", newline="\n") as fh:
    fh.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
    for u in urls: fh.write("  <url><loc>%s</loc></url>\n" % u)
    fh.write("</urlset>\n")
with open("robots.txt", "w", encoding="utf-8", newline="\n") as fh:
    fh.write("User-agent: *\nAllow: /\n\nSitemap: %ssitemap.xml\n" % SITE)

# every page loads webp.js before works.js, and its own photos come as WebP where there is a copy
for f in ["index.html", "components.html", "out-of-series.html", "info.html"]:
    t = open(f, encoding="utf-8", newline="").read()
    for p in webp:
        t = t.replace('src="%s"' % p, 'src="%s"' % re.sub(r"\.(jpe?g|png)$", ".webp", p, flags=re.I))
    if "assets/img/webp.js" not in t and '<script src="works.js"></script>' in t:
        nl = "\r\n" if "\r\n" in t else "\n"
        t = t.replace('<script src="works.js"></script>', '<script src="assets/img/webp.js"></script>' + nl + '<script src="works.js"></script>')
    open(f, "w", encoding="utf-8", newline="").write(t)

# Browsers keep old copies of styles.css and the scripts. Every page asks for them with a
# version made from their content (styles.css?v=1a2b3c4d), so after a change the new copy is loaded.
import hashlib
ASSETS = ["styles.css", "main.js", "works.js", "parallax.js", "assets/img/webp.js"]
ver = hashlib.md5(b"".join(open(a, "rb").read() for a in ASSETS if os.path.exists(a))).hexdigest()[:8]
pages = ["index.html", "components.html", "out-of-series.html", "info.html", "404.html"] + [os.path.join(s, "index.html") for s in made]
for f in pages:
    if not os.path.exists(f):
        continue
    t = open(f, encoding="utf-8", newline="").read()
    t2 = re.sub(r'((?:href|src)="(?:%s))(?:\?v=\w+)?"' % "|".join(re.escape(a) for a in ASSETS), r'\1?v=%s"' % ver, t)
    if t2 != t:
        open(f, "w", encoding="utf-8", newline="").write(t2)

print("pages:", len(made), "| webp:", len(webp), "| version:", ver)
