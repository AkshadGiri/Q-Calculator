# Quantum Calculator: design

Approved 2026-12-27.

## Intent
Replace the 2025 four-function calculator with a premium scientific web app for students and engineers that also stands up as a portfolio piece. The calculator stays the main focus. The UI brief is the owner's "World-class UI/UX & motion design requirements".

## Goals
- Nine connected tools: Scientific Calculator, Graphing Lab, Mathematics Lab, Physics Lab, Engineering Lab, Financial Calculator, Developer Toolkit, Unit Converter, Quantum Lab (qubits, gates, circuit simulation, measurement probabilities).
- Every answer is labelled **exact** or **approximate**, and approximate answers report how many digits were verified.
- Animation never delays a result. Reduced motion, keyboard use and small screens are fully supported.

## Non-goals and limits
- No theorem proving. Some integrals will only have numeric answers.
- No accounts and no server. Everything runs in the browser.

## Anti-goals
- A generic dashboard, dead controls, or a wrong answer shown with confidence.

## Approaches considered
1. **React + TypeScript + Vite, static app, own small engine in a web worker (chosen).** Fast to load, free to host, private, and answers can carry proof of precision.
2. Python/SymPy backend. Stronger algebra, but needs a paid server and adds a delay to every calculation.
3. Extending the existing plain JS files. No structure to carry nine tools.

## Phases
1. Engine, design system, home, scientific calculator.
2. Graphing Lab and Mathematics Lab.
3. Quantum, Physics, Engineering, Financial, Developer and Unit tools.
4. Polish: accessibility audit, performance, drag-to-arrange workspace.

The owner reviews and commits after each phase.

## Decisions left to the builder
Fonts, palette values, icon drawings, file layout, library choices.
