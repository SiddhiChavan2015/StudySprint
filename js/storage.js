/**
 * storage.js
 * Persistent LocalStorage state layer with sample data generation,
 * defensive validation for malformed stored data, and JSON import/export.
 */

import { generateStudyPlan } from './planner.js';
import { addDaysISO, generateId, getTodayISO, validateHexColor } from './utils.js';

export const STORAGE_KEY = 'studysprint_app_state_v1';
export const SAMPLE_DATA_VERSION = 2;

const DEFAULT_SETTINGS = {
  displayName: 'Alex Rivera',
  theme: 'light',
  dailyGoalHours: 4,
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  soundEnabled: true
};

/**
 * Creates a clean empty state (used when clearing sample data or resetting).
 * @param {Partial<typeof DEFAULT_SETTINGS>} [preserveSettings]
 */
export function createEmptyState(preserveSettings = {}) {
  return {
    version: 1,
    isSampleData: false,
    settings: {
      ...DEFAULT_SETTINGS,
      ...preserveSettings
    },
    subjects: [],
    tasks: [],
    timetable: null,
    studyLogs: {},
    focusSessions: []
  };
}

/**
 * Generates realistic, clearly marked sample data for first-time demonstrations.
 * Dates are computed dynamically from today so the demo is always current.
 */
export function createSampleState() {
  const today = getTodayISO();

  const subjects = [
    {
      id: 'sub_dsa',
      name: 'Data Structures & Algorithms',
      color: '#7655E8',
      difficulty: 'Hard',
      priority: 'High',
      examDate: addDaysISO(today, 6),
      topics: ['Trees & Graphs', 'Dynamic Programming', 'Shortest Paths', 'Time Complexity'],
      description: 'Core algorithmic problem solving, graph traversal, and complexity proofs.'
    },
    {
      id: 'sub_os',
      name: 'Operating Systems',
      color: '#2F80ED',
      difficulty: 'Hard',
      priority: 'High',
      examDate: addDaysISO(today, 10),
      topics: ['CPU Scheduling', 'Deadlocks & Semaphores', 'Virtual Memory', 'Paging'],
      description: 'Processes, threads, concurrency control, and memory architecture.'
    },
    {
      id: 'sub_linalg',
      name: 'Linear Algebra',
      color: '#0EA5A4',
      difficulty: 'Medium',
      priority: 'Medium',
      examDate: addDaysISO(today, 14),
      topics: ['Eigenvalues & Eigenvectors', 'Matrix Decomposition', 'Vector Spaces', 'Orthogonality'],
      description: 'Matrix transformations, orthogonality, and spectral decompositions.'
    },
    {
      id: 'sub_dbms',
      name: 'Database Management Systems',
      color: '#D9822B',
      difficulty: 'Medium',
      priority: 'Medium',
      examDate: addDaysISO(today, 18),
      topics: ['Normalization (3NF/BCNF)', 'B+ Tree Indexing', 'Transactions & ACID', 'SQL Joins'],
      description: 'Relational design, indexing internals, and transaction isolation.'
    },
    {
      id: 'sub_comm',
      name: 'Technical Communication',
      color: '#22A06B',
      difficulty: 'Easy',
      priority: 'Low',
      examDate: addDaysISO(today, 24),
      topics: ['Research Abstracts', 'Slide Storytelling', 'Citation Standards'],
      description: 'Engineering documentation, concise reports, and demo presentations.'
    }
  ];

  const tasks = [
    {
      id: 'task_1',
      title: 'Implement Dijkstra & A* Graph Lab',
      subjectId: 'sub_dsa',
      dueDate: addDaysISO(today, 1),
      priority: 'High',
      status: 'pending',
      description: 'Complete priority-queue optimization and test against weighted graph edge cases.',
      createdAt: addDaysISO(today, -4)
    },
    {
      id: 'task_2',
      title: 'Process Synchronization Case Study',
      subjectId: 'sub_os',
      dueDate: addDaysISO(today, 3),
      priority: 'High',
      status: 'pending',
      description: 'Compare mutex locks and counting semaphores on producer-consumer buffers.',
      createdAt: addDaysISO(today, -3)
    },
    {
      id: 'task_3',
      title: 'Eigenvalue Problem Set #4',
      subjectId: 'sub_linalg',
      dueDate: addDaysISO(today, 5),
      priority: 'Medium',
      status: 'pending',
      description: 'Solve sections 4.1 through 4.4 and verify diagonalization proofs.',
      createdAt: addDaysISO(today, -2)
    },
    {
      id: 'task_4',
      title: 'ER Diagram & 3NF Schema Normalization',
      subjectId: 'sub_dbms',
      dueDate: addDaysISO(today, -1),
      priority: 'Medium',
      status: 'pending',
      description: 'Decompose university enrollment table into lossless 3NF relations.',
      createdAt: addDaysISO(today, -5)
    },
    {
      id: 'task_5',
      title: 'Draft Capstone Project Abstract',
      subjectId: 'sub_comm',
      dueDate: addDaysISO(today, 2),
      priority: 'Low',
      status: 'completed',
      description: 'Write a 250-word technical overview with problem statement and methodology.',
      createdAt: addDaysISO(today, -5)
    },
    {
      id: 'task_6',
      title: 'Balanced BST & AVL Rotations Quiz Prep',
      subjectId: 'sub_dsa',
      dueDate: addDaysISO(today, -1),
      priority: 'High',
      status: 'completed',
      description: 'Solved 15 rotation trace exercises and verified O(log n) height bounds.',
      createdAt: addDaysISO(today, -6)
    },
    {
      id: 'task_7',
      title: 'CPU Scheduling Gantt Chart Worksheet',
      subjectId: 'sub_os',
      dueDate: addDaysISO(today, -2),
      priority: 'Medium',
      status: 'completed',
      description: 'Calculated turnaround and waiting times for SJF, Round Robin, and MLFQ.',
      createdAt: addDaysISO(today, -6)
    },
    {
      id: 'task_8',
      title: 'Vector Spaces & Basis Proof Sheet',
      subjectId: 'sub_linalg',
      dueDate: addDaysISO(today, -1),
      priority: 'Medium',
      status: 'completed',
      description: 'Completed linear independence and Gram-Schmidt orthogonalization proofs.',
      createdAt: addDaysISO(today, -5)
    }
  ];

  // Generate an authentic 7-day timetable using our real planner engine
  const timetable = generateStudyPlan({
    subjects,
    dailyHours: 4,
    startHour: 9,
    blockMinutes: 50,
    breakMinutes: 10,
    startDateISO: today
  });

  // Mark the first 2 study sessions today completed to show tangible daily progress
  let markedToday = 0;
  for (const sess of timetable.sessions) {
    if (sess.dateISO === today && sess.type === 'study' && markedToday < 2) {
      sess.completed = true;
      markedToday += 1;
    }
  }

  // Full 7-day consecutive study streak (minutes logged per day)
  const studyLogs = {
    [addDaysISO(today, -6)]: 165,
    [addDaysISO(today, -5)]: 195,
    [addDaysISO(today, -4)]: 150,
    [addDaysISO(today, -3)]: 220,
    [addDaysISO(today, -2)]: 185,
    [addDaysISO(today, -1)]: 240,
    [today]: 145
  };

  // Sample completed focus sessions spread across all 7 days and all 5 subjects
  const focusSessions = [
    {
      id: 'foc_1',
      subjectId: 'sub_dsa',
      durationMins: 25,
      dateISO: addDaysISO(today, -6),
      completedAt: `${addDaysISO(today, -6)}T10:00:00.000Z`
    },
    {
      id: 'foc_2',
      subjectId: 'sub_dbms',
      durationMins: 25,
      dateISO: addDaysISO(today, -5),
      completedAt: `${addDaysISO(today, -5)}T14:20:00.000Z`
    },
    {
      id: 'foc_3',
      subjectId: 'sub_os',
      durationMins: 25,
      dateISO: addDaysISO(today, -4),
      completedAt: `${addDaysISO(today, -4)}T11:00:00.000Z`
    },
    {
      id: 'foc_4',
      subjectId: 'sub_linalg',
      durationMins: 25,
      dateISO: addDaysISO(today, -3),
      completedAt: `${addDaysISO(today, -3)}T16:15:00.000Z`
    },
    {
      id: 'foc_5',
      subjectId: 'sub_dsa',
      durationMins: 25,
      dateISO: addDaysISO(today, -2),
      completedAt: `${addDaysISO(today, -2)}T10:30:00.000Z`
    },
    {
      id: 'foc_6',
      subjectId: 'sub_os',
      durationMins: 25,
      dateISO: addDaysISO(today, -2),
      completedAt: `${addDaysISO(today, -2)}T11:10:00.000Z`
    },
    {
      id: 'foc_7',
      subjectId: 'sub_dbms',
      durationMins: 25,
      dateISO: addDaysISO(today, -1),
      completedAt: `${addDaysISO(today, -1)}T09:45:00.000Z`
    },
    {
      id: 'foc_8',
      subjectId: 'sub_comm',
      durationMins: 25,
      dateISO: addDaysISO(today, -1),
      completedAt: `${addDaysISO(today, -1)}T15:20:00.000Z`
    },
    {
      id: 'foc_9',
      subjectId: 'sub_dsa',
      durationMins: 25,
      dateISO: today,
      completedAt: `${today}T09:30:00.000Z`
    },
    {
      id: 'foc_10',
      subjectId: 'sub_os',
      durationMins: 25,
      dateISO: today,
      completedAt: `${today}T10:15:00.000Z`
    }
  ];

  return {
    version: 1,
    sampleVersion: SAMPLE_DATA_VERSION,
    isSampleData: true,
    settings: { ...DEFAULT_SETTINGS },
    subjects,
    tasks,
    timetable,
    studyLogs,
    focusSessions
  };
}

/**
 * Validates and sanitizes parsed state objects so malformed LocalStorage
 * or imported JSON files never break the application.
 * @param {any} raw
 */
export function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') {
    return createEmptyState();
  }

  const rawSettings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const settings = {
    displayName:
      typeof rawSettings.displayName === 'string' && rawSettings.displayName.trim()
        ? rawSettings.displayName.trim().slice(0, 60)
        : DEFAULT_SETTINGS.displayName,
    theme: rawSettings.theme === 'dark' ? 'dark' : 'light',
    dailyGoalHours: Math.min(14, Math.max(0.5, Number(rawSettings.dailyGoalHours) || DEFAULT_SETTINGS.dailyGoalHours)),
    focusMinutes: Math.min(90, Math.max(5, Math.round(Number(rawSettings.focusMinutes) || DEFAULT_SETTINGS.focusMinutes))),
    shortBreakMinutes: Math.min(30, Math.max(1, Math.round(Number(rawSettings.shortBreakMinutes) || DEFAULT_SETTINGS.shortBreakMinutes))),
    longBreakMinutes: Math.min(45, Math.max(5, Math.round(Number(rawSettings.longBreakMinutes) || DEFAULT_SETTINGS.longBreakMinutes))),
    soundEnabled: rawSettings.soundEnabled !== false
  };

  const subjects = Array.isArray(raw.subjects)
    ? raw.subjects
        .filter((s) => s && typeof s === 'object' && typeof s.name === 'string' && s.name.trim())
        .map((s) => ({
          id: typeof s.id === 'string' && s.id.trim() ? s.id : generateId('sub'),
          name: s.name.trim().slice(0, 80),
          color: validateHexColor(s.color),
          difficulty: ['Easy', 'Medium', 'Hard'].includes(s.difficulty) ? s.difficulty : 'Medium',
          priority: ['Low', 'Medium', 'High'].includes(s.priority) ? s.priority : 'Medium',
          examDate: typeof s.examDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.examDate) ? s.examDate : '',
          topics: Array.isArray(s.topics)
            ? s.topics.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
            : [],
          description: typeof s.description === 'string' ? s.description.trim().slice(0, 300) : ''
        }))
    : [];

  const validSubjectIds = new Set(subjects.map((s) => s.id));

  const tasks = Array.isArray(raw.tasks)
    ? raw.tasks
        .filter((t) => t && typeof t === 'object' && typeof t.title === 'string' && t.title.trim())
        .map((t) => ({
          id: typeof t.id === 'string' && t.id.trim() ? t.id : generateId('task'),
          title: t.title.trim().slice(0, 120),
          subjectId: validSubjectIds.has(t.subjectId) ? t.subjectId : null,
          dueDate: typeof t.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate) ? t.dueDate : getTodayISO(),
          priority: ['High', 'Medium', 'Low'].includes(t.priority) ? t.priority : 'Medium',
          status: t.status === 'completed' ? 'completed' : 'pending',
          description: typeof t.description === 'string' ? t.description.trim().slice(0, 400) : '',
          createdAt: typeof t.createdAt === 'string' ? t.createdAt : getTodayISO()
        }))
    : [];

  let timetable = null;
  if (raw.timetable && typeof raw.timetable === 'object' && Array.isArray(raw.timetable.sessions)) {
    timetable = {
      generatedAt: typeof raw.timetable.generatedAt === 'string' ? raw.timetable.generatedAt : new Date().toISOString(),
      dailyHours: Math.min(12, Math.max(1, Number(raw.timetable.dailyHours) || 4)),
      startHour: Math.min(21, Math.max(5, Number(raw.timetable.startHour) || 9)),
      blockMinutes: Math.min(90, Math.max(25, Math.round(Number(raw.timetable.blockMinutes) || 50))),
      breakMinutes: Math.min(25, Math.max(5, Math.round(Number(raw.timetable.breakMinutes) || 10))),
      startDateISO:
        typeof raw.timetable.startDateISO === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.timetable.startDateISO)
          ? raw.timetable.startDateISO
          : getTodayISO(),
      explanations: Array.isArray(raw.timetable.explanations) ? raw.timetable.explanations : [],
      sessions: raw.timetable.sessions
        .filter((s) => s && typeof s === 'object' && typeof s.dateISO === 'string')
        .map((s) => ({
          id: typeof s.id === 'string' && s.id.trim() ? s.id : generateId('sess'),
          dayIndex: Number.isFinite(Number(s.dayIndex)) ? Number(s.dayIndex) : 0,
          dateISO: s.dateISO,
          startMins: Number.isFinite(Number(s.startMins)) ? Number(s.startMins) : 540,
          startTime: typeof s.startTime === 'string' ? s.startTime : '09:00 AM',
          endTime: typeof s.endTime === 'string' ? s.endTime : '09:50 AM',
          durationMins: Math.min(240, Math.max(5, Math.round(Number(s.durationMins) || 50))),
          subjectId: validSubjectIds.has(s.subjectId) ? s.subjectId : null,
          topic: typeof s.topic === 'string' ? s.topic.trim().slice(0, 140) : 'Focused study block',
          type: s.type === 'break' ? 'break' : 'study',
          completed: Boolean(s.completed)
        }))
    };
  }

  const studyLogs = {};
  if (raw.studyLogs && typeof raw.studyLogs === 'object') {
    for (const [dateKey, mins] of Object.entries(raw.studyLogs)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        const numeric = Math.max(0, Math.min(1440, Math.round(Number(mins) || 0)));
        if (numeric > 0) studyLogs[dateKey] = numeric;
      }
    }
  }

  const focusSessions = Array.isArray(raw.focusSessions)
    ? raw.focusSessions
        .filter((f) => f && typeof f === 'object' && typeof f.dateISO === 'string')
        .map((f) => ({
          id: typeof f.id === 'string' ? f.id : generateId('foc'),
          subjectId: validSubjectIds.has(f.subjectId) ? f.subjectId : null,
          durationMins: Math.max(1, Math.min(180, Math.round(Number(f.durationMins) || 25))),
          dateISO: f.dateISO,
          completedAt: typeof f.completedAt === 'string' ? f.completedAt : new Date().toISOString()
        }))
    : [];

  return {
    version: 1,
    sampleVersion: Number(raw.sampleVersion) || 1,
    isSampleData: Boolean(raw.isSampleData),
    settings,
    subjects,
    tasks,
    timetable,
    studyLogs,
    focusSessions
  };
}

/**
 * Loads application state from LocalStorage.
 * Seeds sample data ONLY on first visit (never overwrites user-created non-sample data).
 * Refreshes untouched v1 demo data to v2 cleanly while preserving user settings.
 */
export function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const sample = createSampleState();
      saveState(sample);
      return sample;
    }
    const parsed = JSON.parse(raw);
    const sanitized = sanitizeState(parsed);
    if (sanitized.isSampleData && (sanitized.sampleVersion || 1) < SAMPLE_DATA_VERSION) {
      const upgraded = createSampleState();
      upgraded.settings = { ...upgraded.settings, ...sanitized.settings };
      saveState(upgraded);
      return upgraded;
    }
    return sanitized;
  } catch (error) {
    console.warn('StudySprint detected malformed LocalStorage data and recovered safely.', error);
    const recovered = createEmptyState();
    saveState(recovered);
    return recovered;
  }
}

/**
 * Persists application state to LocalStorage safely.
 * @param {object} state
 * @returns {boolean}
 */
export function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error('Failed to save StudySprint state to LocalStorage:', error);
    return false;
  }
}

/**
 * Serializes state to a formatted JSON string for export.
 * @param {object} state
 * @returns {string}
 */
export function exportStateToJson(state) {
  return JSON.stringify(state, null, 2);
}

/**
 * Parses and validates an imported JSON backup file.
 * @param {string} jsonText
 * @returns {{ ok: boolean, state?: object, error?: string }}
 */
export function parseImportedState(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'File must contain a valid StudySprint JSON object.' };
    }
    if (!Array.isArray(parsed.subjects) && !Array.isArray(parsed.tasks)) {
      return { ok: false, error: 'JSON file does not look like a StudySprint export.' };
    }
    const sanitized = sanitizeState({ ...parsed, isSampleData: false });
    return { ok: true, state: sanitized };
  } catch {
    return { ok: false, error: 'Could not read JSON file. Please check that the file is valid JSON.' };
  }
}
