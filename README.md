# Quantum Calculator

A scientific calculator for the browser. It gives exact answers when they exist (`sin(π/3)` is `√3/2`) and otherwise shows how many digits it has verified.

## Run it

```bash
npm install
npm run dev      # development server
npm test         # engine tests
npm run build    # static site in dist/
```

## How answers are checked

- **Exact:** fractions, square roots and multiples of π are computed with whole-number arithmetic, never floating point.
- **Approximate:** everything else is computed twice at different precisions. Only digits that agree in both runs are reported as verified.
- `log` is base 10 and `ln` is base e. `200 + 10%` is 220. For remainders use `a mod b`.
- `1/2π` means `(1/2) × π`. The notation line always shows how your input was read.

## Roadmap

1. **Done:** engine, design system, home, scientific calculator
2. Graphing Lab, Mathematics Lab
3. Quantum Lab, Physics, Engineering, Financial, Developer Toolkit, Unit Converter
4. Accessibility audit, performance, workspace layout

Design notes are in `docs/superpowers/`.
