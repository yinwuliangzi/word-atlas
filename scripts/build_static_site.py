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
#accountBtn, #methodBtn, #searchMode { display: none !important; }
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
    shutil.copy2(DATA / "words.json", DOCS / "data" / "words.json")
    shutil.copy2(PUBLIC / "data" / "cet4-2024-06.json", DOCS / "data" / "cet4-2024-06.json")

    full = {}
    for path in sorted((DATA / "cache").glob("*.json")):
        try:
            full[path.stem] = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            pass
    write(DOCS / "data" / "full-entries.json", json.dumps(full, ensure_ascii=False, indent=2))

    # ---------- PDFs ----------
    for name in ("cet4-2024-06.pdf", "cet4-2024-06-careful.pdf"):
        src = PUBLIC / "docs" / name
        if src.exists():
            shutil.copy2(src, DOCS / "docs" / name)

    write(DOCS / ".nojekyll", "")
    print("built", DOCS)
    print("words", (DOCS / "data" / "words.json").stat().st_size)
    print("full entries", len(full))
    print("exam", (DOCS / "exam.html").stat().st_size)


if __name__ == "__main__":
    main()
