import type { SummaryRecord } from './db';

export interface KnowledgeBaseItem {
  id: string;
  documentName: string;
  documentContent: string; // Can be empty if mediaDataUri is the primary content
  mediaDataUri?: string; // For images/audio representations
  summary: string;
  createdAt: string; // ISO date string
  updatedAt: string; // ISO date string
}

function asKnowledgeItem(record: SummaryRecord): KnowledgeBaseItem {
  return {
    id: record.id,
    documentName: record.title,
    documentContent: record.originalSourceReference || '',
    mediaDataUri: record.sourceMetadata?.mediaDataUri,
    summary: record.editedContent ?? record.generatedContent,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export async function getKnowledgeBaseItems(): Promise<KnowledgeBaseItem[]> {
  const { db, getCurrentUserId, migrateLegacyLocalStorage } = await import('./db');
  await migrateLegacyLocalStorage();
  const records = await db.summaries.where('userId').equals(getCurrentUserId()).reverse().sortBy('updatedAt');
  return records.map(asKnowledgeItem);
}

export async function getKnowledgeBaseItemById(id: string): Promise<KnowledgeBaseItem | null> {
  const { db, getCurrentUserId, migrateLegacyLocalStorage } = await import('./db');
  await migrateLegacyLocalStorage();
  const record = await db.summaries.get(id);
  return record?.userId === getCurrentUserId() ? asKnowledgeItem(record) : null;
}

export async function addKnowledgeBaseItem(item: KnowledgeBaseItem): Promise<void> {
  const { db, getCurrentUserId } = await import('./db');
  const userId = getCurrentUserId();
  await db.transaction('rw', db.summaries, async () => {
    const existing = await db.summaries.get(item.id);
    if (existing && existing.userId !== userId) throw new Error('This summary belongs to another account.');
    await db.summaries.put({
      ...existing, id: item.id, userId, title: item.documentName,
      sourceMetadata: {...existing?.sourceMetadata, name: item.documentName, mediaDataUri: item.mediaDataUri},
      originalSourceReference: item.documentContent, generatedContent: item.summary, editedContent: undefined,
      createdAt: existing?.createdAt || item.createdAt, updatedAt: item.updatedAt,
    });
  });
  const { recordActivityEvent } = await import('./db/repository');
  await recordActivityEvent('summary_generated', item.id, { title: item.documentName });
}

export const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}
