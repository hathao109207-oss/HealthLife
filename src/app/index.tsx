import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { FoodPickerModal } from '@/components/FoodPickerModal';
import { PageContainer } from '@/components/PageContainer';
import { ProgressBar } from '@/components/ProgressBar';
import {
  calculateMacroTargets,
  FoodItem,
  MacroTotals,
} from '@/constants/foods';
import { useAuth } from '@/contexts/AuthContext';
import { getSystemBroadcasts, SystemBroadcast } from '@/services/adminSystem';
import { DailyLogDTO, healthApi, ProfileDTO } from '@/services/api';
import { getHealthArticles, HealthArticle } from '@/services/contentStore';
import {
  appendJournalActivity,
  DailyGoalItem,
  DailyJournalEntry,
  getDailyJournal,
  listJournalMap,
  saveDailyJournal,
} from '@/services/dailyJournal';
import { enqueueOfflineAction, flushOfflineQueue } from '@/services/offlineSync';
import { getLocalISODate } from '@/utils/dateUtils';
import { calculateSleepMetrics } from '@/utils/healthCalculations';

type LogFilter = 'all' | 'achieved' | 'incomplete' | 'warning';

const TODAY = getLocalISODate();

export default function TodayScreen() {
  const { user, activeDate, wasResetToday } = useAuth();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const activeSection: 'progress' | 'sleep' | 'journal' =
    section === 'sleep' || section === 'journal' ? section : 'progress';
  const [profile, setProfile] = useState<ProfileDTO | null>(null);
  const [logs, setLogs] = useState<DailyLogDTO[]>([]);
  const [filter, setFilter] = useState<LogFilter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);

  const [goals, setGoals] = useState<DailyGoalItem[]>([]);
  const [goalInput, setGoalInput] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteSavedMsg, setNoteSavedMsg] = useState<string | null>(null);
  const [journalMap, setJournalMap] = useState<
    Record<string, DailyJournalEntry>
  >({});
  const [macros, setMacros] = useState<MacroTotals>({
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
  });
  const [foodModalVisible, setFoodModalVisible] = useState(false);

  // Theo dõi giấc ngủ & hiệu suất giấc ngủ
  const [bedTime, setBedTime] = useState('22:30');
  const [wakeTime, setWakeTime] = useState('06:00');
  const [actualSleepInput, setActualSleepInput] = useState('');
  const [sleepEfficiencyInfo, setSleepEfficiencyInfo] = useState<string | null>(null);
  const [broadcasts, setBroadcasts] = useState<SystemBroadcast[]>([]);
  const [articles, setArticles] = useState<HealthArticle[]>([]);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    let loadedLogs: DailyLogDTO[] = [];
    try {
      await flushOfflineQueue();
      const [p, l] = await Promise.all([
        healthApi.getProfile(),
        healthApi.listDailyLogs(),
      ]);
      if (p) setProfile(p);
      setLogs(l);
      loadedLogs = l;
      setOfflineMode(false);
    } catch {
      setOfflineMode(true);
      const localKey = user
        ? `@healthlife/daily_state_${user.id}_${activeDate}`
        : null;
      const localRaw = localKey ? await AsyncStorage.getItem(localKey) : null;
      let localToday: DailyLogDTO = {
        log_date: activeDate,
        water_ml: 0,
        calories_in: 0,
        sleep_hours: 0,
        updated_at: new Date().toISOString(),
      };
      if (localRaw) {
        try {
          const parsed = JSON.parse(localRaw);
          localToday = {
            log_date: activeDate,
            water_ml: Number(parsed.water_ml ?? 0),
            calories_in: Number(parsed.calories_in ?? 0),
            sleep_hours: Number(parsed.sleep_hours ?? 0),
            updated_at: new Date().toISOString(),
          };
        } catch {
          // keep zero
        }
      }
      loadedLogs = [localToday];
      setLogs((prev) => {
        const next = [
          localToday,
          ...prev.filter((item) => item.log_date !== activeDate),
        ];
        loadedLogs = next;
        return next;
      });
    } finally {
      if (user) {
        const todayJournal = await getDailyJournal(user.id, activeDate);
        setGoals(todayJournal.goals);
        setNoteText(todayJournal.note);
        const dates = Array.from(
          new Set([activeDate, ...loadedLogs.map((item) => item.log_date)])
        );
        const map = await listJournalMap(user.id, dates);
        setJournalMap(map);

        const macroRaw = await AsyncStorage.getItem(
          `@healthlife/macros_${user.id}_${activeDate}`
        );
        if (macroRaw) {
          try {
            setMacros(JSON.parse(macroRaw) as MacroTotals);
          } catch {
            setMacros({ proteinG: 0, carbsG: 0, fatG: 0 });
          }
        } else {
          setMacros({ proteinG: 0, carbsG: 0, fatG: 0 });
        }
      }
      setRefreshing(false);
    }
  }, [user, activeDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      getSystemBroadcasts().then((list) =>
        setBroadcasts(
          list.filter(
            (b) => b.targetGroup === 'all' || b.targetGroup === (user?.role ?? 'user')
          )
        )
      );
      getHealthArticles().then(setArticles);
      if (!user) return;
      getDailyJournal(user.id, activeDate).then((entry) => {
        setGoals(entry.goals);
        setNoteText(entry.note);
        setJournalMap((prev) => ({ ...prev, [activeDate]: entry }));
      });
    }, [user, activeDate])
  );

  const targetCalories = profile?.target_calories ?? 2080;
  const targetWater = profile?.target_water_ml ?? 2100;

  const todayLog = useMemo(
    () =>
      logs.find((l) => l.log_date === TODAY) ?? {
        log_date: TODAY,
        water_ml: 0,
        calories_in: 0,
        sleep_hours: 0,
        updated_at: new Date().toISOString(),
      },
    [logs]
  );

  const quickUpdate = async (patch: {
    delta_water_ml?: number;
    delta_calories_in?: number;
    sleep_hours?: number;
  }) => {
    const optimistic: DailyLogDTO = {
      ...todayLog,
      water_ml: Math.max(0, todayLog.water_ml + (patch.delta_water_ml ?? 0)),
      calories_in: Math.max(
        0,
        todayLog.calories_in + (patch.delta_calories_in ?? 0)
      ),
      sleep_hours:
        patch.sleep_hours !== undefined
          ? patch.sleep_hours
          : todayLog.sleep_hours,
      updated_at: new Date().toISOString(),
    };

    setLogs((prev) => [
      optimistic,
      ...prev.filter((item) => item.log_date !== TODAY),
    ]);

    if (user) {
      await AsyncStorage.setItem(
        `@healthlife/daily_state_${user.id}_${TODAY}`,
        JSON.stringify({
          date: TODAY,
          water_ml: optimistic.water_ml,
          calories_in: optimistic.calories_in,
          sleep_hours: optimistic.sleep_hours,
        })
      );

      const parts: string[] = [];
      if (patch.delta_water_ml) {
        parts.push(`💧 Nước +${patch.delta_water_ml}ml (tổng ${optimistic.water_ml}ml)`);
      }
      if (patch.delta_calories_in) {
        parts.push(`🔥 Calo +${patch.delta_calories_in} kcal (tổng ${optimistic.calories_in} kcal)`);
      }
      if (patch.sleep_hours !== undefined) {
        parts.push(`😴 Ngủ: ${optimistic.sleep_hours} giờ`);
      }
      if (parts.length > 0) {
        const updatedJournal = await appendJournalActivity(
          user.id,
          activeDate,
          parts.join(' • ')
        );
        setNoteText(updatedJournal.note);
        setJournalMap((prev) => ({ ...prev, [activeDate]: updatedJournal }));
      }
    }

    try {
      const saved = await healthApi.upsertDailyLog({
        log_date: TODAY,
        ...patch,
      });
      setLogs((prev) => [
        saved,
        ...prev.filter((item) => item.log_date !== TODAY),
      ]);
      setOfflineMode(false);
    } catch {
      await enqueueOfflineAction('UPSERT_DAILY_LOG', {
        log_date: TODAY,
        ...patch,
      });
      setOfflineMode(true);
    }
  };

  const handleSelectFood = async (food: FoodItem, servingMultiplier: number = 1) => {
    const addedCal = Math.round(food.calories * servingMultiplier);
    const addedP = Math.round(food.proteinG * servingMultiplier);
    const addedC = Math.round(food.carbsG * servingMultiplier);
    const addedF = Math.round(food.fatG * servingMultiplier);

    const nextMacros: MacroTotals = {
      proteinG: macros.proteinG + addedP,
      carbsG: macros.carbsG + addedC,
      fatG: macros.fatG + addedF,
    };
    setMacros(nextMacros);
    if (user) {
      await AsyncStorage.setItem(
        `@healthlife/macros_${user.id}_${activeDate}`,
        JSON.stringify(nextMacros)
      );
      const updated = await appendJournalActivity(
        user.id,
        activeDate,
        `🍲 Món ăn: ${servingMultiplier}× ${food.name} (+${addedCal} kcal, P:${addedP}g C:${addedC}g F:${addedF}g)`
      );
      setNoteText(updated.note);
      setJournalMap((prev) => ({ ...prev, [activeDate]: updated }));
    }
    await quickUpdate({ delta_calories_in: addedCal });
  };

  const handleSaveSleep = async () => {
    try {
      const actualVal = actualSleepInput.trim()
        ? Number(actualSleepInput.trim())
        : undefined;
      const res = calculateSleepMetrics({
        bedTime,
        wakeTime,
        actualSleepHours: actualVal,
      });
      setSleepEfficiencyInfo(
        `Nằm giường: ${res.timeInBedHours}h • Thực ngủ: ${res.actualSleepHours}h • Hiệu suất: ${res.efficiencyPercent}% (${res.qualityLabel})`
      );
      await quickUpdate({ sleep_hours: res.actualSleepHours });
      if (user) {
        const updated = await appendJournalActivity(
          user.id,
          activeDate,
          `😴 Giấc ngủ: ${bedTime} → ${wakeTime} (${res.actualSleepHours}h, hiệu suất ${res.efficiencyPercent}% - ${res.qualityLabel})`
        );
        setNoteText(updated.note);
        setJournalMap((prev) => ({ ...prev, [activeDate]: updated }));
      }
    } catch (err) {
      setSleepEfficiencyInfo(
        err instanceof Error ? `⚠️ ${err.message}` : '⚠️ Giờ nhập chưa hợp lệ.'
      );
    }
  };

  const getLogStatus = (item: DailyLogDTO): Exclude<LogFilter, 'all'> => {
    if (
      item.calories_in > targetCalories * 1.15 ||
      (item.sleep_hours > 0 && item.sleep_hours < 5)
    ) {
      return 'warning';
    }
    if (
      item.water_ml >= targetWater &&
      item.calories_in >= targetCalories * 0.75
    ) {
      return 'achieved';
    }
    return 'incomplete';
  };

  const persistJournal = async (nextGoals: DailyGoalItem[], nextNote: string) => {
    if (!user) return;
    const saved = await saveDailyJournal(user.id, {
      date: activeDate,
      goals: nextGoals,
      note: nextNote,
      updatedAt: new Date().toISOString(),
    });
    setJournalMap((prev) => ({ ...prev, [activeDate]: saved }));
  };

  const handleAddGoal = async () => {
    const trimmed = goalInput.trim();
    if (!trimmed) return;
    const nextGoals: DailyGoalItem[] = [
      ...goals,
      { id: `g_${Date.now()}`, title: trimmed, done: false },
    ];
    setGoals(nextGoals);
    setGoalInput('');
    await persistJournal(nextGoals, noteText);
  };

  const handleToggleGoal = async (goalId: string) => {
    const nextGoals = goals.map((g) =>
      g.id === goalId ? { ...g, done: !g.done } : g
    );
    setGoals(nextGoals);
    await persistJournal(nextGoals, noteText);
  };

  const handleDeleteGoal = async (goalId: string) => {
    const nextGoals = goals.filter((g) => g.id !== goalId);
    setGoals(nextGoals);
    await persistJournal(nextGoals, noteText);
  };

  const handleSaveNote = async () => {
    await persistJournal(goals, noteText.trim());
    setNoteSavedMsg('Đã lưu ghi chú tiến độ hôm nay!');
    setTimeout(() => setNoteSavedMsg(null), 2500);
  };

  const filteredLogs = useMemo(() => {
    if (filter === 'all') return logs;
    return logs.filter((item) => getLogStatus(item) === filter);
  }, [logs, filter, targetCalories, targetWater]);

  return (
    <>
      <PageContainer
        title={
          activeSection === 'progress'
            ? '☀️ Tiến Độ & Dinh Dưỡng'
            : activeSection === 'sleep'
              ? '😴 Theo Dõi Giấc Ngủ'
              : '📝 Mục Tiêu & Nhật Ký'
        }
        subtitle={`Xin chào, ${user?.name ?? profile?.name ?? 'Bạn'} • ${TODAY}`}
        refreshing={refreshing}
        onRefresh={loadData}
        rightSlot={
          offlineMode ? (
            <View className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1">
              <Text className="text-[11px] font-bold text-amber-700">
                ⚡ Chế độ cục bộ
              </Text>
            </View>
          ) : undefined
        }>

        {activeSection === 'progress' && (
          <>
            {/* Thông báo từ Quản trị viên */}
            {broadcasts.length > 0 && (
              <View className="mb-4 rounded-2xl border border-sky-200 bg-sky-50 p-3.5">
                <Text className="mb-1.5 text-xs font-extrabold text-sky-900">
                  🔔 Thông báo hệ thống ({broadcasts.length})
                </Text>
                {broadcasts.slice(0, 2).map((b) => (
                  <View key={b.id} className="mt-1 border-t border-sky-100 pt-1.5">
                    <Text className="text-xs font-bold text-sky-900">{b.title}</Text>
                    <Text className="text-xs text-sky-800">{b.message}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Thanh tiến trình mục tiêu ngày */}
            <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-3 text-base font-bold text-slate-900">
                Tiến độ mục tiêu hôm nay
              </Text>
              {wasResetToday && (
                <Text className="mb-2.5 rounded-lg bg-green-50 px-2.5 py-1.5 text-xs text-green-700">
                  🌅 Ngày mới đã được đặt lại về 0. Hãy nhập chỉ số hôm nay của bạn!
                </Text>
              )}

              <ProgressBar
                label="💧 Nước uống"
                current={todayLog.water_ml}
                target={targetWater}
                unit="ml"
                barClassName="bg-sky-600"
              />
              <ProgressBar
                label="🔥 Calo nạp vào"
                current={todayLog.calories_in}
                target={targetCalories}
                unit="kcal"
                barClassName="bg-orange-600"
              />
              <ProgressBar
                label="😴 Giấc ngủ"
                current={todayLog.sleep_hours}
                target={8}
                unit="giờ"
                barClassName="bg-violet-600"
              />

              <View className="mt-2 border-t border-slate-100 pt-3">
                <Text className="mb-2 text-xs font-bold text-slate-600">
                  Dinh dưỡng đa lượng (Protein – Carbs – Fat)
                </Text>
                <ProgressBar
                  label="🥩 Protein"
                  current={macros.proteinG}
                  target={calculateMacroTargets(targetCalories).proteinG}
                  unit="g"
                  barClassName="bg-emerald-600"
                />
                <ProgressBar
                  label="🍚 Carbs"
                  current={macros.carbsG}
                  target={calculateMacroTargets(targetCalories).carbsG}
                  unit="g"
                  barClassName="bg-amber-500"
                />
                <ProgressBar
                  label="🥑 Fat"
                  current={macros.fatG}
                  target={calculateMacroTargets(targetCalories).fatG}
                  unit="g"
                  barClassName="bg-rose-500"
                />
              </View>
            </View>

            {/* Nút cộng nhanh */}
            <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-3 text-base font-bold text-slate-900">
                Ghi nhận nhanh
              </Text>
              <View className="flex-row flex-wrap gap-2">
                <Pressable
                  onPress={() => quickUpdate({ delta_water_ml: 250 })}
                  className="rounded-xl bg-sky-100 px-3.5 py-2.5">
                  <Text className="text-[13px] font-bold text-sky-700">
                    +250ml nước
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => quickUpdate({ delta_water_ml: 500 })}
                  className="rounded-xl bg-sky-100 px-3.5 py-2.5">
                  <Text className="text-[13px] font-bold text-sky-700">
                    +500ml nước
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => quickUpdate({ delta_calories_in: 450 })}
                  className="rounded-xl bg-orange-100 px-3.5 py-2.5">
                  <Text className="text-[13px] font-bold text-orange-700">
                    +1 bữa ăn (450 kcal)
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setFoodModalVisible(true)}
                  className="rounded-xl bg-emerald-100 px-3.5 py-2.5">
                  <Text className="text-[13px] font-bold text-emerald-700">
                    🍲 Chọn món ăn VN
                  </Text>
                </Pressable>
              </View>
            </View>
          </>
        )}

        {activeSection === 'sleep' && (
          <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
            <Text className="mb-2.5 text-base font-bold text-slate-900">
              😴 Theo dõi giấc ngủ & Hiệu suất giấc ngủ
            </Text>
            <View className="mb-3">
              <ProgressBar
                label="Thời lượng ngủ hôm nay"
                current={todayLog.sleep_hours}
                target={8}
                unit="giờ"
                barClassName="bg-violet-600"
              />
            </View>
            <View className="mb-2.5 flex-row gap-2">
              <View className="flex-1">
                <Text className="mb-1 text-xs text-slate-500">Giờ đi ngủ</Text>
                <TextInput
                  value={bedTime}
                  onChangeText={setBedTime}
                  placeholder="22:30"
                  className="rounded-[10px] border border-slate-300 px-2.5 py-2 text-sm"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-xs text-slate-500">Giờ thức dậy</Text>
                <TextInput
                  value={wakeTime}
                  onChangeText={setWakeTime}
                  placeholder="06:00"
                  className="rounded-[10px] border border-slate-300 px-2.5 py-2 text-sm"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-xs text-slate-500">Thực ngủ (giờ)</Text>
                <TextInput
                  value={actualSleepInput}
                  onChangeText={setActualSleepInput}
                  placeholder="VD: 7.0"
                  keyboardType="decimal-pad"
                  className="rounded-[10px] border border-slate-300 px-2.5 py-2 text-sm"
                />
              </View>
            </View>
            {sleepEfficiencyInfo && (
              <Text className="mb-2 rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-800">
                {sleepEfficiencyInfo}
              </Text>
            )}
            <Pressable
              onPress={handleSaveSleep}
              className="items-center rounded-[10px] bg-violet-600 py-2.5">
              <Text className="text-[13px] font-bold text-white">
                Tính hiệu suất & Lưu giấc ngủ
              </Text>
            </Pressable>
          </View>
        )}

        {activeSection === 'journal' && (
          <>
            {/* Mục tiêu & Ghi chú tiến độ hằng ngày */}
            <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
          <Text className="mb-2.5 text-base font-bold text-slate-900">
            📝 Mục tiêu & Nhật ký tiến độ hôm nay
          </Text>

          <View className="mb-2.5 flex-row gap-2">
            <TextInput
              value={goalInput}
              onChangeText={setGoalInput}
              placeholder="Thêm mục tiêu hôm nay (VD: Uống đủ 2L nước)"
              className="flex-1 rounded-[10px] border border-slate-300 px-2.5 py-2 text-[13px]"
            />
            <Pressable
              onPress={handleAddGoal}
              className="justify-center rounded-[10px] bg-green-600 px-3.5">
              <Text className="text-[13px] font-bold text-white">+ Thêm</Text>
            </Pressable>
          </View>

          {goals.length === 0 ? (
            <Text className="mb-3 text-xs italic text-slate-400">
              Chưa có mục tiêu nào cho hôm nay. Hãy thêm mục tiêu đầu tiên!
            </Text>
          ) : (
            <View className="mb-3 gap-1.5">
              {goals.map((g) => (
                <View
                  key={g.id}
                  className={`flex-row items-center justify-between rounded-[10px] border px-2.5 py-2 ${
                    g.done
                      ? 'border-green-200 bg-green-50'
                      : 'border-slate-200 bg-slate-50'
                  }`}>
                  <Pressable
                    onPress={() => handleToggleGoal(g.id)}
                    className="flex-1 flex-row items-center gap-2">
                    <Ionicons
                      name={g.done ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={g.done ? '#16A34A' : '#64748B'}
                    />
                    <Text
                      className={`text-[13px] font-semibold ${
                        g.done
                          ? 'text-green-700 line-through'
                          : 'text-slate-800'
                      }`}>
                      {g.title}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => handleDeleteGoal(g.id)}>
                    <Ionicons name="trash-outline" size={16} color="#DC2626" />
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          <Text className="mb-1.5 text-[13px] font-semibold text-slate-700">
            Ghi chú tiến độ trong ngày
          </Text>
          <TextInput
            value={noteText}
            onChangeText={setNoteText}
            placeholder="Ghi lại cảm nhận, tiến độ ăn uống, tập luyện hôm nay..."
            multiline
            numberOfLines={3}
            className="mb-2 min-h-[74px] rounded-[10px] border border-slate-300 p-2.5 text-[13px]"
            textAlignVertical="top"
          />
          {noteSavedMsg && (
            <Text className="mb-1.5 text-xs font-semibold text-green-700">
              ✅ {noteSavedMsg}
            </Text>
          )}
          <Pressable
            onPress={handleSaveNote}
            className="items-center rounded-[10px] bg-sky-600 py-2.5">
            <Text className="text-[13px] font-bold text-white">
              Lưu ghi chú tiến độ
            </Text>
          </Pressable>
        </View>

        {/* Lịch sử & Bộ lọc */}
        <View className="mb-2.5">
          <Text className="mb-2 text-base font-bold text-slate-900">
            Lịch sử nhật ký
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {(
              [
                { key: 'all', label: 'Tất cả' },
                { key: 'achieved', label: 'Đạt mục tiêu' },
                { key: 'incomplete', label: 'Chưa đạt' },
                { key: 'warning', label: 'Cảnh báo' },
              ] as const
            ).map((item) => (
              <Pressable
                key={item.key}
                onPress={() => setFilter(item.key)}
                className={`rounded-full px-3 py-1.5 ${
                  filter === item.key ? 'bg-green-600' : 'bg-slate-200'
                }`}>
                <Text
                  className={`text-xs font-bold ${
                    filter === item.key ? 'text-white' : 'text-slate-700'
                  }`}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {filteredLogs.map((item) => {
          const status = getLogStatus(item);
          const badge =
            status === 'achieved'
              ? { text: 'Đạt mục tiêu', bg: 'bg-green-100', fg: 'text-green-700' }
              : status === 'warning'
                ? { text: 'Cảnh báo', bg: 'bg-red-100', fg: 'text-red-700' }
                : { text: 'Chưa đạt', bg: 'bg-yellow-100', fg: 'text-yellow-700' };

          return (
            <View
              key={item.log_date}
              className="mb-2.5 rounded-[14px] border border-slate-200 bg-white p-3.5">
              <View className="mb-2 flex-row items-center justify-between">
                <View className="flex-row items-center gap-1.5">
                  <Ionicons name="calendar-outline" size={16} color="#475569" />
                  <Text className="font-bold text-slate-900">
                    {item.log_date}
                  </Text>
                </View>
                <View className={`rounded-full px-2.5 py-[3px] ${badge.bg}`}>
                  <Text className={`text-[11px] font-bold ${badge.fg}`}>
                    {badge.text}
                  </Text>
                </View>
              </View>
              <Text className="text-[13px] text-slate-600">
                💧 {item.water_ml} ml   •   🔥 {item.calories_in} kcal   •   😴{' '}
                {item.sleep_hours} giờ
              </Text>
              {journalMap[item.log_date] &&
                (journalMap[item.log_date].goals.length > 0 ||
                  journalMap[item.log_date].note.length > 0) && (
                  <View className="mt-2 border-t border-slate-100 pt-2">
                    {journalMap[item.log_date].goals.length > 0 && (
                      <Text className="text-xs font-semibold text-green-700">
                        🎯 Mục tiêu:{' '}
                        {
                          journalMap[item.log_date].goals.filter((g) => g.done)
                            .length
                        }
                        /{journalMap[item.log_date].goals.length} hoàn thành
                      </Text>
                    )}
                    {journalMap[item.log_date].note.length > 0 && (
                      <Text className="mt-1 text-xs text-slate-700">
                        📝 {journalMap[item.log_date].note}
                      </Text>
                    )}
                  </View>
                )}
            </View>
          );
        })}
        {/* Kiến thức sức khỏe từ hệ thống */}
        {articles.length > 0 && (
          <View className="mt-2 rounded-2xl border border-slate-200 bg-white p-4">
            <Text className="mb-2 text-base font-bold text-slate-900">
              📰 Kiến thức sức khỏe
            </Text>
            {articles.slice(0, 3).map((a) => (
              <View key={a.id} className="border-t border-slate-100 py-2">
                <Text className="text-xs font-bold text-slate-900">{a.title}</Text>
                <Text className="mt-0.5 text-xs text-slate-600">{a.summary}</Text>
              </View>
            ))}
          </View>
        )}
          </>
        )}
      </PageContainer>

      <FoodPickerModal
        visible={foodModalVisible}
        onClose={() => setFoodModalVisible(false)}
        onSelectFood={handleSelectFood}
      />
    </>
  );
}
