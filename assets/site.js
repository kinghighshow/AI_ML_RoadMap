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
const side = $(".side details");
if (side && innerWidth <= 900) side.open = false;

async function copy(text, btn) {
  const old = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = "Copied"; }
  catch { btn.textContent = "Select the text to copy it"; }
  setTimeout(() => (btn.textContent = old), 1800);
}
for (const b of $$(".copy")) b.addEventListener("click", () => copy($("code", b.parentElement).textContent, b));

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
    again.addEventListener("click", () => { draw(); quizBox.scrollIntoView(); });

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
        names.slice(1).forEach(k => (f(k).value = "")); boxes.forEach(b => (b.checked = false));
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
      const answer = await ask(`${cfg.scriptUrl}?student=${studentCode()}`);
      if (!answer.ok) throw 0;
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
    const draw = () => { $("#myCode").textContent = load().code || "You get a code when you hand in your first project."; };
    codeForm.addEventListener("submit", e => {
      e.preventDefault();
      const value = $("#f-code").value.trim().toLowerCase(), good = CODE.test(value);
      $("#e-code").hidden = good;
      if (!good) return $("#f-code").focus();
      save({ code: value }); $("#f-code").value = ""; draw(); show();
    });
    draw();
  }
}

// ---------- home page: draw dots, watch the line learn ----------
const plot = $("#plot");
if (plot) {
  const X = v => 60 + v * 54, Y = v => 380 - v * 3.5;     // hours 0-10, marks 0-100
  const first = [[1, 30], [2, 52], [3.5, 44], [5, 71], [6.6, 62], [8.3, 86]];
  let dots = first.map(d => [...d]);
  const NS = "http://www.w3.org/2000/svg";
  const make = (tag, at, cls) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (cls) e.setAttribute("class", cls); return e; };
  const layer = $("#dots");
  const clamp = v => Math.max(0, Math.min(100, v));
  const render = () => {
    layer.replaceChildren();
    const n = dots.length, mx = dots.reduce((s, d) => s + d[0], 0) / n, my = dots.reduce((s, d) => s + d[1], 0) / n;
    const sxx = dots.reduce((s, d) => s + (d[0] - mx) ** 2, 0), sxy = dots.reduce((s, d) => s + (d[0] - mx) * (d[1] - my), 0);
    const ok = n > 1 && sxx > 0.01;
    if (ok) {
      const m = sxy / sxx, c = my - m * mx;
      for (const d of dots) layer.append(make("line", { x1: X(d[0]), y1: Y(d[1]), x2: X(d[0]), y2: Y(c + m * d[0]) }, "miss"));
      layer.append(make("line", { x1: X(0), y1: Y(c), x2: X(10), y2: Y(c + 10 * m) }, "fitline"));
      $("#fitOut").textContent = `Study 6 hours and the line predicts a mark of about ${Math.round(clamp(c + 6 * m))}.`;
    } else $("#fitOut").textContent = "Add at least two dots in different places so the line has something to learn from.";
    for (const d of dots) layer.append(make("circle", { cx: X(d[0]), cy: Y(d[1]), r: 9 }, "dot"));
  };
  const put = (h, mark) => { if (dots.length < 60) { dots.push([Math.max(0, Math.min(10, h)), clamp(mark)]); render(); } };
  plot.addEventListener("click", e => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(plot.getScreenCTM().inverse());
    put((p.x - 60) / 54, (380 - p.y) / 3.5);
  });
  $("#addDot").addEventListener("click", () => put(Math.random() * 10, Math.random() * 100));
  $("#resetDots").addEventListener("click", () => { dots = first.map(d => [...d]); render(); });
  render();
}

paint();
}
