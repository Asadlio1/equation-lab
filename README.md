# equation-lab

Interactive simulator for linear and quadratic equations: a 3D-perspective graph, step-by-step solver, four animated real-life scenarios and practice questions.

Open `index.html` in a browser. It needs no install or build step (fonts load from Google Fonts, with system fallbacks).

## Editing
Source is in `src/`. After changing it, rebuild `index.html`:

    python3 build.py

Maths checks (stops with an error if any check fails):

    node test/math.test.js
