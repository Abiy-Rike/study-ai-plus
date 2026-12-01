import { z } from 'zod';

export const SYNC_INTERVAL_MS = 30 * 60 * 1000;
export const SYNC_TABLES = ['usersLocalProfile','chatSessions','chatMessages','flashcardDecks','flashcards','flashcardReviews','quizzes','quizQuestions','quizAttempts','summaries','studyNotes','studyTasks','learningSessions','activityEvents','bookmarks','dashboardPreferences','codeSessions','codeArtifacts','tutorSessions','studyPlans','achievements'] as const;
export type SyncTable = typeof SYNC_TABLES[number];
export const profileTable = (table: string) => table === 'usersLocalProfile' || table === 'dashboardPreferences';
export const recordKey = (table: string, id: string) => JSON.stringify([table,id]);
export function canonical(value: unknown): string {
  if (value === undefined || value === null) return 'null';
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (typeof value === 'object') return '{' + Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',') + '}';
  return JSON.stringify(value);
}
const id = z.string().min(1).max(190);
export const changeSchema = z.object({opId:z.string().min(1).max(100),table:z.enum(SYNC_TABLES),id,baseVersion:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),data:z.record(z.unknown()).nullable()});
export const syncRequestSchema = z.object({cursor:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),changes:z.array(changeSchema).max(100),resolvedConflicts:z.array(z.string().max(100)).max(100).default([])});
export type SyncChange = z.infer<typeof changeSchema>;
export interface RemoteRecord { table: SyncTable; id: string; version: number; data: Record<string,any> | null }
export interface SyncConflict { id:string; table:SyncTable; recordId:string; data:Record<string,any>|null; createdAt:string; resolved?:boolean }
export interface SyncResponse {records:RemoteRecord[];cursor:number;hasMore:boolean;conflicts:SyncConflict[]}
