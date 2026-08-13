# Missing Person Network (MPN) — Working Prototype

Implements 9 of the 10 functional requirements from the proposal, using **only**
HTML, CSS, JS, Node.js/Express, and Electron — no PostgreSQL/Docker/paid API
keys needed to run it.

| # | Requirement | Where it lives |
|---|---|---|
| 1 | Registration with NID, phone, face photo | `backend/routes/auth.js`, `frontend/register.html` |
| 2 | Create/edit/close report with photos | `backend/routes/reports.js`, `frontend/new-report.html` |
| 3 | AI face-recognition search | `backend/routes/reports.js` (`/ai-match` — **stubbed**, see note below) |
| 4 | Smart search & filter (name/age/location/tattoo) | `backend/routes/reports.js` (`GET /api/reports`), `frontend/browse.html` |
| 5 | Sighting report submission (photo/GPS/time) | `backend/routes/sightings.js`, `frontend/report-detail.html` |
| 6 | Proximity alerts (3 km radius) | `backend/routes/sightings.js` (`/nearby`), `frontend/map.html` |
| 7 | Interactive map | `frontend/map.html` (Leaflet + OpenStreetMap, no API key) |
| 8 | Case status timeline | `backend/routes/reports.js` (`/status`), `frontend/report-detail.html` |
| 9 | QR-code case profile | `backend/routes/reports.js` (`/qrcode`) |
| 10 | Police/Hospital verification dashboard | `frontend/dashboard.html` (verification queue shown only to police/hospital accounts) |

**Not implemented for real:** true FaceNet/ArcFace face matching needs a Python
ML runtime, which is outside an HTML/JS/Node/Electron stack. `/api/reports/ai-match`
is wired up end-to-end (upload → ranked "matches" → human review) with a fake
but stable score, so you can swap in a real model service later without
touching the frontend.

---

## 1. Run it in VS Code (web version — do this first)

```bash
cd backend
npm install
npm start
```

Open **http://localhost:4000** in your browser — you'll land on the welcome
page. That's it — the Express server serves the API *and* the `frontend/`
folder from one port, so there's no CORS setup to fight with.

**Site flow:** Welcome page → Register/Login → Dashboard (your home base
after login, with quick-action tiles and a role-based verification queue) →
Browse/Report/Map/AI Match from there. Every internal link fades between
pages via `js/transitions.js`.

Try this flow to see every requirement working:
1. Register (upload any photo as the "face photo") → you land on the Dashboard.
2. Register a **second** account with role = Police or Hospital (you'll need
   it for the verification steps — its Dashboard shows a verification queue).
3. From your first account's Dashboard → **Report Missing** → fill the form,
   use "Use my current location" for last-seen coordinates → submit.
4. Open the case → see the QR code, submit a test sighting.
5. Go to **Map** → see red/blue pins → click "Check missing persons near me".
6. Go to **AI Match** → upload any photo → see ranked demo matches.
7. Log in as the Police/Hospital account → **Dashboard** → open a case from
   the verification queue → change status Missing → Investigation → Found,
   and click "Mark Verified".

Data is stored in `backend/data.json` (auto-created on first run) and photos
in `backend/uploads/`. Delete `data.json` any time to reset the demo data.

---

## 2. Turn it into a Windows desktop app (Electron)

```bash
cd backend && npm install        # if you haven't already
cd ../electron
npm install
npm start                        # opens the app in a native window
```

To build an actual installable `.exe`:

```bash
npm run dist:win
```

This uses `electron-builder` and needs to run **on Windows** (or with Wine on
Linux) to produce a native `.exe`. The output lands in `electron/dist/`.

How it works: `electron/main.js` boots the exact same `backend/server.js` in
the Electron process, then opens a window pointed at `http://localhost:4000`
— so the desktop app and the web app are the same code, just wrapped differently.

---

## 3. About iOS

Being direct about this: **Electron cannot build iOS apps.** Electron only
packages Chromium + Node into a desktop app (Windows/macOS/Linux) — Apple
doesn't allow that runtime on iOS at all. There's no configuration flag or
workaround for this within Electron itself.

Since the frontend here is plain HTML/CSS/JS with no framework lock-in, you
have two realistic paths to iOS later, both outside the "Electron only" scope
you asked for:

- **Easiest — Progressive Web App (PWA):** add a `manifest.json` and a service
  worker to `frontend/`. iPhone users can then open the site in Safari and
  tap "Add to Home Screen" — it behaves like an app icon, works offline for
  cached pages, but isn't in the App Store and can't do things like
  background push without extra work.
- **Real App Store app — Capacitor (by the Ionic team):** wraps this exact
  same `frontend/` folder into a real iOS project you open in Xcode. It's the
  standard way to ship an HTML/JS frontend as a native iOS app, but it's a
  different tool from Electron, and building/signing the final `.ipa` still
  requires a Mac with Xcode and an Apple Developer account ($99/yr) — that
  part isn't avoidable on any stack.

If you want, I can build the PWA manifest/service worker next, since that
one *does* fit your current stack and needs no extra tools.

---

## Project structure

```
mpn-app/
├── backend/            Node.js + Express API, JSON file "database"
│   ├── server.js
│   ├── db.js
│   ├── middleware/auth.js
│   └── routes/ (auth.js, reports.js, sightings.js)
├── frontend/            Plain HTML/CSS/JS — no build step
│   ├── welcome.html (landing), login.html, register.html, dashboard.html (home after login),
│   │   browse.html, new-report.html, report-detail.html, map.html, ai-match.html
│   ├── css/style.css (glowing/playful theme)
│   └── js/transitions.js (page fade transitions)
│   ├── css/style.css
│   └── js/api.js
└── electron/             Desktop wrapper (Windows)
    ├── main.js
    └── package.json
```

## Notes for your presentation / viva

- Swap `backend/db.js` for a real PostgreSQL connection later — every route
  only calls `loadDB()`/`saveDB()`, so the rest of the code doesn't change.
- `JWT_SECRET` in `middleware/auth.js` is hardcoded for the demo — move it to
  an environment variable before any real deployment.
- File uploads are capped at 15MB and stored locally; swap `multer.diskStorage`
  for an S3/Cloudinary multer adapter to match the architecture slide exactly.
