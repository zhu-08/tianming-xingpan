# 天命星盘 · 个人非商用许可 1.0 · 未经书面授权禁止直接照搬、换皮发布和商用。详见 LICENSE。
"""将网页书库导成 SQLite。卷号从 0 开始，段号从 1 开始，起止段号都含在内。"""
import argparse
import shutil
import sqlite3
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from data import ROOT, WEB, decode, validate


SCHEMA = """
PRAGMA user_version = 2;
PRAGMA foreign_keys = ON;
CREATE TABLE volume (
    id INTEGER PRIMARY KEY, title TEXT NOT NULL,
    first_p INTEGER NOT NULL, last_p INTEGER NOT NULL, CHECK (first_p <= last_p)
);
CREATE TABLE paragraph (
    id INTEGER PRIMARY KEY, volume_id INTEGER NOT NULL REFERENCES volume(id),
    kind TEXT NOT NULL, text TEXT NOT NULL CHECK(length(text)>0)
);
CREATE INDEX volume_order ON paragraph(volume_id, id);
CREATE TABLE degree (
    id INTEGER PRIMARY KEY, mansion TEXT NOT NULL, number INTEGER NOT NULL,
    label TEXT NOT NULL UNIQUE, UNIQUE(mansion,number)
);
CREATE TABLE explanation (
    degree_id INTEGER NOT NULL REFERENCES degree(id),
    volume_id INTEGER NOT NULL REFERENCES volume(id),
    first_p INTEGER NOT NULL REFERENCES paragraph(id), last_p INTEGER NOT NULL REFERENCES paragraph(id),
    PRIMARY KEY(degree_id,volume_id), CHECK(first_p<=last_p)
);
CREATE TABLE poem (
    id INTEGER PRIMARY KEY, title TEXT NOT NULL,
    first_p INTEGER NOT NULL REFERENCES paragraph(id), last_p INTEGER NOT NULL REFERENCES paragraph(id),
    CHECK(first_p<=last_p)
);
CREATE TABLE chart (
    paragraph_id INTEGER PRIMARY KEY REFERENCES paragraph(id), title TEXT NOT NULL
);
CREATE TABLE chart_cell (
    paragraph_id INTEGER NOT NULL REFERENCES chart(paragraph_id),
    position INTEGER NOT NULL CHECK(position BETWEEN 1 AND 12),
    names TEXT NOT NULL, PRIMARY KEY(paragraph_id,position)
);
CREATE TABLE asterism (name TEXT PRIMARY KEY NOT NULL);
CREATE TABLE atlas_name (
    display_name TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL REFERENCES asterism(name)
);
CREATE TABLE reference (
    name TEXT NOT NULL REFERENCES asterism(name), kind TEXT NOT NULL,
    first_p INTEGER NOT NULL REFERENCES paragraph(id), last_p INTEGER NOT NULL REFERENCES paragraph(id),
    term TEXT NOT NULL, PRIMARY KEY(name,first_p), CHECK(first_p<=last_p)
);
CREATE INDEX reference_order ON reference(first_p, last_p);
CREATE VIEW passage AS
    SELECT 'P' || p.id AS locator, v.title AS volume, p.kind, p.text
    FROM paragraph p JOIN volume v ON v.id=p.volume_id;
CREATE VIEW star_index AS
    SELECT a.display_name, r.name, r.kind, r.term, p.volume_id, r.first_p, r.last_p
    FROM atlas_name a JOIN reference r ON r.name=a.name JOIN paragraph p ON p.id=r.first_p;
"""


def write_db(db, book):
    db.executescript(SCHEMA)
    ps = book["paragraphs"]
    for v, (title, start, end) in enumerate(book["volumes"]):
        db.execute("INSERT INTO volume VALUES (?,?,?,?)", (v, title, start+1, end))
        db.executemany("INSERT INTO paragraph VALUES (?,?,?,?)",
                       ((i+1, v, *ps[i]) for i in range(start, end)))
    for i, (kind, text) in enumerate(ps, 1):
        if kind == "diagram":
            title, *cells = text.splitlines()
            db.execute("INSERT INTO chart VALUES (?,?)", (i, title))
            db.executemany("INSERT INTO chart_cell VALUES (?,?,?)",
                           ((i, n, c) for n, c in enumerate(cells, 1)))
    for i, (m, n, label, rows) in enumerate(book["degrees"], 1):
        db.execute("INSERT INTO degree VALUES (?,?,?,?)", (i, m, n, label))
        db.executemany("INSERT INTO explanation VALUES (?,?,?,?)",
                       ((i, v, a+1, b) for v, a, b in rows))
    db.executemany("INSERT INTO poem VALUES (?,?,?,?)",
                   ((i, title, a+1, b) for i, (a, b, title) in enumerate(book["poems"], 1)))
    names = book["names"]
    db.executemany("INSERT INTO asterism VALUES (?)", ((k,) for k in sorted(set(names.values()))))
    db.executemany("INSERT INTO atlas_name VALUES (?,?)", names.items())
    db.executemany("INSERT INTO reference VALUES (?,?,?,?,?)",
                   ((name, role, a+1, b, word)
                    for name, refs in book["stars"].items() for role, a, b, word in refs))
    db.commit()
    if db.execute("PRAGMA foreign_key_check").fetchone() or db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise RuntimeError("数据完整性检查失败")
    for i, (key, kind, text) in enumerate(db.execute("SELECT id,kind,text FROM paragraph ORDER BY id")):
        if i+1 != key or [kind, text] != ps[i]:
            raise RuntimeError(f"段落回读不一致 P{key}")
    if db.execute("SELECT count(*) FROM paragraph").fetchone()[0] != len(ps):
        raise RuntimeError("段落总数不一致")


def export(path):
    if path.exists():
        raise FileExistsError(f"{path} 已存在，请改用新的文件名")
    book = decode("library", (WEB / "data/library.js").read_text(encoding="utf-8"))
    validate("library", book)
    path.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=path.parent) as folder:
        tmp = Path(folder) / "book.sqlite3"
        with closing(sqlite3.connect(tmp)) as db:
            write_db(db, book)
        # 独占创建，避免覆盖同名文件，兼容不支持硬链接的磁盘。
        with tmp.open("rb") as source, path.open("xb") as output:
            shutil.copyfileobj(source, output)
    print(path, len(book["paragraphs"]), "段")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="将词林导出为独立的 SQLite 数据库")
    parser.add_argument("-o", "--output", type=Path, default=ROOT / "词林.sqlite3")
    export(parser.parse_args().output)

