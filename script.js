/**
 * script.js
 * Main StudySprint application controller.
 *
 * Connects LocalStorage state, modular engines (Planner, Advisor, Pomodoro Timer,
 * Chart.js), and interactive workspace views using clean event delegation.
 */

import {
  destroyAllCharts,
  renderDashboardProgressChart,
  renderSubjectProgressChart,
  renderTaskBreakdownChart,
  renderWeeklyTrendChart
} from './js/charts.js';
import { icon } from './js/icons.js';
import { generateStudyPlan } from './js/planner.js';
import {
  createEmptyState,
  createSampleState,
  exportStateToJson,
  loadState,
  parseImportedState,
  saveState
} from './js/storage.js';
import { PomodoroTimer } from './js/timer.js';
import {
  addDaysISO,
  calculateStudyStreak,
  daysBetween,
  escapeHtml,
  formatClockMinutes,
  formatCountdown,
  formatFullDate,
  generateId,
  getInitials,
  getTodayISO,
  validateHexColor
} from './js/utils.js';
import {
  SUBJECT_TEMPLATES,
  renderAnalyticsView,
  renderDashboardView,
  renderNotificationsDropdown,
  renderPlannerView,
  renderSearchDropdown,
  renderSessionModal,
  renderSettingsView,
  renderSubjectModal,
  renderSubjectsView,
  renderTaskModal,
  renderTasksView,
  renderTimerView
} from './js/views.js';

/* ==========================================================================
   Application State & UI State
   ========================================================================== */

let state = loadState();

const uiState = {
  activeView: 'dashboard',
  taskFilter: 'all',
  taskSubjectFilter: 'all',
  subjectDifficultyFilter: 'all',
  subjectSort: 'exam',
  plannerDayIdx: 0,
  plannerSelectedIds: state.subjects.map((s) => s.id),
  plannerDailyHours: state.timetable?.dailyHours ?? state.settings.dailyGoalHours,
  plannerStartHour: state.timetable?.startHour ?? 9,
  plannerBlockMinutes: state.timetable?.blockMinutes ?? 50,
  plannerBreakMinutes: state.timetable?.breakMinutes ?? 10,
  advisorMinutes: 45,
  dashboardChartMode: 'hours',
  pendingConfirmAction: null
};

/* ==========================================================================
   DOM References
   ========================================================================== */

const el = {
  sidebar: document.getElementById('sidebar'),
  mobileBackdrop: document.getElementById('mobileBackdrop'),
  openSidebarBtn: document.getElementById('openSidebarBtn'),
  closeSidebarBtn: document.getElementById('closeSidebarBtn'),
  sidebarNav: document.getElementById('sidebarNav'),
  sidebarStreakText: document.getElementById('sidebarStreakText'),
  sidebarTimerReadout: document.getElementById('sidebarTimerReadout'),
  quickThemeToggle: document.getElementById('quickThemeToggle'),
  topbarGreeting: document.getElementById('topbarGreeting'),
  topbarDate: document.getElementById('topbarDate'),
  topbarClock: document.getElementById('topbarClock'),
  globalSearchInput: document.getElementById('globalSearchInput'),
  searchResultsPopover: document.getElementById('searchResultsPopover'),
  notificationsBtn: document.getElementById('notificationsBtn'),
  notificationsCount: document.getElementById('notificationsCount'),
  notificationsPopover: document.getElementById('notificationsPopover'),
  profileAvatar: document.getElementById('profileAvatar'),
  profileName: document.getElementById('profileName'),
  appView: document.getElementById('appView'),
  modalOverlay: document.getElementById('modalOverlay'),
  modalDialog: document.getElementById('modalDialog'),
  confirmOverlay: document.getElementById('confirmOverlay'),
  confirmTitle: document.getElementById('confirmTitle'),
  confirmMessage: document.getElementById('confirmMessage'),
  confirmProceedBtn: document.getElementById('confirmProceedBtn'),
  toastContainer: document.getElementById('toastContainer')
};

/* ==========================================================================
   Pomodoro Timer Engine Integration
   ========================================================================== */

const pomodoro = new PomodoroTimer({
  getSettings: () => state.settings,
  onTick: (snapshot) => {
    // Update live mini-readout in sidebar while timer is running
    if (snapshot.isRunning) {
      el.sidebarTimerReadout.hidden = false;
      el.sidebarTimerReadout.textContent = formatCountdown(snapshot.remainingSeconds);
    } else {
      el.sidebarTimerReadout.hidden = true;
    }

    // Update countdown smoothly in place when viewing the Focus Timer
    if (uiState.activeView === 'timer') {
      const display = document.getElementById('timerDisplay');
      const arc = document.getElementById('timerProgressArc');
      if (display) {
        display.textContent = formatCountdown(snapshot.remainingSeconds);
      }
      if (arc) {
        const circumference = 2 * Math.PI * 116;
        arc.setAttribute('stroke-dashoffset', (circumference * (1 - snapshot.progress)).toFixed(2));
      }
    }
  },
  onComplete: ({ mode, durationMins, subjectId }) => {
    if (mode === 'focus') {
      const today = getTodayISO();
      state.studyLogs[today] = (Number(state.studyLogs[today]) || 0) + durationMins;
      state.focusSessions.push({
        id: generateId('foc'),
        subjectId: subjectId || null,
        durationMins,
        dateISO: today,
        completedAt: new Date().toISOString()
      });
      commitState();
      showToast(`Focus sprint finished! Logged ${durationMins} minutes to today's study progress.`, 'success');
    } else {
      showToast('Break complete. Ready for your next focus sprint!', 'info');
    }
    renderApp();
  }
});

/* ==========================================================================
   Core Helpers: Persistence, Theme, Shell Sync, Toasts, Modals
   ========================================================================== */

function commitState() {
  saveState(state);
  syncShellChrome();
}

function applyTheme(theme) {
  const safeTheme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', safeTheme);
  if (el.quickThemeToggle) {
    el.quickThemeToggle.innerHTML = icon(safeTheme === 'dark' ? 'sun' : 'moon', 17);
  }
}

function hydrateStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach((node) => {
    const name = node.getAttribute('data-icon');
    const size = node.classList.contains('search-icon') ? 15 : 18;
    node.innerHTML = icon(name, size);
  });
  if (el.openSidebarBtn) el.openSidebarBtn.innerHTML = icon('menu', 20);
  if (el.closeSidebarBtn) el.closeSidebarBtn.innerHTML = icon('x', 19);
  const closeConfirmBtn = el.confirmOverlay?.querySelector('[data-action="close-confirm"]');
  if (closeConfirmBtn) closeConfirmBtn.innerHTML = icon('x', 18);
}

function syncShellChrome() {
  applyTheme(state.settings.theme);

  if (el.topbarGreeting) {
    const hour = new Date().getHours();
    const salutation = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    el.topbarGreeting.textContent = `${salutation}, ${state.settings.displayName}`;
  }
  if (el.topbarDate) {
    el.topbarDate.textContent = formatFullDate(new Date());
  }
  if (el.profileName) {
    el.profileName.textContent = state.settings.displayName;
  }
  if (el.profileAvatar) {
    el.profileAvatar.textContent = getInitials(state.settings.displayName);
  }
  if (el.sidebarStreakText) {
    const streak = calculateStudyStreak(state.studyLogs);
    el.sidebarStreakText.textContent = `${streak}-day streak`;
  }

  // Update real deadline notification count (overdue/due <= 3d tasks + exams <= 7d)
  const today = getTodayISO();
  const urgentTasks = (state.tasks || []).filter(
    (t) => t.status !== 'completed' && daysBetween(today, t.dueDate) <= 3
  ).length;
  const urgentExams = (state.subjects || []).filter((s) => {
    if (!s.examDate) return false;
    const d = daysBetween(today, s.examDate);
    return d >= 0 && d <= 7;
  }).length;
  const totalAlerts = urgentTasks + urgentExams;

  if (el.notificationsCount) {
    if (totalAlerts > 0) {
      el.notificationsCount.hidden = false;
      el.notificationsCount.textContent = totalAlerts > 9 ? '9+' : String(totalAlerts);
    } else {
      el.notificationsCount.hidden = true;
    }
  }

  // Sync sidebar active state
  el.sidebarNav.querySelectorAll('.nav-link').forEach((btn) => {
    const isCurrent = btn.getAttribute('data-view') === uiState.activeView;
    btn.classList.toggle('active', isCurrent);
    btn.setAttribute('aria-current', isCurrent ? 'page' : 'false');
  });
}

function showToast(message, variant = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${variant}`;
  const iconName = variant === 'error' ? 'alert-triangle' : variant === 'info' ? 'info' : 'check';
  toast.innerHTML = `${icon(iconName, 16)}<span>${escapeHtml(message)}</span>`;
  el.toastContainer.appendChild(toast);

  window.setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(6px)';
    toast.style.transition = 'opacity 160ms ease, transform 160ms ease';
    window.setTimeout(() => toast.remove(), 180);
  }, 3200);
}

function openModal(htmlContent) {
  el.modalDialog.innerHTML = htmlContent;
  el.modalOverlay.hidden = false;
  const firstInput = el.modalDialog.querySelector('input:not([type="hidden"]), select, textarea');
  if (firstInput) firstInput.focus();
}

function closeModal() {
  el.modalOverlay.hidden = true;
  el.modalDialog.innerHTML = '';
}

function openConfirm({ title, message, confirmLabel = 'Confirm', onConfirm }) {
  el.confirmTitle.textContent = title;
  el.confirmMessage.textContent = message;
  el.confirmProceedBtn.textContent = confirmLabel;
  uiState.pendingConfirmAction = onConfirm;
  el.confirmOverlay.hidden = false;
  el.confirmProceedBtn.focus();
}

function closeConfirm() {
  el.confirmOverlay.hidden = true;
  uiState.pendingConfirmAction = null;
}

function openMobileSidebar() {
  el.sidebar.classList.add('is-open');
  el.mobileBackdrop.hidden = false;
}

function closeMobileSidebar() {
  el.sidebar.classList.remove('is-open');
  el.mobileBackdrop.hidden = true;
}

function closePopovers() {
  el.notificationsPopover.hidden = true;
  el.notificationsBtn.setAttribute('aria-expanded', 'false');
  el.searchResultsPopover.hidden = true;
}

/* ==========================================================================
   Main View Renderer
   ========================================================================== */

function renderApp() {
  syncShellChrome();
  destroyAllCharts();

  // Keep planner selected IDs synced with existing subjects
  const validIds = new Set(state.subjects.map((s) => s.id));
  uiState.plannerSelectedIds = uiState.plannerSelectedIds.filter((id) => validIds.has(id));
  if (uiState.plannerSelectedIds.length === 0 && state.subjects.length > 0) {
    uiState.plannerSelectedIds = state.subjects.map((s) => s.id);
  }

  let html = '';
  switch (uiState.activeView) {
    case 'dashboard':
      html = renderDashboardView(state, uiState);
      break;
    case 'subjects':
      html = renderSubjectsView(state, uiState);
      break;
    case 'planner':
      html = renderPlannerView(state, uiState);
      break;
    case 'tasks':
      html = renderTasksView(state, uiState);
      break;
    case 'timer':
      html = renderTimerView(state, pomodoro.getSnapshot());
      break;
    case 'analytics':
      html = renderAnalyticsView(state);
      break;
    case 'settings':
      html = renderSettingsView(state);
      break;
    default:
      uiState.activeView = 'dashboard';
      html = renderDashboardView(state, uiState);
  }

  el.appView.innerHTML = html;

  // Mount live Chart.js canvases after DOM paints
  if (uiState.activeView === 'dashboard') {
    if (uiState.dashboardChartMode === 'subjects') {
      if ((state.subjects || []).length > 0) {
        renderSubjectProgressChart('dashboardProgressChart', state);
      }
    } else {
      renderDashboardProgressChart('dashboardProgressChart', state);
    }
  } else if (uiState.activeView === 'analytics') {
    renderWeeklyTrendChart('analyticsWeeklyChart', state);
    if ((state.tasks || []).length > 0) {
      renderTaskBreakdownChart('analyticsTaskChart', state);
    }
    if ((state.subjects || []).length > 0) {
      renderSubjectProgressChart('analyticsSubjectChart', state);
    }
  }
}

function navigateTo(view) {
  const validViews = ['dashboard', 'subjects', 'planner', 'tasks', 'timer', 'analytics', 'settings'];
  if (!validViews.includes(view)) return;
  uiState.activeView = view;
  closeMobileSidebar();
  closePopovers();
  renderApp();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

/* ==========================================================================
   Domain Actions (CRUD, Scheduling, Timer, Import/Export)
   ========================================================================== */

function toggleTaskStatus(taskId) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;
  task.status = task.status === 'completed' ? 'pending' : 'completed';
  commitState();
  renderApp();
  showToast(task.status === 'completed' ? 'Task marked completed.' : 'Task moved back to pending.', 'success');
}

function toggleSessionStatus(sessionId) {
  if (!state.timetable || !Array.isArray(state.timetable.sessions)) return;
  const session = state.timetable.sessions.find((s) => s.id === sessionId);
  if (!session || session.type === 'break') return;

  session.completed = !session.completed;
  const mins = Number(session.durationMins) || 0;
  const dateKey = session.dateISO || getTodayISO();

  if (session.completed) {
    state.studyLogs[dateKey] = (Number(state.studyLogs[dateKey]) || 0) + mins;
    showToast(`Session completed (+${mins}m logged).`, 'success');
  } else {
    const updated = Math.max(0, (Number(state.studyLogs[dateKey]) || 0) - mins);
    if (updated === 0) {
      delete state.studyLogs[dateKey];
    } else {
      state.studyLogs[dateKey] = updated;
    }
    showToast('Session marked incomplete.', 'info');
  }

  commitState();
  renderApp();
}

function handleDeleteSubject(subjectId) {
  const subject = state.subjects.find((s) => s.id === subjectId);
  if (!subject) return;

  openConfirm({
    title: 'Delete Subject',
    message: `Delete "${subject.name}"? Linked tasks will remain as General tasks, and scheduled study blocks for this subject will be removed.`,
    confirmLabel: 'Delete Subject',
    onConfirm: () => {
      state.subjects = state.subjects.filter((s) => s.id !== subjectId);
      state.tasks = state.tasks.map((t) => (t.subjectId === subjectId ? { ...t, subjectId: null } : t));
      if (state.timetable?.sessions) {
        state.timetable.sessions = state.timetable.sessions.filter((s) => s.subjectId !== subjectId);
        state.timetable.explanations = (state.timetable.explanations || []).filter(
          (e) => e.subjectId !== subjectId
        );
      }
      if (pomodoro.subjectId === subjectId) {
        pomodoro.setSubject(null);
      }
      commitState();
      renderApp();
      showToast(`Deleted "${subject.name}".`, 'info');
    }
  });
}

function handleDeleteTask(taskId) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;

  openConfirm({
    title: 'Delete Task',
    message: `Are you sure you want to permanently delete "${task.title}"?`,
    confirmLabel: 'Delete Task',
    onConfirm: () => {
      state.tasks = state.tasks.filter((t) => t.id !== taskId);
      commitState();
      renderApp();
      showToast('Task deleted.', 'info');
    }
  });
}

function handleDeleteSession(sessionId) {
  if (!state.timetable) return;
  const session = state.timetable.sessions.find((s) => s.id === sessionId);
  if (!session) return;

  openConfirm({
    title: 'Delete Study Session',
    message: `Remove "${session.topic}" (${session.startTime}) from your timetable?`,
    confirmLabel: 'Delete Session',
    onConfirm: () => {
      state.timetable.sessions = state.timetable.sessions.filter((s) => s.id !== sessionId);
      commitState();
      renderApp();
      showToast('Study session removed.', 'info');
    }
  });
}

function handleExportJson() {
  const json = exportStateToJson(state);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `studysprint-backup-${getTodayISO()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast('StudySprint backup downloaded as JSON.', 'success');
}

function handleImportJsonFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const result = parseImportedState(String(reader.result || ''));
    if (!result.ok || !result.state) {
      showToast(result.error || 'Import failed.', 'error');
      return;
    }
    state = result.state;
    uiState.plannerSelectedIds = state.subjects.map((s) => s.id);
    commitState();
    pomodoro.syncSettings();
    renderApp();
    showToast('Backup imported successfully!', 'success');
  };
  reader.onerror = () => showToast('Could not read the selected file.', 'error');
  reader.readAsText(file);
}

/* ==========================================================================
   Event Listeners (Clean Delegation)
   ========================================================================== */

document.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');

  // Close popovers if clicking outside them
  if (
    !event.target.closest('.popover') &&
    !event.target.closest('#notificationsBtn') &&
    !event.target.closest('.search-wrap')
  ) {
    closePopovers();
  }

  if (!target) return;
  const action = target.getAttribute('data-action');

  switch (action) {
    case 'navigate': {
      event.preventDefault();
      navigateTo(target.getAttribute('data-view'));
      break;
    }

    case 'search-jump': {
      el.globalSearchInput.value = '';
      closePopovers();
      navigateTo(target.getAttribute('data-view'));
      break;
    }

    case 'toggle-theme': {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      commitState();
      renderApp();
      break;
    }

    case 'set-theme': {
      const nextTheme = target.getAttribute('data-theme');
      if (nextTheme === 'light' || nextTheme === 'dark') {
        state.settings.theme = nextTheme;
        commitState();
        renderApp();
      }
      break;
    }

    case 'open-subject-modal': {
      openModal(renderSubjectModal(null));
      break;
    }

    case 'edit-subject': {
      const id = target.getAttribute('data-id');
      const subject = state.subjects.find((s) => s.id === id);
      if (subject) openModal(renderSubjectModal(subject));
      break;
    }

    case 'delete-subject': {
      handleDeleteSubject(target.getAttribute('data-id'));
      break;
    }

    case 'open-task-modal': {
      openModal(renderTaskModal(state, null));
      break;
    }

    case 'edit-task': {
      const id = target.getAttribute('data-id');
      const task = state.tasks.find((t) => t.id === id);
      if (task) openModal(renderTaskModal(state, task));
      break;
    }

    case 'delete-task': {
      handleDeleteTask(target.getAttribute('data-id'));
      break;
    }

    case 'toggle-task': {
      toggleTaskStatus(target.getAttribute('data-id'));
      break;
    }

    case 'set-task-filter': {
      uiState.taskFilter = target.getAttribute('data-filter') || 'all';
      renderApp();
      break;
    }

    case 'select-planner-day': {
      uiState.plannerDayIdx = Number(target.getAttribute('data-day-idx')) || 0;
      renderApp();
      break;
    }

    case 'toggle-session': {
      toggleSessionStatus(target.getAttribute('data-id'));
      break;
    }

    case 'open-session-modal': {
      if (state.subjects.length === 0) {
        showToast('Add a subject first before creating a study session.', 'info');
        return;
      }
      const dateISO = target.getAttribute('data-date') || getTodayISO();
      openModal(renderSessionModal(state, null, dateISO));
      break;
    }

    case 'edit-session': {
      const id = target.getAttribute('data-id');
      const session = state.timetable?.sessions?.find((s) => s.id === id);
      if (session) openModal(renderSessionModal(state, session, session.dateISO));
      break;
    }

    case 'delete-session': {
      handleDeleteSession(target.getAttribute('data-id'));
      break;
    }

    case 'set-advisor-minutes': {
      uiState.advisorMinutes = Number(target.getAttribute('data-minutes')) || 45;
      renderApp();
      break;
    }

    case 'set-dashboard-chart': {
      const mode = target.getAttribute('data-chart-mode');
      uiState.dashboardChartMode = mode === 'subjects' ? 'subjects' : 'hours';
      renderApp();
      break;
    }

    case 'quick-log-study': {
      const today = getTodayISO();
      const mins = 25;
      const defaultSub = state.subjects[0]?.id || null;
      state.studyLogs[today] = (Number(state.studyLogs[today]) || 0) + mins;
      state.focusSessions.push({
        id: generateId('foc'),
        subjectId: defaultSub,
        durationMins: mins,
        dateISO: today,
        completedAt: new Date().toISOString()
      });
      commitState();
      renderApp();
      showToast(`Logged +${mins}m study progress for today!`, 'success');
      break;
    }

    case 'set-subject-filter': {
      uiState.subjectDifficultyFilter = target.getAttribute('data-difficulty') || 'all';
      renderApp();
      break;
    }

    case 'add-subject-template': {
      const key = target.getAttribute('data-template');
      const tpl = SUBJECT_TEMPLATES.find((t) => t.key === key);
      if (!tpl) return;
      const alreadyExists = state.subjects.some(
        (s) => s.name.trim().toLowerCase() === tpl.name.toLowerCase()
      );
      if (alreadyExists) {
        showToast(`"${tpl.name}" is already in your subjects.`, 'info');
        return;
      }
      const created = {
        id: generateId('sub'),
        name: tpl.name,
        color: tpl.color,
        difficulty: tpl.difficulty,
        priority: tpl.priority,
        examDate: addDaysISO(getTodayISO(), 16),
        topics: [...tpl.topics],
        description: tpl.description
      };
      state.subjects.push(created);
      uiState.plannerSelectedIds.push(created.id);
      commitState();
      renderApp();
      showToast(`Added "${created.name}" to My Subjects.`, 'success');
      break;
    }

    case 'focus-subject': {
      const subjectId = target.getAttribute('data-subject-id');
      pomodoro.setSubject(subjectId);
      pomodoro.setMode('focus');
      navigateTo('timer');
      break;
    }

    case 'timer-mode': {
      pomodoro.setMode(target.getAttribute('data-mode'));
      renderApp();
      break;
    }

    case 'timer-preset': {
      if (pomodoro.isRunning) return;
      const mins = Math.min(90, Math.max(5, Number(target.getAttribute('data-minutes')) || 25));
      state.settings.focusMinutes = mins;
      commitState();
      pomodoro.setMode('focus');
      renderApp();
      showToast(`Focus timer set to ${mins} minutes.`, 'info');
      break;
    }

    case 'timer-adjust': {
      if (pomodoro.isRunning) return;
      const delta = Number(target.getAttribute('data-delta')) || 0;
      pomodoro.adjustMinutes(delta);
      renderApp();
      break;
    }

    case 'timer-skip': {
      pomodoro.skipPhase();
      renderApp();
      showToast('Switched to next timer phase.', 'info');
      break;
    }

    case 'timer-start': {
      pomodoro.start();
      renderApp();
      break;
    }

    case 'timer-pause': {
      pomodoro.pause();
      renderApp();
      break;
    }

    case 'timer-reset': {
      pomodoro.reset();
      renderApp();
      break;
    }

    case 'toggle-sound': {
      state.settings.soundEnabled = !state.settings.soundEnabled;
      commitState();
      renderApp();
      showToast(state.settings.soundEnabled ? 'Completion chime enabled.' : 'Completion chime muted.', 'info');
      break;
    }

    case 'export-json': {
      handleExportJson();
      break;
    }

    case 'clear-sample-data': {
      openConfirm({
        title: 'Clear Sample Data',
        message: 'Remove the demo subjects, assignments, and timetable so you can start with a clean StudySprint workspace?',
        confirmLabel: 'Start Fresh',
        onConfirm: () => {
          state = createEmptyState(state.settings);
          uiState.plannerSelectedIds = [];
          commitState();
          renderApp();
          showToast('Sample data cleared. Ready for your own study plan!', 'success');
        }
      });
      break;
    }

    case 'load-sample-data': {
      openConfirm({
        title: 'Load Demo Sample Data',
        message: 'This replaces current items with 5 example subjects, 5 assignments, and a sample 7-day timetable. Continue?',
        confirmLabel: 'Load Sample Data',
        onConfirm: () => {
          const currentTheme = state.settings.theme;
          state = createSampleState();
          state.settings.theme = currentTheme;
          uiState.plannerSelectedIds = state.subjects.map((s) => s.id);
          uiState.plannerDayIdx = 0;
          commitState();
          pomodoro.syncSettings();
          renderApp();
          showToast('Demo sample data loaded.', 'success');
        }
      });
      break;
    }

    case 'clear-all-data': {
      openConfirm({
        title: 'Clear All Application Data',
        message: 'Permanently delete all subjects, assignments, timetables, and study history stored in this browser? This cannot be undone.',
        confirmLabel: 'Clear Everything',
        onConfirm: () => {
          state = createEmptyState(state.settings);
          uiState.plannerSelectedIds = [];
          pomodoro.reset();
          commitState();
          renderApp();
          showToast('All application data cleared.', 'info');
        }
      });
      break;
    }

    case 'close-modal': {
      closeModal();
      break;
    }

    case 'close-confirm': {
      closeConfirm();
      break;
    }

    default:
      break;
  }
});

// Change handlers (selects, inline planner fields, JSON file import)
document.addEventListener('change', (event) => {
  const target = event.target;

  if (target.id === 'taskSubjectFilter') {
    uiState.taskSubjectFilter = target.value || 'all';
    renderApp();
    return;
  }

  if (target.id === 'subjectSortSelect') {
    uiState.subjectSort = target.value || 'exam';
    renderApp();
    return;
  }

  if (target.id === 'timerSubjectSelect') {
    pomodoro.setSubject(target.value || null);
    return;
  }

  if (target.id === 'importJsonInput') {
    handleImportJsonFile(target.files?.[0]);
    target.value = '';
    return;
  }

  // Inline edits inside the Smart Study Planner subject configuration table
  const plannerField = target.getAttribute?.('data-planner-field');
  if (plannerField) {
    const subjectId = target.getAttribute('data-subject-id');
    const subject = state.subjects.find((s) => s.id === subjectId);
    if (!subject) return;

    if (plannerField === 'examDate') {
      subject.examDate = target.value || '';
    } else if (plannerField === 'difficulty' && ['Easy', 'Medium', 'Hard'].includes(target.value)) {
      subject.difficulty = target.value;
    } else if (plannerField === 'priority' && ['Low', 'Medium', 'High'].includes(target.value)) {
      subject.priority = target.value;
    } else if (plannerField === 'topics') {
      subject.topics = target.value
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 20);
    }
    commitState();
  }
});

// Form submissions (Subject, Task, Session, Planner, Settings)
document.addEventListener('submit', (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;

  if (form.id === 'quickSubjectForm') {
    event.preventDefault();
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    if (!name) {
      showToast('Please enter a subject name.', 'error');
      return;
    }

    const payload = {
      id: generateId('sub'),
      name: name.slice(0, 80),
      color: validateHexColor(String(fd.get('color') || '#7655E8')),
      difficulty: String(fd.get('difficulty') || 'Medium'),
      priority: String(fd.get('priority') || 'Medium'),
      examDate: String(fd.get('examDate') || ''),
      topics: [],
      description: ''
    };

    state.subjects.push(payload);
    uiState.plannerSelectedIds.push(payload.id);
    commitState();
    renderApp();
    showToast(`Added "${payload.name}" to My Subjects.`, 'success');
    const nameInput = document.getElementById('quickSubjectName');
    if (nameInput) nameInput.focus();
    return;
  }

  if (form.id === 'subjectForm') {
    event.preventDefault();
    const fd = new FormData(form);
    const id = String(fd.get('id') || '').trim();
    const name = String(fd.get('name') || '').trim();
    if (!name) {
      showToast('Please enter a subject name.', 'error');
      return;
    }

    const topicsRaw = String(fd.get('topics') || '');
    const payload = {
      id: id || generateId('sub'),
      name: name.slice(0, 80),
      color: validateHexColor(String(fd.get('color') || '#7655E8')),
      difficulty: String(fd.get('difficulty') || 'Medium'),
      priority: String(fd.get('priority') || 'Medium'),
      examDate: String(fd.get('examDate') || ''),
      topics: topicsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 20),
      description: String(fd.get('description') || '').trim().slice(0, 300)
    };

    if (id) {
      state.subjects = state.subjects.map((s) => (s.id === id ? payload : s));
      showToast(`Updated "${payload.name}".`, 'success');
    } else {
      state.subjects.push(payload);
      uiState.plannerSelectedIds.push(payload.id);
      showToast(`Added "${payload.name}".`, 'success');
    }

    commitState();
    closeModal();
    renderApp();
    return;
  }

  if (form.id === 'taskForm') {
    event.preventDefault();
    const fd = new FormData(form);
    const id = String(fd.get('id') || '').trim();
    const title = String(fd.get('title') || '').trim();
    const dueDate = String(fd.get('dueDate') || '').trim();
    if (!title || !dueDate) {
      showToast('Please provide a task title and deadline.', 'error');
      return;
    }

    const existing = id ? state.tasks.find((t) => t.id === id) : null;
    const payload = {
      id: id || generateId('task'),
      title: title.slice(0, 120),
      subjectId: String(fd.get('subjectId') || '') || null,
      dueDate,
      priority: String(fd.get('priority') || 'Medium'),
      status: String(fd.get('status') || 'pending') === 'completed' ? 'completed' : 'pending',
      description: String(fd.get('description') || '').trim().slice(0, 400),
      createdAt: existing?.createdAt || getTodayISO()
    };

    if (id) {
      state.tasks = state.tasks.map((t) => (t.id === id ? payload : t));
      showToast('Task updated.', 'success');
    } else {
      state.tasks.push(payload);
      showToast('Task created.', 'success');
    }

    commitState();
    closeModal();
    renderApp();
    return;
  }

  if (form.id === 'sessionForm') {
    event.preventDefault();
    const fd = new FormData(form);
    const id = String(fd.get('id') || '').trim();
    const subjectId = String(fd.get('subjectId') || '');
    const topic = String(fd.get('topic') || '').trim();
    const dateISO = String(fd.get('dateISO') || getTodayISO());
    const startClock = String(fd.get('startClock') || '09:00');
    const durationMins = Math.min(180, Math.max(15, Number(fd.get('durationMins')) || 50));

    if (!subjectId || !topic) {
      showToast('Select a subject and enter a session topic.', 'error');
      return;
    }

    const [hh, mm] = startClock.split(':').map(Number);
    const startMins = (Number.isFinite(hh) ? hh : 9) * 60 + (Number.isFinite(mm) ? mm : 0);

    if (!state.timetable) {
      state.timetable = {
        generatedAt: new Date().toISOString(),
        dailyHours: state.settings.dailyGoalHours || 4,
        startHour: 9,
        startDateISO: dateISO,
        explanations: [],
        sessions: []
      };
    }

    const existing = id ? state.timetable.sessions.find((s) => s.id === id) : null;
    const payload = {
      id: id || generateId('sess'),
      dayIndex: existing?.dayIndex ?? Math.max(0, daysBetween(state.timetable.startDateISO, dateISO)),
      dateISO,
      startMins,
      startTime: formatClockMinutes(startMins),
      endTime: formatClockMinutes(startMins + durationMins),
      durationMins,
      subjectId,
      topic: topic.slice(0, 140),
      type: 'study',
      completed: existing ? existing.completed : false
    };

    if (id) {
      state.timetable.sessions = state.timetable.sessions.map((s) => (s.id === id ? payload : s));
      showToast('Study session updated.', 'success');
    } else {
      state.timetable.sessions.push(payload);
      showToast('Study session added to timetable.', 'success');
    }

    // Keep sessions sorted chronologically within each day
    state.timetable.sessions.sort((a, b) => {
      if (a.dateISO !== b.dateISO) return a.dateISO.localeCompare(b.dateISO);
      return (a.startMins || 0) - (b.startMins || 0);
    });

    commitState();
    closeModal();
    renderApp();
    return;
  }

  if (form.id === 'plannerConfigForm') {
    event.preventDefault();
    const fd = new FormData(form);
    const selectedIds = fd.getAll('subjectIds').map(String);
    const dailyHours = Math.min(12, Math.max(1, Number(fd.get('dailyHours')) || 4));
    const startHour = Math.min(21, Math.max(5, Number(fd.get('startHour')) || 9));
    const blockMinutes = Math.min(90, Math.max(25, Number(fd.get('blockMinutes')) || 50));
    const breakMinutes = Math.min(25, Math.max(5, Number(fd.get('breakMinutes')) || 10));

    if (selectedIds.length === 0) {
      showToast('Select at least one subject to generate a timetable.', 'error');
      return;
    }

    const chosenSubjects = state.subjects.filter((s) => selectedIds.includes(s.id));
    uiState.plannerSelectedIds = selectedIds;
    uiState.plannerDailyHours = dailyHours;
    uiState.plannerStartHour = startHour;
    uiState.plannerBlockMinutes = blockMinutes;
    uiState.plannerBreakMinutes = breakMinutes;
    uiState.plannerDayIdx = 0;

    state.timetable = generateStudyPlan({
      subjects: chosenSubjects,
      dailyHours,
      startHour,
      blockMinutes,
      breakMinutes,
      startDateISO: getTodayISO()
    });

    commitState();
    renderApp();
    showToast(`Generated a 7-day plan (${dailyHours}h/day · ${blockMinutes}m blocks).`, 'success');
    return;
  }

  if (form.id === 'settingsForm') {
    event.preventDefault();
    const fd = new FormData(form);
    const displayName = String(fd.get('displayName') || '').trim();
    if (!displayName) {
      showToast('Display name cannot be empty.', 'error');
      return;
    }

    state.settings.displayName = displayName.slice(0, 60);
    state.settings.dailyGoalHours = Math.min(14, Math.max(0.5, Number(fd.get('dailyGoalHours')) || 4));
    state.settings.focusMinutes = Math.min(90, Math.max(5, Math.round(Number(fd.get('focusMinutes')) || 25)));
    state.settings.shortBreakMinutes = Math.min(
      30,
      Math.max(1, Math.round(Number(fd.get('shortBreakMinutes')) || 5))
    );
    state.settings.longBreakMinutes = Math.min(
      45,
      Math.max(5, Math.round(Number(fd.get('longBreakMinutes')) || 15))
    );
    state.settings.soundEnabled = fd.get('soundEnabled') === 'on';

    commitState();
    pomodoro.syncSettings();
    renderApp();
    showToast('Preferences saved.', 'success');
  }
});

// Direct shell controls
el.openSidebarBtn?.addEventListener('click', openMobileSidebar);
el.closeSidebarBtn?.addEventListener('click', closeMobileSidebar);
el.mobileBackdrop?.addEventListener('click', closeMobileSidebar);

el.notificationsBtn?.addEventListener('click', () => {
  const isOpen = !el.notificationsPopover.hidden;
  closePopovers();
  if (!isOpen) {
    el.notificationsPopover.innerHTML = renderNotificationsDropdown(state);
    el.notificationsPopover.hidden = false;
    el.notificationsBtn.setAttribute('aria-expanded', 'true');
  }
});

el.globalSearchInput?.addEventListener('input', () => {
  const query = el.globalSearchInput.value.trim();
  if (!query) {
    el.searchResultsPopover.hidden = true;
    return;
  }
  el.searchResultsPopover.innerHTML = renderSearchDropdown(state, query);
  el.searchResultsPopover.hidden = false;
});

el.globalSearchInput?.addEventListener('focus', () => {
  const query = el.globalSearchInput.value.trim();
  if (query) {
    el.searchResultsPopover.innerHTML = renderSearchDropdown(state, query);
    el.searchResultsPopover.hidden = false;
  }
});

el.confirmProceedBtn?.addEventListener('click', () => {
  const fn = uiState.pendingConfirmAction;
  closeConfirm();
  if (typeof fn === 'function') fn();
});

el.modalOverlay?.addEventListener('click', (event) => {
  if (event.target === el.modalOverlay) closeModal();
});

el.confirmOverlay?.addEventListener('click', (event) => {
  if (event.target === el.confirmOverlay) closeConfirm();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeModal();
    closeConfirm();
    closePopovers();
    closeMobileSidebar();
  }
});

/* ==========================================================================
   Live Topbar Clock & Bootstrap Application
   ========================================================================== */

function updateTopbarClock() {
  if (!el.topbarClock) return;
  const now = new Date();
  el.topbarClock.textContent = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

hydrateStaticIcons();
renderApp();
updateTopbarClock();
window.setInterval(updateTopbarClock, 1000);
