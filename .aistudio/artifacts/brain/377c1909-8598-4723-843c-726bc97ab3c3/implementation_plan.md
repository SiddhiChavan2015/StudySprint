# Prepare StudySprint for GitHub & Automated GitHub Pages Deployment

This plan cleans up unused workspace template files, configures StudySprint for subpath-safe static builds, adds an automated GitHub Actions deployment pipeline for GitHub Pages, and tailors the documentation with exact push instructions for `https://github.com/SiddhiChavan2015/StudySprint.git`.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Because this workspace does not have access to your personal GitHub credentials (and should never store your password or access token), we will prepare a 100% clean, push-ready repository and give you the exact copy-paste commands to push from your computer (or via the workspace's GitHub export).

- **Confirmed — Empty Target Repository**: Tailored for a brand-new empty repository at `https://github.com/SiddhiChavan2015/StudySprint.git` on the `main` branch.
- **Confirmed — GitHub Pages Auto-Deploy**: Adds a GitHub Actions workflow that automatically builds and publishes StudySprint to `https://siddhichavan2015.github.io/StudySprint/` on every push to `main`.
- **Confirmed — Clean Hackathon-Ready Repo**: Removes unused React/Tailwind starter placeholder files and updates project metadata and documentation so judges inspecting your GitHub repository see a clean, authentic Vanilla HTML/CSS/JS project.

---

## 1. Overview & Core Concept

- **What It Does**: Transforms the current workspace into a tidy, publication-ready GitHub repository equipped with automated CI/CD publishing to GitHub Pages.
- **Target Audience**: You (for a frictionless push and live hackathon URL) and hackathon judges reviewing your public GitHub repository and live hosted site.
- **Key Value**: Prevents the most common GitHub Pages failure (broken asset paths under `/StudySprint/`), eliminates confusing unused starter files, and gives you a permanent live HTTPS demo link automatically whenever you push updates.

---

## 2. User Experience & Visual Design

- **Zero Visual Regression**: The StudySprint UI, theme tokens, 7-day study streak tracker, quick-add subject tools, live clock, Pomodoro timer, and Chart.js analytics remain completely intact.
- **Subpath-Safe Asset Resolution**: Switching the static build base to relative paths ensures the logo, stylesheet, bundled scripts, and charts load reliably whether viewed at `https://siddhichavan2015.github.io/StudySprint/`, in AI Studio preview, or via VS Code Live Server.
- **One-Time GitHub Pages Toggle**: After pushing your code to `main`, you only need to select **GitHub Actions** once under **Repository Settings → Pages**, and your live site deploys automatically within ~1 minute.

---

## 3. Key Product Decisions & Trade-Offs

- **Relative Asset Base Path for Static Builds**
  - *Chosen Approach*: Configure Vite's build `base` to `./` instead of hardcoding `/StudySprint/`.
  - *Why*: Works identically on GitHub Pages (`/StudySprint/`), custom domains, Netlify/Vercel (`/`), AI Studio preview, and local static servers without needing environment-specific rebuilds.
  - *Alternatives Considered*: Hardcoding `/StudySprint/` (breaks local preview or root-domain hosts).

- **GitHub Actions Workflow Using Standard `npm install` + `npm run build`**
  - *Chosen Approach*: Trigger build and upload of the compiled static bundle via GitHub's official Pages actions (`configure-pages`, `upload-pages-artifact`, `deploy-pages`), installing dependencies with `npm install` so builds succeed even if a lockfile isn't committed.
  - *Why*: Eliminates the fragile `gh-pages` branch setup and gives beginners reliable, reproducible zero-config deployments directly from `main`.
  - *Alternatives Considered*: Manual `gh-pages` branch pushes (error-prone during a hackathon).

- **Workspace Cleanup Without Breaking Tooling**
  - *Chosen Approach*: Remove unused placeholder starter files and rename the package identifier to `studysprint`, while keeping the lightweight Vite dev/build setup intact so Chart.js bundles offline cleanly and both local preview and automated GitHub Pages builds pass reliably.
  - *Why*: Keeps the repository tidy and honest to the Vanilla HTML/CSS/JS architecture while ensuring zero build or lint regressions.

---

## 4. Technical Architecture & Deployment Pipeline *(Technical Reference)*

### Automated GitHub Push & Pages Pipeline

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    Local Machine / Downloaded Workspace                 │
│     • Clean Vanilla HTML/CSS/JS StudySprint + tailored README           │
│     • Relative build base (`./`) + GitHub Pages Actions workflow        │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ git push -u origin main
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│          GitHub Repo: SiddhiChavan2015/StudySprint (main branch)        │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Automatic Push Trigger
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       GitHub Actions Build Job                          │
│     1. Checkout main          2. Setup Node 20 + npm install            │
│     3. npm run build          4. Upload static bundle artifact          │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Deploy Job (pages: write)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│           Live Site: https://siddhichavan2015.github.io/StudySprint/    │
└─────────────────────────────────────────────────────────────────────────┘
```

### Verification & Delivery Flow

- **Workspace Cleanup & Config**: Remove unused starter files, update package name to `studysprint`, configure relative asset base path, and ensure ignore rules protect environment files and build outputs.
- **CI/CD Workflow & Tailored Docs**: Add the GitHub Pages Actions workflow and update the repository guide with your exact repository URL (`https://github.com/SiddhiChavan2015/StudySprint.git`), live GitHub Pages URL (`https://siddhichavan2015.github.io/StudySprint/`), and step-by-step push & Pages activation instructions.
- **End-to-End Verification**: Run full build and lint verification to confirm relative asset paths bundle cleanly with zero errors before handing you your final push commands.
