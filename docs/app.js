const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const state = {
  scopes: [],
  featured: [],
  demoMode: true,
  staticMode: false,
  offlineMode: localStorage.getItem("wa:offlineMode") === "1",
  demoWords: [],
  model: "demo",
  total: 0,
  scope: "c4",
  entry: null,
  currentCard: null,
  searchMode: localStorage.getItem("wa:searchMode") || "basic",
  loading: false,
  loadingTimer: null,
  observer: null,
  suggestions: [],
  suggestionIndex: -1,
  searchTimer: null,
  stars: [],
  study: {
    deck: [],
    index: 0,
    revealed: false,
    known: new Set(),
    mode: "all",
    scope: "c4",
    reversed: false,
    bookmarked: false,
    seq: {
      offset: 0,
      total: 0,
      loadedEnd: 0,
      loading: false,
    },
  },
  quiz: {
    questions: [],
    index: 0,
    score: 0,
    answered: false,
    type: "choice",
    scope: "c4",
  },
  auth: {
    user: null,
    tab: "login",
    syncTimer: null,
    syncing: false,
  },
};

const SECTION_DEFS = [
  { key: "schema", num: "01", title: "意象图式解剖", sub: "IMAGE SCHEMA", tag: "BLOCK 01" },
  { key: "cognitive", num: "02", title: "认知语法定位", sub: "COGNITIVE GRAMMAR", tag: "BLOCK 02" },
  { key: "neighbors", num: "03", title: "邻近词认知对比", sub: "NEIGHBOR CONTRAST", tag: "BLOCK 03" },
  { key: "categoryCut", num: "04", title: "范畴切割", sub: "CATEGORY CUT", tag: "BLOCK 04" },
  { key: "presuppositions", num: "05", title: "隐藏预设", sub: "HIDDEN PRESUPPOSITIONS", tag: "BLOCK 05" },
  { key: "posHistory", num: "06", title: "词性变迁", sub: "WORD-CLASS HISTORY", tag: "BLOCK 06" },
  { key: "morphology", num: "07", title: "形态派生与族谱树", sub: "MORPHOLOGY & TREE", tag: "BLOCK 07" },
  { key: "confusables", num: "08", title: "易混词与误用", sub: "CONFUSABLES & MISUSE", tag: "BLOCK 08" },
  { key: "collocations", num: "09", title: "搭配矩阵", sub: "COLLOCATION MATRIX", tag: "BLOCK 09" },
  { key: "memoryHooks", num: "10", title: "记忆钩子", sub: "MEMORY HOOKS", tag: "BLOCK 10" },
  { key: "etymology", num: "11", title: "词源考古", sub: "ETYMOLOGY", tag: "BLOCK 11" },
  { key: "checklist", num: "12", title: "遗漏检查表", sub: "REVIEW CHECKLIST", tag: "BLOCK 12" },
];

const COLLOC_TABS = [
  { key: "prepositions", label: "介词" },
  { key: "verbs", label: "动词" },
  { key: "nouns", label: "名词" },
  { key: "adjectives", label: "形容词 / 副词" },
  { key: "negation", label: "否定 / 疑问 / 被动 / 进行" },
  { key: "phrases", label: "固定短语" },
  { key: "register", label: "语域标签" },
];

const CHECKLIST_GROUPS = [
  {
    title: "A. 属性与元信息（4）",
    items: [
      "标题为单词原形，大小写统一；中文核心义一句话、≤30 字、可独立成立。",
      "词性、核心图式（1–2 个，不含“复合”）、底层范畴、认知语法级类已选，且与正文一致。",
      "直接来源语言、最深可考地层、词根已填；词根格式统一（小写 + 连字符，重构加 *）。",
      "状态、复核状态、生成方式、证据等级已填；邻近/易混词已连或确认无。",
    ],
  },
  {
    title: "B. 区块 0–2｜卡片正面与认知定位（5）",
    items: [
      "区块 0 一句话定义已写，不是词典释义的复制。",
      "区块 0 一行公式已写，符号与正文一致。",
      "区块 1 核心图式预判 + 三阶段路径（起点/穿越点/终点）完整。",
      "区块 1 力的方向 + 边界角色 + 归化已写；空值用 无/存疑/不适用。",
      "区块 2 级类 + 是否参照点依赖 + 判定理由已写；参照点要写“与谁对比锚定”。",
    ],
  },
  {
    title: "C. 区块 3–5｜对比、范畴、预设（5）",
    items: [
      "区块 3 邻近词对比表有 2–3 个词，5 个维度行完整。",
      "区块 4 底层范畴 + 三要素（闭合参照系/正负偏离/是否系统性）已写。",
      "区块 4 与邻近范畴切割至少 2 条“vs X：差异”。",
      "区块 5 价值判断已写。",
      "区块 5 边界管控权已写。",
    ],
  },
  {
    title: "D. 区块 6–7｜词形与家族（8）",
    items: [
      "区块 6 词性变迁表 6 列完整；不适用处写“不适用”。",
      "区块 6 名词化/形容词化/动名词化三项结论 + 总表一句话已写。",
      "区块 7 屈折形式表已写；无/不适用已标注。",
      "区块 7 一级派生表已写。",
      "区块 7 二级派生表已写。",
      "区块 7 同源/同根词表已写，关系类型（同源/同根）标注清楚。",
      "区块 7 复合/短语表已写。",
      "区块 7 族谱树已画，且与表一致；区块 11 没有重画。",
    ],
  },
  {
    title: "E. 区块 8–10｜用法、搭配、记忆（11）",
    items: [
      "区块 8 易混词用法表完整（词/语义对比/语域/搭配/情感色彩）。",
      "区块 8 常见误用表完整（类型/误用/正确/说明）；区块 9、11 没有重复。",
      "区块 9 介词搭配表已写。",
      "区块 9 动词搭配表已写。",
      "区块 9 名词搭配表已写。",
      "区块 9 形容词/副词搭配表已写。",
      "区块 9 否定/疑问/被动/进行体表已写。",
      "区块 9 固定短语表已写。",
      "区块 9 语域标签表已写，字段为 语域/典型语境/例句/备注。",
      "区块 9 前 6 表都有“语域/频率”列；频率口径全表统一。",
      "区块 10 记忆钩子至少 3 类，且不重复 3/8/9 的表；区块 11 没有记忆钩子。",
    ],
  },
  {
    title: "F. 区块 11｜词源考古叙事（6）",
    items: [
      "区块 11 单词/发音/首见世纪 + 现代核心义已写。",
      "区块 11 共时构词 + 历时构词拆解已写。",
      "区块 11 直接来源 + 更深词根 + 借词背景已写。",
      "区块 11 时间轴至少 4 个节点（世纪/形式/义项变化）。",
      "区块 11 同根词家族只写叙事；写作应用只写选词/表达效果（误用→8，搭配→9）。",
      "区块 11 存疑与待考已写（无则“无”）；参考来源可复查（至少 1 个，写具体条目 + 访问日期）。",
    ],
  },
  {
    title: "G. 全局一致性与收尾（3）",
    items: [
      "双向关系正常：A 指向 B 后，B 能显示 A；没有另建反向区块 13。",
      "全文无空白单元格；空值只用 无/存疑/不适用；所有表格字段名与模板一致。",
      "去重与属性一致：易混词只在 3（认知）+ 8（用法）；误用只在 8；同源/同根列表、族谱树只在 7；记忆钩子只在 10；搭配只在 9；区块 11 只叙事；图式无“复合”。",
    ],
  },
];

function esc(value) {
  return String(value ?? "无").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function clean(value) {
  if (value === null || value === undefined) return "无";
  const s = String(value).trim();
  return s || "无";
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `请求失败 (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function setScope(scopeId) {
  if (!state.scopes.some((s) => s.id === scopeId)) return;
  state.scope = scopeId;
  $("#scopeSelect").value = scopeId;
  state.featured = state.scopes.find((s) => s.id === scopeId)?.featured || [];
  hideSuggestions();
  renderQuickWords();
  const studyScope = $("#studyScope");
  if (studyScope && !studyScope.disabled) studyScope.value = scopeId;
  const quizScope = $("#quizScope");
  if (quizScope) quizScope.value = scopeId;
}

function renderScopes() {
  $("#scopeSelect").innerHTML = state.scopes
    .map((s) => `<option value="${esc(s.id)}" title="${esc(s.name)} · ${s.count ?? ""} 词">${esc(s.name)}</option>`)
    .join("");
}

function renderQuickWords() {
  const words = state.demoMode ? state.demoWords : state.featured;
  $("#quickWords").innerHTML = words
    .map((w) => `<button type="button" class="chip-btn" data-word="${esc(w.word)}" data-scope="${esc(w.scope)}">${esc(w.word)}${state.demoMode ? '<span class="mini">示例</span>' : ""}</button>`)
    .join("");
}

function hideSuggestions() {
  state.suggestions = [];
  state.suggestionIndex = -1;
  const el = $("#suggestions");
  if (!el) return;
  el.classList.add("hidden");
  el.innerHTML = "";
  $("#wordInput")?.setAttribute("aria-expanded", "false");
}

function renderSuggestions(items) {
  state.suggestions = items;
  state.suggestionIndex = -1;
  const el = $("#suggestions");
  if (!el) return;
  if (!items.length) {
    el.innerHTML = `<div class="suggestion-empty">当前词表里没有匹配的词</div>`;
    el.classList.remove("hidden");
    return;
  }
  el.innerHTML = items.map((item, i) => `
    <button type="button" class="suggestion" role="option" data-word="${esc(item.word)}" data-scope="${esc(item.scope)}" data-index="${i}">
      <strong>${esc(item.word)}</strong>
      <span>${esc(item.brief)}</span>
      <small>${esc((item.pos || []).join(" / "))}</small>
    </button>`).join("");
  el.classList.remove("hidden");
  $("#wordInput").setAttribute("aria-expanded", "true");
}

async function searchWords(q) {
  const query = String(q || "").trim();
  if (!query) {
    hideSuggestions();
    return;
  }
  try {
    const data = await fetchJson(`/api/search?q=${encodeURIComponent(query)}&scope=${encodeURIComponent(state.scope)}&limit=8`);
    if ($("#wordInput").value.trim() !== query) return;
    renderSuggestions(data.results || []);
  } catch {
    hideSuggestions();
  }
}

function scheduleSearch() {
  clearTimeout(state.searchTimer);
  const q = $("#wordInput").value.trim();
  if (!q) {
    hideSuggestions();
    return;
  }
  state.searchTimer = setTimeout(() => searchWords(q), 180);
}

function renderHistory() {
  const history = loadHistory();
  const row = $("#historyRow");
  if (!history.length) {
    row.classList.add("hidden");
    return;
  }
  row.classList.remove("hidden");
  $("#historyWords").innerHTML = history
    .map((h) => `<button type="button" class="chip-btn" data-word="${esc(h.word)}" data-scope="${esc(h.scope)}">${esc(h.word)}</button>`)
    .join("");
}

function loadHistory() {
  try {
    const list = JSON.parse(localStorage.getItem("wa:history") || "[]");
    return Array.isArray(list) ? list.filter((h) => h && h.word && h.scope).slice(0, 8) : [];
  } catch { return []; }
}

function saveHistory(word, scope) {
  const list = loadHistory().filter((h) => !(h.word === word && h.scope === scope));
  list.unshift({ word, scope, ts: Date.now() });
  localStorage.setItem("wa:history", JSON.stringify(list.slice(0, 8)));
  renderHistory();
}

function updateMode() {
  const pill = $("#modePill");
  const note = $("#modeNote");
  const footer = $("#footerModel");
  if (state.offlineMode && !state.staticMode) {
    pill.classList.remove("live");
    pill.innerHTML = `<i></i><span>离线词库</span>`;
    note.textContent = `离线模式 · ${state.total} 条基础卡 · 不调用模型`;
    footer.textContent = "OFFLINE / 基础卡";
  } else if (state.staticMode) {
    pill.classList.add("live");
    pill.innerHTML = `<i></i><span>离线词库</span>`;
    note.textContent = `静态版 · ${state.total} 条词/词组 · 不调用 API`;
    footer.textContent = "STATIC / CET-4";
  } else if (state.demoMode) {
    pill.classList.remove("live");
    pill.innerHTML = `<i></i><span>演示模式</span>`;
    const names = state.demoWords.map((w) => `<b>${esc(w.word)}</b>`).join(" / ");
    note.innerHTML = `演示模式 · 仅 ${names} 可生成；<button type="button" data-open-method>配置 API</button> 解锁全部 ${state.total} 词。`;
    footer.textContent = `DEMO / ${state.demoWords.length} WORDS`;
  } else {
    pill.classList.add("live");
    pill.innerHTML = `<i></i><span>AI 生成</span>`;
    note.textContent = `AI 生成 · ${state.model} · 结果仅为草稿，来源需人工复核`;
    footer.textContent = `LIVE / ${state.model.toUpperCase()}`;
  }
  $("#wordInput").placeholder = state.demoMode ? state.demoWords.map((w) => w.word).join(" / ") : "输入词表内的单词";
}

function setLoading(word) {
  state.loading = true;
  $("#loading").classList.remove("hidden");
  $("#result").classList.add("hidden");
  $("#staticResult").classList.add("hidden");
  $("#errorPanel").classList.add("hidden");
  $("#emptyState").classList.add("hidden");
  $("#generateBtn").disabled = true;
  $("#loadingTitle").innerHTML = `正在解剖 <em>${esc(word)}</em>`;
  const steps = $$("#loadingSteps span");
  steps.forEach((s) => s.classList.remove("active", "done"));
  steps[0].classList.add("active");
  const notes = [
    "校验词表范围，确认这个词在本次解剖的范围内。",
    "拆解意象图式：路径、力动态、边界与终点。",
    "追溯词源地层：直接来源、更深词根、借词时间轴。",
    "整理搭配、易混词和记忆钩子。",
    "做结构校验：字段、邻近词、来源和表格列数。",
  ];
  let step = 0;
  $("#loadingNote").textContent = notes[0];
  clearInterval(state.loadingTimer);
  state.loadingTimer = setInterval(() => {
    step = Math.min(step + 1, 4);
    steps.forEach((s, i) => {
      s.classList.toggle("active", i === step && step < 4);
      s.classList.toggle("done", i < step);
    });
    $("#loadingNote").textContent = notes[step] || notes[4];
    if (step >= 4) {
      clearInterval(state.loadingTimer);
      state.loadingTimer = null;
    }
  }, 2600);
}

function finishLoading(success) {
  clearInterval(state.loadingTimer);
  state.loadingTimer = null;
  state.loading = false;
  $("#generateBtn").disabled = false;
  if (success) {
    $$("#loadingSteps span").forEach((s) => {
      s.classList.remove("active");
      s.classList.add("done");
    });
  }
  $("#loading").classList.add("hidden");
}

function showError(error) {
  finishLoading(false);
  $("#result").classList.add("hidden");
  $("#staticResult").classList.add("hidden");
  $("#emptyState").classList.add("hidden");
  $("#errorPanel").classList.remove("hidden");
  const data = error.data?.error || {};
  const code = data.code || "UNKNOWN";
  const title = $("#errorTitle");
  const message = $("#errorMessage");
  const actions = $("#errorActions");
  actions.innerHTML = "";

  const addButton = (label, attrs = {}) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ghost-btn";
    btn.textContent = label;
    Object.entries(attrs).forEach(([k, v]) => btn.dataset[k] = v);
    actions.appendChild(btn);
  };

  if (code === "OUT_OF_SCOPE") {
    title.textContent = "这个词不在当前词表里";
    message.textContent = `“${$("#wordInput").value.trim() || "这个词"}” 不在「${state.scopes.find((s) => s.id === state.scope)?.name || ""}」范围内。可以先试一个范围内的词。`;
    (data.suggestions || []).slice(0, 6).forEach((w) => addButton(w, { suggestWord: w }));
  } else if (code === "DEMO_ONLY") {
    title.textContent = "演示模式只开放示例";
    message.textContent = "还没有配置模型 API。先试这几条示例，或打开「方法」查看如何接入真实模型。";
    (data.demoWords || state.demoWords).forEach((item) => {
      const word = typeof item === "string" ? item : item.word;
      addButton(word, { demoWord: word });
    });
    addButton("查看配置方法", { openMethod: "1" });
  } else if (code === "SCOPE_MISMATCH") {
    const correct = state.scopes.find((s) => s.id === data.correctScope);
    title.textContent = "范围和单词不匹配";
    message.textContent = data.message || "换到这个词所属的范围再试。";
    if (correct) addButton(`切换到「${correct.name}」`, { switchScope: correct.id });
  } else if (code === "VALIDATION_FAILED") {
    title.textContent = "模型输出没有通过结构校验";
    message.textContent = "它可能在某个区块漏了字段。已经重试过一次；可以稍后再试，或换一个模型。";
    if (data.details?.length) {
      const p = document.createElement("p");
      p.className = "error-detail";
      p.textContent = data.details.slice(0, 4).join(" · ");
      actions.appendChild(p);
    }
  } else if (code === "LLM_TIMEOUT") {
    title.textContent = "生成超时";
    message.textContent = "词源部分可能需要更长时间。稍后再试，或先换一个更短的词。";
  } else {
    title.textContent = "这次没有解剖成功";
    message.textContent = error.message || "请稍后再试。";
  }
}

function badge(text, cls = "") {
  return `<span class="badge ${cls}">${esc(text)}</span>`;
}

function renderEntry(payload) {
  const entry = payload.entry;
  const meta = payload.meta || {};
  state.entry = entry;
  state.meta = meta;
  state.currentCard = null;

  $("#emptyState").classList.add("hidden");
  $("#errorPanel").classList.add("hidden");
  $("#result").classList.remove("hidden");
  $("#staticResult").classList.add("hidden");

  const scopeName = state.scopes.find((s) => s.id === state.scope)?.name || state.scope;
  $("#entryKicker").textContent = `ENTRY / ${scopeName.toUpperCase()} · ${meta.demo ? "DEMO" : "AI DRAFT"}${payload.cached ? " · CACHED" : ""}`;
  $("#resultWord").textContent = entry.word;
  $("#resultIpa").textContent = entry.ipa || "";
  $("#coreMeaning").textContent = entry.coreMeaning || "";
  $("#resultBadges").innerHTML = [
    ...(entry.pos || []).map((p) => badge(p)),
    ...(entry.schemas || []).map((s) => badge(s, "green")),
    badge(entry.category, "accent"),
    badge(`${entry.sourceLanguage} → ${entry.deepestStratum}`),
    badge(`证据 ${entry.confidence}`, entry.confidence === "高" ? "green" : entry.confidence === "低" || entry.confidence === "存疑" ? "accent" : "gold"),
    badge(`词根 ${entry.root}`),
  ].join("");

  $("#definitionCard").innerHTML = `
    <div class="definition-copy">
      <span class="mini-label">最精炼定义</span>
      <p>${esc(entry.definition)}</p>
    </div>
    <div class="formula-box">
      <span class="mini-label">一行公式</span>
      <code>${esc(entry.formula)}</code>
    </div>`;

  renderSections(entry);
  renderIndex();
  bindEntryInteractions();
  updateSectionProgress();
  document.title = `${entry.word} · 词源解剖室`;
  history.replaceState(null, "", `?word=${encodeURIComponent(entry.word)}&scope=${encodeURIComponent(state.scope)}`);
  saveHistory(entry.word, state.scope);
  const target = $("#result");
  const top = target.getBoundingClientRect().top + window.scrollY - 84;
  window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
  syncStarButtons();
}

function renderSections(entry) {
  const html = SECTION_DEFS.map((def) => {
    const body = buildSectionBody(def.key, entry);
    return `
      <section class="entry-section" id="sec-${def.key}" data-key="${def.key}">
        <button type="button" class="section-toggle" aria-expanded="false" aria-controls="body-${def.key}">
          <span class="section-num">${def.num}</span>
          <span class="section-title-wrap">
            <span class="section-title">${esc(def.title)}</span>
            <span class="section-sub">${esc(def.sub)}</span>
          </span>
          <span class="section-tag">${esc(def.tag)}</span>
          <span class="section-arrow">⌄</span>
        </button>
        <div class="section-body" id="body-${def.key}">${body}</div>
      </section>`;
  }).join("");
  $("#entrySections").innerHTML = html;

  ["schema", "neighbors"].forEach((key) => {
    const section = $(`#sec-${key}`);
    if (section) {
      section.classList.add("is-open");
      const btn = $(".section-toggle", section);
      if (btn) btn.setAttribute("aria-expanded", "true");
    }
  });
}

function renderIndex() {
  $("#sectionIndex").innerHTML = SECTION_DEFS
    .map((def) => `<button type="button" class="index-link" data-target="${def.key}"><span>${def.num}</span><span>${def.title}</span></button>`)
    .join("");
}

function buildSectionBody(key, entry) {
  const s = entry.sections;
  switch (key) {
    case "schema": return renderSchema(s.schema);
    case "cognitive": return renderCognitive(s.cognitive);
    case "neighbors": return renderNeighbors(s.neighbors);
    case "categoryCut": return renderCategory(s.categoryCut);
    case "presuppositions": return renderPresuppositions(s.presuppositions);
    case "posHistory": return renderPosHistory(s.posHistory);
    case "morphology": return renderMorphology(s.morphology);
    case "confusables": return renderConfusables(s.confusables);
    case "collocations": return renderCollocations(s.collocations);
    case "memoryHooks": return renderMemoryHooks(s.memoryHooks);
    case "etymology": return renderEtymology(s.etymology);
    case "checklist": return renderChecklist(entry);
    default: return `<p class="empty-note">无</p>`;
  }
}

function lead(label, value) {
  return `<div class="section-block"><span class="mini-label">${esc(label)}</span><p class="lead">${esc(value)}</p></div>`;
}

function kvCards(items) {
  return `<div class="kv-grid">${items.map(([label, value]) => `<div class="kv-card"><span class="mini-label">${esc(label)}</span><strong>${esc(value)}</strong></div>`).join("")}</div>`;
}

function table(headers, rows, empty = "无") {
  if (!rows || rows.length === 0) return `<p class="empty-note">${esc(empty)}</p>`;
  return `<div class="table-wrap"><table class="data-table"><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(Array.isArray(cell) ? cell.join(" / ") : cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function subBlock(title, content, index = "") {
  return `<div class="section-block"><h3 class="subhead">${index ? `<span>${esc(index)}</span>` : ""}${esc(title)}</h3>${content}</div>`;
}

function renderSchema(s) {
  return `
    ${lead("核心图式预判", s.prediction)}
    <div class="path-grid">
      ${[["起点", s.path.start], ["穿越点", s.path.through], ["终点", s.path.end]].map(([label, value], i) => `<div class="path-card"><span class="index">0${i + 1}</span><span class="mini-label">${esc(label)}</span><strong>${esc(value)}</strong></div>`).join("")}
    </div>
    ${kvCards([["力的方向", s.force], ["边界角色", s.boundary], ["归化", s.naturalization]])}`;
}

function renderCognitive(c) {
  return `
    <div class="two-col">
      <div class="kv-card"><span class="mini-label">认知语法级类</span><strong>${esc(c.class)}</strong></div>
      <div class="kv-card"><span class="mini-label">参照点依赖</span><strong>${esc(c.referencePoint)}</strong></div>
    </div>
    <div class="section-block"><div class="callout"><span class="mini-label">判定理由</span><p>${esc(c.reasoning)}</p></div></div>`;
}

function renderNeighbors(n) {
  if (!n.words || n.words.length === 0) return `<p class="empty-note">无邻近词</p>`;
  const target = state.entry?.word || "目标词";
  const headers = ["维度", target, ...n.words];
  const rows = n.rows.map((row) => [row.dimension, ...row.values]);
  return `${table(headers, rows)}<p class="mini-label" style="margin-top:10px">只做认知维度对比；用法与语域对比见区块 08。</p>`;
}

function renderCategory(c) {
  return `
    <div class="callout"><span class="mini-label">底层范畴</span><strong>${esc(c.base)}</strong></div>
    <div class="section-block">
      <h3 class="subhead"><span>三要素</span></h3>
      <div class="kv-grid">${c.elements.map((e) => `<div class="kv-card"><span class="mini-label">${esc(e.label)}</span><strong>${esc(e.text)}</strong></div>`).join("")}</div>
    </div>
    ${subBlock("与邻近范畴切割", `<ul class="bullet-list">${c.cuts.map((x) => `<li><b>vs ${esc(x.vs)}</b>：${esc(x.difference)}</li>`).join("")}</ul>`)}`;
}

function renderPresuppositions(p) {
  return `<div class="two-col">
    <div class="kv-card"><span class="mini-label">价值判断</span><strong>${esc(p.valueJudgment)}</strong></div>
    <div class="kv-card"><span class="mini-label">边界管控权</span><strong>${esc(p.boundaryControl)}</strong></div>
  </div>`;
}

function renderPosHistory(p) {
  const rows = p.rows.map((r) => [r.period, r.form, r.pos, r.transitivity, r.meaning, r.note]);
  return `
    ${table(["时期", "词形", "词性", "及物性", "核心义", "备注"], rows)}
    <div class="section-block">${kvCards([["名词化", p.nominalization], ["形容词化", p.adjectivization], ["动名词化", p.gerund]])}</div>
    <div class="callout"><span class="mini-label">总表一句话</span><p>${esc(p.summary)}</p></div>`;
}

function renderMorphology(m) {
  const tables = [
    ["屈折形式", ["形式", "语法功能", "例句", "备注"], m.inflections.map((x) => [x.form, x.function, x.example, x.note])],
    ["一级派生", ["派生词", "词性", "构词", "语义", "备注"], m.derivations1.map((x) => [x.word, x.pos, x.formation, x.meaning, x.note])],
    ["二级派生", ["派生词", "词性", "构词", "语义", "备注"], m.derivations2.map((x) => [x.word, x.pos, x.formation, x.meaning, x.note])],
    ["同源 / 同根词", ["词", "语言", "关系类型", "语义", "备注"], m.cognates.map((x) => [x.word, x.language, x.relation, x.semantic, x.note])],
    ["复合 / 短语", ["形式", "结构", "语义", "例句", "备注"], m.compounds.map((x) => [x.form, x.structure, x.meaning, x.example, x.note])],
  ];
  return `${tables.map(([title, headers, rows], i) => subBlock(title, table(headers, rows), `0${i + 1}`)).join("")}
    ${subBlock("族谱树", `${renderTree(m.tree)}<p class="mini-label" style="margin-top:10px">族谱树只在这里；区块 11 只讲历史叙事。</p>`, "06")}`;
}

function parseMermaid(code) {
  const lines = String(code || "").split(/\r?\n/);
  const labels = new Map();
  const children = new Map();
  const parents = new Set();
  for (const line of lines) {
    const m = line.match(/^\s*(\w+)\[([^\]]+)\]\s*-->\s*(\w+)\[([^\]]+)\]/);
    if (!m) continue;
    const [, a, la, b, lb] = m;
    labels.set(a, la);
    labels.set(b, lb);
    if (!children.has(a)) children.set(a, []);
    children.get(a).push(b);
    parents.add(b);
  }
  if (!labels.size) return null;
  const ids = [...labels.keys()];
  const roots = ids.filter((id) => !parents.has(id));
  return { labels, children, roots: roots.length ? roots : [ids[0]] };
}

function renderTree(code) {
  const parsed = parseMermaid(code);
  if (!parsed) return `<pre class="tree-code">${esc(code)}</pre>`;
  const { labels, children, roots } = parsed;
  const seen = new Set();
  const renderBranch = (id) => {
    if (seen.has(id)) return "";
    seen.add(id);
    const kids = children.get(id) || [];
    return `<li><span class="tree-node">${esc(labels.get(id) || id)}</span>${kids.length ? `<ul>${kids.map(renderBranch).join("")}</ul>` : ""}</li>`;
  };
  const tree = `<ul class="tree-list">${roots.map(renderBranch).join("")}</ul>`;
  return `<div class="tree-wrap">${tree}</div><details class="tree-source"><summary>Mermaid 源码</summary><pre>${esc(code)}</pre></details>`;
}

function renderConfusables(c) {
  return `
    ${subBlock("易混词用法对比", table(["词", "语义对比", "语域", "搭配", "情感色彩", "备注"], c.usage.map((x) => [x.word, x.contrast, x.register, x.collocation, x.connotation, x.note])), "01")}
    ${subBlock("常见误用", table(["类型", "误用", "正确", "说明"], c.misuse.map((x) => [x.type, x.wrong, x.right, x.note])), "02")}`;
}

function renderCollocations(c) {
  return `
    <div class="colloc-tabs">${COLLOC_TABS.map((t, i) => `<button type="button" class="colloc-tab ${i === 0 ? "active" : ""}" data-colloc="${t.key}">${esc(t.label)}</button>`).join("")}</div>
    <div id="collocPanel">${renderCollocTable(c, "prepositions")}</div>`;
}

function renderCollocTable(c, key) {
  const data = c[key] || [];
  if (key === "register") {
    return table(["语域", "典型语境", "例句", "备注"], data.map((x) => [x.register, x.context, x.example, x.note]));
  }
  return table(["结构", "语义", "例句", "语域", "频率", "备注"], data.map((x) => [x.structure, x.meaning, x.example, x.register, x.frequency, x.note]));
}

function renderMemoryHooks(hooks) {
  return `<div class="hook-grid">${hooks.map((h) => `<div class="hook-card"><span class="tag accent">${esc(h.type)}</span><strong>${esc(h.hook)}</strong><p>${esc(h.note)}</p></div>`).join("")}</div>`;
}

function renderEtymology(e) {
  const timeline = e.timeline.map((t) => `<div class="timeline-item"><div class="timeline-period">${esc(t.period)}</div><div class="timeline-form">${esc(t.form)}</div><div class="timeline-change">${esc(t.change)}</div></div>`).join("");
  const sources = e.sources.map((s) => {
    const url = /^https?:\/\//i.test(s.url || "") ? s.url : "";
    return `<div class="source-item">${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>` : `<span>${esc(s.title)}</span>`}<span>${esc(url || "无链接")}</span></div>`;
  }).join("");
  return `
    <div class="kv-grid">
      <div class="kv-card"><span class="mini-label">首见世纪</span><strong>${esc(e.firstAttestation)}</strong></div>
      <div class="kv-card"><span class="mini-label">直接来源</span><strong>${esc(e.directSource)}</strong></div>
      <div class="kv-card"><span class="mini-label">更深词根</span><strong>${esc(e.deeperRoot)}</strong></div>
    </div>
    <div class="two-col">
      <div class="kv-card"><span class="mini-label">共时构词</span><strong>${esc(e.synchronic)}</strong></div>
      <div class="kv-card"><span class="mini-label">历时构词</span><strong>${esc(e.diachronic)}</strong></div>
    </div>
    <div class="section-block"><div class="callout"><span class="mini-label">借词背景</span><p>${esc(e.borrowing)}</p></div></div>
    ${subBlock("演变时间轴", `<div class="timeline">${timeline}</div>`, "05")}
    ${subBlock("同根词家族", `<p class="lead">${esc(e.familyNarrative)}</p>`, "06")}
    ${subBlock("写作应用", `<p class="lead">${esc(e.writingNotes)}</p>`, "07")}
    <div class="callout"><span class="mini-label">存疑与待考</span><p>${esc(e.uncertainties)}</p></div>
    ${subBlock("参考来源", `<div class="source-list">${sources}</div>`, "08")}`;
}

function renderChecklist(entry) {
  const unverified = entry.review?.unverified || [];
  const warnings = entry.review?.warnings || [];
  const groups = CHECKLIST_GROUPS.map((group, gi) => `
    <div class="check-group">
      <h3>${esc(group.title)}</h3>
      ${group.items.map((item, ii) => `<label class="check-item"><input type="checkbox" data-check-id="g${gi}-i${ii}"><span>${esc(item)}</span></label>`).join("")}
    </div>`).join("");
  const total = CHECKLIST_GROUPS.reduce((n, g) => n + g.items.length, 0);
  return `
    <div class="review-box">
      <h3>AI 自检 <span class="tag ${entry.confidence === "高" ? "green" : "accent"}">证据 ${esc(entry.confidence)}</span></h3>
      <p class="mini-label">未验证</p>
      ${unverified.length ? `<ul>${unverified.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="mini-label">无</p>`}
      <p class="mini-label" style="margin-top:14px">风险提示</p>
      ${warnings.length ? `<ul class="warn">${warnings.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="mini-label">无</p>`}
    </div>
    <div class="checklist-toolbar">
      <div class="check-progress"><span id="checkProgressBar"></span></div>
      <span class="check-count" id="checkCount">0 / ${total}</span>
      <button type="button" class="ghost-btn" id="clearChecks">清空勾选</button>
    </div>
    <div class="check-groups" id="checkGroups">${groups}</div>
    <p class="mini-label" style="margin-top:16px">勾选只保存在本机浏览器；AI 不会自动勾选。</p>`;
}

function bindEntryInteractions() {
  $$(".section-toggle", $("#entrySections")).forEach((btn) => {
    btn.addEventListener("click", () => {
      const section = btn.closest(".entry-section");
      const open = !section.classList.contains("is-open");
      section.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
      updateSectionProgress();
    });
  });

  $$(".index-link", $("#sectionIndex")).forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.target;
      const section = $(`#sec-${target}`);
      if (!section) return;
      section.classList.add("is-open");
      $(".section-toggle", section)?.setAttribute("aria-expanded", "true");
      updateSectionProgress();
      section.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveIndex(target);
    });
  });

  $$(".colloc-tab", $("#entrySections")).forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".colloc-tab", $("#entrySections")).forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const panel = $("#collocPanel");
      if (panel && state.entry) panel.innerHTML = renderCollocTable(state.entry.sections.collocations, btn.dataset.colloc);
    });
  });

  bindChecklist();
  observeSections();
}

function bindChecklist() {
  if (!state.entry) return;
  const boxes = $$(".check-item input", $("#entrySections"));
  if (!boxes.length) return;
  const key = `wa:checks:${state.entry.word}`;
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(key) || "[]"); } catch { saved = []; }
  boxes.forEach((box) => { box.checked = saved.includes(box.dataset.checkId); });
  const update = () => {
    const checked = boxes.filter((b) => b.checked).map((b) => b.dataset.checkId);
    localStorage.setItem(key, JSON.stringify(checked));
    updateCheckProgress(checked.length, boxes.length);
  };
  boxes.forEach((box) => box.addEventListener("change", update));
  $("#clearChecks")?.addEventListener("click", () => {
    boxes.forEach((box) => { box.checked = false; });
    update();
    toast("已清空本词勾选");
  });
  update();
}

function updateCheckProgress(count, total) {
  const bar = $("#checkProgressBar");
  const label = $("#checkCount");
  if (bar) bar.style.width = `${total ? (count / total) * 100 : 0}%`;
  if (label) label.textContent = `${count} / ${total}`;
}

function updateSectionProgress() {
  const open = $$(".entry-section.is-open", $("#entrySections")).length;
  $("#sectionProgress").textContent = `${String(open).padStart(2, "0")} / ${SECTION_DEFS.length}`;
}

function setAllSections(open) {
  $$(".entry-section", $("#entrySections")).forEach((section) => {
    section.classList.toggle("is-open", open);
    $(".section-toggle", section)?.setAttribute("aria-expanded", String(open));
  });
  updateSectionProgress();
}

function setActiveIndex(key) {
  $$(".index-link", $("#sectionIndex")).forEach((b) => b.classList.toggle("active", b.dataset.target === key));
}

function observeSections() {
  if (state.observer) state.observer.disconnect();
  const sections = $$(".entry-section", $("#entrySections"));
  if (!sections.length) return;
  state.observer = new IntersectionObserver((entries) => {
    const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    if (visible.length) setActiveIndex(visible[0].target.dataset.key);
  }, { rootMargin: "-18% 0px -72% 0px", threshold: 0 });
  sections.forEach((s) => state.observer.observe(s));
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2600);
}

function loadStars() {
  try {
    const list = JSON.parse(localStorage.getItem("wa:stars") || "[]");
    return Array.isArray(list) ? list.filter((x) => x && x.word && x.scope) : [];
  } catch {
    return [];
  }
}

function saveStars(list, sync = true) {
  state.stars = list;
  localStorage.setItem("wa:stars", JSON.stringify(list));
  updateWordbookCount();
  if (sync && state.auth.user) scheduleSync();
}

function starKey(word, scope) {
  return `${scope}::${String(word).toLowerCase()}`;
}

function isStarred(word, scope) {
  return state.stars.some((x) => starKey(x.word, x.scope) === starKey(word, scope));
}

function updateWordbookCount() {
  const count = state.stars.length;
  const el = $("#wordbookCount");
  if (el) el.textContent = String(count);
  const meta = $("#wordbookMeta");
  if (meta) meta.textContent = `${count} 个词`;
  const review = $("#reviewStars");
  if (review) review.disabled = count === 0;
}

function toggleStar(item, silent = false) {
  if (!item?.word || !item?.scope) return;
  const key = starKey(item.word, item.scope);
  const exists = state.stars.some((x) => starKey(x.word, x.scope) === key);
  if (exists) {
    saveStars(state.stars.filter((x) => starKey(x.word, x.scope) !== key));
    if (!silent) toast(`已从生词本移除 ${item.word}`);
  } else {
    saveStars([
      { word: item.word, scope: item.scope, brief: item.brief || item.meaning || "", meaning: item.meaning || item.brief || "", ts: Date.now() },
      ...state.stars,
    ]);
    if (!silent) toast(`已加入生词本 ${item.word}`);
  }
  syncStarButtons();
  if (!$("#wordbookOverlay").classList.contains("hidden")) renderWordbook();
}

function syncStarButtons() {
  const staticBtn = $("#staticStar");
  const card = state.currentCard;
  if (staticBtn && card) {
    const on = isStarred(card.word, card.scope);
    staticBtn.textContent = on ? "★ 已在生词本" : "☆ 加入生词本";
    staticBtn.classList.toggle("is-starred", on);
  }
  const entry = state.entry;
  const btn = $("#starResult");
  if (!btn || !entry) return;
  const starred = isStarred(entry.word, state.scope);
  btn.textContent = starred ? "★ 已在生词本" : "☆ 加入生词本";
  btn.classList.toggle("is-starred", starred);
  const studyBtn = $("#studyStarBtn");
  if (studyBtn && state.study.deck[state.study.index]) {
    const card = state.study.deck[state.study.index];
    const on = isStarred(card.word, card.scope);
    studyBtn.textContent = on ? "★ 已在生词本" : "☆ 加入生词本";
  }
}

function openModal(id) {
  const el = $(`#${id}`);
  if (!el) return;
  el.classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function closeModal(id) {
  const el = $(`#${id}`);
  if (!el) return;
  el.classList.add("hidden");
  if (["studyOverlay", "wordbookOverlay"].every((x) => $(`#${x}`).classList.contains("hidden"))) {
    document.body.classList.remove("modal-open");
  }
}

function renderStudyScopes() {
  const select = $("#studyScope");
  if (!select) return;
  select.innerHTML = state.scopes.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
}

function renderQuizScopes() {
  const select = $("#quizScope");
  if (!select) return;
  select.innerHTML = state.scopes.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
}

const SEQ_PAGE = 50;

function seqKey(scope) {
  return scope === "wrong" ? "wa:seq:wrong" : `wa:seq:${scope}`;
}

function loadSeq(scope) {
  try {
    return JSON.parse(localStorage.getItem(seqKey(scope)) || "{}");
  } catch {
    return {};
  }
}

function saveSeq(scope, data) {
  localStorage.setItem(seqKey(scope), JSON.stringify(data));
}

function setStudyTab(mode) {
  $$(".study-tab").forEach((b) => b.classList.toggle("active", b.dataset.studyMode === mode));
}

async function openStudy(mode = "seq", opts = {}) {
  if (mode === "all") mode = "seq";
  if (mode === "stars") mode = "wrong";
  const reviewMode = mode === "wrong";
  let cards = [];
  openModal("studyOverlay");
  setStudyTab(mode);
  $("#studyTitle").textContent = mode === "seq" ? "顺序背词" : mode === "random" ? "随机复习" : "只背错词";
  $("#studyStage").innerHTML = `<div class="study-empty"><strong>正在取词…</strong>马上开始。</div>`;
  $("#studyActions").innerHTML = "";
  $("#studyScope").disabled = mode === "wrong";
  $("#studyScope").value = state.scope;
  $("#studyBookmarkBar").classList.add("hidden");

  try {
    if (mode === "seq") {
      const saved = loadSeq(state.scope);
      const offset = Number.isFinite(opts.offset) ? Math.max(0, Number(opts.offset)) : Number(saved.offset) || 0;
      const total = Number(saved.total) || 0;
      const rev = Boolean(saved.reversed);
      if (rev && total && offset >= total) {
        state.study = { deck: [], index: 0, revealed: false, known: new Set(), mode, scope: state.scope, reversed: rev, bookmarked: Boolean(saved.bookmarked), seq: { offset, total, loadedEnd: offset, loading: false } };
        renderSeqDone(true);
        return;
      }
      const orderParam = rev ? "&order=rev" : "";
      const data = await fetchJson(`/api/study/seq?scope=${encodeURIComponent(state.scope)}&offset=${offset}&limit=${SEQ_PAGE}${orderParam}`);
      cards = data.cards || [];
      const seqTotal = data.total || cards.length;
      saveSeq(state.scope, { ...saved, total: seqTotal });
      state.study = {
        deck: cards,
        index: opts.landing === "last" ? Math.max(0, cards.length - 1) : 0,
        revealed: false,
        known: new Set(),
        mode,
        scope: state.scope,
        reversed: rev,
        bookmarked: Boolean(saved.bookmarked),
        seq: {
          offset: Number(data.offset || offset),
          total: seqTotal,
          loadedEnd: Number(data.offset || offset) + cards.length,
          loading: false,
        },
      };
      if ((Number.isFinite(opts.offset) || opts.landing) && cards.length) {
        saveSeq(state.scope, {
          ...saved,
          offset: state.study.seq.offset + state.study.index,
          total: seqTotal,
          reversed: rev,
          bookmarked: Boolean(saved.bookmarked),
        });
      }
      if (rev && data.done && cards.length === 0) {
        renderSeqDone(true);
        return;
      }
    } else if (mode === "random") {
      const data = await fetchJson(`/api/study?scope=${encodeURIComponent(state.scope)}&limit=40`);
      cards = data.cards || [];
      state.study = { deck: cards, index: 0, revealed: false, known: new Set(), mode, scope: state.scope, reversed: false, bookmarked: false, seq: { offset: 0, total: 0, loadedEnd: 0, loading: false } };
    } else {
      if (!state.stars.length) {
        $("#studyStage").innerHTML = `<div class="study-empty"><strong>错词本还是空的</strong>测验答错或背单词点“不认识”的词会出现在这里。</div>`;
        return;
      }
      const data = await fetchJson("/api/cards", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items: state.stars }),
      });
      cards = shuffledCopyClient(data.cards || []);
      state.study = { deck: cards, index: 0, revealed: false, known: new Set(), mode, scope: "wrong", reversed: false, bookmarked: false, seq: { offset: 0, total: cards.length, loadedEnd: cards.length, loading: false } };
    }
  } catch (error) {
    $("#studyStage").innerHTML = `<div class="study-empty"><strong>取词失败</strong>${esc(error.message)}</div>`;
    return;
  }

  if (!cards.length && mode !== "wrong") {
    const saved = loadSeq(state.scope);
    const finished = Number(saved.offset) >= Number(state.study.seq.total || 0) && Number(state.study.seq.total) > 0;
    if (finished) {
      renderSeqDone(true);
      return;
    }
  }
  renderStudy();
  renderBookmarkBar();
}

function shuffledCopyClient(list) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function currentSeqPosition() {
  const s = state.study;
  return (Number(s.seq.offset) || 0) + s.index + 1;
}

function renderBookmarkBar() {
  const bar = $("#studyBookmarkBar");
  const s = state.study;
  if (!bar) return;
  if (s.mode !== "seq") {
    bar.classList.add("hidden");
    return;
  }
  bar.classList.remove("hidden");
  const scopeName = state.scopes.find((x) => x.id === state.scope)?.name || state.scope;
  bar.innerHTML = `
    <span>顺序 <strong>${currentSeqPosition()}</strong> / ${s.seq.total || "?"} ｜ ${esc(scopeName)}</span>
    <div class="bm-actions">
      <button type="button" id="seqBookmark">${s.bookmarked ? "★ 已标记" : "☆ 标记进度"}</button>
      <button type="button" id="seqReverse">${s.reversed ? "改为正序" : "倒序开始"}</button>
      <button type="button" id="seqJump">跳到上次位置</button>
    </div>`;
  $("#seqBookmark")?.addEventListener("click", () => {
    s.bookmarked = !s.bookmarked;
    saveSeq(state.scope, {
      ...loadSeq(state.scope),
      bookmarked: s.bookmarked,
      offset: Number(s.seq.offset) + s.index,
      total: s.seq.total,
    });
    renderBookmarkBar();
    toast(s.bookmarked ? "已标记当前进度" : "已取消标记");
  });
  $("#seqReverse")?.addEventListener("click", async () => {
    s.reversed = !s.reversed;
    saveSeq(state.scope, { ...loadSeq(state.scope), reversed: s.reversed, offset: 0, total: s.seq.total });
    toast(s.reversed ? "已切换为倒序，从最后一个词开始，进度已重置" : "已切换为正序，进度已重置");
    await openStudy("seq");
  });
  $("#seqJump")?.addEventListener("click", async () => {
    const saved = loadSeq(state.scope);
    if (!saved.offset) {
      toast("还没有保存的进度");
      return;
    }
    await openStudy("seq");
  });
}

function renderSeqDone(allDone) {
  const s = state.study;
  const scopeName = state.scopes.find((x) => x.id === state.scope)?.name || state.scope;
  $("#studyStage").innerHTML = `<div class="study-empty"><strong>${allDone ? "这个词表已经背完了" : "这一组走完了"}</strong>${
    allDone ? `「${esc(scopeName)}」共 ${s.seq.total} 个词，已全部过一遍。` : `本组认识 ${s.known.size} / ${s.deck.length} 个。`
  } 不认识的词已经进了生词本。</div>`;
  $("#studyActions").innerHTML = `
    <button type="button" class="primary-btn" id="studyNextBatch">${allDone ? "从第 1 个重新开始" : "继续下一组"}</button>
    <button type="button" class="ghost-btn" id="studyRandom">随机复习</button>
    <button type="button" class="ghost-btn" id="studyWrong">只背错词</button>`;
  $("#studyNextBatch")?.addEventListener("click", () => {
    if (allDone) {
      saveSeq(state.scope, { reversed: s.reversed, total: s.seq.total });
      openStudy("seq");
    } else {
      saveSeq(state.scope, { offset: s.seq.loadedEnd, reversed: s.reversed, bookmarked: s.bookmarked, total: s.seq.total });
      openStudy("seq");
    }
  });
  $("#studyRandom")?.addEventListener("click", () => openStudy("random"));
  $("#studyWrong")?.addEventListener("click", () => openStudy("wrong"));
  renderBookmarkBar();
}

function renderStudy() {
  const s = state.study;
  const stage = $("#studyStage");
  const actions = $("#studyActions");
  if (!stage) return;
  if (!s.deck.length) {
    stage.innerHTML = `<div class="study-empty"><strong>这个词表还没有卡片</strong>换一个范围试试。</div>`;
    actions.innerHTML = "";
    return;
  }
  if (s.index >= s.deck.length) {
    if (s.mode === "seq") {
      const allDone = s.seq.loadedEnd >= s.seq.total;
      if (!allDone) {
        saveSeq(state.scope, { offset: s.seq.loadedEnd, reversed: s.reversed, bookmarked: s.bookmarked });
      }
      renderSeqDone(allDone);
      return;
    }
    renderSeqDone(false);
    return;
  }

  const card = s.deck[s.index];
  const starred = isStarred(card.word, card.scope);
  if (s.mode === "seq") {
    const pct = (currentSeqPosition() / Math.max(s.seq.total, 1)) * 100;
    $("#studyProgressBar").style.width = `${pct}%`;
    $("#studyProgressText").textContent = `${currentSeqPosition()} / ${s.seq.total}`;
  } else {
    const pct = (s.index / s.deck.length) * 100;
    $("#studyProgressBar").style.width = `${pct}%`;
    $("#studyProgressText").textContent = `${s.index + 1} / ${s.deck.length}`;
  }
  $("#studyKnownText").textContent = `已认识 ${s.known.size}`;
  if (s.mode !== "wrong") $("#studyScope").value = card.scope;

  if (!s.revealed) {
    stage.innerHTML = `
      <div class="study-card" id="studyCard" tabindex="0" role="button" aria-label="翻面">
        <div class="study-word">${esc(card.word)}</div>
        <div class="study-scope">${esc(card.scopeName || "")}${s.mode === "seq" ? ` · 第 ${currentSeqPosition()} 个` : ""}</div>
        <div class="study-prompt">点击翻面 / 看释义</div>
      </div>`;
    actions.innerHTML = `
      <button type="button" class="ghost-btn study-nav-btn" id="studyPrev">← 上一个</button>
      <button type="button" class="primary-btn" id="studyReveal">翻面</button>
      <button type="button" class="ghost-btn study-nav-btn" id="studyNext">下一个 →</button>
      <button type="button" class="ghost-btn" id="studyStarBtn">${starred ? "★ 已在生词本" : "☆ 加入生词本"}</button>`;
    $("#studyPrev")?.addEventListener("click", studyPrev);
    $("#studyNext")?.addEventListener("click", studyNextNav);
    $("#studyReveal")?.addEventListener("click", () => { s.revealed = true; renderStudy(); });
    $("#studyCard")?.addEventListener("click", () => { s.revealed = true; renderStudy(); });
    $("#studyCard")?.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        s.revealed = true;
        renderStudy();
      }
    });
    $("#studyStarBtn")?.addEventListener("click", () => { toggleStar(card); syncStarButtons(); });
  } else {
    stage.innerHTML = `
      <div class="study-card" id="studyCard">
        <div class="study-back">
          <span class="phon">${esc(card.phon || "—")}</span><span class="pos">${esc((card.pos || []).join(" / "))}</span>
          <p class="meaning">${esc(card.meaning || card.brief || "无")}</p>
          ${card.en ? `<p class="example">${esc(card.en)}${card.zh ? `<em>${esc(card.zh)}</em>` : ""}</p>` : ""}
          ${card.root ? `<p class="root"><b>词根</b> ${esc(card.root)}</p>` : ""}
          ${card.syn ? `<p class="root"><b>同义</b> ${esc(card.syn)}</p>` : ""}
        </div>
      </div>`;
    actions.innerHTML = `
      <button type="button" class="ghost-btn study-nav-btn" id="studyPrev">← 上一个</button>
      <button type="button" class="ghost-btn" id="studyUnknown">不认识，加入生词本</button>
      <button type="button" class="primary-btn" id="studyKnown">认识，下一个</button>
      <button type="button" class="ghost-btn study-nav-btn" id="studyNext">下一个 →</button>`;
    $("#studyPrev")?.addEventListener("click", studyPrev);
    $("#studyNext")?.addEventListener("click", studyNextNav);
    $("#studyUnknown")?.addEventListener("click", () => nextStudy(false));
    $("#studyKnown")?.addEventListener("click", () => nextStudy(true));
  }
  renderBookmarkBar();
}

function updateStudyProgress() {
  const s = state.study;
  const total = s.deck.length || 1;
  $("#studyProgressBar").style.width = `${(Math.min(s.index, total) / total) * 100}%`;
}

function nextStudy(known) {
  const s = state.study;
  const card = s.deck[s.index];
  if (!card) return;
  if (known) {
    s.known.add(starKey(card.word, card.scope));
    if (isStarred(card.word, card.scope) && s.mode === "wrong") {
      const item = state.stars.find((x) => starKey(x.word, x.scope) === starKey(card.word, card.scope));
      if (item) toggleStar(item, true);
    }
  } else if (!isStarred(card.word, card.scope)) {
    toggleStar(card, true);
  }
  s.index += 1;
  s.revealed = false;
  if (s.mode === "seq") {
    saveSeq(state.scope, {
      offset: Number(s.seq.offset) + s.index,
      reversed: s.reversed,
      bookmarked: s.bookmarked,
      total: s.seq.total,
    });
  }
  renderStudy();
}

function saveStudyPosition() {
  const s = state.study;
  if (s.mode !== "seq") return;
  saveSeq(state.scope, {
    offset: Number(s.seq.offset) + s.index,
    reversed: s.reversed,
    bookmarked: s.bookmarked,
    total: s.seq.total,
  });
}

function studyPrev() {
  const s = state.study;
  if (s.index > 0) {
    s.index -= 1;
    s.revealed = false;
    saveStudyPosition();
    renderStudy();
    return;
  }
  if (s.mode === "seq" && Number(s.seq.offset) > 0) {
    openStudy("seq", { offset: Math.max(0, Number(s.seq.offset) - SEQ_PAGE), landing: "last" });
    return;
  }
  toast(s.mode === "seq" ? "已经是第一个词了" : "已经是本组第一个了");
}

function studyNextNav() {
  const s = state.study;
  if (s.index < s.deck.length - 1) {
    s.index += 1;
    s.revealed = false;
    saveStudyPosition();
    renderStudy();
    return;
  }
  if (s.mode === "seq" && Number(s.seq.loadedEnd) < Number(s.seq.total)) {
    openStudy("seq", { offset: Number(s.seq.loadedEnd) });
    return;
  }
  toast(s.mode === "seq" ? "已经是最后一个词了" : "已经是本组最后一个了");
}

function exportStars() {
  if (!state.stars.length) {
    toast("生词本是空的，暂时没有可导出的内容");
    return;
  }
  const payload = {
    app: "word-atlas",
    version: 1,
    exportedAt: new Date().toISOString(),
    count: state.stars.length,
    stars: state.stars,
  };
  downloadText("word-atlas-生词本.json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
  toast(`已导出 ${state.stars.length} 条生词`);
}

function normalizeImportedStars(raw) {
  const items = Array.isArray(raw) ? raw : Array.isArray(raw?.stars) ? raw.stars : null;
  if (!items) throw new Error("文件里没有 stars 数组");
  const out = [];
  const seen = new Set();
  for (const item of items.slice(0, 5000)) {
    const word = String(item?.word || "").trim();
    const scope = String(item?.scope || "").trim();
    if (!word || !scope) continue;
    const key = starKey(word, scope);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      word,
      scope,
      brief: String(item?.brief || ""),
      meaning: String(item?.meaning || item?.brief || ""),
      ts: Number(item?.ts) || Date.now(),
    });
  }
  return out;
}

async function importStars(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const incoming = normalizeImportedStars(JSON.parse(text));
    const existing = new Set(state.stars.map((x) => starKey(x.word, x.scope)));
    const added = incoming.filter((x) => !existing.has(starKey(x.word, x.scope)));
    saveStars([...state.stars, ...added]);
    renderWordbook();
    syncStarButtons();
    toast(`导入 ${incoming.length} 条，新增 ${added.length} 条`);
  } catch (error) {
    toast(`导入失败：${error.message}`);
  }
}

function openWordbook() {
  openModal("wordbookOverlay");
  updateWordbookCount();
  renderWordbook();
}

function renderWordbook() {
  const list = $("#wordbookList");
  if (!list) return;
  updateWordbookCount();
  if (!state.stars.length) {
    list.innerHTML = `<div class="study-empty"><strong>生词本还是空的</strong>背单词时点“不认识”，或在词条页点“加入生词本”。</div>`;
    list.style.border = "0";
    list.style.background = "transparent";
    return;
  }
  list.style.border = "";
  list.style.background = "";
  list.innerHTML = state.stars.map((item) => `
    <div class="wordbook-item">
      <div class="wordbook-word">${esc(item.word)}</div>
      <div class="wordbook-meaning">${esc(item.meaning || item.brief || "无")}</div>
      <div class="wordbook-actions">
        <button type="button" data-wb-action="study" data-word="${esc(item.word)}" data-scope="${esc(item.scope)}">解剖</button>
        <button type="button" data-wb-action="remove" data-word="${esc(item.word)}" data-scope="${esc(item.scope)}">移除</button>
      </div>
    </div>`).join("");
}


function mergeStars(a, b) {
  const out = new Map();
  for (const item of [...(a || []), ...(b || [])]) {
    if (!item?.word || !item?.scope) continue;
    const key = starKey(item.word, item.scope);
    if (!out.has(key)) out.set(key, item);
  }
  return [...out.values()];
}

function setAuthTab(tab) {
  state.auth.tab = tab;
  $$(".account-tab").forEach((b) => b.classList.toggle("active", b.dataset.authTab === tab));
  $("#authSubmit").textContent = tab === "register" ? "注册并同步" : "登录";
  $("#authPassword").autocomplete = tab === "register" ? "new-password" : "current-password";
  $("#authError").textContent = "";
}

function renderAuthState() {
  const user = state.auth.user;
  $("#accountBtn").textContent = user ? user.username : "登录";
  $("#accountLoggedOut").classList.toggle("hidden", Boolean(user));
  $("#accountLoggedIn").classList.toggle("hidden", !user);
  if (user) {
    $("#accountName").textContent = user.username;
    $("#accountSyncState").textContent = state.auth.syncing ? "同步中…" : "已同步";
  }
}

async function loadMe() {
  try {
    const data = await fetchJson("/api/me");
    if (data.user) {
      state.auth.user = data.user;
      const merged = mergeStars(data.stars, state.stars);
      saveStars(merged, false);
      renderAuthState();
      if (merged.length !== (data.stars || []).length) await syncStarsNow();
    }
  } catch {
    // guest mode
  }
}

function scheduleSync() {
  if (!state.auth.user) return;
  clearTimeout(state.auth.syncTimer);
  state.auth.syncTimer = setTimeout(() => syncStarsNow(), 700);
}

async function syncStarsNow() {
  if (!state.auth.user) return;
  state.auth.syncing = true;
  renderAuthState();
  try {
    const data = await fetchJson("/api/sync", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ stars: state.stars }),
    });
    state.stars = data.stars || state.stars;
    saveStars(state.stars, false);
    state.auth.syncing = false;
    renderAuthState();
  } catch (error) {
    state.auth.syncing = false;
    renderAuthState();
    toast("生词本同步失败，稍后再试");
  }
}

async function submitAuth(event) {
  event.preventDefault();
  const username = $("#authUsername").value.trim();
  const password = $("#authPassword").value;
  const errorEl = $("#authError");
  errorEl.textContent = "";
  if (!username || !password) {
    errorEl.textContent = "用户名和密码都要填。";
    return;
  }
  const button = $("#authSubmit");
  button.disabled = true;
  try {
    const data = await fetchJson(`/api/auth/${state.auth.tab}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    state.auth.user = data.user;
    state.stars = mergeStars(data.stars, state.stars);
    saveStars(state.stars, false);
    renderAuthState();
    await syncStarsNow();
    closeModal("accountOverlay");
    toast(state.auth.tab === "register" ? "账号已创建，生词本开始同步" : "已登录，生词本已同步");
  } catch (error) {
    errorEl.textContent = error.message || "操作失败，请稍后再试。";
  } finally {
    button.disabled = false;
  }
}

async function logout() {
  try {
    await fetchJson("/api/auth/logout", { method: "POST" });
  } catch {
    // ignore network
  }
  state.auth.user = null;
  state.stars = [];
  saveStars([], false);
  renderAuthState();
  closeModal("accountOverlay");
  toast("已退出登录，本机生词本已清空；重新登录会从云端恢复");
}

function openAccount() {
  openModal("accountOverlay");
  renderAuthState();
  setAuthTab(state.auth.user ? "login" : state.auth.tab);
  if (!state.auth.user) $("#authUsername").focus();
}

async function openQuiz(type = state.quiz.type || "choice") {
  openModal("quizOverlay");
  $("#quizScope").value = state.scope;
  state.quiz.type = type;
  $$(".quiz-tab").forEach((b) => b.classList.toggle("active", b.dataset.quizType === type));
  $("#quizStage").innerHTML = `<div class="study-empty"><strong>正在出题…</strong>从当前范围随机抽题。</div>`;
  $("#quizActions").innerHTML = "";
  try {
    const data = await fetchJson(`/api/quiz?scope=${encodeURIComponent(state.scope)}&type=${encodeURIComponent(type)}&limit=10`);
    state.quiz = {
      questions: data.questions || [],
      index: 0,
      score: 0,
      answered: false,
      type,
      scope: state.scope,
    };
    renderQuiz();
  } catch (error) {
    $("#quizStage").innerHTML = `<div class="study-empty"><strong>出题失败</strong>${esc(error.message)}</div>`;
  }
}

function starQuestion(q) {
  const meaning = q.type === "choice" ? q.answer : q.prompt;
  toggleStar({ word: q.word, scope: q.scope, brief: meaning, meaning }, true);
}

function answerChoice(index) {
  const q = state.quiz.questions[state.quiz.index];
  if (!q || state.quiz.answered) return;
  state.quiz.answered = true;
  if (index === q.answerIndex) state.quiz.score += 1;
  else starQuestion(q);
  renderQuiz(index);
}

function answerSpelling(value) {
  const q = state.quiz.questions[state.quiz.index];
  if (!q || state.quiz.answered) return;
  state.quiz.answered = true;
  const normalized = String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
  const correct = normalized === q.answer.toLowerCase().replace(/\s+/g, " ");
  if (correct) state.quiz.score += 1;
  else starQuestion(q);
  renderQuiz(null, correct);
}

function nextQuiz() {
  state.quiz.index += 1;
  state.quiz.answered = false;
  renderQuiz();
}

function renderQuiz(selectedIndex = null, spellingCorrect = null) {
  const q = state.quiz.questions[state.quiz.index];
  const stage = $("#quizStage");
  const actions = $("#quizActions");
  const total = state.quiz.questions.length;
  if (!stage) return;
  if (!total) {
    stage.innerHTML = `<div class="study-empty"><strong>没有题目</strong>换一个范围试试。</div>`;
    actions.innerHTML = "";
    return;
  }
  $("#quizProgressBar").style.width = `${(state.quiz.index / total) * 100}%`;
  $("#quizProgressText").textContent = `${Math.min(state.quiz.index + 1, total)} / ${total}`;
  $("#quizScoreText").textContent = `得分 ${state.quiz.score}`;

  if (state.quiz.index >= total) {
    $("#quizProgressBar").style.width = "100%";
    stage.innerHTML = `<div class="quiz-result"><strong>${state.quiz.score} / ${total}</strong><p>答错的词已经进了生词本，可以再练一轮。</p></div>`;
    actions.innerHTML = `
      <button type="button" class="primary-btn" id="quizAgain">再来一组</button>
      <button type="button" class="ghost-btn" id="quizBook">查看生词本</button>`;
    $("#quizAgain")?.addEventListener("click", () => openQuiz(state.quiz.type));
    $("#quizBook")?.addEventListener("click", () => { closeModal("quizOverlay"); openWordbook(); });
    return;
  }

  const answered = state.quiz.answered;
  if (q.type === "choice") {
    stage.innerHTML = `
      <div class="quiz-question">
        <div class="quiz-kicker">选择正确释义 · ${esc(q.scopeName || "")}</div>
        <div class="quiz-word">${esc(q.prompt)}</div>
        <div class="quiz-hint">${esc(q.phon || "")}</div>
        <div class="quiz-options">
          ${q.options.map((text, i) => {
            const cls = answered ? (i === q.answerIndex ? "correct" : i === selectedIndex ? "wrong" : "") : "";
            return `<button type="button" class="quiz-option ${cls}" data-choice="${i}" ${answered ? "disabled" : ""}>
              <span class="letter">${String.fromCharCode(65 + i)}</span><span>${esc(text)}</span>
            </button>`;
          }).join("")}
        </div>
        <div class="quiz-feedback ${answered ? (selectedIndex === q.answerIndex ? "ok" : "bad") : ""}">
          ${!answered ? "选一个释义。" : selectedIndex === q.answerIndex ? "答对了。" : `答错了。正确答案：${esc(q.answer)}`}
        </div>
      </div>`;
    if (!answered) {
      $$(".quiz-option", stage).forEach((btn) => btn.addEventListener("click", () => answerChoice(Number(btn.dataset.choice))));
    }
    actions.innerHTML = answered ? `<button type="button" class="primary-btn" id="quizNext">下一题</button>` : "";
    $("#quizNext")?.addEventListener("click", nextQuiz);
  } else {
    stage.innerHTML = `
      <div class="quiz-question">
        <div class="quiz-kicker">根据释义拼出单词 · ${esc(q.scopeName || "")}</div>
        <div class="quiz-prompt">${esc(q.prompt)}</div>
        <div class="quiz-hint">${esc(q.phon || "")} ｜ ${esc((q.pos || []).join(" / "))} ｜ 首字母 ${esc(q.firstLetter)} · ${q.letters} 个字母</div>
        <form class="quiz-spell-form" id="spellForm">
          <input id="spellInput" autocomplete="off" spellcheck="false" placeholder="输入单词或词组" ${answered ? "disabled" : ""} value="${answered ? esc(q.answer) : ""}">
          <button type="submit" class="primary-btn" ${answered ? "disabled" : ""}>检查</button>
        </form>
        <div class="quiz-feedback ${answered ? (spellingCorrect ? "ok" : "bad") : ""}">
          ${!answered ? "输入后按检查。" : spellingCorrect ? "拼对了。" : `拼错了。正确答案：${esc(q.answer)}`}
        </div>
      </div>`;
    if (!answered) {
      $("#spellForm")?.addEventListener("submit", (event) => {
        event.preventDefault();
        answerSpelling($("#spellInput").value);
      });
      $("#spellInput")?.focus();
    }
    actions.innerHTML = answered ? `<button type="button" class="primary-btn" id="quizNext">下一题</button>` : "";
    $("#quizNext")?.addEventListener("click", nextQuiz);
  }
}

function setOfflineMode(offline) {
  state.offlineMode = Boolean(offline);
  localStorage.setItem("wa:offlineMode", state.offlineMode ? "1" : "0");
  if (state.offlineMode) setSearchMode("basic");
  renderSettingsMode();
  updateMode();
}

function renderSettingsMode() {
  $$(".settings-mode-btn").forEach((btn) => {
    btn.classList.toggle("active", (btn.dataset.settingsMode === "offline") === state.offlineMode);
  });
}

async function loadSettings() {
  renderSettingsMode();
  if (state.staticMode) return;
  try {
    const data = await fetchJson("/api/settings");
    $("#settingsBase").value = data.baseUrl || "";
    $("#settingsModel").value = data.model || "";
    $("#settingsMax").value = data.maxTokens || 16000;
    $("#settingsTimeout").value = data.timeoutMs || 180000;
    $("#settingsKey").value = "";
    $("#settingsStatus").textContent = data.hasKey
      ? `已保存 key · ${data.model}${data.online ? "" : "（当前离线）"}`
      : "还没有保存 API key";
    $("#settingsStatus").className = "form-error";
  } catch (error) {
    $("#settingsStatus").textContent = `读取设置失败：${error.message}`;
    $("#settingsStatus").className = "form-error settings-status-bad";
  }
}

function openSettings() {
  if (state.staticMode) {
    toast("静态版不支持修改模型接口");
    return;
  }
  openModal("settingsOverlay");
  loadSettings();
}

function settingsPayload() {
  return {
    baseUrl: $("#settingsBase").value.trim(),
    model: $("#settingsModel").value.trim(),
    apiKey: $("#settingsKey").value.trim(),
    maxTokens: Number($("#settingsMax").value || 16000),
    timeoutMs: Number($("#settingsTimeout").value || 180000),
  };
}

async function testSettings() {
  const status = $("#settingsStatus");
  const btn = $("#testSettings");
  status.className = "form-error";
  status.textContent = "正在测试…";
  btn.disabled = true;
  try {
    const data = await fetchJson("/api/settings/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(settingsPayload()),
    });
    status.className = "form-error settings-status-ok";
    status.textContent = `连接成功 · ${data.model} · ${data.latencyMs} ms`;
  } catch (error) {
    status.className = "form-error settings-status-bad";
    status.textContent = `连接失败：${error.message}`;
  } finally {
    btn.disabled = false;
  }
}

async function saveSettings(event) {
  event.preventDefault();
  const status = $("#settingsStatus");
  const btn = $("#saveSettings");
  status.className = "form-error";
  status.textContent = "正在保存…";
  btn.disabled = true;
  try {
    const data = await fetchJson("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(settingsPayload()),
    });
    state.demoMode = !data.hasKey;
    state.model = data.model;
    renderSettingsMode();
    setSearchMode("basic");
    updateMode();
    $("#settingsKey").value = "";
    status.className = "form-error settings-status-ok";
    status.textContent = `已保存 · ${data.model}${data.hasKey ? "" : "（还没有 key）"}`;
    toast("模型接口已保存");
  } catch (error) {
    status.className = "form-error settings-status-bad";
    status.textContent = `保存失败：${error.message}`;
  } finally {
    btn.disabled = false;
  }
}

function openMethod() {
  const dialog = $("#methodDialog");
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

function closeMethod() {
  const dialog = $("#methodDialog");
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

function downloadText(filename, text, type = "text/markdown;charset=utf-8") {
  const blob = new Blob([text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function mdEscape(value) {
  return String(value ?? "无").replace(/\|/g, "\\|").replace(/\n/g, "<br>");
}

function mdTable(headers, rows) {
  if (!rows?.length) return "无\n";
  const head = `| ${headers.map(mdEscape).join(" | ")} |`;
  const sep = `| ${headers.map(() => "---").join(" | ")} |`;
  return [head, sep, ...rows.map((r) => `| ${r.map(mdEscape).join(" | ")} |`)].join("\n") + "\n";
}

function entryToMarkdown(entry) {
  const s = entry.sections;
  const lines = [];
  lines.push(`# ${entry.word}`, "", `> ${entry.ipa} ｜ ${entry.coreMeaning}`, "");
  lines.push(`**词性**：${entry.pos.join(" / ")}  `);
  lines.push(`**核心图式**：${entry.schemas.join(" / ")}  `);
  lines.push(`**底层范畴**：${entry.category}  `);
  lines.push(`**词源**：${entry.sourceLanguage} → ${entry.deepestStratum} ｜ 词根 ${entry.root}  `);
  lines.push(`**认知语法级类**：${entry.grammaticalClass}  `);
  lines.push(`**证据等级**：${entry.confidence}`, "");
  lines.push(`## 0 · 最精炼定义`, "", entry.definition, "", "```", entry.formula, "```", "");
  lines.push(`## 1 · 意象图式解剖`, "", `${s.schema.prediction}`, "", `- 起点：${s.schema.path.start}`, `- 穿越点：${s.schema.path.through}`, `- 终点：${s.schema.path.end}`, `- 力的方向：${s.schema.force}`, `- 边界角色：${s.schema.boundary}`, `- 归化：${s.schema.naturalization}`, "");
  lines.push(`## 2 · 认知语法定位`, "", `- 级类：${s.cognitive.class}`, `- 参照点依赖：${s.cognitive.referencePoint}`, `- 判定理由：${s.cognitive.reasoning}`, "");
  lines.push(`## 3 · 邻近词认知对比`, "", mdTable(["维度", ...s.neighbors.words], s.neighbors.rows.map((r) => [r.dimension, ...r.values.slice(1)])));
  lines.push(`## 4 · 范畴切割`, "", `底层范畴：${s.categoryCut.base}`, "", ...s.categoryCut.elements.map((e) => `- **${e.label}**：${e.text}`), "", ...s.categoryCut.cuts.map((c) => `- vs ${c.vs}：${c.difference}`), "");
  lines.push(`## 5 · 隐藏预设`, "", `- 价值判断：${s.presuppositions.valueJudgment}`, `- 边界管控权：${s.presuppositions.boundaryControl}`, "");
  lines.push(`## 6 · 词性变迁`, "", mdTable(["时期", "词形", "词性", "及物性", "核心义", "备注"], s.posHistory.rows.map((r) => [r.period, r.form, r.pos, r.transitivity, r.meaning, r.note])), `- 名词化：${s.posHistory.nominalization}`, `- 形容词化：${s.posHistory.adjectivization}`, `- 动名词化：${s.posHistory.gerund}`, `- 总表：${s.posHistory.summary}`, "");
  lines.push(`## 7 · 形态派生与族谱树`, "", "### 屈折形式", mdTable(["形式", "语法功能", "例句", "备注"], s.morphology.inflections.map((r) => [r.form, r.function, r.example, r.note])), "### 一级派生", mdTable(["派生词", "词性", "构词", "语义", "备注"], s.morphology.derivations1.map((r) => [r.word, r.pos, r.formation, r.meaning, r.note])), "### 二级派生", mdTable(["派生词", "词性", "构词", "语义", "备注"], s.morphology.derivations2.map((r) => [r.word, r.pos, r.formation, r.meaning, r.note])), "### 同源/同根", mdTable(["词", "语言", "关系类型", "语义", "备注"], s.morphology.cognates.map((r) => [r.word, r.language, r.relation, r.semantic, r.note])), "### 复合/短语", mdTable(["形式", "结构", "语义", "例句", "备注"], s.morphology.compounds.map((r) => [r.form, r.structure, r.meaning, r.example, r.note])), "### 族谱树", "", "```mermaid", s.morphology.tree, "```", "");
  lines.push(`## 8 · 易混词与误用`, "", "### 易混词用法", mdTable(["词", "语义对比", "语域", "搭配", "情感色彩", "备注"], s.confusables.usage.map((r) => [r.word, r.contrast, r.register, r.collocation, r.connotation, r.note])), "### 常见误用", mdTable(["类型", "误用", "正确", "说明"], s.confusables.misuse.map((r) => [r.type, r.wrong, r.right, r.note])));
  lines.push(`## 9 · 搭配矩阵`, "");
  for (const tab of COLLOC_TABS) {
    lines.push(`### ${tab.label}`, "");
    if (tab.key === "register") lines.push(mdTable(["语域", "典型语境", "例句", "备注"], s.collocations.register.map((r) => [r.register, r.context, r.example, r.note])));
    else lines.push(mdTable(["结构", "语义", "例句", "语域", "频率", "备注"], s.collocations[tab.key].map((r) => [r.structure, r.meaning, r.example, r.register, r.frequency, r.note])));
  }
  lines.push(`## 10 · 记忆钩子`, "", mdTable(["类型", "钩子", "说明"], s.memoryHooks.map((r) => [r.type, r.hook, r.note])));
  lines.push(`## 11 · 词源考古`, "", `- 首见：${s.etymology.firstAttestation}`, `- 现代核心义：${s.etymology.modernMeaning}`, `- 共时构词：${s.etymology.synchronic}`, `- 历时构词：${s.etymology.diachronic}`, `- 直接来源：${s.etymology.directSource}`, `- 更深词根：${s.etymology.deeperRoot}`, `- 借词背景：${s.etymology.borrowing}`, "", "### 时间轴", "", ...s.etymology.timeline.map((t) => `- **${t.period}**｜${t.form}：${t.change}`), "", `### 同根词家族`, "", s.etymology.familyNarrative, "", `### 写作应用`, "", s.etymology.writingNotes, "", `### 存疑与待考`, "", s.etymology.uncertainties, "", "### 参考来源", "", ...s.etymology.sources.map((x) => `- [${x.title}](${x.url})`), "");
  lines.push(`## 12 · 检查清单`, "", "> AI 自检：", ...(entry.review.unverified.length ? entry.review.unverified.map((x) => `- 未验证：${x}`) : ["- 未验证：无"]), ...(entry.review.warnings.length ? entry.review.warnings.map((x) => `- 风险：${x}`) : []), "", "> 42 项人工检查表请在网页中勾选；勾选不会自动改状态。", "");
  return lines.join("\n");
}

function setSearchMode(mode) {
  if (state.staticMode || state.offlineMode) mode = "basic";
  state.searchMode = mode === "full" ? "full" : "basic";
  localStorage.setItem("wa:searchMode", state.searchMode);
  $$("#searchMode [data-search-mode]").forEach((b) => {
    b.classList.toggle("active", b.dataset.searchMode === state.searchMode);
    if ((state.staticMode || state.offlineMode) && b.dataset.searchMode === "full") b.classList.add("hidden");
  });
  const label = $("#generateBtn span");
  if (label) label.textContent = state.searchMode === "full" ? "开始解剖" : "查看词条";
}

function renderStaticEntry(payload) {
  const card = payload.card;
  state.currentCard = card;
  state.entry = null;
  if (state.scope !== card.scope) setScope(card.scope);
  state.scope = card.scope;
  $("#scopeSelect").value = card.scope;
  $("#emptyState").classList.add("hidden");
  $("#errorPanel").classList.add("hidden");
  $("#result").classList.add("hidden");
  $("#loading").classList.add("hidden");
  $("#staticResult").classList.remove("hidden");
  $("#staticKicker").textContent = `STATIC CARD · ${card.scopeName || card.scope}`;
  $("#staticWord").textContent = card.word;
  $("#staticIpa").textContent = card.phon || "—";
  $("#staticMeaning").textContent = card.meaning || card.brief || "无";
  $("#staticBadges").innerHTML = [
    ...(card.pos || []).map((p) => badge(p)),
    card.topic ? badge(card.topic, "green") : "",
    payload.hasFull ? badge("已有完整解剖", "accent") : badge("基础卡", "gold"),
  ].join("");
  const fullButton = (!state.staticMode && !state.offlineMode || payload.hasFull)
    ? `<button type="button" class="primary-btn" id="staticFull">${payload.hasFull ? "打开完整解剖" : "生成完整解剖"}</button>`
    : "";
  const note = state.staticMode
    ? "静态版：这是预置词汇卡，不调用模型。背单词、测验、生词本都能直接用；完整 12 层解剖只对已缓存词条开放。"
    : state.offlineMode
      ? "离线模式：这是预置词汇卡，不调用模型。要生成完整 12 层，请到「接口」里切回联网。"
      : "这是预置词汇卡，不调用模型。5,829 条四级词/词组都已带释义；音标、例句、词根、同义和主题有就一并预置，没有的留空。背单词、测验、生词本都能直接用。完整 12 层解剖需要 AI 生成，第一次约 2–3 分钟。";
  $("#staticBody").innerHTML = `
    <div class="static-grid">
      <div class="static-cell"><span class="mini-label">音标</span><strong>${esc(card.phon || "—")}</strong></div>
      <div class="static-cell"><span class="mini-label">词性</span><strong>${esc((card.pos || []).join(" / ") || "无")}</strong></div>
      <div class="static-cell"><span class="mini-label">范围</span><strong>${esc(card.scopeName || card.scope)}</strong></div>
    </div>
    ${card.en ? `<div class="static-example"><span class="mini-label">例句</span><p>${esc(card.en)}${card.zh ? `<em>${esc(card.zh)}</em>` : ""}</p></div>` : ""}
    <div class="static-grid">
      <div class="static-cell"><span class="mini-label">词根</span><strong>${esc(card.root || "无")}</strong></div>
      <div class="static-cell"><span class="mini-label">同义</span><strong>${esc(card.syn || "无")}</strong></div>
      <div class="static-cell"><span class="mini-label">主题</span><strong>${esc(card.topic || "无")}</strong></div>
    </div>
    <div class="static-note"><strong>预置词汇卡。</strong><br>${note}</div>
    <div class="static-actions">
      ${fullButton}
      <button type="button" class="ghost-btn" id="staticStudy">顺序背词</button>
      <button type="button" class="ghost-btn" id="staticQuiz">测验这个词</button>
    </div>`;
  $("#staticStar").textContent = isStarred(card.word, card.scope) ? "★ 已在生词本" : "☆ 加入生词本";
  $("#staticStar").classList.toggle("is-starred", isStarred(card.word, card.scope));
  $("#staticStar").onclick = () => {
    toggleStar(card);
    $("#staticStar").textContent = isStarred(card.word, card.scope) ? "★ 已在生词本" : "☆ 加入生词本";
    $("#staticStar").classList.toggle("is-starred", isStarred(card.word, card.scope));
  };
  $("#staticFull")?.addEventListener("click", () => {
    setSearchMode("full");
    generate(card.word, { scope: card.scope });
  });
  $("#staticStudy")?.addEventListener("click", () => {
    setScope(card.scope);
    openStudy("seq");
  });
  $("#staticQuiz")?.addEventListener("click", () => {
    setScope(card.scope);
    openQuiz("choice");
  });
  history.replaceState(null, "", `?word=${encodeURIComponent(card.word)}&scope=${encodeURIComponent(card.scope)}`);
  document.title = `${card.word} · 词源解剖室`;
  $("#staticResult").scrollIntoView({ behavior: "auto", block: "start" });
}

async function showBasic(word, opts = {}) {
  if (state.loading) return;
  const normalized = String(word || "").trim().toLowerCase();
  if (!normalized) return;
  if (opts.scope) setScope(opts.scope);
  $("#wordInput").value = normalized;
  hideSuggestions();
  try {
    const payload = await fetchJson(`/api/lookup?word=${encodeURIComponent(normalized)}&scope=${encodeURIComponent(state.scope)}`);
    renderStaticEntry(payload);
  } catch (error) {
    if (error.status === 404) {
      showError({ data: { error: { code: "OUT_OF_SCOPE", suggestions: [] } }, message: error.message });
    } else {
      showError(error);
    }
  }
}

function searchWord(word, opts = {}) {
  if (state.searchMode === "basic" && !opts.full) return showBasic(word, opts);
  return generate(word, opts);
}

async function generate(word, opts = {}) {
  if (state.loading) return;
  const normalized = String(word || "").trim().toLowerCase();
  if (!normalized) return;
  if (opts.scope) setScope(opts.scope);
  $("#staticResult").classList.add("hidden");
  $("#wordInput").value = normalized;
  hideSuggestions();
  setLoading(normalized);
  try {
    const payload = await fetchJson("/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ word: normalized, scope: state.scope }),
    });
    await sleep(260);
    finishLoading(true);
    renderEntry(payload);
  } catch (error) {
    const code = error.data?.error?.code;
    if (code === "SCOPE_MISMATCH" && error.data.error.correctScope && opts._retried !== true) {
      setScope(error.data.error.correctScope);
      finishLoading(false);
      return generate(normalized, { scope: error.data.error.correctScope, _retried: true });
    }
    showError(error);
  }
}

function selectSuggestion(index) {
  const item = state.suggestions[index];
  if (!item) return;
  $("#wordInput").value = item.word;
  hideSuggestions();
  searchWord(item.word, { scope: item.scope });
}

function moveSuggestion(delta) {
  if (!state.suggestions.length) return;
  const count = state.suggestions.length;
  state.suggestionIndex = (state.suggestionIndex + delta + count) % count;
  $$(".suggestion", $("#suggestions")).forEach((el, i) => el.classList.toggle("active", i === state.suggestionIndex));
  const active = $(".suggestion.active", $("#suggestions"));
  active?.scrollIntoView({ block: "nearest" });
}

function bindStaticEvents() {
  $("#searchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const word = $("#wordInput").value.trim().toLowerCase();
    if (!word) {
      $("#wordInput").focus();
      $("#wordInput").animate?.([{ transform: "translateX(-3px)" }, { transform: "translateX(3px)" }, { transform: "translateX(0)" }], { duration: 180 });
      return;
    }
    searchWord(word);
  });

  $("#scopeSelect").addEventListener("change", (event) => {
    setScope(event.target.value);
  });
  $$("#searchMode [data-search-mode]").forEach((btn) => {
    btn.addEventListener("click", () => setSearchMode(btn.dataset.searchMode));
  });

  $("#wordInput").addEventListener("input", scheduleSearch);
  $("#wordInput").addEventListener("focus", () => {
    if ($("#wordInput").value.trim()) scheduleSearch();
  });
  $("#wordInput").addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hideSuggestions();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveSuggestion(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveSuggestion(-1);
      return;
    }
    if (event.key === "Enter" && state.suggestionIndex >= 0) {
      event.preventDefault();
      selectSuggestion(state.suggestionIndex);
    }
  });
  $("#suggestions").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-word]");
    if (!btn) return;
    selectSuggestion(Number(btn.dataset.index));
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".word-field")) hideSuggestions();
  });

  $("#quickWords").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-word]");
    if (!btn) return;
    setScope(btn.dataset.scope);
    $("#wordInput").value = btn.dataset.word;
    searchWord(btn.dataset.word);
  });

  $("#historyWords").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-word]");
    if (!btn) return;
    setScope(btn.dataset.scope);
    $("#wordInput").value = btn.dataset.word;
    searchWord(btn.dataset.word);
  });

  $("#errorActions").addEventListener("click", (event) => {
    const btn = event.target.closest("button");
    if (!btn) return;
    if (btn.dataset.suggestWord) {
      $("#wordInput").value = btn.dataset.suggestWord;
      searchWord(btn.dataset.suggestWord);
    } else if (btn.dataset.demoWord) {
      $("#wordInput").value = btn.dataset.demoWord;
      searchWord(btn.dataset.demoWord);
    } else if (btn.dataset.switchScope) {
      setScope(btn.dataset.switchScope);
      searchWord($("#wordInput").value.trim().toLowerCase(), { scope: btn.dataset.switchScope });
    } else if (btn.dataset.openMethod) {
      openMethod();
    }
  });

  $("#methodBtn").addEventListener("click", openMethod);
  $("#studyBtn").addEventListener("click", () => openStudy("seq"));
  $("#quizBtn").addEventListener("click", () => openQuiz(state.quiz.type || "choice"));
  $("#wordbookBtn").addEventListener("click", openWordbook);
  $("#accountBtn").addEventListener("click", openAccount);
  $("#settingsBtn").addEventListener("click", openSettings);
  $("#closeSettings").addEventListener("click", () => closeModal("settingsOverlay"));
  $("#settingsForm").addEventListener("submit", saveSettings);
  $("#testSettings").addEventListener("click", testSettings);
  $$(".settings-mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => setOfflineMode(btn.dataset.settingsMode === "offline"));
  });
  $("#closeStudy").addEventListener("click", () => closeModal("studyOverlay"));
  $$(".study-tab").forEach((btn) => {
    btn.addEventListener("click", () => openStudy(btn.dataset.studyMode));
  });
  $("#closeQuiz").addEventListener("click", () => closeModal("quizOverlay"));
  $("#closeWordbook").addEventListener("click", () => closeModal("wordbookOverlay"));
  $("#closeAccount").addEventListener("click", () => closeModal("accountOverlay"));
  $("#quizScope").addEventListener("change", (event) => {
    setScope(event.target.value);
    openQuiz(state.quiz.type || "choice");
  });
  $$(".quiz-tab").forEach((btn) => {
    btn.addEventListener("click", () => openQuiz(btn.dataset.quizType));
  });
  $$(".account-tab").forEach((btn) => {
    btn.addEventListener("click", () => setAuthTab(btn.dataset.authTab));
  });
  $("#authForm").addEventListener("submit", submitAuth);
  $("#logoutBtn").addEventListener("click", logout);
  $("#studyScope").addEventListener("change", (event) => {
    setScope(event.target.value);
    openStudy(state.study.mode === "random" ? "random" : "seq");
  });
  $("#reviewStars").addEventListener("click", () => {
    closeModal("wordbookOverlay");
    openStudy("wrong");
  });
  $("#exportStars").addEventListener("click", exportStars);
  $("#importStarsBtn").addEventListener("click", () => $("#importStarsInput").click());
  $("#importStarsInput").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    await importStars(file);
    event.target.value = "";
  });
  $("#clearStars").addEventListener("click", () => {
    if (!state.stars.length) return;
    if (!window.confirm("清空生词本？此操作不可撤销。")) return;
    saveStars([]);
    renderWordbook();
    syncStarButtons();
    toast("生词本已清空");
  });
  $("#wordbookList").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-wb-action]");
    if (!btn) return;
    const word = btn.dataset.word;
    const scope = btn.dataset.scope;
    if (btn.dataset.wbAction === "remove") {
      const item = state.stars.find((x) => starKey(x.word, x.scope) === starKey(word, scope));
      if (item) toggleStar(item);
      renderWordbook();
    } else {
      closeModal("wordbookOverlay");
      $("#wordInput").value = word;
      if (state.staticMode) showBasic(word, { scope });
      else generate(word, { scope });
    }
  });
  $("#starResult").addEventListener("click", () => {
    if (!state.entry) return;
    toggleStar({ word: state.entry.word, scope: state.scope, brief: state.entry.coreMeaning, meaning: state.entry.coreMeaning });
  });
  $$(".overlay").forEach((overlay) => {
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) closeModal(overlay.id);
    });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!$("#studyOverlay").classList.contains("hidden")) closeModal("studyOverlay");
    else if (!$("#quizOverlay").classList.contains("hidden")) closeModal("quizOverlay");
    else if (!$("#wordbookOverlay").classList.contains("hidden")) closeModal("wordbookOverlay");
    else if (!$("#accountOverlay").classList.contains("hidden")) closeModal("accountOverlay");
    else if (!$("#settingsOverlay").classList.contains("hidden")) closeModal("settingsOverlay");
  });
  $("#closeDialog").addEventListener("click", closeMethod);
  $("#methodDialog").addEventListener("click", (event) => {
    if (event.target === $("#methodDialog")) closeMethod();
  });
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-open-method]")) openMethod();
    if (event.target.closest("[data-demo-word]")) {
      const word = event.target.closest("[data-demo-word]").dataset.demoWord;
      $("#wordInput").value = word;
      searchWord(word);
    }
  });

  $("#expandAll").addEventListener("click", () => setAllSections(true));
  $("#collapseAll").addEventListener("click", () => setAllSections(false));
  $("#exportMd").addEventListener("click", () => {
    if (!state.entry) return;
    downloadText(`${state.entry.word}-word-atlas.md`, entryToMarkdown(state.entry));
    toast("Markdown 已开始下载");
  });
  $("#copyJson").addEventListener("click", async () => {
    if (!state.entry) return;
    const text = JSON.stringify(state.entry, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      toast("JSON 已复制");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast("JSON 已复制");
    }
  });
}

async function init() {
  bindStaticEvents();
  try {
    const data = await fetchJson("/api/words");
    state.scopes = data.scopes || [];
    state.demoMode = Boolean(data.demoMode);
    state.staticMode = Boolean(data.staticMode);
    state.demoWords = (data.demoWords || []).map((w) => typeof w === "string" ? { word: w, scope: "c4" } : w);
    state.model = data.model || "demo";
    state.total = data.total || state.scopes.reduce((n, s) => n + (s.count || 0), 0);
    state.stars = loadStars();
    $("#wordCount").textContent = String(state.total);
    $("#scopeCount").textContent = String(state.scopes.length);
    renderScopes();
    renderStudyScopes();
    renderQuizScopes();
    updateWordbookCount();
    renderAuthState();
    setSearchMode(state.searchMode);
    setScope(state.scopes[0]?.id || "c4");
    updateMode();
    renderHistory();
    await loadMe();

    const params = new URLSearchParams(location.search);
    const seed = params.get("word");
    const seedScope = params.get("scope");
    if (seed) {
      if (seedScope) setScope(seedScope);
      $("#wordInput").value = seed;
      await searchWord(seed, { scope: state.scope });
    }
  } catch (error) {
    $("#emptyState").classList.add("hidden");
    $("#errorPanel").classList.remove("hidden");
    $("#errorTitle").textContent = "词表服务没有启动";
    $("#errorMessage").textContent = "请确认本地服务正在运行：node server.mjs。";
  }
}

init();
