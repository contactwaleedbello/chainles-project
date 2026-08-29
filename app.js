/**
 * ============================================================
 * Chainless — app.js
 * Minimal habit-streak tracker.
 *
 * Data model (stored in localStorage under "chainless_habits"):
 *   Array of Habit objects:
 *   {
 *     id:          string   — unique ID (timestamp-based)
 *     name:        string   — habit name
 *     createdAt:   string   — ISO date the habit was created
 *     completions: string[] — array of ISO date strings (YYYY-MM-DD)
 *                              for every day the habit was marked done
 *   }
 *
 * Streak logic:
 *   Starting from today and walking backwards through consecutive
 *   calendar days, count how many appear in the completions array.
 *   The streak breaks as soon as a day is found missing.
 *   If today is NOT completed, the streak only counts backwards
 *   from yesterday — so today being unmarked doesn't immediately
 *   reset a streak that was built up to yesterday.
 * ============================================================
 */

(function () {
  'use strict';

  // ──────────────────────────────────────────────
  // Constants
  // ──────────────────────────────────────────────
  const STORAGE_KEY = 'chainless_habits';

  // ──────────────────────────────────────────────
  // DOM References
  // ──────────────────────────────────────────────
  const form       = document.getElementById('add-habit-form');
  const input      = document.getElementById('habit-input');
  const listEl     = document.getElementById('habits-list');
  const emptyState = document.getElementById('empty-state');

  // ──────────────────────────────────────────────
  // Date Helpers
  // ──────────────────────────────────────────────

  /**
   * Return today's date as a YYYY-MM-DD string in the user's local timezone.
   * We normalise everything to date-only strings so time-of-day never
   * interferes with streak calculations.
   */
  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  /**
   * Given a YYYY-MM-DD string, return the previous day as a string.
   * Uses Date arithmetic — safe across month/year boundaries.
   */
  function prevDay(dateStr) {
    const d = new Date(dateStr + 'T12:00:00'); // noon avoids DST edge cases
    d.setDate(d.getDate() - 1);
    return d.toISOString().slice(0, 10);
  }

  // ──────────────────────────────────────────────
  // Persistence
  // ──────────────────────────────────────────────

  /** Load all habits from localStorage. Returns an array. */
  function loadHabits() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      // If data is corrupted, start fresh
      console.warn('Chainless: corrupt data in localStorage, resetting.', e);
      return [];
    }
  }

  /** Save the full habits array to localStorage. */
  function saveHabits(habits) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
  }

  // ──────────────────────────────────────────────
  // Streak Calculation
  // ──────────────────────────────────────────────

  /**
   * Calculate the current streak for a habit.
   *
   * Algorithm:
   *   1. Build a Set from the habit's completions for O(1) lookups.
   *   2. Start the cursor at today.
   *      - If today IS in the set, count it and move to yesterday.
   *      - If today is NOT in the set, start counting from yesterday
   *        (we don't punish the user before the day is over).
   *   3. Walk backwards day-by-day. Each day that's in the set
   *      increments the streak. The first missing day stops the walk.
   *
   * @param {object} habit — a habit object with a completions[] array
   * @returns {number} the current streak count
   */
  function calcStreak(habit) {
    const completionSet = new Set(habit.completions);
    let streak = 0;
    let cursor = todayStr();

    // If today is completed, count it and step back
    if (completionSet.has(cursor)) {
      streak++;
      cursor = prevDay(cursor);
    } else {
      // Today isn't done yet — start checking from yesterday
      cursor = prevDay(cursor);
    }

    // Walk backwards through consecutive days
    while (completionSet.has(cursor)) {
      streak++;
      cursor = prevDay(cursor);
    }

    return streak;
  }

  // ──────────────────────────────────────────────
  // Rendering
  // ──────────────────────────────────────────────

  /**
   * Determine the visual tier of a streak for colour coding.
   * Tiers:  0–2 = cold (grey), 3–6 = warm (orange),
   *         7–20 = hot (red), 21+ = fire (deep red + glow).
   */
  function streakTier(count) {
    if (count >= 21) return 'tier-fire';
    if (count >= 7)  return 'tier-hot';
    if (count >= 3)  return 'tier-warm';
    return '';
  }

  /**
   * Pick a flame emoji that intensifies with the streak.
   */
  function streakEmoji(count) {
    if (count >= 21) return '🔥';
    if (count >= 7)  return '🔥';
    if (count >= 3)  return '⚡';
    if (count >= 1)  return '✦';
    return '○';
  }

  /**
   * Render a single habit card and return the DOM element.
   */
  function createHabitCard(habit) {
    const today     = todayStr();
    const isDone    = habit.completions.includes(today);
    const streak    = calcStreak(habit);
    const tier      = streakTier(streak);

    // Card wrapper
    const card = document.createElement('div');
    card.className = 'habit-card' + (isDone ? ' done-today' : '');
    card.dataset.id = habit.id;

    // Check button
    const checkBtn = document.createElement('button');
    checkBtn.className = 'habit-check-btn';
    checkBtn.setAttribute('aria-label', isDone ? 'Completed today' : 'Mark as done today');
    checkBtn.title = isDone ? 'Completed!' : 'Mark done for today';
    checkBtn.innerHTML = isDone ? '✓' : '';
    checkBtn.addEventListener('click', function () {
      toggleCompletion(habit.id);
    });

    // Body
    const body = document.createElement('div');
    body.className = 'habit-body';

    const nameEl = document.createElement('div');
    nameEl.className = 'habit-name';
    nameEl.textContent = habit.name;

    const metaEl = document.createElement('div');
    metaEl.className = 'habit-meta';
    metaEl.textContent = isDone
      ? 'Done today ✓'
      : 'Tap the circle to complete';

    body.appendChild(nameEl);
    body.appendChild(metaEl);

    // Streak badge
    const badge = document.createElement('div');
    badge.className = 'streak-badge ' + tier;
    badge.innerHTML =
      '<span class="streak-flame">' + streakEmoji(streak) + '</span>' +
      '<span>' + streak + '</span>';

    // Delete button
    const delBtn = document.createElement('button');
    delBtn.className = 'habit-delete-btn';
    delBtn.setAttribute('aria-label', 'Delete habit');
    delBtn.title = 'Delete habit';
    delBtn.innerHTML = '✕';
    delBtn.addEventListener('click', function () {
      deleteHabit(habit.id);
    });

    // Assemble
    card.appendChild(checkBtn);
    card.appendChild(body);
    card.appendChild(badge);
    card.appendChild(delBtn);

    return card;
  }

  /**
   * Full re-render of the habit list.
   * Called on every state change (add, toggle, delete, load).
   */
  function render() {
    const habits = loadHabits();

    // Clear existing cards
    listEl.innerHTML = '';

    if (habits.length === 0) {
      emptyState.classList.add('visible');
    } else {
      emptyState.classList.remove('visible');
      habits.forEach(function (habit) {
        listEl.appendChild(createHabitCard(habit));
      });
    }
  }

  // ──────────────────────────────────────────────
  // Actions
  // ──────────────────────────────────────────────

  /** Add a new habit with the given name. */
  function addHabit(name) {
    const habits = loadHabits();

    const newHabit = {
      id:          Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name:        name.trim(),
      createdAt:   todayStr(),
      completions: []
    };

    habits.push(newHabit);
    saveHabits(habits);
    render();
    showToast('Habit added!');
  }

  /**
   * Toggle today's completion for a habit.
   * If already done today, un-mark it. Otherwise mark it done.
   */
  function toggleCompletion(habitId) {
    const habits = loadHabits();
    const today  = todayStr();

    const habit = habits.find(function (h) { return h.id === habitId; });
    if (!habit) return;

    const idx = habit.completions.indexOf(today);
    if (idx === -1) {
      // Mark done
      habit.completions.push(today);
      showToast('Nice! Streak: ' + calcStreakAfterToggle(habit));
    } else {
      // Un-mark
      habit.completions.splice(idx, 1);
    }

    saveHabits(habits);
    render();
  }

  /**
   * Helper: calculate streak for a habit object that has already been toggled.
   * Used to show the updated streak in the toast before render.
   */
  function calcStreakAfterToggle(habit) {
    return calcStreak(habit);
  }

  /** Delete a habit by ID, with confirmation. */
  function deleteHabit(habitId) {
    const habits = loadHabits();
    const habit  = habits.find(function (h) { return h.id === habitId; });
    if (!habit) return;

    // Simple confirm — no external dependency needed
    if (!confirm('Delete "' + habit.name + '"? This cannot be undone.')) return;

    const filtered = habits.filter(function (h) { return h.id !== habitId; });
    saveHabits(filtered);
    render();
    showToast('Habit deleted.');
  }

  // ──────────────────────────────────────────────
  // Toast Notification
  // ──────────────────────────────────────────────

  /** Show a brief toast at the bottom of the screen. */
  function showToast(message) {
    // Remove any existing toast
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    // Trigger reflow so the transition fires
    void toast.offsetWidth;
    toast.classList.add('visible');

    // Auto-dismiss after 2 seconds
    setTimeout(function () {
      toast.classList.remove('visible');
      setTimeout(function () { toast.remove(); }, 300);
    }, 2000);
  }

  // ──────────────────────────────────────────────
  // Event Listeners
  // ──────────────────────────────────────────────

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    addHabit(name);
    input.value = '';
    input.focus();
  });

  // ──────────────────────────────────────────────
  // Initialise
  // ──────────────────────────────────────────────

  render();

})();
