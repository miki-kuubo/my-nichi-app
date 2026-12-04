# 毎日 My Nichi

*"My Nichi" sounds like* mainichi *(毎日), Japanese for "every day".*

A stamp card for your habits. It runs entirely on **GitHub Pages**, with no server, no account and no build step.

1. Tell Omu your name
2. Pick your goals: 健 Healthy, 体 Fitness, 学 Learning, 金 Financial, 心 Mindfulness, 進 Productivity, 友 Social, 創 Creativity
3. Tick a few preset habits, or write your own
4. Stamp your card every day. Omu the onigiri cheers you on, and a full card earns a 満点 stamp.

## Habit types

- **One stamp a day**, like *Sleep before midnight*. Tap once and it's stamped.
- **Several times a day**, like *Drink 8 glasses of water* (8×) or *Take a computer break* (2×: one in the morning, one in the afternoon). Each tap adds one, and the stamp lands on the last tap. Use **−1** to take one back.
- **朝 AM / 夜 PM markers** show whether a habit is for the morning or the evening. The marker that matches the current time lights up, and morning habits are listed first.

You can change a habit's count, marker and reminder in **Habits → edit**.

## Me tab

Your name sits on the **名前 Name** line. Tap the brush (筆) next to it to change it. Today greets you with **"Hi, [name]."** Below that are your goals, your totals, and a **stamp calendar**: each day shows the stamps you got, a perfect day gets a big 満 stamp, and tapping a day opens that card so you can fill it in.

### Stamp ink

Each goal stamps in its own muted traditional colour: 若竹 young bamboo (Healthy), 鶯 warbler olive (Fitness), 藍 indigo (Learning), 山吹 golden yellow (Financial), 紫 purple (Mindfulness), 焦茶 roasted brown (Productivity), 紅梅 plum (Social), 浅葱 teal (Creativity). None of them match the app's own red or text colour, so red always means 満点. Prefer the classic look? Pick **朱 All vermilion** in the Me tab.

## Help tab

The **助 Help** tab has how-to-stamp instructions, a **Habit glossary** (every preset with a one-line reason it helps and an **+ Add** button, plus space to add your own), a short list of words used on the card, and **Your data** (backup, import, start over).

## Reminders

Each habit can have a nudge: **once a day** at a set time, or **every few hours** (e.g. every 2h from 9am to 9pm).

There's no server, so reminders reach you in two ways:

- **Pop-up notifications** while My Nichi is open (a background tab is fine). Installing it to your home screen makes it feel like an app.
- **Add to calendar (.ics):** downloads your reminders as repeating calendar events, so your phone's calendar nags you even when the app is closed. Download it again after changing reminders.

## How it stores data

Everything is saved in the browser's `localStorage`:

- ✅ Free, private, and works on GitHub Pages
- ⚠️ Data stays in one browser on one device. Clearing site data wipes it.
- 💾 Use **Help → Your data → Export backup** to save a JSON file, and **Import** it on another device

## Run locally

```bash
python3 -m http.server 5173
```

Then open http://localhost:5173

## Deploy to GitHub Pages

```bash
git init && git add . && git commit -m "My Nichi"
git branch -M main
git remote add origin https://github.com/<you>/my-nichi.git
git push -u origin main
```

On GitHub, go to **Settings → Pages → Source: Deploy from a branch → `main` / root**. A minute later it's live at `https://<you>.github.io/my-nichi/`.

## Files

| File | What it does |
|---|---|
| `index.html` | Page shell |
| `style.css` | The stamp-card look |
| `data.js` | Goals, preset habits (with glossary reasons), and cheer lines. Edit this to change the menu! |
| `app.js` | Onboarding, stamping, streaks, ledger, reminders, the 私 Me and 助 Help tabs, backup |
| `sw.js` | Service worker: offline support and notifications |
| `manifest.webmanifest`, `icon.svg` | Lets you install it to your home screen |
