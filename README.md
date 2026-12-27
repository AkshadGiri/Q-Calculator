# Quantum Calculator

Nine maths tools for the browser that share one engine. It gives exact answers when they exist (`sin(π/3)` is `√3/2`) and otherwise shows how many digits it has verified.

## Run it

```bash
npm install
npm run dev      # development server
npm test         # maths tests
npm run build    # static site in dist/
```

## The tools

| Tool | What it does |
| --- | --- |
| Scientific Calculator | Exact fractions, roots and angles, or up to 50 verified digits |
| Graphing Lab | Curves with sliders, zeros, peaks and crossings, plus 3D surfaces |
| Mathematics Lab | Equations, calculus, matrices, statistics, number theory, and pattern finding |
| Quantum Lab | Circuits of up to 6 qubits, with probabilities, Bloch spheres, simulated shots and OpenQASM 3 |
| Physics and Engineering Labs | 32 formulas, each solvable for any variable in mixed units, plus projectile and RLC filter charts |
| Financial Calculator | Loans, savings, cash flows and interest rates |
| Developer Toolkit | Number bases, bitwise logic, float layout, hashes, encodings and timestamps |
| Unit Converter | Conversions that say whether they are exact or rounded |

Press Ctrl+K (Cmd+K on a Mac) to open any tool. Use **Arrange** on the home page to reorder them.

## How answers are checked

- **Exact:** fractions, square roots and multiples of π are computed with whole-number arithmetic, never floating point.
- **Approximate:** everything else is computed twice at different precisions. Only digits that agree in both runs are reported as verified.
- **Algebra and calculus:** a symbolic result is shown only after it agrees with the input at sample points to 40 digits. This is strong evidence, not a formal proof.
- **Patterns:** formulas suggested for a sequence or decimal are conjectures. Prove them before relying on them.
- Physics, engineering, financial and graphing results use ordinary double precision, about 15 digits.
- `log` is base 10 and `ln` is base e. `200 + 10%` is 220. For remainders use `a mod b`.
- `1/2π` means `(1/2) × π`. The notation line always shows how your input was read.

Design notes are in `docs/superpowers/`.
