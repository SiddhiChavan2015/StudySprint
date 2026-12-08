# StudySprint — Smart Student Productivity Platform

**Plan Smart. Study Better. Achieve More.**

StudySprint is a clean, offline-capable student productivity web application built with **HTML5, CSS3, and modular Vanilla JavaScript**. It helps college, engineering, school, and competitive exam students organize subjects, track deadlines, generate weighted 7-day study timetables, stay focused with a Pomodoro timer, and measure real study progress—all stored privately in the browser's `LocalStorage` with zero backend or API keys required.

- **Repository**: [https://github.com/SiddhiChavan2015/StudySprint](https://github.com/SiddhiChavan2015/StudySprint)
- **Live Demo (GitHub Pages)**: [https://siddhichavan2015.github.io/StudySprint/](https://siddhichavan2015.github.io/StudySprint/)

---

## 1. Project Introduction

Students juggle lectures, lab reports, exams, and self-study goals across half a dozen disconnected tools. **StudySprint** brings every daily academic workflow into a single fast, distraction-free SaaS workspace that opens instantly in any modern browser and works reliably even without an internet connection.

## 2. Problem Statement

Students frequently struggle with:
- Balancing time across multiple subjects of varying difficulty and urgency.
- Missing assignment deadlines or losing sight of approaching exams.
- Spending too much time figuring out *what* to study next instead of studying.
- Maintaining consistent daily focus habits and measuring weekly progress honestly.

## 3. Proposed Solution

StudySprint centralizes academic planning into one browser-native dashboard powered by transparent JavaScript scheduling logic:
- **Weighted 7-Day Study Planner** automatically allocates study blocks based on difficulty, priority, and exam proximity—and explains *why* every subject received its allotted hours.
- **Rule-Based Study Advisor** inspects your real deadlines, exams, and completion rates to tell you the highest-impact subject to study right now.
- **Integrated Pomodoro Focus Timer** logs completed focus sprints directly into your daily study hours, active streak, and Chart.js analytics.

## 4. Main Features

- **Student Dashboard**: Live topbar greeting with ticking local clock, live KPIs (active subjects, completed vs. pending assignments, today's study hours, weekly productivity), a visual **7-Day Study Streak** tracker with one-click `+ Log 25m Progress`, today's interactive timetable, switchable Study Hours / By Subject Chart.js view, upcoming deadlines, clickable exam countdowns, and a daily motivational message.
- **Subject Management**: Quick-add subject bar, 6 one-click starter subject templates, difficulty filter, sort selector, direct **Focus** launcher on each card, and full edit/delete support with color coding, difficulty (`Easy`, `Medium`, `Hard`), priority (`Low`, `Medium`, `High`), exam dates, preparation topics, and live progress tracking.
- **Smart Study Planner (7-Day Weighted Scheduler)**: Choose subjects, daily available hours, start time (`5 AM – 9 PM`), study block duration (`25m – 90m`), and break duration (`5m – 25m`) to generate a non-overlapping 7-day timetable with inline subject edits, session editing/deletion/completion, and a transparent *"Why This Schedule?"* breakdown.
- **Task & Assignment Manager**: Full CRUD with subject linking, deadlines, priorities, descriptions, overdue highlighting, and instant filters (`All`, `Pending`, `Completed`, `High Priority`, and by Subject).
- **Pomodoro Focus Timer**: Mode switcher (`Focus`, `Short Break`, `Long Break`), circular SVG progress ring, quick duration presets (`15m`, `25m`, `45m`, `60m`), `-5m / +5m` live stepper, subject attribution, gentle synthesized Web Audio completion chime, and automatic study-hour logging.
- **Progress & Analytics**: Visual 7-Day Study Streak card and live Chart.js charts (Weekly Study Trend, Assignment Status Breakdown, Subject-Wise Completion Progress) calculated strictly from stored user data.
- **Rule-Based Smart Study Advisor**: Transparent deterministic heuristics (never fake AI) recommending the next subject, flagging overdue/upcoming deadlines, highlighting low-progress courses, and sizing sprints to your available time (`25m`, `45m`, `60m`, `90m`).
- **Settings & Data Portability**: Custom display name, Light/Dark theme toggle, daily goal & focus duration controls, JSON backup export/import with schema validation, demo sample data toggle, and confirmation-guarded data clearing.

## 5. Technologies Used

- **HTML5** — Semantic accessible layout, dialogs, and forms.
- **CSS3** — Custom properties for Light/Dark themes, CSS Grid/Flexbox, responsive media queries, and tabular typography (`Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono`).
- **Vanilla JavaScript (ES Modules)** — Clean, modular beginner-friendly architecture with zero frontend frameworks.
- **Browser LocalStorage** — Instant persistent storage with safe recovery for malformed data.
- **Chart.js** — Responsive, interactive data visualizations.
- **Web Audio API** — Synthesized gentle Pomodoro completion chime with zero external audio assets.

## 6. Project Architecture

```text
StudySprint/
├── .github/
│   └── workflows/
│       └── deploy.yml  # GitHub Actions auto-deploy workflow for GitHub Pages
├── index.html          # Main semantic application shell, sidebar, topbar, modals, toasts
├── style.css           # Light/Dark theme tokens, SaaS components, responsive breakpoints
├── script.js           # Central app controller: state updates, DOM events, view switching
├── vite.config.ts      # Static production build configuration (relative base for GitHub Pages)
├── README.md           # Project documentation, deployment guides, and hackathon pitch kit
├── assets/
│   └── logo.svg        # Custom StudySprint geometric vector mark
└── js/
    ├── storage.js      # LocalStorage persistence, sample data seeding, JSON import/export
    ├── utils.js        # Safe HTML escaping, date helpers, streak math, daily motivation
    ├── icons.js        # Offline-ready inline Lucide-style SVG icon registry
    ├── planner.js      # Deterministic weighted 7-day study timetable generator
    ├── assistant.js    # Rule-based Study Advisor and subject progress calculations
    ├── timer.js        # Single-interval Pomodoro countdown engine + Web Audio chime
    ├── charts.js       # Real data-driven Chart.js renderers (Dashboard & Analytics)
    └── views.js        # Template builders for all 7 views, modals, search, and alerts
```

## 7. Installation & How to Run Locally

### Option A: Run with Node.js / Vite (Recommended)
1. Open the project folder in **Visual Studio Code**.
2. Open the integrated terminal (`Ctrl + ~` or `Terminal -> New Terminal`).
3. Install dependencies and start the local server:
   ```bash
   npm install
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser.

### Option B: Run in VS Code with Live Server (Static Build)
Because `js/charts.js` imports the locally bundled `chart.js` package for offline reliability, run a one-time build first to generate a pure static folder:
```bash
npm install
npm run build
```
Then right-click `dist/index.html` in Visual Studio Code and choose **"Open with Live Server"** (using the *Live Server* extension by Ritwick Dey).

## 8. Screenshots Section

> Add screenshots from your live app before final hackathon submission:
- `docs/screenshot-dashboard.png` — Student Dashboard (Light Mode) with KPIs, Today's Schedule, and Rule-Based Study Advisor.
- `docs/screenshot-planner.png` — 7-Day Smart Study Planner showing daily time slots, breaks, and *"Why This Schedule?"* weights.
- `docs/screenshot-timer.png` — Pomodoro Focus Timer with circular progress ring and session log.
- `docs/screenshot-analytics.png` — Progress & Analytics view in Dark Mode with live Chart.js visualizations.

## 9. How to Push to GitHub

Open a terminal inside the downloaded `StudySprint` folder and run:

```bash
git init
git add .
git commit -m "Initial commit: StudySprint student productivity platform"
git branch -M main
git remote add origin https://github.com/SiddhiChavan2015/StudySprint.git
git push -u origin main
```

## 10. Automatic Live Deployment on GitHub Pages

This repository includes `.github/workflows/deploy.yml`, which automatically builds and publishes StudySprint whenever you push to `main`.

### One-Time Setup on GitHub
1. Open [https://github.com/SiddhiChavan2015/StudySprint/settings/pages](https://github.com/SiddhiChavan2015/StudySprint/settings/pages).
2. Under **Build and deployment -> Source**, select **GitHub Actions**.
3. Open the **Actions** tab and wait ~1 minute for **Deploy StudySprint to GitHub Pages** to finish.
4. Visit your live app at **[https://siddhichavan2015.github.io/StudySprint/](https://siddhichavan2015.github.io/StudySprint/)**.

### Alternative Hosting (Netlify / Vercel)
- **Netlify**: Import `SiddhiChavan2015/StudySprint`, set Build command to `npm run build`, and Publish directory to `dist`.
- **Vercel**: Import `SiddhiChavan2015/StudySprint` (Vite defaults `npm run build` and `dist` are detected automatically).

---

## Hackathon Presentation Kit

### Short Submission Description
StudySprint is a browser-native student productivity platform built with HTML, CSS, and modular Vanilla JavaScript. It combines subject management, assignment tracking, a transparent weighted 7-day study timetable generator, a Pomodoro focus timer with automatic study logging, and real-time Chart.js analytics—running 100% locally with LocalStorage and zero paid services.

### 1-Minute Pitch Script
> "Hi everyone! Every college student knows the feeling of exam week: five subjects, half a dozen assignments, and zero idea what to study first. Most productivity apps either make you manually plan every hour or lock useful features behind subscriptions.
>
> That's why we built **StudySprint**—a fast, offline-ready student productivity platform built purely with HTML, CSS, and modular Vanilla JavaScript. In one dashboard, students manage their subjects, track overdue and upcoming deadlines, and generate a personalized 7-day study timetable using a transparent weighting formula based on difficulty, priority, and exam proximity. Every time a student finishes a Pomodoro focus sprint or checks off a study block, their study hours, streak, and analytics charts update live—all saved locally in the browser with JSON backup support. Plan smart, study better, achieve more. Thank you!"

### 3-Minute Live Demonstration Script
1. **0:00 – 0:30 | The Hook & Dashboard**: Open StudySprint showing the pre-loaded sample data banner. Point out the 4 live KPI cards, Today's Study Schedule, and the **Rule-Based Study Advisor**. Toggle the available time buttons (`25m`, `45m`, `60m`) to show instant contextual sprint recommendations.
2. **0:30 – 1:15 | Smart Study Planner**: Click **Study Planner**. Adjust a subject's exam date closer or raise its difficulty, set daily hours to `4.5`, and click **Regenerate 7-Day Plan**. Show the updated 7-day tabs, automatic 10-minute breaks, and the **"Why This Schedule?"** explanation card showing exact hour percentages. Check off a session to show immediate progress logging.
3. **1:15 – 1:50 | Tasks & Live Search**: Open **Tasks & Assignments**. Filter by `Pending` and `High Priority`, point out the overdue highlight, check off a task, and use the top search bar + notification bell to show real-time alerts.
4. **1:50 – 2:25 | Pomodoro Focus Timer & Analytics**: Open **Focus Timer**, select a subject, start the timer to show the live countdown ring (and sidebar mini-timer when navigating away), then jump to **Progress & Analytics** to show the Chart.js weekly trend, assignment doughnut, and subject-wise progress table computed from real stored data.
5. **2:25 – 3:00 | Theme, Backup & Reset**: Switch to Dark Mode via the sidebar toggle, open **Settings** to show JSON Export/Import and one-click Clear Sample Data, and wrap up on zero-cost local reliability.

### 5 Possible Judge Questions & Answers

1. **Q: Why did you build this with Vanilla JavaScript and LocalStorage instead of React and a backend database?**
   *A:* We wanted zero-friction access for students: no sign-up walls, no hosting costs, instant load times, and full offline functionality in college libraries or dorms with spotty Wi-Fi. Keeping the code in clean ES modules makes it easy to maintain and extend later.
2. **Q: How does your Smart Study Planner work—are you calling an AI API?**
   *A:* No fake AI! Our planner uses a deterministic, transparent scoring model combining subject difficulty, user priority, and an exam-urgency multiplier based on days remaining. We explicitly show the math in the *"Why This Schedule?"* panel so students understand and trust their timetable.
3. **Q: What happens if a student switches laptops or clears their browser cache?**
   *A:* In **Settings**, students can export their entire workspace to a single `.json` backup file in one click and import it on any other browser with automatic schema validation.
4. **Q: How do you prevent bugs like duplicate Pomodoro timers or corrupted LocalStorage data?**
   *A:* Our `PomodoroTimer` class enforces a single interval handle that always clears any active interval before starting or switching modes. On startup, `storage.js` wraps JSON parsing in defensive validation (`sanitizeState`) so malformed data recovers gracefully instead of crashing.
5. **Q: How would you scale StudySprint after this hackathon?**
   *A:* Adding optional cloud sync, Google Calendar `.ics` export, collaborative study rooms, and spaced-repetition flashcards are natural next milestones without breaking the fast offline-first core.

### Future Development Ideas
- Export generated 7-day study timetables directly to `.ics` calendar files for Google Calendar / Apple Calendar.
- Spaced-repetition flashcard review decks linked to each subject's topic list.
- Progressive Web App (PWA) service worker for installable offline mobile access.
- Optional cloud account sync for seamless multi-device continuity.
