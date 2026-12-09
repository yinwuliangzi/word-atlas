/*
 * Static API shim for the GitHub Pages build.
 * It intercepts /api/* calls and answers them from ./data/*.json.
 * No backend, no model calls, no account sync.
 */
(() => {
  const realFetch = window.fetch.bind(window);
  const jsonHeaders = { "content-type": "application/json; charset=utf-8" };
  let wordsPromise = null;
  let fullPromise = null;

  function normalize(value) {
    return String(value || "").trim().toLowerCase();
  }

  function json(data, status = 200) {
    return new Response(JSON.stringify(data), { status, headers: jsonHeaders });
  }

  function apiError(status, code, message, details = {}) {
    return json({ error: { code, message, ...details } }, status);
  }

  async function loadWords() {
    if (!wordsPromise) {
      wordsPromise = realFetch("./data/words.json").then((res) => {
        if (!res.ok) throw new Error("无法读取 words.json");
        return res.json();
      }).then((data) => {
        const byScope = new Map();
        const byWord = new Map();
        for (const item of data.words) {
          if (!byScope.has(item.scope)) byScope.set(item.scope, []);
          byScope.get(item.scope).push(item);
          const key = normalize(item.word);
          if (!byWord.has(key)) byWord.set(key, []);
          byWord.get(key).push(item);
        }
        return { ...data, byScope, byWord, scopeIndex: new Map(data.scopes.map((s) => [s.id, s])) };
      });
    }
    return wordsPromise;
  }

  async function loadFull() {
    if (!fullPromise) {
      fullPromise = realFetch("./data/full-entries.json").then((res) => res.ok ? res.json() : {});
    }
    return fullPromise;
  }

  function getScope(data, id) {
    return data.scopeIndex.get(id);
  }

  function scopeWords(data, scopeId) {
    return data.byScope.get(scopeId) || [];
  }

  function toCard(data, item) {
    const scope = getScope(data, item.scope);
    return {
      word: item.word,
      scope: item.scope,
      scopeName: scope?.name || item.scope,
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

  function featuredFor(data, scopeId) {
    const scope = getScope(data, scopeId);
    const list = [];
    for (const word of scope?.featured || []) {
      const info = (data.byWord.get(normalize(word)) || []).find((x) => x.scope === scopeId);
      if (info) list.push({ word: info.word, scope: info.scope, brief: info.brief, pos: info.pos });
    }
    if (!list.length) {
      for (const info of scopeWords(data, scopeId).slice(0, 4)) {
        list.push({ word: info.word, scope: info.scope, brief: info.brief, pos: info.pos });
      }
    }
    return list;
  }

  function suggestionsFor(data, word, scopeId, limit = 8) {
    const q = normalize(word);
    if (!q) return featuredFor(data, scopeId).slice(0, limit);
    const pool = scopeWords(data, scopeId);
    const starts = [];
    const contains = [];
    for (const item of pool) {
      const w = normalize(item.word);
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

  function cachedKey(item) {
    return `${item.scope}__${normalize(item.word)}`;
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function makeChoice(data, correct, pool) {
    const options = [correct.meaning];
    const seen = new Set([correct.meaning]);
    const distractors = shuffle(pool.filter((w) => w.word !== correct.word && w.meaning && w.meaning !== correct.meaning));
    for (const item of distractors) {
      if (options.length >= 4) break;
      if (seen.has(item.meaning)) continue;
      seen.add(item.meaning);
      options.push(item.meaning);
    }
    while (options.length < 4) options.push("无");
    const shuffled = shuffle(options);
    return {
      type: "choice",
      word: correct.word,
      scope: correct.scope,
      scopeName: getScope(data, correct.scope)?.name || correct.scope,
      prompt: correct.word,
      phon: correct.phon || "",
      pos: correct.pos || [],
      options: shuffled,
      answerIndex: shuffled.indexOf(correct.meaning),
      answer: correct.meaning,
    };
  }

  function makeSpelling(data, correct) {
    return {
      type: "spelling",
      word: correct.word,
      scope: correct.scope,
      scopeName: getScope(data, correct.scope)?.name || correct.scope,
      prompt: correct.meaning || correct.brief || "无",
      phon: correct.phon || "",
      pos: correct.pos || [],
      answer: correct.word,
      firstLetter: correct.word.slice(0, 1),
      letters: correct.word.replace(/[^a-zA-Z]/g, "").length,
    };
  }

  async function readBody(init) {
    if (!init?.body) return {};
    if (typeof init.body === "string") return JSON.parse(init.body);
    return {};
  }

  async function handleApi(path, url, method, init) {
    const data = await loadWords();

    if (path === "/api/health") {
      return json({ ok: true, demoMode: false, staticMode: true, model: "offline", words: data.words.length });
    }

    if (path === "/api/words") {
      return json({
        scopes: data.scopes.map((s) => ({
          ...s,
          count: s.count || scopeWords(data, s.id).length,
          featured: featuredFor(data, s.id),
        })),
        demoMode: false,
        staticMode: true,
        demoWords: [],
        model: "offline",
        total: data.words.length,
      });
    }

    if (path === "/api/search") {
      const scopeId = String(url.searchParams.get("scope") || "c4");
      if (!getScope(data, scopeId)) return apiError(400, "SCOPE_REQUIRED", "请选择一个有效范围");
      const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit") || 8)));
      return json({ results: suggestionsFor(data, url.searchParams.get("q") || "", scopeId, limit) });
    }

    if (path === "/api/lookup") {
      const word = normalize(url.searchParams.get("word") || "");
      const scopeId = String(url.searchParams.get("scope") || "");
      const candidates = data.byWord.get(word) || [];
      if (!candidates.length) {
        return apiError(400, "OUT_OF_SCOPE", `“${word}” 不在当前词表中`, {
          suggestions: suggestionsFor(data, word, scopeId || "c4", 8).map((w) => w.word),
        });
      }
      const info = scopeId ? candidates.find((w) => w.scope === scopeId) : (candidates.find((w) => w.scope === "c4") || candidates[0]);
      if (!info) {
        const other = candidates[0];
        return apiError(400, "SCOPE_MISMATCH", `“${word}” 属于「${getScope(data, other.scope)?.name || other.scope}」`, {
          correctScope: other.scope,
        });
      }
      const full = (await loadFull())[cachedKey(info)];
      return json({ card: toCard(data, info), hasFull: Boolean(full), full: full?.entry || null });
    }

    if (path === "/api/study") {
      const scopeId = String(url.searchParams.get("scope") || "c4");
      if (!getScope(data, scopeId)) return apiError(400, "SCOPE_REQUIRED", "请选择一个有效范围");
      const limit = Math.max(1, Math.min(80, Number(url.searchParams.get("limit") || 40)));
      return json({
        scope: scopeId,
        scopeName: getScope(data, scopeId).name,
        cards: shuffle(scopeWords(data, scopeId)).slice(0, limit).map((x) => toCard(data, x)),
      });
    }

    if (path === "/api/study/seq") {
      const scopeId = String(url.searchParams.get("scope") || "c4");
      if (!getScope(data, scopeId)) return apiError(400, "SCOPE_REQUIRED", "请选择一个有效范围");
      const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));
      const limit = Math.max(1, Math.min(200, Number(url.searchParams.get("limit") || 50)));
      const pool = scopeWords(data, scopeId);
      if (url.searchParams.get("order") === "rev") {
        const end = Math.max(0, pool.length - offset);
        const start = Math.max(0, end - limit);
        return json({
          scope: scopeId,
          scopeName: getScope(data, scopeId).name,
          total: pool.length,
          offset,
          cards: pool.slice(start, end).reverse().map((x) => toCard(data, x)),
          done: start <= 0,
        });
      }
      const end = Math.min(offset + limit, pool.length);
      return json({
        scope: scopeId,
        scopeName: getScope(data, scopeId).name,
        total: pool.length,
        offset,
        cards: pool.slice(offset, end).map((x) => toCard(data, x)),
        done: end >= pool.length,
      });
    }

    if (path === "/api/cards") {
      const body = await readBody(init);
      const items = Array.isArray(body.items) ? body.items.slice(0, 200) : [];
      const cards = [];
      for (const item of items) {
        const word = normalize(item?.word);
        const scope = String(item?.scope || "");
        const info = (data.byWord.get(word) || []).find((x) => x.scope === scope);
        if (info) cards.push(toCard(data, info));
      }
      return json({ cards });
    }

    if (path === "/api/quiz") {
      const scopeId = String(url.searchParams.get("scope") || "c4");
      if (!getScope(data, scopeId)) return apiError(400, "SCOPE_REQUIRED", "请选择一个有效范围");
      const type = url.searchParams.get("type") === "spelling" ? "spelling" : "choice";
      const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit") || 10)));
      const pool = scopeWords(data, scopeId).filter((w) => w.meaning);
      const picked = shuffle(pool).slice(0, Math.min(limit, pool.length));
      return json({
        scope: scopeId,
        scopeName: getScope(data, scopeId).name,
        type,
        questions: picked.map((item) => type === "spelling" ? makeSpelling(data, item) : makeChoice(data, item, pool)),
      });
    }

    if (path === "/api/generate") {
      const body = await readBody(init);
      const word = normalize(body.word);
      const scope = String(body.scope || "");
      const info = (data.byWord.get(word) || []).find((x) => x.scope === scope);
      if (!info) return apiError(400, "OUT_OF_SCOPE", `“${word}” 不在当前词表中`);
      const full = (await loadFull())[cachedKey(info)];
      if (full) return json({ ...full, cached: true });
      return apiError(503, "STATIC_ONLY", "静态版只提供预置卡片；完整解剖只对已缓存词条开放。");
    }

    if (path === "/api/me") return json({ user: null, stars: [] });
    if (path === "/api/sync") return apiError(401, "LOGIN_REQUIRED", "静态版不支持账号同步。");
    if (path.startsWith("/api/auth/")) return apiError(503, "STATIC_AUTH", "静态版不支持登录/注册。");

    return apiError(404, "NOT_FOUND", "接口不存在");
  }

  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    const idx = url.pathname.indexOf("/api/");
    if (idx === -1) return realFetch(input, init);
    const path = url.pathname.slice(idx);
    const method = String(init.method || "GET").toUpperCase();
    try {
      return await handleApi(path, url, method, init);
    } catch (error) {
      return apiError(500, "STATIC_ERROR", error.message || "静态数据读取失败");
    }
  };
})();
