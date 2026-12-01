import { db, getCurrentUserId, generateUUID, ActivityEvent, FlashcardDeck, FlashcardItem, QuizRecord, QuizAttempt, SummaryRecord, StudyNote, StudyTask, BookmarkItem, CodeArtifact, ChatSession } from './index';
import { calculateSM2, isCardDue } from './spaced-repetition';

export interface DashboardMetrics {
  totalStudyTimeMinutes: number;
  quizzesCompleted: number;
  flashcardsReviewed: number;
  learningStreakDays: number;
  averageQuizScore: number;
  savedResourcesCount: number;
  dueFlashcardsCount: number;
}

export interface ActivityDaySummary {
  date: string; // YYYY-MM-DD
  count: number;
  durationMinutes: number;
}

/**
 * Record a meaningful learning event
 */
export async function recordActivityEvent(
  eventType: ActivityEvent['eventType'],
  resourceId?: string,
  payload?: Record<string, any>
): Promise<void> {
  if (typeof window === 'undefined') return;
  const userId = getCurrentUserId();
  try {
    await db.activityEvents.add({
      id: generateUUID(),
      userId,
      eventType,
      resourceId,
      timestamp: new Date().toISOString(),
      payload,
    });
  } catch (err) {
    console.error('Failed to record activity event:', err);
  }
}

/**
 * Log study session time
 */
export async function logStudySession(
  feature: 'quiz' | 'flashcards' | 'tutor' | 'chat' | 'code-wiz' | 'notes',
  activeDurationSeconds: number
): Promise<void> {
  if (typeof window === 'undefined' || activeDurationSeconds <= 0) return;
  const userId = getCurrentUserId();
  try {
    const now = new Date();
    const started = new Date(now.getTime() - activeDurationSeconds * 1000);
    await db.learningSessions.add({
      id: generateUUID(),
      userId,
      feature,
      startedAt: started.toISOString(),
      endedAt: now.toISOString(),
      activeDurationSeconds,
    });

    await recordActivityEvent('study_session_completed', undefined, {
      feature,
      durationMinutes: Math.round(activeDurationSeconds / 60),
    });
  } catch (err) {
    console.error('Failed to log study session:', err);
  }
}

/**
 * Calculate user's learning streak in days
 */
export async function calculateLearningStreak(userId: string): Promise<number> {
  const events = await db.activityEvents.where('userId').equals(userId).toArray();
  if (!events || events.length === 0) return 0;

  // Extract unique active days (YYYY-MM-DD)
  const activeDaysSet = new Set<string>();
  for (const e of events) {
    const day = e.timestamp.split('T')[0];
    activeDaysSet.add(day);
  }

  const today = new Date();
  const formatDay = (d: Date) => d.toISOString().split('T')[0];

  let streak = 0;
  let checkDate = new Date(today);

  // Check if active today, if not check yesterday to maintain current streak
  const todayStr = formatDay(checkDate);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = formatDay(yesterday);

  if (!activeDaysSet.has(todayStr) && !activeDaysSet.has(yesterdayStr)) {
    return 0; // Streak broken
  }

  if (activeDaysSet.has(todayStr)) {
    checkDate = today;
  } else {
    checkDate = yesterday;
  }

  while (activeDaysSet.has(formatDay(checkDate))) {
    streak++;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  return streak;
}

/**
 * Get aggregated real dashboard analytics
 */
export async function getDashboardAnalytics(): Promise<{
  metrics: DashboardMetrics;
  recentActivity: ActivityEvent[];
  activityHistory: ActivityDaySummary[];
}> {
  const userId = getCurrentUserId();

  // 1. Sessions & Active study time
  const sessions = await db.learningSessions.where('userId').equals(userId).toArray();
  const totalSeconds = sessions.reduce((acc, s) => acc + (s.activeDurationSeconds || 0), 0);
  const totalStudyTimeMinutes = Math.round(totalSeconds / 60);

  // 2. Quizzes completed & average score
  const attempts = await db.quizAttempts.where('userId').equals(userId).toArray();
  const completedAttempts = attempts.filter((a) => a.status === 'completed');
  const quizzesCompleted = completedAttempts.length;
  const avgScore =
    completedAttempts.length > 0
      ? Math.round(
          completedAttempts.reduce((acc, a) => acc + (a.percentage || 0), 0) / completedAttempts.length
        )
      : 0;

  // 3. Flashcards reviewed
  const reviews = await db.flashcardReviews.where('userId').equals(userId).toArray();
  const flashcardsReviewed = reviews.length;

  // Due flashcards
  const nowIso = new Date().toISOString();
  const allCards = await db.flashcards.where('userId').equals(userId).toArray();
  const dueCards = allCards.filter((c) => isCardDue(c, nowIso));

  // 4. Saved resources
  const decks = await db.flashcardDecks.where('userId').equals(userId).count();
  const quizzes = await db.quizzes.where('userId').equals(userId).count();
  const summaries = await db.summaries.where('userId').equals(userId).count();
  const notes = await db.studyNotes.where('userId').equals(userId).count();
  const savedResourcesCount = decks + quizzes + summaries + notes;

  // 5. Streak
  const learningStreakDays = await calculateLearningStreak(userId);

  // 6. Recent activities
  const recentActivity = await db.activityEvents
    .where('userId')
    .equals(userId)
    .reverse()
    .sortBy('timestamp')
    .then((res) => res.slice(0, 10));

  // 7. Activity History for graph (last 14 days)
  const activityHistory: ActivityDaySummary[] = [];
  const events = await db.activityEvents.where('userId').equals(userId).toArray();
  const eventDayMap = new Map<string, number>();
  events.forEach((e) => {
    const day = e.timestamp.split('T')[0];
    eventDayMap.set(day, (eventDayMap.get(day) || 0) + 1);
  });

  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dayStr = d.toISOString().split('T')[0];
    activityHistory.push({
      date: dayStr,
      count: eventDayMap.get(dayStr) || 0,
      durationMinutes: 0,
    });
  }

  return {
    metrics: {
      totalStudyTimeMinutes,
      quizzesCompleted,
      flashcardsReviewed,
      learningStreakDays,
      averageQuizScore: avgScore,
      savedResourcesCount,
      dueFlashcardsCount: dueCards.length,
    },
    recentActivity,
    activityHistory,
  };
}

/**
 * Universal Library Search
 */
export async function searchLibrary(query: string): Promise<{
  decks: FlashcardDeck[];
  quizzes: QuizRecord[];
  summaries: SummaryRecord[];
  notes: StudyNote[];
  codeArtifacts: CodeArtifact[];
  chats: ChatSession[];
}> {
  const userId = getCurrentUserId();
  const q = query.trim().toLowerCase();

  const [allDecks, allQuizzes, allSummaries, allNotes, allCode, allChats] = await Promise.all([
    db.flashcardDecks.where('userId').equals(userId).toArray(),
    db.quizzes.where('userId').equals(userId).toArray(),
    db.summaries.where('userId').equals(userId).toArray(),
    db.studyNotes.where('userId').equals(userId).toArray(),
    db.codeArtifacts.where('userId').equals(userId).toArray().catch(() => []),
    db.chatSessions.where('userId').equals(userId).toArray(),
  ]);

  if (!q) {
    return {
      decks: allDecks.slice(0, 20),
      quizzes: allQuizzes.slice(0, 20),
      summaries: allSummaries.slice(0, 20),
      notes: allNotes.slice(0, 20),
      codeArtifacts: allCode.slice(0, 20),
      chats: allChats.slice(0, 20),
    };
  }

  return {
    decks: allDecks.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        (d.subject && d.subject.toLowerCase().includes(q)) ||
        (d.topic && d.topic.toLowerCase().includes(q))
    ),
    quizzes: allQuizzes.filter(
      (qz) =>
        qz.title.toLowerCase().includes(q) ||
        (qz.subject && qz.subject.toLowerCase().includes(q))
    ),
    summaries: allSummaries.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.generatedContent && s.generatedContent.toLowerCase().includes(q))
    ),
    notes: allNotes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        (n.tags && n.tags.some((t) => t.toLowerCase().includes(q)))
    ),
    codeArtifacts: allCode.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.language.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    ),
    chats: allChats.filter((ch) => ch.title.toLowerCase().includes(q)),
  };
}

/**
 * Export complete local database to sanitized versioned JSON
 */
export async function exportAllLearningData(): Promise<string> {
  const userId = getCurrentUserId();

  const [
    profile,
    chatSessions,
    chatMessages,
    flashcardDecks,
    flashcards,
    flashcardReviews,
    quizzes,
    quizQuestions,
    quizAttempts,
    summaries,
    studyNotes,
    studyTasks,
    learningSessions,
    activityEvents,
    bookmarks,
  ] = await Promise.all([
    db.usersLocalProfile.get(userId),
    db.chatSessions.where('userId').equals(userId).toArray(),
    db.chatMessages.where('userId').equals(userId).toArray(),
    db.flashcardDecks.where('userId').equals(userId).toArray(),
    db.flashcards.where('userId').equals(userId).toArray(),
    db.flashcardReviews.where('userId').equals(userId).toArray(),
    db.quizzes.where('userId').equals(userId).toArray(),
    db.quizQuestions.where('userId').equals(userId).toArray(),
    db.quizAttempts.where('userId').equals(userId).toArray(),
    db.summaries.where('userId').equals(userId).toArray(),
    db.studyNotes.where('userId').equals(userId).toArray(),
    db.studyTasks.where('userId').equals(userId).toArray(),
    db.learningSessions.where('userId').equals(userId).toArray(),
    db.activityEvents.where('userId').equals(userId).toArray(),
    db.bookmarks.where('userId').equals(userId).toArray(),
  ]);

  const backupPayload = {
    schemaVersion: 2,
    appName: 'Study AI+',
    exportedAt: new Date().toISOString(),
    userId,
    data: {
      profile,
      chatSessions,
      chatMessages,
      flashcardDecks,
      flashcards,
      flashcardReviews,
      quizzes,
      quizQuestions,
      quizAttempts,
      summaries,
      studyNotes,
      studyTasks,
      learningSessions,
      activityEvents,
      bookmarks,
    },
  };

  return JSON.stringify(backupPayload, null, 2);
}

/**
 * Import and validate JSON backup safely
 */
export async function importLearningData(jsonString: string): Promise<{ success: boolean; message: string }> {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || !parsed.data) {
      return { success: false, message: 'Invalid backup file structure.' };
    }

    const currentUserId = getCurrentUserId();
    const data = parsed.data;

    // Use transaction for safe atomic restore
    await db.transaction('rw', [
      db.flashcardDecks,
      db.flashcards,
      db.quizzes,
      db.quizQuestions,
      db.quizAttempts,
      db.summaries,
      db.studyNotes,
      db.studyTasks,
      db.activityEvents,
    ], async () => {
      if (Array.isArray(data.flashcardDecks)) {
        for (const d of data.flashcardDecks) {
          await db.flashcardDecks.put({ ...d, userId: currentUserId });
        }
      }
      if (Array.isArray(data.flashcards)) {
        for (const c of data.flashcards) {
          await db.flashcards.put({ ...c, userId: currentUserId });
        }
      }
      if (Array.isArray(data.quizzes)) {
        for (const q of data.quizzes) {
          await db.quizzes.put({ ...q, userId: currentUserId });
        }
      }
      if (Array.isArray(data.quizQuestions)) {
        for (const qq of data.quizQuestions) {
          await db.quizQuestions.put({ ...qq, userId: currentUserId });
        }
      }
      if (Array.isArray(data.quizAttempts)) {
        for (const qa of data.quizAttempts) {
          await db.quizAttempts.put({ ...qa, userId: currentUserId });
        }
      }
      if (Array.isArray(data.summaries)) {
        for (const s of data.summaries) {
          await db.summaries.put({ ...s, userId: currentUserId });
        }
      }
      if (Array.isArray(data.studyNotes)) {
        for (const n of data.studyNotes) {
          await db.studyNotes.put({ ...n, userId: currentUserId });
        }
      }
      if (Array.isArray(data.studyTasks)) {
        for (const t of data.studyTasks) {
          await db.studyTasks.put({ ...t, userId: currentUserId });
        }
      }
      if (Array.isArray(data.activityEvents)) {
        for (const e of data.activityEvents) {
          await db.activityEvents.put({ ...e, userId: currentUserId });
        }
      }
    });

    return { success: true, message: 'Data imported successfully!' };
  } catch (err: any) {
    console.error('Import failed:', err);
    return { success: false, message: `Import failed: ${err.message || 'Corrupted file'}` };
  }
}
