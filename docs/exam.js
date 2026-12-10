const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const TABS = [
  ["writing", "01", "写作"],
  ["listening", "02", "听力"],
  ["matching", "03", "长篇阅读"],
  ["cloze", "04", "选词填空"],
  ["translation", "05", "翻译"],
  ["careful", "06", "仔细阅读"],
];

const STORAGE_KEY = "wa:exam:cet4-2024-06";

const state = {
  data: null,
  tab: "writing",
  outline: "",
  matching: {},
  matchingSubmitted: false,
  cloze: {},
  clozeSubmitted: false,
  careful: {},
  carefulSubmitted: false,
  translation: "",
  checks: {},
  listenMarks: {},
  listenRate: 1,
  listenChain: false,
  listenCurrent: "1",
  listenTimer: {
    left: 60,
    running: false,
    id: null,
  },
  timer: {
    left: 30 * 60,
    running: false,
    id: null,
  },
};

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    state.outline = saved.outline || "";
    state.matching = saved.matching || {};
    state.matchingSubmitted = Boolean(saved.matchingSubmitted);
    state.cloze = saved.cloze || {};
    state.clozeSubmitted = Boolean(saved.clozeSubmitted);
    state.careful = saved.careful || {};
    state.carefulSubmitted = Boolean(saved.carefulSubmitted);
    state.translation = saved.translation || "";
    state.checks = saved.checks || {};
    state.listenMarks = saved.listenMarks || {};
    state.listenRate = Number(saved.listenRate) || 1;
    state.listenChain = Boolean(saved.listenChain);
    state.listenCurrent = saved.listenCurrent || "1";
  } catch {
    // ignore corrupted storage
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    outline: state.outline,
    matching: state.matching,
    matchingSubmitted: state.matchingSubmitted,
    cloze: state.cloze,
    clozeSubmitted: state.clozeSubmitted,
    careful: state.careful,
    carefulSubmitted: state.carefulSubmitted,
    translation: state.translation,
    checks: state.checks,
    listenMarks: state.listenMarks,
    listenRate: state.listenRate,
    listenChain: state.listenChain,
    listenCurrent: state.listenCurrent,
  }));
}

function toast(message) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => el.classList.remove("show"), 1800);
}

function renderTabs() {
  const nav = $("#examTabs");
  nav.innerHTML = TABS.map(([id, num, label]) =>
    `<button type="button" class="exam-tab ${state.tab === id ? "active" : ""}" data-tab="${id}">
      <span>${num}</span>${label}
    </button>`).join("");
  $$(".exam-tab", nav).forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
}

function switchTab(tab) {
  if (!TABS.some(([id]) => id === tab)) tab = "writing";
  if (state.tab === "listening" && tab !== "listening") stopListening();
  state.tab = tab;
  location.hash = tab;
  renderTabs();
  render();
  renderProgress();
}

function renderProgress() {
  const matchingDone = Object.values(state.matching).filter(Boolean).length;
  const clozeDone = Object.values(state.cloze).filter(Boolean).length;
  const carefulDone = Object.values(state.careful).filter(Boolean).length;
  const listenMarked = Object.keys(state.listenMarks).length;
  $("#examProgress").innerHTML = `
    <span class="exam-chip">长篇匹配 <b>${matchingDone}/10</b></span>
    <span class="exam-chip">选词填空 <b>${clozeDone}/10</b></span>
    <span class="exam-chip">仔细阅读 <b>${carefulDone}/10</b></span>
    <span class="exam-chip">听力标记 <b>${listenMarked}</b></span>
    <span class="exam-chip">写作提纲 <b>${state.outline.trim() ? "已写" : "未写"}</b></span>
    <span class="exam-chip">翻译草稿 <b>${state.translation.trim() ? "已写" : "未写"}</b></span>`;
}

function diagnosisCard(d) {
  if (!d) return "";
  return `<aside class="exam-side">
    <h3>诊断书</h3>
    <p><b>分叉</b>　${esc(d.fork)}</p>
    <p><b>输入 / 输出</b>　${esc(d.io)}</p>
    <p><b>最关键</b>　${esc(d.key)}</p>
    <p><b>自检</b>　${esc(d.check)}</p>
  </aside>`;
}

function render() {
  const root = $("#examContent");
  if (!state.data) return;
  if (state.tab === "writing") root.innerHTML = renderWriting();
  else if (state.tab === "listening") root.innerHTML = renderListening();
  else if (state.tab === "matching") root.innerHTML = renderMatching();
  else if (state.tab === "cloze") root.innerHTML = renderCloze();
  else if (state.tab === "careful") root.innerHTML = renderCareful();
  else root.innerHTML = renderTranslation();
  bindTabEvents();
  renderProgress();
  updateClock();
}

function renderWriting() {
  const w = state.data.writing;
  return `<div class="exam-grid">
    <article class="exam-card">
      <div class="exam-kicker">WRITING · 30 MIN</div>
      <h2>真题</h2>
      <p class="exam-prompt">${esc(w.prompt)}</p>
      <div class="exam-tags">
        <span class="exam-tag accent">${esc(w.type)}</span>
        <span class="exam-tag">${esc(w.topic)}</span>
        <span class="exam-tag">120–180 words</span>
      </div>
      <div class="exam-timer">
        <span class="exam-clock" id="writingClock">30:00</span>
        <button type="button" class="exam-btn primary" id="timerStart">开始计时</button>
        <button type="button" class="exam-btn" id="timerReset">重置</button>
      </div>
      <div class="exam-actions">
        <button type="button" class="exam-btn" id="showOutline">看参考提纲</button>
        <button type="button" class="exam-btn" id="showModel">看参考范文</button>
      </div>
      <div id="writingExtra"></div>
    </article>
    ${diagnosisCard(w.diagnosis)}
  </div>
  <article class="exam-card">
    <h3>先写提纲（15 分钟）</h3>
    <p class="exam-sub">按「话题词 + 三个要点 + 每点一句英文」写，不写完整文章。</p>
    <textarea class="exam-textarea" id="writingOutline" placeholder="话题词：&#10;① 支持/现象：&#10;② 反对/原因：&#10;③ 我的立场/措施：">${esc(state.outline)}</textarea>
    <div class="exam-actions">
      <button type="button" class="exam-btn primary" id="saveOutline">保存提纲</button>
      <button type="button" class="exam-btn" id="checkWriting">自检三件事</button>
    </div>
    <div id="writingCheck"></div>
  </article>`;
}

function listenQuestions() {
  return state.data.listening.sections.flatMap((section) =>
    section.questions.map((q) => ({ ...q, section: section.title })));
}

function listenCurrentQuestion() {
  const all = listenQuestions();
  return all.find((q) => q.id === state.listenCurrent) || all[0];
}

function listenMarkCount(q) {
  return q.options.filter((o) => state.listenMarks[`${q.id}:${o.letter}`]).length;
}

function renderListening() {
  const l = state.data.listening;
  const all = listenQuestions();
  const current = listenCurrentQuestion();
  const currentIndex = Math.max(0, all.findIndex((q) => q.id === current.id));
  const total = all.length;
  const progress = ((currentIndex + 1) / total) * 100;
  const sectionChips = l.sections.map((s, i) => {
    const first = s.questions[0]?.id;
    const last = s.questions[s.questions.length - 1]?.id;
    return `<button type="button" class="listen-sec-btn" data-listen-section="${i}">${esc(s.title)}<span>Q${esc(first)}–${esc(last)}</span></button>`;
  }).join("");
  const blocks = l.sections.map((section, si) => {
    const first = section.questions[0]?.id;
    const last = section.questions[section.questions.length - 1]?.id;
    const questions = section.questions.map((q) => {
      const marked = listenMarkCount(q);
      const active = q.id === current.id ? " active" : "";
      const options = q.options.map((o) => {
        const eliminated = Boolean(state.listenMarks[`${q.id}:${o.letter}`]);
        return `<button type="button" class="listen-option${eliminated ? " eliminated" : ""}" data-qid="${esc(q.id)}" data-letter="${esc(o.letter)}" aria-pressed="${eliminated}">
          <b>${esc(o.letter)}</b><span>${esc(o.text)}</span>
        </button>`;
      }).join("");
      return `<div class="exam-q listen-q${active}" data-qid="${esc(q.id)}" id="listen-q-${esc(q.id)}">
        <div class="exam-q-head">
          <span class="exam-q-num">Q${esc(q.id)}</span>
          <span class="exam-q-text">Choose the best answer.</span>
          <span class="listen-q-mark">${marked ? `已排除 ${marked}` : ""}</span>
        </div>
        <div class="listen-options">${options}</div>
      </div>`;
    }).join("");
    return `<article class="exam-card listen-section" data-listen-section="${si}" id="listen-section-${si}">
      <div class="listen-section-head">
        <div><div class="exam-kicker">SECTION ${String.fromCharCode(65 + si)} · LISTENING</div><h2>${esc(section.title)}</h2></div>
        <span class="listen-range">Q${esc(first)}–${esc(last)}</span>
      </div>
      ${questions}
    </article>`;
  }).join("");

  return `<div class="exam-note"><strong>边界：</strong>${esc(l.note)}
    <br><strong>本地听力训练：</strong>选项朗读、逐题跳转、预读计时、排除标记，全部在浏览器本地完成，不调用 API。
    <br><strong>注意：</strong>当前题库没有真题音频和原文，所以这里朗读的是“选项”，不是整套听力音频；不伪造答案。</div>

    <div class="listen-dock" id="listenDock">
      <div class="listen-main">
        <button type="button" class="listen-play" id="listenPlay" aria-label="朗读当前题选项">▶</button>
        <div class="listen-now"><b id="listenNow">Q${esc(current.id)}</b><small id="listenNowSub">选项朗读 · 非真题音频 · ←/→ 切题</small></div>
        <div class="listen-jump">
          <button type="button" class="listen-skip" id="listenPrev" aria-label="上一题">←</button>
          <span id="listenPos">${currentIndex + 1} / ${total}</span>
          <button type="button" class="listen-skip" id="listenNext" aria-label="下一题">→</button>
        </div>
      </div>
      <div class="listen-tools">
        <label class="listen-rate">语速
          <select id="listenRate">
            ${[0.8, 1, 1.15, 1.3].map((r) => `<option value="${r}" ${state.listenRate === r ? "selected" : ""}>${r.toFixed(2)}×</option>`).join("")}
          </select>
        </label>
        <button type="button" class="listen-tool${state.listenChain ? " active" : ""}" id="listenChain">连续朗读</button>
        <button type="button" class="listen-tool" id="listenTimerStart">预读 60s</button>
        <span class="listen-timer" id="listenTimerText">01:00</span>
        <button type="button" class="listen-tool" id="listenClear">清除标记</button>
      </div>
      <div class="listen-bar"><i id="listenBar" style="width:${progress}%"></i></div>
    </div>

    <div class="listen-sections">${sectionChips}</div>
    ${blocks}

    <div class="exam-grid listen-help">
      <article class="exam-card">
        <div class="exam-kicker">HOW TO USE</div>
        <h2>听力怎么练</h2>
        <p class="exam-sub">先按「预读 60s」快速扫选项，再点「朗读当前题选项」做听觉辨认；听到不确定的选项就点一下标记排除。这里没有答案，所以只练预读和听觉定位，不冒充完整真题。</p>
        <div class="exam-actions">
          <button type="button" class="exam-btn" id="listenJumpFirst">回到 Q1</button>
          <button type="button" class="exam-btn" id="listenClearBottom">清除全部标记</button>
        </div>
      </article>
      ${diagnosisCard(l.diagnosis)}
    </div>

    <div class="exam-grid listen-prep">
      <article class="exam-card">
        <div class="exam-kicker">PRE-READ</div>
        <h2>先预读，再听</h2>
        <p class="exam-sub">只做三件事：找共同点、排除“等于没说”、由选项结构预判问法。不要先背选项。</p>
        <details class="exam-collapse"><summary>展开：Q1–Q7 预读示范</summary><div>${table(l.preview, ["题", "共同点", "预判问法", "听什么"])}</div></details>
        <details class="exam-collapse"><summary>展开：13 类“等于没说”</summary><div>${table([["—", "词/短语", "为什么信息量低"], ...l.emptyWords.map((x, i) => [String(i + 1), x[0], x[1]])], ["#", "词/短语", "为什么信息量低"])}</div></details>
        <details class="exam-collapse"><summary>展开：七级优先级</summary><div>${table(l.priority, ["优先级", "判据", "用法"])}</div></details>
      </article>
    </div>`;
}

let listenSpeaking = false;

function listenTotal() {
  return listenQuestions().length;
}

function stopListening() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  listenSpeaking = false;
  const timer = state.listenTimer;
  if (timer.id) clearInterval(timer.id);
  timer.id = null;
  timer.running = false;
  timer.left = 60;
  const play = $("#listenPlay");
  if (play) play.textContent = "▶";
  const timerText = $("#listenTimerText");
  if (timerText) timerText.textContent = "01:00";
  const timerBtn = $("#listenTimerStart");
  if (timerBtn) timerBtn.textContent = "预读 60s";
}

function updateListenDock() {
  const current = listenCurrentQuestion();
  if (!current) return;
  const all = listenQuestions();
  const index = Math.max(0, all.findIndex((q) => q.id === current.id));
  const pos = $("#listenPos");
  if (pos) pos.textContent = `${index + 1} / ${all.length}`;
  const now = $("#listenNow");
  if (now) now.textContent = `Q${current.id}`;
  const bar = $("#listenBar");
  if (bar) bar.style.width = `${((index + 1) / all.length) * 100}%`;
  $$(".listen-q").forEach((el) => el.classList.toggle("active", el.dataset.qid === current.id));
  $$(".listen-sec-btn").forEach((btn) => {
    const section = state.data.listening.sections[Number(btn.dataset.listenSection)];
    const active = section?.questions.some((q) => q.id === current.id);
    btn.classList.toggle("active", active);
  });
}

function selectListenQuestion(qid, shouldScroll = true) {
  const all = listenQuestions();
  const current = all.find((q) => q.id === qid);
  if (!current) return;
  state.listenCurrent = current.id;
  saveState();
  updateListenDock();
  if (shouldScroll) {
    $(`#listen-q-${current.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function listenStep(delta) {
  const all = listenQuestions();
  const index = all.findIndex((q) => q.id === state.listenCurrent);
  const next = all[Math.max(0, Math.min(all.length - 1, index + delta))];
  if (!next) return;
  selectListenQuestion(next.id);
  if (delta > 0 && index === all.length - 1) toast("已经是最后一题");
  if (delta < 0 && index === 0) toast("已经是第一题");
}

function currentListenText() {
  const q = listenCurrentQuestion();
  if (!q) return "";
  return `Question ${q.id}. ${q.options.map((o) => `${o.letter}. ${o.text}`).join(" ")}`;
}

function speakCurrentListen() {
  if (!("speechSynthesis" in window)) {
    toast("当前浏览器不支持语音朗读，请用 Edge / Chrome / Safari");
    return;
  }
  window.speechSynthesis.cancel();
  const text = currentListenText();
  if (!text) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = Number(state.listenRate) || 1;
  utterance.pitch = 1;
  const voices = window.speechSynthesis.getVoices();
  const english = voices.find((v) => /^en(-|_)/i.test(v.lang));
  if (english) utterance.voice = english;
  listenSpeaking = true;
  const play = $("#listenPlay");
  if (play) play.textContent = "⏸";
  utterance.onend = () => {
    listenSpeaking = false;
    if (play) play.textContent = "▶";
    if (state.listenChain) {
      const all = listenQuestions();
      const index = all.findIndex((q) => q.id === state.listenCurrent);
      if (index >= 0 && index < all.length - 1) {
        selectListenQuestion(all[index + 1].id, false);
        setTimeout(() => {
          if (state.tab === "listening" && state.listenChain) speakCurrentListen();
        }, 550);
      }
    }
  };
  utterance.onerror = () => {
    listenSpeaking = false;
    if (play) play.textContent = "▶";
    toast("朗读失败，请检查系统英文语音");
  };
  window.speechSynthesis.speak(utterance);
}

function toggleListenSpeech() {
  if (!("speechSynthesis" in window)) {
    toast("当前浏览器不支持语音朗读");
    return;
  }
  if (window.speechSynthesis.speaking) {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      listenSpeaking = true;
      const play = $("#listenPlay");
      if (play) play.textContent = "⏸";
    } else {
      window.speechSynthesis.pause();
      listenSpeaking = false;
      const play = $("#listenPlay");
      if (play) play.textContent = "▶";
    }
    return;
  }
  speakCurrentListen();
}

function updateListenTimer() {
  const text = $("#listenTimerText");
  if (!text) return;
  const left = Math.max(0, state.listenTimer.left);
  text.textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  text.classList.toggle("warn", left <= 10);
}

function startListenTimer() {
  const timer = state.listenTimer;
  if (timer.running) {
    clearInterval(timer.id);
    timer.id = null;
    timer.running = false;
    timer.left = 60;
    $("#listenTimerStart").textContent = "预读 60s";
    updateListenTimer();
    return;
  }
  timer.running = true;
  timer.left = 60;
  $("#listenTimerStart").textContent = "停止预读";
  updateListenTimer();
  timer.id = setInterval(() => {
    timer.left -= 1;
    updateListenTimer();
    if (timer.left <= 0) {
      clearInterval(timer.id);
      timer.id = null;
      timer.running = false;
      $("#listenTimerStart").textContent = "重新预读";
      toast("预读时间到，开始听选项");
    }
  }, 1000);
}

function clearListenMarks() {
  state.listenMarks = {};
  saveState();
  $$(".listen-option").forEach((btn) => {
    btn.classList.remove("eliminated");
    btn.setAttribute("aria-pressed", "false");
  });
  $$(".listen-q-mark").forEach((el) => { el.textContent = ""; });
  renderProgress();
  toast("听力标记已清除");
}

function bindListeningEvents() {
  if (state.tab !== "listening") return;
  updateListenDock();
  $("#listenPlay")?.addEventListener("click", toggleListenSpeech);
  $("#listenPrev")?.addEventListener("click", () => listenStep(-1));
  $("#listenNext")?.addEventListener("click", () => listenStep(1));
  $("#listenRate")?.addEventListener("change", (event) => {
    state.listenRate = Number(event.target.value) || 1;
    saveState();
    if (listenSpeaking) speakCurrentListen();
  });
  $("#listenChain")?.addEventListener("click", () => {
    state.listenChain = !state.listenChain;
    $("#listenChain").classList.toggle("active", state.listenChain);
    saveState();
    toast(state.listenChain ? "连续朗读已开启" : "连续朗读已关闭");
  });
  $("#listenTimerStart")?.addEventListener("click", startListenTimer);
  $("#listenClear")?.addEventListener("click", clearListenMarks);
  $("#listenClearBottom")?.addEventListener("click", clearListenMarks);
  $("#listenJumpFirst")?.addEventListener("click", () => selectListenQuestion("1"));
  $$(".listen-sec-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const section = state.data.listening.sections[Number(btn.dataset.listenSection)];
      if (section?.questions[0]) selectListenQuestion(section.questions[0].id);
    });
  });
  $$(".listen-option").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = `${btn.dataset.qid}:${btn.dataset.letter}`;
      const next = !state.listenMarks[key];
      if (next) state.listenMarks[key] = true;
      else delete state.listenMarks[key];
      btn.classList.toggle("eliminated", next);
      btn.setAttribute("aria-pressed", String(next));
      const q = listenQuestions().find((item) => item.id === btn.dataset.qid);
      const mark = $(`#listen-q-${btn.dataset.qid} .listen-q-mark`);
      if (mark && q) mark.textContent = listenMarkCount(q) ? `已排除 ${listenMarkCount(q)}` : "";
      saveState();
      renderProgress();
    });
  });
}

function table(rows, headers) {
  return `<table class="exam-table"><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}

function renderMatching() {
  const m = state.data.matching;
  return `<div class="match-layout">
    <article class="match-passage" id="matchPassage">
      <div class="exam-kicker">SECTION B · MATCHING</div>
      <h2>${esc(m.title)}</h2>
      ${m.paragraphs.map((p) => `<div class="match-para"><div class="match-letter">${esc(p.letter)}</div><p>${esc(p.text)}</p></div>`).join("")}
    </article>
    <div>
      <article class="exam-card">
        <div class="exam-kicker">36–45 · 10 句</div>
        <h2>这句子出自哪一段？</h2>
        ${m.statements.map((s) => `
          <div class="match-item" data-id="${esc(s.id)}">
            <div class="match-head"><span class="match-num">${esc(s.id)}.</span><p class="match-text">${esc(s.text)}</p></div>
            <select class="match-select" data-id="${esc(s.id)}" aria-label="第 ${esc(s.id)} 题答案">
              <option value="">选择段落</option>
              ${m.paragraphs.map((p) => `<option value="${esc(p.letter)}" ${state.matching[s.id] === p.letter ? "selected" : ""}>${esc(p.letter)}</option>`).join("")}
            </select>
            <div class="match-feedback" data-feedback="${esc(s.id)}"></div>
          </div>`).join("")}
        <div class="exam-actions">
          <button type="button" class="exam-btn primary" id="submitMatching">提交</button>
          <button type="button" class="exam-btn" id="revealMatching">显示答案</button>
        </div>
        <div id="matchResult" class="cloze-result"></div>
      </article>
      ${diagnosisCard(m.diagnosis)}
    </div>
  </div>`;
}

function renderCloze() {
  const c = state.data.cloze;
  const bank = c.bank.map(([letter, word, pos]) =>
    `<div class="wordbank-item"><b>${esc(letter)}</b>${esc(word)} <span>${esc(pos)}</span></div>`).join("");
  const passage = c.paragraphs.map((p) => `<p>${clozeMarkup(p, c.bank)}</p>`).join("");
  return `<article class="exam-card">
      <div class="exam-kicker">SECTION A · CLOZE</div>
      <h2>选词填空</h2>
      <p class="exam-sub">从 A–O 中为 26–35 选词，每词只用一次。</p>
      <div class="cloze-passage">${passage}</div>
      <div class="wordbank">${bank}</div>
      <div class="exam-actions">
        <button type="button" class="exam-btn primary" id="submitCloze">提交</button>
        <button type="button" class="exam-btn" id="revealCloze">显示答案</button>
      </div>
      <div id="clozeResult" class="cloze-result"></div>
      <div id="clozeReasons"></div>
    </article>
    ${diagnosisCard(c.diagnosis)}
    <article class="exam-card">
      <h3>五大送分公式</h3>
      ${table(c.formulas, ["#", "结构", "填什么"])}
    </article>`;
}

function clozeMarkup(text, bank) {
  return esc(text).replace(/\[\[(\d+)\]\]/g, (_, n) => {
    const val = state.cloze[n] || "";
    return `<select class="cloze-blank" data-blank="${n}" aria-label="第 ${n} 空">
      <option value="">${n}</option>
      ${bank.map(([letter, word]) => `<option value="${esc(letter)}" ${val === letter ? "selected" : ""}>${esc(letter)}) ${esc(word)}</option>`).join("")}
    </select>`;
  });
}

function renderCareful() {
  const c = state.data.careful;
  return `<div class="exam-note"><strong>定位：</strong>${esc(c.note)}</div>
    <details class="exam-collapse"><summary>展开：五步流程 / 六类标记 / 12 条判据 / 策略自检</summary><div>
      <h3>五步流程</h3>${table(c.steps, ["步", "时间", "动作", "具体做什么"])}
      <h3>六类标记</h3>${table(c.marks, ["#", "标什么", "信号", "命题强度"])}
      <h3>12 条硬判据</h3>${table(c.rules, ["#", "判据"])}
      <h3>策略自检</h3>${table(c.selfCheck, ["自检项", "结论", "说明"])}
    </div></details>
    <div class="careful-layout">
      <div class="careful-passages">
        ${c.passages.map((p) => `<article class="careful-passage">
          <div class="exam-kicker">${esc(p.label)}</div>
          <h2>${esc(p.title)}</h2>
          ${p.paragraphs.map((para) => `<p>${esc(para)}</p>`).join("")}
        </article>`).join("")}
      </div>
      <div class="careful-questions">
        <article class="exam-card">
          <div class="exam-kicker">46–55 · 10 题</div>
          <h2>仔细阅读</h2>
          ${c.passages.map((p) => `
            <div class="careful-group">${esc(p.label)}</div>
            ${p.questions.map((q) => `
              <div class="careful-q" data-q="${esc(q.id)}">
                <div class="careful-q-head"><span class="match-num">${esc(q.id)}.</span><p class="match-text">${esc(q.text)}</p></div>
                <div class="careful-options">
                  ${q.options.map((o) => `<label class="careful-option" data-option="${esc(o.letter)}">
                    <input type="radio" name="careful-${esc(q.id)}" value="${esc(o.letter)}" ${state.careful[q.id] === o.letter ? "checked" : ""}>
                    <span><b>${esc(o.letter)}</b>${esc(o.text)}</span>
                  </label>`).join("")}
                </div>
                <div class="match-feedback" data-feedback="${esc(q.id)}"></div>
              </div>`).join("")}
          `).join("")}
          <div class="exam-actions">
            <button type="button" class="exam-btn primary" id="submitCareful">提交</button>
            <button type="button" class="exam-btn" id="revealCareful">显示答案</button>
          </div>
          <div id="carefulResult" class="cloze-result"></div>
        </article>
        ${diagnosisCard(c.diagnosis)}
      </div>
    </div>`;
}

function renderTranslation() {
  const t = state.data.translation;
  const checks = [
    ["subject", "主谓一致"],
    ["tense", "时态统一"],
    ["number", "单复数"],
    ["omit", "没有漏译"],
  ];
  return `<div class="translation-grid">
    <article class="exam-card">
      <div class="exam-kicker">PART IV · TRANSLATION</div>
      <h2>中文原文</h2>
      <div class="translation-source"><p>${esc(t.source)}</p></div>
      <div class="exam-tags"><span class="exam-tag">文化负载词</span><span class="exam-tag">说明文</span><span class="exam-tag">现在时</span></div>
      <details class="exam-collapse"><summary>展开：逐句断句 / 主谓</summary><div>${table(t.sentences, ["中文句", "主干", "策略"])}</div></details>
      ${diagnosisCard(t.diagnosis)}
    </article>
    <article class="exam-card">
      <h3>你的译文</h3>
      <p class="exam-sub">先自己写，再对照参考译文。不要逐字直译。</p>
      <textarea class="exam-textarea tall" id="translationDraft" placeholder="在这里写译文…">${esc(state.translation)}</textarea>
      <div class="translation-meta"><span id="translationCount">0 words</span><span>目标：准确 + 连贯 + 错误少</span></div>
      <div class="checklist">
        ${checks.map(([id, label]) => `<label><input type="checkbox" data-check="${id}" ${state.checks[id] ? "checked" : ""}>${label}</label>`).join("")}
      </div>
      <div class="exam-actions">
        <button type="button" class="exam-btn primary" id="saveTranslation">保存译文</button>
        <button type="button" class="exam-btn" id="showReference">查看参考译文</button>
      </div>
      <div id="referenceBox"></div>
    </article>
  </div>`;
}

function bindTabEvents() {
  if (state.tab === "listening") {
    bindListeningEvents();
    return;
  }
  if (state.tab === "writing") {
    $("#writingOutline")?.addEventListener("input", (e) => {
      state.outline = e.target.value;
      saveState();
      renderProgress();
    });
    $("#saveOutline")?.addEventListener("click", () => {
      state.outline = $("#writingOutline").value;
      saveState();
      toast("提纲已保存");
    });
    $("#timerStart")?.addEventListener("click", startTimer);
    $("#timerReset")?.addEventListener("click", resetTimer);
    $("#showOutline")?.addEventListener("click", () => showWritingExtra("outline"));
    $("#showModel")?.addEventListener("click", () => showWritingExtra("model"));
    $("#checkWriting")?.addEventListener("click", () => {
      $("#writingCheck").innerHTML = `<div class="exam-note"><strong>三查：</strong>① 话题词在首段出现了吗？② 三段功能有没有重复？③ 末段有没有明确立场句？<br>${esc(state.data.writing.diagnosis.check)}</div>`;
    });
  }

  if (state.tab === "matching") {
    $$(".match-select").forEach((sel) => {
      sel.addEventListener("change", () => {
        state.matching[sel.dataset.id] = sel.value;
        state.matchingSubmitted = false;
        saveState();
        renderProgress();
        sel.classList.remove("correct", "wrong");
        const fb = $(`[data-feedback="${sel.dataset.id}"]`);
        if (fb) { fb.textContent = ""; fb.className = "match-feedback"; }
      });
    });
    $("#submitMatching")?.addEventListener("click", () => gradeMatching(false));
    $("#revealMatching")?.addEventListener("click", () => gradeMatching(true));
    if (state.matchingSubmitted) restoreMatchingMarks();
  }

  if (state.tab === "cloze") {
    $$(".cloze-blank").forEach((sel) => {
      sel.addEventListener("change", () => {
        state.cloze[sel.dataset.blank] = sel.value;
        state.clozeSubmitted = false;
        saveState();
        renderProgress();
        sel.classList.remove("correct", "wrong");
      });
    });
    $("#submitCloze")?.addEventListener("click", () => gradeCloze(false));
    $("#revealCloze")?.addEventListener("click", () => gradeCloze(true));
    if (state.clozeSubmitted) restoreClozeMarks();
  }

  if (state.tab === "careful") {
    $$(".careful-option input").forEach((input) => {
      input.addEventListener("change", () => {
        const qid = input.name.replace("careful-", "");
        state.careful[qid] = input.value;
        state.carefulSubmitted = false;
        saveState();
        renderProgress();
        const card = input.closest(".careful-q");
        $$(".careful-option", card).forEach((el) => el.classList.remove("correct", "wrong"));
        const fb = $(`[data-feedback="${qid}"]`);
        if (fb) { fb.textContent = ""; fb.className = "match-feedback"; }
      });
    });
    $("#submitCareful")?.addEventListener("click", () => gradeCareful(false));
    $("#revealCareful")?.addEventListener("click", () => gradeCareful(true));
    if (state.carefulSubmitted) restoreCarefulMarks();
  }

  if (state.tab === "translation") {
    const draft = $("#translationDraft");
    const count = () => {
      const words = draft.value.trim().split(/\s+/).filter(Boolean).length;
      $("#translationCount").textContent = `${words} words`;
    };
    draft?.addEventListener("input", () => {
      state.translation = draft.value;
      saveState();
      count();
      renderProgress();
    });
    count();
    $$(".checklist input").forEach((box) => {
      box.addEventListener("change", () => {
        state.checks[box.dataset.check] = box.checked;
        saveState();
      });
    });
    $("#saveTranslation")?.addEventListener("click", () => {
      state.translation = draft.value;
      saveState();
      toast("译文已保存");
    });
    $("#showReference")?.addEventListener("click", () => {
      $("#referenceBox").innerHTML = `<div class="exam-reveal"><h4>参考译文（非官方）</h4><p>${esc(state.data.translation.reference)}</p></div>`;
    });
  }
}

function showWritingExtra(kind) {
  const w = state.data.writing;
  if (kind === "outline") {
    $("#writingExtra").innerHTML = `<div class="exam-reveal"><h4>参考提纲</h4>${w.points.map((p) => `<p>· ${esc(p)}</p>`).join("")}<p><b>话题词：</b>${esc(w.topic)}</p></div>`;
    return;
  }
  $("#writingExtra").innerHTML = `<div class="exam-reveal"><h4>参考范文（非官方，约 150 词）</h4>${w.model.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`;
}

function startTimer() {
  if (state.timer.running) {
    clearInterval(state.timer.id);
    state.timer.running = false;
    $("#timerStart").textContent = "继续";
    return;
  }
  state.timer.running = true;
  $("#timerStart").textContent = "暂停";
  state.timer.id = setInterval(() => {
    state.timer.left -= 1;
    if (state.timer.left <= 0) {
      clearInterval(state.timer.id);
      state.timer.left = 0;
      state.timer.running = false;
      $("#timerStart").textContent = "开始计时";
    }
    updateClock();
  }, 1000);
  updateClock();
}

function resetTimer() {
  clearInterval(state.timer.id);
  state.timer.left = 30 * 60;
  state.timer.running = false;
  $("#timerStart").textContent = "开始计时";
  updateClock();
}

function updateClock() {
  const el = $("#writingClock");
  if (!el) return;
  const m = String(Math.floor(state.timer.left / 60)).padStart(2, "0");
  const s = String(state.timer.left % 60).padStart(2, "0");
  el.textContent = `${m}:${s}`;
  el.classList.toggle("warn", state.timer.left <= 5 * 60);
}

function gradeMatching(reveal) {
  const m = state.data.matching;
  let score = 0;
  m.statements.forEach((s) => {
    const sel = $(`.match-select[data-id="${s.id}"]`);
    if (!sel) return;
    if (reveal) {
      sel.value = s.answer;
      state.matching[s.id] = s.answer;
    }
    const ok = sel.value === s.answer;
    if (ok) score += 1;
    sel.classList.toggle("correct", ok);
    sel.classList.toggle("wrong", !ok);
    const fb = $(`[data-feedback="${s.id}"]`);
    if (fb) {
      fb.className = `match-feedback ${ok ? "ok" : "bad"}`;
      fb.textContent = ok ? `✓ ${s.answer} 段` : `✗ 正确答案 ${s.answer} 段 · ${s.evidence}`;
    }
  });
  state.matchingSubmitted = true;
  saveState();
  $("#matchResult").className = `cloze-result ${score === 10 ? "ok" : "bad"}`;
  $("#matchResult").textContent = `得分 ${score} / 10${reveal ? "（已显示答案）" : ""}`;
}

function restoreMatchingMarks() {
  const m = state.data.matching;
  let score = 0;
  m.statements.forEach((s) => {
    const sel = $(`.match-select[data-id="${s.id}"]`);
    if (!sel || !sel.value) return;
    const ok = sel.value === s.answer;
    if (ok) score += 1;
    sel.classList.toggle("correct", ok);
    sel.classList.toggle("wrong", !ok);
    const fb = $(`[data-feedback="${s.id}"]`);
    if (fb) {
      fb.className = `match-feedback ${ok ? "ok" : "bad"}`;
      fb.textContent = ok ? `✓ ${s.answer} 段` : `✗ 正确答案 ${s.answer} 段`;
    }
  });
  $("#matchResult").className = "cloze-result";
  $("#matchResult").textContent = `上次得分 ${score} / 10`;
}

function gradeCloze(reveal) {
  const c = state.data.cloze;
  let score = 0;
  $$(".cloze-blank").forEach((sel) => {
    const n = sel.dataset.blank;
    const answer = c.answers[n];
    if (reveal) {
      sel.value = answer;
      state.cloze[n] = answer;
    }
    const ok = sel.value === answer;
    if (ok) score += 1;
    sel.classList.toggle("correct", ok);
    sel.classList.toggle("wrong", !ok);
  });
  state.clozeSubmitted = true;
  saveState();
  $("#clozeResult").className = `cloze-result ${score === 10 ? "ok" : "bad"}`;
  $("#clozeResult").textContent = `得分 ${score} / 10${reveal ? "（已显示答案）" : ""}`;
  $("#clozeReasons").innerHTML = `<article class="exam-card"><h3>逐空理由</h3>${table(
    Object.entries(c.answers).map(([n, a]) => [n, `${a}) ${c.bank.find((x) => x[0] === a)?.[1] || ""}`, c.reasons[n]]),
    ["空", "答案", "理由"]
  )}</article>`;
}

function restoreClozeMarks() {
  const c = state.data.cloze;
  let score = 0;
  $$(".cloze-blank").forEach((sel) => {
    const ok = sel.value === c.answers[sel.dataset.blank];
    if (ok) score += 1;
    sel.classList.toggle("correct", ok);
    sel.classList.toggle("wrong", !ok);
  });
  $("#clozeResult").className = "cloze-result";
  $("#clozeResult").textContent = `上次得分 ${score} / 10`;
}

function gradeCareful(reveal) {
  const c = state.data.careful;
  let score = 0;
  c.passages.forEach((p) => {
    p.questions.forEach((q) => {
      const inputs = $$(`input[name="careful-${q.id}"]`);
      if (reveal) {
        const target = inputs.find((x) => x.value === q.answer);
        if (target) target.checked = true;
        state.careful[q.id] = q.answer;
      }
      const checked = inputs.find((x) => x.checked);
      const choice = checked?.value || "";
      const ok = choice === q.answer;
      if (ok) score += 1;
      const card = $(`.careful-q[data-q="${q.id}"]`);
      if (card) {
        $$(".careful-option", card).forEach((label) => {
          const val = label.dataset.option;
          label.classList.toggle("correct", val === q.answer);
          label.classList.toggle("wrong", Boolean(choice) && val === choice && !ok);
        });
      }
      const fb = $(`[data-feedback="${q.id}"]`);
      if (fb) {
        fb.className = `match-feedback ${ok ? "ok" : "bad"}`;
        fb.textContent = ok ? `✓ ${q.answer}` : `✗ 正确答案 ${q.answer} · ${q.evidence}`;
      }
    });
  });
  state.carefulSubmitted = true;
  saveState();
  $("#carefulResult").className = `cloze-result ${score === 10 ? "ok" : "bad"}`;
  $("#carefulResult").textContent = `得分 ${score} / 10${reveal ? "（已显示答案）" : ""}`;
}

function restoreCarefulMarks() {
  const c = state.data.careful;
  let score = 0;
  c.passages.forEach((p) => {
    p.questions.forEach((q) => {
      const checked = $(`input[name="careful-${q.id}"]:checked`);
      if (!checked) return;
      const ok = checked.value === q.answer;
      if (ok) score += 1;
      const card = $(`.careful-q[data-q="${q.id}"]`);
      if (card) {
        $$(".careful-option", card).forEach((label) => {
          label.classList.toggle("correct", label.dataset.option === q.answer);
          label.classList.toggle("wrong", label.dataset.option === checked.value && !ok);
        });
      }
      const fb = $(`[data-feedback="${q.id}"]`);
      if (fb) {
        fb.className = `match-feedback ${ok ? "ok" : "bad"}`;
        fb.textContent = ok ? `✓ ${q.answer}` : `✗ 正确答案 ${q.answer}`;
      }
    });
  });
  $("#carefulResult").className = "cloze-result";
  $("#carefulResult").textContent = `上次得分 ${score} / 10`;
}

async function init() {
  loadSaved();
  const hash = location.hash.replace("#", "");
  state.tab = TABS.some(([id]) => id === hash) ? hash : "writing";
  window.addEventListener("hashchange", () => {
    const next = location.hash.replace("#", "");
    if (TABS.some(([id]) => id === next) && next !== state.tab) switchTab(next);
  });
  document.addEventListener("keydown", (event) => {
    if (state.tab !== "listening") return;
    if (event.target.closest("input, textarea, select")) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      listenStep(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      listenStep(1);
    } else if (event.code === "Space") {
      event.preventDefault();
      toggleListenSpeech();
    }
  });
  try {
    const res = await fetch("./data/cet4-2024-06.json");
    if (!res.ok) throw new Error("无法读取真题数据");
    state.data = await res.json();
    renderTabs();
    render();
    renderProgress();
  } catch (error) {
    $("#examContent").innerHTML = `<div class="exam-loading">读取失败：${esc(error.message)}</div>`;
  }
}

init();
