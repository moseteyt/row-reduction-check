import { check, InputError } from "./lib/check.js";
import { TEXTS } from "./texts.js";

const $ = (id) => document.getElementById(id);
const make = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const EXAMPLE = "2 1 -1 | 8\n-3 -1 2 | -11\n-2 1 2 | -3\n\nR2 -> R2 + 3/2 R1, R3 -> R3 + R1\n2 1 -1 | 8\n0 1/2 1/2 | 1\n0 2 1 | 5\n\nR3 -> R3 - 4R2\n2 1 -1 | 8\n0 1/2 1/2 | 1\n0 0 -1 | 3\n\n2 1 -1 | 8\n0 1 1 | 2\n0 0 1 | -3";
const KIND = { ok: "ok", same: "ok", doubt: "odd", label: "odd", wrong: "bad", lost: "bad", shape: "bad" };

let lang = (navigator.language || "en").toLowerCase().startsWith("es") ? "es" : "en";
let last = null, T;

/** Text with `code` between backquotes. */
function rich(text) {
  const item = make("li");
  text.split("`").forEach((part, i) => item.append(i % 2 ? make("code", "", part) : part));
  return item;
}

function translate() {
  T = TEXTS[lang];
  document.documentElement.lang = lang;
  for (const node of document.querySelectorAll("[data-t]")) node.textContent = T[node.dataset.t];
  $("lang").textContent = T.other;
  $("lang").lang = lang === "es" ? "en" : "es";
  $("how").replaceChildren(...T.how.map(rich));
  $("error").textContent = "";
  if (last) show(last);
}

function table({ rows, bar = -1 }, marks = [], doubt = false) {
  const box = make("div", "scroll"), grid = make("table"), body = make("tbody");
  rows.forEach((row, i) => {
    const line = make("tr", marks.some((m) => m.row === i && m.col === undefined) ? "wrong" : "");
    row.forEach((value, j) => {
      const cell = make("td", "", `${value}`.replace("-", "−"));
      if (j === bar && j) cell.classList.add("bar");
      if (marks.some((m) => m.row === i && m.col === j)) cell.classList.add("wrong", ...(doubt ? ["doubt"] : []));
      line.append(cell);
    });
    body.append(line);
  });
  grid.append(body);
  box.append(grid);
  return box;
}

const list = (cells) => cells.map((c) => T.cell(c.col + 1, `${c.right}`.replace("-", "−"))).join("; ");
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const letters = (text) => (lang === "es" ? text.replace(/R(?=\d)/g, "F") : text);

function byRow(cells) {
  const rows = new Map();
  for (const c of cells) rows.set(c.row, [...(rows.get(c.row) || []), c]);
  return [...rows];
}

function explain(s) {
  const out = [];
  if (s.unread) out.push(T.unread(s.note));
  if (s.verdict === "ok") out.push(s.labelled ? T.labelled(s.note) : s.ops ? T.did(letters(s.ops.join(", "))) : T.tangled);
  if (s.verdict === "same") out.push(T.nothing);
  if (s.verdict === "shape") out.push(T.shape);
  if (s.verdict === "lost") out.push(T.lost);
  if (s.verdict === "label") {
    out.push(T.label(s.note));
    if (s.ops?.length) out.push(T.did(letters(s.ops.join(", "))));
  }
  if (s.verdict === "label" || s.verdict === "lost") for (const [row, cells] of byRow(s.cells)) out.push(T.shouldBe(row + 1, list(cells)));
  if (s.verdict === "wrong" || s.verdict === "doubt") {
    for (const r of s.rows) {
      if (r.said) out.push(T.said(r.row + 1, s.note, capital(list(r.cells))));
      else out.push(r.op ? T.guess(r.row + 1, letters(r.op), list(r.cells)) : T.noGuess(r.row + 1));
    }
    if (s.verdict === "doubt") out.push(T.doubt);
  }
  return out;
}

function marksOf(s) {
  if (s.rows) return s.rows.flatMap((r) => (r.cells.length ? r.cells.map((c) => ({ row: r.row, col: c.col })) : [{ row: r.row }]));
  return s.cells || [];
}

function show(r) {
  $("verdict").textContent = r.firstBad ? T.first(r.firstBad) : r.firstOdd ? T.look(r.firstOdd) : T.allOk(r.steps.length);
  const first = make("li");
  first.append(table(r.matrices[0]));
  const bar = r.matrices.find((m) => m.bar > 0)?.bar ?? -1;
  $("steps").replaceChildren(first, ...r.steps.map((s, i) => {
    const item = make("li"), kind = KIND[s.verdict], move = make("div", `move ${kind}`);
    move.append(make("b", "", `${{ ok: "✓", bad: "✗", odd: "?" }[kind]} ${T.step(i + 1)}: ${T[kind]}`), ...explain(s).map((t) => make("p", "", t)));
    if (i + 1 === r.firstBad && i + 1 < r.steps.length) move.append(make("p", "", T.after));
    const m = r.matrices[i + 1];
    item.append(move, table({ rows: m.rows, bar: m.bar < 0 ? bar : m.bar }, marksOf(s), kind === "odd"));
    return item;
  }));
  $("end").textContent = T.end[r.form];
  $("answer").lastElementChild.replaceChildren(table({ rows: r.answer, bar }));
  $("result").hidden = false;
}

function run() {
  $("error").textContent = "";
  $("work").removeAttribute("aria-invalid");
  try {
    last = check($("work").value);
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    last = null;
    $("result").hidden = true;
    $("error").textContent = T.errors[error.code](error.data);
    $("work").setAttribute("aria-invalid", "true");
    $("work").focus();
    return;
  }
  show(last);
  $("verdict").focus();
}

$("go").addEventListener("click", run);
$("work").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) run(); });
$("example").addEventListener("click", () => { $("work").value = lang === "es" ? EXAMPLE.replace(/R(?=\d)/g, "F") : EXAMPLE; run(); });
$("clear").addEventListener("click", () => { $("work").value = ""; $("error").textContent = ""; $("result").hidden = true; last = null; $("work").focus(); });
$("lang").addEventListener("click", () => { lang = lang === "es" ? "en" : "es"; translate(); });
translate();
