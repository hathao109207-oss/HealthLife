import AsyncStorage from '@react-native-async-storage/async-storage';

import { healthApi } from '@/services/api';

const QUEUE_KEY = '@healthlife/offline_sync_queue';

export type OfflineActionType =
  | 'UPSERT_DAILY_LOG'
  | 'CREATE_VITAL'
  | 'CREATE_WORKOUT_SESSION'
  | 'TOGGLE_HABIT';

export interface OfflineQueueItem {
  id: string;
  idempotencyKey: string;
  type: OfflineActionType;
  payload: Record<string, unknown>;
  retryCount: number;
  createdAt: string;
  lastAttemptAt?: string;
}

export async function getOfflineQueue(): Promise<OfflineQueueItem[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function enqueueOfflineAction(
  type: OfflineActionType,
  payload: Record<string, unknown>
): Promise<OfflineQueueItem[]> {
  const queue = await getOfflineQueue();
  const id = `q_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const next: OfflineQueueItem[] = [
    ...queue,
    {
      id,
      idempotencyKey: `idem_${id}`,
      type,
      payload,
      retryCount: 0,
      createdAt: new Date().toISOString(),
    },
  ];
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  return next;
}

/**
 * Đồng bộ hàng đợi ngoại tuyến lên Backend API kèm Idempotency-Key chống trùng lặp bản ghi.
 */
export async function flushOfflineQueue(): Promise<{
  synced: number;
  remaining: number;
}> {
  const queue = await getOfflineQueue();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  const failed: OfflineQueueItem[] = [];
  let synced = 0;

  for (const item of queue) {
    const key = item.idempotencyKey || `idem_${item.id}`;
    try {
      if (item.type === 'UPSERT_DAILY_LOG') {
        await healthApi.upsertDailyLog(
          item.payload as Parameters<typeof healthApi.upsertDailyLog>[0],
          key
        );
      } else if (item.type === 'CREATE_VITAL') {
        await healthApi.createVital(
          item.payload as Parameters<typeof healthApi.createVital>[0],
          key
        );
      } else if (item.type === 'CREATE_WORKOUT_SESSION') {
        await healthApi.createWorkoutSession(
          item.payload as Parameters<typeof healthApi.createWorkoutSession>[0],
          key
        );
      } else if (item.type === 'TOGGLE_HABIT') {
        const { id, date } = item.payload as { id: string; date?: string };
        await healthApi.toggleHabit(id, date);
      }
      synced += 1;
    } catch {
      failed.push({
        ...item,
        retryCount: (item.retryCount ?? 0) + 1,
        lastAttemptAt: new Date().toISOString(),
      });
    }
  }

  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(failed));
  return { synced, remaining: failed.length };
}
