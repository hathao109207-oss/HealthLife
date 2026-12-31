import AsyncStorage from '@react-native-async-storage/async-storage';

export interface DailyGoalItem {
  id: string;
  title: string;
  done: boolean;
}

export interface DailyJournalEntry {
  date: string;
  goals: DailyGoalItem[];
  note: string;
  updatedAt: string;
}

const JOURNAL_PREFIX = '@healthlife/daily_journal_';

function getJournalKey(userId: string, date: string): string {
  return `${JOURNAL_PREFIX}${userId}_${date}`;
}

export async function getDailyJournal(
  userId: string,
  date: string
): Promise<DailyJournalEntry> {
  const raw = await AsyncStorage.getItem(getJournalKey(userId, date));
  if (!raw) {
    return {
      date,
      goals: [],
      note: '',
      updatedAt: new Date().toISOString(),
    };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<DailyJournalEntry>;
    return {
      date,
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      note: typeof parsed.note === 'string' ? parsed.note : '',
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return {
      date,
      goals: [],
      note: '',
      updatedAt: new Date().toISOString(),
    };
  }
}

export async function saveDailyJournal(
  userId: string,
  entry: DailyJournalEntry
): Promise<DailyJournalEntry> {
  const normalized: DailyJournalEntry = {
    ...entry,
    updatedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(
    getJournalKey(userId, entry.date),
    JSON.stringify(normalized)
  );
  return normalized;
}

export async function listJournalMap(
  userId: string,
  dates: string[]
): Promise<Record<string, DailyJournalEntry>> {
  const entries = await Promise.all(
    dates.map(async (d) => [d, await getDailyJournal(userId, d)] as const)
  );
  return Object.fromEntries(entries);
}

/**
 * Tự động thêm dòng nhật ký có mốc giờ [HH:mm] khi chỉ số người dùng thay đổi.
 */
export async function appendJournalActivity(
  userId: string,
  date: string,
  activityText: string
): Promise<DailyJournalEntry> {
  const current = await getDailyJournal(userId, date);
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const line = `[${hh}:${mm}] ${activityText}`;
  const nextNote = current.note.trim() ? `${current.note.trim()}\n${line}` : line;

  return saveDailyJournal(userId, {
    ...current,
    note: nextNote,
  });
}
