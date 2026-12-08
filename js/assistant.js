/**
 * assistant.js
 * Rule-Based Smart Study Advisor (deterministic JavaScript heuristics).
 *
 * Explicitly transparent: calculates recommendations directly from your stored
 * subjects, exam countdowns, task deadlines, and logged study minutes—never
 * pretending to be an AI model.
 */

import { daysBetween, formatMinutes, formatRelativeDate, getTodayISO } from './utils.js';

const DIFFICULTY_SCORE = { Hard: 30, Medium: 20, Easy: 10 };
const PRIORITY_SCORE = { High: 25, Medium: 15, Low: 5 };

/**
 * Computes subject-wise progress metrics from tasks, timetable sessions, and focus logs.
 * @param {object} state
 * @returns {Array<object>}
 */
export function computeSubjectProgress(state) {
  const subjects = state.subjects || [];
  const tasks = state.tasks || [];
  const sessions = state.timetable?.sessions || [];
  const focusSessions = state.focusSessions || [];

  return subjects.map((subject) => {
    const subTasks = tasks.filter((t) => t.subjectId === subject.id);
    const completedTasks = subTasks.filter((t) => t.status === 'completed').length;

    const subPlanSessions = sessions.filter((s) => s.type === 'study' && s.subjectId === subject.id);
    const completedPlanSessions = subPlanSessions.filter((s) => s.completed).length;

    const loggedFocusMins = focusSessions
      .filter((f) => f.subjectId === subject.id)
      .reduce((sum, f) => sum + (Number(f.durationMins) || 0), 0);

    const completedPlanMins = subPlanSessions
      .filter((s) => s.completed)
      .reduce((sum, s) => sum + (Number(s.durationMins) || 0), 0);

    const totalItems = subTasks.length + subPlanSessions.length;
    const completedItems = completedTasks + completedPlanSessions;

    // Progress percentage derived from real completed tasks & timetable blocks, with credit for focus time
    let progressPercent = 0;
    if (totalItems > 0) {
      progressPercent = Math.round((completedItems / totalItems) * 100);
    } else if (loggedFocusMins > 0) {
      progressPercent = Math.min(100, Math.round((loggedFocusMins / 120) * 100));
    }

    return {
      subject,
      totalTasks: subTasks.length,
      completedTasks,
      pendingTasks: subTasks.length - completedTasks,
      totalPlanSessions: subPlanSessions.length,
      completedPlanSessions,
      totalStudyMins: loggedFocusMins + completedPlanMins,
      progressPercent
    };
  });
}

/**
 * Generates contextual rule-based study recommendations from real stored user data.
 * @param {object} state
 * @param {number} [availableMinutes=45] - Available study window entered by the student
 * @returns {{
 *   nextSubject: object | null,
 *   sessionSuggestion: object | null,
 *   deadlineAlerts: Array<object>,
 *   lowProgressSubjects: Array<object>,
 *   revisionSuggestion: object | null
 * }}
 */
export function generateStudyAdvice(state, availableMinutes = 45) {
  const today = getTodayISO();
  const safeAvail = Math.min(240, Math.max(15, Math.round(Number(availableMinutes) || 45)));
  const subjectProgress = computeSubjectProgress(state);
  const subjectMap = new Map((state.subjects || []).map((s) => [s.id, s]));

  // 1. Identify overdue & upcoming deadlines within 5 days
  const pendingTasks = (state.tasks || []).filter((t) => t.status !== 'completed');
  const deadlineAlerts = pendingTasks
    .map((task) => {
      const daysLeft = daysBetween(today, task.dueDate);
      return {
        task,
        subject: subjectMap.get(task.subjectId) || null,
        daysLeft,
        isOverdue: daysLeft < 0,
        urgencyLabel:
          daysLeft < 0
            ? `Overdue by ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'}`
            : daysLeft === 0
              ? 'Due today'
              : `Due ${formatRelativeDate(task.dueDate)}`
      };
    })
    .filter((item) => item.daysLeft <= 5)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 4);

  // 2. Score each subject to recommend which subject to study next
  let nextSubject = null;
  if (subjectProgress.length > 0) {
    const scored = subjectProgress.map((item) => {
      const s = item.subject;
      let score = (DIFFICULTY_SCORE[s.difficulty] || 20) + (PRIORITY_SCORE[s.priority] || 15);
      const reasons = [];

      // Boost if exam is approaching
      if (s.examDate) {
        const examDays = daysBetween(today, s.examDate);
        if (examDays >= 0 && examDays <= 7) {
          score += 40;
          reasons.push(`exam in ${examDays === 0 ? 'today' : `${examDays}d`}`);
        } else if (examDays > 7 && examDays <= 14) {
          score += 22;
          reasons.push(`exam in ${examDays}d`);
        }
      }

      // Boost for overdue or urgent pending tasks
      const urgentTaskCount = pendingTasks.filter(
        (t) => t.subjectId === s.id && daysBetween(today, t.dueDate) <= 3
      ).length;
      if (urgentTaskCount > 0) {
        score += urgentTaskCount * 24;
        reasons.push(`${urgentTaskCount} urgent task${urgentTaskCount === 1 ? '' : 's'}`);
      }

      // Boost for low completion progress
      if (item.progressPercent < 40) {
        score += 18;
        reasons.push(`${item.progressPercent}% progress`);
      }

      if (reasons.length === 0) {
        reasons.push(`${s.difficulty} difficulty · ${s.priority} priority`);
      }

      return {
        ...item,
        score,
        reasonText: reasons.join(' · ')
      };
    });

    scored.sort((a, b) => b.score - a.score);
    nextSubject = scored[0];
  }

  // 3. Low-progress subjects (< 45% progress)
  const lowProgressSubjects = subjectProgress
    .filter((item) => item.progressPercent < 45)
    .sort((a, b) => a.progressPercent - b.progressPercent)
    .slice(0, 3);

  // 4. Revision suggestion: upcoming exam subject with topics defined
  let revisionSuggestion = null;
  const examCandidates = (state.subjects || [])
    .filter((s) => s.examDate && daysBetween(today, s.examDate) >= 0)
    .sort((a, b) => daysBetween(today, a.examDate) - daysBetween(today, b.examDate));

  if (examCandidates.length > 0) {
    const soonest = examCandidates[0];
    const daysLeft = daysBetween(today, soonest.examDate);
    const topicHint =
      soonest.topics && soonest.topics.length > 0
        ? soonest.topics[0]
        : 'core lecture summaries and past practice questions';
    revisionSuggestion = {
      subject: soonest,
      daysLeft,
      text: `Schedule a targeted revision review for ${soonest.name} (${daysLeft === 0 ? 'exam today' : `${daysLeft} days left`}) focusing on "${topicHint}".`
    };
  }

  // 5. Recommend a concrete study block tailored to the user's available minutes
  let sessionSuggestion = null;
  if (nextSubject) {
    const focusBlock = safeAvail <= 30 ? safeAvail : safeAvail <= 60 ? safeAvail - 5 : 50;
    const breakBlock = safeAvail <= 30 ? 0 : safeAvail <= 60 ? 5 : 10;
    const rounds = safeAvail > 60 ? Math.max(1, Math.floor(safeAvail / (focusBlock + breakBlock))) : 1;
    const topic =
      nextSubject.subject.topics && nextSubject.subject.topics.length > 0
        ? nextSubject.subject.topics[0]
        : 'key concepts & pending assignment work';

    sessionSuggestion = {
      subjectId: nextSubject.subject.id,
      subjectName: nextSubject.subject.name,
      focusMinutes: focusBlock,
      breakMinutes: breakBlock,
      rounds,
      summary:
        rounds > 1
          ? `Run ${rounds} × ${focusBlock}m focus blocks with ${breakBlock}m breaks on ${nextSubject.subject.name} (${topic}).`
          : breakBlock > 0
            ? `Run one ${focusBlock}m focused sprint on ${nextSubject.subject.name} (${topic}), followed by a ${breakBlock}m stretch break.`
            : `Run a quick ${formatMinutes(focusBlock)} active-recall sprint on ${nextSubject.subject.name} (${topic}).`
    };
  }

  return {
    nextSubject,
    sessionSuggestion,
    deadlineAlerts,
    lowProgressSubjects,
    revisionSuggestion
  };
}
