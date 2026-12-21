# Contributing to Dainiki (दैनिकी)

Thank you for your interest in helping make Dainiki better! Dainiki is built to be **as simple as possible** for everyday people, especially parents and older family members.

## Before You Start

Please keep one rule in mind: **if a feature makes the app harder to understand, leave it out.**

Good contributions include:
- Fixing bugs or layout issues on small phones
- Improving Nepali, Hindi, or English wording so it sounds natural and everyday
- Adding new languages
- Improving accessibility (screen readers, contrast, touch target size)
- Improving offline reliability or documentation

## How to Contribute

1. **Fork** this repository on GitHub.
2. **Clone** your fork to your computer using the URL from GitHub's green **Code** button.
3. **Create a new branch** for your change:
   ```bash
   git checkout -b fix-typo
   ```
4. **Run locally** using any simple static server (no build step needed):
   ```bash
   python -m http.server 8000
   ```
   Then open `http://localhost:8000` in your browser.
5. **Test offline:** open browser DevTools, go to Application > Service Workers, reload, and verify everything works. If you changed any JS, CSS, or HTML file, bump `CACHE_VERSION` in `service-worker.js`.
6. **Commit and push** your changes, then open a **Pull Request** describing what you changed and why.

## Reporting Bugs or Suggesting Ideas

Please open an issue using the Bug Report or Feature Request template in this repository, or email Nibesh Gartaula at gartaulanibesh50@gmail.com.

By contributing, you agree that your contributions will be licensed under the MIT License.
