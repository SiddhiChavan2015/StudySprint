/**
 * charts.js
 * Real data-driven Chart.js visualizations for the Dashboard and Analytics views.
 * Every chart reads exclusively from stored user data and adapts cleanly to light/dark themes.
 */

import Chart from 'chart.js/auto';
import { computeSubjectProgress } from './assistant.js';
import { daysBetween, getLastNDays, getTodayISO } from './utils.js';

const chartInstances = new Map();

/**
 * Destroys an existing Chart.js instance bound to a canvas ID if present.
 * @param {string} canvasId
 */
export function destroyChart(canvasId) {
  const existing = chartInstances.get(canvasId);
  if (existing) {
    existing.destroy();
    chartInstances.delete(canvasId);
  }
}

/**
 * Destroys all active Chart.js instances (used before switching views).
 */
export function destroyAllCharts() {
  for (const instance of chartInstances.values()) {
    instance.destroy();
  }
  chartInstances.clear();
}

/**
 * Reads active theme tokens from CSS custom properties for crisp Light/Dark charts.
 */
function getThemePalette() {
  const styles = window.getComputedStyle(document.documentElement);
  const read = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
  return {
    primary: read('--primary', '#7655E8'),
    secondary: read('--secondary', '#A78BFA'),
    text: read('--text', '#202033'),
    muted: read('--muted', '#72728A'),
    border: read('--border', '#E6E6F0'),
    surface: read('--surface', '#FFFFFF'),
    success: read('--success', '#22A06B'),
    warning: read('--warning', '#F4A340'),
    danger: read('--danger', '#E45B67')
  };
}

/**
 * Dashboard Chart: 7-Day Study Hours vs Daily Study Goal.
 * @param {string} canvasId
 * @param {object} state
 */
export function renderDashboardProgressChart(canvasId, state) {
  destroyChart(canvasId);
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const palette = getThemePalette();
  const days = getLastNDays(7);
  const goalHours = Number(state.settings?.dailyGoalHours) || 4;
  const hoursData = days.map((d) => Number(((Number(state.studyLogs?.[d.iso]) || 0) / 60).toFixed(2)));
  const goalLine = days.map(() => goalHours);

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: days.map((d) => d.weekday),
      datasets: [
        {
          type: 'bar',
          label: 'Hours Studied',
          data: hoursData,
          backgroundColor: days.map((d) =>
            d.iso === getTodayISO() ? palette.primary : `${palette.secondary}AA`
          ),
          hoverBackgroundColor: palette.primary,
          borderRadius: 6,
          maxBarThickness: 32
        },
        {
          type: 'line',
          label: `Daily Goal (${goalHours}h)`,
          data: goalLine,
          borderColor: palette.muted,
          borderDash: [5, 5],
          borderWidth: 1.5,
          pointRadius: 0,
          fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: {
            color: palette.muted,
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            font: { family: "'DM Sans', sans-serif", size: 12 }
          }
        },
        tooltip: {
          backgroundColor: palette.surface,
          titleColor: palette.text,
          bodyColor: palette.text,
          borderColor: palette.border,
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y}h`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: palette.muted, font: { family: "'DM Sans', sans-serif", size: 12 } }
        },
        y: {
          beginAtZero: true,
          suggestedMax: Math.max(goalHours + 1, ...hoursData, 2),
          grid: { color: palette.border },
          ticks: {
            color: palette.muted,
            font: { family: "'JetBrains Mono', monospace", size: 11 },
            callback: (val) => `${val}h`
          }
        }
      }
    }
  });

  chartInstances.set(canvasId, chart);
}

/**
 * Analytics Chart 1: 7-Day Productivity Trend (Line/Area).
 * @param {string} canvasId
 * @param {object} state
 */
export function renderWeeklyTrendChart(canvasId, state) {
  destroyChart(canvasId);
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const palette = getThemePalette();
  const days = getLastNDays(7);
  const data = days.map((d) => Number(((Number(state.studyLogs?.[d.iso]) || 0) / 60).toFixed(2)));

  const chart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: days.map((d) => `${d.weekday} ${d.shortDate.split(' ')[1] || ''}`),
      datasets: [
        {
          label: 'Study Hours',
          data,
          borderColor: palette.primary,
          backgroundColor: `${palette.primary}1F`,
          borderWidth: 2.5,
          fill: true,
          tension: 0.32,
          pointBackgroundColor: palette.surface,
          pointBorderColor: palette.primary,
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: palette.surface,
          titleColor: palette.text,
          bodyColor: palette.text,
          borderColor: palette.border,
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: (ctx) => `Logged: ${ctx.parsed.y}h`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: palette.muted, font: { family: "'DM Sans', sans-serif", size: 12 } }
        },
        y: {
          beginAtZero: true,
          suggestedMax: Math.max(4, ...data),
          grid: { color: palette.border },
          ticks: {
            color: palette.muted,
            font: { family: "'JetBrains Mono', monospace", size: 11 },
            callback: (val) => `${val}h`
          }
        }
      }
    }
  });

  chartInstances.set(canvasId, chart);
}

/**
 * Analytics Chart 2: Task Completion Breakdown (Doughnut).
 * @param {string} canvasId
 * @param {object} state
 */
export function renderTaskBreakdownChart(canvasId, state) {
  destroyChart(canvasId);
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const palette = getThemePalette();
  const today = getTodayISO();
  const tasks = state.tasks || [];

  const completed = tasks.filter((t) => t.status === 'completed').length;
  const overdue = tasks.filter((t) => t.status !== 'completed' && daysBetween(today, t.dueDate) < 0).length;
  const upcoming = tasks.filter((t) => t.status !== 'completed' && daysBetween(today, t.dueDate) >= 0).length;

  const chart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: ['Completed', 'On Track', 'Overdue'],
      datasets: [
        {
          data: [completed, upcoming, overdue],
          backgroundColor: [palette.success, palette.primary, palette.danger],
          borderColor: palette.surface,
          borderWidth: 3,
          hoverOffset: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: palette.text,
            padding: 16,
            usePointStyle: true,
            pointStyleWidth: 10,
            font: { family: "'DM Sans', sans-serif", size: 12 }
          }
        },
        tooltip: {
          backgroundColor: palette.surface,
          titleColor: palette.text,
          bodyColor: palette.text,
          borderColor: palette.border,
          borderWidth: 1,
          padding: 10
        }
      }
    }
  });

  chartInstances.set(canvasId, chart);
}

/**
 * Analytics Chart 3: Subject-Wise Completion Progress (Horizontal Bar).
 * @param {string} canvasId
 * @param {object} state
 */
export function renderSubjectProgressChart(canvasId, state) {
  destroyChart(canvasId);
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const palette = getThemePalette();
  const rows = computeSubjectProgress(state);
  if (rows.length === 0) return;

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: rows.map((r) =>
        r.subject.name.length > 26 ? `${r.subject.name.slice(0, 24)}…` : r.subject.name
      ),
      datasets: [
        {
          label: 'Completion %',
          data: rows.map((r) => r.progressPercent),
          backgroundColor: rows.map((r) => r.subject.color),
          borderRadius: 6,
          maxBarThickness: 24
        }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: palette.surface,
          titleColor: palette.text,
          bodyColor: palette.text,
          borderColor: palette.border,
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: (ctx) => `Progress: ${ctx.parsed.x}%`
          }
        }
      },
      scales: {
        x: {
          beginAtZero: true,
          max: 100,
          grid: { color: palette.border },
          ticks: {
            color: palette.muted,
            font: { family: "'JetBrains Mono', monospace", size: 11 },
            callback: (val) => `${val}%`
          }
        },
        y: {
          grid: { display: false },
          ticks: { color: palette.text, font: { family: "'DM Sans', sans-serif", size: 12 } }
        }
      }
    }
  });

  chartInstances.set(canvasId, chart);
}
