/**
 * views.js
 * Clean, semantic HTML view builders for all seven StudySprint workspace views,
 * global search results, deadline notifications, and forms/modals.
 *
 * All user-supplied text is escaped via escapeHtml() to keep DOM updates safe.
 */

import { computeSubjectProgress, generateStudyAdvice } from './assistant.js';
import { icon } from './icons.js';
import {
  SUBJECT_COLORS,
  addDaysISO,
  calculateStudyStreak,
  daysBetween,
  escapeHtml,
  formatCountdown,
  formatDayHeader,
  formatDecimalHours,
  formatMinutes,
  formatRelativeDate,
  getDailyMotivation,
  getLastNDays,
  getTodayISO
} from './utils.js';

/**
 * Helper to look up a subject by ID safely.
 * @param {object} state
 * @param {string | null} subjectId
 */
function findSubject(state, subjectId) {
  return (state.subjects || []).find((s) => s.id === subjectId) || null;
}

/**
 * Renders the sample data notice banner when demo data is active.
 * @param {object} state
 */
function renderSampleBanner(state) {
  if (!state.isSampleData) return '';
  return `
    <div class="sample-banner" role="status">
      <div class="sample-banner-text">
        ${icon('info', 16)}
        <span>
          <strong>Demo sample data active</strong> — Explore the 5 example subjects, assignments, and 7-day timetable, or clear them anytime to start fresh.
        </span>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" data-action="clear-sample-data">
        Clear Sample Data
      </button>
    </div>
  `;
}

/* ==========================================================================
   1. DASHBOARD VIEW
   ========================================================================== */

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function renderSevenDayStreakCard(state) {
  const today = getTodayISO();
  const last7 = getLastNDays(7);
  const dailyGoalMins = Math.round((Number(state.settings?.dailyGoalHours) || 4) * 60);
  const streak = calculateStudyStreak(state.studyLogs);
  const activeDaysCount = last7.filter((d) => (Number(state.studyLogs?.[d.iso]) || 0) > 0).length;
  const totalWeekMins = last7.reduce((sum, d) => sum + (Number(state.studyLogs?.[d.iso]) || 0), 0);

  return `
    <section class="panel streak-panel" aria-label="7-day study streak tracker">
      <div class="panel-header streak-panel-header">
        <div class="streak-heading-group">
          <span class="streak-badge-icon">${icon('flame', 20)}</span>
          <div>
            <h2 class="panel-title">
              <span class="tabular">${streak}-Day</span> Study Streak
            </h2>
            <p class="panel-subtitle tabular">
              ${activeDaysCount}/7 active days this week · ${formatDecimalHours(totalWeekMins)} total studied
            </p>
          </div>
        </div>
        <div class="panel-header-controls">
          <button type="button" class="btn btn-secondary btn-sm" data-action="quick-log-study">
            ${icon('plus', 14)}
            <span>Log 25m Progress</span>
          </button>
        </div>
      </div>

      <div class="streak-days-grid">
        ${last7
          .map((day) => {
            const mins = Number(state.studyLogs?.[day.iso]) || 0;
            const isToday = day.iso === today;
            const isActive = mins > 0;
            const pct = Math.min(100, Math.round((mins / Math.max(1, dailyGoalMins)) * 100));
            return `
              <div class="streak-day-tile ${isActive ? 'is-active' : ''} ${isToday ? 'is-today' : ''}">
                <span class="streak-day-name">${isToday ? 'Today' : escapeHtml(day.weekday)}</span>
                <span class="streak-day-check" aria-hidden="true">
                  ${isActive ? icon('check', 14) : ''}
                </span>
                <span class="streak-day-hours tabular">${mins > 0 ? formatDecimalHours(mins) : '0h'}</span>
                <div class="streak-day-bar" aria-hidden="true">
                  <div class="streak-day-bar-fill" style="width:${pct}%"></div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    </section>
  `;
}

export function renderDashboardView(state, uiState) {
  const today = getTodayISO();
  const subjects = state.subjects || [];
  const tasks = state.tasks || [];
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const pendingTasks = tasks.filter((t) => t.status !== 'completed');
  const overdueCount = pendingTasks.filter((t) => daysBetween(today, t.dueDate) < 0).length;

  const todaySessions = (state.timetable?.sessions || []).filter(
    (s) => s.dateISO === today && s.type === 'study'
  );
  const completedTodayBlocks = todaySessions.filter((s) => s.completed).length;
  const plannedTodayMins = todaySessions.reduce((sum, s) => sum + (Number(s.durationMins) || 0), 0);
  const completedTodayMins = Number(state.studyLogs?.[today]) || 0;
  const dailyGoalMins = Math.round((Number(state.settings?.dailyGoalHours) || 4) * 60);
  const targetMins = plannedTodayMins > 0 ? plannedTodayMins : dailyGoalMins;
  const remainingTodayMins = Math.max(0, targetMins - completedTodayMins);
  const todayPercent = Math.min(100, Math.round((completedTodayMins / Math.max(1, targetMins)) * 100));

  const last7 = getLastNDays(7);
  const weeklyLoggedMins = last7.reduce((sum, d) => sum + (Number(state.studyLogs?.[d.iso]) || 0), 0);
  const daysHitGoal = last7.filter((d) => (Number(state.studyLogs?.[d.iso]) || 0) >= dailyGoalMins).length;
  const weeklyGoalMins = dailyGoalMins * 7;
  const weeklyProductivity = Math.min(100, Math.round((weeklyLoggedMins / Math.max(1, weeklyGoalMins)) * 100));
  const streak = calculateStudyStreak(state.studyLogs);

  const taskCompletionRate = tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0;
  const subjectProgress = computeSubjectProgress(state);
  const chartMode = uiState.dashboardChartMode || 'hours';

  // Upcoming exams sorted by soonest
  const upcomingExams = subjects
    .filter((s) => s.examDate && daysBetween(today, s.examDate) >= 0)
    .map((s) => ({ subject: s, daysLeft: daysBetween(today, s.examDate) }))
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 4);

  // Upcoming & overdue deadlines
  const deadlines = pendingTasks
    .slice()
    .sort((a, b) => daysBetween(today, a.dueDate) - daysBetween(today, b.dueDate))
    .slice(0, 5);

  const availMins = uiState.advisorMinutes || 45;
  const advice = generateStudyAdvice(state, availMins);

  return `
    ${renderSampleBanner(state)}

    <section class="panel dashboard-hero" aria-label="Welcome and today's study summary">
      <div class="dashboard-hero-top">
        <div class="page-header-copy">
          <h1 class="page-title">${getTimeGreeting()}, ${escapeHtml(state.settings.displayName)}</h1>
          <p class="page-subtitle">${escapeHtml(getDailyMotivation(today))}</p>
        </div>
        <div class="quick-actions">
          <button type="button" class="btn btn-secondary" data-action="open-subject-modal">
            ${icon('plus', 15)}
            <span>Add Subject</span>
          </button>
          <button type="button" class="btn btn-secondary" data-action="open-task-modal">
            ${icon('plus', 15)}
            <span>Add Task</span>
          </button>
          <button type="button" class="btn btn-secondary" data-action="navigate" data-view="planner">
            ${icon('calendar-clock', 15)}
            <span>Study Planner</span>
          </button>
          <button type="button" class="btn btn-primary" data-action="navigate" data-view="timer">
            ${icon('play', 14)}
            <span>Start Focus</span>
          </button>
        </div>
      </div>

      <div class="today-summary-strip">
        <div class="summary-progress-block">
          <div class="summary-progress-labels">
            <span class="font-semibold">Today's Study Summary</span>
            <span class="tabular text-muted">${formatMinutes(completedTodayMins)} completed of ${formatMinutes(targetMins)} planned (${todayPercent}%)</span>
          </div>
          <div class="progress-track progress-track-lg" aria-hidden="true">
            <div class="progress-fill" style="width: ${todayPercent}%"></div>
          </div>
        </div>

        <div class="summary-inline-metrics">
          <div class="summary-metric">
            <span class="summary-metric-label">Planned Today</span>
            <span class="summary-metric-val tabular">${formatMinutes(targetMins)}</span>
          </div>
          <div class="summary-metric">
            <span class="summary-metric-label">Completed</span>
            <span class="summary-metric-val tabular text-success">${formatMinutes(completedTodayMins)}</span>
          </div>
          <div class="summary-metric">
            <span class="summary-metric-label">Remaining</span>
            <span class="summary-metric-val tabular">${formatMinutes(remainingTodayMins)}</span>
          </div>
          <div class="summary-metric">
            <span class="summary-metric-label">Study Streak</span>
            <span class="summary-metric-val tabular">${streak}d</span>
          </div>
        </div>
      </div>
    </section>

    <section class="stats-grid" aria-label="Study summary statistics">
      <article class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Total Subjects</span>
          <span class="stat-icon-muted">${icon('book-open', 17)}</span>
        </div>
        <div class="stat-value tabular">${subjects.length}</div>
        <div class="stat-meta">
          <span>${subjects.filter((s) => s.difficulty === 'Hard').length} hard</span>
          <span aria-hidden="true">·</span>
          <span>${upcomingExams.length > 0 ? `Next exam in ${upcomingExams[0].daysLeft}d` : 'No exams scheduled'}</span>
        </div>
      </article>

      <article class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Assignments Overview</span>
          <span class="stat-icon-muted">${icon('check-square', 17)}</span>
        </div>
        <div class="stat-value tabular">${tasks.length}<span class="stat-value-sub"> total</span></div>
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill progress-fill-success" style="width: ${taskCompletionRate}%"></div>
        </div>
        <div class="stat-meta">
          <span class="text-success font-medium tabular">${completedTasks.length} completed</span>
          <span aria-hidden="true">·</span>
          <span class="tabular">${pendingTasks.length} pending</span>
          ${overdueCount > 0 ? `<span aria-hidden="true">·</span><span class="text-danger font-medium tabular">${overdueCount} overdue</span>` : ''}
        </div>
      </article>

      <article class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Today's Study Hours</span>
          <span class="stat-icon-muted">${icon('clock', 17)}</span>
        </div>
        <div class="stat-value tabular">${formatDecimalHours(completedTodayMins)}<span class="stat-value-sub"> / ${formatDecimalHours(targetMins)}</span></div>
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" style="width: ${todayPercent}%"></div>
        </div>
        <div class="stat-meta">
          <span class="tabular">${completedTodayBlocks}/${todaySessions.length} planned blocks done</span>
          <span aria-hidden="true">·</span>
          <span class="tabular">${todayPercent}%</span>
        </div>
      </article>

      <article class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Weekly Productivity</span>
          <span class="stat-icon-muted">${icon('flame', 17)}</span>
        </div>
        <div class="stat-value tabular">${weeklyProductivity}%</div>
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill progress-fill-success" style="width: ${weeklyProductivity}%"></div>
        </div>
        <div class="stat-meta">
          <span class="tabular">${formatDecimalHours(weeklyLoggedMins)} logged</span>
          <span aria-hidden="true">·</span>
          <span class="tabular">${daysHitGoal}/7 goal days</span>
        </div>
      </article>
    </section>

    ${renderSevenDayStreakCard(state)}

    <div class="dashboard-grid">
      <div class="dashboard-main-col">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Today's Study Timetable</h2>
              <p class="panel-subtitle">${todaySessions.length > 0 ? `${completedTodayBlocks} of ${todaySessions.length} study blocks completed today` : 'Generate a 7-day timetable to organize today'}</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-action="navigate" data-view="planner">
              <span>Full Timetable</span>
              ${icon('chevron-right', 15)}
            </button>
          </div>
          ${
            todaySessions.length === 0
              ? `
                <div class="empty-state compact">
                  <p class="empty-title">No study sessions scheduled for today</p>
                  <p class="empty-desc">Use the Smart Study Planner to build a balanced 7-day schedule from your subjects.</p>
                  <button type="button" class="btn btn-primary btn-sm" data-action="navigate" data-view="planner">Open Study Planner</button>
                </div>
              `
              : `
                <ul class="schedule-list">
                  ${todaySessions
                    .map((session) => {
                      const sub = findSubject(state, session.subjectId);
                      return `
                        <li class="schedule-item ${session.completed ? 'is-completed' : ''}">
                          <button
                            type="button"
                            class="check-toggle ${session.completed ? 'checked' : ''}"
                            data-action="toggle-session"
                            data-id="${escapeHtml(session.id)}"
                            aria-label="Mark ${escapeHtml(session.topic)} as ${session.completed ? 'incomplete' : 'completed'}"
                          >
                            ${session.completed ? icon('check', 13) : ''}
                          </button>
                          <div class="schedule-time tabular">${escapeHtml(session.startTime)}</div>
                          <div class="schedule-info">
                            <div class="schedule-topic">${escapeHtml(session.topic)}</div>
                            <div class="meta-line">
                              ${sub ? `<span class="subject-dot" style="background:${escapeHtml(sub.color)}"></span><span>${escapeHtml(sub.name)}</span><span aria-hidden="true">·</span>` : ''}
                              <span class="tabular">${session.durationMins} min</span>
                            </div>
                          </div>
                          ${
                            !session.completed && sub
                              ? `<button type="button" class="btn btn-ghost btn-sm" data-action="focus-subject" data-subject-id="${escapeHtml(sub.id)}">Focus</button>`
                              : `<span class="status-text ${session.completed ? 'text-success' : 'text-muted'}">${session.completed ? 'Done' : ''}</span>`
                          }
                        </li>
                      `;
                    })
                    .join('')}
                </ul>
              `
          }
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">${chartMode === 'subjects' ? 'Subject Completion Progress' : '7-Day Study Progress'}</h2>
              <p class="panel-subtitle">${
                chartMode === 'subjects'
                  ? 'Live completion percentage across your active courses'
                  : `Actual logged study hours compared against your ${state.settings.dailyGoalHours}h daily target`
              }</p>
            </div>
            <div class="panel-header-controls">
              <div class="segmented-control compact" role="tablist" aria-label="Dashboard chart view">
                <button
                  type="button"
                  role="tab"
                  aria-selected="${chartMode === 'hours'}"
                  class="seg-btn ${chartMode === 'hours' ? 'active' : ''}"
                  data-action="set-dashboard-chart"
                  data-chart-mode="hours"
                >Study Hours</button>
                <button
                  type="button"
                  role="tab"
                  aria-selected="${chartMode === 'subjects'}"
                  class="seg-btn ${chartMode === 'subjects' ? 'active' : ''}"
                  data-action="set-dashboard-chart"
                  data-chart-mode="subjects"
                >By Subject</button>
              </div>
            </div>
          </div>
          ${
            chartMode === 'subjects' && subjects.length === 0
              ? `
                <div class="empty-state compact">
                  <p class="empty-title">No subjects to chart yet</p>
                  <p class="empty-desc">Add your subjects to track per-course progress here.</p>
                </div>
              `
              : `
                <div class="chart-box chart-box-md">
                  <canvas id="dashboardProgressChart" aria-label="Study progress chart"></canvas>
                </div>
              `
          }
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Subject Progress</h2>
              <p class="panel-subtitle">Task and timetable completion across your active courses</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-action="navigate" data-view="subjects">
              <span>Manage Subjects</span>
              ${icon('chevron-right', 15)}
            </button>
          </div>
          ${
            subjectProgress.length === 0
              ? `
                <div class="empty-state compact">
                  <p class="empty-title">No subjects added yet</p>
                  <p class="empty-desc">Create your courses to see progress bars and focus time breakdown.</p>
                  <button type="button" class="btn btn-primary btn-sm" data-action="open-subject-modal">Add Subject</button>
                </div>
              `
              : `
                <ul class="subject-progress-list">
                  ${subjectProgress
                    .map(
                      (item) => `
                        <li class="subject-progress-item">
                          <div class="subject-progress-top">
                            <span class="kv-name">
                              <span class="subject-dot" style="background:${escapeHtml(item.subject.color)}"></span>
                              <span class="font-medium">${escapeHtml(item.subject.name)}</span>
                            </span>
                            <span class="meta-line">
                              <span class="tabular">${item.completedTasks}/${item.totalTasks} tasks</span>
                              <span aria-hidden="true">·</span>
                              <span class="tabular">${formatMinutes(item.totalStudyMins)}</span>
                              <span aria-hidden="true">·</span>
                              <span class="tabular font-semibold text-main">${item.progressPercent}%</span>
                            </span>
                          </div>
                          <div class="progress-track">
                            <div class="progress-fill" style="width:${item.progressPercent}%; background:${escapeHtml(item.subject.color)}"></div>
                          </div>
                        </li>
                      `
                    )
                    .join('')}
                </ul>
              `
          }
        </section>
      </div>

      <div class="dashboard-side-col">
        <section class="panel advisor-panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Smart Study Advisor</h2>
              <p class="panel-subtitle">Rule-based recommendations from your stored exams, tasks, and progress</p>
            </div>
            <span class="panel-icon-accent">${icon('compass', 18)}</span>
          </div>

          ${
            !advice.nextSubject
              ? `
                <div class="empty-state compact">
                  <p class="empty-title">Add subjects to unlock recommendations</p>
                  <p class="empty-desc">Once you add subjects and deadlines, StudySprint calculates what to study next.</p>
                  <button type="button" class="btn btn-primary btn-sm" data-action="open-subject-modal">Add First Subject</button>
                </div>
              `
              : `
                <div class="advisor-block">
                  <div class="advisor-kicker">Recommended Next Subject</div>
                  <div class="advisor-subject-row">
                    <span class="subject-dot subject-dot-lg" style="background:${escapeHtml(advice.nextSubject.subject.color)}"></span>
                    <div>
                      <div class="advisor-subject-name">${escapeHtml(advice.nextSubject.subject.name)}</div>
                      <div class="meta-line">${escapeHtml(advice.nextSubject.reasonText)}</div>
                    </div>
                  </div>
                </div>

                <div class="advisor-divider"></div>

                <div class="advisor-block">
                  <div class="advisor-row-between">
                    <span class="advisor-kicker">Time Available Right Now</span>
                    <div class="segmented-control compact" role="group" aria-label="Available study time">
                      ${[25, 45, 60, 90]
                        .map(
                          (mins) => `
                            <button
                              type="button"
                              class="seg-btn ${availMins === mins ? 'active' : ''}"
                              data-action="set-advisor-minutes"
                              data-minutes="${mins}"
                            >${mins}m</button>
                          `
                        )
                        .join('')}
                    </div>
                  </div>
                  <p class="advisor-copy">${escapeHtml(advice.sessionSuggestion?.summary || '')}</p>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-action="focus-subject"
                    data-subject-id="${escapeHtml(advice.nextSubject.subject.id)}"
                  >
                    ${icon('play', 14)}
                    <span>Start Focusing on ${escapeHtml(advice.nextSubject.subject.name.split(' ')[0])}</span>
                  </button>
                </div>

                ${
                  advice.revisionSuggestion
                    ? `
                      <div class="advisor-divider"></div>
                      <div class="advisor-block">
                        <div class="advisor-kicker">Revision Priority</div>
                        <p class="advisor-copy">${escapeHtml(advice.revisionSuggestion.text)}</p>
                      </div>
                    `
                    : ''
                }

                ${
                  advice.lowProgressSubjects.length > 0
                    ? `
                      <div class="advisor-divider"></div>
                      <div class="advisor-block">
                        <div class="advisor-kicker">Low Progress Watchlist</div>
                        <ul class="compact-kv-list">
                          ${advice.lowProgressSubjects
                            .map(
                              (item) => `
                                <li>
                                  <span class="kv-name">
                                    <span class="subject-dot" style="background:${escapeHtml(item.subject.color)}"></span>
                                    ${escapeHtml(item.subject.name)}
                                  </span>
                                  <span class="tabular text-muted">${item.progressPercent}%</span>
                                </li>
                              `
                            )
                            .join('')}
                        </ul>
                      </div>
                    `
                    : ''
                }
              `
          }
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Upcoming Deadlines</h2>
              <p class="panel-subtitle">Pending tasks sorted by urgency</p>
            </div>
            <div class="panel-header-controls">
              <button type="button" class="btn btn-ghost btn-sm" data-action="open-task-modal">
                ${icon('plus', 14)}
                <span>Add</span>
              </button>
              <button type="button" class="btn btn-ghost btn-sm" data-action="navigate" data-view="tasks">
                <span>All</span>
                ${icon('chevron-right', 15)}
              </button>
            </div>
          </div>
          ${
            deadlines.length === 0
              ? `
                <div class="empty-state compact">
                  <p class="empty-title">All caught up</p>
                  <p class="empty-desc">No pending assignments right now.</p>
                </div>
              `
              : `
                <ul class="deadline-list">
                  ${deadlines
                    .map((task) => {
                      const sub = findSubject(state, task.subjectId);
                      const diff = daysBetween(today, task.dueDate);
                      const dateCls = diff < 0 ? 'text-danger font-semibold' : diff <= 1 ? 'text-warning font-semibold' : 'text-muted';
                      const dateText =
                        diff < 0
                          ? `Overdue ${Math.abs(diff)}d`
                          : formatRelativeDate(task.dueDate);
                      return `
                        <li class="deadline-item">
                          <button
                            type="button"
                            class="check-toggle"
                            data-action="toggle-task"
                            data-id="${escapeHtml(task.id)}"
                            aria-label="Complete ${escapeHtml(task.title)}"
                          ></button>
                          <div class="deadline-body">
                            <div class="deadline-title">${escapeHtml(task.title)}</div>
                            <div class="meta-line">
                              ${sub ? `<span class="subject-dot" style="background:${escapeHtml(sub.color)}"></span><span>${escapeHtml(sub.name)}</span><span aria-hidden="true">·</span>` : ''}
                              <span class="${task.priority === 'High' ? 'text-danger' : 'text-muted'}">${escapeHtml(task.priority)} priority</span>
                            </div>
                          </div>
                          <span class="deadline-date tabular ${dateCls}">${escapeHtml(dateText)}</span>
                        </li>
                      `;
                    })
                    .join('')}
                </ul>
              `
          }
        </section>

        ${
          upcomingExams.length > 0
            ? `
              <section class="panel">
                <div class="panel-header">
                  <div>
                    <h2 class="panel-title">Exam Countdowns</h2>
                    <p class="panel-subtitle">Click an exam to adjust its study plan</p>
                  </div>
                </div>
                <ul class="compact-kv-list">
                  ${upcomingExams
                    .map(
                      ({ subject, daysLeft }) => `
                        <li>
                          <button type="button" class="exam-row-btn" data-action="navigate" data-view="planner">
                            <span class="kv-name">
                              <span class="subject-dot" style="background:${escapeHtml(subject.color)}"></span>
                              <span>${escapeHtml(subject.name)}</span>
                            </span>
                            <span class="meta-line">
                              <span class="tabular text-muted">${escapeHtml(formatRelativeDate(subject.examDate))}</span>
                              <span aria-hidden="true">·</span>
                              <span class="tabular ${daysLeft <= 7 ? 'text-danger font-semibold' : 'text-main font-medium'}">
                                ${daysLeft === 0 ? 'Today' : `${daysLeft}d left`}
                              </span>
                            </span>
                          </button>
                        </li>
                      `
                    )
                    .join('')}
                </ul>
              </section>
            `
            : ''
        }
      </div>
    </div>
  `;
}

/* ==========================================================================
   2. SUBJECT MANAGEMENT VIEW
   ========================================================================== */

export const SUBJECT_TEMPLATES = [
  {
    key: 'cn',
    name: 'Computer Networks',
    color: '#2F80ED',
    difficulty: 'Hard',
    priority: 'High',
    topics: ['TCP/IP & Routing', 'Subnetting', 'HTTP & DNS', 'Network Security'],
    description: 'Layered network protocols, packet switching, and transport reliability.'
  },
  {
    key: 'calc2',
    name: 'Calculus II',
    color: '#7655E8',
    difficulty: 'Hard',
    priority: 'High',
    topics: ['Integration Techniques', 'Power Series', 'Taylor Polynomials', 'Parametric Curves'],
    description: 'Advanced integration, infinite series convergence, and polar geometry.'
  },
  {
    key: 'ml',
    name: 'Machine Learning',
    color: '#4F46E5',
    difficulty: 'Hard',
    priority: 'High',
    topics: ['Linear & Logistic Regression', 'Decision Trees', 'Neural Networks', 'Model Evaluation'],
    description: 'Supervised and unsupervised learning algorithms and statistical evaluation.'
  },
  {
    key: 'physics',
    name: 'Engineering Physics',
    color: '#0EA5A4',
    difficulty: 'Medium',
    priority: 'Medium',
    topics: ['Electromagnetism', 'Optics & Waves', 'Thermodynamics', 'Quantum Basics'],
    description: 'Foundational mechanics, electromagnetism, and wave phenomena.'
  },
  {
    key: 'discrete',
    name: 'Discrete Mathematics',
    color: '#D9822B',
    difficulty: 'Medium',
    priority: 'Medium',
    topics: ['Graph Theory', 'Combinatorics', 'Logic & Proofs', 'Recurrence Relations'],
    description: 'Mathematical foundations for algorithms, logic, and combinatorics.'
  },
  {
    key: 'chem',
    name: 'Organic Chemistry',
    color: '#E45B67',
    difficulty: 'Hard',
    priority: 'Medium',
    topics: ['Functional Groups', 'Reaction Mechanisms', 'Stereochemistry', 'Spectroscopy'],
    description: 'Carbon compounds, synthesis pathways, and molecular structure analysis.'
  }
];

export function renderSubjectsView(state, uiState = {}) {
  const today = getTodayISO();
  const difficultyFilter = uiState.subjectDifficultyFilter || 'all';
  const sortBy = uiState.subjectSort || 'exam';
  const allProgress = computeSubjectProgress(state);
  const existingNames = new Set((state.subjects || []).map((s) => s.name.trim().toLowerCase()));

  const filtered = allProgress
    .filter((item) => (difficultyFilter === 'all' ? true : item.subject.difficulty === difficultyFilter))
    .sort((a, b) => {
      if (sortBy === 'name') return a.subject.name.localeCompare(b.subject.name);
      if (sortBy === 'progress') return a.progressPercent - b.progressPercent;
      // Default: soonest upcoming exam first
      const aDays = a.subject.examDate ? daysBetween(today, a.subject.examDate) : 9999;
      const bDays = b.subject.examDate ? daysBetween(today, b.subject.examDate) : 9999;
      return aDays - bDays;
    });

  return `
    ${renderSampleBanner(state)}

    <section class="page-header-row">
      <div class="page-header-copy">
        <h1 class="page-title">My Subjects</h1>
        <p class="page-subtitle">Add your courses quickly below, pick from popular templates, or open the full form for syllabus topics.</p>
      </div>
      <div class="quick-actions">
        <button type="button" class="btn btn-primary" data-action="open-subject-modal">
          ${icon('plus', 16)}
          <span>Detailed Subject Form</span>
        </button>
      </div>
    </section>

    <section class="panel quick-add-panel" aria-label="Quick add a subject">
      <form id="quickSubjectForm" class="quick-subject-form">
        <div class="form-field quick-name-field">
          <label for="quickSubjectName">Add Your Subject</label>
          <input
            type="text"
            id="quickSubjectName"
            name="name"
            maxlength="80"
            placeholder="e.g., Computer Networks, Calculus II, Biology..."
            required
          />
        </div>
        <div class="form-field">
          <label for="quickSubjectDifficulty">Difficulty</label>
          <select id="quickSubjectDifficulty" name="difficulty">
            <option value="Hard">Hard</option>
            <option value="Medium" selected>Medium</option>
            <option value="Easy">Easy</option>
          </select>
        </div>
        <div class="form-field">
          <label for="quickSubjectPriority">Priority</label>
          <select id="quickSubjectPriority" name="priority">
            <option value="High">High</option>
            <option value="Medium" selected>Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
        <div class="form-field">
          <label for="quickSubjectExam">Exam Date</label>
          <input type="date" id="quickSubjectExam" name="examDate" />
        </div>
        <div class="form-field">
          <label for="quickSubjectColor">Color</label>
          <select id="quickSubjectColor" name="color">
            ${SUBJECT_COLORS.map((c) => `<option value="${c.hex}">${c.name}</option>`).join('')}
          </select>
        </div>
        <div class="quick-submit-wrap">
          <button type="submit" class="btn btn-primary">
            ${icon('plus', 15)}
            <span>Add</span>
          </button>
        </div>
      </form>

      <div class="template-row">
        <span class="template-row-label">Quick starter subjects:</span>
        <div class="template-buttons">
          ${SUBJECT_TEMPLATES.map((tpl) => {
            const added = existingNames.has(tpl.name.toLowerCase());
            return `
              <button
                type="button"
                class="template-btn ${added ? 'is-added' : ''}"
                data-action="add-subject-template"
                data-template="${tpl.key}"
                ${added ? 'disabled' : ''}
              >
                <span class="subject-dot" style="background:${tpl.color}"></span>
                <span>${escapeHtml(tpl.name)}</span>
                <span class="template-btn-state">${added ? 'Added' : '+'}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </section>

    ${
      allProgress.length > 0
        ? `
          <div class="subjects-toolbar">
            <div class="segmented-control" role="tablist" aria-label="Filter subjects by difficulty">
              ${[
                { key: 'all', label: `All (${allProgress.length})` },
                { key: 'Hard', label: 'Hard' },
                { key: 'Medium', label: 'Medium' },
                { key: 'Easy', label: 'Easy' }
              ]
                .map(
                  (tab) => `
                    <button
                      type="button"
                      role="tab"
                      aria-selected="${difficultyFilter === tab.key}"
                      class="seg-btn ${difficultyFilter === tab.key ? 'active' : ''}"
                      data-action="set-subject-filter"
                      data-difficulty="${tab.key}"
                    >${tab.label}</button>
                  `
                )
                .join('')}
            </div>

            <div class="toolbar-right">
              <label for="subjectSortSelect" class="sr-only">Sort subjects</label>
              <select id="subjectSortSelect" class="select-compact">
                <option value="exam" ${sortBy === 'exam' ? 'selected' : ''}>Sort: Exam Soonest</option>
                <option value="progress" ${sortBy === 'progress' ? 'selected' : ''}>Sort: Lowest Progress</option>
                <option value="name" ${sortBy === 'name' ? 'selected' : ''}>Sort: Name (A–Z)</option>
              </select>
            </div>
          </div>
        `
        : ''
    }

    ${
      filtered.length === 0
        ? `
          <section class="panel">
            <div class="empty-state">
              <div class="empty-icon">${icon('book-open', 28)}</div>
              <h2 class="empty-title">${allProgress.length === 0 ? 'No subjects added yet' : 'No subjects match this difficulty'}</h2>
              <p class="empty-desc">${
                allProgress.length === 0
                  ? 'Type a course name in the bar above or tap any starter subject template to get started in seconds.'
                  : 'Switch to All Subjects or add a new subject with this difficulty level.'
              }</p>
            </div>
          </section>
        `
        : `
          <section class="subjects-grid" aria-label="Subjects list">
            ${filtered
              .map((item) => {
                const s = item.subject;
                const examDays = s.examDate ? daysBetween(today, s.examDate) : null;
                const examLabel =
                  examDays === null
                    ? 'No exam date'
                    : examDays < 0
                      ? 'Exam passed'
                      : examDays === 0
                        ? 'Exam today'
                        : `Exam in ${examDays}d`;

                return `
                  <article class="subject-card">
                    <div class="subject-card-top">
                      <div class="subject-title-group">
                        <span class="subject-dot subject-dot-lg" style="background:${escapeHtml(s.color)}"></span>
                        <h2 class="subject-card-title">${escapeHtml(s.name)}</h2>
                      </div>
                      <div class="card-actions">
                        <button type="button" class="icon-btn" data-action="edit-subject" data-id="${escapeHtml(s.id)}" aria-label="Edit ${escapeHtml(s.name)}">
                          ${icon('pencil', 15)}
                        </button>
                        <button type="button" class="icon-btn icon-btn-danger" data-action="delete-subject" data-id="${escapeHtml(s.id)}" aria-label="Delete ${escapeHtml(s.name)}">
                          ${icon('trash-2', 15)}
                        </button>
                      </div>
                    </div>

                    <div class="meta-line">
                      <span>${escapeHtml(s.difficulty)} difficulty</span>
                      <span aria-hidden="true">·</span>
                      <span>${escapeHtml(s.priority)} priority</span>
                      <span aria-hidden="true">·</span>
                      <span class="${examDays !== null && examDays <= 7 && examDays >= 0 ? 'text-danger font-medium' : ''}">${escapeHtml(examLabel)}</span>
                    </div>

                    ${s.description ? `<p class="subject-desc">${escapeHtml(s.description)}</p>` : ''}

                    ${
                      s.topics && s.topics.length > 0
                        ? `<p class="subject-topics"><strong>Topics:</strong> ${escapeHtml(s.topics.join(', '))}</p>`
                        : ''
                    }

                    <div class="subject-progress-block">
                      <div class="subject-progress-header">
                        <span class="text-muted">Overall progress</span>
                        <span class="tabular font-semibold">${item.progressPercent}%</span>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill" style="width:${item.progressPercent}%; background:${escapeHtml(s.color)}"></div>
                      </div>
                      <div class="subject-card-footer">
                        <div class="meta-line">
                          <span class="tabular">${item.completedTasks}/${item.totalTasks} tasks</span>
                          <span aria-hidden="true">·</span>
                          <span class="tabular">${formatMinutes(item.totalStudyMins)}</span>
                        </div>
                        <button type="button" class="btn btn-ghost btn-sm" data-action="focus-subject" data-subject-id="${escapeHtml(s.id)}">
                          ${icon('play', 13)}
                          <span>Focus</span>
                        </button>
                      </div>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </section>
        `
    }
  `;
}

/* ==========================================================================
   3. SMART STUDY PLANNER VIEW
   ========================================================================== */

export function renderPlannerView(state, uiState) {
  const subjects = state.subjects || [];
  const timetable = state.timetable;
  const selectedIds = uiState.plannerSelectedIds || subjects.map((s) => s.id);
  const dailyHours = uiState.plannerDailyHours ?? timetable?.dailyHours ?? state.settings.dailyGoalHours ?? 4;
  const startHour = uiState.plannerStartHour ?? timetable?.startHour ?? 9;
  const blockMinutes = uiState.plannerBlockMinutes ?? timetable?.blockMinutes ?? 50;
  const breakMinutes = uiState.plannerBreakMinutes ?? timetable?.breakMinutes ?? 10;

  // Build 7 day tabs based on existing timetable startDateISO or today
  const baseDate = timetable?.startDateISO || getTodayISO();
  const days = Array.from({ length: 7 }, (_, idx) => {
    const iso = addDaysISO(baseDate, idx);
    const daySessions = (timetable?.sessions || []).filter((s) => s.dateISO === iso);
    const studyCount = daySessions.filter((s) => s.type === 'study').length;
    return { idx, iso, label: formatDayHeader(iso), studyCount, sessions: daySessions };
  });

  const activeDayIdx = Math.min(6, Math.max(0, uiState.plannerDayIdx || 0));
  const activeDay = days[activeDayIdx];

  return `
    ${renderSampleBanner(state)}

    <section class="page-header-row">
      <div class="page-header-copy">
        <h1 class="page-title">Smart Study Planner</h1>
        <p class="page-subtitle">Weighted 7-day scheduling logic that balances exam urgency, subject difficulty, and recovery breaks.</p>
      </div>
      <div class="quick-actions">
        ${
          timetable
            ? `<button type="button" class="btn btn-secondary" data-action="open-session-modal" data-date="${escapeHtml(activeDay.iso)}">
                ${icon('plus', 16)}
                <span>Add Session</span>
              </button>`
            : ''
        }
      </div>
    </section>

    <section class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Configure 7-Day Study Plan</h2>
          <p class="panel-subtitle">Customize your daily hours, start time, block length, and breaks. Edit exam dates or topics directly in the table.</p>
        </div>
      </div>

      ${
        subjects.length === 0
          ? `
            <div class="empty-state compact">
              <p class="empty-title">No subjects available to schedule</p>
              <p class="empty-desc">Add at least one subject first so the planner can allocate study blocks.</p>
              <button type="button" class="btn btn-primary btn-sm" data-action="open-subject-modal">Add Subject</button>
            </div>
          `
          : `
            <form id="plannerConfigForm" class="planner-form">
              <div class="planner-controls-row planner-controls-row-5">
                <div class="form-field">
                  <label for="plannerDailyHours">Daily Study Hours</label>
                  <input type="number" id="plannerDailyHours" name="dailyHours" min="1" max="12" step="0.5" value="${escapeHtml(dailyHours)}" required />
                </div>
                <div class="form-field">
                  <label for="plannerStartHour">Start Time</label>
                  <select id="plannerStartHour" name="startHour">
                    ${Array.from({ length: 17 }, (_, i) => i + 5)
                      .map((h) => {
                        const label = h < 12 ? `${h}:00 AM` : h === 12 ? '12:00 PM' : `${h - 12}:00 PM`;
                        return `<option value="${h}" ${Number(startHour) === h ? 'selected' : ''}>${label}</option>`;
                      })
                      .join('')}
                  </select>
                </div>
                <div class="form-field">
                  <label for="plannerBlockMinutes">Session Length</label>
                  <select id="plannerBlockMinutes" name="blockMinutes">
                    ${[30, 45, 50, 60, 90]
                      .map((m) => `<option value="${m}" ${Number(blockMinutes) === m ? 'selected' : ''}>${m} min</option>`)
                      .join('')}
                  </select>
                </div>
                <div class="form-field">
                  <label for="plannerBreakMinutes">Break Length</label>
                  <select id="plannerBreakMinutes" name="breakMinutes">
                    ${[5, 10, 15, 20]
                      .map((m) => `<option value="${m}" ${Number(breakMinutes) === m ? 'selected' : ''}>${m} min</option>`)
                      .join('')}
                  </select>
                </div>
                <div class="planner-submit-wrap">
                  <button type="submit" class="btn btn-primary">
                    ${icon('refresh-cw', 15)}
                    <span>${timetable ? 'Regenerate Plan' : 'Generate Plan'}</span>
                  </button>
                </div>
              </div>

              <div class="planner-subjects-table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th class="col-check">Include</th>
                      <th>Subject</th>
                      <th>Exam Date</th>
                      <th>Difficulty</th>
                      <th>Priority</th>
                      <th>Topics to Prepare</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${subjects
                      .map((s) => {
                        const checked = selectedIds.includes(s.id);
                        return `
                          <tr>
                            <td class="col-check">
                              <input
                                type="checkbox"
                                class="planner-subject-check"
                                name="subjectIds"
                                value="${escapeHtml(s.id)}"
                                ${checked ? 'checked' : ''}
                                aria-label="Include ${escapeHtml(s.name)}"
                              />
                            </td>
                            <td>
                              <div class="table-subject-cell">
                                <span class="subject-dot" style="background:${escapeHtml(s.color)}"></span>
                                <span class="font-medium">${escapeHtml(s.name)}</span>
                              </div>
                            </td>
                            <td>
                              <input
                                type="date"
                                class="inline-input"
                                data-planner-field="examDate"
                                data-subject-id="${escapeHtml(s.id)}"
                                value="${escapeHtml(s.examDate || '')}"
                                aria-label="Exam date for ${escapeHtml(s.name)}"
                              />
                            </td>
                            <td>
                              <select
                                class="inline-select"
                                data-planner-field="difficulty"
                                data-subject-id="${escapeHtml(s.id)}"
                                aria-label="Difficulty for ${escapeHtml(s.name)}"
                              >
                                ${['Easy', 'Medium', 'Hard']
                                  .map((d) => `<option value="${d}" ${s.difficulty === d ? 'selected' : ''}>${d}</option>`)
                                  .join('')}
                              </select>
                            </td>
                            <td>
                              <select
                                class="inline-select"
                                data-planner-field="priority"
                                data-subject-id="${escapeHtml(s.id)}"
                                aria-label="Priority for ${escapeHtml(s.name)}"
                              >
                                ${['Low', 'Medium', 'High']
                                  .map((p) => `<option value="${p}" ${s.priority === p ? 'selected' : ''}>${p}</option>`)
                                  .join('')}
                              </select>
                            </td>
                            <td>
                              <input
                                type="text"
                                class="inline-input inline-input-wide"
                                data-planner-field="topics"
                                data-subject-id="${escapeHtml(s.id)}"
                                value="${escapeHtml((s.topics || []).join(', '))}"
                                placeholder="Topic 1, Topic 2..."
                                aria-label="Topics for ${escapeHtml(s.name)}"
                              />
                            </td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            </form>
          `
      }
    </section>

    ${
      timetable && timetable.sessions.length > 0
        ? `
          <div class="planner-output-grid">
            <section class="panel">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title">7-Day Timetable</h2>
                  <p class="panel-subtitle">Click a day to inspect, complete, edit, or delete sessions</p>
                </div>
              </div>

              <div class="day-tabs" role="tablist" aria-label="Timetable days">
                ${days
                  .map(
                    (d) => `
                      <button
                        type="button"
                        role="tab"
                        aria-selected="${d.idx === activeDayIdx}"
                        class="day-tab ${d.idx === activeDayIdx ? 'active' : ''}"
                        data-action="select-planner-day"
                        data-day-idx="${d.idx}"
                      >
                        <span class="day-tab-date">${escapeHtml(d.label)}</span>
                        <span class="day-tab-count tabular">${d.studyCount} blocks</span>
                      </button>
                    `
                  )
                  .join('')}
              </div>

              ${
                activeDay.sessions.length === 0
                  ? `
                    <div class="empty-state compact">
                      <p class="empty-title">No sessions on ${escapeHtml(activeDay.label)}</p>
                      <p class="empty-desc">Add a custom study session or regenerate your weekly plan.</p>
                      <button type="button" class="btn btn-secondary btn-sm" data-action="open-session-modal" data-date="${escapeHtml(activeDay.iso)}">Add Session</button>
                    </div>
                  `
                  : `
                    <ul class="timetable-list">
                      ${activeDay.sessions
                        .map((session) => {
                          if (session.type === 'break') {
                            return `
                              <li class="timetable-break-row">
                                <span class="tabular text-muted">${escapeHtml(session.startTime)} – ${escapeHtml(session.endTime)}</span>
                                <span class="break-label">${escapeHtml(session.topic)} · ${session.durationMins}m</span>
                              </li>
                            `;
                          }

                          const sub = findSubject(state, session.subjectId);
                          return `
                            <li class="timetable-session-row ${session.completed ? 'is-completed' : ''}">
                              <button
                                type="button"
                                class="check-toggle ${session.completed ? 'checked' : ''}"
                                data-action="toggle-session"
                                data-id="${escapeHtml(session.id)}"
                                aria-label="Toggle session completion"
                              >
                                ${session.completed ? icon('check', 13) : ''}
                              </button>
                              <div class="timetable-time tabular">
                                <span>${escapeHtml(session.startTime)}</span>
                                <span class="text-muted">– ${escapeHtml(session.endTime)}</span>
                              </div>
                              <div class="timetable-content">
                                <div class="timetable-topic">${escapeHtml(session.topic)}</div>
                                <div class="meta-line">
                                  ${sub ? `<span class="subject-dot" style="background:${escapeHtml(sub.color)}"></span><span>${escapeHtml(sub.name)}</span><span aria-hidden="true">·</span>` : ''}
                                  <span class="tabular">${session.durationMins} min</span>
                                  <span aria-hidden="true">·</span>
                                  <span class="${session.completed ? 'text-success' : 'text-muted'}">${session.completed ? 'Completed' : 'Planned'}</span>
                                </div>
                              </div>
                              <div class="card-actions">
                                <button type="button" class="icon-btn" data-action="edit-session" data-id="${escapeHtml(session.id)}" aria-label="Edit session">
                                  ${icon('pencil', 15)}
                                </button>
                                <button type="button" class="icon-btn icon-btn-danger" data-action="delete-session" data-id="${escapeHtml(session.id)}" aria-label="Delete session">
                                  ${icon('trash-2', 15)}
                                </button>
                              </div>
                            </li>
                          `;
                        })
                        .join('')}
                    </ul>
                  `
              }
            </section>

            <section class="panel">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title">Why This Schedule?</h2>
                  <p class="panel-subtitle">Transparent breakdown of how your ${timetable.dailyHours}h/day budget was weighted</p>
                </div>
              </div>
              <ul class="rationale-list">
                ${(timetable.explanations || [])
                  .map(
                    (exp) => `
                      <li class="rationale-item">
                        <div class="rationale-top">
                          <span class="kv-name">
                            <span class="subject-dot" style="background:${escapeHtml(exp.color || '#7655E8')}"></span>
                            <strong>${escapeHtml(exp.subjectName)}</strong>
                          </span>
                          <span class="tabular font-semibold">${formatMinutes(exp.weeklyMinutes)} (${exp.sharePercent}%)</span>
                        </div>
                        <div class="progress-track">
                          <div class="progress-fill" style="width:${exp.sharePercent}%; background:${escapeHtml(exp.color || '#7655E8')}"></div>
                        </div>
                        <p class="rationale-text">${escapeHtml(exp.summary)}</p>
                      </li>
                    `
                  )
                  .join('')}
              </ul>
            </section>
          </div>
        `
        : ''
    }
  `;
}

/* ==========================================================================
   4. TASKS & ASSIGNMENTS VIEW
   ========================================================================== */

export function renderTasksView(state, uiState) {
  const today = getTodayISO();
  const tasks = state.tasks || [];
  const filter = uiState.taskFilter || 'all';
  const subjectFilter = uiState.taskSubjectFilter || 'all';

  const overdueCount = tasks.filter((t) => t.status !== 'completed' && daysBetween(today, t.dueDate) < 0).length;
  const pendingCount = tasks.filter((t) => t.status !== 'completed').length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  const filtered = tasks
    .filter((t) => {
      if (filter === 'pending') return t.status !== 'completed';
      if (filter === 'completed') return t.status === 'completed';
      if (filter === 'high') return t.priority === 'High';
      return true;
    })
    .filter((t) => (subjectFilter === 'all' ? true : t.subjectId === subjectFilter))
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'completed' ? 1 : -1;
      return daysBetween(today, a.dueDate) - daysBetween(today, b.dueDate);
    });

  return `
    ${renderSampleBanner(state)}

    <section class="page-header-row">
      <div class="page-header-copy">
        <h1 class="page-title">Tasks &amp; Assignments</h1>
        <p class="page-subtitle tabular">${pendingCount} pending · ${completedCount} completed${overdueCount > 0 ? ` · ${overdueCount} overdue` : ''}</p>
      </div>
      <div class="quick-actions">
        <button type="button" class="btn btn-primary" data-action="open-task-modal">
          ${icon('plus', 16)}
          <span>Add Task</span>
        </button>
      </div>
    </section>

    <section class="panel">
      <div class="toolbar-row">
        <div class="segmented-control" role="tablist" aria-label="Filter tasks">
          ${[
            { key: 'all', label: `All (${tasks.length})` },
            { key: 'pending', label: `Pending (${pendingCount})` },
            { key: 'completed', label: `Completed (${completedCount})` },
            { key: 'high', label: 'High Priority' }
          ]
            .map(
              (tab) => `
                <button
                  type="button"
                  role="tab"
                  aria-selected="${filter === tab.key}"
                  class="seg-btn ${filter === tab.key ? 'active' : ''}"
                  data-action="set-task-filter"
                  data-filter="${tab.key}"
                >${tab.label}</button>
              `
            )
            .join('')}
        </div>

        <div class="toolbar-right">
          <label for="taskSubjectFilter" class="sr-only">Filter by subject</label>
          <select id="taskSubjectFilter" class="select-compact" data-action="set-task-subject-filter">
            <option value="all" ${subjectFilter === 'all' ? 'selected' : ''}>All Subjects</option>
            ${(state.subjects || [])
              .map(
                (s) =>
                  `<option value="${escapeHtml(s.id)}" ${subjectFilter === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>

      ${
        filtered.length === 0
          ? `
            <div class="empty-state">
              <div class="empty-icon">${icon('check-square', 28)}</div>
              <h2 class="empty-title">${tasks.length === 0 ? 'No tasks yet' : 'No tasks match this filter'}</h2>
              <p class="empty-desc">${
                tasks.length === 0
                  ? 'Add assignments, lab reports, and readings to keep track of every deadline.'
                  : 'Try switching filters or add a new assignment.'
              }</p>
              <button type="button" class="btn btn-primary" data-action="open-task-modal">
                ${icon('plus', 16)}
                <span>Add Task</span>
              </button>
            </div>
          `
          : `
            <ul class="task-list">
              ${filtered
                .map((task) => {
                  const sub = findSubject(state, task.subjectId);
                  const diff = daysBetween(today, task.dueDate);
                  const isOverdue = task.status !== 'completed' && diff < 0;
                  const dueText =
                    task.status === 'completed'
                      ? `Due ${formatRelativeDate(task.dueDate)}`
                      : isOverdue
                        ? `Overdue by ${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'}`
                        : diff === 0
                          ? 'Due today'
                          : `Due ${formatRelativeDate(task.dueDate)}`;

                  const priorityCls =
                    task.priority === 'High'
                      ? 'text-danger'
                      : task.priority === 'Medium'
                        ? 'text-warning'
                        : 'text-muted';

                  return `
                    <li class="task-row ${task.status === 'completed' ? 'is-completed' : ''}">
                      <button
                        type="button"
                        class="check-toggle ${task.status === 'completed' ? 'checked' : ''}"
                        data-action="toggle-task"
                        data-id="${escapeHtml(task.id)}"
                        aria-label="Mark ${escapeHtml(task.title)} as ${task.status === 'completed' ? 'pending' : 'completed'}"
                      >
                        ${task.status === 'completed' ? icon('check', 13) : ''}
                      </button>

                      <div class="task-main">
                        <div class="task-title">${escapeHtml(task.title)}</div>
                        ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ''}
                        <div class="meta-line">
                          ${
                            sub
                              ? `<span class="subject-dot" style="background:${escapeHtml(sub.color)}"></span><span>${escapeHtml(sub.name)}</span><span aria-hidden="true">·</span>`
                              : '<span>General</span><span aria-hidden="true">·</span>'
                          }
                          <span class="${priorityCls} font-medium">${escapeHtml(task.priority)} priority</span>
                          <span aria-hidden="true">·</span>
                          <span class="tabular ${isOverdue ? 'text-danger font-medium' : diff === 0 && task.status !== 'completed' ? 'text-warning font-medium' : ''}">${escapeHtml(dueText)}</span>
                        </div>
                      </div>

                      <div class="card-actions">
                        <button type="button" class="icon-btn" data-action="edit-task" data-id="${escapeHtml(task.id)}" aria-label="Edit ${escapeHtml(task.title)}">
                          ${icon('pencil', 15)}
                        </button>
                        <button type="button" class="icon-btn icon-btn-danger" data-action="delete-task" data-id="${escapeHtml(task.id)}" aria-label="Delete ${escapeHtml(task.title)}">
                          ${icon('trash-2', 15)}
                        </button>
                      </div>
                    </li>
                  `;
                })
                .join('')}
            </ul>
          `
      }
    </section>
  `;
}

/* ==========================================================================
   5. POMODORO FOCUS TIMER VIEW
   ========================================================================== */

export function renderTimerView(state, timerSnapshot) {
  const today = getTodayISO();
  const settings = state.settings;
  const subjects = state.subjects || [];
  const todaySessions = (state.focusSessions || []).filter((f) => f.dateISO === today);
  const todayFocusMins = todaySessions.reduce((sum, f) => sum + (Number(f.durationMins) || 0), 0);
  const totalSessions = (state.focusSessions || []).length;

  const radius = 116;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - timerSnapshot.progress);

  const modeLabels = {
    focus: 'Focus Sprint',
    shortBreak: 'Short Break',
    longBreak: 'Long Break'
  };

  return `
    <section class="page-header-row">
      <div class="page-header-copy">
        <h1 class="page-title">Focus Timer</h1>
        <p class="page-subtitle">Structured Pomodoro sessions with automatic study-hour logging and a gentle completion chime.</p>
      </div>
      <div class="quick-actions">
        <button type="button" class="btn btn-secondary" data-action="toggle-sound">
          ${icon(settings.soundEnabled ? 'volume-2' : 'volume-x', 16)}
          <span>${settings.soundEnabled ? 'Chime On' : 'Chime Muted'}</span>
        </button>
      </div>
    </section>

    <div class="timer-layout">
      <section class="panel timer-stage">
        <div class="segmented-control" role="tablist" aria-label="Timer mode">
          <button type="button" role="tab" aria-selected="${timerSnapshot.mode === 'focus'}" class="seg-btn ${timerSnapshot.mode === 'focus' ? 'active' : ''}" data-action="timer-mode" data-mode="focus">
            Focus (${settings.focusMinutes}m)
          </button>
          <button type="button" role="tab" aria-selected="${timerSnapshot.mode === 'shortBreak'}" class="seg-btn ${timerSnapshot.mode === 'shortBreak' ? 'active' : ''}" data-action="timer-mode" data-mode="shortBreak">
            Short Break (${settings.shortBreakMinutes}m)
          </button>
          <button type="button" role="tab" aria-selected="${timerSnapshot.mode === 'longBreak'}" class="seg-btn ${timerSnapshot.mode === 'longBreak' ? 'active' : ''}" data-action="timer-mode" data-mode="longBreak">
            Long Break (${settings.longBreakMinutes}m)
          </button>
        </div>

        <div class="timer-ring-wrap">
          <svg class="timer-ring" viewBox="0 0 264 264" width="264" height="264" aria-hidden="true">
            <circle class="timer-ring-track" cx="132" cy="132" r="${radius}" />
            <circle
              id="timerProgressArc"
              class="timer-ring-progress ${timerSnapshot.mode !== 'focus' ? 'is-break' : ''}"
              cx="132"
              cy="132"
              r="${radius}"
              stroke-dasharray="${circumference.toFixed(2)}"
              stroke-dashoffset="${strokeDashoffset.toFixed(2)}"
            />
          </svg>
          <div class="timer-center-readout">
            <span id="timerModeLabel" class="timer-mode-label">${modeLabels[timerSnapshot.mode]}</span>
            <div id="timerDisplay" class="timer-countdown tabular">${formatCountdown(timerSnapshot.remainingSeconds)}</div>
            <span class="timer-cycle-hint tabular">Completed today: ${todaySessions.length}</span>
          </div>
        </div>

        <div class="timer-quick-bar" aria-label="Adjust session duration">
          <div class="timer-presets" role="group" aria-label="Quick focus presets">
            ${[15, 25, 45, 60]
              .map(
                (mins) => `
                  <button
                    type="button"
                    class="preset-btn ${timerSnapshot.mode === 'focus' && Math.round(timerSnapshot.totalSeconds / 60) === mins ? 'active' : ''}"
                    data-action="timer-preset"
                    data-minutes="${mins}"
                    ${timerSnapshot.isRunning ? 'disabled' : ''}
                  >${mins}m</button>
                `
              )
              .join('')}
          </div>
          <div class="timer-stepper" role="group" aria-label="Fine tune minutes">
            <button type="button" class="btn btn-ghost btn-sm tabular" data-action="timer-adjust" data-delta="-5" ${timerSnapshot.isRunning ? 'disabled' : ''}>-5m</button>
            <button type="button" class="btn btn-ghost btn-sm tabular" data-action="timer-adjust" data-delta="5" ${timerSnapshot.isRunning ? 'disabled' : ''}>+5m</button>
          </div>
        </div>

        <div class="timer-subject-picker">
          <label for="timerSubjectSelect">Studying Subject</label>
          <select id="timerSubjectSelect" data-action="timer-subject">
            <option value="">General Study Session</option>
            ${subjects
              .map(
                (s) =>
                  `<option value="${escapeHtml(s.id)}" ${timerSnapshot.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
              )
              .join('')}
          </select>
        </div>

        <div class="timer-controls">
          ${
            timerSnapshot.isRunning
              ? `<button type="button" class="btn btn-primary btn-lg" data-action="timer-pause">
                  ${icon('pause', 18)}
                  <span>Pause</span>
                </button>`
              : `<button type="button" class="btn btn-primary btn-lg" data-action="timer-start">
                  ${icon('play', 18)}
                  <span>${timerSnapshot.remainingSeconds < timerSnapshot.totalSeconds ? 'Resume' : 'Start Focus'}</span>
                </button>`
          }
          <button type="button" class="btn btn-secondary btn-lg" data-action="timer-reset">
            ${icon('rotate-ccw', 17)}
            <span>Reset</span>
          </button>
          <button type="button" class="btn btn-ghost btn-lg" data-action="timer-skip">
            <span>Next Phase</span>
            ${icon('arrow-right', 16)}
          </button>
        </div>
      </section>

      <aside class="timer-side">
        <section class="panel">
          <h2 class="panel-title">Session Summary</h2>
          <div class="mini-stats-stack">
            <div class="mini-stat-row">
              <span class="text-muted">Focus sessions today</span>
              <span class="tabular font-semibold">${todaySessions.length}</span>
            </div>
            <div class="mini-stat-row">
              <span class="text-muted">Focus time today</span>
              <span class="tabular font-semibold">${formatMinutes(todayFocusMins)}</span>
            </div>
            <div class="mini-stat-row">
              <span class="text-muted">All-time focus sessions</span>
              <span class="tabular font-semibold">${totalSessions}</span>
            </div>
            <div class="mini-stat-row">
              <span class="text-muted">Active study streak</span>
              <span class="tabular font-semibold">${calculateStudyStreak(state.studyLogs)} days</span>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Recent Focus Log</h2>
          </div>
          ${
            (state.focusSessions || []).length === 0
              ? `
                <div class="empty-state compact">
                  <p class="empty-title">No focus sessions logged yet</p>
                  <p class="empty-desc">Finish a focus block and StudySprint will record it automatically.</p>
                </div>
              `
              : `
                <ul class="compact-kv-list">
                  ${(state.focusSessions || [])
                    .slice()
                    .reverse()
                    .slice(0, 6)
                    .map((sess) => {
                      const sub = findSubject(state, sess.subjectId);
                      return `
                        <li>
                          <span class="kv-name">
                            <span class="subject-dot" style="background:${escapeHtml(sub ? sub.color : '#7655E8')}"></span>
                            <span>${escapeHtml(sub ? sub.name : 'General Study')}</span>
                          </span>
                          <span class="tabular text-muted">${sess.durationMins}m · ${escapeHtml(formatRelativeDate(sess.dateISO))}</span>
                        </li>
                      `;
                    })
                    .join('')}
                </ul>
              `
          }
        </section>
      </aside>
    </div>
  `;
}

/* ==========================================================================
   6. PROGRESS & ANALYTICS VIEW
   ========================================================================== */

export function renderAnalyticsView(state) {
  const today = getTodayISO();
  const last7 = getLastNDays(7);
  const todayMins = Number(state.studyLogs?.[today]) || 0;
  const weeklyMins = last7.reduce((sum, d) => sum + (Number(state.studyLogs?.[d.iso]) || 0), 0);
  const completedTasks = (state.tasks || []).filter((t) => t.status === 'completed').length;
  const totalTasks = (state.tasks || []).length;
  const focusCount = (state.focusSessions || []).length;
  const subjectRows = computeSubjectProgress(state);

  return `
    ${renderSampleBanner(state)}

    <section class="page-header-row">
      <div class="page-header-copy">
        <h1 class="page-title">Progress &amp; Analytics</h1>
        <p class="page-subtitle">All metrics and charts are calculated live from your stored sessions and assignments.</p>
      </div>
    </section>

    <section class="stats-grid">
      <article class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Today's Study Time</span>
          <span class="stat-icon-muted">${icon('clock', 17)}</span>
        </div>
        <div class="stat-value tabular">${formatMinutes(todayMins)}</div>
        <div class="stat-meta">Daily goal: ${state.settings.dailyGoalHours}h</div>
      </article>

      <article class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Weekly Study Time</span>
          <span class="stat-icon-muted">${icon('bar-chart-3', 17)}</span>
        </div>
        <div class="stat-value tabular">${formatDecimalHours(weeklyMins)}</div>
        <div class="stat-meta tabular">Avg ${formatMinutes(Math.round(weeklyMins / 7))}/day</div>
      </article>

      <article class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Completed Assignments</span>
          <span class="stat-icon-muted">${icon('check-square', 17)}</span>
        </div>
        <div class="stat-value tabular">${completedTasks}<span class="stat-value-sub">/${totalTasks}</span></div>
        <div class="stat-meta tabular">${totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0}% completion rate</div>
      </article>

      <article class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Focus Sessions</span>
          <span class="stat-icon-muted">${icon('timer', 17)}</span>
        </div>
        <div class="stat-value tabular">${focusCount}</div>
        <div class="stat-meta tabular">${calculateStudyStreak(state.studyLogs)}-day study streak</div>
      </article>
    </section>

    ${renderSevenDayStreakCard(state)}

    <div class="analytics-grid">
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Weekly Study Trend</h2>
            <p class="panel-subtitle">Logged study hours across the last 7 days</p>
          </div>
        </div>
        <div class="chart-box chart-box-md">
          <canvas id="analyticsWeeklyChart" aria-label="Weekly study trend chart"></canvas>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Assignment Status</h2>
            <p class="panel-subtitle">Completed, on-track, and overdue tasks</p>
          </div>
        </div>
        ${
          totalTasks === 0
            ? `
              <div class="empty-state compact">
                <p class="empty-title">No assignments recorded</p>
                <p class="empty-desc">Add tasks to visualize your assignment completion ratio.</p>
              </div>
            `
            : `
              <div class="chart-box chart-box-md">
                <canvas id="analyticsTaskChart" aria-label="Assignment breakdown chart"></canvas>
              </div>
            `
        }
      </section>
    </div>

    <section class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Subject-Wise Progress</h2>
          <p class="panel-subtitle">Combined progress from completed assignments, timetable sessions, and logged focus blocks</p>
        </div>
      </div>

      ${
        subjectRows.length === 0
          ? `
            <div class="empty-state compact">
              <p class="empty-title">No subjects tracked yet</p>
              <p class="empty-desc">Add subjects to compare study time and completion across your courses.</p>
              <button type="button" class="btn btn-primary btn-sm" data-action="open-subject-modal">Add Subject</button>
            </div>
          `
          : `
            <div class="subject-analytics-split">
              <div class="chart-box chart-box-subject">
                <canvas id="analyticsSubjectChart" aria-label="Subject progress bar chart"></canvas>
              </div>
              <div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th class="num-col">Tasks Done</th>
                      <th class="num-col">Study Logged</th>
                      <th class="num-col">Progress</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${subjectRows
                      .map(
                        (r) => `
                          <tr>
                            <td>
                              <div class="table-subject-cell">
                                <span class="subject-dot" style="background:${escapeHtml(r.subject.color)}"></span>
                                <span>${escapeHtml(r.subject.name)}</span>
                              </div>
                            </td>
                            <td class="num-col tabular">${r.completedTasks}/${r.totalTasks}</td>
                            <td class="num-col tabular">${formatMinutes(r.totalStudyMins)}</td>
                            <td class="num-col tabular font-semibold">${r.progressPercent}%</td>
                          </tr>
                        `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `
      }
    </section>
  `;
}

/* ==========================================================================
   7. SETTINGS VIEW
   ========================================================================== */

export function renderSettingsView(state) {
  const s = state.settings;
  return `
    <section class="page-header-row">
      <div class="page-header-copy">
        <h1 class="page-title">Settings</h1>
        <p class="page-subtitle">Customize your profile, theme, study goals, Pomodoro durations, and local backups.</p>
      </div>
    </section>

    <div class="settings-grid">
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Profile &amp; Study Preferences</h2>
            <p class="panel-subtitle">Saved automatically in your browser's LocalStorage</p>
          </div>
        </div>

        <form id="settingsForm" class="settings-form">
          <div class="form-field">
            <label for="settingDisplayName">Display Name</label>
            <input type="text" id="settingDisplayName" name="displayName" maxlength="60" value="${escapeHtml(s.displayName)}" required />
          </div>

          <div class="form-field">
            <label>Appearance Theme</label>
            <div class="segmented-control" role="group" aria-label="Theme selection">
              <button type="button" class="seg-btn ${s.theme === 'light' ? 'active' : ''}" data-action="set-theme" data-theme="light">
                ${icon('sun', 15)}
                <span>Light</span>
              </button>
              <button type="button" class="seg-btn ${s.theme === 'dark' ? 'active' : ''}" data-action="set-theme" data-theme="dark">
                ${icon('moon', 15)}
                <span>Dark</span>
              </button>
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-field">
              <label for="settingDailyGoal">Daily Study Goal (hours)</label>
              <input type="number" id="settingDailyGoal" name="dailyGoalHours" min="0.5" max="14" step="0.5" value="${escapeHtml(s.dailyGoalHours)}" required />
            </div>
            <div class="form-field">
              <label for="settingFocusMins">Focus Duration (minutes)</label>
              <input type="number" id="settingFocusMins" name="focusMinutes" min="5" max="90" step="1" value="${escapeHtml(s.focusMinutes)}" required />
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-field">
              <label for="settingShortBreak">Short Break (minutes)</label>
              <input type="number" id="settingShortBreak" name="shortBreakMinutes" min="1" max="30" step="1" value="${escapeHtml(s.shortBreakMinutes)}" required />
            </div>
            <div class="form-field">
              <label for="settingLongBreak">Long Break (minutes)</label>
              <input type="number" id="settingLongBreak" name="longBreakMinutes" min="5" max="45" step="1" value="${escapeHtml(s.longBreakMinutes)}" required />
            </div>
          </div>

          <label class="checkbox-row">
            <input type="checkbox" name="soundEnabled" ${s.soundEnabled ? 'checked' : ''} />
            <span>Play gentle completion chime when Pomodoro timer finishes</span>
          </label>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary">Save Preferences</button>
          </div>
        </form>
      </section>

      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Backup &amp; Data Management</h2>
            <p class="panel-subtitle">All StudySprint data stays private on your device</p>
          </div>
        </div>

        <div class="data-actions-list">
          <div class="data-action-item">
            <div>
              <div class="data-action-title">Export Study Data (JSON)</div>
              <p class="data-action-desc">Download all subjects, tasks, timetable, and study logs as a portable backup file.</p>
            </div>
            <button type="button" class="btn btn-secondary" data-action="export-json">
              ${icon('download', 15)}
              <span>Export</span>
            </button>
          </div>

          <div class="data-action-item">
            <div>
              <div class="data-action-title">Import Backup (JSON)</div>
              <p class="data-action-desc">Restore a previously exported StudySprint JSON file.</p>
            </div>
            <label class="btn btn-secondary file-btn">
              ${icon('upload', 15)}
              <span>Import</span>
              <input type="file" id="importJsonInput" accept="application/json,.json" hidden />
            </label>
          </div>

          <div class="data-action-item">
            <div>
              <div class="data-action-title">Load Demo Sample Data</div>
              <p class="data-action-desc">Populate 5 example subjects, 5 assignments, and a sample 7-day timetable for live demos.</p>
            </div>
            <button type="button" class="btn btn-secondary" data-action="load-sample-data">
              <span>Load Demo</span>
            </button>
          </div>

          <div class="data-action-item">
            <div>
              <div class="data-action-title text-danger">Clear All Application Data</div>
              <p class="data-action-desc">Permanently remove all subjects, assignments, schedules, and study history from this browser.</p>
            </div>
            <button type="button" class="btn btn-danger" data-action="clear-all-data">
              ${icon('trash-2', 15)}
              <span>Clear Data</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  `;
}

/* ==========================================================================
   MODALS, NOTIFICATIONS & SEARCH DROPDOWN
   ========================================================================== */

export function renderSubjectModal(subject = null) {
  const isEdit = Boolean(subject);
  const activeColor = subject?.color || SUBJECT_COLORS[0].hex;
  return `
    <div class="modal-header">
      <h2 class="modal-title">${isEdit ? 'Edit Subject' : 'Add New Subject'}</h2>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close dialog">${icon('x', 18)}</button>
    </div>
    <form id="subjectForm" class="modal-form">
      <input type="hidden" name="id" value="${escapeHtml(subject?.id || '')}" />

      <div class="form-field">
        <label for="subjectName">Subject Name</label>
        <input type="text" id="subjectName" name="name" maxlength="80" placeholder="e.g., Data Structures & Algorithms" value="${escapeHtml(subject?.name || '')}" required />
      </div>

      <div class="form-field">
        <label>Subject Color</label>
        <div class="color-swatches" role="radiogroup" aria-label="Choose subject color">
          ${SUBJECT_COLORS.map(
            (c) => `
              <label class="color-swatch-label" title="${c.name}">
                <input type="radio" name="color" value="${c.hex}" ${activeColor === c.hex ? 'checked' : ''} />
                <span class="color-swatch-circle" style="background:${c.hex}"></span>
              </label>
            `
          ).join('')}
        </div>
      </div>

      <div class="form-row-2">
        <div class="form-field">
          <label for="subjectDifficulty">Difficulty Level</label>
          <select id="subjectDifficulty" name="difficulty">
            ${['Easy', 'Medium', 'Hard']
              .map((d) => `<option value="${d}" ${(subject?.difficulty || 'Medium') === d ? 'selected' : ''}>${d}</option>`)
              .join('')}
          </select>
        </div>
        <div class="form-field">
          <label for="subjectPriority">Study Priority</label>
          <select id="subjectPriority" name="priority">
            ${['Low', 'Medium', 'High']
              .map((p) => `<option value="${p}" ${(subject?.priority || 'Medium') === p ? 'selected' : ''}>${p}</option>`)
              .join('')}
          </select>
        </div>
      </div>

      <div class="form-field">
        <label for="subjectExamDate">Upcoming Examination Date (optional)</label>
        <input type="date" id="subjectExamDate" name="examDate" value="${escapeHtml(subject?.examDate || '')}" />
      </div>

      <div class="form-field">
        <label for="subjectTopics">Topics to Prepare (comma separated, optional)</label>
        <input type="text" id="subjectTopics" name="topics" placeholder="e.g., Graphs, Dynamic Programming, Heaps" value="${escapeHtml((subject?.topics || []).join(', '))}" />
      </div>

      <div class="form-field">
        <label for="subjectDescription">Description (optional)</label>
        <textarea id="subjectDescription" name="description" rows="2" maxlength="300" placeholder="Key syllabus goals or instructor notes...">${escapeHtml(subject?.description || '')}</textarea>
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Subject'}</button>
      </div>
    </form>
  `;
}

export function renderTaskModal(state, task = null) {
  const isEdit = Boolean(task);
  const subjects = state.subjects || [];
  return `
    <div class="modal-header">
      <h2 class="modal-title">${isEdit ? 'Edit Task' : 'Add Task or Assignment'}</h2>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close dialog">${icon('x', 18)}</button>
    </div>
    <form id="taskForm" class="modal-form">
      <input type="hidden" name="id" value="${escapeHtml(task?.id || '')}" />

      <div class="form-field">
        <label for="taskTitle">Task Title</label>
        <input type="text" id="taskTitle" name="title" maxlength="120" placeholder="e.g., Complete Lab Assignment 3" value="${escapeHtml(task?.title || '')}" required />
      </div>

      <div class="form-row-2">
        <div class="form-field">
          <label for="taskSubject">Subject</label>
          <select id="taskSubject" name="subjectId">
            <option value="">General (No Subject)</option>
            ${subjects
              .map(
                (s) =>
                  `<option value="${escapeHtml(s.id)}" ${task?.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="form-field">
          <label for="taskDueDate">Deadline</label>
          <input type="date" id="taskDueDate" name="dueDate" value="${escapeHtml(task?.dueDate || addDaysISO(getTodayISO(), 2))}" required />
        </div>
      </div>

      <div class="form-row-2">
        <div class="form-field">
          <label for="taskPriority">Priority</label>
          <select id="taskPriority" name="priority">
            ${['High', 'Medium', 'Low']
              .map((p) => `<option value="${p}" ${(task?.priority || 'Medium') === p ? 'selected' : ''}>${p}</option>`)
              .join('')}
          </select>
        </div>
        <div class="form-field">
          <label for="taskStatus">Status</label>
          <select id="taskStatus" name="status">
            <option value="pending" ${(task?.status || 'pending') === 'pending' ? 'selected' : ''}>Pending</option>
            <option value="completed" ${task?.status === 'completed' ? 'selected' : ''}>Completed</option>
          </select>
        </div>
      </div>

      <div class="form-field">
        <label for="taskDescription">Description (optional)</label>
        <textarea id="taskDescription" name="description" rows="3" maxlength="400" placeholder="Deliverables, rubric notes, or submission details...">${escapeHtml(task?.description || '')}</textarea>
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Create Task'}</button>
      </div>
    </form>
  `;
}

export function renderSessionModal(state, session = null, defaultDateISO = getTodayISO()) {
  const isEdit = Boolean(session);
  const subjects = state.subjects || [];
  const startMins = session?.startMins ?? 540;
  const hh = String(Math.floor(startMins / 60)).padStart(2, '0');
  const mm = String(startMins % 60).padStart(2, '0');

  return `
    <div class="modal-header">
      <h2 class="modal-title">${isEdit ? 'Edit Study Session' : 'Add Study Session'}</h2>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close dialog">${icon('x', 18)}</button>
    </div>
    <form id="sessionForm" class="modal-form">
      <input type="hidden" name="id" value="${escapeHtml(session?.id || '')}" />

      <div class="form-field">
        <label for="sessionSubject">Subject</label>
        <select id="sessionSubject" name="subjectId" required>
          ${subjects
            .map(
              (s) =>
                `<option value="${escapeHtml(s.id)}" ${session?.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
            )
            .join('')}
        </select>
      </div>

      <div class="form-field">
        <label for="sessionTopic">Topic / Goal</label>
        <input type="text" id="sessionTopic" name="topic" maxlength="140" placeholder="e.g., Practice dynamic programming problems" value="${escapeHtml(session?.topic || '')}" required />
      </div>

      <div class="form-row-3">
        <div class="form-field">
          <label for="sessionDate">Date</label>
          <input type="date" id="sessionDate" name="dateISO" value="${escapeHtml(session?.dateISO || defaultDateISO)}" required />
        </div>
        <div class="form-field">
          <label for="sessionStart">Start Time</label>
          <input type="time" id="sessionStart" name="startClock" value="${hh}:${mm}" required />
        </div>
        <div class="form-field">
          <label for="sessionDuration">Minutes</label>
          <input type="number" id="sessionDuration" name="durationMins" min="15" max="180" step="5" value="${escapeHtml(session?.durationMins || 50)}" required />
        </div>
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Save Session' : 'Add Session'}</button>
      </div>
    </form>
  `;
}

export function renderNotificationsDropdown(state) {
  const today = getTodayISO();
  const alerts = [];

  (state.tasks || [])
    .filter((t) => t.status !== 'completed')
    .forEach((task) => {
      const diff = daysBetween(today, task.dueDate);
      if (diff <= 3) {
        alerts.push({
          kind: diff < 0 ? 'danger' : 'warning',
          title: task.title,
          meta:
            diff < 0
              ? `Task overdue by ${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'}`
              : diff === 0
                ? 'Task due today'
                : `Task due in ${diff} day${diff === 1 ? '' : 's'}`,
          view: 'tasks'
        });
      }
    });

  (state.subjects || []).forEach((sub) => {
    if (!sub.examDate) return;
    const diff = daysBetween(today, sub.examDate);
    if (diff >= 0 && diff <= 7) {
      alerts.push({
        kind: diff <= 2 ? 'danger' : 'warning',
        title: `${sub.name} Exam`,
        meta: diff === 0 ? 'Examination is today' : `Exam in ${diff} day${diff === 1 ? '' : 's'}`,
        view: 'planner'
      });
    }
  });

  if (alerts.length === 0) {
    return `
      <div class="popover-header">Notifications</div>
      <div class="popover-empty">You have no urgent deadlines or exams in the next few days.</div>
    `;
  }

  return `
    <div class="popover-header">Deadline Alerts (${alerts.length})</div>
    <ul class="popover-list">
      ${alerts
        .slice(0, 6)
        .map(
          (a) => `
            <li>
              <button type="button" class="popover-item" data-action="navigate" data-view="${a.view}">
                <span class="popover-item-title">${escapeHtml(a.title)}</span>
                <span class="popover-item-meta ${a.kind === 'danger' ? 'text-danger' : 'text-warning'}">${escapeHtml(a.meta)}</span>
              </button>
            </li>
          `
        )
        .join('')}
    </ul>
  `;
}

export function renderSearchDropdown(state, query) {
  const q = query.trim().toLowerCase();
  if (!q) return '';

  const matchedSubjects = (state.subjects || [])
    .filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q) ||
        (s.topics || []).some((t) => t.toLowerCase().includes(q))
    )
    .slice(0, 4);

  const matchedTasks = (state.tasks || [])
    .filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q)
    )
    .slice(0, 5);

  if (matchedSubjects.length === 0 && matchedTasks.length === 0) {
    return `<div class="popover-empty">No subjects or tasks matching "${escapeHtml(query)}"</div>`;
  }

  return `
    ${
      matchedSubjects.length > 0
        ? `
          <div class="popover-header">Subjects</div>
          <ul class="popover-list">
            ${matchedSubjects
              .map(
                (s) => `
                  <li>
                    <button type="button" class="popover-item" data-action="search-jump" data-view="subjects">
                      <span class="kv-name">
                        <span class="subject-dot" style="background:${escapeHtml(s.color)}"></span>
                        <span class="popover-item-title">${escapeHtml(s.name)}</span>
                      </span>
                      <span class="popover-item-meta">${escapeHtml(s.difficulty)} · ${escapeHtml(s.priority)} priority</span>
                    </button>
                  </li>
                `
              )
              .join('')}
          </ul>
        `
        : ''
    }
    ${
      matchedTasks.length > 0
        ? `
          <div class="popover-header">Tasks &amp; Assignments</div>
          <ul class="popover-list">
            ${matchedTasks
              .map(
                (t) => `
                  <li>
                    <button type="button" class="popover-item" data-action="search-jump" data-view="tasks">
                      <span class="popover-item-title">${escapeHtml(t.title)}</span>
                      <span class="popover-item-meta">${escapeHtml(t.priority)} · Due ${escapeHtml(formatRelativeDate(t.dueDate))}</span>
                    </button>
                  </li>
                `
              )
              .join('')}
          </ul>
        `
        : ''
    }
  `;
}
