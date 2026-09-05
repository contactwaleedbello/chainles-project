# Chainless — Build Journal

---

## September 5, 2026

### What I Built

Today I added two features to Chainless: support for multiple habits tracked simultaneously, and a confirmation prompt that fires before any streak is lost.

The app already stored habits as an array in localStorage (the data model was designed for multiple habits from day one), so the "multiple habits" work was mostly about completing the UI side: making sure each habit renders as its own independent card with its own name, streak counter, and check-off button. The form at the top adds new habits, and each card has a delete button. Nothing about the underlying data model had to change — it was already correct.

The streak-reset confirmation was new. The feature works like this: if you tap the checkmark to un-mark a habit you already completed today, and doing so would drop your streak all the way to zero, a modal pops up asking "Are you sure?" If you hit Cancel, nothing changes and your streak stays intact. If the streak would survive (because yesterday was also completed, so the streak doesn't hinge on today), it un-marks silently without interrupting you. Delete confirmations also use the same modal.

### Technical Decisions

**Custom modal instead of `window.confirm()`.** The native browser `confirm()` dialog works but it's synchronous — it freezes the entire tab while it's open — and it looks completely out of place in a styled dark-mode app. I replaced it with a CSS-animated overlay modal and wired it to a `Promise` so callers can write `showConfirm('...').then(function(confirmed) { ... })`. The same `showConfirm()` function is reused for both streak resets and habit deletions, so there's one place to change if the styling ever needs to evolve.

**`wouldResetStreak()` simulation function.** Before showing the confirmation prompt, I needed to know *whether* a reset would actually happen — because I only want to ask when the stakes are real. I wrote a helper that simulates removing today from the completions array and runs `calcStreak()` on the result. If the simulated streak is zero, the confirmation fires; otherwise the un-mark happens silently. The simulation creates a temporary habit object rather than mutating the real one, so there's no risk of accidentally writing partial state if the user cancels.

**Re-loading from localStorage inside the async callback.** The `toggleCompletion` function is synchronous up to the point it calls `showConfirm()`. After the user responds to the modal (which could be a few seconds later), I re-read the habits from localStorage before mutating and saving. This is technically over-cautious for a single-user browser app, but it means the function won't silently write stale data even if something weird happened between the click and the confirm (like the user having the same page open in another tab).

**Escape key closes the modal.** Added a `keydown` listener on `document` that dismisses the modal if `Escape` is pressed. This is the standard browser behaviour users expect from any dialog and it cost one line of code.

### Challenges

**Listener stacking across modal opens.** The first version of `showConfirm()` attached event listeners to the Yes and No buttons and never cleaned them up. That meant every subsequent modal open accumulated another layer of listeners — the second confirmation would fire the callback twice, the third three times, and so on. The fix was a `cleanup()` helper inside the Promise that removes all three listeners (Yes, No, and backdrop click) the moment any one of them fires. After that, each modal open is a clean slate.

**Deciding what "would reset" actually means.** My first thought was to check `calcStreak(habit) === 1` — if the streak is currently 1, removing today would make it 0. But that's wrong in a subtle way: the streak calculation doesn't count today if it's not completed, so a streak of 1 built from *yesterday* would survive un-marking today just fine. The right check is to simulate the removal and then ask whether the resulting streak is 0, which is what `wouldResetStreak()` does. Writing that simulation made the logic explicit and testable rather than hiding a brittle numeric comparison.

**Modal entry animation timing.** Setting `opacity: 0` and `pointer-events: none` on the overlay and then immediately adding `.visible` via JS sometimes resulted in no transition because the class was added before the browser had painted the initial state. I used the same `void element.offsetWidth` reflow trick that the toast already used — forcing a synchronous layout before toggling the class — and the animation worked reliably after that.

### Next Steps

- Add a "last 7 days" mini-heatmap to each card so you can see your completion pattern at a glance, not just the streak number.
- Consider a service worker for offline support and PWA installability.
- Look at export/import: a "Download my data" button that writes the localStorage JSON to a file, and a corresponding import button to restore it. That would solve the cross-device problem without needing a backend.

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
