import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type ReminderType = 'water' | 'workout' | 'vitals' | 'sleep';

export interface ReminderSetting {
  type: ReminderType;
  title: string;
  body: string;
  hour: number;
  minute: number;
  enabled: boolean;
}

export interface AutoNotificationLog {
  id: string;
  type: ReminderType;
  title: string;
  body: string;
  sentAt: string;
}

const REMINDERS_KEY = '@healthlife/reminders_config';
const FIRED_TODAY_KEY_PREFIX = '@healthlife/reminders_fired_';
const AUTO_HISTORY_KEY_PREFIX = '@healthlife/auto_notif_history_';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export const DEFAULT_REMINDERS: ReminderSetting[] = [
  {
    type: 'water',
    title: '💧 Nhắc uống nước',
    body: 'Đã đến giờ bổ sung 250ml nước để giữ cơ thể đủ ẩm!',
    hour: 9,
    minute: 30,
    enabled: false,
  },
  {
    type: 'workout',
    title: '🏋️ Nhắc giờ tập luyện',
    body: 'Dành 15–30 phút vận động hôm nay để duy trì chuỗi Streak nhé!',
    hour: 17,
    minute: 30,
    enabled: false,
  },
  {
    type: 'vitals',
    title: '🩺 Nhắc đo chỉ số sinh tồn',
    body: 'Đừng quên kiểm tra huyết áp, nhịp tim và đường huyết định kỳ.',
    hour: 20,
    minute: 0,
    enabled: false,
  },
  {
    type: 'sleep',
    title: '🌙 Nhắc đi ngủ trước 23h',
    body: 'Sắp 23h rồi! Ngủ sớm giúp phục hồi năng lượng và giữ Streak.',
    hour: 22,
    minute: 30,
    enabled: false,
  },
];

export async function loadReminderSettings(): Promise<ReminderSetting[]> {
  const raw = await AsyncStorage.getItem(REMINDERS_KEY);
  if (!raw) return DEFAULT_REMINDERS;
  try {
    const parsed = JSON.parse(raw) as ReminderSetting[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_REMINDERS;
  } catch {
    return DEFAULT_REMINDERS;
  }
}

export async function saveReminderSettings(
  settings: ReminderSetting[]
): Promise<void> {
  await AsyncStorage.setItem(REMINDERS_KEY, JSON.stringify(settings));
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') return true;
      if (Notification.permission !== 'denied') {
        const perm = await Notification.requestPermission();
        return perm === 'granted';
      }
      return false;
    }
    return true;
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function syncScheduledReminders(
  settings: ReminderSetting[]
): Promise<{ scheduledCount: number; mode: 'native' | 'web' }> {
  await saveReminderSettings(settings);

  if (Platform.OS === 'web') {
    return {
      scheduledCount: settings.filter((s) => s.enabled).length,
      mode: 'web',
    };
  }

  await Notifications.cancelAllScheduledNotificationsAsync();
  let scheduledCount = 0;

  for (const item of settings) {
    if (!item.enabled) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: item.title,
        body: item.body,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: item.hour,
        minute: item.minute,
      },
    });
    scheduledCount += 1;
  }

  return { scheduledCount, mode: 'native' };
}

export async function getAutoNotificationHistory(
  userId: string
): Promise<AutoNotificationLog[]> {
  const raw = await AsyncStorage.getItem(`${AUTO_HISTORY_KEY_PREFIX}${userId}`);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function dispatchAutoNotification(
  userId: string,
  item: ReminderSetting
): Promise<AutoNotificationLog> {
  // Gửi Web Push / Browser Notification nếu trình duyệt hỗ trợ và đã cấp quyền
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    new Notification(item.title, { body: item.body });
  } else if (Platform.OS !== 'web') {
    await Notifications.scheduleNotificationAsync({
      content: { title: item.title, body: item.body, sound: true },
      trigger: null,
    });
  }

  const entry: AutoNotificationLog = {
    id: `notif_${Date.now()}_${item.type}`,
    type: item.type,
    title: item.title,
    body: item.body,
    sentAt: new Date().toISOString(),
  };

  const prev = await getAutoNotificationHistory(userId);
  const next = [entry, ...prev].slice(0, 30);
  await AsyncStorage.setItem(
    `${AUTO_HISTORY_KEY_PREFIX}${userId}`,
    JSON.stringify(next)
  );
  return entry;
}

/**
 * Kiểm tra theo thời gian thực (HH:mm hiện tại) xem có nhắc nhở nào đến giờ chưa và tự động gửi 1 lần/ngày.
 */
export async function checkAndTriggerDueReminders(
  userId: string,
  now: Date = new Date()
): Promise<AutoNotificationLog[]> {
  const settings = await loadReminderSettings();
  const enabledList = settings.filter((s) => s.enabled);
  if (enabledList.length === 0) return [];

  const today = now.toISOString().slice(0, 10);
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();

  const firedKey = `${FIRED_TODAY_KEY_PREFIX}${userId}_${today}`;
  const firedRaw = await AsyncStorage.getItem(firedKey);
  const firedSlots = new Set<string>(firedRaw ? JSON.parse(firedRaw) : []);

  const triggered: AutoNotificationLog[] = [];

  for (const item of enabledList) {
    const slotKey = `${item.type}_${String(item.hour).padStart(2, '0')}:${String(item.minute).padStart(2, '0')}`;
    if (
      item.hour === currentHour &&
      item.minute === currentMinute &&
      !firedSlots.has(slotKey)
    ) {
      firedSlots.add(slotKey);
      const sent = await dispatchAutoNotification(userId, item);
      triggered.push(sent);
    }
  }

  if (triggered.length > 0) {
    await AsyncStorage.setItem(firedKey, JSON.stringify(Array.from(firedSlots)));
  }

  return triggered;
}
