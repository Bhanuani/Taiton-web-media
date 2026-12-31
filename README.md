# TAITON — Architectural Hardware (Unified Web + Mobile Repository)

This repository houses two independent, maintainable TAITON Architectural Hardware applications:

```text
Taiton-web-media/
├── src/                         # TAITON Website source (React + Three.js + Vite)
├── public/                      # Website assets, GLB models, videos, posters
├── scripts/                     # Website asset/model scripts
├── .github/workflows/           # Independent Website & Mobile CI/CD workflows
├── mobile/                      # TAITON Android Mobile Application (Capacitor 9)
│   ├── src/
│   ├── public/
│   ├── android/                 # Native Android Gradle project
│   ├── scripts/
│   ├── tests/
│   ├── docs/
│   ├── README-SETUP.md          # Windows 11 Android build & setup guide
│   └── package.json             # Independent mobile dependencies
├── backups/                     # Original mobile source archive backup (Git LFS)
└── package.json                 # Independent website dependencies
```

## Website Development (Repository Root)

Immersive real-time 3D corporate website for **TAITON Architectural Hardware**, built with React, TypeScript, Vite, Three.js, React Three Fiber, Drei, GSAP ScrollTrigger, Framer Motion, and Tailwind CSS.

```bash
npm ci
npm run generate:models
npm run dev
```

### Website Production Build & GitHub Pages

```bash
npm run build
```

Push to the `main` branch and enable **Settings → Pages → Source: GitHub Actions** to deploy automatically via `.github/workflows/deploy.yml`.

## Mobile Android Application (`/mobile`)

The Android mobile application is completely independent of the website package graph. See [mobile/README-SETUP.md](mobile/README-SETUP.md) for Windows 11 JDK 21, Android SDK 37, Capacitor sync, and APK build instructions.

```bash
cd mobile
npm ci
npm run typecheck
npm run build:android
npm run perf:check
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```
