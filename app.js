// My Nichi: a stamp card for your habits. No server, no build step. Everything lives in localStorage.
(() => {
  const STORE_KEY = "mainichi:v1"; // kept from the old name so existing cards survive
  const FIRED_KEY = "mainichi:fired";
  const $app = document.getElementById("app");
  const $tabs = document.getElementById("tabs");
  const $toast = document.getElementById("toast");
  const GOAL = Object.fromEntries(GOALS.map((g) => [g.id, g]));

  // ---------- state ----------
  const blank = () => ({ version: 1, name: "", goals: [], habits: [], log: {}, counts: {}, startedAt: todayKey() });
  let state = load();
  let view = state.habits.length ? "today" : "hello";
  let viewDate = todayKey();
  let draftGoals = new Set(state.goals);
  let draftHabits = [];
  let just = null; // id of the thing that was just stamped/ticked, so only it animates
  let openRem = null; // habit whose reminder editor is open

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY));
      if (raw && Array.isArray(raw.habits)) {
        const st = { ...blank(), ...raw };
        // older cards: give preset habits their daily count and AM/PM marker
        for (const h of st.habits) {
          const p = (GOAL[h.goal]?.habits || []).find((x) => typeof x === "object" && x.name.toLowerCase() === h.name.toLowerCase());
          if (p?.target && !h.target) h.target = p.target;
          if (p?.when && h.when === undefined) h.when = p.when;
          if (/^take a computer break$/i.test(h.name) && h.target === 4) { h.target = p?.target || 2; h.reminder = p?.reminder || h.reminder; }
        }
        // if a count was lowered, days that now reach it should count as stamped
        for (const [k, day] of Object.entries(st.counts || {})) {
          for (const [id, n] of Object.entries(day)) {
            const h = st.habits.find((x) => x.id === id);
            if (h && n >= (h.target || 1) && !(st.log[k] || []).includes(id)) st.log[k] = [...(st.log[k] || []), id];
          }
        }
        return st;
      }
    } catch (_) {}
    return blank();
  }
  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }

  // ---------- dates (local time, never UTC) ----------
  function key(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function todayKey() { return key(new Date()); }
  function fromKey(k) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); }
  function addDays(k, n) { const d = fromKey(k); d.setDate(d.getDate() + n); return key(d); }
  function daysBetween(a, b) { return Math.round((fromKey(b) - fromKey(a)) / 86400000); }
  const weekday = (k) => fromKey(k).toLocaleDateString("en", { weekday: "long" });
  const longDate = (k) => fromKey(k).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const dotDate = (k) => k.replaceAll("-", ".");

  // ---------- habit math ----------
  const isDone = (id, k) => (state.log[k] || []).includes(id);
  // AM/PM marker. The one that matches the time of day lights up.
  const WHEN_ORDER = { am: 0, "": 1, pm: 2 };
  function whenBadge(h, k) {
    if (h.when !== "am" && h.when !== "pm") return "";
    const now = k === todayKey() && (new Date().getHours() < 12 ? "am" : "pm") === h.when;
    return h.when === "am"
      ? `<span class="when ${now ? "now" : ""}" title="Morning habit"><b>朝</b>AM</span>`
      : `<span class="when ${now ? "now" : ""}" title="Evening habit"><b>夜</b>PM</span>`;
  }

  // how many taps a habit needs per day: 1 for most, more for things like "8 glasses of water"
  const target = (h) => Math.max(1, Math.min(20, Number(h.target) || 1));
  function countOf(h, k) {
    const c = state.counts[k]?.[h.id];
    return c == null ? (isDone(h.id, k) ? target(h) : 0) : Math.min(c, target(h));
  }
  // store the day's count and keep the "done" log (used by streaks and the ledger) in step with it
  function setCount(h, k, n) {
    const t = target(h);
    n = Math.max(0, Math.min(t, n));
    const day = { ...(state.counts[k] || {}) };
    if (n && t > 1) day[h.id] = n; else delete day[h.id];
    if (Object.keys(day).length) state.counts[k] = day; else delete state.counts[k];
    const list = new Set(state.log[k] || []);
    n >= t ? list.add(h.id) : list.delete(h.id);
    if (list.size) state.log[k] = [...list]; else delete state.log[k];
    save();
    return n >= t;
  }
  function streak(id) {
    let k = todayKey();
    if (!isDone(id, k)) k = addDays(k, -1); // today isn't over yet, so it can't break a streak
    let n = 0;
    while (isDone(id, k)) { n++; k = addDays(k, -1); }
    return n;
  }
  function bestStreak(id) {
    const days = Object.keys(state.log).filter((k) => state.log[k].includes(id)).sort();
    let best = 0, run = 0, prev = null;
    for (const k of days) {
      run = prev && addDays(prev, 1) === k ? run + 1 : 1;
      best = Math.max(best, run);
      prev = k;
    }
    return best;
  }
  function dayRatio(k) {
    if (!state.habits.length) return 0;
    const ids = new Set(state.habits.map((h) => h.id));
    return (state.log[k] || []).filter((id) => ids.has(id)).length / state.habits.length;
  }
  function perfectStreak() {
    let k = todayKey();
    if (dayRatio(k) < 1) k = addDays(k, -1);
    let n = 0;
    while (state.habits.length && dayRatio(k) >= 1) { n++; k = addDays(k, -1); }
    return n;
  }

  // ---------- helpers ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const uid = () => Math.random().toString(36).slice(2, 9);
  const kanji = (goalId) => (GOAL[goalId] || { kanji: "印" }).kanji;
  const sameHabit = (a, b) => a.goal === b.goal && a.name.toLowerCase() === b.name.toLowerCase();
  const pad2 = (n) => String(n).padStart(2, "0");

  // stable, slightly crooked angle per stamp, so a re-render never "re-stamps" it differently
  function tilt(seed) {
    let h = 0;
    for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
    return ((Math.abs(h) % 29) - 14);
  }
  // stamp ink: one muted traditional colour per goal, or all vermilion (set in the Me tab)
  const inkOf = (goalId) => (state.ink === "red" ? "" : GOAL[goalId]?.ink || "");
  const inkVar = (goalId) => (inkOf(goalId) ? `--ink-c:${inkOf(goalId)};` : "");
  const stamp = (glyph, seed, cls = "", ink = "") =>
    `<span class="stamp ${cls}" style="--r:${tilt(seed)}deg;${ink ? `--ink-c:${ink};` : ""}">${glyph}</span>`;
  const tick = `<svg viewBox="0 0 28 28"><path d="M4 15 L11 22 L26 3"/></svg>`;
  // a calligraphy brush (筆 fude): bamboo handle, red ferrule, inky tip
  const BRUSH = `<svg viewBox="0 0 24 24" aria-hidden="true">
    <path class="b-handle" d="M21 3 L13.2 10.8"/>
    <path class="b-ferrule" d="M13.9 8.6 l1.6 1.6 l-2.1 2.1 l-1.6 -1.6 z"/>
    <path class="b-tip" d="M11.6 10.9 c1.5 1.5 1.6 3.4 .5 5 c-1.5 2.2 -4.6 3.6 -8.6 4.6 c1 -4 2.4 -7.1 4.6 -8.6 c1.6 -1.1 3.5 -1 5 .5 z"/>
    <circle class="b-drop" cx="4.2" cy="22.2" r="1"/>
  </svg>`;

  const pickSeed = (arr, seed) => arr[Math.abs(tilt(seed)) % arr.length];

  // ---------- Omu, the onigiri ----------
  function omu(mood, cls = "") {
    const eyes = {
      sleepy: `<path d="M24 41 q4 3 8 0 M40 41 q4 3 8 0"/>`,
      ok: `<circle class="f" cx="28" cy="40" r="2.6"/><circle class="f" cx="44" cy="40" r="2.6"/>`,
      happy: `<path d="M24 42 q4 -6 8 0 M40 42 q4 -6 8 0"/>`,
      party: `<path d="M23 38 l6 4 l-6 4 M49 38 l-6 4 l6 4"/>`,
    }[mood];
    const mouth = {
      sleepy: `<path d="M33 49 h6"/>`,
      ok: `<path d="M32 48 q4 3 8 0"/>`,
      happy: `<path d="M31 47 q5 6 10 0"/>`,
      party: `<path class="f" d="M30 46 q6 10 12 0 z"/>`,
    }[mood];
    return `<svg class="omu omu-${mood} ${cls}" viewBox="0 0 72 72" aria-hidden="true">
      <path class="rice" d="M36 5 C43 5 67 45 67 56 C67 64 60 67 36 67 C12 67 5 64 5 56 C5 45 29 5 36 5 Z"/>
      <rect class="nori" x="23" y="53" width="26" height="14" rx="2"/>
      ${mood === "happy" || mood === "party" ? `<circle class="blush" cx="20" cy="47" r="4"/><circle class="blush" cx="52" cy="47" r="4"/>` : ""}
      <g class="face">${eyes}${mouth}</g>
      ${mood === "sleepy" ? `<text class="z" x="54" y="22">z</text>` : ""}
    </svg>`;
  }
  function buddy(done, total, isToday, seed) {
    const left = total - done;
    const hi = state.name ? `, ${esc(state.name)}` : "";
    if (!isToday) return { mood: "ok", line: pickSeed(["Time travel! Fill in what you did that day.", "Back in the past… don't step on any butterflies."], seed) };
    if (!total) return { mood: "sleepy", line: "No habits yet. I'm just a rice ball in an empty room." };
    if (done === total) return { mood: "party", line: pickSeed([`満点!! Look at you${hi}. I'm doing the onigiri dance.`, "Full card! You're basically a legend now.", "All stamped. Go have a snack, you earned it."], seed) };
    if (!done && !Object.keys(state.log).length) return { mood: "ok", line: "Tap a habit below to stamp it. I love that sound." };
    if (!done) return { mood: "sleepy", line: pickSeed([`Zzz… oh, hi${hi}! Wake me up with a stamp.`, "Fresh card! Smells like new paper.", "The card is looking… very empty."], seed) };
    if (done / total < 0.5) return { mood: "ok", line: pickSeed([`Ooh, ink! Keep going${hi}.`, "Nice start. I felt that one.", "Stamp, stamp, stamp!"], seed) };
    return { mood: "happy", line: pickSeed([`Only ${left} left. I'm getting excited.`, `${left} to go. Don't leave me hanging!`, `So close${hi}! ${left} more.`], seed) };
  }

  function petals(n = 26) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < n; i++) {
      const el = document.createElement("span");
      el.className = "petal";
      el.style.left = Math.random() * 100 + "vw";
      const s = 0.7 + Math.random() * 0.8;
      document.body.appendChild(el);
      const drift = (Math.random() - 0.5) * 160;
      el.animate(
        [
          { transform: `translate(0, 0) rotate(0deg) scale(${s})` },
          { transform: `translate(${drift / 2 + 30}px, 45vh) rotate(${180 + Math.random() * 180}deg) scale(${s})`, offset: 0.5 },
          { transform: `translate(${drift}px, 105vh) rotate(${360 + Math.random() * 360}deg) scale(${s})` },
        ],
        { duration: 2800 + Math.random() * 2200, delay: Math.random() * 700, easing: "ease-in", fill: "backwards" }
      ).onfinish = () => el.remove();
    }
  }

  // ---------- reminders ----------
  const toMin = (hm) => { const [h, m] = String(hm).split(":").map(Number); return h * 60 + m; };
  const fromMin = (m) => `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  function fmtTime(hm) {
    let [h, m] = String(hm).split(":").map(Number);
    const ap = h < 12 ? "am" : "pm";
    h = h % 12 || 12;
    return m ? `${h}:${pad2(m)}${ap}` : `${h}${ap}`;
  }
  // every time of day ("HH:MM") a reminder should fire
  function slots(rem) {
    if (!rem || rem.type === "off" || !rem.type) return [];
    if (rem.type === "daily") return rem.time ? [rem.time] : [];
    const step = Math.max(1, Number(rem.every) || 2) * 60;
    const out = [];
    for (let m = toMin(rem.from || "09:00"); m <= toMin(rem.to || "21:00") && out.length < 24; m += step) out.push(fromMin(m));
    return out;
  }
  function remLabel(rem) {
    if (!slots(rem).length) return "no reminder";
    if (rem.type === "daily") return `daily at ${fmtTime(rem.time)}`;
    const s = slots(rem);
    if (s.length <= 3) return `at ${s.map(fmtTime).join(" & ")}`;
    return `every ${rem.every}h, ${fmtTime(rem.from)}–${fmtTime(rem.to)}`;
  }
  const nextSlot = (h) => slots(h.reminder).find((s) => toMin(s) > nowMin());

  const NUDGES = ["psst… %s?", "Omu here. %s time!", "Your card misses you. %s?", "Tiny nudge: %s", "%s! You've got this."];
  async function notify(h) {
    const body = pick(NUDGES).replace("%s", h.name);
    toast("Reminder · " + body, 6000);
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.showNotification("My Nichi", { body, icon: "icon.svg", badge: "icon.svg", tag: "mynichi-" + h.id });
      else new Notification("My Nichi", { body, icon: "icon.svg", tag: "mynichi-" + h.id });
    } catch (_) {}
  }
  // runs every 30s while the app is open; fires each slot once, and skips habits already stamped
  function checkReminders() {
    const t = todayKey();
    let f;
    try { f = JSON.parse(localStorage.getItem(FIRED_KEY)); } catch (_) {}
    if (!f || f.day !== t) f = { day: t, keys: [] };
    const now = nowMin();
    let changed = false;
    for (const h of state.habits) {
      if (isDone(h.id, t)) continue;
      for (const s of slots(h.reminder)) {
        const k = h.id + "@" + s;
        const m = toMin(s);
        if (m <= now && now - m < 20 && !f.keys.includes(k)) {
          f.keys.push(k);
          changed = true;
          notify(h);
        }
      }
    }
    if (changed) localStorage.setItem(FIRED_KEY, JSON.stringify(f));
  }
  // a calendar file, so the phone's own calendar can nag even when the app is closed
  function downloadICS() {
    const stampUtc = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const day = todayKey().replaceAll("-", "");
    const escI = (x) => String(x).replace(/[\\;,]/g, (m) => "\\" + m).replace(/\n/g, " ");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//My Nichi//Habit reminders//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:My Nichi"];
    let n = 0;
    for (const h of state.habits) {
      for (const s of slots(h.reminder)) {
        n++;
        const hm = s.replace(":", "");
        lines.push(
          "BEGIN:VEVENT", `UID:${h.id}-${hm}@mynichi`, `DTSTAMP:${stampUtc}`, `DTSTART:${day}T${hm}00`, "DURATION:PT10M",
          "RRULE:FREQ=DAILY", `SUMMARY:${escI(h.name)} · My Nichi`, "TRANSP:TRANSPARENT",
          "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escI(h.name)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT"
        );
      }
    }
    if (!n) return toast("Set a reminder on a habit first.");
    lines.push("END:VCALENDAR");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
    a.download = "my-nichi-reminders.ics";
    a.click();
    URL.revokeObjectURL(a.href);
    toast(`Calendar file saved · ${n} reminder${n > 1 ? "s" : ""}. Open it to add them.`, 4000);
  }

  let toastTimer;
  function toast(msg, ms = 2000) {
    $toast.textContent = msg;
    $toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $toast.classList.remove("show"), ms);
  }
  function thud() {
    $app.classList.remove("thud");
    void $app.offsetWidth;
    $app.classList.add("thud");
  }

  // ---------- router ----------
  function go(v) {
    view = v;
    render();
    scrollTo({ top: 0, behavior: "smooth" });
  }
  function render() {
    const onboarding = view === "hello" || view === "goals" || view === "pick";
    $tabs.classList.toggle("hidden", onboarding);
    $tabs.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === view));
    document.getElementById("brandDate").textContent = dotDate(todayKey());
    const n = state.habits.length;
    document.getElementById("footCount").textContent = `${n} habit${n === 1 ? "" : "s"} on the card`;
    ({ hello: renderHello, goals: renderGoals, pick: renderPick, today: renderToday, stats: renderStats, habits: renderHabits, me: renderProfile, help: renderHelp })[view]();
    just = null;
  }
  $tabs.addEventListener("click", (e) => {
    const t = e.target.closest(".tab");
    if (!t) return;
    if (t.dataset.tab === "today") viewDate = todayKey();
    go(t.dataset.tab);
  });

  // ---------- view: choose goals ----------
  function renderGoals() {
    const editing = state.habits.length > 0;
    $app.innerHTML = `
      <div class="enter">
        <div class="step">${editing ? "<b>Editing</b>" : "<b>02</b> / 03"} <i></i> Goals</div>
        <h1 class="h1">${editing ? "What are we<br>working on?" : "What do you want<br>to get <em>better</em> at?"}</h1>
        <p class="lede">${!editing && state.name ? `Nice to meet you, ${esc(state.name)}! ` : ""}Pick a few. Each one gets its own stamp. You can change these whenever you like.</p>
        <div class="goals">
          ${GOALS.map((g, i) => {
            const on = draftGoals.has(g.id);
            return `
            <button class="goal ${on ? "on" : ""}" data-goal="${g.id}" aria-pressed="${on}" style="${inkVar(g.id)}">
              <span class="idx">${pad2(i + 1)}</span>
              <span class="k">${g.kanji}${on ? stamp("", "goal" + g.id, just === g.id ? "just" : "") : ""}</span>
              <span class="n">${g.name}</span>
              <span class="b">${g.blurb}</span>
            </button>`;
          }).join("")}
        </div>
        <div class="cta">
          <span class="btn-row" style="align-items:center;gap:14px">
            ${editing ? "" : `<button class="linkbtn" id="toHello">← Name</button>`}
            <span class="cta-note">${draftGoals.size ? `<b>${draftGoals.size}</b> chosen` : "Choose at least one"}</span>
          </span>
          <span class="btn-row">
            ${editing ? `<button class="btn line" id="cancel">Cancel</button>` : ""}
            <button class="btn primary" id="next" ${draftGoals.size ? "" : "disabled"}>Next →</button>
          </span>
        </div>
      </div>`;

    $app.querySelectorAll(".goal").forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.goal;
        if (draftGoals.has(id)) draftGoals.delete(id);
        else { draftGoals.add(id); just = id; }
        render();
      })
    );
    $app.querySelector("#next").addEventListener("click", () => {
      draftHabits = state.habits.map((h) => ({ ...h }));
      go("pick");
    });
    $app.querySelector("#cancel")?.addEventListener("click", () => go("me"));
    $app.querySelector("#toHello")?.addEventListener("click", () => go("hello"));
  }

  // ---------- view: choose habits ----------
  function renderPick() {
    const shown = GOALS.filter((g) => draftGoals.has(g.id) || draftHabits.some((h) => h.goal === g.id));
    $app.innerHTML = `
      <div class="enter">
        <div class="step">${state.habits.length ? "<b>Editing</b>" : "<b>03</b> / 03"} <i></i> Habits</div>
        <h1 class="h1">Fill in your card.</h1>
        <p class="lede">Tick the ones you'll actually do. Three to five is the sweet spot. Twenty is how you quit by Thursday.</p>
        ${shown.map((g) => {
          const presets = g.habits.map((x) => ({ goal: g.id, ...(typeof x === "string" ? { name: x } : x), custom: false }));
          const customs = draftHabits
            .filter((h) => h.goal === g.id && !presets.some((p) => sameHabit(p, h)))
            .map((h) => ({ goal: g.id, name: h.name, custom: true }));
          const count = draftHabits.filter((h) => h.goal === g.id).length;
          return `
          <section class="pick-sec">
            <div class="sec-head" style="${inkVar(g.id)}"><span class="k">${g.kanji}</span><span class="n">${g.name}</span><span class="c">${count ? `${count} ticked` : ""}</span></div>
            ${[...presets, ...customs].map((p) => {
              const on = draftHabits.some((h) => sameHabit(h, p));
              const id = `${p.goal}|${p.name.toLowerCase()}`;
              return `
              <button class="opt ${on ? "on" : ""} ${just === id ? "just" : ""}" data-goal="${p.goal}" data-name="${esc(p.name)}" data-target="${p.target || 1}" data-when="${p.when || ""}" data-rem="${p.reminder ? esc(JSON.stringify(p.reminder)) : ""}" aria-pressed="${on}">
                <span class="box">${tick}</span>
                <span>${esc(p.name)}</span>
                <span class="tag">${p.custom ? "yours" : [p.target > 1 ? `${p.target}× a day` : "", p.when === "am" ? "朝 AM" : p.when === "pm" ? "夜 PM" : ""].filter(Boolean).join(" · ")}</span>
              </button>`;
            }).join("")}
            <form class="addline" data-form="${g.id}">
              <span class="plus">+</span>
              <input class="write" maxlength="44" placeholder="write your own…" aria-label="Add your own ${g.name} habit" />
            </form>
          </section>`;
        }).join("")}
        <div class="cta">
          <button class="linkbtn" id="back">← Goals</button>
          <span class="btn-row">
            <span class="cta-note" style="align-self:center">${draftHabits.length ? `<b>${draftHabits.length}</b> on the card` : ""}</span>
            <button class="btn primary" id="done" ${draftHabits.length ? "" : "disabled"}>Start →</button>
          </span>
        </div>
      </div>`;

    $app.querySelectorAll(".opt").forEach((o) =>
      o.addEventListener("click", () => {
        const h = { goal: o.dataset.goal, name: o.dataset.name };
        if (Number(o.dataset.target) > 1) h.target = Number(o.dataset.target);
        if (o.dataset.when) h.when = o.dataset.when;
        if (o.dataset.rem) h.reminder = JSON.parse(o.dataset.rem);
        const i = draftHabits.findIndex((d) => sameHabit(d, h));
        if (i >= 0) draftHabits.splice(i, 1);
        else { draftHabits.push({ id: uid(), ...h }); just = `${h.goal}|${h.name.toLowerCase()}`; }
        keepScroll(render);
      })
    );
    $app.querySelectorAll(".addline").forEach((f) =>
      f.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = f.querySelector("input").value.trim();
        if (!name) return;
        const h = { goal: f.dataset.form, name };
        if (!draftHabits.some((d) => sameHabit(d, h))) draftHabits.push({ id: uid(), ...h });
        just = `${h.goal}|${name.toLowerCase()}`;
        keepScroll(render);
        $app.querySelector(`[data-form="${h.goal}"] input`)?.focus();
      })
    );
    $app.querySelector("#back").addEventListener("click", () => go("goals"));
    $app.querySelector("#done").addEventListener("click", () => {
      const first = !state.habits.length;
      state.goals = [...draftGoals];
      state.habits = draftHabits;
      save();
      toast(first ? "Card issued! Set reminders any time in Habits." : "Card updated.", 3000);
      viewDate = todayKey();
      go("today");
    });
  }
  function keepScroll(fn) { const y = scrollY; fn(); scrollTo(0, y); }

  // ---------- view: today's card ----------
  function renderToday() {
    const k = viewDate;
    const t = todayKey();
    const isToday = k === t;
    const total = state.habits.length;
    const done = state.habits.filter((h) => isDone(h.id, k)).length;
    const perfect = total > 0 && done === total;
    const cardNo = Math.max(1, daysBetween(state.startedAt, k) + 1);
    const ps = perfectStreak();
    const groups = GOALS
      .map((g) => ({ g, items: state.habits.filter((h) => h.goal === g.id).sort((a, b) => WHEN_ORDER[a.when || ""] - WHEN_ORDER[b.when || ""]) }))
      .filter((x) => x.items.length);
    const mood = buddy(done, total, isToday, k + done);

    $app.innerHTML = `
      <div class="${just ? "" : "enter"}">
        <div class="card-head">
          <div>
            <p class="kicker">Daily card · No. ${String(cardNo).padStart(3, "0")}</p>
            <h1 class="dayname">${isToday ? `Hi, <em>${state.name ? esc(state.name) : "there"}</em>.` : weekday(k)}</h1>
            <div class="datefull">${isToday ? `Today · ${weekday(k)}, ` : ""}${longDate(k)}</div>
            ${!isToday ? `<span class="backfill">Back-filling · <button class="linkbtn" id="jump" style="color:inherit">return to today</button></span>` : ""}
          </div>
          <div class="daynav">
            <button id="help" aria-label="How to stamp" title="How to stamp">?</button>
            <button id="prev" aria-label="Previous day">←</button>
            <button id="next" aria-label="Next day" ${isToday ? "disabled" : ""}>→</button>
          </div>
          ${perfect ? stamp("満点", "manten" + k, "manten" + (just === "manten" ? " just" : "")) : ""}
        </div>

        <div class="rule"></div>

        <div class="buddy">
          ${omu(mood.mood, just ? "hop" : "")}
          <div class="bubble"><span class="who">Omu says</span>${mood.line}</div>
        </div>

        <div class="score">
          <span class="big">${done}<small> / ${total}</small></span>
          <span class="meta">stamped${ps > 1 ? ` · ${ps} perfect days running` : ""}</span>
        </div>
        <div class="tally">${state.habits.map((h) => `<i class="${isDone(h.id, k) ? "on" : ""}" style="${inkVar(h.goal)}"></i>`).join("")}</div>

        ${total ? groups.map(({ g, items }) => `
          <div class="group-head" style="${inkVar(g.id)}"><span class="k">${g.kanji}</span><span class="n">${g.name}</span><i></i></div>
          ${items.map((h) => {
            const d = isDone(h.id, k);
            const s = streak(h.id);
            const tg = target(h);
            const c = countOf(h, k);
            const week = Array.from({ length: 7 }, (_, i) => addDays(k, i - 6));
            return `
            <button class="row ${d ? "done" : ""}" data-id="${h.id}" aria-pressed="${d}" style="${inkVar(h.goal)}">
              <span class="row-main"><span class="row-name">${whenBadge(h, k)}${esc(h.name)}</span><span class="leader"></span></span>
              <span class="slot ${tg > 1 && !d ? "prog" : ""}" style="--p:${c / tg}">${
                d ? stamp(kanji(h.goal), h.id + k, just === h.id ? "just" : "") :
                tg > 1 ? `<span class="count ${just === "count:" + h.id ? "just" : ""}">${c}<small>/${tg}</small></span>` : `<span class="tap">tap</span>`}</span>
              <span class="row-meta">
                ${tg > 1 ? `<span class="cups" title="${c} of ${tg} today">${Array.from({ length: tg }, (_, i) => `<i class="${i < c ? "on" : ""}"></i>`).join("")}${c ? `<span class="minus" role="button" data-minus aria-label="Take one back">−1</span>` : ""}</span>` : ""}
                <span class="week" title="Last 7 days">${week.map((w) => `<i class="${isDone(h.id, w) ? "on" : ""} ${w === k ? "cur" : ""}"></i>`).join("")}</span>
                <span class="streak">${s ? `<b>${s}</b>-day streak` : "no streak yet"}</span>
                ${isToday && !d && nextSlot(h) ? `<span class="next">next nudge ${fmtTime(nextSlot(h))}</span>` : ""}
              </span>
            </button>`;
          }).join("")}`).join("") : `
          <div class="empty">${stamp("空", "empty")}<p>Your card is blank.</p><button class="btn primary" id="setup">Choose habits</button></div>`}
      </div>`;

    $app.querySelector("#help").addEventListener("click", () => go("help"));
    $app.querySelector("#prev").addEventListener("click", () => { viewDate = addDays(viewDate, -1); render(); });
    $app.querySelector("#next").addEventListener("click", () => { if (!isToday) { viewDate = addDays(viewDate, 1); render(); } });
    $app.querySelector("#jump")?.addEventListener("click", () => { viewDate = t; render(); });
    $app.querySelector("#setup")?.addEventListener("click", () => go("goals"));
    $app.querySelectorAll(".row").forEach((el) =>
      el.addEventListener("click", (e) => {
        const h = state.habits.find((x) => x.id === el.dataset.id);
        const tg = target(h);
        const c = countOf(h, k);
        if (e.target.closest("[data-minus]")) {
          setCount(h, k, c - 1);
          just = "minus";
          return keepScroll(render);
        }
        let nowDone;
        if (tg > 1 && c < tg) {
          nowDone = setCount(h, k, c + 1);
          if (!nowDone) {
            just = "count:" + h.id;
            keepScroll(render);
            toast(`${c + 1} of ${tg} · ${pick(["Keep it coming.", "One more down.", "Nice. Again!", "Tally ho."])}`);
            return;
          }
        } else {
          // one-stamp habits toggle; a full multi-tap habit gives one back
          nowDone = setCount(h, k, tg > 1 ? c - 1 : c ? 0 : 1);
        }
        const nowPerfect = state.habits.every((h) => isDone(h.id, k));
        if (nowDone) {
          just = nowPerfect && !perfect ? "manten" : el.dataset.id;
          if (just === "manten") {
            // stamp the habit first, then slam the big one down
            just = el.dataset.id;
            render();
            thud();
            setTimeout(() => { just = "manten"; render(); thud(); petals(); toast(pick(ALL_DONE), 3000); }, 380);
            return;
          }
          render();
          thud();
          toast(pick(CHEERS));
        } else {
          render();
        }
      })
    );
  }

  // ---------- view: ledger ----------
  function renderStats() {
    const t = todayKey();
    const WEEKS = 18;
    let start = addDays(t, -(WEEKS * 7 - 1));
    start = addDays(start, -fromKey(start).getDay()); // line columns up on Sundays
    const cells = [];
    for (let k = start; k <= t; k = addDays(k, 1)) cells.push(k);

    const activeDays = Object.keys(state.log).filter((k) => dayRatio(k) > 0).length;
    const totalStamps = Object.values(state.log).reduce((n, ids) => n + ids.length, 0);
    const avg30 = Math.round((Array.from({ length: 30 }, (_, i) => dayRatio(addDays(t, -i))).reduce((a, b) => a + b, 0) / 30) * 100);

    const rows = state.habits
      .map((h) => ({
        h,
        d30: Array.from({ length: 30 }, (_, i) => isDone(h.id, addDays(t, -i))).filter(Boolean).length,
        cur: streak(h.id),
        best: bestStreak(h.id),
      }))
      .sort((a, b) => b.d30 - a.d30 || b.cur - a.cur);

    $app.innerHTML = `
      <div class="enter">
        <p class="kicker">記録 · The ledger</p>
        <h1 class="h1">${totalStamps ? "Look at all<br>that <em>ink</em>." : "Nothing in<br>the ledger yet."}</h1>
        <p class="lede">${totalStamps ? "Every dot is a day you turned up. Bigger dots mean more of the card got stamped." : "Stamp a few habits on today's card and this page starts filling in."}</p>

        <div class="figs">
          <div class="fig"><span class="v">${totalStamps}</span><span class="l">Stamps</span></div>
          <div class="fig"><span class="v">${avg30}<small>%</small></span><span class="l">30-day avg</span></div>
          <div class="fig"><span class="v">${activeDays}</span><span class="l">Active days</span></div>
        </div>

        <h2 class="h2">Last ${WEEKS} weeks</h2>
        <div class="heat-wrap">
          <div class="heat-days"><span></span><span>M</span><span></span><span>W</span><span></span><span>F</span><span></span></div>
          <div class="heat">
            ${cells.map((k) => {
              const r = dayRatio(k);
              return `<i class="${r ? "" : "z"} ${k === t ? "cur" : ""}" style="--s:${r.toFixed(2)}" title="${dotDate(k)} · ${Math.round(r * 100)}%"></i>`;
            }).join("")}
          </div>
        </div>
        <div class="heat-legend">none <span class="heat" style="grid-template-rows:14px"><i class="z"></i><i style="--s:.3"></i><i style="--s:.65"></i><i style="--s:1"></i></span> full card</div>

        <h2 class="h2">By habit</h2>
        ${rows.length ? `
        <table class="tbl">
          <thead><tr><th>Habit</th><th>30 days</th><th>Now</th><th>Best</th></tr></thead>
          <tbody>
            ${rows.map(({ h, d30, cur, best }) => `
              <tr style="${inkVar(h.goal)}">
                <td><span class="k">${kanji(h.goal)}</span>${esc(h.name)}</td>
                <td><span class="bar30"><span style="width:${(d30 / 30) * 100}%"></span></span>${d30}</td>
                <td class="${cur ? "hot" : ""}">${cur}</td>
                <td>${best}</td>
              </tr>`).join("")}
          </tbody>
        </table>` : `<p class="lede">No habits on the card.</p>`}
      </div>`;
  }

  // ---------- view: manage habits ----------
  function renderHabits() {
    const perm = "Notification" in window ? Notification.permission : "unsupported";
    const [permCls, permText] = {
      granted: ["on", "on"],
      denied: ["blocked", "blocked in browser settings"],
      default: ["off", "off"],
      unsupported: ["blocked", "not supported here"],
    }[perm];
    const anyRem = state.habits.some((h) => slots(h.reminder).length);

    $app.innerHTML = `
      <div class="enter">
        <p class="kicker">習慣 · Your habits</p>
        <h1 class="h1">What's on<br>the <em>card</em>.</h1>
        <p class="lede">Set a nudge for anything you tend to forget. Remove anything that isn't pulling its weight.</p>

        <div>
          ${state.habits.length ? state.habits.map((h) => {
            const r = { type: "daily", time: "09:00", every: 2, from: "09:00", to: "21:00", ...(h.reminder || {}) };
            const open = openRem === h.id;
            return `
            <div class="mrow" style="${inkVar(h.goal)}">
              <span class="k">${kanji(h.goal)}</span>
              <span class="n">${esc(h.name)}<small>${GOAL[h.goal]?.name || ""} · ${h.when === "am" ? "朝 AM · " : h.when === "pm" ? "夜 PM · " : ""}${target(h) > 1 ? `${target(h)}× a day · ` : ""}<span class="${slots(h.reminder).length ? "rem-on" : ""}">${remLabel(h.reminder)}</span></small></span>
              <span class="acts">
                <button class="linkbtn" data-remopen="${h.id}" aria-expanded="${open}">${open ? "close" : "edit"}</button>
                <button class="linkbtn" data-del="${h.id}" aria-label="Remove ${esc(h.name)}">remove</button>
              </span>
            </div>
            ${open ? `
            <form class="rem-edit" data-rem="${h.id}">
              <div class="rem-fields"><span class="lbl">Times a day</span>
                <select name="target">${Array.from({ length: 12 }, (_, i) => i + 1).map((n) => `<option value="${n}" ${target(h) === n ? "selected" : ""}>${n}×</option>`).join("")}</select>
                <span class="rem-preview">${target(h) > 1 ? "one tap each time, stamped on the last" : "one stamp a day"}</span>
              </div>
              <div class="rem-fields"><span class="lbl">When</span>
                <select name="when">
                  <option value="" ${!h.when ? "selected" : ""}>Any time</option>
                  <option value="am" ${h.when === "am" ? "selected" : ""}>朝 Morning (AM)</option>
                  <option value="pm" ${h.when === "pm" ? "selected" : ""}>夜 Evening (PM)</option>
                </select>
              </div>
              <span class="lbl">Reminder</span>
              <div class="seg" role="radiogroup" aria-label="Reminder type">
                ${[["off", "Off"], ["daily", "Once a day"], ["interval", "Every few hours"]].map(([v, l]) =>
                  `<label><input type="radio" name="type" value="${v}" ${r.type === v ? "checked" : ""}><span>${l}</span></label>`).join("")}
              </div>
              <div class="rem-fields" data-show="daily">at <input type="time" name="time" value="${r.time || "09:00"}"></div>
              <div class="rem-fields" data-show="interval">
                every <select name="every">${[1, 2, 3, 4, 6].map((n) => `<option value="${n}" ${Number(r.every || 2) === n ? "selected" : ""}>${n}</option>`).join("")}</select>
                hours, from <input type="time" name="from" value="${r.from || "09:00"}"> to <input type="time" name="to" value="${r.to || "21:00"}">
              </div>
              <div class="rem-preview"></div>
              <div class="btn-row"><button class="btn primary sm" type="submit">Save</button></div>
            </form>` : ""}`;
          }).join("") : `<p class="lede">Nothing here yet.</p>`}
        </div>
        <p class="hint">Want more habits? <button class="linkbtn" id="toHelp">Browse the glossary in 助 Help</button>, or <button class="linkbtn" id="toMe">change your goals in 私 Me</button>.</p>

        <h2 class="h2">How reminders reach you</h2>
        <div class="databox">
          <p>My Nichi has no server (that's how it stays free on GitHub Pages), so there are two ways to get nudged:</p>
          <ol class="how">
            <li><b>Pop-up notifications</b> <span class="status ${permCls}">${permText}</span>
              <p>These work while My Nichi is open, even in a background tab. Add it to your home screen and it feels like a real app.</p>
              ${perm === "default" ? `<button class="btn line sm" id="perm">Turn on notifications</button>` : ""}
              ${perm === "granted" ? `<button class="btn line sm" id="testn">Send me a test</button>` : ""}
            </li>
            <li><b>Add to your calendar</b> <span class="status on">works when closed</span>
              <p>This downloads a calendar file with every reminder you've set, and your phone's calendar does the nagging. If you change your reminders, download it again.</p>
              <button class="btn line sm" id="ics" ${anyRem ? "" : "disabled"}>Add to calendar (.ics)</button>
            </li>
          </ol>
        </div>

      </div>`;

    $app.querySelectorAll("[data-del]").forEach((b) =>
      b.addEventListener("click", () => {
        const h = state.habits.find((x) => x.id === b.dataset.del);
        if (!confirm(`Remove "${h.name}"? Its history stays saved in case you add it back.`)) return;
        state.habits = state.habits.filter((x) => x.id !== h.id);
        save();
        toast("Removed.");
        render();
      })
    );
    $app.querySelectorAll("[data-remopen]").forEach((b) =>
      b.addEventListener("click", () => {
        openRem = openRem === b.dataset.remopen ? null : b.dataset.remopen;
        keepScroll(render);
      })
    );
    const remForm = $app.querySelector(".rem-edit");
    if (remForm) {
      const read = () => {
        const fd = new FormData(remForm);
        return { type: fd.get("type"), time: fd.get("time"), every: Number(fd.get("every")), from: fd.get("from"), to: fd.get("to") };
      };
      const sync = () => {
        const r = read();
        remForm.querySelectorAll("[data-show]").forEach((el) => el.classList.toggle("hidden", el.dataset.show !== r.type));
        const s = slots(r);
        remForm.querySelector(".rem-preview").textContent =
          r.type === "off" ? "No nudges for this one." :
          s.length ? `Omu will nudge you at ${s.map(fmtTime).join(" · ")}` : "Pick a start time that's before the end time.";
      };
      remForm.addEventListener("input", sync);
      remForm.addEventListener("change", sync);
      sync();
      remForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const h = state.habits.find((x) => x.id === remForm.dataset.rem);
        const today = todayKey();
        const before = countOf(h, today);
        h.target = Number(new FormData(remForm).get("target")) || 1;
        h.when = new FormData(remForm).get("when") || "";
        setCount(h, today, before); // re-check today's stamp against the new count
        h.reminder = read();
        save();
        openRem = null;
        const on = slots(h.reminder).length > 0;
        toast(on ? "Saved. Omu's on reminder duty." : "Saved.");
        const ask = on && "Notification" in window && Notification.permission === "default" ? Notification.requestPermission() : null;
        Promise.resolve(ask).then(() => keepScroll(render));
      });
    }
    $app.querySelector("#perm")?.addEventListener("click", () => Notification.requestPermission().then(render));
    $app.querySelector("#testn")?.addEventListener("click", () => notify({ id: "test", name: "Drink some water" }));
    $app.querySelector("#ics").addEventListener("click", downloadICS);

    $app.querySelector("#toMe").addEventListener("click", () => go("me"));
    $app.querySelector("#toHelp").addEventListener("click", () => { go("help"); setTimeout(() => document.getElementById("glossary")?.scrollIntoView({ behavior: "smooth" }), 350); });
  }

  // ---------- view: hello (first visit) ----------
  function renderHello() {
    $app.innerHTML = `
      <div class="enter">
        <div class="step"><b>01</b> / 03 <i></i> Hello</div>
        <div class="buddy">
          ${omu("happy", "big")}
          <div class="bubble"><span class="who">Omu says</span>Hi! I'm Omu, a rice ball. I'll be looking after your stamp card.</div>
        </div>
        <h1 class="h1">First things first,<br>what should I <em>call</em> you?</h1>
        <form id="helloForm">
          <input class="write big" name="name" maxlength="24" autocomplete="given-name" placeholder="Your name or nickname" value="${esc(state.name || "")}" required />
          <div class="cta">
            <button type="button" class="linkbtn" id="skip">Skip for now</button>
            <button class="btn primary" type="submit">Nice to meet you →</button>
          </div>
        </form>
      </div>`;
    const form = $app.querySelector("#helloForm");
    form.querySelector("input").focus({ preventScroll: true });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      state.name = form.querySelector("input").value.trim().slice(0, 24);
      save();
      go("goals");
    });
    $app.querySelector("#skip").addEventListener("click", () => go("goals"));
  }

  // ---------- view: me (name, goals, numbers, stamp calendar) ----------
  let calMonth = todayKey().slice(0, 7); // "YYYY-MM" shown in the calendar

  function renderProfile() {
    const t = todayKey();
    const totalStamps = Object.values(state.log).reduce((n, ids) => n + ids.length, 0);
    const best = Math.max(0, ...state.habits.map((h) => bestStreak(h.id)));
    const myGoals = GOALS.filter((g) => state.goals.includes(g.id) || state.habits.some((h) => h.goal === g.id));

    // calendar for calMonth
    const [y, m] = calMonth.split("-").map(Number);
    const lead = new Date(y, m - 1, 1).getDay();
    const days = new Date(y, m, 0).getDate();
    const monthName = new Date(y, m - 1, 1).toLocaleDateString("en", { month: "long", year: "numeric" });
    const isThisMonth = calMonth === t.slice(0, 7);
    const byId = Object.fromEntries(state.habits.map((h) => [h.id, h]));
    let stampedDays = 0, perfectDays = 0;
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(`<span class="cal-day blank"></span>`);
    for (let d = 1; d <= days; d++) {
      const k = `${calMonth}-${pad2(d)}`;
      const done = (state.log[k] || []).map((id) => byId[id]).filter(Boolean);
      const perfect = state.habits.length > 0 && done.length === state.habits.length;
      if (done.length) stampedDays++;
      if (perfect) perfectDays++;
      const future = k > t;
      const shown = done.slice(0, 4);
      cells.push(`
        <button class="cal-day ${k === t ? "today" : ""} ${future ? "future" : ""} ${perfect ? "perfect" : ""}" data-day="${k}" ${future ? "disabled" : ""}
          aria-label="${longDate(k)}: ${done.length} stamped">
          <span class="n">${d}</span>
          ${perfect ? stamp("満", "cal" + k, "cal-perfect")
            : done.length ? `<span class="mini-stamps">${shown.map((h) => stamp(kanji(h.goal), h.id + k, "", inkOf(h.goal))).join("")}${done.length > 4 ? `<span class="more">+${done.length - 4}</span>` : ""}</span>` : ""}
        </button>`);
    }

    $app.innerHTML = `
      <div class="${just ? "" : "enter"}">
        <p class="kicker">私 · Me</p>
        <div class="me-head">
          ${omu("happy")}
          <div>
            <div class="namefield">
              <span class="nf-k">名前</span><span class="nf-l">Name</span>
              <span id="meName" class="nf-v name-edit" role="textbox" aria-label="Your name" spellcheck="false" data-placeholder="add your name">${esc(state.name || "")}</span>
              <button class="brush-btn" id="editName" aria-label="Edit your name" title="Edit your name">${BRUSH}</button>
            </div>
            <div class="datefull">Card holder since ${longDate(state.startedAt)}</div>
          </div>
        </div>

        <h2 class="h2">Your goals</h2>
        <div class="goal-chips">
          ${myGoals.length ? myGoals.map((g) => {
            const n = state.habits.filter((h) => h.goal === g.id).length;
            return `<span class="gchip" style="${inkVar(g.id)}">${stamp(g.kanji, "chip" + g.id)}<span><b>${g.name}</b><small>${n} habit${n === 1 ? "" : "s"}${inkOf(g.id) ? ` · ${g.inkName.split(" · ")[0]}` : ""}</small></span></span>`;
          }).join("") : `<p class="lede">No goals yet.</p>`}
        </div>
        <div class="ink-pick">
          <span class="lbl">Stamp ink</span>
          <div class="seg" role="radiogroup" aria-label="Stamp ink">
            <label><input type="radio" name="ink" value="goal" ${state.ink !== "red" ? "checked" : ""}><span>色 A colour per goal</span></label>
            <label><input type="radio" name="ink" value="red" ${state.ink === "red" ? "checked" : ""}><span>朱 All vermilion</span></label>
          </div>
        </div>
        <div class="btn-row" style="margin-top:16px">
          <button class="btn primary" id="shop">Change goals &amp; habits</button>
        </div>

        <div class="figs" style="margin-top:28px">
          <div class="fig"><span class="v">${totalStamps}</span><span class="l">Stamps</span></div>
          <div class="fig"><span class="v">${best}</span><span class="l">Best streak</span></div>
          <div class="fig"><span class="v">${state.habits.length}</span><span class="l">Habits</span></div>
        </div>

        <div class="cal-head">
          <h2 class="h2">${monthName}</h2>
          <div class="daynav">
            <button id="calPrev" aria-label="Previous month">←</button>
            <button id="calNext" aria-label="Next month" ${isThisMonth ? "disabled" : ""}>→</button>
          </div>
        </div>
        <p class="cal-sum">${stampedDays ? `${stampedDays} day${stampedDays === 1 ? "" : "s"} stamped${perfectDays ? ` · ${perfectDays} 満点 day${perfectDays === 1 ? "" : "s"}` : ""} · tap a day to open its card` : "No stamps this month yet. Tap a day to fill it in."}</p>
        <div class="cal">
          ${["S", "M", "T", "W", "T", "F", "S"].map((d) => `<span class="cal-dow">${d}</span>`).join("")}
          ${cells.join("")}
        </div>
      </div>`;

    // inline name editing: type, then Enter or tap away to save
    const $name = $app.querySelector("#meName");
    try { $name.contentEditable = "plaintext-only"; } catch (_) {}
    if ($name.contentEditable !== "plaintext-only") $name.contentEditable = "true";
    // the brush: put the cursor in the name with the text selected, ready to rewrite
    $app.querySelector("#editName").addEventListener("mousedown", (e) => e.preventDefault()); // keep focus if already editing
    $app.querySelector("#editName").addEventListener("click", () => {
      $name.focus();
      const range = document.createRange();
      range.selectNodeContents($name);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    });
    $name.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); $name.blur(); }
      if (e.key === "Escape") { $name.textContent = state.name || ""; $name.blur(); }
    });
    $name.addEventListener("input", () => {
      if ($name.textContent.length > 24) { $name.textContent = $name.textContent.slice(0, 24); }
    });
    $name.addEventListener("blur", () => {
      const name = $name.textContent.replace(/\s+/g, " ").trim().slice(0, 24);
      $name.textContent = name;
      if (name === (state.name || "")) return;
      state.name = name;
      save();
      toast(name ? `Got it. Hi, ${name}!` : "Name cleared.");
    });

    $app.querySelectorAll('input[name="ink"]').forEach((r) =>
      r.addEventListener("change", () => {
        state.ink = r.value;
        save();
        just = "ink";
        keepScroll(render);
        toast(r.value === "red" ? "All vermilion, like a classic hanko." : "Each goal has its own ink now.");
      })
    );
    $app.querySelector("#shop").addEventListener("click", () => {
      draftGoals = new Set([...state.goals, ...state.habits.map((h) => h.goal)]);
      go("goals");
    });
    const shiftMonth = (n) => {
      const d = new Date(y, m - 1 + n, 1);
      calMonth = key(d).slice(0, 7);
      just = "cal";
      keepScroll(render);
    };
    $app.querySelector("#calPrev").addEventListener("click", () => shiftMonth(-1));
    $app.querySelector("#calNext").addEventListener("click", () => { if (!isThisMonth) shiftMonth(1); });
    $app.querySelectorAll(".cal-day[data-day]:not(.future)").forEach((b) =>
      b.addEventListener("click", () => { viewDate = b.dataset.day; go("today"); })
    );
  }

  // ---------- view: help (how-to, habit glossary, words, data) ----------
  const presetOf = (goal, name) => (GOAL[goal]?.habits || []).map((x) => (typeof x === "string" ? { name: x } : x)).find((p) => p.name.toLowerCase() === name.toLowerCase());
  function addHabit(goal, name) {
    if (state.habits.some((h) => sameHabit(h, { goal, name }))) { toast("That one's already on your card."); return; }
    const p = presetOf(goal, name) || {};
    const h = { id: uid(), goal, name };
    if (p.target > 1) h.target = p.target;
    if (p.when) h.when = p.when;
    if (p.reminder) h.reminder = { ...p.reminder };
    state.habits.push(h);
    if (!state.goals.includes(goal)) state.goals.push(goal);
    save();
    toast(`Added "${name}" to your card.`);
  }

  function renderHelp() {
    const onCard = (goal, name) => state.habits.some((h) => sameHabit(h, { goal, name }));
    const tagsOf = (p) => [p.target > 1 ? `${p.target}× a day` : "", p.when === "am" ? "朝 AM" : p.when === "pm" ? "夜 PM" : ""]
      .filter(Boolean).map((t) => `<span class="gtag">${t}</span>`).join("");

    $app.innerHTML = `
      <div class="${just ? "" : "enter"}">
        <p class="kicker">助 · Help</p>
        <h1 class="h1">How this<br><em>works</em>.</h1>
        <p class="lede">How to stamp, every habit Omu knows about, and your data.</p>
        <nav class="jump">
          <button data-jump="how">How to stamp</button>
          <button data-jump="glossary">Habit glossary</button>
          <button data-jump="words">Words</button>
          <button data-jump="data">Your data</button>
        </nav>

        <h2 class="h2" id="how">How to stamp</h2>
        <div class="howto">
          <ol>
            <li><span class="ex"><span class="mini-slot">tap</span></span><span>Tap <b>anywhere on a habit</b> to stamp it. Tapped by mistake? Tap it again to undo.</span></li>
            <li><span class="ex"><span class="mini-slot prog"><span>3<small>/8</small></span></span></span><span>Some habits take <b>several taps</b>, like 8 glasses of water. Each tap adds one, and the stamp lands on the last. <b>−1</b> takes one back.</span></li>
            <li><span class="ex"><span class="when now"><b>朝</b>AM</span></span><span><b>朝 AM</b> and <b>夜 PM</b> mark morning and evening habits. The one for right now is red.</span></li>
            <li><span class="ex"><span class="mini-arrow">←</span></span><span>Forgot yesterday? Use the arrows to go back and fill it in.</span></li>
          </ol>
        </div>

        <h2 class="h2" id="glossary">Habit glossary</h2>
        <p class="lede">Tap <b>+ Add</b> to put a habit on your card. Set its reminder and times a day in 習慣 Habits.</p>
        ${GOALS.map((g) => `
          <section class="gloss-sec">
            <div class="sec-head" style="${inkVar(g.id)}"><span class="k">${g.kanji}</span><span class="n">${g.name}</span><span class="c">${g.reading}</span></div>
            ${g.habits.map((x) => {
              const p = typeof x === "string" ? { name: x } : x;
              return `
              <div class="gloss">
                <div class="gloss-body">
                  <div class="gloss-name">${esc(p.name)}${tagsOf(p)}</div>
                  ${p.why ? `<div class="gloss-why">${esc(p.why)}</div>` : ""}
                </div>
                ${onCard(g.id, p.name)
                  ? `<span class="gloss-on">✓ on card</span>`
                  : `<button class="btn line sm" data-add="${g.id}" data-name="${esc(p.name)}">+ Add</button>`}
              </div>`;
            }).join("")}
            <form class="addline" data-form="${g.id}">
              <span class="plus">+</span>
              <input class="write" maxlength="44" placeholder="add your own ${g.name.toLowerCase()} habit…" aria-label="Add your own ${g.name} habit" />
            </form>
          </section>`).join("")}

        <h2 class="h2" id="words">Words on the card</h2>
        <dl class="words">
          <div><dt>${stamp("健", "word-stamp")}</dt><dd><b>Stamp</b>Shows you did a habit that day. Each goal has its own kanji: 健 is "health".</dd></div>
          <div><dt><span class="w-big">満点</span></dt><dd><b>Manten · perfect score</b>You get this big stamp when every habit on the card is done.</dd></div>
          <div><dt><span class="w-big">3</span></dt><dd><b>Streak</b>Days in a row you've stamped a habit. Today doesn't break it until the day is over.</dd></div>
          <div><dt><span class="when"><b>朝</b>AM</span></dt><dd><b>朝 asa · 夜 yoru</b>Morning and evening habits. The one for right now shows in red.</dd></div>
          <div><dt><span class="w-big">No.</span></dt><dd><b>Card number</b>Which day of your journey this card is.</dd></div>
          <div><dt><span class="w-big">毎日</span></dt><dd><b>Mainichi · every day</b>Where My Nichi gets its name.</dd></div>
        </dl>

        <h2 class="h2" id="data">Your data</h2>
        <div class="databox">
          <p>Everything is kept <b>only in this browser</b>. No account, no server. Export a backup before you switch phones or clear your browser.</p>
          <div class="btn-row">
            <button class="btn line sm" id="export">Export backup</button>
            <button class="btn line sm" id="import">Import backup</button>
            <button class="btn warn sm" id="reset">Start over</button>
          </div>
          <input type="file" id="file" accept="application/json" class="hidden" />
        </div>

      </div>`;

    $app.querySelectorAll("[data-jump]").forEach((b) =>
      b.addEventListener("click", () => document.getElementById(b.dataset.jump)?.scrollIntoView({ behavior: "smooth" }))
    );
    $app.querySelectorAll("[data-add]").forEach((b) =>
      b.addEventListener("click", () => {
        addHabit(b.dataset.add, b.dataset.name);
        just = "added";
        keepScroll(render);
      })
    );
    $app.querySelectorAll(".addline").forEach((f) =>
      f.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = f.querySelector("input").value.trim();
        if (!name) return;
        addHabit(f.dataset.form, name);
        just = "added";
        keepScroll(render);
      })
    );
    $app.querySelector("#export").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `my-nichi-backup-${todayKey()}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast("Backup saved.");
    });
    const $file = $app.querySelector("#file");
    $app.querySelector("#import").addEventListener("click", () => $file.click());
    $file.addEventListener("change", async () => {
      try {
        const data = JSON.parse(await $file.files[0].text());
        if (!Array.isArray(data.habits) || typeof data.log !== "object") throw new Error("bad file");
        if (!confirm("Replace everything here with this backup?")) return;
        state = { ...blank(), ...data };
        draftGoals = new Set(state.goals);
        save();
        toast("Backup restored.");
        render();
      } catch (_) {
        toast("That file doesn't look like a My Nichi backup.");
      }
    });
    $app.querySelector("#reset").addEventListener("click", () => {
      if (!confirm("Wipe ALL habits and history? This can't be undone.")) return;
      state = blank();
      save();
      draftGoals = new Set();
      draftHabits = [];
      go("hello");
    });
  }

  // pick up a new day if the tab was left open overnight
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && view === "today") render();
  });

  render();
  checkReminders();
  setInterval(checkReminders, 30 * 1000);

  // offline support + notifications on phones (needs https or localhost, which GitHub Pages is)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
