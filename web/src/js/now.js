/* The Now screen: setup, energy check-in, then one task and its next tiny step. */

const TALK_STYLES = [["Just facts", "Short and direct"], ["Friendly", "Warm and brief"], ["Extra gentle", "Checks how you feel"]];
const REMIND_STYLES = [["quiet", "Quiet", "Emi acts it out"], ["between", "Between", "Only after sessions"], ["off", "Off", "No reminders"]];
const ENERGY_LEVELS = [["low", "Low", "Tiny steps"], ["ok", "Okay", "Small steps"], ["good", "Good", "Bigger steps"]];

const eyebrow = text => h("div", { class: "eyebrow" }, text);
const title = text => h("div", { class: "task-title" }, text);
const hint = text => h("div", { class: "hint" }, text);
const choiceGrid = (options, isPicked, onPick) => h("div", { class: "choice" },
  options.map(([value, label, sub]) => h("button", { "aria-pressed": String(isPicked(value)), onclick: () => onPick(value) }, label, h("small", {}, sub))));

/** True while Emi still needs a setup answer or today's energy check-in. */
const needsCheckIn = () => S.onboard < 3 || (S.energyDate !== today() && !S.session);

/* The check-in card only appears for setup and the daily energy question; the rest of the time the chat takes its place. */
function renderNow() {
  const card = $("nowCard");
  card.innerHTML = "";
  const on = needsCheckIn();
  const was = document.documentElement.dataset.checkin;
  document.documentElement.dataset.checkin = on ? "on" : "off";
  if (!on) { if (was === "on" || currentTab() === "now") switchTab("emi"); return; }
  if (currentTab() !== "now") switchTab("now");
  if (S.onboard === 0) return card.append(...askName());
  if (S.onboard === 1) return card.append(...askTalkStyle());
  if (S.onboard === 2 && S.remindAsked === false) return card.append(...askRemindStyle());
  card.append(...askEnergy());
}

/* ---------- The Pomodoro timer under Emi ---------- */
function renderPomo() {
  const box = $("pomo");
  box.hidden = S.onboard < 3;
  $("jarCard").hidden = S.onboard < 3; // stars and timer appear once setup is done
  box.innerHTML = "";
  const s = S.session;
  const head = h("div", { class: "tile-head pomo-head" },
    h("span", { class: "eyebrow" }, "Pomodoro"),
    h("span", { class: "count pomo-state" }, h("span", { class: "pomo-dot" + (s ? " on " + s.kind : "") }), s ? (s.kind === "focus" ? "Focus" : "Break") : "Ready"));
  const time = h("div", { class: "pomo-time", id: "timerText" }, fmtClock(s ? s.end - Date.now() : focusLen() * unit()));
  const row = h("div", { class: "pomo-actions" });
  if (!s) row.append(
    h("button", { class: "btn btn-main", onclick: startFocus }, `Start ${dur(focusLen())}`),
    h("button", { class: "pill", onclick: startBreak }, `Break ${dur(BREAK_MINUTES)}`));
  else if (s.kind === "focus") row.append(h("button", { class: "pill", onclick: () => stopSession(true) }, "Stop"));
  else row.append(h("button", { class: "btn btn-main", onclick: () => stopSession(false) }, "Back to work"));
  box.append(head, time, row);
}

/* ---------- Setup: four gentle questions ---------- */
function askName() {
  const input = h("input", { class: "field", id: "obName", placeholder: "Your name (optional)", autocomplete: "off" });
  const go = () => {
    S.name = input.value.trim(); S.onboard = 1; save();
    say(`Nice to meet you${S.name ? ", " + S.name : ""}! How should I talk to you?`, "happy");
    renderAll();
  };
  input.onkeydown = e => { if (e.key === "Enter") go(); };
  return [eyebrow("Hello"), title("What should Emi call you?"), h("label", { class: "sr", for: "obName" }, "Your name"), input,
    h("div", { class: "row" }, h("button", { class: "btn", onclick: go }, "Continue"), h("button", { class: "btn soft", onclick: () => { input.value = ""; go(); } }, "Skip"))];
}

function askTalkStyle() {
  const options = TALK_STYLES.map(([label, sub], i) => [i, label, sub]);
  return [eyebrow("Step 2 of 4"), title("How should Emi talk to you?"),
    choiceGrid(options, i => S.empathy === i, i => {
      S.empathy = i; S.onboard = 2; S.remindAsked = false; save();
      say(pick(["Got it. Short and clear.", "Okay! Friendly and brief.", "I'll be gentle with you."]), "happy");
      renderAll();
    }),
    hint("You can change this anytime in Settings.")];
}

function askRemindStyle() {
  const reply = { quiet: "I'll just sip my water or stretch nearby. Tap me if you want to join.", between: "Okay. I'll only suggest breaks after we finish working.", off: "Okay, no reminders. I'm still here if you need me." };
  return [eyebrow("Step 3 of 4"), title("How should Emi remind you to take care of yourself?"),
    choiceGrid(REMIND_STYLES, v => S.remind === v, v => {
      S.remind = v; S.remindAsked = true; save();
      say(reply[v], v === "quiet" ? "sip" : "happy");
      renderAll();
    }),
    hint("You can change this anytime in Settings.")];
}

function askEnergy() {
  return [eyebrow(S.onboard === 2 ? "Step 4 of 4" : "Quick check-in"), title("How's your energy right now?"),
    choiceGrid(ENERGY_LEVELS, v => S.energy === v, v => setEnergy(v)),
    h("div", { class: "row" }, h("button", { class: "link-btn", onclick: () => setEnergy(S.energy || "ok", true) }, "Skip for today"))];
}

function setEnergy(level, skipped) {
  const finishingSetup = S.onboard === 2;
  S.energy = level; S.energyDate = today(); S.onboard = 3; save();
  if (finishingSetup) {
    say(`You're all set${S.name ? ", " + S.name : ""}. Let's do one thing at a time.`, "wave");
  } else if (!skipped) {
    const lines = {
      low: ["Low energy. Tiny steps.", "Low energy is okay. We'll keep things tiny.", "Thank you for telling me. Let's be gentle today and keep everything small."],
      ok: ["Okay energy. Small steps.", "Okay! Small steps today.", "Okay is good enough. Small steps."],
      good: ["Good energy.", "Nice! Let's make the most of it.", "I'm glad you're feeling good. Let's go, gently."],
    };
    say(pick(lines[level]), level === "low" ? "sleepy" : "happy");
  }
  renderAll();
}
