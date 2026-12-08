import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  systemPrompt,
  userPrompt,
  extractJson,
  validateEntry,
  normalizeEntry,
} from "./lib/schema.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const CACHE_DIR = path.join(DATA_DIR, "cache");
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";

loadEnv(path.join(ROOT, ".env"));

const LLM_API_KEY = (process.env.LLM_API_KEY || "").trim();
const LLM_BASE_URL = (process.env.LLM_BASE_URL || "https://api.deepseek.com").trim();
const LLM_MODEL = (process.env.LLM_MODEL || "deepseek-chat").trim();
const LLM_TIMEOUT = Number(process.env.LLM_TIMEOUT_MS || 120000);
const DEMO_MODE = !LLM_API_KEY;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function loadEnv(file) {
  try {
    const text = fs.readFileSync(file, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch {
    // .env is optional
  }
}

async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await fsp.readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}

async function writeJson(file, data) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(file, JSON.stringify(data, null, 2), "utf8");
}

const wordsData = await readJson(path.join(DATA_DIR, "words.json"), { scopes: [], words: [] });
const demoData = await readJson(path.join(DATA_DIR, "demo-entries.json"), {});
const scopeIndex = new Map(wordsData.scopes.map((s) => [s.id, s]));
const wordsByScope = new Map();
const allByWord = new Map();

for (const word of wordsData.words) {
  if (!wordsByScope.has(word.scope)) wordsByScope.set(word.scope, []);
  wordsByScope.get(word.scope).push(word);
  const key = word.word.toLowerCase();
  if (!allByWord.has(key)) allByWord.set(key, []);
  allByWord.get(key).push(word);
}

const demoWords = Object.keys(demoData)
  .map((word) => {
    const candidates = allByWord.get(word.toLowerCase()) || [];
    if (!candidates.length) return null;
    const c4 = candidates.find((w) => w.scope === "c4");
    return { word, scope: (c4 || candidates[0]).scope };
  })
  .filter(Boolean);

function normalizeWord(value) {
  return String(value || "").trim().toLowerCase();
}

function getScope(scopeId) {
  return scopeIndex.get(scopeId) || null;
}

function getWordInfo(word, scopeId = null) {
  const list = allByWord.get(normalizeWord(word)) || [];
  if (!list.length) return null;
  if (scopeId) return list.find((w) => w.scope === scopeId) || null;
  return list[0];
}

function findAnyWord(word) {
  return (allByWord.get(normalizeWord(word)) || [])[0] || null;
}

function scopeWords(scopeId) {
  return wordsByScope.get(scopeId) || [];
}

function featuredFor(scopeId) {
  const scope = getScope(scopeId);
  const list = [];
  for (const word of scope?.featured || []) {
    const info = getWordInfo(word, scopeId);
    if (info) list.push({ word: info.word, scope: info.scope, brief: info.brief, pos: info.pos });
  }
  if (!list.length) {
    for (const info of scopeWords(scopeId).slice(0, 4)) {
      list.push({ word: info.word, scope: info.scope, brief: info.brief, pos: info.pos });
    }
  }
  return list;
}

function suggestionsFor(word, scopeId, limit = 8) {
  const q = normalizeWord(word);
  if (!q) return featuredFor(scopeId).slice(0, limit);
  const pool = scopeWords(scopeId);
  const starts = [];
  const contains = [];
  for (const item of pool) {
    const w = item.word.toLowerCase();
    if (w.startsWith(q)) starts.push(item);
    else if (w.includes(q)) contains.push(item);
    if (starts.length >= limit) break;
  }
  return [...starts, ...contains].slice(0, limit).map((item) => ({
    word: item.word,
    scope: item.scope,
    brief: item.brief,
    pos: item.pos,
  }));
}

const STOP_CHARS = new Set("的一是在有和与或为等个这那其了着过被把对从向于及以之而也就都还又很更最");

function synTokens(item) {
  return new Set(
    String(item.syn || "")
      .toLowerCase()
      .split(/[,;，；/]/)
      .map((x) => x.trim())
      .filter(Boolean)
      .flatMap((x) => x.split(/\s+/))
      .filter(Boolean)
  );
}

function neighborsFor(wordInfo) {
  const targetSyn = synTokens(wordInfo);
  const targetChars = new Set([...String(wordInfo.meaning || "")].filter((ch) => /[\u4e00-\u9fff]/.test(ch) && !STOP_CHARS.has(ch)));
  const targetPos = new Set(wordInfo.pos || []);
  const pool = scopeWords(wordInfo.scope).filter((w) => w.word.toLowerCase() !== wordInfo.word.toLowerCase());

  const scored = pool.map((item) => {
    let score = 0;
    const itemSyn = synTokens(item);
    if (targetSyn.has(item.word.toLowerCase()) || itemSyn.has(wordInfo.word.toLowerCase())) score += 12;
    for (const token of targetSyn) {
      if (itemSyn.has(token)) score += 4;
    }
    let shared = 0;
    for (const ch of new Set([...String(item.meaning || "")])) {
      if (targetChars.has(ch)) shared += 1;
    }
    score += Math.min(shared, 6) * 0.7;
    const posOverlap = (item.pos || []).filter((p) => targetPos.has(p)).length;
    score += posOverlap * 2;
    if (wordInfo.topic && item.topic === wordInfo.topic) score += 2;
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score || a.item.word.localeCompare(b.item.word));
  const picked = scored.filter((x) => x.score > 0).slice(0, 12);
  if (picked.length < 8) {
    for (const item of pool) {
      if (picked.some((x) => x.item.word === item.word)) continue;
      picked.push({ item, score: 0 });
      if (picked.length >= 12) break;
    }
  }
  return picked.slice(0, 12).map(({ item }) => ({
    word: item.word,
    brief: item.brief,
    pos: item.pos,
    syn: item.syn,
    root: item.root,
  }));
}

function cachePath(scope, word) {
  return path.join(CACHE_DIR, `${scope}__${normalizeWord(word)}.json`);
}

async function readCache(scope, word) {
  return readJson(cachePath(scope, word), null);
}

async function writeCache(scope, word, payload) {
  await writeJson(cachePath(scope, word), payload);
}

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(body);
}

function apiError(res, status, code, message, extra = {}) {
  json(res, status, { error: { code, message, ...extra } });
}

async function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > limit) {
        reject(new Error("请求体过大"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error("请求体不是合法 JSON"));
      }
    });
    req.on("error", reject);
  });
}

function chatEndpoint() {
  const base = LLM_BASE_URL.replace(/\/+$/, "");
  return base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
}

async function callModel(messages) {
  const body = {
    model: LLM_MODEL,
    messages,
    temperature: 0.35,
    max_tokens: Number(process.env.LLM_MAX_TOKENS || 7500),
    response_format: { type: "json_object" },
  };

  const doFetch = async (payload) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT);
    try {
      return await fetch(chatEndpoint(), {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${LLM_API_KEY}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  let response = await doFetch(body);
  if (!response.ok) {
    const text = await response.text();
    if (body.response_format && (response.status === 400 || response.status === 422) && /response_format|json/i.test(text)) {
      delete body.response_format;
      response = await doFetch(body);
      if (!response.ok) {
        throw new Error(`模型接口错误 ${response.status}: ${(await response.text()).slice(0, 500)}`);
      }
    } else {
      throw new Error(`模型接口错误 ${response.status}: ${text.slice(0, 500)}`);
    }
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("模型没有返回内容");
  return { content, usage: data.usage || null };
}

async function generateEntry(wordInfo, scopeInfo) {
  const allowedNeighbors = neighborsFor(wordInfo);
  const messages = [
    { role: "system", content: systemPrompt() },
    {
      role: "user",
      content: userPrompt({
        word: wordInfo.word,
        scopeName: scopeInfo.name,
        brief: wordInfo.brief,
        pos: wordInfo.pos,
        allowedNeighbors,
        seed: wordInfo,
      }),
    },
  ];

  let lastErrors = [];
  let lastContent = "";

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const { content, usage } = await callModel(messages);
    lastContent = content;
    let parsed;
    try {
      parsed = extractJson(content);
    } catch (error) {
      lastErrors = [`JSON 解析失败：${error.message}`];
      messages.push({ role: "assistant", content });
      messages.push({
        role: "user",
        content: `上面的输出不是合法 JSON（${error.message}）。请只输出修正后的完整 JSON，不要解释，不要 Markdown。`,
      });
      continue;
    }

    const errors = validateEntry(normalizeEntry(parsed), wordInfo.word, allowedNeighbors);
    if (errors.length === 0) {
      return {
        entry: parsed,
        meta: {
          model: LLM_MODEL,
          usage,
          generatedAt: new Date().toISOString(),
          scope: scopeInfo.id,
          attempt,
        },
      };
    }

    lastErrors = errors;
    messages.push({ role: "assistant", content });
    messages.push({
      role: "user",
      content: `上面的 JSON 有以下结构问题，请逐条修正并输出完整 JSON；不要解释：
${errors.slice(0, 25).map((e, i) => `${i + 1}. ${e}`).join("\n")}`,
    });
  }

  const error = new Error("生成结果未通过结构校验");
  error.code = "VALIDATION_FAILED";
  error.details = lastErrors.slice(0, 25);
  error.raw = lastContent.slice(0, 2000);
  throw error;
}

function demoPayload(wordInfo, scopeInfo) {
  const entry = demoData[wordInfo.word.toLowerCase()];
  if (!entry) return null;
  return {
    entry,
    meta: {
      model: "demo",
      generatedAt: "2026-12-08T00:00:00.000Z",
      scope: scopeInfo.id,
      demo: true,
    },
  };
}

async function handleGenerate(req, res) {
  let body;
  try {
    body = await readBody(req);
  } catch (error) {
    return apiError(res, 400, "BAD_BODY", error.message);
  }

  const word = normalizeWord(body.word);
  const requestedScopeId = String(body.scope || "").trim();
  if (!word) return apiError(res, 400, "WORD_REQUIRED", "请输入一个单词");

  const candidates = allByWord.get(word) || [];
  if (!candidates.length) {
    return apiError(res, 400, "OUT_OF_SCOPE", `“${word}” 不在当前词表中`, {
      suggestions: suggestionsFor(word, requestedScopeId || "c4", 8).map((w) => w.word),
    });
  }

  const requestedScope = requestedScopeId ? getScope(requestedScopeId) : null;
  if (requestedScopeId && !requestedScope) {
    return apiError(res, 400, "SCOPE_REQUIRED", "请选择一个有效范围");
  }

  const wordInfo = requestedScope
    ? candidates.find((w) => w.scope === requestedScope.id)
    : (candidates.find((w) => w.scope === "c4") || candidates[0]);

  if (!wordInfo) {
    const other = candidates[0];
    return apiError(res, 400, "SCOPE_MISMATCH", `“${word}” 属于「${getScope(other.scope)?.name || other.scope}」，不属于「${requestedScope.name}」`, {
      correctScope: other.scope,
    });
  }

  const scopeInfo = getScope(wordInfo.scope);
  if (!scopeInfo) return apiError(res, 400, "SCOPE_REQUIRED", "词表的范围配置缺失");

  const cached = await readCache(scopeInfo.id, word);
  if (cached) {
    return json(res, 200, { ...cached, cached: true });
  }

  if (DEMO_MODE) {
    const payload = demoPayload(wordInfo, scopeInfo);
    if (payload) return json(res, 200, { ...payload, cached: false });
    return apiError(res, 503, "DEMO_ONLY", "当前是演示模式：还没有配置 LLM API key。", {
      demoWords,
      hint: "复制 .env.example 为 .env，填入 LLM_API_KEY 后重启服务即可生成全部词表。",
    });
  }

  try {
    const payload = await generateEntry(wordInfo, scopeInfo);
    await writeCache(scopeInfo.id, word, payload);
    return json(res, 200, { ...payload, cached: false });
  } catch (error) {
    console.error("[generate]", word, error.code || "", error.message, error.details || "");
    if (error.code === "VALIDATION_FAILED") {
      return apiError(res, 502, "VALIDATION_FAILED", "模型输出结构不完整，已重试一次。请稍后再试或换一个模型。", {
        details: error.details,
      });
    }
    if (String(error.message).includes("aborted")) {
      return apiError(res, 504, "LLM_TIMEOUT", "模型生成超时，请稍后再试。");
    }
    return apiError(res, 502, "LLM_ERROR", "模型生成失败，请检查 API 配置或稍后再试。", {
      detail: String(error.message).slice(0, 500),
    });
  }
}

async function handleWords(res) {
  return json(res, 200, {
    scopes: wordsData.scopes.map((s) => ({
      ...s,
      count: s.count || scopeWords(s.id).length,
      featured: featuredFor(s.id),
    })),
    demoMode: DEMO_MODE,
    demoWords,
    model: DEMO_MODE ? "demo" : LLM_MODEL,
    total: wordsData.words.length,
  });
}

async function handleSearch(res, url) {
  const q = normalizeWord(url.searchParams.get("q") || "");
  const scopeId = String(url.searchParams.get("scope") || "c4").trim();
  if (!getScope(scopeId)) return apiError(res, 400, "SCOPE_REQUIRED", "请选择一个有效范围");
  const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit") || 8)));
  return json(res, 200, { results: suggestionsFor(q, scopeId, limit) });
}

function toCard(item) {
  return {
    word: item.word,
    scope: item.scope,
    scopeName: getScope(item.scope)?.name || item.scope,
    phon: item.phon || "",
    pos: item.pos || [],
    posLabel: item.posLabel || (item.pos || []).join(" / "),
    brief: item.brief || item.meaning || "",
    meaning: item.meaning || item.brief || "",
    en: item.en || "",
    zh: item.zh || "",
    syn: item.syn || "",
    root: item.root || "",
    topic: item.topic || "",
  };
}

function shuffledCards(scopeId, limit) {
  const pool = scopeWords(scopeId).slice();
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, limit).map(toCard);
}

async function handleStudy(res, url) {
  const scopeId = String(url.searchParams.get("scope") || "c4").trim();
  if (!getScope(scopeId)) return apiError(res, 400, "SCOPE_REQUIRED", "请选择一个有效范围");
  const limit = Math.max(1, Math.min(80, Number(url.searchParams.get("limit") || 40)));
  return json(res, 200, {
    scope: scopeId,
    scopeName: getScope(scopeId).name,
    cards: shuffledCards(scopeId, limit),
  });
}

async function handleCards(req, res) {
  let body;
  try {
    body = await readBody(req);
  } catch (error) {
    return apiError(res, 400, "BAD_BODY", error.message);
  }
  const items = Array.isArray(body.items) ? body.items.slice(0, 200) : [];
  const cards = [];
  for (const item of items) {
    const word = normalizeWord(item?.word);
    const scope = String(item?.scope || "").trim();
    if (!word || !scope) continue;
    const info = getWordInfo(word, scope);
    if (info) cards.push(toCard(info));
  }
  return json(res, 200, { cards });
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  const filePath = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  try {
    const stat = await fsp.stat(filePath);
    if (!stat.isFile()) throw new Error("not a file");
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "content-type": MIME[ext] || "application/octet-stream",
      "cache-control": ext === ".html" ? "no-cache" : "public, max-age=60",
      "x-content-type-options": "nosniff",
    });
    fs.createReadStream(filePath).pipe(res);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    if (req.method === "GET" && url.pathname === "/api/health") {
      return json(res, 200, {
        ok: true,
        demoMode: DEMO_MODE,
        model: DEMO_MODE ? "demo" : LLM_MODEL,
        words: wordsData.words.length,
      });
    }
    if (req.method === "GET" && url.pathname === "/api/words") {
      return await handleWords(res);
    }
    if (req.method === "GET" && url.pathname === "/api/search") {
      return await handleSearch(res, url);
    }
    if (req.method === "GET" && url.pathname === "/api/study") {
      return await handleStudy(res, url);
    }
    if (req.method === "POST" && url.pathname === "/api/cards") {
      return await handleCards(req, res);
    }
    if (req.method === "POST" && url.pathname === "/api/generate") {
      return await handleGenerate(req, res);
    }
    if (url.pathname.startsWith("/api/")) {
      return apiError(res, 404, "NOT_FOUND", "接口不存在");
    }
    return await serveStatic(req, res);
  } catch (error) {
    console.error("[server]", error);
    if (!res.headersSent) apiError(res, 500, "INTERNAL", "服务器内部错误");
    else res.end();
  }
});

await fsp.mkdir(CACHE_DIR, { recursive: true });
server.listen(PORT, HOST, () => {
  console.log(`Word Atlas running at http://${HOST}:${PORT}`);
  console.log(`mode=${DEMO_MODE ? "demo" : `live (${LLM_MODEL})`} words=${wordsData.words.length}`);
});
