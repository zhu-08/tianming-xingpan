# 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。
"""Convert compact data scripts to editable UTF-8 JSON and back without evaluating code."""
import argparse
import json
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


def validate(name, data):
    required = {
        "library": {"index", "poems", "volumes", "entries", "degrees"},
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
        links = data["index"]["lodgeBook"]
        for mansion, objects in links["byMansion"].items():
            for label, references in objects.items():
                for degree, offset, volume, section in references:
                    target = data["entries"][mansion][degree][offset]
                    if target["title"] != links["sets"][section] or target["volume"] != volume:
                        raise ValueError(f"Check {mansion} / {degree} / {label}")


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

