# CanteenSplit — Canteen / Hangout Bill Splitter

A fast, zero-dependency web application for splitting canteen and group hangout bills effortlessly, paired with a dark generated-light landing page (`index.html`) and a live interactive bill splitter (`demo.html`).

## Features

- **Landing Page (`index.html`):** Full-screen intro stage, WebGL 3-ribbon additive fragment shader hero (with Canvas-2D fallback) and 42ms per-glyph headline rise, 4-track engine grid with independent 2D canvases, 72-bar allocation spectrum field, precision stats, CSS-only plus-to-minus FAQ, and `prefers-reduced-motion` support.
- **Interactive Bill Splitter (`demo.html`):**
  - **Friends & Participants:** Add single friends or comma-separated groups (`Aarav, Priya, Kabir`) to a bill session.
  - **Dishes & Shared Snacks:** Add dishes with quantity steppers and toggle individual or shared assignees in one click.
  - **Even Tax & Extra Charges:** Supports both percentage (`%`) and flat taxes alongside extra charges, split evenly across all participants using exact integer-cent remainder rounding.
  - **Thermal-Receipt Summary Card:** Live-updating thermal receipt with per-person breakdown, raw plain-text toggle, one-click **Copy Receipt**, `.txt` download, and print-ready layout.
  - **Multi-Currency & Auto-Save:** Supports INR (`₹`), USD (`$`), EUR (`€`), and GBP (`£`), with automatic `localStorage` persistence and a one-click **Load Sample** demo bill.

## Project Structure

```text
canteen-bill-splitter/
├── index.html           # Dark generated-light WebGL shader landing page
├── landing.css          # Zero-radius hairline & indigo landing stylesheet
├── demo.html            # Live interactive CanteenSplit bill splitter
├── styles.css           # Bill splitter workspace & thermal-receipt stylesheet
├── src/
│   ├── landing.js       # WebGL shader, 2D tile canvases, spectrum field & reveals
│   ├── splitter.js      # Pure integer-cent bill calculation & receipt formatter
│   ├── app.js           # Interactive bill splitter DOM state & clipboard/storage
│   └── card-swap.js     # GSAP perspective card-stack helper
├── tests/
│   └── splitter.test.js # Node built-in test suite for splitting math & formatting
└── README.md
```

## Running Locally

Because the app uses standard ES modules, serve the directory with any static file server:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080` for the landing page, or `http://localhost:8080/demo.html` for the live bill splitter.

## Running Tests

Requires Node.js 18+:

```bash
node --test tests/splitter.test.js
```
