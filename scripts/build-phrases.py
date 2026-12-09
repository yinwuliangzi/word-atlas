"""Parse CET-4 phrase PDFs into data/phrases.json.

Source:
  D:\\BaiduNetdiskDownload\\四级真题词组\\真题核心词组768.pdf
  D:\\BaiduNetdiskDownload\\四级真题词组\\真题拓展词组769.pdf
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "phrases.json"

SOURCES = [
    {
        "id": "c4-core-phrases",
        "name": "四级真题·核心",
        "description": "四级真题核心词组 768 条（含语义、搭配、语域标签）",
        "path": Path(r"D:\BaiduNetdiskDownload\四级真题词组\真题核心词组768.pdf"),
        "featured": ["in the absence of", "take effect", "at the expense of", "come into being"],
    },
    {
        "id": "c4-ext-phrases",
        "name": "四级真题·拓展",
        "description": "四级真题拓展词组 768 条（含语义、搭配、语域标签）",
        "path": Path(r"D:\BaiduNetdiskDownload\四级真题词组\真题拓展词组769.pdf"),
        "featured": ["in advance", "with regard to", "keep pace with", "in particular"],
    },
]


def parse_numbered_blocks(text: str) -> dict[int, str]:
    """Parse lines like '12 some text' and join continuation lines."""
    items: dict[int, str] = {}
    current = None
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        m = re.match(r"^(\d+)\s*(.*)$", line)
        if m:
            current = int(m.group(1))
            items[current] = m.group(2).strip()
        elif current is not None:
            items[current] = (items[current] + " " + line).strip()
    return items


def parse_pdf(path: Path) -> list[dict]:
    reader = PdfReader(str(path))
    words: dict[int, str] = {}
    meanings: dict[int, str] = {}
    for page in reader.pages:
        text = page.extract_text() or ""
        parts = text.split("Word Meaning")
        if len(parts) < 3:
            continue
        left = parse_numbered_blocks(parts[1])
        right = parse_numbered_blocks(parts[2])
        for num, phrase in left.items():
            phrase = phrase.strip()
            if not phrase:
                continue
            # Some header/footer lines can start with a number; keep only likely phrases.
            if len(phrase) > 80 or re.search(r"共\s*\d+\s*词", phrase):
                continue
            words[num] = phrase
        for num, meaning in right.items():
            meaning = meaning.strip()
            if not meaning:
                continue
            # The last item on each page picks up the PDF footer:
            # "锵锵锵 ... 的词表 ... 共 768 词 1/39 页 ..." — trim it instead
            # of dropping the meaning.
            meaning = re.split(r"锵锵锵|的词表|·未学习|共\s*\d+\s*词|第\s*\d+\s*页", meaning)[0].strip()
            if not meaning:
                continue
            meanings[num] = meaning
    result = []
    for num in sorted(words):
        phrase = words[num]
        meaning = meanings.get(num, "")
        result.append({
            "word": phrase.lower(),
            "pos": ["短语"],
            "posLabel": "短语",
            "brief": meaning[:76],
            "meaning": meaning,
            "phon": "",
            "en": "",
            "zh": "",
            "syn": "",
            "root": "",
            "topic": "四级真题词组",
        })
    return result


def main() -> None:
    scopes = []
    all_words = []
    for src in SOURCES:
        if not src["path"].exists():
            raise SystemExit(f"找不到 PDF：{src['path']}")
        words = parse_pdf(src["path"])
        for w in words:
            w["scope"] = src["id"]
        scopes.append({
            "id": src["id"],
            "name": src["name"],
            "description": src["description"],
            "count": len(words),
            "featured": src["featured"],
        })
        all_words.extend(words)
        print(f"{src['id']}: {len(words)} phrases")
    OUT.write_text(json.dumps({"scopes": scopes, "words": all_words}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size / 1024 / 1024:.2f} MB)")


if __name__ == "__main__":
    main()
