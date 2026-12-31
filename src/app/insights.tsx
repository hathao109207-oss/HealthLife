import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { LiveClockBadge } from '@/components/LiveClockBadge';
import { PageContainer } from '@/components/PageContainer';
import { ChartPoint, TrendBarChart } from '@/components/TrendCharts';
import { useAuth } from '@/contexts/AuthContext';
import {
  DailyLogDTO,
  healthApi,
  ProfileDTO,
  VitalDTO,
  WorkoutSessionDTO,
} from '@/services/api';
import {
  getLastWearableSync,
  getPreferredHealthProvider,
  syncFromHealthPlatform,
  WearableSyncData,
} from '@/services/healthSync';
import {
  AutoNotificationLog,
  DEFAULT_REMINDERS,
  dispatchAutoNotification,
  getAutoNotificationHistory,
  loadReminderSettings,
  ReminderSetting,
  requestNotificationPermission,
  syncScheduledReminders,
} from '@/services/notifications';
import { flushOfflineQueue, getOfflineQueue } from '@/services/offlineSync';
import {
  exportHealthReportCSV,
  exportHealthReportPDF,
} from '@/services/reportExport';
import { calculateBMI, calculateStreak } from '@/utils/healthCalculations';
import { evaluateBadges, getChallengeLeaderboard } from '@/utils/gamification';
import { generateSmartCoachingTips } from '@/utils/smartCoaching';

export default function InsightsScreen() {
  const { user, activeDate } = useAuth();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const activeSection: 'charts' | 'reminders' | 'tools' =
    section === 'reminders' || section === 'tools' ? section : 'charts';
  const [range, setRange] = useState<'week' | 'month'>('week');
  const [profile, setProfile] = useState<ProfileDTO | null>(null);
  const [logs, setLogs] = useState<DailyLogDTO[]>([]);
  const [vitals, setVitals] = useState<VitalDTO[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutSessionDTO[]>([]);
  const [habitDates, setHabitDates] = useState<string[]>([]);
  const [reminders, setReminders] = useState<ReminderSetting[]>(DEFAULT_REMINDERS);
  const [autoNotifHistory, setAutoNotifHistory] = useState<
    AutoNotificationLog[]
  >([]);
  const [pendingQueueCount, setPendingQueueCount] = useState(0);
  const [wearable, setWearable] = useState<WearableSyncData | null>(null);
  const [weightHistory, setWeightHistory] = useState<
    { date: string; weightKg: number }[]
  >([]);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const weightKey = user ? `@healthlife/weight_history_${user.id}` : null;
    const [rem, queue, lastWearable, rawWeight, notifHist] = await Promise.all([
      loadReminderSettings(),
      getOfflineQueue(),
      getLastWearableSync(),
      weightKey ? AsyncStorage.getItem(weightKey) : Promise.resolve(null),
      user ? getAutoNotificationHistory(user.id) : Promise.resolve([]),
    ]);
    setReminders(rem);
    setPendingQueueCount(queue.length);
    setWearable(lastWearable);
    setAutoNotifHistory(notifHist);
    if (rawWeight) {
      try {
        setWeightHistory(JSON.parse(rawWeight));
      } catch {
        setWeightHistory([]);
      }
    }

    try {
      const [p, l, v, w, h] = await Promise.all([
        healthApi.getProfile(),
        healthApi.listDailyLogs(),
        healthApi.listVitals(),
        healthApi.listWorkoutSessions(),
        healthApi.listHabits(activeDate),
      ]);
      setProfile(p);
      setLogs(l);
      setVitals(v);
      setWorkouts(w);
      setHabitDates(h.completedDates);
    } catch {
      // Giữ dữ liệu hiện có khi offline
    }
  }, [activeDate]);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const slicedLogs = useMemo(() => {
    const limit = range === 'week' ? 7 : 30;
    return [...logs].slice(0, limit).reverse();
  }, [logs, range]);

  const waterChartData: ChartPoint[] = useMemo(
    () =>
      slicedLogs.map((l) => ({
        label: l.log_date.slice(5),
        value: l.water_ml,
      })),
    [slicedLogs]
  );

  const caloriesChartData: ChartPoint[] = useMemo(
    () =>
      slicedLogs.map((l) => ({
        label: l.log_date.slice(5),
        value: l.calories_in,
        alert: l.calories_in > (profile?.target_calories ?? 2000) * 1.15,
      })),
    [slicedLogs, profile]
  );

  const sleepChartData: ChartPoint[] = useMemo(
    () =>
      slicedLogs.map((l) => ({
        label: l.log_date.slice(5),
        value: l.sleep_hours,
        alert: l.sleep_hours > 0 && l.sleep_hours < 6,
      })),
    [slicedLogs]
  );

  const weightChartData: ChartPoint[] = useMemo(
    () =>
      weightHistory.slice(range === 'week' ? -7 : -30).map((w) => ({
        label: w.date.slice(5),
        value: w.weightKg,
      })),
    [weightHistory, range]
  );

  const vitalsChartData: ChartPoint[] = useMemo(
    () =>
      [...vitals]
        .slice(0, range === 'week' ? 7 : 14)
        .reverse()
        .map((v) => ({
          label: v.recorded_at.slice(5, 10),
          value: v.systolic,
          alert: v.status_color === 'red',
        })),
    [vitals, range]
  );

  const todayLog = useMemo(
    () => logs.find((l) => l.log_date === activeDate),
    [logs, activeDate]
  );

  const streak = useMemo(
    () => calculateStreak(habitDates, activeDate),
    [habitDates, activeDate]
  );

  const coachingTips = useMemo(() => {
    const bmiVal =
      profile && profile.height_cm > 0 && profile.weight_kg > 0
        ? calculateBMI(profile.weight_kg, profile.height_cm).bmi
        : undefined;
    return generateSmartCoachingTips({
      bmi: bmiVal,
      goal: profile?.goal,
      targetCalories: profile?.target_calories ?? 2080,
      targetWaterMl: profile?.target_water_ml ?? 2100,
      todayWaterMl: todayLog?.water_ml ?? 0,
      todayCaloriesIn: todayLog?.calories_in ?? 0,
      todaySleepHours: todayLog?.sleep_hours ?? 0,
      latestVitalAlert: vitals[0]?.status_color === 'red',
      weeklyWorkoutsCount: workouts.length,
    });
  }, [profile, todayLog, vitals, workouts]);

  const badges = useMemo(
    () =>
      evaluateBadges({
        longestStreak: streak.longestStreak,
        currentStreak: streak.currentStreak,
        totalWorkouts: workouts.length,
        todayWaterMl: todayLog?.water_ml ?? 0,
        targetWaterMl: profile?.target_water_ml ?? 2100,
        vitalsCount: vitals.length,
        userName: user?.name ?? 'Bạn',
      }),
    [streak, workouts, todayLog, profile, vitals, user]
  );

  const leaderboard = useMemo(
    () => getChallengeLeaderboard(user?.name ?? 'Bạn', streak.currentStreak),
    [user, streak.currentStreak]
  );

  const toggleReminder = async (type: ReminderSetting['type']) => {
    const granted = await requestNotificationPermission();
    if (!granted) {
      Alert.alert(
        'Chưa cấp quyền thông báo',
        'Vui lòng bật quyền thông báo để nhận nhắc nhở hằng ngày.'
      );
      return;
    }

    const updated = reminders.map((r) =>
      r.type === type ? { ...r, enabled: !r.enabled } : r
    );
    setReminders(updated);
    const res = await syncScheduledReminders(updated);
    setStatusBanner(
      `Đã lưu lịch nhắc (${res.scheduledCount} nhắc nhở đang bật)`
    );
  };

  const updateReminderTime = async (
    type: ReminderSetting['type'],
    hour: number,
    minute: number
  ) => {
    const safeH = Math.min(23, Math.max(0, Number.isNaN(hour) ? 0 : hour));
    const safeM = Math.min(59, Math.max(0, Number.isNaN(minute) ? 0 : minute));
    const updated = reminders.map((r) =>
      r.type === type ? { ...r, hour: safeH, minute: safeM } : r
    );
    setReminders(updated);
    await syncScheduledReminders(updated);
  };

  const scheduleNextMinute = async (type: ReminderSetting['type']) => {
    const granted = await requestNotificationPermission();
    if (!granted) {
      Alert.alert('Chưa cấp quyền thông báo', 'Vui lòng bật quyền thông báo.');
      return;
    }
    const next = new Date(Date.now() + 60_000);
    const updated = reminders.map((r) =>
      r.type === type
        ? { ...r, enabled: true, hour: next.getHours(), minute: next.getMinutes() }
        : r
    );
    setReminders(updated);
    await syncScheduledReminders(updated);
    setStatusBanner(
      `Đã đặt nhắc nhở tự động lúc ${String(next.getHours()).padStart(2, '0')}:${String(next.getMinutes()).padStart(2, '0')}`
    );
  };

  const sendTestNow = async (item: ReminderSetting) => {
    if (!user) return;
    await requestNotificationPermission();
    const sent = await dispatchAutoNotification(user.id, item);
    setAutoNotifHistory((prev) => [sent, ...prev]);
    setStatusBanner(`Đã gửi thông báo tự động: ${item.title}`);
  };

  const handleFlushSync = async () => {
    const res = await flushOfflineQueue();
    setPendingQueueCount(res.remaining);
    setStatusBanner(
      res.synced > 0
        ? `Đã đồng bộ ${res.synced} thay đổi lên máy chủ!`
        : res.remaining > 0
          ? 'Chưa kết nối được máy chủ, dữ liệu vẫn được giữ an toàn cục bộ.'
          : 'Tất cả dữ liệu đã được đồng bộ.'
    );
    await loadAll();
  };

  const handleWearableSync = async () => {
    const data = await syncFromHealthPlatform();
    setWearable(data);
    setStatusBanner(
      `Đã đồng bộ ${data.steps} bước & ${data.sleepHours}h ngủ từ ${data.provider}`
    );
  };

  const handleExport = async (type: 'csv' | 'pdf') => {
    const payload = {
      userName: user?.name ?? 'Người dùng HealthLife',
      profile,
      logs,
      vitals,
      workouts,
    };
    const res =
      type === 'csv'
        ? await exportHealthReportCSV(payload)
        : await exportHealthReportPDF(payload);
    setStatusBanner(res.message);
  };

  return (
    <PageContainer
      title={
        activeSection === 'charts'
          ? '📊 Biểu Đồ Xu Hướng Sức Khỏe'
          : activeSection === 'reminders'
            ? '🔔 Nhắc Nhở Tự Động (Thời Gian Thực)'
            : '🤖 Coaching, Huy Hiệu & Báo Cáo'
      }
      subtitle="Phân tích dữ liệu sức khỏe, tự động nhắc lịch và xuất báo cáo cá nhân"
      rightSlot={
        activeSection === 'charts' ? (
          <View className="flex-row gap-1 rounded-full bg-slate-200 p-1">
            {(['week', 'month'] as const).map((r) => (
              <Pressable
                key={r}
                onPress={() => setRange(r)}
                className={`rounded-full px-3.5 py-1.5 ${
                  range === r ? 'bg-emerald-600 shadow-sm' : ''
                }`}>
                <Text
                  className={`text-xs font-bold ${
                    range === r ? 'text-white' : 'text-slate-700'
                  }`}>
                  {r === 'week' ? 'Tuần' : 'Tháng'}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : activeSection === 'reminders' ? (
          <LiveClockBadge />
        ) : undefined
      }>

        {statusBanner && (
          <View className="mb-3 rounded-xl border border-green-200 bg-green-50 p-3">
            <Text className="text-xs font-semibold text-green-800">
              ✅ {statusBanner}
            </Text>
          </View>
        )}

        {/* Giai đoạn 2.1 & 2.4: Biểu đồ xu hướng & Đồng bộ */}
        {activeSection === 'charts' && (
          <>
        <View className="mb-4 flex-row items-center justify-between rounded-2xl border border-slate-200 bg-white p-3.5">
          <View className="flex-1 pr-2">
            <Text className="text-sm font-bold text-slate-900">
              🔄 Đồng bộ Offline-first
            </Text>
            <Text className="text-xs text-slate-500">
              {pendingQueueCount > 0
                ? `${pendingQueueCount} thao tác đang chờ đồng bộ lên máy chủ`
                : 'Dữ liệu cục bộ và máy chủ đã khớp'}
            </Text>
          </View>
          <Pressable
            onPress={handleFlushSync}
            className="rounded-xl bg-sky-600 px-3 py-2">
            <Text className="text-xs font-bold text-white">Đồng bộ ngay</Text>
          </Pressable>
        </View>

        {/* Giai đoạn 2.1: Biểu đồ xu hướng sức khỏe */}
        <TrendBarChart
          title="💧 Xu hướng Nước uống"
          subtitle={range === 'week' ? '7 ngày gần nhất' : '30 ngày gần nhất'}
          unit="ml"
          data={waterChartData}
          targetValue={profile?.target_water_ml ?? 2100}
          barClassName="bg-sky-500"
        />
        <TrendBarChart
          title="🔥 Xu hướng Calo nạp vào"
          subtitle="Cột đỏ khi vượt 115% hạn mức"
          unit="kcal"
          data={caloriesChartData}
          targetValue={profile?.target_calories ?? 2080}
          barClassName="bg-orange-500"
        />
        <TrendBarChart
          title="😴 Xu hướng Giấc ngủ"
          subtitle="Đơn vị giờ (cột đỏ khi < 6h)"
          unit="giờ"
          data={sleepChartData}
          targetValue={8}
          barClassName="bg-violet-500"
        />
        <TrendBarChart
          title="⚖️ Xu hướng Cân nặng"
          subtitle="Cập nhật mỗi khi lưu hồ sơ thể chất"
          unit="kg"
          data={weightChartData}
          barClassName="bg-teal-600"
        />
        <TrendBarChart
          title="🩺 Xu hướng Huyết áp tâm thu"
          subtitle="Đơn vị mmHg"
          unit="mmHg"
          data={vitalsChartData}
          targetValue={120}
          barClassName="bg-emerald-500"
        />

        {/* Giai đoạn 3.1: Smart Coaching */}
        </>
        )}

        {activeSection === 'tools' && (
          <>
        <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
          <Text className="mb-2.5 text-base font-bold text-slate-900">
            🤖 Gợi ý cá nhân hóa (Smart Coaching)
          </Text>
          {coachingTips.map((tip) => (
            <View
              key={tip.id}
              className={`mb-2 rounded-xl border p-3 ${
                tip.priority === 'high'
                  ? 'border-red-200 bg-red-50'
                  : tip.priority === 'medium'
                    ? 'border-amber-200 bg-amber-50'
                    : 'border-emerald-200 bg-emerald-50'
              }`}>
              <Text className="text-xs font-extrabold text-slate-800">
                [{tip.category}] {tip.title}
              </Text>
              <Text className="mt-1 text-xs text-slate-700">{tip.advice}</Text>
            </View>
          ))}
        </View>

        {/* Giai đoạn 2.2: Thông báo nhắc nhở thông minh theo thời gian thực */}
        </>
        )}

        {activeSection === 'reminders' && (
        <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
          <View className="mb-2.5 flex-row items-center justify-between">
            <Text className="text-base font-bold text-slate-900">
              Cấu hình lịch nhắc hằng ngày
            </Text>
            <LiveClockBadge />
          </View>
          {reminders.map((item) => (
            <View
              key={item.type}
              className="border-t border-slate-100 py-3">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-2">
                  <Text className="text-sm font-semibold text-slate-900">
                    {item.title}
                  </Text>
                  <Text className="text-xs text-slate-500">{item.body}</Text>
                </View>
                <Switch
                  value={item.enabled}
                  onValueChange={() => toggleReminder(item.type)}
                  trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                  thumbColor={item.enabled ? '#16A34A' : '#F8FAFC'}
                />
              </View>

              <View className="mt-2 flex-row flex-wrap items-center gap-2">
                <Text className="text-xs font-semibold text-slate-600">Giờ:</Text>
                <TextInput
                  value={String(item.hour).padStart(2, '0')}
                  onChangeText={(t) =>
                    updateReminderTime(item.type, Number(t), item.minute)
                  }
                  keyboardType="numeric"
                  maxLength={2}
                  className="w-11 rounded-lg border border-slate-300 px-2 py-1 text-center text-xs font-bold"
                />
                <Text className="text-xs font-bold text-slate-700">:</Text>
                <TextInput
                  value={String(item.minute).padStart(2, '0')}
                  onChangeText={(t) =>
                    updateReminderTime(item.type, item.hour, Number(t))
                  }
                  keyboardType="numeric"
                  maxLength={2}
                  className="w-11 rounded-lg border border-slate-300 px-2 py-1 text-center text-xs font-bold"
                />
                <Pressable
                  onPress={() => scheduleNextMinute(item.type)}
                  className="rounded-lg bg-sky-100 px-2.5 py-1">
                  <Text className="text-[11px] font-bold text-sky-700">
                    +1 phút (Test)
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => sendTestNow(item)}
                  className="rounded-lg bg-emerald-100 px-2.5 py-1">
                  <Text className="text-[11px] font-bold text-emerald-700">
                    Gửi ngay
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}

          {autoNotifHistory.length > 0 && (
            <View className="mt-2 border-t border-slate-200 pt-2.5">
              <Text className="mb-1.5 text-xs font-bold text-slate-700">
                📬 Thông báo tự động đã gửi ({autoNotifHistory.length})
              </Text>
              {autoNotifHistory.slice(0, 5).map((n) => (
                <Text key={n.id} className="mt-0.5 text-[11px] text-slate-600">
                  • [{new Date(n.sentAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}] {n.title}
                </Text>
              ))}
            </View>
          )}
        </View>
        )}

        {activeSection === 'tools' && (
          <>
        {/* Giai đoạn 3.2: Đồng bộ thiết bị đeo & Nền tảng sức khỏe */}
        <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="text-base font-bold text-slate-900">
              ⌚ {getPreferredHealthProvider()}
            </Text>
            <Pressable
              onPress={handleWearableSync}
              className="rounded-xl bg-emerald-600 px-3 py-1.5">
              <Text className="text-xs font-bold text-white">Kết nối & Đồng bộ</Text>
            </Pressable>
          </View>
          {wearable ? (
            <Text className="text-xs text-slate-600">
              👣 {wearable.steps} bước • 🔥 {wearable.activeCalories} kcal vận động • ❤️ {wearable.avgHeartRate} bpm • 😴 {wearable.sleepHours}h ngủ
            </Text>
          ) : (
            <Text className="text-xs italic text-slate-400">
              Bấm “Kết nối & Đồng bộ” để lấy số bước chân, nhịp tim và giấc ngủ từ thiết bị.
            </Text>
          )}
        </View>

        {/* Giai đoạn 3.3: Xuất báo cáo sức khỏe PDF/CSV */}
        <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
          <Text className="mb-2 text-base font-bold text-slate-900">
            📄 Xuất báo cáo sức khỏe cho bác sĩ
          </Text>
          <View className="flex-row gap-2.5">
            <Pressable
              onPress={() => handleExport('csv')}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5">
              <Ionicons name="download-outline" size={16} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white">Xuất CSV</Text>
            </Pressable>
            <Pressable
              onPress={() => handleExport('pdf')}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5">
              <Ionicons name="document-text-outline" size={16} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white">In / Lưu PDF</Text>
            </Pressable>
          </View>
        </View>

        {/* Giai đoạn 3.4: Gamification (Huy hiệu & Thử thách cộng đồng) */}
        <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
          <Text className="mb-3 text-base font-bold text-slate-900">
            🏆 Huy hiệu thành tích (Badges)
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {badges.map((b) => (
              <View
                key={b.id}
                className={`w-[48%] rounded-xl border p-2.5 ${
                  b.unlocked
                    ? 'border-amber-300 bg-amber-50'
                    : 'border-slate-200 bg-slate-50 opacity-75'
                }`}>
                <Text className="text-xl">{b.icon}</Text>
                <Text className="mt-1 text-xs font-bold text-slate-900">
                  {b.title}
                </Text>
                <Text className="mt-0.5 text-[11px] text-slate-500">
                  {b.progressText}
                </Text>
              </View>
            ))}
          </View>

          <Text className="mb-2 mt-4 text-sm font-bold text-slate-900">
            🤝 Thử thách Streak cùng gia đình & bạn bè
          </Text>
          {leaderboard.map((m, idx) => (
            <View
              key={m.name}
              className={`mb-1.5 flex-row items-center justify-between rounded-xl px-3 py-2 ${
                m.isCurrentUser ? 'bg-green-50' : 'bg-slate-50'
              }`}>
              <Text className="text-xs font-semibold text-slate-800">
                #{idx + 1} {m.name}
              </Text>
              <Text className="text-xs font-extrabold text-orange-600">
                🔥 {m.streakDays} ngày
              </Text>
            </View>
          ))}
        </View>
          </>
        )}
    </PageContainer>
  );
}
