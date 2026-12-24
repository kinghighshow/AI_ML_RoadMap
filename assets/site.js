/* Progress, quizzes, submissions and feedback. No server and no build step needed. */
{
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const cfg = window.COURSE;

// ---------- saved progress (stays in this browser) ----------
const KEY = "ai-roadmap-v1";
let memory = {};
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return memory; } };
const save = change => {
  const all = { ...load(), ...change };
  memory = all;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode: keep going */ }
  paint();
};

function paint() {
  const all = load();
  for (const el of $$("[data-tick]")) {
    const done = !!all[el.dataset.tick];
    el.textContent = done ? "✓" : "";
    if (done) { el.setAttribute("role", "img"); el.setAttribute("aria-label", "done"); }
    else { el.removeAttribute("role"); el.removeAttribute("aria-label"); }
  }
  const weeks = Array.from({ length: 18 }, (_, i) => i + 1);
  const done = weeks.filter(w => all["week" + w]).length;
  const next = weeks.find(w => !all["week" + w]);
  const start = $("#start");
  if (start && done) {
    start.textContent = next ? `Continue with week ${next}` : "See your progress";
    start.href = next ? `weeks/week-${String(next).padStart(2, "0")}.html` : "progress.html";
  }
  const bar = $("#bar");
  if (bar) {
    $("i", bar).style.width = done / 18 * 100 + "%";
    bar.setAttribute("aria-valuenow", done);
    $("#barText").textContent = `${done} of 18 weeks done`;
    for (const el of $$("[data-score]")) el.textContent = all[el.dataset.score] || "Not taken yet";
  }
  const btn = $("#done");
  if (btn) {
    const is = !!all[btn.dataset.key];
    btn.textContent = is ? "Done ✓ (undo)" : btn.dataset.label;
    btn.setAttribute("aria-pressed", is);
  }
}
$("#done")?.addEventListener("click", e => {
  const k = e.currentTarget.dataset.key;
  save({ [k]: !load()[k] });
});

// ---------- small things ----------
const top_ = $(".top");
addEventListener("scroll", () => top_.classList.toggle("stuck", scrollY > 8), { passive: true });
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("focus");
// Plays a short slide-in on an element, in the direction the reader moved.
const slideIn = (el, way) => {
  el.classList.remove("moved", "fwd", "bk");
  if (!way || calm()) return;
  void el.offsetWidth;
  el.classList.add("moved", way > 0 ? "fwd" : "bk");
};

async function copy(text, btn) {
  const old = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = "Copied"; }
  catch { btn.textContent = "Select the text to copy it"; }
  setTimeout(() => (btn.textContent = old), 1800);
}
for (const b of $$(".copy")) b.addEventListener("click", () => copy($("code", b.parentElement).textContent, b));

// ---------- slides ----------
const deck = $("#deck");
if (deck) {
  const list = $$(".slides > li", deck), bar = $(".deckbar", deck), full = $(".full", bar), hear = $(".hear", bar);
  const [back, next] = $$("[data-d]", bar), voice = window.speechSynthesis;
  let at = 0;
  const quiet = () => { voice?.cancel(); hear.textContent = "Listen"; };
  const go = (to, way) => {
    at = Math.max(0, Math.min(list.length - 1, to));
    list.forEach((li, i) => li.classList.toggle("on", i === at));
    slideIn($(".sheet", list[at]), way);
    $(".n", bar).textContent = `${at + 1} of ${list.length}`;
    back.disabled = at === 0; next.disabled = at === list.length - 1;
    quiet();
  };
  const move = d => { if (list[at + d]) go(at + d, d); };
  bar.hidden = false; go(0);
  back.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));

  if (voice && window.SpeechSynthesisUtterance) {
    hear.hidden = false;
    hear.addEventListener("click", () => {
      if (hear.textContent === "Stop") return quiet();
      const words = new SpeechSynthesisUtterance(`${list[at].getAttribute("aria-label")}. ${$(".say", list[at]).textContent}`);
      words.lang = "en"; words.rate = 0.95;
      words.onend = words.onerror = () => { hear.textContent = "Listen"; };
      voice.cancel(); voice.speak(words); hear.textContent = "Stop";
    });
    addEventListener("pagehide", quiet);
  }

  const big = on => {
    deck.classList.toggle("big", on);
    document.body.style.overflow = on ? "hidden" : "";
    full.textContent = on ? "Close full screen" : "Full screen";
    if (on) deck.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen();
  };
  full.addEventListener("click", () => big(!deck.classList.contains("big")));
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && deck.classList.contains("big")) big(false); });
  addEventListener("keydown", e => {
    const open = deck.classList.contains("big");
    if (e.key === "Escape" && open) { big(false); e.stopImmediatePropagation(); return; }
    if (!open && !deck.contains(document.activeElement)) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); move(1); }
    if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); move(-1); }
  });
}

// ---------- one step at a time, and focus mode ----------
const lesson = $("main[data-page]");
if (lesson) {
  const root = document.documentElement, page = "step-" + lesson.dataset.page;
  const parts = $$(".step", lesson), links = $$(".steps a"), all = $("#showAll");
  const back = $("#back"), next = $("#fwd");
  let at = 0;
  const open = (to, way) => {
    at = to;
    parts.forEach((p, i) => p.classList.toggle("on", i === at));
    links.forEach((a, i) => { a.classList.toggle("seen", i < at); i === at ? a.setAttribute("aria-current", "step") : a.removeAttribute("aria-current"); });
    back.hidden = at === 0;
    next.hidden = at === parts.length - 1;
    if (!next.hidden) next.textContent = "Next: " + parts[at + 1].dataset.name;
    $("#count").textContent = `Step ${at + 1} of ${parts.length}`;
    slideIn(parts[at], way);
    if (way) save({ [page]: at });
  };
  const travel = to => {
    if (to === at || !parts[to]) return;
    window.speechSynthesis?.cancel();
    open(to, to - at);
    history.replaceState(null, "", "#" + parts[to].id);
    scrollTo({ top: 0, behavior: "instant" });
    parts[to].focus({ preventScroll: true });
  };
  const find = () => { try { const el = document.getElementById(decodeURIComponent(location.hash.slice(1))); return parts.findIndex(p => p === el || p.contains(el)); } catch { return -1; } };

  const whole = on => {
    lesson.classList.toggle("whole", on); $(".stepnav").hidden = on;
    all.textContent = on ? "Show one step at a time" : "Show everything on one page";
  };
  all.hidden = false;
  all.addEventListener("click", () => { const on = !load().whole; save({ whole: on }); whole(on); });
  links.forEach((a, i) => a.addEventListener("click", e => { if (!load().whole) { e.preventDefault(); travel(i); } }));
  back.addEventListener("click", () => travel(at - 1));
  next.addEventListener("click", () => travel(at + 1));
  addEventListener("hashchange", () => { const to = find(); if (to >= 0 && !load().whole) open(to); });

  const focus = on => {
    root.classList.toggle("focus", on);
    save({ focus: on }); whole(!on && !!load().whole);
    scrollTo({ top: 0, behavior: "instant" });
    (on ? $(".focusbar [data-focus]") : $(".focusbtn")).focus({ preventScroll: true });
  };
  $(".focusbtn").hidden = false;
  for (const b of $$("[data-focus]")) b.addEventListener("click", () => focus(!root.classList.contains("focus")));
  addEventListener("keydown", e => { if (e.key === "Escape" && root.classList.contains("focus")) focus(false); });

  // Come back to the step you were on, unless the link names one.
  const asked = find();
  open(asked >= 0 ? asked : Math.min(load()[page] || 0, parts.length - 1));
  whole(!root.classList.contains("focus") && !!load().whole);
  if (asked < 0) scrollTo(0, 0);
}

// ---------- talking to the teacher's Google Sheet ----------
const CODE = /^[a-z][a-z0-9]{15}$/;
const makeCode = () => {
  const abc = "abcdefghijkmnpqrstuvwxyz", all = abc + "23456789";
  return [...crypto.getRandomValues(new Uint32Array(16))].map((r, i) => i ? all[r % all.length] : abc[r % abc.length]).join("");
};
// A private code that links this student to their own feedback.
const studentCode = () => { if (!CODE.test(load().code || "")) save({ code: makeCode() }); return load().code; };
// No extra headers here: Google only accepts simple requests from a website.
const ask = async (url, options = {}) => {
  const r = await fetch(url, { ...options, redirect: "follow", signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw r.status;
  return r.json();
};

// Who the teacher says this student is. It comes from the Students tab in the Sheet.
const greet = () => {
  const me = load().me;
  for (const el of $$("[data-me]")) {
    el.hidden = !me;
    if (me) el.textContent = `${me.name ? `Hello, ${me.name}. ` : ""}Your student ID is ${me.id}.`;
  }
};
const fetchMine = async code => {
  const answer = await ask(`${cfg.scriptUrl}?student=${code}`);
  if (!answer.ok) throw 0;
  if (answer.student || load().me) save({ me: answer.student || null });
  greet();
  return answer;
};
// A personal link ends in #me= and the private code.
const invite = /^#me=([a-z][a-z0-9]{15})$/.exec(location.hash);
if (invite) {
  const said = $("#hello");
  const tell = text => { if (said) { said.hidden = false; said.textContent = text; } };
  const old = { code: load().code, me: load().me };
  tell("Opening your personal link…");
  ask(`${cfg.scriptUrl}?student=${invite[1]}`).then(answer => {
    if (!answer.student) throw "unknown";
    save({ code: invite[1], me: answer.student }); greet();
    history.replaceState(null, "", location.pathname);
  }).catch(why => {
    if (old.me) greet();
    tell(why === "unknown" ? "This link is not on your teacher's list. Ask your teacher for a new one." : "We could not check your personal link. Look at your connection, then open the link again.");
  });
}
greet();

// ---------- quizzes ----------
const shuffle = list => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
// Text may hold `code`. Everything is added as text, never as HTML.
const rich = (el, text) => {
  text.split("`").forEach((part, i) => {
    if (i % 2) { const c = document.createElement("code"); c.textContent = part; el.append(c); }
    else el.append(part);
  });
  return el;
};

const quizBox = $("#quiz");
if (quizBox) {
  const { key, exam, items } = JSON.parse($("#quizData").textContent);
  const draw = () => {
    quizBox.replaceChildren();
    let answered = 0, right = 0;
    const score = document.createElement("p");
    score.className = "score"; score.setAttribute("role", "status");

    const again = document.createElement("button");
    again.className = "btn plain"; again.type = "button"; again.textContent = "Try again";
    again.addEventListener("click", () => { draw(); quizBox.parentElement.scrollIntoView(); });

    const mark = (set, item, picked) => {
      for (const o of $$(".opt", set)) {
        const input = $("input", o), good = input.value === "0";
        input.disabled = true;
        if (good || input === picked) {
          o.classList.add(good ? "right" : "wrong");
          const tag = document.createElement("em");
          tag.textContent = good ? "Correct" : "Your answer";
          o.append(tag);
        }
      }
      const why = document.createElement("p");
      why.className = "why"; rich(why, item.why); set.append(why);
      answered++; if (picked?.value === "0") right++;
    };
    const finish = () => {
      const pass = right / items.length >= 0.75;
      score.textContent = `You got ${right} of ${items.length}. ` + (exam
        ? (pass ? "You passed. You are ready for the milestone project." : "You need 6 to pass. Read the explanations, go back to those weeks, then try again.")
        : (pass ? "Well done." : "Read the explanations, then try again tomorrow. Coming back later helps you remember."));
      quizBox.append(score, again);
      save({ [key]: `${right} of ${items.length}` });
    };

    const sets = items.map((item, n) => {
      const set = document.createElement("fieldset"); set.className = "q";
      const legend = document.createElement("legend"); rich(legend, `${n + 1}. ${item.q}`); set.append(legend);
      shuffle(item.options.map((text, i) => ({ text, i }))).forEach(o => {
        const label = document.createElement("label"); label.className = "opt";
        const input = document.createElement("input");
        input.type = "radio"; input.name = key + n; input.value = o.i;
        label.append(input, rich(document.createElement("span"), o.text));
        set.append(label);
      });
      quizBox.append(set);
      return set;
    });

    if (exam) {
      const check = document.createElement("button");
      check.className = "btn"; check.type = "button"; check.textContent = "Mark my assessment"; check.style.marginTop = "26px";
      const msg = document.createElement("p"); msg.className = "err"; msg.setAttribute("role", "alert");
      check.addEventListener("click", () => {
        const open = sets.findIndex(s => !$("input:checked", s));
        if (open >= 0) { msg.textContent = `Question ${open + 1} has no answer yet.`; $("input", sets[open]).focus(); return; }
        sets.forEach((s, n) => mark(s, items[n], $("input:checked", s)));
        check.remove(); msg.remove(); finish();
      });
      quizBox.append(check, msg);
    } else {
      sets.forEach((s, n) => {
        const check = document.createElement("button");
        check.className = "btn plain"; check.type = "button"; check.textContent = "Check answer"; check.disabled = true;
        s.addEventListener("change", () => (check.disabled = false));
        check.addEventListener("click", () => {
          mark(s, items[n], $("input:checked", s)); check.remove();
          if (answered === items.length) finish();
        });
        s.append(check);
      });
    }
  };
  draw();
}

// ---------- milestone submission ----------
const form = $("#submit");
if (form) {
  const n = form.dataset.n, draftKey = "draft" + n;
  const f = name => form.elements[name];
  const names = ["student", "link", "demo", "about", "ai"];
  const draft = load()[draftKey] || {};
  names.forEach(k => { if (draft[k]) f(k).value = draft[k]; });
  // A student on the teacher's list does not type a name.
  const known = () => {
    const me = load().me;
    f("student").closest(".field").hidden = !!me; $("#noId").hidden = !!me;
    if (me) f("student").value = me.name || me.id;
  };
  known(); addEventListener("mine", known);
  const boxes = $$("[name=have]", form);
  boxes.forEach((b, i) => (b.checked = !!draft.have?.[i]));
  form.addEventListener("input", () => save({ [draftKey]: { ...Object.fromEntries(names.map(k => [k, f(k).value])), have: boxes.map(b => b.checked) } }));

  const problem = (name, text) => {
    const input = f(name), box = $("#e-" + name);
    box.textContent = text; box.hidden = !text;
    text ? input.setAttribute("aria-invalid", "true") : input.removeAttribute("aria-invalid");
    return !!text;
  };
  const badUrl = v => { try { return !/^https?:$/.test(new URL(v).protocol); } catch { return true; } };

  form.addEventListener("submit", e => {
    e.preventDefault();
    const v = Object.fromEntries(names.map(k => [k, f(k).value.trim()]));
    const bad = [
      problem("student", v.student ? "" : "Add the name your teacher knows you by."),
      problem("link", badUrl(v.link) ? "Paste the full address, starting with https://" : ""),
      problem("demo", v.demo && badUrl(v.demo) ? "Paste the full address, starting with https://, or leave this empty." : ""),
      problem("about", v.about.length < 40 ? "Write at least a sentence or two about what you built and found." : ""),
      problem("ai", v.ai.length < 10 ? "Say how you used AI. If you did not use it, write that." : "")
    ];
    const first = bad.indexOf(true);
    if (first >= 0) { f(names[first]).focus(); $("#sent").hidden = true; return; }

    const entry = {
      milestone: n, code: studentCode(), ...v,
      assessment: load()["exam" + n] || (n === "5" ? "None for this phase" : "Not taken"),
      checklist: boxes.map(b => `${b.checked ? "[x]" : "[ ]"} ${b.value}`).join("\n")
    };
    $("#asText").onclick = ev => copy([`Milestone ${n}: ${form.dataset.title}`, `Name: ${v.student}`, `Project: ${v.link}`,
      `Demo: ${v.demo || "none"}`, `Assessment: ${entry.assessment}`, "", v.about, "", `How I used AI: ${v.ai}`, "", entry.checklist].join("\n"), ev.currentTarget);
    send(entry);
  });

  const tell = (head, text) => {
    $("#sentHead").textContent = head; $("#sentText").textContent = text;
    $("#sent").hidden = false; $("#sent").focus();
  };
  const button = $("[type=submit]", form);
  const send = async entry => {
    if (!cfg.scriptUrl) return tell("Hand-in is not connected yet", "Your teacher still has to connect this form. Copy your work as text and send it to them another way for now.");
    // The same text keeps the same id, so pressing twice never saves it twice.
    const text = JSON.stringify(entry), last = load()["try" + n];
    const id = last?.text === text ? last.id : makeCode();
    save({ ["try" + n]: { text, id } });
    button.disabled = true; button.textContent = "Sending…"; $("#sent").hidden = true;
    try {
      const answer = await ask(cfg.scriptUrl, { method: "POST", body: JSON.stringify({ ...entry, id }) });
      if (answer.ok) {
        save({ [draftKey]: { student: entry.student }, ["try" + n]: null });
        names.slice(1).forEach(k => (f(k).value = "")); known(); boxes.forEach(b => (b.checked = false));
        tell("Sent", "Your teacher has your project. Their feedback will show up below on this page.");
        dispatchEvent(new Event("sent"));
      } else tell("Not sent", `${answer.error} Your text is still in the form.`);
    } catch {
      tell("We could not confirm that it arrived", "Check your connection and press Send again. It is safe to press it more than once. Your text is still in the form.");
    }
    button.disabled = false; button.textContent = "Send my project";
  };
}

// ---------- status and feedback, read from the teacher's Google Sheet ----------
const subs = $("#subs");
if (subs) {
  const only = subs.dataset.n, status = $("#subsText"), refresh = $("#refresh");
  const add = (parent, tag, cls, text) => {
    const el = document.createElement(tag); if (cls) el.className = cls; if (text) el.textContent = text;
    parent.append(el); return el;
  };
  const show = async () => {
    subs.replaceChildren();
    const none = "Nothing handed in yet. Your projects and your teacher's feedback will appear here.";
    if (!cfg.scriptUrl) { status.textContent = "Hand-in is not connected yet. Your teacher needs to finish the setup."; return; }
    if (!load().code) { status.textContent = none; return; }
    status.textContent = "Checking…"; refresh.disabled = true;
    try {
      const answer = await fetchMine(studentCode());
      dispatchEvent(new Event("mine"));
      const list = answer.entries.filter(i => !only || String(i.milestone) === only);
      status.textContent = list.length ? "" : none;
      for (const i of list) {
        const li = add(subs, "li");
        add(li, "b", "", `Milestone ${i.milestone}`);
        const cls = /approved/i.test(i.status) ? "ok" : /changes/i.test(i.status) ? "fix" : "";
        const line = add(li, "div"); add(line, "span", "st " + cls, i.status || "Waiting for review");
        line.append(`, sent on ${new Date(i.received).toLocaleDateString()}${i.score ? `. Score: ${i.score} of 100` : ""}`);
        add(li, "div", "sentlink", i.link);
        if (i.feedback) add(li, "div", "say", i.feedback);
      }
    } catch {
      status.textContent = "Could not load your feedback. Check your connection, then press Check again.";
    }
    refresh.disabled = false;
  };
  refresh.addEventListener("click", show);
  addEventListener("sent", show);
  show();

  const codeForm = $("#codeForm");
  if (codeForm) {
    const draw = () => { $("#myCode").textContent = load().code || "Open the personal link from your teacher to get your code."; };
    codeForm.addEventListener("submit", e => {
      e.preventDefault();
      const value = $("#f-code").value.trim().toLowerCase().split("#me=").pop(), good = CODE.test(value);
      $("#e-code").hidden = good;
      if (!good) return $("#f-code").focus();
      save({ code: value, me: null }); greet(); $("#f-code").value = ""; draw(); show();
    });
    draw();
  }
}

// ---------- home page: draw dots, watch the line learn ----------
const plot = $("#plot");
if (plot) {
  const X = v => 60 + v * 54, Y = v => 366 - v * 3.4;     // hours 0-10, marks 0-100
  const first = [[1, 30], [2, 52], [3.5, 44], [5, 71], [6.6, 62], [8.3, 86]];
  const NS = "http://www.w3.org/2000/svg", layer = $("#dots");
  const make = (tag, at, cls) => { const e = document.createElementNS(NS, tag); set(e, at); if (cls) e.setAttribute("class", cls); return e; };
  const set = (e, at) => { for (const k in at) e.setAttribute(k, at[k]); };
  const clamp = v => Math.max(0, Math.min(100, v));
  const line = make("line", {}, "fitline");
  let dots = [], frame = 0, last = 0;
  // Two springs: the height of the line at its left and right end.
  const left = { now: 12, speed: 0, goal: 12 }, right = { now: 12, speed: 0, goal: 12 };

  const draw = () => {
    set(line, { x1: X(0), y1: Y(left.now), x2: X(10), y2: Y(right.now) });
    for (const d of dots) {
      const y = left.now + (right.now - left.now) * d.h / 10;
      set(d.miss, { x1: X(d.h), y1: Y(d.m), x2: X(d.h), y2: Y(y) });
      set(d.el, { cx: X(d.h), cy: Y(d.m), r: d.size.now });
    }
  };
  const tick = t => {
    const dt = Math.min(0.03, (t - last) / 1000 || 0.016); last = t;
    let moving = false;
    for (const s of [left, right, ...dots.map(d => d.size)]) {
      s.speed += ((s.goal - s.now) * 90 - s.speed * 11) * dt;
      s.now += s.speed * dt;
      if (Math.abs(s.speed) > 0.05 || Math.abs(s.goal - s.now) > 0.05) moving = true; else { s.now = s.goal; s.speed = 0; }
    }
    draw(); frame = moving ? requestAnimationFrame(tick) : 0;
  };
  const learn = () => {
    const n = dots.length, mx = dots.reduce((s, d) => s + d.h, 0) / n, my = dots.reduce((s, d) => s + d.m, 0) / n;
    const sxx = dots.reduce((s, d) => s + (d.h - mx) ** 2, 0), sxy = dots.reduce((s, d) => s + (d.h - mx) * (d.m - my), 0);
    const m = sxy / sxx, c = my - m * mx;
    left.goal = c; right.goal = c + 10 * m;
    $("#fitOut").textContent = `Study 6 hours, and it predicts a mark of ${Math.round(clamp(c + 6 * m))}.`;
    if (calm()) { for (const s of [left, right, ...dots.map(d => d.size)]) s.now = s.goal; draw(); }
    else if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  };
  const add = (h, m) => {
    const d = { h, m, size: { now: 0, speed: 0, goal: 10 }, el: make("circle", {}), miss: make("line", {}, "miss") };
    dots.push(d); layer.prepend(d.miss); layer.append(d.el);
  };
  const put = (h, m) => { if (dots.length < 60) { add(Math.max(0, Math.min(10, h)), clamp(m)); learn(); } };
  const reset = () => { dots = []; layer.replaceChildren(line); first.forEach(d => add(...d)); learn(); };
  plot.addEventListener("click", e => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(plot.getScreenCTM().inverse());
    if (p.x > 22 && p.x < 626 && p.y > 2 && p.y < 414) put((p.x - 60) / 54, (366 - p.y) / 3.4);
  });
  $("#addDot").addEventListener("click", () => put(Math.random() * 10, Math.random() * 100));
  $("#resetDots").addEventListener("click", reset);
  reset();
}

// ---------- home page: the road, inked up to where the student is ----------
const road = $("#road");
if (road) {
  const stops = $$("[data-key]", road), saved = load();
  let now = stops.findIndex(s => !saved[s.dataset.key]);
  if (now < 0) now = stops.length;
  stops.forEach((s, i) => { s.classList.toggle("past", i < now); s.classList.toggle("now", i === now); });
  if (stops[now]) {
    const here = document.createElement("span"); here.className = "here";
    here.textContent = now ? "You are here" : "Start here"; stops[now].append(here);
  }
  const route = () => {
    const box = road.getBoundingClientRect();
    const at = stops.map(s => { const r = $("i", s).getBoundingClientRect(); return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2]; });
    const path = pts => pts.map(([x, y], i) => {
      if (!i) return `M${x} ${y}`;
      const [a, b] = pts[i - 1], dx = x - a, dy = y - b, bend = i % 2 ? 16 : -16;
      if (Math.abs(dy) < 20) return `C${a + dx / 3} ${b + bend} ${a + dx * 2 / 3} ${y - bend} ${x} ${y}`;          // along a row
      if (box.width < 700) return `C${a} ${b + dy / 2} ${x} ${y - dy / 2} ${x} ${y}`;                            // down a phone screen
      const out = a > box.width / 2 ? box.width + 45 : -45;                                                                // round the bend
      return `C${out} ${b} ${out} ${y} ${x} ${y}`;
    }).join("");
    $(".grey", road).setAttribute("d", path(at));
    $(".ink", road).setAttribute("d", now ? path(at.slice(0, now + 1)) : "");
  };
  route(); new ResizeObserver(route).observe(road); document.fonts?.ready.then(route);
  const ink = $(".ink", road);
  if (now && !calm()) new IntersectionObserver((seen, watch) => {
    if (!seen.some(s => s.isIntersecting)) return;
    watch.disconnect();
    ink.setAttribute("pathLength", 1); ink.style.strokeDasharray = 1;
    ink.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1400, easing: "cubic-bezier(.4,0,.2,1)" });
  }, { threshold: 0.15 }).observe(road);
}

// ---------- resources: open the phase the student is in ----------
const shelves = $$(".shelf[data-phase]");
if (shelves.length) {
  const all = load(), at = Array.from({ length: 18 }, (_, i) => i + 1).find(w => !all["week" + w]) || 18;
  const phase = [3, 7, 12, 16, 18].findIndex(end => at <= end) + 1;
  shelves.forEach(s => (s.open = Number(s.dataset.phase) === phase));
}

paint();
}
