/* Wiring and start-up. */

const currentTab = () => document.documentElement.dataset.tab || "emi";
function switchTab(name) {
  if (name === "now" && !needsCheckIn()) name = "emi";
  if (name === "emi") document.querySelector(".tab-emi").classList.remove("ping");
  document.querySelectorAll(".tab").forEach(t => t.setAttribute("aria-selected", String(t.dataset.tab === name)));
  ["now", "list", "talk"].forEach(n => { $("tab-" + n).hidden = n !== name; });
  document.documentElement.dataset.tab = name; // on phones, Emi shrinks to a small avatar on List and Talk
  if (name === "talk") $("log").scrollTop = $("log").scrollHeight;
  if (window.innerWidth < 1100) window.scrollTo({ top: 0 });
}

function renderAll() {
  const chip = $("energyChip");
  chip.hidden = !(S.onboard >= 3 && S.energy);
  const lvl = { low: "Low", ok: "Okay", good: "Good" }[S.energy] || "";
  chip.innerHTML = "";
  chip.append(h("span", { class: "energy-dot e-" + (S.energy || "ok"), "aria-hidden": "true" }), h("span", { class: "energy-k" }, "Energy"), " " + lvl);
  chip.setAttribute("aria-label", `Energy today: ${lvl}. Tap to change.`);
  renderNow(); renderPomo(); renderList(); renderJar(); tick();
}

/** Runs every second: the session timer, or nudges when no session is running. */
function tick() {
  if (S.session) return tickSession();
  $("ring").setAttribute("hidden", "");
  tickNudges();
}

function greet() {
  const hour = new Date().getHours();
  if (S.onboard < 3) {
    setMood("wave");
    setBubble(S.onboard === 0 ? "Hi! I'm Emi, your desk buddy. I'll keep you company while you work." : "Let's finish setting up. Just a couple of taps.");
  } else if (S.session) {
    setMood(S.session.kind === "focus" ? "focus" : "stretch");
    setBubble("Welcome back. We're still going.");
  } else if (hour >= 23 || hour < 5) {
    say(`It's late, ${who()}. Rest is part of the work too.`, "sleepy");
  } else {
    const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
    say(pick([`Good ${part}.`, `Good ${part}, ${who()}!`, `Good ${part}, ${who()}. I'm happy you're here.`]), "wave");
  }
}

/* Tapping Emi: join a quiet nudge, or get a wiggle and a kind word. */
const TAP_LINES = [
  ["Hi.", "I'm here.", "Ready when you are."],
  ["Hehe, hi!", "Boop!", "I'm right here with you.", "That tickles!"],
  ["Hi friend. I'm right here.", "I'm happy you're here.", "You're doing better than you think.", "Take your time. I'll wait with you."],
];
let lastTap = 0;
function onEmiTap() {
  if (quietNudge) { const n = quietNudge; endQuiet(); askNudge(n); return; }
  if (Date.now() - lastTap < 1500) return;
  lastTap = Date.now();
  wiggle();
  if (!prompting && !S.session && S.onboard >= 3) {
    const lines = TAP_LINES[S.empathy];
    setBubble(lines[Math.floor(Math.random() * lines.length)]);
  }
}

/* "Where was I?": after a few minutes away, remind the person of their task and step. */
let hiddenAt = 0;
function onVisibilityChange() {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  const away = Date.now() - hiddenAt;
  if (!hiddenAt || away < (S.demo ? 8000 : 180000) || prompting || S.onboard < 3) return;
  const t = currentTask();
  if (!t) return;
  const step = nextStep(t);
  say(`Welcome back! You were working on "${t.title}".` + (step ? ` Next tiny step: ${step.text}` : ""), "wave");
}

function wireEvents() {
  document.querySelectorAll(".tab").forEach(t => { t.onclick = () => switchTab(t.dataset.tab); });
  document.addEventListener("visibilitychange", onVisibilityChange);

  $("spot").onclick = onEmiTap;
  $("spot").onkeydown = e => {
    if ((e.key === "Enter" || e.key === " ") && quietNudge) { e.preventDefault(); onEmiTap(); }
  };
  $("energyChip").onclick = () => {
    S.energyDate = ""; save();
    switchTab("now"); renderAll();
    say("How's your energy now?", "think");
  };

  $("addForm").onsubmit = e => {
    e.preventDefault();
    const care = careCheck($("addInput").value);
    if (care !== "none") { $("addInput").value = ""; return care === "crisis" ? showSupport() : careHarsh(); }
    if (addTask($("addInput").value)) { $("addInput").value = ""; renderAll(); }
  };
  $("dumpBtn").onclick = brainDump;

  $("sendForm").onsubmit = e => {
    e.preventDefault();
    const text = $("sendInput").value.trim();
    if (text) { $("sendInput").value = ""; talk(text); }
  };
  $("talkChips").onclick = e => { const b = e.target.closest("button"); if (b) talk(b.dataset.say); };
  setupVoice();

  $("settingsBtn").onclick = openSettings;
  $("supportBtn").onclick = () => { $("settings").close(); showSupport({ noticed: false }); };
  $("settingsForm").addEventListener("submit", saveSettings);
  $("resetBtn").onclick = () => { $("resetConfirm").hidden = false; };
  $("resetNo").onclick = () => { $("resetConfirm").hidden = true; };
  $("resetYes").onclick = resetEverything;
}

function start() {
  if (S.session && S.session.end <= Date.now()) S.session = null;
  $("ringProg").style.strokeDasharray = RING_LENGTH;
  wireEvents();
  applyPrefs();
  renderAll();
  greet();
  renderTalk();
  setInterval(tick, 1000);
}

start();

/* Desktop frame: the same margin on all four sides; the 1344x804 design scales to fill
   what's inside (85%-115%). Very short windows get the slim jar (a 728px-tall design).
   Below 85% the columns narrow or the page scrolls, so text never gets too small. */
function fitFrame() {
  const root = document.documentElement;
  if (innerWidth < 1100) { ["--zoom", "--app-h", "--app-w"].forEach(v => root.style.removeProperty(v)); delete root.dataset.tight; return; }
  const pad = parseFloat(getComputedStyle(document.body).paddingTop) || 56;
  const W = innerWidth - 2 * pad, H = innerHeight - 2 * pad;
  const tight = H / 804 < .85;
  const designH = tight ? 728 : 804;
  const z = Math.max(.85, Math.min(1.15, W / 1344, H / designH));
  root.dataset.tight = tight ? "1" : "";
  root.style.setProperty("--zoom", z.toFixed(4));
  root.style.setProperty("--app-w", (W / z) + "px");
  root.style.setProperty("--app-h", Math.max(designH, H / z) + "px");
}
addEventListener("resize", fitFrame);
fitFrame();
