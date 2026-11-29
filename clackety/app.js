const app = document.getElementById("app");
const storeKey = "clackety-web-docs";
const seenKey = "clackety-web-onboarded";
const params = new URLSearchParams(location.search);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const uid = () => Math.random().toString(36).slice(2, 10);

const state = {
  docs: loadDocs(),
  currentId: null,
  view: "package",
  listening: false,
  recognition: null,
  startedAt: 0,
  timer: null,
  onboarding: false,
  muted: false,
};

function loadDocs() {
  try {
    const docs = JSON.parse(localStorage.getItem(storeKey) || "null");
    if (Array.isArray(docs)) return docs;
  } catch {}
  return [
    seedDoc("Dinner for six", "A loose plan for a small dinner at home.\n\nMenu ideas\n• Tomato salad\n• Roast chicken\n• Crispy potatoes\n• Something green"),
    seedDoc("Weekend plans", "Friday\nCall grandma\nFinish the hallway shelf\n\nSaturday\nMorning walk\nCoffee with Maya\n\nSunday\nSlow morning\nPrepare for Monday"),
  ];
}

function seedDoc(title, text) {
  return {
    id: uid(),
    title,
    updated: Date.now(),
    blocks: text.split("\n").filter(Boolean).map((line) => ({
      id: uid(),
      type: line.length < 24 && !line.startsWith("•") ? "heading" : line.startsWith("•") ? "check" : "paragraph",
      text: line.replace(/^•\s*/, ""),
      checked: false,
    })),
  };
}

function saveDocs() {
  localStorage.setItem(storeKey, JSON.stringify(state.docs));
}

function blankDoc() {
  return { id: uid(), title: "Untitled", updated: Date.now(), blocks: [] };
}

function currentDoc() {
  return state.docs.find((doc) => doc.id === state.currentId);
}

function escapeHtml(value) {
  return value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char]));
}

function toast(message) {
  const node = document.createElement("div");
  node.className = "toast";
  node.textContent = message;
  app.append(node);
  setTimeout(() => node.remove(), 2400);
}

function clickSound(count = 1) {
  if (state.muted) return;
  try {
    const ctx = clickSound.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    for (let index = 0; index < count; index++) {
      const when = ctx.currentTime + index * 0.035;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = 1450 + Math.random() * 700;
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.025, when + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.025);
      osc.connect(gain).connect(ctx.destination);
      osc.start(when);
      osc.stop(when + 0.03);
    }
  } catch {}
}

function speak(text) {
  if (state.muted || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.02;
  utterance.pitch = 1;
  speechSynthesis.speak(utterance);
}

function render() {
  clearInterval(state.timer);
  if (state.view === "package") renderPackage();
  if (state.view === "call") renderCall();
  if (state.view === "editor") renderEditor();
  if (state.view === "library") renderLibrary();
}

function renderPackage() {
  const stickers = [
    ["Sticker", "12%", "9%", "92px", "-7deg", "-70vh"],
    ["BCLogo", "69%", "11%", "78px", "8deg", "-72vh"],
    ["BCNYHeart", "37%", "29%", "68px", "-8deg", "-68vh"],
    ["Dia", "31%", "61%", "96px", "9deg", "70vh"],
    ["Atlassian", "68%", "58%", "82px", "-6deg", "72vh"],
    ["ArcLogo", "51%", "78%", "82px", "4deg", "76vh"],
  ];
  app.innerHTML = `
    <section class="package" aria-label="Clackety Clack package">
      <span class="package__label">RESEARCH PREVIEW</span>
      <div class="package__stickers">${stickers.map(([name, x, y, w, r, fly]) =>
        `<img src="assets/stickers/${name}.png" alt="" style="left:${x};top:${y};--w:${w};--r:${r};--fly:${fly}">`).join("")}</div>
      <div class="package__strip" role="button" tabindex="0" aria-label="Pull to open">
        <div class="package__pull"><span>→</span><span>Pull to open</span></div>
      </div>
      <p class="package__terms">By continuing, you agree to the <u>web experiment terms</u><br>and acknowledge the privacy policy.</p>
    </section>`;
  const packageEl = app.querySelector(".package");
  const strip = app.querySelector(".package__strip");
  let start = 0;
  let drag = 0;
  let moved = false;
  const open = () => {
    if (state.view !== "package") return;
    packageEl.classList.add("is-open");
    clickSound(5);
    setTimeout(() => {
      state.view = "call";
      render();
    }, 280);
  };
  strip.addEventListener("pointerdown", (event) => {
    start = event.clientX;
    moved = false;
    strip.setPointerCapture(event.pointerId);
  });
  strip.addEventListener("pointermove", (event) => {
    if (!strip.hasPointerCapture(event.pointerId)) return;
    drag = event.clientX - start;
    moved ||= Math.abs(drag) > 5;
    strip.style.setProperty("--drag", `${drag}px`);
  });
  strip.addEventListener("pointerup", () => Math.abs(drag) > 72 || !moved ? open() : strip.style.setProperty("--drag", "0px"));
  strip.addEventListener("keydown", (event) => (event.key === "Enter" || event.key === " ") && open());
}

function renderCall() {
  app.innerHTML = `
    <section class="call">
      <div class="call__status">Connecting…</div>
      <div class="call__name">Clackety Clack</div>
      <div class="call__avatar"><img src="assets/bcny.svg" alt=""></div>
      <div class="call__actions">
        <button class="call-action" data-action="mute"><i>◖</i><span>Audio</span></button>
        <button class="call-action" data-action="mute"><i>∅</i><span>Mute</span></button>
        <button class="call-action call-action--end" data-action="end"><i>⌂</i><span>End</span></button>
      </div>
    </section>`;
  app.querySelectorAll("[data-action='mute']").forEach((button) => button.addEventListener("click", () => {
    state.muted = !state.muted;
    toast(state.muted ? "Sound muted" : "Sound on");
  }));
  app.querySelector("[data-action='end']").addEventListener("click", () => {
    state.view = "library";
    render();
  });
  speak("Hi there, welcome to Clackety Clack.");
  setTimeout(() => {
    if (state.view !== "call") return;
    const doc = blankDoc();
    state.docs.unshift(doc);
    state.currentId = doc.id;
    saveDocs();
    state.view = "editor";
    render();
    runOnboarding(doc);
  }, 1700);
}

function renderEditor() {
  clearInterval(state.timer);
  const doc = currentDoc();
  if (!doc) {
    state.view = "library";
    render();
    return;
  }
  app.innerHTML = `
    <section class="screen">
      <header class="topbar">
        <button data-action="back" aria-label="Back">‹</button>
        <div class="topbar__group">
          <button data-action="share" aria-label="Share">⎋</button>
          <button data-action="menu" aria-label="More">⋯</button>
        </div>
      </header>
      <div class="editor" id="editor-scroll">
        <input class="document-title" value="${escapeHtml(doc.title)}" aria-label="Document title" placeholder="Untitled">
        <div class="blocks">${doc.blocks.map(blockHtml).join("")}</div>
        <button class="add-line">+ Add a line</button>
      </div>
      <form class="type-input">
        <input autocomplete="off" placeholder="Type what you’d say…" aria-label="Type a voice command">
        <button>Say</button>
      </form>
      <footer class="voicebar">
        <button class="voicebar__doc" data-action="type" aria-label="Type a command">☰</button>
        <div class="voicebar__status"><span class="voicebar__time">0:00</span><span class="voicebar__state">Microphone off</span></div>
        <button class="round-button" data-action="mic" aria-label="Use microphone">♩</button>
        <button class="round-button round-button--end" data-action="end" aria-label="End call">╲</button>
      </footer>
    </section>`;
  bindEditor(doc);
  startTimer();
}

function blockHtml(block) {
  const checked = block.checked ? " is-checked" : "";
  const fresh = block.fresh ? " is-new" : "";
  if (block.type === "check") {
    return `<div class="block block--check${checked}${fresh}" data-id="${block.id}">
      <button class="check-box${block.checked ? " is-checked" : ""}" aria-label="Toggle item">${block.checked ? "✓" : ""}</button>
      <textarea rows="1" data-block="${block.id}">${escapeHtml(block.text)}</textarea>
    </div>`;
  }
  return `<div class="block${block.type === "heading" ? " block--heading" : ""}${fresh}" data-id="${block.id}">
    <textarea rows="1" data-block="${block.id}">${escapeHtml(block.text)}</textarea>
  </div>`;
}

function bindEditor(doc) {
  app.querySelector(".document-title").addEventListener("input", (event) => {
    doc.title = event.target.value || "Untitled";
    touch(doc);
  });
  app.querySelectorAll("textarea[data-block]").forEach((area) => {
    autoSize(area);
    area.addEventListener("input", () => {
      const block = doc.blocks.find((item) => item.id === area.dataset.block);
      if (block) block.text = area.value;
      autoSize(area);
      touch(doc, false);
    });
  });
  app.querySelectorAll(".check-box").forEach((box) => box.addEventListener("click", () => {
    const row = box.closest(".block");
    const block = doc.blocks.find((item) => item.id === row.dataset.id);
    block.checked = !block.checked;
    clickSound(1);
    touch(doc);
    renderEditor();
  }));
  app.querySelector(".add-line").addEventListener("click", () => {
    doc.blocks.push({ id: uid(), type: "paragraph", text: "", checked: false, fresh: true });
    touch(doc);
    renderEditor();
    const areas = [...app.querySelectorAll("textarea[data-block]")];
    areas.at(-1)?.focus();
  });
  app.querySelector("[data-action='back']").addEventListener("click", goLibrary);
  app.querySelector("[data-action='end']").addEventListener("click", goLibrary);
  app.querySelector("[data-action='share']").addEventListener("click", () => shareDoc(doc));
  app.querySelector("[data-action='menu']").addEventListener("click", () => docMenu(doc));
  app.querySelector("[data-action='mic']").addEventListener("click", toggleMic);
  app.querySelector("[data-action='type']").addEventListener("click", () => {
    const form = app.querySelector(".type-input");
    form.classList.toggle("is-open");
    if (form.classList.contains("is-open")) form.querySelector("input").focus();
  });
  app.querySelector(".type-input").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = event.target.querySelector("input");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    event.target.classList.remove("is-open");
    processCommand(text);
  });
}

function autoSize(area) {
  area.style.height = "32px";
  area.style.height = `${Math.max(32, area.scrollHeight)}px`;
}

function touch(doc, save = true) {
  doc.updated = Date.now();
  doc.blocks.forEach((block) => delete block.fresh);
  if (save) saveDocs();
}

function goLibrary() {
  stopListening();
  speechSynthesis?.cancel();
  state.onboarding = false;
  state.view = "library";
  saveDocs();
  render();
}

async function shareDoc(doc) {
  const text = serializeDoc(doc);
  if (navigator.share) {
    try {
      await navigator.share({ title: doc.title, text });
      return;
    } catch {}
  }
  await navigator.clipboard?.writeText(text);
  toast("Copied document");
}

function serializeDoc(doc) {
  return `${doc.title}\n\n${doc.blocks.map((block) => block.type === "check" ? `${block.checked ? "☑" : "☐"} ${block.text}` : block.text).join("\n")}`;
}

function docMenu(doc) {
  const action = prompt("Type: duplicate, clear, delete, or cancel");
  if (action === "duplicate") {
    const copy = JSON.parse(JSON.stringify(doc));
    copy.id = uid();
    copy.title += " copy";
    copy.blocks.forEach((block) => block.id = uid());
    state.docs.unshift(copy);
  } else if (action === "clear") {
    doc.blocks = [];
  } else if (action === "delete") {
    state.docs = state.docs.filter((item) => item.id !== doc.id);
    goLibrary();
    return;
  }
  touch(doc);
  renderEditor();
}

function startTimer() {
  state.startedAt ||= Date.now();
  const time = app.querySelector(".voicebar__time");
  const update = () => {
    const elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
    if (time) time.textContent = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
  };
  update();
  state.timer = setInterval(update, 1000);
}

function setVoiceStatus(text) {
  const node = app.querySelector(".voicebar__state");
  if (node) node.textContent = text;
}

function setupRecognition() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return null;
  const recognition = new Recognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = navigator.language || "en-US";
  recognition.onresult = (event) => {
    let interim = "";
    for (let index = event.resultIndex; index < event.results.length; index++) {
      const result = event.results[index];
      if (result.isFinal) processCommand(result[0].transcript);
      else interim += result[0].transcript;
    }
    if (interim) setVoiceStatus(`“${interim.slice(0, 42)}”`);
  };
  recognition.onerror = () => {
    stopListening();
    toast("Microphone unavailable — type instead");
    app.querySelector(".type-input")?.classList.add("is-open");
  };
  recognition.onend = () => {
    if (state.listening) {
      try { recognition.start(); } catch {}
    }
  };
  return recognition;
}

function toggleMic() {
  if (state.listening) {
    stopListening();
    return;
  }
  state.recognition ||= setupRecognition();
  if (!state.recognition) {
    const form = app.querySelector(".type-input");
    form.classList.add("is-open");
    form.querySelector("input").focus();
    toast("Speech recognition is not available here");
    return;
  }
  state.onboarding = false;
  state.listening = true;
  state.muted = false;
  app.querySelector("[data-action='mic']").classList.add("round-button--active");
  setVoiceStatus("Listening…");
  clickSound(2);
  try { state.recognition.start(); } catch {}
}

function stopListening() {
  state.listening = false;
  try { state.recognition?.stop(); } catch {}
  app.querySelector("[data-action='mic']")?.classList.remove("round-button--active");
  setVoiceStatus("Microphone off");
}

async function runOnboarding(doc) {
  if (state.onboarding) return;
  state.onboarding = true;
  setVoiceStatus("Microphone off");
  await sleep(600);
  if (!state.onboarding) return;
  speak("I'm here to help you put your ideas into words. This is our shared notepad.");
  await typeBlock(doc, "paragraph", "Clackety Clack is a simple notepad for everything on your mind. Catch ideas, lists and plans the moment they strike.");
  await sleep(550);
  if (!state.onboarding) return;
  await typeBlock(doc, "heading", "Your new notepad");
  await typeBlock(doc, "check", "Write things down");
  await typeBlock(doc, "check", "Keep them tidy");
  await typeBlock(doc, "check", "Check them off");
  const first = doc.blocks.find((block) => block.text === "Write things down");
  if (first) first.checked = true;
  touch(doc);
  renderEditor();
  speak("Just start talking, and we'll find the words together. You can also make changes by hand, just like in notes.");
  await sleep(1900);
  if (!state.onboarding) return;
  setVoiceStatus("Tap the microphone when you’re ready");
  state.onboarding = false;
}

async function typeBlock(doc, type, text, checked = false) {
  const block = { id: uid(), type, text: "", checked, fresh: true };
  doc.blocks.push(block);
  touch(doc);
  renderEditor();
  const area = app.querySelector(`textarea[data-block='${block.id}']`);
  area?.closest(".block")?.classList.add("is-typing");
  for (let length = 1; length <= text.length; length += 2) {
    block.text = text.slice(0, length);
    if (area) {
      area.value = block.text;
      autoSize(area);
      area.scrollIntoView({ block: "nearest" });
    }
    if (length % 8 === 1) clickSound(1);
    await sleep(14);
  }
  block.text = text;
  touch(doc);
  return block;
}

async function processCommand(raw) {
  const doc = currentDoc();
  if (!doc) return;
  state.onboarding = false;
  const text = raw.trim();
  const lower = text.toLowerCase();
  setVoiceStatus("Typing…");
  clickSound(4);
  await sleep(350);

  if (lower.includes("clear")) {
    doc.blocks = [];
    touch(doc);
    renderEditor();
    respond("Done. The page is clear.");
    return;
  }

  if (lower.includes("grocery list") || lower.includes("groceries list") || lower.includes("groceries?")) {
    doc.title = "Groceries";
    const items = extractItems(text) || ["Milk", "Eggs", "Bread"];
    doc.blocks = [];
    renderEditor();
    for (const item of items) await typeBlock(doc, "check", item);
    respond("Got it. Your grocery list is ready.");
    return;
  }

  if (/^(let's |please |can you |could you )?(add|include)\b/.test(lower)) {
    const items = extractItems(text.replace(/^(let's |please |can you |could you )?(add|include)\s*/i, "")) || [cleanSpoken(text.replace(/^add\s*/i, ""))];
    for (const item of items.filter(Boolean)) await typeBlock(doc, "check", item);
    respond(`Done. ${items.length === 1 ? "Item" : "Items"} added.`);
    return;
  }

  if (lower.includes("already") || lower.includes("i have") || lower.includes("check off")) {
    const changed = checkMentioned(doc, lower);
    touch(doc);
    renderEditor();
    respond(changed ? "Done. I checked those off." : "I couldn't find those items here.");
    return;
  }

  if ((lower.includes("separate") || lower.includes("split") || lower.includes("section")) && lower.includes("store")) {
    organizeGroceries(doc);
    renderEditor();
    respond("Done. The list is separated by grocery store section.");
    return;
  }

  if (lower.includes("slack") || lower.includes("handoff")) {
    await draftSlack(doc, text);
    return;
  }

  if (lower.includes("turning slack off") || lower.includes("at the end")) {
    await typeBlock(doc, "paragraph", "I’m turning Slack off while I’m away, but I’m looking forward to catching up when I’m back.");
    respond("Done.");
    return;
  }

  if (lower.startsWith("title")) {
    const title = cleanSpoken(text.replace(/^title\s*/i, "")) || "Untitled";
    doc.title = title;
    touch(doc);
    renderEditor();
    respond("Done. I changed the title.");
    return;
  }

  if (lower.includes("checklist") || lower.includes("to do") || lower.includes("to-do")) {
    const items = extractItems(text) || ["Write things down", "Keep them tidy", "Check them off"];
    for (const item of items) await typeBlock(doc, "check", item);
    respond("Done. I turned that into a checklist.");
    return;
  }

  const content = cleanSpoken(text);
  await typeBlock(doc, "paragraph", content);
  respond("Got it down.");
}

function cleanSpoken(text) {
  return text.replace(/\s+/g, " ").trim().replace(/^./, (char) => char.toUpperCase());
}

function extractItems(text) {
  let source = text.replace(/.*?grocery list\s*(with|of|for)?/i, "").replace(/^(with|need|get|add|include|some)\s+/i, "");
  if (!source || source.length === text.length) source = text;
  const parts = source
    .replace(/\b(and then|then|also|too|as well|actually|um|uh)\b/gi, ",")
    .split(/,|\band\b/i)
    .map((item) => cleanSpoken(item.replace(/[.!?]/g, "")))
    .filter((item) => item && item.length < 42 && !/^(i|we|think|have|already)/i.test(item));
  return parts.length ? [...new Set(parts)] : null;
}

function checkMentioned(doc, lower) {
  let changed = false;
  for (const block of doc.blocks) {
    if (block.type === "check" && lower.includes(block.text.toLowerCase())) {
      block.checked = true;
      block.fresh = true;
      changed = true;
    }
  }
  return changed;
}

function organizeGroceries(doc) {
  const sections = [
    ["Dairy & eggs", ["milk", "eggs", "butter", "greek yogurt", "yogurt", "cheese", "cream"]],
    ["Pantry", ["bread", "peanut butter", "coffee", "rice", "pasta", "flour", "sugar"]],
    ["Produce", ["bananas", "apples", "berries", "lettuce", "tomatoes", "potatoes", "onions"]],
    ["Beverages", ["diet coke", "coke", "seltzer", "juice", "tea"]],
  ];
  const items = doc.blocks.filter((block) => block.type === "check");
  const grouped = sections.map(([name, words]) => [name, items.filter((item) => words.some((word) => item.text.toLowerCase().includes(word)))]);
  const used = new Set(grouped.flatMap(([, group]) => group.map((item) => item.id)));
  const rest = items.filter((item) => !used.has(item.id));
  doc.blocks = [];
  for (const [name, group] of grouped) {
    if (!group.length) continue;
    doc.blocks.push({ id: uid(), type: "heading", text: name, checked: false, fresh: true });
    group.forEach((item) => doc.blocks.push({ ...item, fresh: true }));
  }
  if (rest.length) {
    doc.blocks.push({ id: uid(), type: "heading", text: "Other", checked: false, fresh: true });
    rest.forEach((item) => doc.blocks.push({ ...item, fresh: true }));
  }
  touch(doc);
}

async function draftSlack(doc, source) {
  doc.title = "Team handoff";
  doc.blocks = [];
  renderEditor();
  const outNextWeek = source.toLowerCase().includes("out next week");
  await typeBlock(doc, "paragraph", outNextWeek ? "Hey team — I’m out next week and back Monday. A few quick handoff items before I go:" : "Hey team — a few quick handoff items:");
  const items = [];
  if (source.toLowerCase().includes("homepage")) items.push("Homepage — the designs are ready; Maya has the latest files.");
  if (source.toLowerCase().includes("copy") || source.toLowerCase().includes("wording")) items.push("Copy — Ben is finishing it up, so send wording changes his way.");
  if (source.toLowerCase().includes("feedback")) items.push("User feedback — Maya will collect the main themes from Thursday’s calls.");
  if (source.toLowerCase().includes("icon")) items.push("Icon ideas — these can wait until I’m back.");
  if (!items.length) items.push("Share the current status, owners, and anything waiting on me.");
  for (const item of items) await typeBlock(doc, "check", item);
  speak("Here's a first draft. Who should collect the feedback from Thursday's calls?");
  respondText("First draft down — edit it or keep talking.");
}

function respond(text) {
  setVoiceStatus(text);
  speak(text);
  clickSound(2);
}

function respondText(text) {
  setVoiceStatus(text);
  clickSound(2);
}

function renderLibrary() {
  state.startedAt = 0;
  app.innerHTML = `
    <section class="screen">
      <header class="topbar">
        <h1>Edit</h1>
        <div class="topbar__group"><button aria-label="Search">⌕</button><button aria-label="More">⋯</button></div>
      </header>
      <div class="library">
        ${state.docs.length ? `<div class="library-grid">${state.docs.map(cardHtml).join("")}</div>` : `<p class="empty-library">No notes yet. Start a call to make one.</p>`}
      </div>
      <button class="compose" aria-label="New note">✎</button>
    </section>`;
  app.querySelectorAll(".doc-card").forEach((card) => card.addEventListener("click", () => {
    state.currentId = card.dataset.id;
    state.startedAt = Date.now();
    state.view = "editor";
    render();
  }));
  app.querySelector(".compose").addEventListener("click", () => {
    const doc = blankDoc();
    state.docs.unshift(doc);
    state.currentId = doc.id;
    state.startedAt = Date.now();
    saveDocs();
    state.view = "call";
    render();
  });
}

function cardHtml(doc) {
  const date = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(doc.updated);
  const lines = doc.blocks.slice(0, 12).map((block) => block.type === "check" ? `${block.checked ? "☑" : "☐"} ${block.text}` : block.text).join("\n");
  return `<button class="doc-card" data-id="${doc.id}">
    <span class="doc-card__preview"><h2>${escapeHtml(doc.title)}</h2><p>${escapeHtml(lines).replace(/\n/g, "<br>")}</p></span>
    <span class="doc-card__title">${escapeHtml(doc.title)}</span>
    <span class="doc-card__date">${date}</span>
  </button>`;
}

const forcePackage = params.has("package") || params.has("fresh");
const seen = localStorage.getItem(seenKey) === "yes";
if (!forcePackage && seen) {
  state.view = "library";
} else {
  localStorage.setItem(seenKey, "yes");
}
render();
