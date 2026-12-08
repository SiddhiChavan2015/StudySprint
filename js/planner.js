/**
 * planner.js
 * Deterministic 7-day Smart Study Planner engine.
 *
 * Uses transparent weighted JavaScript scheduling logic (no fake AI):
 * 1. Scores each selected subject using difficulty, priority, and exam proximity.
 * 2. Allocates the student's 7-day study budget proportionally across subjects.
 * 3. Breaks each day into manageable 45-60 minute study blocks with 10-minute breaks.
 * 4. Distributes subjects across days so no sessions overlap and variety stays balanced.
 * 5. Produces clear, human-readable explanations for every subject's allotted time.
 */

import {
  addDaysISO,
  daysBetween,
  formatClockMinutes,
  formatMinutes,
  generateId,
  getTodayISO
} from './utils.js';

const DIFFICULTY_WEIGHT = {
  Hard: 3.0,
  Medium: 2.0,
  Easy: 1.2
};

const PRIORITY_WEIGHT = {
  High: 2.4,
  Medium: 1.6,
  Low: 1.0
};

/**
 * Calculates an urgency multiplier based on how many days remain until the exam.
 * Closer exams earn higher study weight.
 * @param {string | undefined} examDate
 * @param {string} todayISO
 * @returns {{ multiplier: number, daysLeft: number | null, label: string }}
 */
export function getExamUrgency(examDate, todayISO = getTodayISO()) {
  if (!examDate) {
    return { multiplier: 1.0, daysLeft: null, label: 'no exam date set' };
  }
  const daysLeft = daysBetween(todayISO, examDate);
  if (daysLeft <= 0) {
    return { multiplier: 2.3, daysLeft, label: daysLeft === 0 ? 'exam is today' : 'exam date passed (catch-up)' };
  }
  if (daysLeft <= 4) {
    return { multiplier: 2.2, daysLeft, label: `exam in ${daysLeft} day${daysLeft === 1 ? '' : 's'}` };
  }
  if (daysLeft <= 8) {
    return { multiplier: 1.85, daysLeft, label: `exam in ${daysLeft} days` };
  }
  if (daysLeft <= 14) {
    return { multiplier: 1.45, daysLeft, label: `exam in ${daysLeft} days` };
  }
  if (daysLeft <= 25) {
    return { multiplier: 1.2, daysLeft, label: `exam in ${daysLeft} days` };
  }
  return { multiplier: 1.0, daysLeft, label: `exam in ${daysLeft} days` };
}

/**
 * Generates a personalized 7-day rolling study timetable from selected subjects.
 * @param {object} config
 * @param {Array<object>} config.subjects - Selected subject objects
 * @param {number} config.dailyHours - Daily study hours available (1 to 12)
 * @param {number} [config.startHour=9] - Hour of day to start study blocks (6 to 20)
 * @param {string} [config.startDateISO=getTodayISO()] - First day of the 7-day plan
 * @returns {{
 *   generatedAt: string,
 *   dailyHours: number,
 *   startHour: number,
 *   startDateISO: string,
 *   explanations: Array<object>,
 *   sessions: Array<object>
 * }}
 */
export function generateStudyPlan({
  subjects,
  dailyHours = 4,
  startHour = 9,
  blockMinutes: requestedBlockMins,
  breakMinutes: requestedBreakMins,
  startDateISO = getTodayISO()
}) {
  const safeDailyHours = Math.min(12, Math.max(1, Number(dailyHours) || 4));
  const safeStartHour = Math.min(21, Math.max(5, Math.round(Number(startHour) || 9)));

  // Choose an optimal or user-selected focus block & break duration
  const dailyStudyMinutes = Math.round(safeDailyHours * 60);
  const autoBlockMins = dailyStudyMinutes <= 90 ? 45 : dailyStudyMinutes <= 240 ? 50 : 60;
  const blockMinutes = Math.min(90, Math.max(25, Math.round(Number(requestedBlockMins) || autoBlockMins)));
  const breakMinutes = Math.min(25, Math.max(5, Math.round(Number(requestedBreakMins) || 10)));

  if (!Array.isArray(subjects) || subjects.length === 0) {
    return {
      generatedAt: new Date().toISOString(),
      dailyHours: safeDailyHours,
      startHour: safeStartHour,
      blockMinutes,
      breakMinutes,
      startDateISO,
      explanations: [],
      sessions: []
    };
  }

  const blocksPerDay = Math.max(1, Math.round(dailyStudyMinutes / blockMinutes));
  const totalWeeklyBlocks = blocksPerDay * 7;

  // Step 1: Score every selected subject transparently
  const scoredSubjects = subjects.map((subject) => {
    const diffScore = DIFFICULTY_WEIGHT[subject.difficulty] || 2.0;
    const prioScore = PRIORITY_WEIGHT[subject.priority] || 1.6;
    const urgency = getExamUrgency(subject.examDate, startDateISO);
    const totalWeight = Number((diffScore * 0.45 + prioScore * 0.35) * urgency.multiplier);

    const topics = Array.isArray(subject.topics)
      ? subject.topics.map((t) => String(t).trim()).filter(Boolean)
      : [];

    return {
      subject,
      diffScore,
      prioScore,
      urgency,
      totalWeight,
      topics
    };
  });

  const weightSum = scoredSubjects.reduce((sum, item) => sum + item.totalWeight, 0) || 1;

  // Step 2: Allocate integer number of weekly blocks proportionally (ensuring at least 1 block if possible)
  const allocations = scoredSubjects.map((item) => {
    const exactBlocks = (item.totalWeight / weightSum) * totalWeeklyBlocks;
    const baseBlocks = totalWeeklyBlocks >= scoredSubjects.length ? Math.max(1, Math.floor(exactBlocks)) : Math.floor(exactBlocks);
    return {
      ...item,
      exactBlocks,
      blocks: baseBlocks,
      remainder: exactBlocks - Math.floor(exactBlocks)
    };
  });

  // Reconcile rounding differences so allocated blocks match totalWeeklyBlocks exactly
  let currentTotal = allocations.reduce((sum, item) => sum + item.blocks, 0);
  if (currentTotal < totalWeeklyBlocks) {
    const byRemainder = [...allocations].sort((a, b) => b.remainder - a.remainder);
    let idx = 0;
    while (currentTotal < totalWeeklyBlocks) {
      byRemainder[idx % byRemainder.length].blocks += 1;
      currentTotal += 1;
      idx += 1;
    }
  } else if (currentTotal > totalWeeklyBlocks) {
    const bySmallest = [...allocations].sort((a, b) => a.exactBlocks - b.exactBlocks);
    let idx = 0;
    while (currentTotal > totalWeeklyBlocks && idx < 500) {
      const candidate = bySmallest[idx % bySmallest.length];
      if (candidate.blocks > 1) {
        candidate.blocks -= 1;
        currentTotal -= 1;
      }
      idx += 1;
    }
  }

  // Step 3: Build human-readable explanations for each subject
  const totalWeeklyMins = totalWeeklyBlocks * blockMinutes;
  const explanations = allocations
    .slice()
    .sort((a, b) => b.blocks - a.blocks)
    .map((item) => {
      const weeklyMins = item.blocks * blockMinutes;
      const sharePercent = Math.round((weeklyMins / Math.max(1, totalWeeklyMins)) * 100);
      const reasons = [];
      reasons.push(`${item.subject.difficulty} difficulty`);
      reasons.push(`${item.subject.priority} priority`);
      reasons.push(item.urgency.label);

      return {
        subjectId: item.subject.id,
        subjectName: item.subject.name,
        color: item.subject.color,
        weeklyMinutes: weeklyMins,
        sessionCount: item.blocks,
        sharePercent,
        summary: `Allocated ${formatMinutes(weeklyMins)} (${sharePercent}% across ${item.blocks} session${item.blocks === 1 ? '' : 's'}) based on ${reasons.join(', ')}.`
      };
    });

  // Step 4: Distribute blocks across 7 days smoothly (round-robin by remaining ratio to avoid clustering)
  const remaining = allocations.map((item) => ({
    subject: item.subject,
    topics: item.topics,
    totalBlocks: item.blocks,
    left: item.blocks,
    topicCursor: 0,
    lastDayUsed: -1
  }));

  const sessions = [];

  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    const dateISO = addDaysISO(startDateISO, dayIndex);
    let cursorMins = safeStartHour * 60;
    const subjectsUsedToday = new Set();

    for (let slot = 0; slot < blocksPerDay; slot += 1) {
      // Pick the subject with highest remaining demand, preferring variety within the same day
      const candidates = remaining.filter((r) => r.left > 0);
      if (candidates.length === 0) break;

      candidates.sort((a, b) => {
        const aUsedToday = subjectsUsedToday.has(a.subject.id) ? 1 : 0;
        const bUsedToday = subjectsUsedToday.has(b.subject.id) ? 1 : 0;
        if (aUsedToday !== bUsedToday) return aUsedToday - bUsedToday;

        // Prioritize higher remaining share so urgent subjects get early slots
        const aRatio = a.left / Math.max(1, 7 - dayIndex);
        const bRatio = b.left / Math.max(1, 7 - dayIndex);
        if (Math.abs(bRatio - aRatio) > 0.05) return bRatio - aRatio;
        return b.left - a.left;
      });

      const chosen = candidates[0];
      chosen.left -= 1;
      chosen.lastDayUsed = dayIndex;
      subjectsUsedToday.add(chosen.subject.id);

      const topicLabel =
        chosen.topics.length > 0
          ? chosen.topics[chosen.topicCursor % chosen.topics.length]
          : `Core concepts & practice review`;
      chosen.topicCursor += 1;

      const startTime = formatClockMinutes(cursorMins);
      const endTime = formatClockMinutes(cursorMins + blockMinutes);

      sessions.push({
        id: generateId('sess'),
        dayIndex,
        dateISO,
        startMins: cursorMins,
        startTime,
        endTime,
        durationMins: blockMinutes,
        subjectId: chosen.subject.id,
        topic: topicLabel,
        type: 'study',
        completed: false
      });

      cursorMins += blockMinutes;

      // Insert a short break between study blocks (not after the last block of the day)
      if (slot < blocksPerDay - 1) {
        const breakStart = formatClockMinutes(cursorMins);
        const breakEnd = formatClockMinutes(cursorMins + breakMinutes);
        sessions.push({
          id: generateId('brk'),
          dayIndex,
          dateISO,
          startMins: cursorMins,
          startTime: breakStart,
          endTime: breakEnd,
          durationMins: breakMinutes,
          subjectId: null,
          topic: slot === 1 && blocksPerDay >= 4 ? 'Longer recharge break' : 'Short stretch & water break',
          type: 'break',
          completed: false
        });
        cursorMins += breakMinutes;
      }
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    dailyHours: safeDailyHours,
    startHour: safeStartHour,
    blockMinutes,
    breakMinutes,
    startDateISO,
    explanations,
    sessions
  };
}
