/**
 * Export & backup (Settings): CSV of every entry, a JSON backup of the whole app state, and restore.
 * Files are written to the cache directory with expo-file-system (SDK 58 `File` / `Paths` API) and
 * handed to the system share sheet with expo-sharing. Nothing is uploaded by Daysure itself.
 */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

import { todayISO } from '@/domain/budget';
import type { Entry } from '@/domain/types';
import type { BackupMark } from '@/features/core/helpers';
import { actions, getState, migrate } from '@/store';

const BACKUP_APP = 'pace';
const BACKUP_VERSION = 1;

function csvCell(v: unknown): string {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV text for a list of entries (newest first, as stored). */
export function entriesToCsv(entries: Entry[]): string {
  const head = ['Date', 'Time', 'Type', 'Amount', 'Currency', 'Category', 'Payee', 'Note', 'Method', 'Reference', 'App', 'Source', 'Counts to daily budget'];
  const rows = [...entries]
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .map((e) => [
      e.at.slice(0, 10),
      /^\d\d:\d\d/.test(e.at.slice(11, 16)) ? e.at.slice(11, 16) : '',
      e.kind,
      e.kind === 'expense' ? e.amount : -e.amount,
      e.currency,
      e.category,
      e.payee ?? '',
      e.note ?? '',
      e.method ?? '',
      e.ref ?? '',
      e.app ?? '',
      e.source,
      e.countsToBudget ? 'yes' : 'no',
    ]);
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

async function writeAndShare(name: string, content: string, mimeType: string, UTI: string, dialogTitle: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, UTI, dialogTitle });
}

/** Write every entry to a CSV and open the share sheet. Returns how many entries were exported. */
export async function exportCsv(): Promise<number> {
  const { entries } = getState();
  await writeAndShare(`daysure-spending-${todayISO()}.csv`, entriesToCsv(entries), 'text/csv', 'public.comma-separated-values-text', 'Export spending');
  return entries.length;
}

/** The backup file's text. Read back before it is used, so a file that can't be restored is never handed over. */
export function backupText(state = getState(), now = new Date()): string {
  const { backup: _backup, backupLater: _later, ...rest } = state;
  const text = JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), ...rest });
  if (migrate(JSON.parse(text)).entries.length !== state.entries.length) throw new Error('The backup could not be checked. Please try again.');
  return text;
}

/** Write a JSON backup of the whole app state and open the share sheet. Returns what the file holds. */
export async function shareBackup(): Promise<BackupMark> {
  const mark = { at: new Date().toISOString(), entries: getState().entries.length };
  await writeAndShare(`daysure-backup-${todayISO()}.json`, backupText(), 'application/json', 'public.json', 'Back up Daysure data');
  return mark;
}

/** Back up, then ask: a phone doesn't tell the app whether the file was really saved, so only the user knows. */
export async function backUpAndAsk(): Promise<void> {
  const mark = await shareBackup();
  Alert.alert('Did you save the backup?', 'Keep it somewhere other than this phone, like Google Drive or an email to yourself. Daysure only counts it once you say so.', [
    { text: 'Not yet', style: 'cancel' },
    { text: 'Yes, saved', onPress: () => actions.markBackup(mark) },
  ]);
}

export interface PickedBackup {
  data: Record<string, unknown>;
  entries: number;
  /** damaged entries in the file that can't be restored */
  skipped: number;
  exportedAt: string | null;
}

/** Let the user pick a backup .json. Returns null if they cancel; throws if the file isn't a Daysure backup. */
export async function pickBackup(): Promise<PickedBackup | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  return readBackup(await new File(res.assets[0].uri).text());
}

/** Check a backup file's text. */
export function readBackup(text: string): PickedBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That file is not a Daysure backup.');
  }
  const d = parsed as Record<string, unknown> | null;
  if (!d || typeof d !== 'object' || !d.profile || typeof d.profile !== 'object' || !Array.isArray(d.entries)) {
    throw new Error('That file is not a Daysure backup.');
  }
  if (typeof d.version === 'number' && d.version > BACKUP_VERSION) {
    throw new Error('This backup was made by a newer version of the app. Update the app, then restore it.');
  }
  // Count only what will really come back, so the confirmation is honest.
  const usable = migrate(d as Parameters<typeof migrate>[0]).entries.length;
  return { data: d, entries: usable, skipped: (d.entries as unknown[]).length - usable, exportedAt: typeof d.exportedAt === 'string' ? d.exportedAt : null };
}

/** Replace all app data with a picked backup. */
export function applyBackup(b: PickedBackup) {
  // Strip the file's own metadata so it doesn't end up in app state.
  const { app: _app, version: _version, exportedAt: _exportedAt, ...state } = b.data;
  actions.restore(state);
  // What was just restored is, by definition, safely in that file.
  if (b.exportedAt) actions.markBackup({ at: b.exportedAt, entries: b.entries });
}
