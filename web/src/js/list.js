/* The List tab: every task, brain dump, and the cozy jar. */

function renderList() {
  const ul = $("taskList");
  ul.innerHTML = "";
  const today = S.tasks.filter(t => !t.done && !t.later);
  const later = S.tasks.filter(t => !t.done && t.later);
  const done = S.tasks.filter(t => t.done);
  $("listCount").textContent = today.length ? `${today.length} for today` : "";
  if (!S.tasks.length) return ul.append(h("li", { class: "empty" }, "Nothing here yet. Add one small thing above."));
  const group = (name, items) => {
    if (!items.length) return;
    ul.append(h("li", { class: "group-label" }, name));
    items.forEach(t => ul.append(taskRow(t)));
  };
  group("Today", today); group("Later", later); group("Done", done);
}

function taskRow(t) {
  const check = h("input", { type: "checkbox", class: "check", "aria-label": "Done: " + t.title });
  check.checked = t.done;
  check.onchange = () => {
    if (check.checked) completeTask(t);
    else { t.done = false; save(); renderAll(); }
  };

  const label = h("div", { class: "t" }, t.title);
    if (t.example) label.append(h("span", { class: "tag tag-example" }, "Example"));
  const progress = t.steps.length ? h("div", { class: "sub" }, `${t.steps.filter(s => s.done).length} of ${t.steps.length} steps`) : "";

  const more = h("div", { class: "more" });
  more.hidden = true;
  if (!t.done) more.append(
    h("button", { class: "small-btn", onclick: () => { S.currentId = t.id; t.later = false; save(); renderAll(); switchTab("talk"); runFlow("breakdown"); } }, "Do this now"),
    h("button", { class: "small-btn", onclick: () => { t.later = !t.later; save(); renderAll(); } }, t.later ? "Move to today" : "Save for later"));
  more.append(h("button", { class: "small-btn", onclick: () => removeTask(t) }, "Remove"));

  const toggle = h("button", { class: "dots-btn", "aria-expanded": "false", "aria-label": "Options for " + t.title });
  toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
  toggle.onclick = () => { more.hidden = !more.hidden; toggle.setAttribute("aria-expanded", String(!more.hidden)); };

  return h("li", { class: "task" + (t.done ? " done" : "") }, check, h("div", {}, label, progress), toggle, more);
}

function closeDump() { $("dumpInput").value = ""; $("dump").open = false; }

/* The jar: glass with a cork, an aqua ribbon and a tiny Emi tag. Stars pile up from the bottom (up to 30 shown). */
const STAR_PATH = "M0 -10 L2.9 -3.6 L9.5 -3.1 L4.5 1.5 L6 8.5 L0 4.8 L-6 8.5 L-4.5 1.5 L-9.5 -3.1 L-2.9 -3.6 Z";
function renderJar() {
  const n = S.starsTotal;
  $("jarCount").textContent = plural(n, "star");
  $("jarHint").textContent = n
    ? "Each sip, stretch or break adds a star. They never go away."
    : "A sip of water, a stretch or a break each add a star.";
  let stars = "";
  for (let i = 0; i < Math.min(n, 30); i++) {
    const row = Math.floor(i / 5), col = i % 5;
    const x = 31 + col * 9.5 + (row % 2) * 4.5, y = 108 - row * 9.5, r = ((i * 37) % 50) - 25;
    stars += `<path class="st" transform="translate(${x} ${y}) rotate(${r}) scale(.5)" d="${STAR_PATH}"/>`;
  }
  $("jar").innerHTML =
    `<path class="glass" d="M28 30 h44 q9 4 9 17 v55 q0 14 -14 14 h-34 q-14 0 -14 -14 v-55 q0 -13 9 -17 z"/>`
    + stars
    + `<path class="shine-l" d="M27 50 v42"/>`
    + `<rect class="cork" x="32" y="12" width="36" height="16" rx="5"/>`
    + `<path class="cork-l" d="M38 16 v8 M46 16 v8 M54 16 v8 M62 16 v8"/>`
    + `<path class="ribbon" d="M29 30 h42"/>`
    + `<path class="ribbon-tail" d="M70 31 q6 6 4 14"/>`
    + `<g class="tag" transform="translate(76 48)"><path class="tag-ear" d="M-7 -3 L-6 -10 L-2 -6 Z M7 -3 L6 -10 L2 -6 Z"/><circle class="tag-face" r="8"/>`
    + `<circle class="tag-eye" cx="-3" cy="0" r="1.5"/><circle class="tag-eye" cx="3" cy="0" r="1.5"/></g>`;
}
