/**
 * timer.js
 * Pomodoro Focus Timer engine with single-interval protection,
 * gentle Web Audio completion chime, and automatic study-hour logging.
 */

export class PomodoroTimer {
  /**
   * @param {object} options
   * @param {() => object} options.getSettings
   * @param {(snapshot: object) => void} options.onTick
   * @param {(payload: { mode: string, durationMins: number, subjectId: string | null }) => void} options.onComplete
   */
  constructor({ getSettings, onTick, onComplete }) {
    this.getSettings = getSettings;
    this.onTick = onTick;
    this.onComplete = onComplete;

    this.mode = 'focus'; // 'focus' | 'shortBreak' | 'longBreak'
    this.subjectId = null;
    this.isRunning = false;
    this.intervalId = null;
    this.completedInCycle = 0;

    const durationMins = this.getDurationForMode('focus');
    this.totalSeconds = durationMins * 60;
    this.remainingSeconds = this.totalSeconds;
  }

  /**
   * Returns configured minutes for the requested timer mode.
   * @param {'focus' | 'shortBreak' | 'longBreak'} mode
   */
  getDurationForMode(mode) {
    const settings = this.getSettings();
    if (mode === 'shortBreak') return Number(settings.shortBreakMinutes) || 5;
    if (mode === 'longBreak') return Number(settings.longBreakMinutes) || 15;
    return Number(settings.focusMinutes) || 25;
  }

  /**
   * Returns an immutable UI snapshot of the current timer state.
   */
  getSnapshot() {
    const progress =
      this.totalSeconds > 0
        ? Math.min(1, Math.max(0, (this.totalSeconds - this.remainingSeconds) / this.totalSeconds))
        : 0;
    return {
      mode: this.mode,
      subjectId: this.subjectId,
      isRunning: this.isRunning,
      totalSeconds: this.totalSeconds,
      remainingSeconds: this.remainingSeconds,
      progress,
      completedInCycle: this.completedInCycle
    };
  }

  /**
   * Sets the subject linked to the current focus session.
   * @param {string | null} subjectId
   */
  setSubject(subjectId) {
    this.subjectId = subjectId || null;
    this.onTick(this.getSnapshot());
  }

  /**
   * Safely clears any running interval to guarantee only one timer ever runs.
   */
  clearActiveInterval() {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  /**
   * Switches between Focus, Short Break, and Long Break modes.
   * @param {'focus' | 'shortBreak' | 'longBreak'} nextMode
   */
  setMode(nextMode) {
    this.clearActiveInterval();
    this.isRunning = false;
    this.mode = ['focus', 'shortBreak', 'longBreak'].includes(nextMode) ? nextMode : 'focus';
    const mins = this.getDurationForMode(this.mode);
    this.totalSeconds = mins * 60;
    this.remainingSeconds = this.totalSeconds;
    this.onTick(this.getSnapshot());
  }

  /**
   * Starts or resumes the countdown timer safely.
   */
  start() {
    if (this.isRunning) return;
    if (this.remainingSeconds <= 0) {
      this.reset();
    }

    this.clearActiveInterval();
    this.isRunning = true;
    this.onTick(this.getSnapshot());

    this.intervalId = window.setInterval(() => {
      this.remainingSeconds -= 1;
      if (this.remainingSeconds <= 0) {
        this.remainingSeconds = 0;
        this.handleFinish();
      } else {
        this.onTick(this.getSnapshot());
      }
    }, 1000);
  }

  /**
   * Pauses the timer without losing remaining seconds.
   */
  pause() {
    if (!this.isRunning) return;
    this.clearActiveInterval();
    this.isRunning = false;
    this.onTick(this.getSnapshot());
  }

  /**
   * Resets remaining time to the active mode's configured duration.
   */
  reset() {
    this.clearActiveInterval();
    this.isRunning = false;
    const mins = this.getDurationForMode(this.mode);
    this.totalSeconds = mins * 60;
    this.remainingSeconds = this.totalSeconds;
    this.onTick(this.getSnapshot());
  }

  /**
   * Adjusts remaining/total timer length in minutes while paused or idle.
   * @param {number} deltaMins
   */
  adjustMinutes(deltaMins) {
    if (this.isRunning) return;
    const currentMins = Math.round(this.totalSeconds / 60);
    const nextMins = Math.min(90, Math.max(5, currentMins + deltaMins));
    this.totalSeconds = nextMins * 60;
    this.remainingSeconds = this.totalSeconds;
    this.onTick(this.getSnapshot());
  }

  /**
   * Switches cleanly to the next phase (Focus <-> Short/Long Break) without logging incomplete time.
   */
  skipPhase() {
    const nextMode =
      this.mode === 'focus'
        ? (this.completedInCycle + 1) % 4 === 0
          ? 'longBreak'
          : 'shortBreak'
        : 'focus';
    this.setMode(nextMode);
  }

  /**
   * Syncs timer defaults when user changes focus duration in Settings
   * (only resets duration if the timer is not actively running).
   */
  syncSettings() {
    if (!this.isRunning) {
      const mins = this.getDurationForMode(this.mode);
      this.totalSeconds = mins * 60;
      this.remainingSeconds = this.totalSeconds;
      this.onTick(this.getSnapshot());
    }
  }

  /**
   * Handles timer completion: plays chime, logs focus sessions, and prepares next mode.
   */
  handleFinish() {
    this.clearActiveInterval();
    this.isRunning = false;

    const finishedMode = this.mode;
    const durationMins = Math.max(1, Math.round(this.totalSeconds / 60));

    if (this.getSettings().soundEnabled !== false) {
      this.playGentleChime();
    }

    if (finishedMode === 'focus') {
      this.completedInCycle += 1;
    }

    this.onComplete({
      mode: finishedMode,
      durationMins,
      subjectId: this.subjectId
    });

    // Automatically queue the natural next phase
    const nextMode =
      finishedMode === 'focus'
        ? this.completedInCycle % 4 === 0
          ? 'longBreak'
          : 'shortBreak'
        : 'focus';

    this.setMode(nextMode);
  }

  /**
   * Synthesizes a soft two-note harmonic chime via the Web Audio API.
   * Requires zero external MP3 assets and fails gracefully if audio is restricted.
   */
  playGentleChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = [523.25, 659.25]; // C5 -> E5 soft harmonic chime

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.18);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.18 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.18 + 0.65);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.18);
        osc.stop(now + idx * 0.18 + 0.7);
      });

      window.setTimeout(() => {
        ctx.close().catch(() => {});
      }, 1200);
    } catch {
      // Audio playback blocked or unavailable; visual toast still notifies the user
    }
  }
}
