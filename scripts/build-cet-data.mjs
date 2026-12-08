import fs from "node:fs";
import path from "node:path";

const SOURCE = process.env.CET_SOURCE || "C:/Users/xuxiaoyang/Desktop/四六级离线学习.html";
const OUT = path.resolve("data/words.json");

const POS_MAP = {
  v: ["动词"],
  vt: ["动词"],
  vi: ["动词"],
  n: ["名词"],
  "n.": ["名词"],
  adj: ["形容词"],
  adv: ["副词"],
  "v./n.": ["动词", "名词"],
  "adj./adv.": ["形容词", "副词"],
};
const KEEP_POS = new Set(Object.keys(POS_MAP));

const FEATURED = {
  c4: ["thrive", "flourish", "infer", "abandon"],
  c6: ["derive", "contemplate", "speculate", "abundance"],
};

function extractVocab(html) {
  const start = html.indexOf("const VOCAB = ");
  const end = html.indexOf("const QUIZ", start);
  if (start === -1 || end === -1) throw new Error("找不到 VOCAB 数据");
  const raw = html.slice(start + "const VOCAB = ".length, end).trim().replace(/;$/, "");
  return JSON.parse(raw);
}

function cleanMeaning(meaning) {
  return String(meaning || "")
    .replace(/^[a-zA-Z./]+\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildScope(entries, scopeId) {
  const seen = new Set();
  const words = [];
  for (const item of entries) {
    const word = String(item.word || "").trim().toLowerCase();
    if (!word || seen.has(word)) continue;
    if (!KEEP_POS.has(String(item.pos || "").trim())) continue;
    const pos = POS_MAP[String(item.pos).trim()] || [];
    if (!pos.length) continue;
    const meaning = cleanMeaning(item.meaning);
    if (!meaning) continue;
    seen.add(word);
    words.push({
      word,
      scope: scopeId,
      pos,
      posLabel: pos.join(" / "),
      brief: meaning.slice(0, 72),
      meaning,
      phon: item.phon || "",
      en: item.en || "",
      zh: item.zh || "",
      syn: item.syn || "",
      root: item.root || "",
      topic: item.topic || "",
    });
  }
  return words;
}

const html = fs.readFileSync(SOURCE, "utf8");
const vocab = extractVocab(html);
const c4 = buildScope(vocab.c4 || [], "c4");
const c6 = buildScope(vocab.c6 || [], "c6");

const scopes = [
  { id: "c4", name: "四级核心词", description: "CET-4 核心词汇，含音标、释义、例句、同义、词根" },
  { id: "c6", name: "六级核心词", description: "CET-6 核心词汇，含四级基础词与六级扩展词" },
].map((s) => ({
  ...s,
  count: s.id === "c4" ? c4.length : c6.length,
  featured: FEATURED[s.id] || [],
}));

const phrasesPath = path.resolve("data/phrases.json");
let phrases = { scopes: [], words: [] };
if (fs.existsSync(phrasesPath)) {
  phrases = JSON.parse(fs.readFileSync(phrasesPath, "utf8"));
}

const out = {
  source: "四六级离线学习.html · VOCAB.c4 / VOCAB.c6 + 四级真题词组 PDF",
  scopes: [...scopes, ...(phrases.scopes || [])],
  words: [...c4, ...c6, ...(phrases.words || [])],
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2), "utf8");
console.log(`source=${SOURCE}`);
console.log(`c4=${c4.length} c6=${c6.length} phrases=${phrases.words?.length || 0} total=${out.words.length}`);
console.log(`out=${OUT} size=${(fs.statSync(OUT).size / 1024 / 1024).toFixed(2)} MB`);
