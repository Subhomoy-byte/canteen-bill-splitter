# CanteenSplit — Canteen / Hangout Bill Splitter

A fast, zero-dependency web application for splitting canteen and group hangout bills effortlessly, complete with a copyable thermal-receipt summary card.

## Features

- **Friends & Participants:** Add single friends or comma-separated groups (`Aarav, Priya, Kabir`) to a bill session.
- **Dishes & Shared Snacks:** Add dishes with quantity steppers and toggle individual or shared assignees in one click (plus one-click **All** assignment).
- **Even Tax & Extra Charges:** Supports both percentage (`%`) and flat taxes alongside extra charges (packaging, service, delivery), split evenly across all participants using exact integer-cent remainder rounding so totals always balance to the penny/paisa.
- **Thermal-Receipt Summary Card:** Live-updating thermal paper receipt with serrated edges, itemized lines, per-person dish breakdown, raw plain-text toggle, one-click **Copy Receipt**, `.txt` download, and print-ready layout.
- **Multi-Currency & Auto-Save:** Supports INR (`₹`), USD (`$`), EUR (`€`), and GBP (`£`), with automatic `localStorage` persistence and a one-click **Load Sample** demo bill.

## Project Structure

```text
canteen-bill-splitter/
├── index.html          # Main application layout
├── styles.css          # Tactile counter & thermal-receipt styling + print styles
├── src/
│   ├── splitter.js     # Pure integer-cent bill calculation & receipt formatter
│   └── app.js          # DOM state, event wiring, clipboard & localStorage sync
├── tests/
│   └── splitter.test.js # Node built-in test suite for splitting math & formatting
└── README.md
```

## Running Locally

Because the app uses standard ES modules, serve the directory with any static file server:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

## Running Tests

Requires Node.js 18+:

```bash
node --test tests/splitter.test.js
```
