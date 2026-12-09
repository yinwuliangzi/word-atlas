import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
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
const ACCOUNTS_FILE = process.env.ACCOUNTS_FILE
  ? path.resolve(process.env.ACCOUNTS_FILE)
  : path.join(DATA_DIR, "accounts.json");
const SESSION_COOKIE = "wa_session";
const SESSION_DAYS = 30;
const GENERATION_PER_IP_HOUR = Number(process.env.GENERATION_PER_IP_HOUR || 6);
const GENERATION_DAILY_CAP = Number(process.env.GENERATION_DAILY_CAP || 120);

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
let accounts = await readJson(ACCOUNTS_FILE, { users: [] });
if (!Array.isArray(accounts.users)) accounts = { users: [] };
const sessions = new Map();
let persistQueue = Promise.resolve();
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

  const budget = generationBudget(req);
  if (!budget.ok) {
    return apiError(res, 429, "GENERATION_LIMIT", "今天/这小时的生成额度用完了，缓存词条不受影响。请稍后再试。", {
      retryAfter: budget.retryAfter,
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

async function handleStudySeq(res, url) {
  const scopeId = String(url.searchParams.get("scope") || "c4").trim();
  if (!getScope(scopeId)) return apiError(res, 400, "SCOPE_REQUIRED", "请选择一个有效范围");
  const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));
  const limit = Math.max(1, Math.min(200, Number(url.searchParams.get("limit") || 50)));
  const pool = scopeWords(scopeId);
  let cards;
  if (url.searchParams.get("order") === "rev") {
    const end = Math.max(0, pool.length - offset);
    const start = Math.max(0, end - limit);
    cards = pool.slice(start, end).reverse();
    return json(res, 200, {
      scope: scopeId,
      scopeName: getScope(scopeId).name,
      total: pool.length,
      offset,
      cards: cards.map(toCard),
      done: start <= 0,
    });
  }
  const end = Math.min(offset + limit, pool.length);
  return json(res, 200, {
    scope: scopeId,
    scopeName: getScope(scopeId).name,
    total: pool.length,
    offset,
    cards: pool.slice(offset, end).map(toCard),
    done: end >= pool.length,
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

async function handleLookup(res, url) {
  const word = normalizeWord(url.searchParams.get("word") || "");
  const scopeId = String(url.searchParams.get("scope") || "").trim();
  if (!word) return apiError(res, 400, "WORD_REQUIRED", "请输入一个单词");
  const candidates = allByWord.get(word) || [];
  if (!candidates.length) {
    return apiError(res, 400, "OUT_OF_SCOPE", `“${word}” 不在当前词表中`, {
      suggestions: suggestionsFor(word, scopeId || "c4", 8).map((w) => w.word),
    });
  }
  const info = scopeId ? candidates.find((w) => w.scope === scopeId) : (candidates.find((w) => w.scope === "c4") || candidates[0]);
  if (!info) {
    const other = candidates[0];
    return apiError(res, 400, "SCOPE_MISMATCH", `“${word}” 属于「${getScope(other.scope)?.name || other.scope}」，不属于当前范围`, {
      correctScope: other.scope,
    });
  }
  const cached = await readCache(info.scope, word);
  return json(res, 200, {
    card: toCard(info),
    hasFull: Boolean(cached),
    full: cached?.entry || null,
  });
}

function clientIp(req) {
  return String(req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"] || req.socket.remoteAddress || "local").split(",")[0].trim();
}

const authAttempts = new Map();
const generationAttempts = new Map();
let generationDay = new Date().toISOString().slice(0, 10);
let generationDayCount = 0;

function takeRate(map, key, limit, windowMs) {
  const now = Date.now();
  const arr = (map.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    map.set(key, arr);
    return { ok: false, retryAfter: Math.ceil((windowMs - (now - arr[0])) / 1000) };
  }
  arr.push(now);
  map.set(key, arr);
  return { ok: true, retryAfter: 0 };
}

function generationBudget(req) {
  const ip = clientIp(req);
  const hourly = takeRate(generationAttempts, ip, GENERATION_PER_IP_HOUR, 60 * 60 * 1000);
  if (!hourly.ok) return hourly;
  const today = new Date().toISOString().slice(0, 10);
  if (today !== generationDay) {
    generationDay = today;
    generationDayCount = 0;
  }
  if (generationDayCount >= GENERATION_DAILY_CAP) {
    return { ok: false, retryAfter: 3600 };
  }
  generationDayCount += 1;
  return { ok: true, retryAfter: 0 };
}

function parseCookies(req) {
  const raw = req.headers.cookie || "";
  const out = {};
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k) out[k] = decodeURIComponent(rest.join("="));
  }
  return out;
}

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 120000, 32, "sha256").toString("hex");
}

function publicUser(user) {
  return { id: user.id, username: user.username, createdAt: user.createdAt };
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, { userId, expiresAt: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000 });
  return token;
}

function setSessionCookie(req, res, token) {
  const host = String(req.headers.host || "");
  const publicHost = host && !/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host);
  const secure = req.headers["x-forwarded-proto"] === "https" || process.env.COOKIE_SECURE === "1" || publicHost;
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${SESSION_DAYS * 24 * 60 * 60}; SameSite=Lax${secure ? "; Secure" : ""}`);
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`);
}

function authUser(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return accounts.users.find((u) => u.id === session.userId) || null;
}

function persistAccounts() {
  persistQueue = persistQueue
    .then(async () => {
      await fsp.mkdir(path.dirname(ACCOUNTS_FILE), { recursive: true });
      const tmp = ACCOUNTS_FILE + ".tmp";
      await fsp.writeFile(tmp, JSON.stringify(accounts, null, 2), "utf8");
      await fsp.rename(tmp, ACCOUNTS_FILE);
    })
    .catch((error) => console.error("[accounts] persist failed", error));
  return persistQueue;
}

async function handleRegister(req, res) {
  const ip = clientIp(req);
  if (!takeRate(authAttempts, ip, 20, 15 * 60 * 1000).ok) {
    return apiError(res, 429, "AUTH_RATE", "操作太频繁，请稍后再试。");
  }
  let body;
  try {
    body = await readBody(req);
  } catch (error) {
    return apiError(res, 400, "BAD_BODY", error.message);
  }
  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  if (!/^[\p{L}\p{N}_-]{2,24}$/u.test(username)) {
    return apiError(res, 400, "BAD_USERNAME", "用户名需为 2–24 个字母、数字、下划线或中文。");
  }
  if (password.length < 6 || password.length > 128) {
    return apiError(res, 400, "BAD_PASSWORD", "密码至少 6 位。");
  }
  if (accounts.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    return apiError(res, 409, "USER_EXISTS", "这个用户名已经被注册。");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const user = {
    id: crypto.randomUUID(),
    username,
    salt,
    passwordHash: hashPassword(password, salt),
    stars: [],
    createdAt: new Date().toISOString(),
  };
  accounts.users.push(user);
  await persistAccounts();
  const token = createSession(user.id);
  setSessionCookie(req, res, token);
  return json(res, 200, { user: publicUser(user), stars: [] });
}

async function handleLogin(req, res) {
  const ip = clientIp(req);
  if (!takeRate(authAttempts, ip, 20, 15 * 60 * 1000).ok) {
    return apiError(res, 429, "AUTH_RATE", "操作太频繁，请稍后再试。");
  }
  let body;
  try {
    body = await readBody(req);
  } catch (error) {
    return apiError(res, 400, "BAD_BODY", error.message);
  }
  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  const user = accounts.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
  if (!user) return apiError(res, 401, "LOGIN_FAILED", "用户名或密码不对。");
  const actual = Buffer.from(hashPassword(password, user.salt), "hex");
  const expected = Buffer.from(user.passwordHash, "hex");
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    return apiError(res, 401, "LOGIN_FAILED", "用户名或密码不对。");
  }
  const token = createSession(user.id);
  setSessionCookie(req, res, token);
  return json(res, 200, { user: publicUser(user), stars: user.stars || [] });
}

async function handleLogout(req, res) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (token) sessions.delete(token);
  clearSessionCookie(res);
  return json(res, 200, { ok: true });
}

function handleMe(req, res) {
  const user = authUser(req);
  if (!user) return json(res, 200, { user: null, stars: [] });
  return json(res, 200, { user: publicUser(user), stars: user.stars || [] });
}

function handleSyncGet(req, res) {
  const user = authUser(req);
  if (!user) return apiError(res, 401, "LOGIN_REQUIRED", "请先登录。");
  return json(res, 200, { stars: user.stars || [] });
}

async function handleSyncPut(req, res) {
  const user = authUser(req);
  if (!user) return apiError(res, 401, "LOGIN_REQUIRED", "请先登录。");
  let body;
  try {
    body = await readBody(req);
  } catch (error) {
    return apiError(res, 400, "BAD_BODY", error.message);
  }
  const stars = [];
  const seen = new Set();
  for (const item of (Array.isArray(body.stars) ? body.stars : []).slice(0, 500)) {
    const word = normalizeWord(item?.word);
    const scope = String(item?.scope || "").trim();
    if (!word || !scope) continue;
    const key = `${scope}::${word}`;
    if (seen.has(key)) continue;
    const info = getWordInfo(word, scope);
    if (!info) continue;
    seen.add(key);
    stars.push({
      word: info.word,
      scope,
      brief: info.brief || info.meaning || "",
      meaning: info.meaning || info.brief || "",
      ts: Number(item.ts) || Date.now(),
    });
  }
  user.stars = stars;
  await persistAccounts();
  return json(res, 200, { stars });
}

function shuffledCopy(list) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makeChoiceQuestion(correct, pool) {
  const options = [correct.meaning];
  const seen = new Set([correct.meaning]);
  const distractors = shuffledCopy(pool.filter((w) => w.word !== correct.word && w.meaning && w.meaning !== correct.meaning));
  for (const item of distractors) {
    if (options.length >= 4) break;
    if (seen.has(item.meaning)) continue;
    seen.add(item.meaning);
    options.push(item.meaning);
  }
  while (options.length < 4) options.push("无");
  const shuffled = shuffledCopy(options);
  return {
    type: "choice",
    word: correct.word,
    scope: correct.scope,
    scopeName: getScope(correct.scope)?.name || correct.scope,
    prompt: correct.word,
    phon: correct.phon || "",
    pos: correct.pos || [],
    options: shuffled,
    answerIndex: shuffled.indexOf(correct.meaning),
    answer: correct.meaning,
  };
}

function makeSpellingQuestion(correct) {
  return {
    type: "spelling",
    word: correct.word,
    scope: correct.scope,
    scopeName: getScope(correct.scope)?.name || correct.scope,
    prompt: correct.meaning || correct.brief || "无",
    phon: correct.phon || "",
    pos: correct.pos || [],
    answer: correct.word,
    firstLetter: correct.word.slice(0, 1),
    letters: correct.word.replace(/[^a-zA-Z]/g, "").length,
  };
}

function handleQuiz(res, url) {
  const scopeId = String(url.searchParams.get("scope") || "c4").trim();
  if (!getScope(scopeId)) return apiError(res, 400, "SCOPE_REQUIRED", "请选择一个有效范围");
  const type = url.searchParams.get("type") === "spelling" ? "spelling" : "choice";
  const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit") || 10)));
  const pool = scopeWords(scopeId).filter((w) => w.meaning);
  if (!pool.length) return json(res, 200, { scope: scopeId, type, questions: [] });
  const picked = shuffledCopy(pool).slice(0, Math.min(limit, pool.length));
  const questions = picked.map((item) => type === "spelling" ? makeSpellingQuestion(item) : makeChoiceQuestion(item, pool));
  return json(res, 200, { scope: scopeId, scopeName: getScope(scopeId).name, type, questions });
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  if (pathname === "/exam" || pathname === "/exam/") pathname = "/exam.html";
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
    if (req.method === "GET" && url.pathname === "/api/study/seq") {
      return await handleStudySeq(res, url);
    }
    if (req.method === "POST" && url.pathname === "/api/cards") {
      return await handleCards(req, res);
    }
    if (req.method === "GET" && url.pathname === "/api/lookup") {
      return await handleLookup(res, url);
    }
    if (req.method === "GET" && url.pathname === "/api/quiz") {
      return handleQuiz(res, url);
    }
    if (req.method === "POST" && url.pathname === "/api/auth/register") {
      return await handleRegister(req, res);
    }
    if (req.method === "POST" && url.pathname === "/api/auth/login") {
      return await handleLogin(req, res);
    }
    if (req.method === "POST" && url.pathname === "/api/auth/logout") {
      return await handleLogout(req, res);
    }
    if (req.method === "GET" && url.pathname === "/api/me") {
      return handleMe(req, res);
    }
    if (req.method === "GET" && url.pathname === "/api/sync") {
      return handleSyncGet(req, res);
    }
    if (req.method === "PUT" && url.pathname === "/api/sync") {
      return await handleSyncPut(req, res);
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
