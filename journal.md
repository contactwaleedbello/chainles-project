# Chainless — Build Journal

---

## August 29, 2026

### What I Built

Today I built the first complete version of Chainless, a minimal habit streak tracker that runs entirely in the browser with no backend. The app lets you add daily habits, mark them as done for today, and displays a running streak count that grows with each consecutive day completed and resets to zero when a day is missed.

The stack is intentionally bare: one HTML file, one CSS file, one JavaScript file, and a Google Font. No frameworks, no build tools, no npm. You open `index.html` and it works.

### Decisions Made

- **No framework.** I considered whether even a lightweight library like Alpine.js would help, but the app's surface area is so small — one form, one list — that vanilla JS with DOM manipulation is simpler and easier to maintain. I don't want to introduce a dependency I don't need.
- **localStorage for persistence.** I wanted zero-friction usage: no sign-up, no server. localStorage is perfect for this. The data model is a JSON array of habit objects, each with an ID, name, creation date, and an array of completion dates.
- **Calculate streaks on render, not on completion.** Instead of storing a `streak` number and trying to keep it updated, I calculate the streak fresh every time the UI renders by walking backwards from today through consecutive dates. This means streaks are always accurate — even if the user doesn't open the app for days, when they come back the streak will reflect reality.
- **Dark mode only.** I went with a dark, glassmorphism-inspired design because it looks cleaner for a personal productivity tool and avoids the complexity of a theme toggle for a v1.
- **Streak colour tiers.** Streaks change colour as they grow — grey for 0–2 days, orange for 3–6, red for 7–20, and a glowing deep red for 21+. This gives visual feedback that makes longer streaks feel more rewarding.

### Challenges

- **DST bug in date math.** My `prevDay()` function was constructing dates at midnight, which caused incorrect results near daylight saving transitions. Fixed by using noon (`T12:00:00`) as the time component.
- **Hover-dependent delete button on mobile.** The delete button was hidden until hover, which doesn't exist on touch devices. Added a CSS media query to always show it (with lower opacity) on narrow screens.
- **Empty state flash.** The "no habits" message flickered on load even when data existed. Solved by defaulting it to `display: none` in CSS and toggling a class from JS.

### Next Steps

- Add a "last 7 days" visual — small dots or squares showing which of the past 7 days were completed, like a mini heatmap.
- Consider adding a service worker for offline support and making it installable as a PWA.
- Look into export/import functionality so users can back up their data or move it between devices.
- Think about whether an undo feature (instead of a confirm dialog) would feel better for deleting habits.
