# Attractor Plotter-Gazer

## Overview

A browser tool for exploring strange attractors in 3 dimensions, and turning them into pen plotter drawings. 

**Try it: https://samy-o.github.io/attractor-plotter-gazer/**

- **Gaze mode:** a rotating 3D visualization of the attractor, that you can view as a straight line, as a constellation of stars, or as a cloud of particles that settles onto the shape over time.

- **Plot mode:** draws the attractor as one continuous line on an A4 page and exports it as an SVG in millimetres. It can add a single-stroke text label and estimates the plotting time.

I included several of my favorite attractors (Lorenz, Aizawa, Thomas, Dadras,Rabinovich-Fabrikant, and more to come).

![Gaze mode: the Lorenz attractor drawn as a pale blue butterfly of looping lines on a dark background. On the left, the controls show the Lorenz system with its parameter triangle (σ 10.0, ρ 28.0, β 2.667), the point at the centre on the edge of a shaded fun zone.](docs/images/gaze.png)

## Context

I love attractors and their chaotic nature, and wanted a simple tool to generate 2D visuals that I can draw using a plotter, with intuitive controls over parameters and real-time view of the system. I added a 3D view to have an organic way of picking a point of view of the model. I then added a star mode to plot the model as a constellation, and particles mode to simply stare into chaos.

Building this tool is also an opportunity to explore and (try to) understand the behavior of attractors through a playful interface that allows to experiment with chaos, randomness, and harmony.

## Run it locally

The app is plain HTML, CSS and JavaScript modules, with no dependencies and no build step. 

1. Serve the folder with any static file server:

```sh
npm run serve        # or: python3 scripts/serve.py 8000
```

2. Open http://localhost:8000.

## Code layout

| File | Description |
|---|---|
| `index.html` | the page markup |
| `description.md` | the text of the About overlay, in Markdown (the Controls list below it is in `index.html`) |
| `css/app.css` | all styles |
| `js/main.js` | app wiring: controls, Plot and Gaze rendering, animation, theme, export |
| `js/systems.js` | the attractors: equations, defaults, slider ranges, help texts, fun-zone tests |
| `js/integrate.js` | RK4 integration, seeded random numbers, Lyapunov exponent |
| `js/polygon.js` | parameter polygon maths: geometry, Wachspress weights, value mapping, fun-zone smoothing |
| `js/pad.js` | the parameter polygon control |
| `js/square.js` | the parameter square control, for systems with 2 parameters |
| `js/fun-zone.js`, `js/fun-worker.js` | fun-zone scans in a Web Worker, with a main-thread fallback |
| `js/geometry.js`, `js/font.js`, `js/svg.js`, `js/color.js`, `js/label.js` | view rotation and simplification, single-stroke fonts, SVG export, colours, the plotted label |
| `js/state.js`, `js/controls.js` | shared settings, reusable form controls |
| `js/about.js`, `js/markdown.js` | the About overlay; a small Markdown converter for `description.md` (raw HTML is shown as text) |

The files marked pure in their header have no DOM code and are unit-tested in Node.

## Fun zones

Fun zone is the area of the parameters polygon where the attractor is most likely to adopt its characteristic chaotic form. It is computed numerically then smoothed out, and should be used as a hint to where to look for interesting shapes. Mistakes and happy accidents can still happen inside and outside the Fun zone.

## Adding attractors

To add an attractor, add an entry to `SYSTEMS` in `js/systems.js`, and its equations, as shown under the system menu, to `EQUATIONS` in the same file. With 2 parameters it gets a square automatically, with 3 or more a polygon. For a fun zone, give it `fun(P)` (an exact test), `funLyap` (a threshold on the largest Lyapunov exponent) or `funDim` (a threshold on the box-counting dimension of the drawn path), plus a `funTip`; `lyapSkip` and `lyapSteps` lengthen the exponent runs for systems with slow transients.

## Testing

The tests need Node.js and are only for development: the app itself has no dependencies.

```sh
npm install
npx playwright install chromium
npm test
```

On Linux, Chromium may also need system libraries: `npx playwright install-deps --dry-run chromium` lists them, and `sudo apt-get install` installs them.

- `npm run check` checks the syntax of every module in under a second.
- `npm run test:unit` runs the unit tests of the maths in `tests/unit/` with Node's test runner, in about 0.1 s.
- `npm run test:e2e` runs the browser tests in `tests/e2e/` with [Playwright](https://playwright.dev) in headless Chromium. A local server starts and stops on its own, on port 8123.
- `npm test` runs all three.
- `npx playwright test -g "fun zone"` runs only the browser tests whose name matches.

## Deployment

The site is published to GitHub Pages by `.github/workflows/pages.yml` each time a pull request is merged into `main` (direct pushes to `main` are blocked). It runs the syntax check and unit tests, then publishes `index.html`, `description.md`, `css/` and `js/` as they are. Open pull requests get no preview: run the browser tests locally before merging. A manual redeploy is available from the Actions tab.

## How this was made

This project was built with [Claude Code](https://claude.com/claude-code) (Anthropic) as a coding assistant. I chose the features, the design and the behaviour, tried each change and decided what stayed; Claude wrote most of the code and tests to those directions. The idea, the attractor choices and the About text's direction are mine.

## License

[MIT](LICENSE)
