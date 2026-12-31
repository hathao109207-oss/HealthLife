import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { PageContainer } from '@/components/PageContainer';
import {
  EXERCISE_LIBRARY,
  ExerciseTemplate,
  MUSCLE_GROUPS,
  MuscleGroup,
} from '@/constants/health';
import { useAuth } from '@/contexts/AuthContext';
import {
  healthApi,
  WorkoutPlanDTO,
  WorkoutSessionDTO,
} from '@/services/api';
import { getManagedExercises } from '@/services/contentStore';
import { appendJournalActivity } from '@/services/dailyJournal';
import { enqueueOfflineAction } from '@/services/offlineSync';
import { calculateRunningWalkingMetrics } from '@/utils/healthCalculations';

const DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export default function WorkoutScreen() {
  const { user, activeDate } = useAuth();
  const router = useRouter();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const activeSection: 'active' | 'planner' =
    section === 'planner' ? 'planner' : 'active';

  const [selectedDay, setSelectedDay] = useState<string>('T2');
  const [selectedGroup, setSelectedGroup] = useState<MuscleGroup>('Ngực');
  const [plans, setPlans] = useState<WorkoutPlanDTO[]>([]);
  const [sessions, setSessions] = useState<WorkoutSessionDTO[]>([]);
  const [exerciseLibrary, setExerciseLibrary] =
    useState<ExerciseTemplate[]>(EXERCISE_LIBRARY);

  const [activeExercise, setActiveExercise] = useState<ExerciseTemplate>(
    EXERCISE_LIBRARY[0]
  );
  const [phase, setPhase] = useState<'work' | 'rest'>('work');
  const [secondsLeft, setSecondsLeft] = useState(
    EXERCISE_LIBRARY[0].defaultDurationSec
  );
  const [isRunning, setIsRunning] = useState(false);
  const phaseEndAtRef = useRef<number | null>(null);

  // Tính tốc độ chạy / đi bộ & Calo tiêu hao
  const [cardioMode, setCardioMode] = useState<'walk' | 'run'>('walk');
  const [distanceKm, setDistanceKm] = useState('');
  const [durationMin, setDurationMin] = useState('');
  const [userWeightKg, setUserWeightKg] = useState<number>(60);

  const plansStorageKey = user
    ? `@healthlife/workout_plans_${user.id}`
    : '@healthlife/workout_plans_guest';
  const customExercisesKey = user
    ? `@healthlife/custom_exercises_${user.id}`
    : '@healthlife/custom_exercises_guest';

  // Bài tập do user tự nhập
  const [customName, setCustomName] = useState('');
  const [customGroup, setCustomGroup] = useState<MuscleGroup>('Cardio');
  const [customDurationSec, setCustomDurationSec] = useState('45');
  const [customRestSec, setCustomRestSec] = useState('30');
  const [customCalPerMin, setCustomCalPerMin] = useState('7');
  const [customExercises, setCustomExercises] = useState<ExerciseTemplate[]>([]);

  const loadWorkoutData = useCallback(async () => {
    const [managedList, customRaw, localPlansRaw] = await Promise.all([
      getManagedExercises(),
      AsyncStorage.getItem(customExercisesKey),
      AsyncStorage.getItem(plansStorageKey),
    ]);

    let customList: ExerciseTemplate[] = [];
    if (customRaw) {
      try {
        const parsed = JSON.parse(customRaw) as ExerciseTemplate[];
        if (Array.isArray(parsed)) customList = parsed;
      } catch {
        customList = [];
      }
    }
    setCustomExercises(customList);
    setExerciseLibrary([...customList, ...managedList]);

    if (localPlansRaw) {
      try {
        const parsed = JSON.parse(localPlansRaw) as WorkoutPlanDTO[];
        if (Array.isArray(parsed)) setPlans(parsed);
      } catch {
        // ignore parse error
      }
    }

    try {
      const [p, s, prof] = await Promise.all([
        healthApi.listWorkoutPlans(),
        healthApi.listWorkoutSessions(),
        healthApi.getProfile(),
      ]);
      if (p.length > 0 || !localPlansRaw) {
        setPlans(p);
        await AsyncStorage.setItem(plansStorageKey, JSON.stringify(p));
      }
      setSessions(s);
      if (prof?.weight_kg) {
        setUserWeightKg(prof.weight_kg);
      }
    } catch {
      // Giữ trạng thái cục bộ nếu server chưa chạy
    }
  }, [plansStorageKey, customExercisesKey]);

  useEffect(() => {
    loadWorkoutData();
  }, [loadWorkoutData]);

  useEffect(() => {
    if (!isRunning) {
      phaseEndAtRef.current = null;
      return;
    }
    if (!phaseEndAtRef.current) {
      phaseEndAtRef.current = Date.now() + secondsLeft * 1000;
    }

    const timer = setInterval(() => {
      const endAt = phaseEndAtRef.current;
      if (!endAt) return;
      const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (remaining > 0) {
        setSecondsLeft(remaining);
        return;
      }
      if (phase === 'work') {
        setPhase('rest');
        phaseEndAtRef.current = Date.now() + activeExercise.defaultRestSec * 1000;
        setSecondsLeft(activeExercise.defaultRestSec);
      } else {
        phaseEndAtRef.current = null;
        setIsRunning(false);
        setSecondsLeft(0);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [isRunning, phase, activeExercise, secondsLeft]);

  const startExercise = (ex: ExerciseTemplate) => {
    setActiveExercise(ex);
    setPhase('work');
    setSecondsLeft(ex.defaultDurationSec);
    phaseEndAtRef.current = Date.now() + ex.defaultDurationSec * 1000;
    setIsRunning(true);
    if (activeSection !== 'active') {
      router.replace('/workout?section=active');
    }
  };

  const completeSession = async () => {
    setIsRunning(false);
    const duration = activeExercise.defaultDurationSec;
    const burned = Math.max(
      5,
      Math.round((duration / 60) * activeExercise.caloriesPerMin)
    );
    try {
      const saved = await healthApi.createWorkoutSession({
        exercise_name: activeExercise.name,
        muscle_group: activeExercise.muscleGroup,
        duration_sec: duration,
        calories_burned: burned,
      });
      setSessions((prev) => [saved, ...prev]);
    } catch {
      setSessions((prev) => [
        {
          id: Date.now(),
          exercise_name: activeExercise.name,
          muscle_group: activeExercise.muscleGroup,
          duration_sec: duration,
          calories_burned: burned,
          completed_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      await enqueueOfflineAction('CREATE_WORKOUT_SESSION', {
        exercise_name: activeExercise.name,
        muscle_group: activeExercise.muscleGroup,
        duration_sec: duration,
        calories_burned: burned,
      });
    }
    setPhase('work');
    setSecondsLeft(activeExercise.defaultDurationSec);

    if (user) {
      await appendJournalActivity(
        user.id,
        activeDate,
        `🏋️ Tập luyện: Hoàn thành "${activeExercise.name}" (${duration}s, ~${burned} kcal)`
      );
    }
  };

  const savePlansLocal = async (nextPlans: WorkoutPlanDTO[]) => {
    setPlans(nextPlans);
    await AsyncStorage.setItem(plansStorageKey, JSON.stringify(nextPlans));
  };

  const addPlan = async (ex: ExerciseTemplate) => {
    try {
      const created = await healthApi.createWorkoutPlan({
        day_of_week: selectedDay,
        exercise_id: ex.id,
        exercise_name: ex.name,
        muscle_group: ex.muscleGroup,
        duration_sec: ex.defaultDurationSec,
        rest_sec: ex.defaultRestSec,
      });
      await savePlansLocal([created, ...plans]);
    } catch {
      await savePlansLocal([
        {
          id: Date.now(),
          day_of_week: selectedDay,
          exercise_id: ex.id,
          exercise_name: ex.name,
          muscle_group: ex.muscleGroup,
          duration_sec: ex.defaultDurationSec,
          rest_sec: ex.defaultRestSec,
        },
        ...plans,
      ]);
    }
  };

  const removePlan = async (id: number) => {
    await savePlansLocal(plans.filter((p) => p.id !== id));
    try {
      await healthApi.deleteWorkoutPlan(id);
    } catch {
      // ignore offline
    }
  };

  const buildCustomTemplate = (): ExerciseTemplate | null => {
    const trimmed = customName.trim();
    if (!trimmed) return null;
    const dur = Math.max(10, Number(customDurationSec) || 45);
    const rest = Math.max(5, Number(customRestSec) || 30);
    const cal = Math.max(1, Number(customCalPerMin) || 6.5);
    return {
      id: `custom_${Date.now()}`,
      name: trimmed,
      muscleGroup: customGroup,
      defaultDurationSec: dur,
      defaultRestSec: rest,
      caloriesPerMin: cal,
    };
  };

  const saveCustomExerciseToLibrary = async (
    tpl: ExerciseTemplate
  ): Promise<void> => {
    const nextCustom = [tpl, ...customExercises];
    setCustomExercises(nextCustom);
    setExerciseLibrary((prev) => [tpl, ...prev]);
    await AsyncStorage.setItem(customExercisesKey, JSON.stringify(nextCustom));
  };

  const handleAddCustomToPlan = async () => {
    const tpl = buildCustomTemplate();
    if (!tpl) return;
    await saveCustomExerciseToLibrary(tpl);
    await addPlan(tpl);
    setSelectedGroup(tpl.muscleGroup);
    setCustomName('');
  };

  const handleStartCustomNow = async () => {
    const tpl = buildCustomTemplate();
    if (!tpl) return;
    await saveCustomExerciseToLibrary(tpl);
    setCustomName('');
    startExercise(tpl);
  };

  const handleDeleteCustomExercise = async (id: string) => {
    const nextCustom = customExercises.filter((e) => e.id !== id);
    setCustomExercises(nextCustom);
    setExerciseLibrary((prev) => prev.filter((e) => e.id !== id));
    await AsyncStorage.setItem(customExercisesKey, JSON.stringify(nextCustom));
  };

  const weeklyStats = useMemo(() => {
    const totalSessions = sessions.length;
    const totalMinutes = Math.round(
      sessions.reduce((sum, s) => sum + s.duration_sec, 0) / 60
    );
    const totalCalories = sessions.reduce(
      (sum, s) => sum + s.calories_burned,
      0
    );
    return { totalSessions, totalMinutes, totalCalories };
  }, [sessions]);

  const exercisesByGroup = useMemo(
    () => exerciseLibrary.filter((e) => e.muscleGroup === selectedGroup),
    [selectedGroup, exerciseLibrary]
  );

  const dayPlans = useMemo(
    () => plans.filter((p) => p.day_of_week === selectedDay),
    [plans, selectedDay]
  );

  const planCountByDay = useMemo(() => {
    const counts: Record<string, number> = {};
    plans.forEach((p) => {
      counts[p.day_of_week] = (counts[p.day_of_week] ?? 0) + 1;
    });
    return counts;
  }, [plans]);

  const cardioMetrics = useMemo(() => {
    const dist = Number(distanceKm);
    const dur = Number(durationMin);
    if (!dist || !dur || dist <= 0 || dur <= 0) return null;
    return calculateRunningWalkingMetrics({
      activity: cardioMode,
      distanceKm: dist,
      durationMin: dur,
      weightKg: userWeightKg,
    });
  }, [cardioMode, distanceKm, durationMin, userWeightKg]);

  const saveCardioSession = async () => {
    if (!cardioMetrics) return;
    const label = cardioMode === 'walk' ? 'Đi bộ' : 'Chạy bộ';
    const name = `${label} ${distanceKm} km (${cardioMetrics.speedKmh} km/h)`;
    const durationSec = Math.round(Number(durationMin) * 60);

    try {
      const saved = await healthApi.createWorkoutSession({
        exercise_name: name,
        muscle_group: 'Cardio',
        duration_sec: durationSec,
        calories_burned: cardioMetrics.estimatedCalories,
      });
      setSessions((prev) => [saved, ...prev]);
    } catch {
      setSessions((prev) => [
        {
          id: Date.now(),
          exercise_name: name,
          muscle_group: 'Cardio',
          duration_sec: durationSec,
          calories_burned: cardioMetrics.estimatedCalories,
          completed_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      await enqueueOfflineAction('CREATE_WORKOUT_SESSION', {
        exercise_name: name,
        muscle_group: 'Cardio',
        duration_sec: durationSec,
        calories_burned: cardioMetrics.estimatedCalories,
      });
    }

    if (user) {
      await appendJournalActivity(
        user.id,
        activeDate,
        `🏃 ${name} • Pace ${cardioMetrics.paceMinPerKm} ph/km • ~${cardioMetrics.estimatedCalories} kcal`
      );
    }
    setDistanceKm('');
    setDurationMin('');
  };

  return (
    <PageContainer
      title={
        activeSection === 'active'
          ? '🏋️ Đồng Hồ Tập & Chạy/Đi Bộ'
          : '📅 Lịch Tập Theo Thứ & Thư Viện'
      }
      subtitle="Theo dõi thời gian tập luyện, nghỉ giữa hiệp và tự động đề xuất lịch tập theo thể trạng">
      {/* Thống kê khối lượng tập */}
      {activeSection === 'active' && (
        <>
          <View className="mb-4 flex-row gap-2.5">
            <View className="flex-1 items-center rounded-[14px] border border-slate-200 bg-white p-3">
              <Text className="text-xl font-extrabold text-green-600">
                {weeklyStats.totalSessions}
              </Text>
              <Text className="text-xs text-slate-500">Buổi tập</Text>
            </View>
            <View className="flex-1 items-center rounded-[14px] border border-slate-200 bg-white p-3">
              <Text className="text-xl font-extrabold text-sky-600">
                {weeklyStats.totalMinutes}p
              </Text>
              <Text className="text-xs text-slate-500">Thời gian</Text>
            </View>
            <View className="flex-1 items-center rounded-[14px] border border-slate-200 bg-white p-3">
              <Text className="text-xl font-extrabold text-orange-600">
                {weeklyStats.totalCalories}
              </Text>
              <Text className="text-xs text-slate-500">kcal tiêu hao</Text>
            </View>
          </View>

          {/* Active Workout Timer */}
          <View className="mb-4 rounded-[18px] bg-slate-900 p-[18px]">
            <Text className="text-xs font-bold text-slate-400">
              {phase === 'work' ? '🔥 ĐANG TẬP LUYỆN' : '😮‍💨 THỜI GIAN NGHỈ'}
            </Text>
            <Text className="mt-1 text-lg font-bold text-white">
              {activeExercise.name}
            </Text>
            <Text
              className={`my-2.5 text-[44px] font-extrabold ${
                phase === 'work' ? 'text-green-400' : 'text-sky-400'
              }`}>
              00:{String(secondsLeft).padStart(2, '0')}
            </Text>
            <View className="flex-row gap-2.5">
              <Pressable
                onPress={() => setIsRunning((r) => !r)}
                className={`flex-1 items-center rounded-[10px] py-2.5 ${
                  isRunning ? 'bg-yellow-500' : 'bg-green-600'
                }`}>
                <Text className="font-bold text-white">
                  {isRunning ? 'Tạm dừng' : 'Bắt đầu'}
                </Text>
              </Pressable>
              <Pressable
                onPress={completeSession}
                className="flex-1 items-center rounded-[10px] bg-sky-600 py-2.5">
                <Text className="font-bold text-white">Hoàn thành</Text>
              </Pressable>
            </View>
          </View>

          {/* Tính tốc độ chạy / đi bộ & Calo tiêu hao */}
          <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
            <Text className="mb-2.5 text-base font-bold text-slate-900">
              🏃 Tính tốc độ chạy / đi bộ & Calo tiêu hao
            </Text>
            <View className="mb-2.5 flex-row gap-2">
              {(
                [
                  { key: 'walk', label: 'Đi bộ' },
                  { key: 'run', label: 'Chạy bộ' },
                ] as const
              ).map((item) => (
                <Pressable
                  key={item.key}
                  onPress={() => setCardioMode(item.key)}
                  className={`flex-1 items-center rounded-[10px] py-2 ${
                    cardioMode === item.key ? 'bg-slate-900' : 'bg-slate-100'
                  }`}>
                  <Text
                    className={`text-xs font-bold ${
                      cardioMode === item.key ? 'text-white' : 'text-slate-700'
                    }`}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View className="mb-2.5 flex-row gap-2.5">
              <View className="flex-1">
                <Text className="mb-1 text-xs text-slate-500">
                  Quãng đường (km)
                </Text>
                <TextInput
                  value={distanceKm}
                  onChangeText={setDistanceKm}
                  placeholder="VD: 3.5"
                  keyboardType="decimal-pad"
                  className="rounded-[10px] border border-slate-300 px-2.5 py-2 text-sm"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-xs text-slate-500">
                  Thời gian (phút)
                </Text>
                <TextInput
                  value={durationMin}
                  onChangeText={setDurationMin}
                  placeholder="VD: 30"
                  keyboardType="numeric"
                  className="rounded-[10px] border border-slate-300 px-2.5 py-2 text-sm"
                />
              </View>
            </View>
            {cardioMetrics && (
              <View className="mb-2.5 rounded-xl bg-emerald-50 p-2.5">
                <Text className="text-xs font-bold text-emerald-800">
                  Tốc độ: {cardioMetrics.speedKmh} km/h • Pace:{' '}
                  {cardioMetrics.paceMinPerKm} phút/km • Tiêu hao: ~
                  {cardioMetrics.estimatedCalories} kcal
                </Text>
              </View>
            )}
            <Pressable
              onPress={saveCardioSession}
              disabled={!cardioMetrics}
              className={`items-center rounded-[10px] py-2.5 ${
                cardioMetrics ? 'bg-green-600' : 'bg-slate-200'
              }`}>
              <Text
                className={`text-[13px] font-bold ${
                  cardioMetrics ? 'text-white' : 'text-slate-400'
                }`}>
                Lưu buổi {cardioMode === 'walk' ? 'đi bộ' : 'chạy bộ'}
              </Text>
            </Pressable>
          </View>
        </>
      )}

      {/* Lập kế hoạch theo thứ & nhóm cơ */}
      {activeSection === 'planner' && (
        <>
          {/* Tự nhập bài tập tùy chỉnh của người dùng */}
          <View className="mb-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <Text className="mb-1 text-base font-bold text-slate-900">
              ➕ Tự nhập bài tập của bạn
            </Text>
            <Text className="mb-3 text-xs text-slate-500">
              Tạo bài tập bất kỳ theo ý muốn (nhảy dây, yoga, bơi lội, kéo xà...) để lưu vào thư viện, thêm vào lịch hoặc tập ngay.
            </Text>

            <TextInput
              value={customName}
              onChangeText={setCustomName}
              placeholder="Tên bài tập (VD: Nhảy dây tốc độ cao)"
              className="mb-2.5 rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm"
            />

            <View className="mb-2.5 flex-row flex-wrap gap-1.5">
              {MUSCLE_GROUPS.map((g) => (
                <Pressable
                  key={g}
                  onPress={() => setCustomGroup(g)}
                  className={`rounded-full px-3 py-1.5 ${
                    customGroup === g ? 'bg-slate-900' : 'bg-slate-100'
                  }`}>
                  <Text
                    className={`text-xs font-bold ${
                      customGroup === g ? 'text-white' : 'text-slate-700'
                    }`}>
                    {g}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View className="mb-3 flex-row gap-2">
              <View className="flex-1">
                <Text className="mb-1 text-[11px] font-semibold text-slate-600">
                  Tập (giây)
                </Text>
                <TextInput
                  value={customDurationSec}
                  onChangeText={setCustomDurationSec}
                  keyboardType="numeric"
                  className="rounded-xl border border-slate-300 bg-slate-50/50 px-2.5 py-2 text-xs"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-[11px] font-semibold text-slate-600">
                  Nghỉ (giây)
                </Text>
                <TextInput
                  value={customRestSec}
                  onChangeText={setCustomRestSec}
                  keyboardType="numeric"
                  className="rounded-xl border border-slate-300 bg-slate-50/50 px-2.5 py-2 text-xs"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-[11px] font-semibold text-slate-600">
                  kcal / phút
                </Text>
                <TextInput
                  value={customCalPerMin}
                  onChangeText={setCustomCalPerMin}
                  keyboardType="decimal-pad"
                  className="rounded-xl border border-slate-300 bg-slate-50/50 px-2.5 py-2 text-xs"
                />
              </View>
            </View>

            <View className="flex-row gap-2">
              <Pressable
                onPress={handleAddCustomToPlan}
                disabled={!customName.trim()}
                className={`flex-1 items-center rounded-xl py-2.5 ${
                  customName.trim() ? 'bg-sky-600' : 'bg-slate-200'
                }`}>
                <Text
                  className={`text-xs font-bold ${
                    customName.trim() ? 'text-white' : 'text-slate-400'
                  }`}>
                  + Thêm vào lịch {selectedDay}
                </Text>
              </Pressable>
              <Pressable
                onPress={handleStartCustomNow}
                disabled={!customName.trim()}
                className={`flex-1 items-center rounded-xl py-2.5 ${
                  customName.trim() ? 'bg-emerald-600' : 'bg-slate-200'
                }`}>
                <Text
                  className={`text-xs font-bold ${
                    customName.trim() ? 'text-white' : 'text-slate-400'
                  }`}>
                  Tập ngay
                </Text>
              </Pressable>
            </View>
          </View>

          <View className="mb-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <Text className="mb-2.5 text-base font-bold text-slate-900">
              Lịch tập theo ngày & Thư viện bài tập
            </Text>

            <View className="mb-3 flex-row gap-1.5">
              {DAYS.map((d) => {
                const count = planCountByDay[d] ?? 0;
                return (
                  <Pressable
                    key={d}
                    onPress={() => setSelectedDay(d)}
                    className={`flex-1 items-center rounded-lg py-[7px] ${
                      selectedDay === d ? 'bg-slate-900' : 'bg-slate-200'
                    }`}>
                    <Text
                      className={`text-xs font-bold ${
                        selectedDay === d ? 'text-white' : 'text-slate-700'
                      }`}>
                      {d}
                      {count > 0 ? ` (${count})` : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View className="mb-3 flex-row gap-2">
              {MUSCLE_GROUPS.map((g) => (
                <Pressable
                  key={g}
                  onPress={() => setSelectedGroup(g)}
                  className={`rounded-full px-3 py-1.5 ${
                    selectedGroup === g ? 'bg-green-600' : 'bg-slate-100'
                  }`}>
                  <Text
                    className={`text-xs font-bold ${
                      selectedGroup === g ? 'text-white' : 'text-slate-700'
                    }`}>
                    {g}
                  </Text>
                </Pressable>
              ))}
            </View>

            {exercisesByGroup.map((ex) => {
              const isUserCustom = ex.id.startsWith('custom_');
              return (
              <View
                key={ex.id}
                className="flex-row items-center justify-between border-t border-slate-100 py-2.5">
                <View className="flex-1 pr-2">
                  <View className="flex-row items-center gap-1.5">
                    <Text className="font-bold text-slate-900">{ex.name}</Text>
                    {isUserCustom && (
                      <Text className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-700">
                        Tự tạo
                      </Text>
                    )}
                  </View>
                  <Text className="text-xs text-slate-500">
                    {ex.defaultDurationSec}s tập • {ex.defaultRestSec}s nghỉ
                  </Text>
                </View>
                <View className="flex-row items-center gap-1.5">
                  <Pressable
                    onPress={() => startExercise(ex)}
                    className="rounded-lg bg-green-100 px-2.5 py-1.5">
                    <Text className="text-xs font-bold text-green-700">
                      Tập ngay
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => addPlan(ex)}
                    className="rounded-lg bg-sky-100 px-2.5 py-1.5">
                    <Text className="text-xs font-bold text-sky-700">
                      + Lịch {selectedDay}
                    </Text>
                  </Pressable>
                  {isUserCustom && (
                    <Pressable
                      onPress={() => handleDeleteCustomExercise(ex.id)}
                      className="rounded-lg bg-rose-100 px-2 py-1.5">
                      <Text className="text-xs font-bold text-rose-700">
                        Xóa
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
              );
            })}
          </View>

          {/* Danh sách lịch tập ngày đang chọn */}
          <Text className="mb-2 text-[15px] font-bold text-slate-900">
            Kế hoạch ngày {selectedDay} ({dayPlans.length} bài)
          </Text>
          {dayPlans.length === 0 ? (
            <View className="items-center rounded-2xl border border-dashed border-slate-300 bg-white p-5">
              <Text className="text-xs italic text-slate-400">
                Ngày {selectedDay} chưa có bài tập. Hãy tự nhập bài tập hoặc thêm từ thư viện ở trên.
              </Text>
            </View>
          ) : (
            dayPlans.map((p) => (
              <View
                key={p.id}
                className="mb-2 flex-row items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <View className="flex-1 pr-2">
                  <Text className="font-bold text-slate-900">
                    {p.exercise_name}
                  </Text>
                  <Text className="text-xs text-slate-500">
                    Nhóm cơ: {p.muscle_group} • {p.duration_sec}s tập •{' '}
                    {p.rest_sec}s nghỉ
                  </Text>
                </View>
                <View className="flex-row items-center gap-2.5">
                  <Pressable
                    onPress={() => {
                      const matched =
                        exerciseLibrary.find((e) => e.id === p.exercise_id) ?? {
                          id: p.exercise_id,
                          name: p.exercise_name,
                          muscleGroup: p.muscle_group as MuscleGroup,
                          defaultDurationSec: p.duration_sec,
                          defaultRestSec: p.rest_sec,
                          caloriesPerMin: 6.5,
                        };
                      startExercise(matched);
                    }}
                    className="rounded-lg bg-emerald-100 px-2.5 py-1.5">
                    <Text className="text-xs font-bold text-emerald-700">
                      Tập bài này
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => removePlan(p.id)}>
                    <Text className="text-xs font-bold text-red-600">Xóa</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </>
      )}
    </PageContainer>
  );
}
