import test from "node:test";
import assert from "node:assert/strict";
import { Q, check, form, number, operations, parse, rref, step } from "../site/lib/check.js";

const M = (text) => text.split(";").map((r) => r.trim().split(/\s+/).map(number));
const S = (m) => m.map((r) => r.join(" ")).join("; ");
const error = (text) => { try { parse(text); } catch (e) { return e; } assert.fail("it should not be accepted"); };

test("numbers are exact", () => {
  assert.equal(`${number("0.1").add(number("0.2"))}`, "3/10");
  assert.equal(`${number("-6/4")}`, "-3/2");
  assert.equal(`${number("1.5/0.5")}`, "3");
  assert.equal(`${number("123456789012345678901234567890")}`, "123456789012345678901234567890");
  for (const bad of ["", "-", ".", "1/0", "1/2/3", "x", "1e3"]) assert.equal(number(bad), null, bad);
});

test("ways of writing the same matrix", () => {
  const wanted = "1 -2 1/2; 0 3 4";
  for (const text of ["1 -2 1/2\n0 3 4", "1, -2, 1/2\r\n0, 3, 4", "[1 −2 | 0.5]\n[0 3 | 4]", "\ufeff1 -2 0,5\n0 3 4", "1\t-2\t1 / 2\n0\t3\t4",
    "\\begin{pmatrix} 1 & -2 & \\frac{1}{2} \\\\ 0 & 3 & 4 \\end{pmatrix}",
    "\\left[\\begin{array}{cc|c} 1 & -2 & \\dfrac12 \\\\ 0 & 3 & 4 \\end{array}\\right]".replace("\\dfrac12", "\\dfrac{1}{2}")]) {
    assert.equal(S(parse(`${text}\n\n1 0 0\n0 1 0`)[0].rows), wanted, text);
  }
  assert.equal(parse("1 2 | 3\n4 5 | 6\n\n1 2 3\n4 5 6")[0].bar, 2);
  assert.equal(S(parse("1,2,3\n4,5,6\n\n1 2 3\n4 5 6")[0].rows), "1 2 3; 4 5 6");
  assert.equal(S(parse("- \\frac{3}{4} 1\n\n1 1".replace("- ", "-"))[0].rows), "-3/4 1");
});

test("LaTeX with the operation over the arrow", () => {
  const r = check(String.raw`\begin{pmatrix}1&2\\3&4\end{pmatrix}\xrightarrow{R_2-3R_1}\begin{pmatrix}1&2\\0&-2\end{pmatrix}\sim\begin{bmatrix}1&2\\0&1\end{bmatrix}`);
  assert.deepEqual(r.steps.map((s) => s.verdict), ["ok", "ok"]);
  assert.equal(r.steps[0].labelled, true);
  assert.deepEqual(r.steps[1].ops, ["R2 → −(1/2)R2"]);
});

test("mistakes in the text are explained with their line", () => {
  assert.deepEqual([error("1 2\n3 x\n\n1 2\n3 4")].map((e) => [e.code, e.data.line, e.data.token])[0], ["number", 2, "x"]);
  assert.equal(error("1 2\n3\n\n1 2\n3 4").code, "ragged");
  assert.equal(error("").code, "empty");
  assert.equal(error("1 2\n3 4").code, "one");
  assert.equal(error(Array(13).fill("1 2").join("\n")).code, "big");
});

test("a whole correct reduction", () => {
  const r = check(`2 1 -1 | 8\n-3 -1 2 | -11\n-2 1 2 | -3\n
R2 -> R2 + 3/2 R1, R3 -> R3 + R1
2 1 -1 8\n0 1/2 1/2 1\n0 2 1 5\n
R3 = R3 - 4R2
2 1 -1 8\n0 1/2 1/2 1\n0 0 -1 1\n
1 0 0 2\n0 1 0 3\n0 0 1 -1`);
  assert.deepEqual(r.steps.map((s) => s.verdict), ["ok", "ok", "ok"]);
  assert.equal(r.firstBad, null);
  assert.equal(r.form, "reduced");
  assert.equal(S(r.answer), "1 0 0 2; 0 1 0 3; 0 0 1 -1");
});

test("the wrong number is found, and later steps are judged on their own", () => {
  const r = check("1 2 3 4\n2 5 7 9\n\n1 2 3 4\n0 1 2 1\n\n1 0 -1 2\n0 1 2 1");
  assert.equal(r.firstBad, 1);
  const { rows } = r.steps[0];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].op, "R2 → R2 − 2R1");
  assert.deepEqual(rows[0].cells.map((c) => [c.col, `${c.right}`]), [[2, "1"]]);
  assert.equal(r.steps[1].verdict, "ok");
});

test("a written operation decides what the right number was", () => {
  const s = step(M("1 2 3; 4 5 6"), M("1 2 3; 0 -3 6"), "R2 - 4R1 -> R2");
  assert.equal(s.verdict, "wrong");
  assert.equal(s.rows[0].said, true);
  assert.deepEqual(s.rows[0].cells.map((c) => [c.col, `${c.right}`]), [[2, "-6"]]);
});

test("right matrix, wrong label", () => {
  const s = step(M("1 2; 3 4"), M("1 2; 0 -2"), "R2 -> R2 + 3R1");
  assert.equal(s.verdict, "label");
  assert.deepEqual(s.ops, ["R2 → R2 − 3R1"]);
  assert.deepEqual(s.cells.map((c) => `${c.right}`), ["6", "10"]);
});

test("operations that lose an equation are not allowed", () => {
  assert.equal(step(M("1 2; 3 4"), M("1 2; 0 0"), "R2 -> 0R2").verdict, "lost");
  assert.equal(step(M("1 2; 3 4"), M("1 2; 1 2")).verdict, "lost");
  // Both rows replaced at once with each other's sum: a classic.
  assert.equal(step(M("1 2; 3 4"), M("4 6; 4 6"), "R1 -> R1 + R2, R2 -> R2 + R1").verdict, "lost");
});

test("names of right steps", () => {
  const ops = (a, b) => step(M(a), M(b)).ops;
  assert.deepEqual(ops("1 2 3; 4 5 6", "4 5 6; 1 2 3"), ["R1 ↔ R2"]);
  assert.deepEqual(ops("2 4 6; 4 5 6", "1 2 3; 4 5 6"), ["R1 → (1/2)R1"]);
  assert.deepEqual(ops("2 1 3; 3 5 1", "2 1 3; 0 7 -7"), ["R2 → 2R2 − 3R1"]);
  assert.deepEqual(ops("1 1 1; 2 3 5; 4 9 2", "1 1 1; 0 1 3; 0 5 -2"), ["R2 → R2 − 2R1", "R3 → R3 − 4R1"]);
});

test("ways of writing an operation", () => {
  const before = M("1 2; 3 4"), after = M("1 2; 0 -2");
  for (const note of ["R2 -> R2 - 3R1", "R2 - 3R1 → R2", "R_2 = R_2 − 3R_1".replace("−", "-"), "-3R1 + R2", "r2-3r1", "F2 → F2 - 3F1", "R2 <- R2 - 3*R1", "R_{2}-3R_{1}"]) {
    const s = step(before, after, note);
    assert.equal(s.verdict, "ok", note);
    assert.equal(s.labelled, true, note);
  }
  assert.equal(step(before, M("3 4; 1 2"), "R1 <-> R2").labelled, true);
  assert.equal(step(before, M("1 2; 3/2 2"), "R2/2 -> R2").labelled, true);
  assert.equal(operations("R9 -> R9 + R1", 3), null);
  const s = step(before, after, "R2 minus three times R1");
  assert.deepEqual([s.verdict, s.unread], ["ok", true]);
});

test("no guess without evidence", () => {
  const s = step(M("1 2 3; 3 4 7"), M("1 2 3; 5 0 2"));
  assert.equal(s.verdict, "wrong");
  assert.ok(s.rows.every((r) => !r.op));
});

test("a slip in a square matrix can be reached all the same: it is only a doubt", () => {
  const s = step(M("1 2 3; 2 5 7; 1 1 4"), M("1 2 3; 0 1 2; 1 1 4"));
  assert.equal(s.verdict, "doubt");
  assert.deepEqual([s.rows[0].op, s.rows[0].cells[0].col, `${s.rows[0].cells[0].right}`], ["R2 → R2 − 2R1", 2, "1"]);
});

test("another size, and the same matrix twice", () => {
  assert.equal(step(M("1 2; 3 4"), M("1 2")).verdict, "shape");
  assert.equal(step(M("1 2; 3 4"), M("1 2; 3 4")).verdict, "same");
});

test("forms", () => {
  assert.equal(form(M("1 0 2; 0 1 3; 0 0 0")), "reduced");
  assert.equal(form(M("2 1; 0 3")), "echelon");
  assert.equal(form(M("0 0; 0 1")), "");
  assert.equal(form(M("0 0; 0 0")), "reduced");
});

test("random right steps are always right, and one changed number is caught or harmless", () => {
  let seed = 7;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  let found = 0, wrong = 0;
  for (let t = 0; t < 400; t++) {
    const h = 2 + rnd(3), w = h + 1;
    const a = Array.from({ length: h }, () => Array.from({ length: w }, () => new Q(BigInt(rnd(13) - 6))));
    const i = rnd(h), j = (i + 1 + rnd(h - 1)) % h, k = new Q(BigInt(rnd(9) - 4), BigInt(1 + rnd(3)));
    const b = a.map((r, n) => (n === i ? r.map((v, c) => v.add(k.mul(a[j][c]))) : r));
    assert.ok(["ok", "same"].includes(step(a, b).verdict));
    const col = rnd(w), right = b[i][col];
    b[i] = b[i].map((v, c) => (c === col ? v.add(new Q(1n)) : v));
    const s = step(a, b), equal = S(rref(a)) === S(rref(b));
    assert.equal(["wrong", "lost"].includes(s.verdict), !equal);
    // With the operation written, the exact number is always pointed at.
    if (s.verdict !== "wrong") continue;
    wrong++;
    const note = `R${i + 1} -> R${i + 1} + ${k.n < 0n ? `-${-k.n}` : k.n}/${k.d}R${j + 1}`.replace("+ -", "- ");
    const cells = k.zero ? null : step(a, b, note).rows[0].cells;
    if (cells) assert.deepEqual(cells.map((c) => [c.col, `${c.right}`]), [[col, `${right}`]]);
    if (s.rows[0].cells.length === 1 && s.rows[0].cells[0].col === col) found++;
  }
  assert.ok(wrong > 200);
  console.log(`# without the operation written, the wrong number was pointed at in ${found} of ${wrong}`);
});
