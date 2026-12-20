# 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。
"""Produce one offline HTML file from the static site using Python's standard library."""
import argparse
import base64
import hashlib
import html
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "dist" if (ROOT / "dist" / "index.html").is_file() else ROOT


def local(name):
    path = (WEB / name).resolve()
    if WEB not in path.parents:
        raise ValueError("Only bundled files may be included")
    return path.read_text(encoding="utf-8")


def licensed_page():
    """Keep the project terms readable without a network request, including on file URLs."""
    terms = (ROOT / "LICENSE").read_text(encoding="utf-8").strip()
    if not terms:
        raise ValueError("缺少项目使用许可正文")
    page, count = re.subn(
        r'<template id="projectLicense">.*?</template>',
        lambda _: '<template id="projectLicense">' + html.escape(terms, quote=False) + "</template>",
        local("index.html"),
        flags=re.S,
    )
    if count != 1:
        raise ValueError("页面中应有且仅有一个项目许可文本区域")
    return page


def build():
    page = licensed_page()
    mark = base64.b64encode(local("assets/mark.svg").encode("utf-8")).decode("ascii")
    page = page.replace("assets/mark.svg", "data:image/svg+xml;base64," + mark)
    page = re.sub(
        r'<link rel="stylesheet" href="app\.css"\s*/?>',
        lambda _: "<style>\n" + local("app.css") + "\n</style>",
        page,
    )
    hashes = []

    def embed(match):
        js = "\n" + re.sub("</script", r"<\\/script", local(match[1]), flags=re.I) + "\n"
        digest = hashlib.sha256(js.encode("utf-8")).digest()
        hashes.append("'sha256-" + base64.b64encode(digest).decode("ascii") + "'")
        return "<script>" + js + "</script>"

    page = re.sub(r'<script src="([^"]+)"></script>', embed, page)
    if not hashes or "<script src=" in page or 'href="app.css"' in page:
        raise RuntimeError("请检查模板中的脚本和样式标签")
    page = page.replace("script-src 'self'", "script-src " + " ".join(hashes))
    legal = [p.read_text(encoding="utf-8") for p in sorted((WEB / "LICENSES").glob("*.txt"))]
    if legal:
        notices = "\n\n".join(legal)
        if "-->" in notices:
            raise ValueError("第三方声明含有 HTML 注释结束符")
        page = page.replace("</head>", "<!-- Third-party notices only\n" + notices + "\n-->\n</head>")
    return page


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="生成可断网使用的天命星盘单文件")
    parser.add_argument("-o", "--output", type=Path, default=ROOT / "天命星盘-离线版.html")
    parser.add_argument("--sync-license", action="store_true", help="只将 LICENSE 同步到网页的许可区域")
    args = parser.parse_args()
    if args.sync_license:
        (WEB / "index.html").write_bytes(licensed_page().encode("utf-8"))
        raise SystemExit(0)
    if (WEB / "index.html").resolve() == args.output.resolve():
        parser.error("请选择与 index.html 不同的输出文件名")
    args.output.parent.mkdir(exist_ok=True, parents=True)
    args.output.write_bytes(build().encode("utf-8"))
    print(args.output.name, args.output.stat().st_size, "bytes")

