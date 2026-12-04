import markdown, re, sys
src = open(sys.argv[1]).read()
# the plain contents list becomes a linked table of contents
src = re.sub(r"## Contents\n\n(?:- .*\n)+", "[TOC]\n", src)
# Python-Markdown wants a blank line before a list and 4-space indents for nested items
lines, out = src.split("\n"), []
item = re.compile(r"^\s*(?:[-*]|\d+\.)\s")
for i, ln in enumerate(lines):
    m = re.match(r"^( {2,3})(\S)", ln)
    if m and out and (item.match(out[-1]) or out[-1].startswith("    ")):
        ln = "    " + ln.lstrip()
    if item.match(ln) and out and out[-1].strip() and not item.match(out[-1]) and not out[-1].startswith("    "):
        out.append("")
    out.append(ln)
src = "\n".join(out)
html = markdown.markdown(src, extensions=['tables', 'toc', 'sane_lists'], extension_configs={'toc': {'toc_depth': '1-2', 'title': 'Contents'}})
css = """
:root{--ink:#1d1b20;--muted:#6b6670;--accent:#d63c74;--line:#e7e2e6;--bg:#fbf9f7}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 -apple-system,BlinkMacSystemFont,'Helvetica Neue',Helvetica,Arial,sans-serif}
main{max-width:860px;margin:0 auto;padding:40px 32px 80px}
h1{font-family:Didot,'Bodoni 72',Georgia,serif;font-weight:400;font-size:40px;margin:56px 0 12px;letter-spacing:.3px}
h1:first-child{margin-top:8px;font-size:52px}
h2{font-size:22px;margin:40px 0 10px;padding-top:12px;border-top:1px solid var(--line)}
h3{font-size:17px;margin:26px 0 6px;color:var(--accent)}
p,li{max-width:74ch}a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
code{background:#f1ecef;padding:1px 5px;border-radius:4px;font-size:13px}
table{border-collapse:collapse;width:100%;margin:14px 0 18px;font-size:14px}
th,td{border:1px solid var(--line);padding:7px 10px;text-align:left;vertical-align:top}
th{background:#f4eff2}tr:nth-child(even) td{background:#fdfcfb}
hr{border:0;border-top:2px solid var(--line);margin:48px 0}
.toc{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px 22px;margin:20px 0}
.toc .toctitle{font-weight:600}.toc ul{margin:4px 0;padding-left:18px}.toc>ul>li{margin:6px 0}
.toc ul ul{columns:2;font-size:14px}
@media print{body{background:#fff}main{padding:0}h2{break-after:avoid}table,tr{break-inside:avoid}}
"""
out = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Atelier tutorial</title><style>{css}</style></head>
<body><main>{html}</main></body></html>
"""
open(sys.argv[2], 'w').write(out)
print('ok', len(out))
