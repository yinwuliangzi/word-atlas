from __future__ import annotations

import json
import shutil
from pathlib import Path

ROOT = Path(r"D:\deepseek_work\word-atlas")
PUBLIC = ROOT / "public"
DOCS = ROOT / "docs"
DATA = ROOT / "data"


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def main():
    DOCS.mkdir(exist_ok=True)
    (DOCS / "data").mkdir(exist_ok=True)
    (DOCS / "docs").mkdir(exist_ok=True)

    # ---------- homepage ----------
    index = (PUBLIC / "index.html").read_text(encoding="utf-8")
    index = index.replace('href="/styles.css"', 'href="./styles.css"')
    index = index.replace(
        '<link rel="stylesheet" href="./styles.css">',
        '<link rel="stylesheet" href="./styles.css">\n  <link rel="stylesheet" href="./static.css">',
    )
    index = index.replace('href="/exam"', 'href="./exam.html"')
    index = index.replace('href="/"', 'href="./"')
    index = index.replace(
        '<script src="/app.js" type="module"></script>',
        '<script src="./static-api.js"></script>\n  <script src="./app.js" type="module"></script>',
    )
    write(DOCS / "index.html", index)
    shutil.copy2(PUBLIC / "styles.css", DOCS / "styles.css")
    shutil.copy2(PUBLIC / "app.js", DOCS / "app.js")
    shutil.copy2(PUBLIC / "static-api.js", DOCS / "static-api.js")

    write(DOCS / "static.css", """
/* GitHub Pages static build: no accounts, no model generation UI. */
#accountBtn, #methodBtn, #settingsBtn, #searchMode { display: none !important; }
#modeNote { color: var(--faint); }
""".lstrip())

    # ---------- exam page ----------
    exam = (PUBLIC / "exam.html").read_text(encoding="utf-8")
    exam = exam.replace('href="/styles.css"', 'href="./styles.css"')
    exam = exam.replace('href="/exam.css"', 'href="./exam.css"')
    exam = exam.replace('href="/exam"', 'href="./exam.html"')
    exam = exam.replace('href="/#search"', 'href="./#search"')
    exam = exam.replace('href="/#study"', 'href="./#study"')
    exam = exam.replace('href="/"', 'href="./"')
    exam = exam.replace('href="/docs/', 'href="./docs/')
    exam = exam.replace('src="/exam.js"', 'src="./exam.js"')
    write(DOCS / "exam.html", exam)
    shutil.copy2(PUBLIC / "exam.css", DOCS / "exam.css")

    exam_js = (PUBLIC / "exam.js").read_text(encoding="utf-8")
    exam_js = exam_js.replace('fetch("/data/cet4-2024-06.json")', 'fetch("./data/cet4-2024-06.json")')
    write(DOCS / "exam.js", exam_js)

    # ---------- data ----------
    words = json.loads((DATA / "words.json").read_text(encoding="utf-8"))
    by_scope = {}
    by_word = {}
    for item in words["words"]:
        by_scope.setdefault(item["scope"], []).append(item)
        by_word.setdefault(item["word"].lower(), []).append(item)

    def slim(item):
        return {
            "word": item["word"],
            "scope": item["scope"],
            "pos": item.get("pos", []),
            "brief": item.get("meaning") or item.get("brief") or "",
            "phon": item.get("phon", ""),
            "en": item.get("en", ""),
            "zh": item.get("zh", ""),
            "syn": item.get("syn", ""),
            "root": item.get("root", ""),
            "topic": item.get("topic", ""),
        }

    scopes = []
    for scope in words["scopes"]:
        sid = scope["id"]
        featured = []
        for word in scope.get("featured", []):
            info = next((x for x in by_word.get(word.lower(), []) if x["scope"] == sid), None)
            if info:
                featured.append({
                    "word": info["word"],
                    "scope": sid,
                    "brief": info.get("meaning") or info.get("brief") or "",
                    "pos": info.get("pos", []),
                })
        scopes.append({**scope, "count": len(by_scope.get(sid, [])), "featured": featured})
        write(DOCS / "data" / f"{sid}.json", json.dumps([slim(x) for x in by_scope.get(sid, [])], ensure_ascii=False, separators=(",", ":")))

    write(DOCS / "data" / "index.json", json.dumps({"scopes": scopes, "total": len(words["words"])}, ensure_ascii=False, separators=(",", ":")))
    shutil.copy2(PUBLIC / "data" / "cet4-2024-06.json", DOCS / "data" / "cet4-2024-06.json")
    old_words = DOCS / "data" / "words.json"
    if old_words.exists():
        old_words.unlink()

    full_index = {}
    chunks = {}
    full_dir = DOCS / "data" / "full"
    if full_dir.exists():
        shutil.rmtree(full_dir)
    for path in sorted((DATA / "cache").glob("*.json")):
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            continue
        entry = payload.get("entry") or {}
        if not entry:
            continue
        scope = entry.get("scope") or path.stem.split("__", 1)[0]
        word = entry.get("word") or path.stem.split("__", 1)[1]
        safe = word.lower().replace("/", "_").replace("\\", "_")
        prefix = "".join(ch if ch.isalnum() else "_" for ch in safe[:2]).strip("_") or "_"
        rel = f"full/{scope}/{prefix}.json"
        chunks.setdefault(rel, {})[f"{scope}__{safe}"] = payload
        full_index[f"{scope}__{safe}"] = rel

    write(DOCS / "data" / "full" / "index.json", json.dumps(full_index, ensure_ascii=False, separators=(",", ":")))
    for rel, chunk in chunks.items():
        write(DOCS / "data" / rel, json.dumps(chunk, ensure_ascii=False, separators=(",", ":")))
    old_full = DOCS / "data" / "full-entries.json"
    if old_full.exists():
        old_full.unlink()

    # ---------- PDFs ----------
    for name in ("cet4-2024-06.pdf", "cet4-2024-06-careful.pdf"):
        src = PUBLIC / "docs" / name
        if src.exists():
            shutil.copy2(src, DOCS / "docs" / name)

    write(DOCS / ".nojekyll", "")
    print("built", DOCS)
    print("index", (DOCS / "data" / "index.json").stat().st_size)
    print("c4", (DOCS / "data" / "c4.json").stat().st_size)
    print("full entries", len(full_index), "chunks", len(chunks))
    print("exam", (DOCS / "exam.html").stat().st_size)


if __name__ == "__main__":
    main()
