// Exact checking of a row reduction written by hand. No DOM here: tested with `node --test`.

// ---------- Fractions of whole numbers of any size ----------
const gcd = (a, b) => { a = a < 0n ? -a : a; while (b) [a, b] = [b, a % b]; return a; };

export class Q {
  constructor(n, d = 1n) {
    if (d === 0n) throw new RangeError("division by zero");
    if (d < 0n) { n = -n; d = -d; }
    const g = gcd(n, d < 0n ? -d : d) || 1n;
    this.n = n / g;
    this.d = d / g;
  }
  add(o) { return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { return new Q(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { return new Q(this.n * o.n, this.d * o.d); }
  div(o) { return new Q(this.n * o.d, this.d * o.n); }
  eq(o) { return this.n === o.n && this.d === o.d; }
  get zero() { return this.n === 0n; }
  get one() { return this.n === 1n && this.d === 1n; }
  toString() { return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`; }
}
const ZERO = new Q(0n), ONE = new Q(1n);

/** "3", "-3/4", "0.25", ".5" or "1.5/2" as an exact fraction; null if it is not a number. */
export function number(text) {
  const parts = text.split("/");
  if (parts.length > 2) return null;
  const values = parts.map((part) => {
    const m = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(part);
    if (!m || !(m[2] || m[3]) || part.length > 60) return null;
    const decimals = m[3] || "";
    const n = BigInt((m[2] || "0") + decimals);
    return new Q(m[1] === "-" ? -n : n, 10n ** BigInt(decimals.length));
  });
  if (values.includes(null)) return null;
  if (values.length === 1) return values[0];
  return values[1].zero ? null : values[0].div(values[1]);
}

// ---------- Reading what was typed ----------
export class InputError extends Error {
  constructor(code, data = {}) { super(code); this.code = code; this.data = data; }
}
export const LIMITS = { rows: 12, columns: 16, matrices: 60 };

/** LaTeX to the plain way of writing: one row per line, a blank line between matrices. */
function plain(text) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u2212\u2012\u2013\u2014]/g, "-")
    .replace(/[\u00a0\u2007\u202f\ufeff]/g, " ")
    .replace(/\\(?:left|right|displaystyle|quad|qquad|,|;|!|:)(?![a-zA-Z])/g, " ")
    .replace(/\\[dt]?frac\s*\{\s*([^{}]+?)\s*\}\s*\{\s*([^{}]+?)\s*\}/g, " $1/$2 ")
    .replace(/-\s+(\d+\/\d+)/g, "-$1")
    .replace(/\\x(?:right|left)?(?:right)?arrow\s*(?:\[[^\]]*\])?\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g, "\n\n$1\n\n")
    .replace(/\\begin\s*\{(?:array)\}\s*\{[^}]*\}/g, "\n\n")
    .replace(/\\(?:begin|end)\s*\{[^}]*\}(?:\s*\[[^\]]*\])?/g, "\n\n")
    .replace(/\\\\(?:\s*\[[^\]]*\])?/g, "\n")
    .replace(/\\hline/g, " ")
    .replace(/&/g, " ")
    .replace(/\\left?rightarrow/g, "<->")
    .replace(/\\(?:to|rightarrow|longrightarrow|Rightarrow|sim)(?![a-zA-Z])/g, "->")
    .replace(/\\(?:cdot|times)/g, "*")
    .replace(/\$/g, " ");
}

const isOperation = (line) => /[RFrf]\s*_?\s*\{?\s*\d/.test(line);
const isSeparator = (line) => /^(?:[-~=>⇒→\s]|<->)*$/.test(line);

function cells(line, number_) {
  let bar = -1;
  let body = line.replace(/^[\s[(|{\u23a1-\u23a6]+|[\s\])|}\u23a1-\u23a6;,]+$/g, "");
  body = body.replace(/\s*\/\s*/g, "/");
  const words = body.split(/[\s|]+/);
  // "0,5 1,25": the comma is a decimal one when blanks already separate the numbers.
  const decimal = words.length > 1 && !/,(\s|\||$)|(^|\s|\|),/.test(body) && words.every((w) => (w.match(/,/g) || []).length <= (w.includes("/") ? 2 : 1));
  if (decimal) body = body.replace(/,/g, ".");
  const tokens = body.replace(/\|/g, " | ").split(/[\s,;]+/).filter(Boolean);
  const row = [];
  for (const token of tokens) {
    if (token === "|") { bar = row.length; continue; }
    const value = number(token);
    if (!value) throw new InputError("number", { line: number_, token: token.slice(0, 40) });
    row.push(value);
  }
  return { row, bar };
}

/** The matrices, in order, each with the operation written before it ("" if none). */
export function parse(text) {
  const matrices = [];
  let rows = null, note = "";
  const finish = () => {
    if (!rows) return;
    matrices.push(rows);
    rows = null;
  };
  plain(text).split("\n").forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return finish();
    if (isOperation(line)) {
      finish();
      note = note ? `${note}, ${line}` : line;
      return;
    }
    if (isSeparator(line)) return finish();
    const { row, bar } = cells(line, index + 1);
    if (!row.length) return;
    if (!rows) {
      rows = { rows: [], bar, note, line: index + 1 };
      note = "";
      if (matrices.length >= LIMITS.matrices) throw new InputError("many", LIMITS);
    }
    if (rows.rows.length && rows.rows[0].length !== row.length) {
      throw new InputError("ragged", { line: index + 1, got: row.length, expected: rows.rows[0].length });
    }
    rows.rows.push(row);
    if (rows.rows.length > LIMITS.rows || row.length > LIMITS.columns) throw new InputError("big", LIMITS);
  });
  finish();
  if (matrices.length < 2) throw new InputError(matrices.length ? "one" : "empty");
  return matrices;
}

// ---------- Linear algebra ----------
const isZero = (row) => row.every((v) => v.zero);
const same = (a, b) => a.every((v, i) => v.eq(b[i]));
const sameMatrix = (a, b) => a.every((row, i) => same(row, b[i]));
const combine = (c, a, k, b) => a.map((v, i) => c.mul(v).add(k.mul(b[i])));

export function rref(matrix) {
  const m = matrix.map((row) => row.slice());
  let top = 0;
  for (let col = 0; col < m[0].length && top < m.length; col++) {
    const pivot = m.findIndex((row, i) => i >= top && !row[col].zero);
    if (pivot < 0) continue;
    [m[top], m[pivot]] = [m[pivot], m[top]];
    const by = m[top][col];
    m[top] = m[top].map((v) => v.div(by));
    for (let i = 0; i < m.length; i++) {
      if (i !== top && !m[i][col].zero) m[i] = combine(ONE, m[i], new Q(-m[i][col].n, m[i][col].d), m[top]);
    }
    top++;
  }
  return m;
}

const leading = (row) => row.findIndex((v) => !v.zero);

/** "reduced", "echelon" or "" */
export function form(matrix) {
  let last = -1, ended = false, reduced = true;
  for (let i = 0; i < matrix.length; i++) {
    const col = leading(matrix[i]);
    if (col < 0) { ended = true; continue; }
    if (ended || col <= last) return "";
    last = col;
    reduced &&= matrix[i][col].one && matrix.every((row, j) => j === i || row[col].zero);
  }
  return reduced ? "reduced" : "echelon";
}

/** Is `row` a combination of the rows of a matrix already in reduced form? */
function inside(row, reduced) {
  let rest = row;
  for (const r of reduced) {
    const col = leading(r);
    if (col >= 0 && !rest[col].zero) rest = combine(ONE, rest, new Q(-rest[col].n, rest[col].d), r);
  }
  return isZero(rest);
}

// ---------- The operation the student wrote ----------
/** Returns a list of readings, each a list of {type, row, other?, terms?}; null if it is not understood. */
export function operations(note, height) {
  const text = note.replace(/[{}_*()\s]/g, "").replace(/[fr](?=\d)/gi, "R")
    .replace(/<->|<-->|<=>|↔|⇔|⟷/g, "~").replace(/->|=>|→|⇒|⟶/g, ">").replace(/:=|<-|←/g, "=");
  if (!text) return null;
  let readings = [[]];
  for (const piece of text.split(/[;,]+/).filter(Boolean)) {
    const options = one(piece, height);
    if (!options.length) return null;
    readings = readings.flatMap((r) => options.map((o) => [...r, o])).slice(0, 64);
  }
  return readings[0].length ? readings : null;
}

function terms(text, height) {
  const found = new Map();
  let rest = text;
  while (rest) {
    const m = /^([+-]?)([\d./]*)R(\d+)(?:\/(\d+))?/.exec(rest);
    if (!m || (rest !== text && !m[1])) return null;
    let k = m[2] ? number(m[2]) : ONE;
    const row = Number(m[3]) - 1;
    if (!k || row < 0 || row >= height || (m[4] && !BigInt(m[4]))) return null;
    if (m[4]) k = k.div(new Q(BigInt(m[4])));
    if (m[1] === "-") k = ZERO.sub(k);
    found.set(row, (found.get(row) || ZERO).add(k));
    rest = rest.slice(m[0].length);
  }
  return found.size ? found : null;
}

function one(piece, height) {
  const swap = /^R(\d+)~R(\d+)$/.exec(piece);
  if (swap) {
    const [a, b] = [Number(swap[1]) - 1, Number(swap[2]) - 1];
    return a !== b && Math.min(a, b) >= 0 && Math.max(a, b) < height ? [{ type: "swap", row: a, other: b }] : [];
  }
  let target = null, body = piece, m;
  if ((m = /^(.+)>R(\d+)$/.exec(piece))) [body, target] = [m[1], Number(m[2]) - 1];
  else if ((m = /^R(\d+)[=>](.+)$/.exec(piece))) [body, target] = [m[2], Number(m[1]) - 1];
  // "R1>-2R1+..." and "R2+R1>R2" are both used; try the other side if the first one is not a sum.
  if (target === null || target < 0 || target >= height) { if (target !== null) return []; }
  let sum = terms(body, height);
  if (!sum && (m = /^R(\d+)>(.+)$/.exec(piece))) { target = Number(m[1]) - 1; sum = terms(m[2], height); }
  if (!sum || target >= height) return [];
  const targets = target === null ? [...sum.keys()].reverse() : [target];
  return targets.map((row) => ({ type: "sum", row, terms: sum }));
}

/** What the operations give. `atOnce`: every one uses the rows of the matrix before the step. */
function apply(matrix, list, atOnce) {
  const out = matrix.map((r) => r);
  for (const op of list) {
    const from = atOnce ? matrix : out.slice();
    if (op.type === "swap") { [out[op.row], out[op.other]] = [out[op.other], out[op.row]]; continue; }
    let sum = matrix[0].map(() => ZERO);
    for (const [row, k] of op.terms) sum = combine(ONE, sum, k, from[row]);
    out[op.row] = sum;
  }
  return out;
}

// ---------- Working out which operation was meant ----------
const simple = (q) => (q.n < 0n ? -q.n : q.n) + q.d; // small numbers are likelier

/** Every  row = c·a + k·b  that explains at least some of `row`, best first. */
function guesses(row, target, matrix) {
  const width = row.length, list = [];
  const a = matrix[target];
  const try_ = (c, k, other) => {
    if (c.zero) return;
    const right = combine(c, a, k, other < 0 ? a : matrix[other]);
    const wrong = [];
    right.forEach((v, i) => { if (!v.eq(row[i])) wrong.push(i); });
    // Columns that decide something: zeros in both rows agree with anything.
    const proof = right.filter((v, i) => v.eq(row[i]) && !(a[i].zero && (other < 0 || matrix[other][i].zero))).length;
    list.push({ target, other, c, k, wrong, right, proof, cost: simple(c) + simple(k) });
  };
  for (let i = 0; i < width; i++) if (!a[i].zero && !row[i].zero) try_(row[i].div(a[i]), ZERO, -1);
  matrix.forEach((b, other) => {
    if (other === target) return;
    for (let i = 0; i < width; i++) {
      if (!b[i].zero) try_(ONE, row[i].sub(a[i]).div(b[i]), other);
      for (let j = i + 1; j < width; j++) {
        const det = a[i].mul(b[j]).sub(a[j].mul(b[i]));
        if (det.zero) continue;
        const c = row[i].mul(b[j]).sub(row[j].mul(b[i])).div(det);
        const k = a[i].mul(row[j]).sub(a[j].mul(row[i])).div(det);
        if (!k.zero) try_(c, k, other);
      }
    }
  });
  const params = (g) => (g.c.one ? 0 : 1) + (g.k.zero ? 0 : 1);
  return list.sort((x, y) => x.wrong.length - y.wrong.length || params(x) - params(y) || (x.cost < y.cost ? -1 : x.cost > y.cost ? 1 : 0))
    .map((g) => ({ ...g, spare: g.proof - params(g) }));
}

export function describe(op) {
  const R = (i) => `R${i + 1}`;
  if (op.type === "swap") return `${R(op.row)} ↔ ${R(op.other)}`;
  const term = (k, row, first) => {
    const negative = k.n < 0n, size = negative ? ZERO.sub(k) : k;
    const sign = first ? (negative ? "−" : "") : negative ? " − " : " + ";
    return `${sign}${size.one ? "" : size.d === 1n ? size : `(${size})`}${R(row)}`;
  };
  let sum = term(op.c, op.target, true);
  if (op.other >= 0) sum += term(op.k, op.other, false);
  return `${R(op.target)} → ${sum}`;
}

// ---------- One step ----------
/**
 * verdicts:
 *  ok         the new matrix can be reached (ops: what was done, when it is clear)
 *  doubt      it can be reached, but it looks like a simple operation with a slip (rows, as in `wrong`).
 *             With no spare column, as in a square matrix, almost any numbers can be reached.
 *  same       nothing changed
 *  label      the matrix is fine, but it is not what the written operation gives (cells: where they differ)
 *  wrong      some rows cannot come from the matrix before (rows: [{row, guess, cells}])
 *  lost       every row could come from the matrix before, but one equation has disappeared
 *  shape      the matrix has another size
 */
export function step(before, after, note = "") {
  if (before.length !== after.length || before[0].length !== after[0].length) return { verdict: "shape" };
  const readings = note ? operations(note, before.length) : null;
  const unread = Boolean(note) && !readings;
  const results = (readings || []).flatMap((list) => [false, true].map((atOnce) => ({ list, result: apply(before, list, atOnce) })));
  const match = results.find(({ result }) => sameMatrix(result, after));

  const reduced = rref(before);
  const equivalent = sameMatrix(reduced, rref(after));
  const changed = after.map((row, i) => i).filter((i) => !same(before[i], after[i]));

  if (equivalent) {
    if (match) return { verdict: "ok", ops: [], unread, labelled: true };
    if (!changed.length) return { verdict: readings ? "label" : "same", unread, ...difference(results, after) };
    const ops = recognise(before, after, changed);
    if (readings) return { verdict: "label", ops, ...difference(results, after) };
    if (!ops) {
      const slips = changed.map((row) => slip(before, after, row, before)).filter((s) => s.op && s.plain);
      if (slips.length) return { verdict: "doubt", rows: slips, unread };
    }
    return { verdict: "ok", ops, unread };
  }

  const outside = changed.filter((i) => !inside(after[i], reduced));
  if (!outside.length) return { verdict: "lost", unread, ...(readings && !match ? difference(results, after) : { cells: [] }) };

  // If the student said what they were doing, that is what the row is compared with.
  const said = closest(results, after);
  const rows = outside.map((row) => {
    if (said && !same(said[row], before[row])) {
      const columns = differences(said[row], after[row]);
      if (columns.length) return { row, said: true, cells: columns.map((col) => ({ col, right: said[row][col] })) };
    }
    const others = after.map((r, i) => (i !== row && inside(r, reduced) ? r : before[i]));
    return slip(before, after, row, others);
  });
  return { verdict: "wrong", rows, unread };
}

/** The likeliest operation for a row that does not add up, and the numbers it disagrees with. */
function slip(before, after, row, others) {
  const best = [before, others].map((m) => guesses(after[row], row, m.map((r, i) => (i === row ? before[row] : r)))[0])
    .filter(Boolean).sort((x, y) => x.wrong.length - y.wrong.length)[0];
  // A slip is believable when the rest of the row backs the guess up.
  if (best && best.wrong.length && best.spare >= 1 && best.wrong.length <= Math.max(1, Math.floor(after[row].length / 3))) {
    return { row, op: describe(best), plain: best.c.one, cells: best.wrong.map((col) => ({ col, right: best.right[col] })) };
  }
  return { row, cells: [] };
}

const differences = (a, b) => a.map((v, i) => i).filter((i) => !a[i].eq(b[i]));

/** Of the readings of a label, the result nearest to what was written. */
function closest(results, after) {
  let best = null, least = Infinity;
  for (const { result } of results) {
    const n = result.reduce((sum, row, i) => sum + differences(row, after[i]).length, 0);
    if (n < least) [best, least] = [result, n];
  }
  return best;
}

function difference(results, after) {
  const said = closest(results, after);
  return { cells: said ? said.flatMap((row, i) => differences(row, after[i]).map((col) => ({ row: i, col, right: row[col] }))) : [] };
}

/** The operations of a right step, or null when they are too tangled to name. */
function recognise(before, after, changed) {
  if (changed.length === 2) {
    const [a, b] = changed;
    if (same(before[a], after[b]) && same(before[b], after[a])) return [describe({ type: "swap", row: a, other: b })];
  }
  const now = before.map((r) => r), left = new Set(changed), ops = [];
  while (left.size) {
    let done = false;
    for (const row of left) {
      const exact = guesses(after[row], row, now)[0];
      if (!exact || exact.wrong.length) continue;
      ops.push(describe(exact));
      now[row] = after[row];
      left.delete(row);
      done = true;
      break;
    }
    if (!done) return null;
  }
  return ops;
}

/** Everything about a pasted reduction. */
export function check(text) {
  const matrices = parse(text);
  const steps = [];
  for (let i = 1; i < matrices.length; i++) {
    steps.push({ note: matrices[i].note, ...step(matrices[i - 1].rows, matrices[i].rows, matrices[i].note) });
  }
  const bad = steps.findIndex((s) => ["wrong", "lost", "shape"].includes(s.verdict));
  const odd = steps.findIndex((s) => ["doubt", "label"].includes(s.verdict));
  const last = matrices.at(-1).rows;
  return {
    matrices, steps, firstBad: bad < 0 ? null : bad + 1, firstOdd: odd < 0 ? null : odd + 1,
    form: form(last), answer: rref(matrices[0].rows),
  };
}
