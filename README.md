# Chainless — Habit Streak Tracker

## What This Project Is

Chainless is a minimal daily habit tracker that lives entirely in the browser. You add habits you want to do every day, tap a button to mark them done, and it shows you a running streak count — how many consecutive days you've completed each habit. Miss a day and the streak resets to zero. The name comes from the "don't break the chain" productivity method: the idea that seeing a growing streak motivates you to keep going.

## Who It Is Designed For

This is for anyone who wants a dead-simple way to build daily habits without signing up for an account, downloading an app, or trusting a third-party service with their data. It's especially useful for people who want something they can open in a browser tab on any device — phone, tablet, laptop — and just use. No onboarding, no premium tier, no notifications asking you to upgrade.

## The Problem It Solves

Most habit trackers are over-engineered. They have social features, analytics dashboards, reminder systems, and subscription paywalls — all for something that boils down to "did I do the thing today, yes or no?" Chainless strips that back to the essentials. You see your habits, you check them off, you watch the number go up. If you skip a day, the number goes back to zero. That's all the motivation most people need.

## The Technologies and Tools Used

- **HTML5** — semantic markup with proper ARIA labels for accessibility
- **CSS3** — custom properties (design tokens), glassmorphism effects, responsive layout with flexbox, keyframe animations
- **Vanilla JavaScript** — ES5-compatible patterns inside an IIFE, no transpiler needed
- **localStorage** — browser-native persistence, no server required
- **Google Fonts (Inter)** — the only external resource, loaded for clean typography

No build tools, no package.json, no bundler, no framework. You open `index.html` in a browser and it works.

## Important Decisions I Made

**Why no framework.** The app has one list, one form, and a handful of buttons. React, Vue, or Svelte would each add tens of kilobytes of runtime for something that doesn't need a virtual DOM, reactive state management, or component lifecycle hooks. Plain JS with `document.createElement` is fast, understandable, and has zero dependencies to keep updated. If the app grows to need routing or complex state, I'd reconsider — but right now, no framework is the right call.

**Why localStorage.** The whole point of Chainless is that it's zero-friction. localStorage means no server, no database, no authentication, no CORS, no API calls. The data lives on the user's device and survives page refreshes and browser restarts. The trade-off is that data doesn't sync across devices and can be cleared if the user wipes browser data — but for a personal habit tracker, that's an acceptable trade-off. If I wanted cross-device sync later, I'd look at something like IndexedDB with a service worker, or a lightweight backend.

**How the streak-reset logic works.** The streak is calculated on the fly every time the UI renders, not stored as a number. The algorithm starts at today's date and walks backwards through the calendar one day at a time, checking whether each date appears in the habit's `completions` array (stored as a Set for O(1) lookups). If today isn't completed yet, it starts counting from yesterday — so you don't see your streak drop to zero at midnight before you've had a chance to complete it. The first missing day stops the count. This means the streak is always accurate even if the user doesn't open the app for a week: when they come back, it'll have already reset because the consecutive-day check fails.

**IIFE scoping.** All JavaScript is wrapped in an immediately-invoked function expression so nothing leaks into the global scope. This is a deliberate choice to keep the app well-behaved if it's ever embedded alongside other scripts.

**Date handling.** Dates are stored as `YYYY-MM-DD` strings in the user's local timezone. When doing date arithmetic for streak calculation, I construct Date objects at noon (`T12:00:00`) to avoid daylight saving time edge cases where subtracting a day near midnight could land on the same calendar date.

## Challenges I Encountered and How I Solved Them

**Streak not resetting correctly across day boundaries.** My first version calculated "today" once on page load and cached it. If someone left the tab open overnight and checked in the next morning, the app still thought it was yesterday. I fixed this by calling `todayStr()` fresh inside every render and every streak calculation — it's cheap and guarantees correctness.

**DST edge case in date arithmetic.** When I subtracted one day by doing `new Date(dateStr).setDate(d.getDate() - 1)`, it occasionally produced the wrong date near DST transitions because the Date was constructed at midnight. Shifting to noon (`T12:00:00`) gave a safe buffer so the day always lands correctly regardless of the user's timezone offset.

**Mobile delete button visibility.** The delete button is hidden until hover on desktop for a cleaner look, but mobile has no hover state. I added a media query that makes the delete button always visible (with reduced opacity) on screens narrower than 520px, so mobile users can still delete habits without a long-press or swipe gesture.

**Empty state flicker on load.** On first render, the empty state would briefly flash even when habits existed because the DOM rendered before JS ran. I set the empty state to `display: none` by default in CSS and only add a `visible` class from JavaScript after checking the data. The fade-in animation also masks any remaining transition.

## Live Demo

> _Link to be added after deployment._
