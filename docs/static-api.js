/*
 * Static API shim for the GitHub Pages build.
 * Data is split by scope so the first page only downloads the current scope.
 * No backend, no model calls, no account sync.
 */
(() => {
  const realFetch = window.fetch.bind(window);
  const jsonHeaders = { "content-type": "application/json; charset=utf-8" };
  let indexPromise = null;
  const scopePromises = new Map();
  let fullIndexPromise = null;
  const fullChunkPromises = new Map();

  function normalize(value) {
    return String(value || "").trim().toLowerCase();
  }

  function json(data, status = 200) {
    return new Response(JSON.stringify(data), { status, headers: jsonHeaders });
  }

  function apiError(status, code, message, details = {}) {
    return json({ error: { code, message, ...details } }, status);
  }

  async function loadIndex() {
    if (!indexPromise) {
      indexPromise = realFetch("./data/index.json").then((res) => {
        if (!res.ok) throw new Error("无法读取 index.json");
        return res.json();
      }).then((data) => ({
        ...data,
        scopeIndex: new Map(data.scopes.map((s) => [s.id, s])),
      }));
    }
    return indexPromise;
  }

  async function loadScope(scopeId) {
    if (!scopePromises.has(scopeId)) {
      scopePromises.set(scopeId, realFetch(`./data/${encodeURIComponent(scopeId)}.json`).then((res) => {
        if (!res.ok) throw new Error(`无法读取 ${scopeId}.json`);
        return res.json();
      }));
    }
    return scopePromises.get(scopeId);
  }

  function safeWord(value) {
    return String(value || "").trim().toLowerCase().replace(/[\\/]/g, "_");
  }

  async function loadFullIndex() {
    if (!fullIndexPromise) {
      fullIndexPromise = realFetch("./data/full/index.json").then((res) => res.ok ? res.json() : {});
    }
    return fullIndexPromise;
  }

  async function loadFullEntry(item) {
    const index = await loadFullIndex();
    const key = `${item.scope}__${safeWord(item.word)}`;
    const file = index[key];
    if (!file) return null;
    if (!fullChunkPromises.has(file)) {
      fullChunkPromises.set(file, realFetch(`./data/${file}`).then((res) => res.ok ? res.json() : {}));
    }
    const chunk = await fullChunkPromises.get(file);
    return chunk[key] || null;
  }

  function getScope(index, id) {
    return index.scopeIndex.get(id);
  }

  function toCard(index, item) {
    const scope = getScope(index, item.scope);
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

  function suggestionsFor(index, pool, word, scopeId, limit = 8) {
    const q = normalize(word);
    if (!q) {
      const scope = getScope(index, scopeId);
      return (scope?.featured || []).slice(0, limit);
    }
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

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function makeChoice(index, correct, pool) {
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
      scopeName: getScope(index, correct.scope)?.name || correct.scope,
      prompt: correct.word,
      phon: correct.phon || "",
      pos: correct.pos || [],
      options: shuffled,
      answerIndex: shuffled.indexOf(correct.meaning),
      answer: correct.meaning,
    };
  }

  function makeSpelling(index, correct) {
    return {
      type: "spelling",
      word: correct.word,
      scope: correct.scope,
      scopeName: getScope(index, correct.scope)?.name || correct.scope,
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
    const index = await loadIndex();

    if (path === "/api/health") {
      return json({ ok: true, demoMode: false, staticMode: true, model: "offline", words: index.total });
    }

    if (path === "/api/words") {
      return json({
        scopes: index.scopes,
        demoMode: false,
        staticMode: true,
        demoWords: [],
        model: "offline",
        total: index.total,
      });
    }

    if (path === "/api/search") {
      const scopeId = String(url.searchParams.get("scope") || "c4");
      if (!getScope(index, scopeId)) return apiError(400, "SCOPE_REQUIRED", "请选择一个有效范围");
      const pool = await loadScope(scopeId);
      const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit") || 8)));
      return json({ results: suggestionsFor(index, pool, url.searchParams.get("q") || "", scopeId, limit) });
    }

    if (path === "/api/lookup") {
      const word = normalize(url.searchParams.get("word") || "");
      const scopeId = String(url.searchParams.get("scope") || "");
      const scopes = scopeId ? [scopeId] : index.scopes.map((s) => s.id);
      let info = null;
      for (const id of scopes) {
        const pool = await loadScope(id);
        info = pool.find((x) => normalize(x.word) === word);
        if (info) break;
      }
      if (!info) {
        const c4 = await loadScope("c4");
        return apiError(400, "OUT_OF_SCOPE", `“${word}” 不在当前词表中`, {
          suggestions: suggestionsFor(index, c4, word, "c4", 8).map((w) => w.word),
        });
      }
      const full = await loadFullEntry(info);
      return json({ card: toCard(index, info), hasFull: Boolean(full), full: full?.entry || null });
    }

    if (path === "/api/study") {
      const scopeId = String(url.searchParams.get("scope") || "c4");
      if (!getScope(index, scopeId)) return apiError(400, "SCOPE_REQUIRED", "请选择一个有效范围");
      const limit = Math.max(1, Math.min(80, Number(url.searchParams.get("limit") || 40)));
      const pool = await loadScope(scopeId);
      return json({
        scope: scopeId,
        scopeName: getScope(index, scopeId).name,
        cards: shuffle(pool).slice(0, limit).map((x) => toCard(index, x)),
      });
    }

    if (path === "/api/study/seq") {
      const scopeId = String(url.searchParams.get("scope") || "c4");
      if (!getScope(index, scopeId)) return apiError(400, "SCOPE_REQUIRED", "请选择一个有效范围");
      const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));
      const limit = Math.max(1, Math.min(200, Number(url.searchParams.get("limit") || 50)));
      const pool = await loadScope(scopeId);
      if (url.searchParams.get("order") === "rev") {
        const end = Math.max(0, pool.length - offset);
        const start = Math.max(0, end - limit);
        return json({
          scope: scopeId,
          scopeName: getScope(index, scopeId).name,
          total: pool.length,
          offset,
          cards: pool.slice(start, end).reverse().map((x) => toCard(index, x)),
          done: start <= 0,
        });
      }
      const end = Math.min(offset + limit, pool.length);
      return json({
        scope: scopeId,
        scopeName: getScope(index, scopeId).name,
        total: pool.length,
        offset,
        cards: pool.slice(offset, end).map((x) => toCard(index, x)),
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
        if (!getScope(index, scope)) continue;
        const pool = await loadScope(scope);
        const info = pool.find((x) => normalize(x.word) === word);
        if (info) cards.push(toCard(index, info));
      }
      return json({ cards });
    }

    if (path === "/api/quiz") {
      const scopeId = String(url.searchParams.get("scope") || "c4");
      if (!getScope(index, scopeId)) return apiError(400, "SCOPE_REQUIRED", "请选择一个有效范围");
      const type = url.searchParams.get("type") === "spelling" ? "spelling" : "choice";
      const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit") || 10)));
      const pool = (await loadScope(scopeId)).filter((w) => w.meaning || w.brief);
      const picked = shuffle(pool).slice(0, Math.min(limit, pool.length));
      return json({
        scope: scopeId,
        scopeName: getScope(index, scopeId).name,
        type,
        questions: picked.map((item) => type === "spelling" ? makeSpelling(index, item) : makeChoice(index, item, pool)),
      });
    }

    if (path === "/api/generate") {
      const body = await readBody(init);
      const word = normalize(body.word);
      const scope = String(body.scope || "");
      if (!getScope(index, scope)) return apiError(400, "SCOPE_REQUIRED", "请选择一个有效范围");
      const pool = await loadScope(scope);
      const info = pool.find((x) => normalize(x.word) === word);
      if (!info) return apiError(400, "OUT_OF_SCOPE", `“${word}” 不在当前词表中`);
      const full = await loadFullEntry(info);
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
