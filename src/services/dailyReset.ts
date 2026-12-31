import AsyncStorage from '@react-native-async-storage/async-storage';

import { healthApi } from '@/services/api';
import { getLocalISODate } from '@/utils/dateUtils';

const LAST_ACTIVE_DATE_PREFIX = '@healthlife/last_active_date_';
const DAILY_RESET_LOG_PREFIX = '@healthlife/daily_state_';

export interface DailyStateSnapshot {
  date: string;
  water_ml: number;
  calories_in: number;
  sleep_hours: number;
  resetPerformed: boolean;
}

export function getTodayISODate(): string {
  return getLocalISODate();
}

/**
 * Kiểm tra xem hôm nay có phải lần đầu user đăng nhập/mở phiên trong ngày không.
 * Nếu là ngày mới (hoặc lần đầu đăng nhập), reset toàn bộ chỉ số trong ngày về 0.
 */
export async function ensureDailyResetForUser(
  userId: string,
  todayDate: string = getTodayISODate()
): Promise<DailyStateSnapshot> {
  const dateKey = `${LAST_ACTIVE_DATE_PREFIX}${userId}`;
  const stateKey = `${DAILY_RESET_LOG_PREFIX}${userId}_${todayDate}`;

  const lastDate = await AsyncStorage.getItem(dateKey);

  if (lastDate !== todayDate) {
    const zeroState = {
      date: todayDate,
      water_ml: 0,
      calories_in: 0,
      sleep_hours: 0,
    };

    await Promise.all([
      AsyncStorage.setItem(dateKey, todayDate),
      AsyncStorage.setItem(stateKey, JSON.stringify(zeroState)),
      AsyncStorage.setItem(
        `@healthlife/macros_${userId}_${todayDate}`,
        JSON.stringify({ proteinG: 0, carbsG: 0, fatG: 0 })
      ),
    ]);

    // Đồng bộ reset về 0 cho ngày mới trên Backend nếu đang kết nối
    try {
      await healthApi.upsertDailyLog({
        log_date: todayDate,
        water_ml: 0,
        calories_in: 0,
        sleep_hours: 0,
      });
    } catch {
      // Bỏ qua nếu đang ở chế độ cục bộ
    }

    return { ...zeroState, resetPerformed: true };
  }

  const existingRaw = await AsyncStorage.getItem(stateKey);
  if (existingRaw) {
    try {
      const parsed = JSON.parse(existingRaw);
      return {
        date: todayDate,
        water_ml: Number(parsed.water_ml ?? 0),
        calories_in: Number(parsed.calories_in ?? 0),
        sleep_hours: Number(parsed.sleep_hours ?? 0),
        resetPerformed: false,
      };
    } catch {
      // fall through
    }
  }

  return {
    date: todayDate,
    water_ml: 0,
    calories_in: 0,
    sleep_hours: 0,
    resetPerformed: false,
  };
}
