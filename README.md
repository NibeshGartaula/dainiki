# Dainiki (दैनिकी)

A very simple, offline daily money diary designed for ordinary people.

## Features

- **Simple everyday use:** big buttons, calm layout, no clutter, no categories, no ads.
- **Income & Expense:** tap green **+ Income** or red **- Expense**, enter the amount, write a short note (or speak it), and save.
- **Always-accurate balance:** starting balance plus all income minus all expenses.
- **Month & Year History:** clear totals, a simple SVG bar chart, and day-by-day entries you can edit or delete.
- **Three languages:** Nepali (नेपाली), English, and Hindi (हिन्दी), with Devanagari or Western digits.
- **Nepali (BS) or English (AD) dates:** choose Bikram Sambat (BS) or Gregorian (AD) independently of your app language — works completely offline.
- **Flexible display:** Small, Medium (default), or Large text size, plus `Rs`, `₹`, `£`, and `$` currency symbols.
- **Voice typing:** optional microphone button using the browser Web Speech API (falls back gracefully offline).
- **Optional PIN lock:** protect your diary on your phone with a 4-digit PIN (hashed locally).
- **PDF & JSON backup:** export a clean monthly or yearly PDF report, export a full JSON backup, and import it anytime.
- **100% offline & private:** installable Progressive Web App (PWA) storing everything inside IndexedDB on your device.

## Planned for Later Versions

- Credit and loan tracking (udhar)
- Optional cloud sync with email login
- More languages

## Screenshots

<p align="center">
  <img src="screenshots/welcome.jpeg" alt="Welcome and first launch screen" width="180">
  <img src="screenshots/home.jpeg" alt="Home screen showing total savings and Nepali BS date" width="180">
  <img src="screenshots/add-entry.jpeg" alt="Add entry screen with amount, voice note, and date" width="180">
  <img src="screenshots/history.jpeg" alt="History screen with monthly summary, chart, and starting balance" width="180">
  <img src="screenshots/settings.jpeg" alt="Settings screen with language, AD/BS date, text size, and currency" width="180">
</p>

| Welcome | Home | Add Entry | History | Settings |
| :---: | :---: | :---: | :---: | :---: |
| First launch language & starting balance | Balance, `+ Income` / `- Expense`, BS date | Amount, optional voice note & date | Month/Year summary, SVG chart & starting balance | Language, AD/BS date, text size & currency |

## Install on a Phone

### Android (Chrome)
1. Open the Dainiki site in **Chrome**.
2. Tap the **three-dot menu** (top right).
3. Tap **Install app** (or **Add to Home screen**).
4. Confirm, and Dainiki will appear on your home screen like a normal app.

### iPhone (Safari)
1. Open the Dainiki site in **Safari**.
2. Tap the **Share** button (square with an arrow pointing up).
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add**. Dainiki is now ready on your home screen.

## Run Locally

Dainiki uses plain HTML, CSS, and JavaScript modules — no frameworks, no install, no build step. Just serve the `dainiki` folder with any static server:

### Using Python
```bash
cd dainiki
python -m http.server 8000
```
Open `http://localhost:8000` in your browser.

### Using Node.js
```bash
cd dainiki
npx serve .
```

## Deploy on GitHub Pages (Free)

1. Create a new public repository on GitHub named `dainiki` (live repo: [NibeshGartaula/dainiki](https://github.com/NibeshGartaula/dainiki)).
2. Push all files from this folder to the `main` branch.
3. Open your repository **Settings** > **Pages**.
4. Under **Build and deployment**, set **Source** to **GitHub Actions**.
5. Every push to `main` automatically deploys Dainiki using `.github/workflows/deploy.yml`.

## Privacy

All your data stays **on your own device** inside your browser's IndexedDB storage. Dainiki has no backend server, no login, no accounts, no ads, and no analytics. Nothing is ever sent over the internet by the app. (Voice typing uses your browser's built-in speech recognition, which usually needs internet.)

Please save a JSON backup from **Settings** now and then so you never lose your records.

## Contributing

Contributions are warmly welcomed! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before opening a pull request.

## Contact

- **Author:** Nibesh Gartaula
- **Website:** [nibeshgartaula.com.np](https://nibeshgartaula.com.np)
- **Repository:** [github.com/NibeshGartaula/dainiki](https://github.com/NibeshGartaula/dainiki)
- **Email:** gartaulanibesh50@gmail.com

## License

MIT License — Copyright (c) 2026 Nibesh Gartaula. See [LICENSE](LICENSE) for details.
