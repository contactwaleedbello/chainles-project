# Chainless — Habit Streak Tracker

## What This Project Is

Chainless is a minimal daily habit tracker that lives entirely in the browser. You can track multiple separate habits at once — each one gets its own card, its own streak counter, and its own daily completion state. Tap the circle on any card to mark it done for today; your streak grows with each consecutive day you complete it. Miss a day and the streak resets to zero. Before any streak is lost — either by un-marking a habit you already completed today, or by the app detecting a missed day — you'll see a confirmation prompt so you don't wipe a streak by accident. The name comes from the "don't break the chain" productivity method: the idea that seeing a growing streak motivates you to keep going.

## Who It Is Designed For

This is for anyone who wants a dead-simple way to build daily habits without signing up for an account, downloading an app, or trusting a third-party service with their data. It's especially useful for people who want something they can open in a browser tab on any device — phone, tablet, laptop — and just use. No onboarding, no premium tier, no notifications asking you to upgrade.

## The Problem It Solves

Most habit trackers are over-engineered. They have social features, analytics dashboards, reminder systems, and subscription paywalls — all for something that boils down to "did I do the thing today, yes or no?" Chainless strips that back to the essentials. You see your habits, you check them off, you watch the number go up. If you skip a day, the number goes back to zero. That's all the motivation most people need.

## The Technologies and Tools Used

- **HTML5** — semantic markup with proper ARIA labels for accessibility
- **CSS3** — custom properties (design tokens), glassmorphism effects, responsive layout with flexbox, keyframe animations
- **Vanilla JavaScript** — ES5-compatible patterns inside an IIFE, no transpiler needed
- **localStorage** — browser-native persistence, no server required; all habits stored as a single JSON array
- **Google Fonts (Inter)** — the only external resource, loaded for clean typography

## Features

- **Multiple habits** — add as many habits as you like, each with its own name, streak counter, and daily completion state displayed as an individual card
- **Daily check-off** — tap the circle on a card to mark a habit complete for today; tap again to un-mark it
- **Streak counting** — consecutive days are counted automatically; missing a day resets the streak to zero
- **Streak-reset confirmation** — before any streak drops to zero (either from un-marking today or a missed day), a confirmation modal appears so you can cancel and keep your streak intact
- **Add and delete habits** — the form at the top adds new habits; each card has a delete button that also asks for confirmation before permanently removing the habit
- **Persistent storage** — everything is saved to localStorage automatically; close the tab and come back and your data is still there
- **Responsive design** — works on phones, tablets, and desktops; the delete button is always visible on touch screens where hover doesn't exist

No build tools, no package.json, no bundler, no framework. You open `index.html` in a browser and it works.

## Important Decisions I Made

**Why no framework.** The app has one list, one form, and a handful of buttons. React, Vue, or Svelte would each add tens of kilobytes of runtime for something that doesn't need a virtual DOM, reactive state management, or component lifecycle hooks. Plain JS with `document.createElement` is fast, understandable, and has zero dependencies to keep updated. If the app grows to need routing or complex state, I'd reconsider — but right now, no framework is the right call.

**Why localStorage.** The whole point of Chainless is that it's zero-friction. localStorage means no server, no database, no authentication, no CORS, no API calls. The data lives on the user's device and survives page refreshes and browser restarts. The trade-off is that data doesn't sync across devices and can be cleared if the user wipes browser data — but for a personal habit tracker, that's an acceptable trade-off. If I wanted cross-device sync later, I'd look at something like IndexedDB with a service worker, or a lightweight backend.

**How the streak-reset logic works.** The streak is calculated on the fly every time the UI renders, not stored as a number. The algorithm starts at today's date and walks backwards through the calendar one day at a time, checking whether each date appears in the habit's `completions` array (stored as a Set for O(1) lookups). If today isn't completed yet, it starts counting from yesterday — so you don't see your streak drop to zero at midnight before you've had a chance to complete it. The first missing day stops the count. This means the streak is always accurate even if the user doesn't open the app for a week: when they come back, it'll have already reset because the consecutive-day check fails.

**IIFE scoping.** All JavaScript is wrapped in an immediately-invoked function expression so nothing leaks into the global scope. This is a deliberate choice to keep the app well-behaved if it's ever embedded alongside other scripts.

**Date handling.** Dates are stored as `YYYY-MM-DD` strings in the user's local timezone. When doing date arithmetic for streak calculation, I construct Date objects at noon (`T12:00:00`) to avoid daylight saving time edge cases where subtracting a day near midnight could land on the same calendar date.

**Why a simple confirmation prompt instead of full undo/redo.** When I was thinking about how to handle accidental streak resets, I considered building a proper undo system — storing a history of state snapshots and letting the user step back through them. But that's a lot of complexity for an edge case that almost never happens deliberately. The real problem I was solving is the fat-finger problem: someone accidentally tapping the checkmark and losing a 30-day streak before they realise what happened. A single "are you sure?" prompt fixes that completely, without the overhead of managing history, handling redo conflicts, or explaining to users what "undo" means in the context of a date-based tracker. If I ever add richer editing features, I'd revisit it — but for now, a confirmation modal is exactly as much as the situation actually needs.

**Why habits are stored as a single array instead of separate localStorage keys.** The obvious alternative would be to store each habit under its own key — something like `chainless_habit_abc123`. But that creates a couple of problems. First, you have no reliable way to get the full list of habits back without scanning every key in localStorage, which is messy and fragile. Second, if you ever want to change the storage format, you have to migrate N separate keys instead of one. Storing everything as a single JSON array under `chainless_habits` keeps the data as one coherent unit: load it once, work on it as a plain array, save it back. The whole thing fits in a few hundred bytes and is trivial to inspect, export, or migrate if needed.

## Challenges I Encountered and How I Solved Them

**Streak not resetting correctly across day boundaries.** My first version calculated "today" once on page load and cached it. If someone left the tab open overnight and checked in the next morning, the app still thought it was yesterday. I fixed this by calling `todayStr()` fresh inside every render and every streak calculation — it's cheap and guarantees correctness.

**DST edge case in date arithmetic.** When I subtracted one day by doing `new Date(dateStr).setDate(d.getDate() - 1)`, it occasionally produced the wrong date near DST transitions because the Date was constructed at midnight. Shifting to noon (`T12:00:00`) gave a safe buffer so the day always lands correctly regardless of the user's timezone offset.

**Mobile delete button visibility.** The delete button is hidden until hover on desktop for a cleaner look, but mobile has no hover state. I added a media query that makes the delete button always visible (with reduced opacity) on screens narrower than 520px, so mobile users can still delete habits without a long-press or swipe gesture.

**Empty state flicker on load.** On first render, the empty state would briefly flash even when habits existed because the DOM rendered before JS ran. I set the empty state to `display: none` by default in CSS and only add a `visible` class from JavaScript after checking the data. The fade-in animation also masks any remaining transition.

## Live Demo

> _Link to be added after deployment._
