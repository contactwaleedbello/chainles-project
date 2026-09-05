/**
 * ============================================================
 * Chainless — app.js
 * Minimal habit-streak tracker.
 *
 * Data model (stored in localStorage under "chainless_habits"):
 *   Array of Habit objects:
 *   {
 *     id:          string   — unique ID (timestamp + random suffix)
 *     name:        string   — habit name entered by the user
 *     createdAt:   string   — ISO date the habit was created (YYYY-MM-DD)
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
 *
 * Reset-confirmation logic:
 *   Before a streak is zeroed out (either by un-marking today
 *   when the existing streak is >= 1, or by detecting a missed
 *   day on load), the user sees a custom modal asking them to
 *   confirm. If they cancel, nothing is changed.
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

  // Modal elements (for streak-reset confirmation)
  const modal           = document.getElementById('confirm-modal');
  const modalMessage    = document.getElementById('confirm-modal-message');
  const modalConfirmBtn = document.getElementById('confirm-modal-yes');
  const modalCancelBtn  = document.getElementById('confirm-modal-no');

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
   * We construct at noon to avoid daylight saving time edge cases.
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
      // If data is somehow corrupted, start fresh rather than crashing
      console.warn('Chainless: corrupt data in localStorage, resetting.', e);
      return [];
    }
  }

  /** Save the full habits array to localStorage as a single JSON blob. */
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

    // If today is completed, count it and step back to yesterday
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

  /**
   * Determine whether un-marking today would cause the streak to drop to zero.
   *
   * This is used before removing today's completion so we can warn the user.
   * We simulate removing today and check what the streak would become.
   *
   * @param {object} habit — the habit object (not yet mutated)
   * @returns {boolean} true if removing today would reset streak to 0
   */
  function wouldResetStreak(habit) {
    const today = todayStr();

    // Only relevant when today IS marked — otherwise there is nothing to reset
    if (!habit.completions.includes(today)) return false;

    // Simulate removing today from completions
    const simulatedCompletions = habit.completions.filter(function (d) {
      return d !== today;
    });

    const simulatedHabit = {
      id:          habit.id,
      name:        habit.name,
      createdAt:   habit.createdAt,
      completions: simulatedCompletions
    };

    // The streak will drop to zero if the day before today is also not completed
    return calcStreak(simulatedHabit) === 0;
  }

  // ──────────────────────────────────────────────
  // Confirmation Modal
  // ──────────────────────────────────────────────

  /**
   * Show the custom confirmation modal with a message.
   * Returns a Promise that resolves to true (confirmed) or false (cancelled).
   *
   * Using a Promise means the caller can simply:
   *   showConfirm('...').then(function(confirmed) { ... });
   * — no nested callbacks, no blocking the UI thread the way window.confirm() does.
   *
   * @param {string} message — the question to show in the modal
   * @returns {Promise<boolean>}
   */
  function showConfirm(message) {
    return new Promise(function (resolve) {
      // Populate modal message text
      modalMessage.textContent = message;

      // Show the modal overlay
      modal.classList.add('visible');

      // One-shot handler factory — removes itself after firing so listeners
      // don't stack up across multiple modal openings.
      function cleanup(result) {
        modal.classList.remove('visible');
        modalConfirmBtn.removeEventListener('click', onYes);
        modalCancelBtn.removeEventListener('click', onNo);
        modal.removeEventListener('click', onOverlay);
        resolve(result);
      }

      function onYes()      { cleanup(true);  }
      function onNo()       { cleanup(false); }

      // Clicking the translucent backdrop also cancels
      function onOverlay(e) {
        if (e.target === modal) { cleanup(false); }
      }

      modalConfirmBtn.addEventListener('click', onYes);
      modalCancelBtn.addEventListener('click', onNo);
      modal.addEventListener('click', onOverlay);
    });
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
   * Pick an emoji that intensifies with the streak length.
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
   *
   * Each card contains:
   *   - A circular check button (toggles today's completion)
   *   - A body with the habit name and a status line
   *   - A streak badge (coloured by tier)
   *   - A delete button (visible on hover / always visible on mobile)
   *
   * @param {object} habit — the habit data object
   * @returns {HTMLElement} the card element
   */
  function createHabitCard(habit) {
    const today  = todayStr();
    const isDone = habit.completions.includes(today);
    const streak = calcStreak(habit);
    const tier   = streakTier(streak);

    // ── Card wrapper ──────────────────────────────
    const card = document.createElement('div');
    card.className = 'habit-card' + (isDone ? ' done-today' : '');
    card.dataset.id = habit.id;

    // ── Check / done button ───────────────────────
    const checkBtn = document.createElement('button');
    checkBtn.className = 'habit-check-btn';
    checkBtn.setAttribute('aria-label', isDone ? 'Completed today' : 'Mark as done today');
    checkBtn.title   = isDone ? 'Completed!' : 'Mark done for today';
    checkBtn.innerHTML = isDone ? '✓' : '';

    checkBtn.addEventListener('click', function () {
      toggleCompletion(habit.id);
    });

    // ── Card body (name + status) ─────────────────
    const body = document.createElement('div');
    body.className = 'habit-body';

    const nameEl = document.createElement('div');
    nameEl.className   = 'habit-name';
    nameEl.textContent = habit.name;

    const metaEl = document.createElement('div');
    metaEl.className   = 'habit-meta';
    metaEl.textContent = isDone
      ? 'Done today \u2713'
      : 'Tap the circle to complete';

    body.appendChild(nameEl);
    body.appendChild(metaEl);

    // ── Streak badge ──────────────────────────────
    const badge = document.createElement('div');
    badge.className = 'streak-badge ' + tier;
    badge.innerHTML =
      '<span class="streak-flame">' + streakEmoji(streak) + '</span>' +
      '<span>' + streak + '</span>';

    // ── Delete button ─────────────────────────────
    const delBtn = document.createElement('button');
    delBtn.className = 'habit-delete-btn';
    delBtn.setAttribute('aria-label', 'Delete habit');
    delBtn.title   = 'Delete habit';
    delBtn.innerHTML = '\u2715';

    delBtn.addEventListener('click', function () {
      deleteHabit(habit.id);
    });

    // ── Assemble card ─────────────────────────────
    card.appendChild(checkBtn);
    card.appendChild(body);
    card.appendChild(badge);
    card.appendChild(delBtn);

    return card;
  }

  /**
   * Full re-render of the habit list.
   * Called on every state change: add, toggle, delete, or initial load.
   * Reads fresh from localStorage each time so the source of truth is
   * always the stored array, never an in-memory copy.
   */
  function render() {
    const habits = loadHabits();

    // Clear all existing cards before re-drawing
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

  /**
   * Add a new habit with the given name.
   * The habit is appended to the existing array and the whole
   * array is saved back as a single JSON string under STORAGE_KEY.
   *
   * @param {string} name — the habit name entered by the user
   */
  function addHabit(name) {
    const habits = loadHabits();

    const newHabit = {
      // ID: base-36 timestamp + 4 random chars — practically collision-proof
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
   *
   * - If today is NOT marked done: mark it and show a toast with the new streak.
   * - If today IS already marked done AND un-marking would reset the streak to
   *   zero: show a confirmation modal first. Only un-mark if the user confirms.
   * - If today IS marked done but the streak would survive (e.g. yesterday was
   *   also completed): un-mark without asking — no streak at risk.
   *
   * @param {string} habitId — the ID of the habit to toggle
   */
  function toggleCompletion(habitId) {
    const habits = loadHabits();
    const today  = todayStr();

    const habit = habits.find(function (h) { return h.id === habitId; });
    if (!habit) return;

    const alreadyDone = habit.completions.includes(today);

    if (!alreadyDone) {
      // ── Marking done ──────────────────────────────
      habit.completions.push(today);
      saveHabits(habits);
      render();
      showToast('Nice! Streak: ' + calcStreak(habit));

    } else {
      // ── Un-marking ────────────────────────────────
      // Check whether removing today would drop the streak all the way to zero
      if (wouldResetStreak(habit)) {
        // Warn the user before wiping the streak
        showConfirm(
          'Un-marking "' + habit.name + '" will reset your streak to 0. Are you sure?'
        ).then(function (confirmed) {
          if (!confirmed) return; // user cancelled — leave streak intact

          // Re-load inside the async callback so we always mutate the freshest copy
          const freshHabits = loadHabits();
          const freshHabit  = freshHabits.find(function (h) { return h.id === habitId; });
          if (!freshHabit) return;

          const idx = freshHabit.completions.indexOf(today);
          if (idx !== -1) freshHabit.completions.splice(idx, 1);

          saveHabits(freshHabits);
          render();
          showToast('Streak reset.');
        });

      } else {
        // Streak won't hit zero — un-mark without asking
        const idx = habit.completions.indexOf(today);
        if (idx !== -1) habit.completions.splice(idx, 1);
        saveHabits(habits);
        render();
      }
    }
  }

  /**
   * Delete a habit by ID.
   *
   * Shows a confirmation modal before deleting — permanent data loss
   * should always require an explicit second click.
   *
   * @param {string} habitId — the ID of the habit to remove
   */
  function deleteHabit(habitId) {
    const habits = loadHabits();
    const habit  = habits.find(function (h) { return h.id === habitId; });
    if (!habit) return;

    showConfirm('Delete "' + habit.name + '"? This cannot be undone.').then(function (confirmed) {
      if (!confirmed) return;

      const filtered = habits.filter(function (h) { return h.id !== habitId; });
      saveHabits(filtered);
      render();
      showToast('Habit deleted.');
    });
  }

  // ──────────────────────────────────────────────
  // Toast Notification
  // ──────────────────────────────────────────────

  /**
   * Show a brief, auto-dismissing toast at the bottom of the screen.
   * Only one toast can be visible at a time — a new one replaces the old.
   *
   * @param {string} message — the text to display
   */
  function showToast(message) {
    // Remove any existing toast first so they never stack
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className   = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    // Trigger reflow before adding 'visible' so the CSS transition fires
    void toast.offsetWidth;
    toast.classList.add('visible');

    // Auto-dismiss after 2 seconds, then remove from DOM after fade-out
    setTimeout(function () {
      toast.classList.remove('visible');
      setTimeout(function () { toast.remove(); }, 300);
    }, 2000);
  }

  // ──────────────────────────────────────────────
  // Event Listeners
  // ──────────────────────────────────────────────

  // Add-habit form submission
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    addHabit(name);
    input.value = '';
    input.focus(); // keep focus in the field for rapid entry
  });

  // Close modal on Escape key (accessibility / power-user convenience)
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal.classList.contains('visible')) {
      modal.classList.remove('visible');
    }
  });

  // ──────────────────────────────────────────────
  // Initialise
  // ──────────────────────────────────────────────

  // Render the saved habits immediately on page load
  render();

})();
