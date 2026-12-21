# 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。
"""Convert compact data scripts to editable UTF-8 JSON and back without evaluating code."""
import argparse
import json
from bisect import bisect_right
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "dist" if (ROOT / "dist" / "index.html").is_file() else ROOT
NAMES = ("atlases", "field", "library", "surface")


def prefix(name):
    return "(globalThis.XH ||= {})." + name + "="


def decode(name, script):
    s = script.strip()
    if not s.startswith(prefix(name)) or not s.endswith(";"):
        raise ValueError(f"Unexpected data script format for {name}")
    return json.loads(s[len(prefix(name)):-1])


def encode(name, data):
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    payload = payload.replace("<", r"\u003c").replace("\u2028", r"\u2028").replace("\u2029", r"\u2029")
    return prefix(name) + payload + ";\n"


def validate_library(book):
    """Resolve every reference against the unique ordered text before writing the site."""
    volumes, paragraphs = book["volumes"], book["paragraphs"]
    if book["format"] != 2 or len(volumes) != 61:
        raise ValueError("书库格式或卷目数不符")
    starts = []
    cursor = 0
    for title, begin, end in volumes:
        if not title or cursor != begin or not begin < end <= len(paragraphs):
            raise ValueError(f"卷目不连续 {title}")
        starts.append(begin)
        cursor = end
    if cursor != len(paragraphs):
        raise ValueError("末卷结束位置与正文不符")
    tags = {"head", "credit", "lead", "text", "verse", "topic", "degree", "end", "judgment", "diagram"}
    for i, (kind, text) in enumerate(paragraphs):
        if (kind not in tags or not isinstance(text, str) or not text.strip()
                or "\ufffd" in text or "\x00" in text):
            raise ValueError(f"段落有误 P{i+1}")
        if kind == "diagram" and len(text.splitlines()) != 13:
            raise ValueError(f"主事图应有标题和十二格 P{i+1}")

    def span(begin, end):
        if not (type(begin) is int and type(end) is int and 0 <= begin < end <= len(paragraphs)):
            raise ValueError(f"无效区间 {begin}..{end}")
        v = bisect_right(starts, begin) - 1
        if end > volumes[v][2]:
            raise ValueError(f"条目跨卷 P{begin+1}")
        return v

    seen, slots = set(), set()
    for mansion, number, label, hits in book["degrees"]:
        if not label.startswith(mansion) or not hits or (mansion, number) in slots:
            raise ValueError(f"空缺或重复的度位 {label}")
        slots.add((mansion, number))
        prev = 0
        for volume, begin, end in hits:
            if (span(begin, end) != volume or not prev < volume <= 48 or volume < 5
                    or begin in seen or paragraphs[begin][0] != "degree"):
                raise ValueError(f"逐度图说索引有误 {label} / P{begin+1}")
            prev = volume
            seen.add(begin)
    if len(slots) != 360 or len({m for m, _ in slots}) != 28:
        raise ValueError("宿度应覆盖二十八宿和三百六十个度位")
    if seen != {i for i, (kind, _) in enumerate(paragraphs) if kind == "degree"}:
        raise ValueError("有逐度图说未收录")
    prev = -1
    for begin, end, label in book["poems"]:
        v = span(begin, end)
        if not label or begin < prev or v not in (3, 4, *range(49, 60)):
            raise ValueError(f"诗诀索引有误 P{begin+1}")
        prev = end
    for label, refs in book["stars"].items():
        prev = -1
        for role, begin, end, word in refs:
            span(begin, end)
            if (begin <= prev or role not in {"title", "mention", "poem", "degree", "group", "figure", "related"}
                    or not word or not any(word in txt for _, txt in paragraphs[begin:end])):
                raise ValueError(f"星官引文有误 {label} / P{begin+1}")
            prev = begin
    names = book["names"]
    if names.get("土司空") != names.get("土司空(奎宿)") or names["土司空"] == names["土司空(轸宿)"]:
        raise ValueError("土司空应按奎宿、轸宿分别关联")
    if not all(isinstance(x, str) and x for x in names.values()):
        raise ValueError("星官检索名缺失")
    if not set(book["stars"]).issubset(set(names.values())):
        raise ValueError("存在无法由星表名称检索的条目")
    charts = [s.splitlines() for kind, s in paragraphs if kind == "diagram"]
    if (len(charts) != 9 or len({rows[0] for rows in charts}) != 9
            or any(not cell.strip() for rows in charts for cell in rows)):
        raise ValueError("请核对九幅三垣主事图及各格名目")


def validate(name, data):
    required = {
        "library": {"format", "volumes", "paragraphs", "degrees", "poems", "names", "stars"},
        "atlases": {"catalogues", "aliases"},
    }
    if name in required:
        if not isinstance(data, dict) or not required[name].issubset(data):
            raise ValueError(f"Missing required keys in {name}")
    elif not isinstance(data, list) or not data:
        raise ValueError(f"Invalid list for {name}")
    if name == "atlases":
        for key in ("naoc", "song", "qing"):
            table = data["catalogues"][key]
            if len(table["stars"]) != len(table["mag"]):
                raise ValueError(f"Check the magnitude count in {key}")
            for label, _, _, lines, _ in table["groups"]:
                if any(not 0 <= i < len(table["stars"]) for row in lines for i in row):
                    raise ValueError(f"Invalid star index in {key} / {label}")
    if name == "library":
        validate_library(data)


def main():
    parser = argparse.ArgumentParser(description="拆分、检查或压缩天命星盘数据")
    parser.add_argument("mode", choices=("unpack", "check", "pack"))
    parser.add_argument("--directory", type=Path, default=ROOT / "editable")
    parser.add_argument("--only", choices=NAMES)
    args = parser.parse_args()
    jobs = []
    for name in (args.only,) if args.only else NAMES:
        script = WEB / "data" / (name + ".js")
        text = args.directory / (name + ".json")
        if args.mode == "pack":
            data = json.loads(text.read_text(encoding="utf-8"))
        else:
            data = decode(name, script.read_text(encoding="utf-8"))
        validate(name, data)
        compressed = encode(name, data)
        if decode(name, compressed) != data:
            raise RuntimeError(f"Round-trip mismatch in {name}")
        if args.mode == "pack":
            jobs.append((script, compressed))
        elif args.mode == "unpack":
            if text.exists():
                raise FileExistsError(f"{text} 已存在，请另选目录或先移走已有文件")
            jobs.append((text, json.dumps(data, ensure_ascii=False, indent=2) + "\n"))
        print("OK", name)
    for path, content in jobs:
        path.parent.mkdir(parents=True, exist_ok=True)
        temp = path.with_suffix(path.suffix + ".tmp")
        temp.write_text(content, encoding="utf-8")
        temp.replace(path)


if __name__ == "__main__":
    main()

