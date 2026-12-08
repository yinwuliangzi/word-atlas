export const POS_VALUES = ["动词", "名词", "形容词", "副词", "短语"];
export const SCHEMA_VALUES = ["容器", "路径", "力动态", "其他"];
export const CLASS_VALUES = ["过程性关系", "非过程性关系", "参照点依赖型关系"];
export const CONFIDENCE_VALUES = ["高", "中", "低", "存疑"];
export const NEIGHBOR_DIMENSIONS = ["核心图式", "力的方向", "边界角色", "终点状态", "隐含预设"];

export const ENTRY_KEYS = [
  "word", "ipa", "coreMeaning", "pos", "schemas", "category",
  "sourceLanguage", "deepestStratum", "root", "grammaticalClass", "confidence",
  "definition", "formula", "sections", "review"
];

export const SECTION_KEYS = [
  "schema", "cognitive", "neighbors", "categoryCut", "presuppositions",
  "posHistory", "morphology", "confusables", "collocations", "memoryHooks", "etymology"
];

export const COLLOCATION_KEYS = [
  "prepositions", "verbs", "nouns", "adjectives", "negation", "phrases", "register"
];

const schemaSkeleton = `{
  "word": "英文单词",
  "ipa": "/音标/",
  "coreMeaning": "一句话中文核心义，不超过 30 字",
  "pos": ["动词"],
  "schemas": ["路径", "力动态"],
  "category": "底层范畴",
  "sourceLanguage": "直接来源语言",
  "deepestStratum": "最深可考地层",
  "root": "词根形式，无则写 无，不确定写 存疑",
  "grammaticalClass": "过程性关系",
  "confidence": "高 | 中 | 低 | 存疑",
  "definition": "最精炼定义，一句话",
  "formula": "一行公式，用 × → 等符号",
  "sections": {
    "schema": {
      "prediction": "核心图式预判",
      "path": { "start": "起点", "through": "穿越点", "end": "终点" },
      "force": "力的方向",
      "boundary": "边界角色",
      "naturalization": "归化，或不适用"
    },
    "cognitive": {
      "class": "认知语法级类",
      "referencePoint": "是否参照点依赖；若是，与谁对比锚定",
      "reasoning": "判定理由"
    },
    "neighbors": {
      "words": ["邻近词1", "邻近词2"],
      "rows": [
        { "dimension": "核心图式", "values": ["目标词", "邻近词1", "邻近词2"] },
        { "dimension": "力的方向", "values": ["", "", ""] },
        { "dimension": "边界角色", "values": ["", "", ""] },
        { "dimension": "终点状态", "values": ["", "", ""] },
        { "dimension": "隐含预设", "values": ["", "", ""] }
      ]
    },
    "categoryCut": {
      "base": "底层范畴",
      "elements": [
        { "label": "闭合参照系", "text": "" },
        { "label": "正负偏离", "text": "" },
        { "label": "是否系统性", "text": "" }
      ],
      "cuts": [
        { "vs": "邻近范畴", "difference": "差异" }
      ]
    },
    "presuppositions": {
      "valueJudgment": "价值判断",
      "boundaryControl": "边界管控权"
    },
    "posHistory": {
      "rows": [
        { "period": "时期", "form": "词形", "pos": "词性", "transitivity": "及物性", "meaning": "核心义", "note": "备注" }
      ],
      "nominalization": "名词化结论",
      "adjectivization": "形容词化结论",
      "gerund": "动名词化结论",
      "summary": "总表一句话"
    },
    "morphology": {
      "inflections": [
        { "form": "形式", "function": "语法功能", "example": "例句", "note": "备注" }
      ],
      "derivations1": [
        { "word": "派生词", "pos": "词性", "formation": "构词", "meaning": "语义", "note": "备注" }
      ],
      "derivations2": [
        { "word": "派生词", "pos": "词性", "formation": "构词", "meaning": "语义", "note": "备注" }
      ],
      "cognates": [
        { "word": "同源/同根词", "language": "语言", "relation": "同源 | 同根", "semantic": "语义", "note": "备注" }
      ],
      "compounds": [
        { "form": "形式", "structure": "结构", "meaning": "语义", "example": "例句", "note": "备注" }
      ],
      "tree": "graph TD\\n  A[祖语形式] --> B[中间形式]\\n  B --> C[目标词]"
    },
    "confusables": {
      "usage": [
        { "word": "易混词", "contrast": "语义对比", "register": "语域", "collocation": "搭配", "connotation": "情感色彩", "note": "备注" }
      ],
      "misuse": [
        { "type": "类型", "wrong": "误用", "right": "正确", "note": "说明" }
      ]
    },
    "collocations": {
      "prepositions": [{ "structure": "结构", "meaning": "语义", "example": "例句", "register": "语域", "frequency": "频率", "note": "备注" }],
      "verbs": [{ "structure": "结构", "meaning": "语义", "example": "例句", "register": "语域", "frequency": "频率", "note": "备注" }],
      "nouns": [{ "structure": "结构", "meaning": "语义", "example": "例句", "register": "语域", "frequency": "频率", "note": "备注" }],
      "adjectives": [{ "structure": "结构", "meaning": "语义", "example": "例句", "register": "语域", "frequency": "频率", "note": "备注" }],
      "negation": [{ "structure": "结构", "meaning": "语义", "example": "例句", "register": "语域", "frequency": "频率", "note": "备注" }],
      "phrases": [{ "structure": "结构", "meaning": "语义", "example": "例句", "register": "语域", "frequency": "频率", "note": "备注" }],
      "register": [{ "register": "语域", "context": "典型语境", "example": "例句", "note": "备注" }]
    },
    "memoryHooks": [
      { "type": "形象 | 词源 | 搭配 | 同源 | 拼写 | 语域 | 医学 | 经济 | 生态", "hook": "钩子", "note": "说明" }
    ],
    "etymology": {
      "firstAttestation": "首见世纪",
      "modernMeaning": "现代核心义",
      "synchronic": "共时构词拆解",
      "diachronic": "历时构词拆解",
      "directSource": "直接来源",
      "deeperRoot": "更深词根",
      "borrowing": "借词背景",
      "timeline": [
        { "period": "世纪", "form": "形式", "change": "义项/用法变化" }
      ],
      "familyNarrative": "同根词家族叙事，不列清单",
      "writingNotes": "写作应用：选词与表达效果；误用见区块 8，搭配见区块 9",
      "uncertainties": "存疑与待考，没有写 无",
      "sources": [
        { "title": "来源标题", "url": "https://..." }
      ]
    }
  },
  "review": {
    "unverified": ["没有把握、需要人工复核的结论"],
    "warnings": ["生成时发现的风险"]
  }
}`;

export function systemPrompt() {
  return `你是“词源解剖室”的研究助理。你要对一个给定英文单词做“认知语义 × 词源考古”的结构化解剖。

必须遵守：
1. 只输出一个 JSON 对象，不要 Markdown、不要代码围栏、不要解释文字。
2. 全部字段按给定结构输出；不确定写“存疑”，不适用写“不适用”，没有写“无”。不要留空。
3. 不得编造词源、首见世纪、例句、搭配、语料频率或参考来源。无法核实的结论必须放进 review.unverified。
4. 词源部分至少给 1 个可复查来源；优先 Wiktionary、Etymonline、OED 或同行评议论文。给 title + url。
5. 邻近词只能从 allowedNeighbors 里选 2–3 个；没有合适的就写空数组，并在 rows 里保留 5 个维度、values 只含目标词。
6. 区分事实与推断：文本里凡属归纳或推测，前面写“推断：”。
7. 不输出 42 项检查表；只在 review 里列 unverified 和 warnings。
8. 输出中文；英文术语、词形、例句保留英文。
9. JSON 字符串内部不要有未转义换行；需要换行时用 \\n。
10. 每个字段都要有信息量，不要用“同上”“略”“待补”。

结构必须严格匹配下面这个 skeleton（键名、层级、数组结构都不要改）：
${schemaSkeleton}`;
}

export function userPrompt({ word, scopeName, brief, pos, allowedNeighbors, seed = null }) {
  const neighborText = allowedNeighbors.length
    ? allowedNeighbors.map((n) => `${n.word}（${n.brief}）`).join("、")
    : "无";
  const seedText = seed
    ? `\n词表原条目（只作参考，仍需核验；不要把原条目的释义直接当结论）：
- 音标: ${seed.phon || "无"}
- 词性: ${Array.isArray(seed.pos) ? seed.pos.join(" / ") : seed.pos || "无"}
- 释义: ${seed.meaning || brief || "无"}
- 例句: ${seed.en || "无"}${seed.zh ? `（${seed.zh}）` : ""}
- 同义: ${seed.syn || "无"}
- 词根提示: ${seed.root || "无"}
- 主题: ${seed.topic || "无"}\n`
    : "";
  return `请解剖这个单词：

word: ${word}
scope: ${scopeName}
词表提示: ${brief || "无"}
词性提示: ${pos || "无"}
allowedNeighbors: ${neighborText}
${seedText}
要求：
- 按 skeleton 输出完整 JSON。
- 邻近词只从 allowedNeighbors 里选 2–3 个。
- 词源来源必须是真实可访问的条目；不确定的来源不要写。
- 如果某个格言式结论没有把握，放进 review.unverified，不要硬写。
- 至少 3 条记忆钩子，至少 2 个时间轴节点（最好 4 个）。
- 区块 9 的 7 张表都要有数组；没有内容写空数组，不要省略键。`;
}

function isObject(v) {
  return v && typeof v === "object" && !Array.isArray(v);
}

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim().length > 0;
}

function isStringArray(v) {
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}

function normalizeClass(value) {
  const s = String(value || "");
  if (s.includes("非过程")) return "非过程性关系";
  if (s.includes("参照点")) return "参照点依赖型关系";
  if (s.includes("过程")) return "过程性关系";
  return s;
}

function normalizePos(value) {
  const raw = Array.isArray(value) ? value : String(value || "").split(/[\/、,，+]/);
  const out = [];
  for (const item of raw) {
    const s = String(item).trim().toLowerCase();
    if (!s) continue;
    if (/^(v|vt|vi|verb|动词)/i.test(s)) out.push("动词");
    else if (/^(n|noun|名词)/i.test(s)) out.push("名词");
    else if (/^(adj|adjective|形容词)/i.test(s)) out.push("形容词");
    else if (/^(adv|adverb|副词)/i.test(s)) out.push("副词");
    else if (/^(phrase|短语)/i.test(s)) out.push("短语");
  }
  return [...new Set(out)];
}

function normalizeSchemas(value) {
  const raw = Array.isArray(value) ? value : String(value || "").split(/[\/、,，+]/);
  const out = [];
  for (const item of raw) {
    const s = String(item).trim();
    if (!s) continue;
    if (s.includes("容器")) out.push("容器");
    else if (s.includes("路径")) out.push("路径");
    else if (s.includes("力动态") || s.includes("力")) out.push("力动态");
    else if (s.includes("复合")) out.push("其他");
    else if (s.includes("其他")) out.push("其他");
  }
  return [...new Set(out)];
}

export function normalizeEntry(entry) {
  if (!isObject(entry)) return entry;
  entry.grammaticalClass = normalizeClass(entry.grammaticalClass);
  if (entry.sections?.cognitive) entry.sections.cognitive.class = normalizeClass(entry.sections.cognitive.class);
  entry.pos = normalizePos(entry.pos);
  entry.schemas = normalizeSchemas(entry.schemas);
  const isPhrase = Array.isArray(entry.pos) && entry.pos.includes("短语");
  if (isPhrase && !CLASS_VALUES.includes(entry.grammaticalClass)) {
    entry.grammaticalClass = "不适用";
    if (entry.sections?.cognitive) entry.sections.cognitive.class = "不适用";
  }
  const conf = String(entry.confidence || "");
  if (conf.includes("高")) entry.confidence = "高";
  else if (conf.includes("中")) entry.confidence = "中";
  else if (conf.includes("低")) entry.confidence = "低";
  else if (conf.includes("存疑")) entry.confidence = "存疑";

  const n = entry.sections?.neighbors;
  if (n) {
    if (typeof n.words === "string") {
      n.words = n.words.split(/[\/、,，]/).map((x) => x.trim()).filter(Boolean);
    }
    if (Array.isArray(n.rows)) {
      for (const row of n.rows) {
        if (typeof row.values === "string") row.values = row.values.split(/[\/、,，]/).map((x) => x.trim());
      }
    }
  }
  return entry;
}

export function validateEntry(entry, expectedWord, allowedNeighbors = []) {
  const errors = [];
  if (!isObject(entry)) return ["顶层不是对象"];

  for (const key of ENTRY_KEYS) {
    if (!(key in entry)) errors.push(`缺少顶层字段 ${key}`);
  }
  if (String(entry.word).toLowerCase() !== expectedWord.toLowerCase()) {
    errors.push(`word 不匹配：${entry.word} != ${expectedWord}`);
  }
  for (const key of ["ipa", "coreMeaning", "category", "sourceLanguage", "deepestStratum", "root", "grammaticalClass", "definition", "formula"]) {
    if (!isNonEmptyString(entry[key])) errors.push(`${key} 不能为空`);
  }
  if (!Array.isArray(entry.pos) || entry.pos.length === 0 || !entry.pos.every((p) => POS_VALUES.includes(p))) {
    errors.push(`pos 必须是 ${POS_VALUES.join("/")} 的非空数组`);
  }
  if (!Array.isArray(entry.schemas) || entry.schemas.length === 0 || !entry.schemas.every((s) => SCHEMA_VALUES.includes(s))) {
    errors.push(`schemas 必须是 ${SCHEMA_VALUES.join("/")} 的非空数组`);
  }
  const isPhrase = Array.isArray(entry.pos) && entry.pos.includes("短语");
  if (!CLASS_VALUES.includes(entry.grammaticalClass) && !(isPhrase && entry.grammaticalClass === "不适用")) {
    errors.push("grammaticalClass 不在允许值内");
  }
  if (!CONFIDENCE_VALUES.includes(entry.confidence)) errors.push("confidence 不在允许值内");

  const s = entry.sections;
  if (!isObject(s)) {
    errors.push("sections 不是对象");
    return errors;
  }
  for (const key of SECTION_KEYS) {
    if (key === "memoryHooks") {
      if (!Array.isArray(s[key])) errors.push(`sections.${key} 必须是数组`);
    } else if (!isObject(s[key])) {
      errors.push(`sections.${key} 必须是对象`);
    }
  }
  if (errors.length) return errors;

  if (!isObject(s.schema) || !isObject(s.schema.path)) errors.push("sections.schema.path 结构错误");
  else {
    for (const k of ["start", "through", "end"]) {
      if (!isNonEmptyString(s.schema.path[k])) errors.push(`sections.schema.path.${k} 不能为空`);
    }
    for (const k of ["prediction", "force", "boundary", "naturalization"]) {
      if (!isNonEmptyString(s.schema[k])) errors.push(`sections.schema.${k} 不能为空`);
    }
  }

  if (!isObject(s.cognitive)) errors.push("sections.cognitive 结构错误");
  else {
    for (const k of ["class", "referencePoint", "reasoning"]) {
      if (!isNonEmptyString(s.cognitive[k])) errors.push(`sections.cognitive.${k} 不能为空`);
    }
  }

  if (!isObject(s.neighbors)) errors.push("sections.neighbors 结构错误");
  else {
    if (!Array.isArray(s.neighbors.words)) errors.push("neighbors.words 不是数组");
    if (!Array.isArray(s.neighbors.rows)) errors.push("neighbors.rows 不是数组");
    else {
      const width = (s.neighbors.words?.length || 0) + 1;
      if (s.neighbors.words?.length && (s.neighbors.words.length < 2 || s.neighbors.words.length > 3)) {
        errors.push("neighbors.words 应为 2–3 个");
      }
      if (allowedNeighbors.length) {
        const allowed = new Set(allowedNeighbors.map((n) => n.word.toLowerCase()));
        for (const w of s.neighbors.words || []) {
          if (!allowed.has(String(w).toLowerCase())) errors.push(`邻近词不在 allowedNeighbors：${w}`);
        }
      }
      if (s.neighbors.rows.length !== NEIGHBOR_DIMENSIONS.length) errors.push("neighbors.rows 必须正好 5 行");
      for (const row of s.neighbors.rows) {
        if (!NEIGHBOR_DIMENSIONS.includes(row.dimension)) errors.push(`neighbors 维度非法：${row.dimension}`);
        if (!Array.isArray(row.values) || row.values.length !== width) errors.push(`neighbors 行 ${row.dimension} 的 values 数量应为 ${width}`);
      }
    }
  }

  if (!isObject(s.categoryCut)) errors.push("sections.categoryCut 结构错误");
  else {
    if (!isNonEmptyString(s.categoryCut.base)) errors.push("categoryCut.base 不能为空");
    if (!Array.isArray(s.categoryCut.elements) || s.categoryCut.elements.length !== 3) errors.push("categoryCut.elements 必须 3 项");
    if (!Array.isArray(s.categoryCut.cuts) || s.categoryCut.cuts.length < 2) errors.push("categoryCut.cuts 至少 2 条");
  }

  if (!isObject(s.presuppositions)) errors.push("sections.presuppositions 结构错误");
  else {
    for (const k of ["valueJudgment", "boundaryControl"]) {
      if (!isNonEmptyString(s.presuppositions[k])) errors.push(`presuppositions.${k} 不能为空`);
    }
  }

  if (!isObject(s.posHistory)) errors.push("sections.posHistory 结构错误");
  else {
    const isPhrase = Array.isArray(entry.pos) && entry.pos.includes("短语");
    const minRows = isPhrase ? 0 : 2;
    if (!Array.isArray(s.posHistory.rows) || s.posHistory.rows.length < minRows) errors.push(`posHistory.rows 至少 ${minRows} 行`);
    for (const k of ["nominalization", "adjectivization", "gerund", "summary"]) {
      if (!isNonEmptyString(s.posHistory[k])) errors.push(`posHistory.${k} 不能为空`);
    }
  }

  if (!isObject(s.morphology)) errors.push("sections.morphology 结构错误");
  else {
    for (const k of ["inflections", "derivations1", "derivations2", "cognates", "compounds"]) {
      if (!Array.isArray(s.morphology[k])) errors.push(`morphology.${k} 不是数组`);
    }
    if (!isNonEmptyString(s.morphology.tree)) errors.push("morphology.tree 不能为空");
  }

  if (!isObject(s.confusables)) errors.push("sections.confusables 结构错误");
  else {
    if (!Array.isArray(s.confusables.usage) || s.confusables.usage.length < 1) errors.push("confusables.usage 至少 1 条");
    if (!Array.isArray(s.confusables.misuse) || s.confusables.misuse.length < 1) errors.push("confusables.misuse 至少 1 条");
  }

  if (!isObject(s.collocations)) errors.push("sections.collocations 结构错误");
  else {
    for (const k of COLLOCATION_KEYS) {
      if (!Array.isArray(s.collocations[k])) errors.push(`collocations.${k} 不是数组`);
    }
  }

  if (!Array.isArray(s.memoryHooks) || s.memoryHooks.length < 3) errors.push("memoryHooks 至少 3 条");

  if (!isObject(s.etymology)) errors.push("sections.etymology 结构错误");
  else {
    for (const k of ["firstAttestation", "modernMeaning", "synchronic", "diachronic", "directSource", "deeperRoot", "borrowing", "familyNarrative", "writingNotes", "uncertainties"]) {
      if (!isNonEmptyString(s.etymology[k])) errors.push(`etymology.${k} 不能为空`);
    }
    if (!Array.isArray(s.etymology.timeline) || s.etymology.timeline.length < 2) errors.push("etymology.timeline 至少 2 条");
    if (!Array.isArray(s.etymology.sources) || s.etymology.sources.length < 1) errors.push("etymology.sources 至少 1 条");
    for (const src of s.etymology.sources || []) {
      if (!isNonEmptyString(src.title) || !isNonEmptyString(src.url)) errors.push("etymology.sources 需要 title + url");
      else if (!/^https?:\/\//i.test(src.url)) errors.push(`来源 URL 非法：${src.url}`);
    }
  }

  if (!isObject(entry.review)) errors.push("review 结构错误");
  else {
    if (!isStringArray(entry.review.unverified)) errors.push("review.unverified 必须是字符串数组");
    if (!isStringArray(entry.review.warnings)) errors.push("review.warnings 必须是字符串数组");
  }

  return errors;
}

export function extractJson(text) {
  if (typeof text !== "string") throw new Error("模型返回为空");
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) throw new Error("模型返回中没有 JSON 对象");
  const candidate = cleaned.slice(first, last + 1);
  return JSON.parse(candidate);
}

export { schemaSkeleton };
