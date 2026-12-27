# row-reduction-check

Paste a row reduction (Gaussian elimination) done by hand and see the first step that is wrong, and which number. For teachers who mark them and for students who check their own.

**English** · [Español](README.es.md)

**Use it: https://moseteyt.github.io/row-reduction-check/**

![A reduction in which step 2 has a wrong number, marked in red](docs/screenshot.png)

## Why

It is an old request of teachers: [software for verifying row reduction steps](https://matheducators.stackexchange.com/questions/17083/can-anyone-recommend-good-software-for-verifying-row-reduction-steps). There are many calculators that reduce a matrix *their* way, but a student's path is another one, so comparing the two does not tell where it went wrong. When this was written (December 2026) no free tool was found that checks the steps somebody already wrote.

## Use

Write the matrices in order, with a blank line between them. The operations are optional.

```
1 2 3 4
2 5 7 9

1 2 3 4
0 1 2 1

1 0 -1 2
0 1 2 1
```

Answer:

> **The first wrong step is step 1.** Row 2 looks like R2 → R2 − 2R1, except here: column 3 should be 1.
>
> Step 2: right. What was done: R1 → R1 − 2R2.

- **Every step is judged on its own**, from the matrix the student wrote. One early slip does not turn the rest red.
- **With the operation written** (`R2 -> R2 - 3R1`, `R1 <-> R3`, `1/2 R2`, or with F instead of R) it also tells when the numbers are right but the label is not.
- **An equation that disappears** is noticed, as when two rows are replaced at once by each other's sum.
- Fractions, decimals, bars and LaTeX matrices can be pasted. The arithmetic is exact.

## Limits

- **In a square matrix without a right-hand column, or with two columns, almost any numbers can be reached** by some operation. Those steps are never called wrong only for that: if they look like a slip, the page says "look at it". Write the operation and there is no doubt.
- Without the operation, the number to blame is a guess: the simplest operation that explains the rest of the row. In 392 random reductions with one changed number it pointed at the right one in 389 (`node --test tests/*.test.mjs` repeats this). With several slips in a row it says only that the row is wrong.
- Rounded decimals count as wrong: 0.33 is not 1/3.
- It does not read photos or handwriting, and it does not give marks.
- Up to 12 × 16, and 60 matrices at a time. Only numbers, no letters or parameters.

## Privacy

It is a page without a server: what you type is not sent or saved, and the page's own rules forbid it to connect anywhere.

## Development

No dependencies. `node --test tests/*.test.mjs` for the arithmetic; `tests/browser.mjs` uses the page in Chromium, Firefox and WebKit (needs `playwright`). To try it: `python3 -m http.server -d site`.

## License

[MIT](LICENSE)
