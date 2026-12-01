import Dexie, { Table } from 'dexie';

export interface UserLocalProfile {
  userId: string;
  displayName: string;
  email?: string;
  educationLevel?: string;
  preferredLanguage?: string;
  preferences?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export type ChatSource = { kind: 'summary' | 'quiz' | 'deck'; id: string };

export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  feature: 'ask-mr-know' | 'code-wiz' | 'general';
  source?: ChatSource;
  isPinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  userId: string;
  role: 'user' | 'model' | 'assistant';
  content: string;
  status?: 'complete' | 'streaming' | 'error';
  createdAt: string;
}

export interface FlashcardDeck {
  id: string;
  userId: string;
  title: string;
  subject?: string;
  topic?: string;
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
  isFavorite?: boolean;
  createdAt: string;
  updatedAt: string;
  totalCards?: number;
}

export interface FlashcardItem {
  id: string;
  deckId: string;
  userId: string;
  front: string;
  back: string;
  position: number;
  createdAt: string;
  // SM-2 fields
  easeFactor?: number;      // default 2.5
  intervalDays?: number;    // default 0
  repetitionCount?: number; // consecutive correct reviews
  nextReviewAt?: string;    // ISO timestamp
  lastReviewedAt?: string;
}

export interface FlashcardReview {
  id: string;
  cardId: string;
  deckId: string;
  userId: string;
  rating?: number; // Unrated when advancing with Next. 1: Again, 2: Hard, 3: Good, 4: Easy
  easeFactor: number;
  intervalDays: number;
  repetitionCount: number;
  reviewedAt: string;
  nextReviewAt: string;
}

export interface QuizRecord {
  id: string;
  userId: string;
  title: string;
  subject?: string;
  topic?: string;
  difficulty?: string;
  timeLimitMinutes?: number;
  questionCount?: number;
  configuration?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface QuizQuestionItem {
  id: string;
  quizId: string;
  userId: string;
  questionType: 'multiple_choice' | 'true_false' | 'short_answer';
  prompt: string;
  options: string[];
  correctAnswer: number | string;
  explanation?: string;
  position: number;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  userId: string;
  status: 'in_progress' | 'completed' | 'abandoned';
  questionPositions?: number[];
  answers: Record<string, number | string>; // questionId -> answer
  score: number;
  totalQuestions: number;
  percentage: number;
  startedAt: string;
  completedAt?: string;
  durationSeconds: number;
  topicBreakdown?: Record<string, { correct: number; total: number }>;
}

export interface SummaryRecord {
  id: string;
  userId: string;
  title: string;
  sourceMetadata?: {
    type?: 'document' | 'pasted_text' | 'image' | 'audio';
    name?: string;
    mediaDataUri?: string;
  };
  originalSourceReference?: string;
  generatedContent: string;
  editedContent?: string;
  summaryType?: 'short' | 'detailed' | 'bullet_points' | 'exam_revision' | 'key_concepts';
  subject?: string;
  isFavorite?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudyNote {
  id: string;
  userId: string;
  subject?: string;
  title: string;
  content: string;
  tags?: string[];
  isPinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudyTask {
  id: string;
  userId: string;
  subject?: string;
  title: string;
  description?: string;
  dueAt?: string;
  completedAt?: string;
  status: 'pending' | 'in_progress' | 'completed';
  priority: 'low' | 'medium' | 'high';
  createdAt: string;
}

export interface LearningSession {
  id: string;
  userId: string;
  feature: 'quiz' | 'flashcards' | 'tutor' | 'chat' | 'code-wiz' | 'notes';
  startedAt: string;
  endedAt?: string;
  activeDurationSeconds: number;
}

export interface ActivityEvent {
  id: string;
  userId: string;
  eventType:
    | 'study_session_started'
    | 'study_session_completed'
    | 'flashcard_reviewed'
    | 'quiz_started'
    | 'quiz_submitted'
    | 'summary_generated'
    | 'note_created'
    | 'study_task_completed'
    | 'learning_item_reopened';
  resourceId?: string;
  timestamp: string; // ISO string
  payload?: Record<string, any>;
}

export interface BookmarkItem {
  id: string;
  userId: string;
  resourceType: 'flashcard' | 'quiz' | 'summary' | 'note' | 'chat';
  resourceId: string;
  title: string;
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface DashboardPreferences {
  userId: string;
  visibleWidgets?: string[];
  widgetOrder?: string[];
  preferredPeriod?: '7d' | '30d' | '90d';
  updatedAt: string;
}

export interface CodeSession {
  id: string;
  userId: string;
  title: string;
  language: string;
  initialCode: string;
  lastAnalysis?: string;
  lastExplanation?: string;
  lastOptimizedCode?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CodeArtifact {
  id: string;
  sessionId?: string;
  userId: string;
  title: string;
  language: string;
  code: string;
  notes?: string;
  createdAt: string;
}

export interface TutorSessionRecord {
  id: string;
  userId: string;
  subject: string;
  topic: string;
  educationLevel?: string;
  difficulty?: string;
  status: 'active' | 'completed' | 'paused';
  currentStepIndex: number;
  totalSteps: number;
  cumulativeContext?: string;
  history?: any[];
  createdAt: string;
  updatedAt: string;
}

export interface StudyPlanRecord {
  id: string;
  userId: string;
  goal: string;
  subject: string;
  timeAllocation: string;
  difficulty: string;
  targetDate?: string;
  planSchedule: Array<{
    weekOrDay: string;
    focus: string;
    tasks: string[];
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface AchievementRecord {
  id: string;
  userId: string;
  code: string;
  title: string;
  description: string;
  badgeIcon: string;
  unlockedAt: string;
}

export class StudyAIDatabase extends Dexie {
  usersLocalProfile!: Table<UserLocalProfile, string>;
  chatSessions!: Table<ChatSession, string>;
  chatMessages!: Table<ChatMessage, string>;
  flashcardDecks!: Table<FlashcardDeck, string>;
  flashcards!: Table<FlashcardItem, string>;
  flashcardReviews!: Table<FlashcardReview, string>;
  quizzes!: Table<QuizRecord, string>;
  quizQuestions!: Table<QuizQuestionItem, string>;
  quizAttempts!: Table<QuizAttempt, string>;
  summaries!: Table<SummaryRecord, string>;
  studyNotes!: Table<StudyNote, string>;
  studyTasks!: Table<StudyTask, string>;
  learningSessions!: Table<LearningSession, string>;
  activityEvents!: Table<ActivityEvent, string>;
  bookmarks!: Table<BookmarkItem, string>;
  dashboardPreferences!: Table<DashboardPreferences, string>;
  codeSessions!: Table<CodeSession, string>;
  codeArtifacts!: Table<CodeArtifact, string>;
  tutorSessions!: Table<TutorSessionRecord, string>;
  studyPlans!: Table<StudyPlanRecord, string>;
  achievements!: Table<AchievementRecord, string>;

  constructor() {
    super('StudyAIEducationDB');

    this.version(1).stores({
      usersLocalProfile: 'userId, email, updatedAt',
      chatSessions: 'id, userId, feature, isPinned, updatedAt',
      chatMessages: 'id, sessionId, userId, createdAt',
      flashcardDecks: 'id, userId, subject, isFavorite, updatedAt',
      flashcards: 'id, deckId, userId, nextReviewAt, position',
      flashcardReviews: 'id, cardId, deckId, userId, reviewedAt, nextReviewAt',
      quizzes: 'id, userId, subject, createdAt',
      quizQuestions: 'id, quizId, userId, position',
      quizAttempts: 'id, quizId, userId, status, completedAt, score',
      summaries: 'id, userId, subject, isFavorite, createdAt, updatedAt',
      studyNotes: 'id, userId, subject, isPinned, updatedAt',
      studyTasks: 'id, userId, subject, status, priority, dueAt',
      learningSessions: 'id, userId, feature, startedAt',
      activityEvents: 'id, userId, eventType, timestamp, resourceId',
      bookmarks: 'id, userId, resourceType, resourceId, createdAt',
      dashboardPreferences: 'userId, updatedAt',
    });

    this.version(2).stores({
      codeSessions: 'id, userId, language, updatedAt',
      codeArtifacts: 'id, sessionId, userId, language, createdAt',
      tutorSessions: 'id, userId, subject, topic, status, updatedAt',
      studyPlans: 'id, userId, subject, targetDate, createdAt',
      achievements: 'id, userId, code, unlockedAt',
    });
    this.version(3).stores({
      _syncMeta: '[userId+table+recordId], userId',
      _syncState: 'userId',
      _syncConflicts: '[userId+id], userId',
    });
  }
}

export const db = new StudyAIDatabase();

export function getCurrentUserId(): string {
  if (typeof window === 'undefined') return 'user_default';
  const googleId = localStorage.getItem('studyai_google_user_id');
  if (googleId?.startsWith('google_')) return googleId;
  const email = localStorage.getItem('userEmail');
  if (email && email.trim()) {
    // Generate clean safe alphanumeric id based on email
    return 'u_' + btoa(email.trim().toLowerCase()).replace(/[^a-zA-Z0-9]/g, '').slice(0, 32);
  }
  let localUserId = localStorage.getItem('studyai_user_id');
  if (!localUserId) {
    localUserId = 'u_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
    localStorage.setItem('studyai_user_id', localUserId);
  }
  return localUserId;
}

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 9);
}

/**
 * Migration helper from old localStorage data to IndexedDB
 */
export async function migrateLegacyLocalStorage(): Promise<void> {
  if (typeof window === 'undefined') return;
  const migratedKey = 'studyai_legacy_migrated_v2';
  if (localStorage.getItem(migratedKey)) return;

  try {
    const userId = getCurrentUserId();

    // 1. Migrate Knowledge Base items to Summaries & Notes
    const rawKb = localStorage.getItem('geminiAIKnowledgeBase');
    if (rawKb) {
      const kbItems: any[] = JSON.parse(rawKb);
      for (const item of kbItems) {
        const existing = await db.summaries.get(item.id);
        if (!existing) {
          await db.summaries.put({
            id: item.id || generateUUID(),
            userId,
            title: item.documentName || 'Saved Document',
            sourceMetadata: {
              name: item.documentName,
              mediaDataUri: item.mediaDataUri,
            },
            originalSourceReference: item.documentContent,
            generatedContent: item.summary || '',
            summaryType: 'detailed',
            createdAt: item.createdAt || new Date().toISOString(),
            updatedAt: item.updatedAt || new Date().toISOString(),
          });
        }
      }
    }

    // 2. Migrate Learning History to Quiz records & attempts
    const rawHistory = localStorage.getItem('geminiAITutorHistory');
    if (rawHistory) {
      const historyItems: any[] = JSON.parse(rawHistory);
      for (const h of historyItems) {
        const quizId = 'legacy_quiz_' + (h.id || generateUUID());
        const existingQuiz = await db.quizzes.get(quizId);
        if (!existingQuiz) {
          await db.quizzes.put({
            id: quizId,
            userId,
            title: h.documentName ? `Quiz: ${h.documentName}` : 'Learning Quiz',
            questionCount: h.questions?.length || 0,
            createdAt: h.completedAt || new Date().toISOString(),
            updatedAt: h.completedAt || new Date().toISOString(),
          });

          // Insert questions
          if (Array.isArray(h.questions)) {
            for (let i = 0; i < h.questions.length; i++) {
              const q = h.questions[i];
              await db.quizQuestions.put({
                id: `${quizId}_q${i}`,
                quizId,
                userId,
                questionType: 'multiple_choice',
                prompt: q.question,
                options: q.options || [],
                correctAnswer: q.answer,
                explanation: q.explanation || '',
                position: i,
              });
            }
          }

          // Insert attempt
          const answersMap: Record<string, number | string> = {};
          if (Array.isArray(h.userAnswers)) {
            h.userAnswers.forEach((ans: any, idx: number) => {
              if (ans !== null && ans !== undefined) {
                answersMap[`${quizId}_q${idx}`] = ans;
              }
            });
          }

          const totalQ = h.questions?.length || 1;
          const score = typeof h.score === 'number' ? h.score : 0;
          await db.quizAttempts.put({
            id: 'attempt_' + (h.id || generateUUID()),
            quizId,
            userId,
            status: 'completed',
            answers: answersMap,
            score,
            totalQuestions: totalQ,
            percentage: Math.round((score / totalQ) * 100),
            startedAt: h.completedAt || new Date().toISOString(),
            completedAt: h.completedAt || new Date().toISOString(),
            durationSeconds: 120,
          });

          // Also record an activity event so streak & history reflect this!
          await db.activityEvents.put({
            id: 'event_' + (h.id || generateUUID()),
            userId,
            eventType: 'quiz_submitted',
            resourceId: quizId,
            timestamp: h.completedAt || new Date().toISOString(),
            payload: { score, totalQuestions: totalQ },
          });
        }
      }
    }

    localStorage.setItem(migratedKey, 'true');
  } catch (err) {
    console.error('Error migrating legacy localStorage data:', err);
  }
}
