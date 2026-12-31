import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';

import { PageContainer } from '@/components/PageContainer';
import {
  ActivityLevel,
  FitnessGoal,
  Gender,
  HealthStatusColor,
  STATUS_COLORS,
} from '@/constants/health';
import { useAuth } from '@/contexts/AuthContext';
import { healthApi, VitalDTO } from '@/services/api';
import { appendJournalActivity } from '@/services/dailyJournal';
import { enqueueOfflineAction } from '@/services/offlineSync';
import {
  calculateRecommendedTargets,
  evaluateVitals,
} from '@/utils/healthCalculations';

const STATUS_TW: Record<
  HealthStatusColor,
  { bg: string; text: string; borderL: string }
> = {
  green: { bg: 'bg-emerald-50', text: 'text-emerald-700', borderL: 'border-l-emerald-600' },
  yellow: { bg: 'bg-amber-50', text: 'text-amber-700', borderL: 'border-l-amber-500' },
  red: { bg: 'bg-rose-50', text: 'text-rose-700', borderL: 'border-l-rose-600' },
};

export default function VitalsScreen() {
  const { user, activeDate } = useAuth();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const activeSection: 'vitals' | 'profile' =
    section === 'profile' ? 'profile' : 'vitals';

  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender>('female');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<FitnessGoal>('maintain');

  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [heartRate, setHeartRate] = useState('');
  const [bloodSugar, setBloodSugar] = useState('');
  const [vitalsList, setVitalsList] = useState<VitalDTO[]>([]);

  const loadInitial = useCallback(async () => {
    try {
      const [profile, vitals] = await Promise.all([
        healthApi.getProfile(),
        healthApi.listVitals(),
      ]);
      if (profile) {
        setHeightCm(String(profile.height_cm));
        setWeightKg(String(profile.weight_kg));
        setAge(String(profile.age));
        setGender(profile.gender);
        setActivityLevel(profile.activity_level ?? 'moderate');
        setGoal(profile.goal);
      }
      setVitalsList(vitals);
    } catch {
      // Giữ trống nếu server chưa bật
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const targets = useMemo(() => {
    const h = Number(heightCm);
    const w = Number(weightKg);
    const a = Number(age);
    if (!h || !w || !a || h <= 0 || w <= 0 || a <= 0) return null;
    return calculateRecommendedTargets({
      heightCm: h,
      weightKg: w,
      age: a,
      gender,
      activityLevel,
      goal,
    });
  }, [heightCm, weightKg, age, gender, activityLevel, goal]);

  const handleSaveProfile = async () => {
    if (!targets) {
      Alert.alert('Lỗi', 'Vui lòng nhập chiều cao, cân nặng và tuổi hợp lệ.');
      return;
    }
    try {
      await healthApi.updateProfile({
        height_cm: Number(heightCm),
        weight_kg: Number(weightKg),
        age: Number(age),
        gender,
        activity_level: activityLevel,
        goal,
        target_calories: targets.targetCalories,
        target_water_ml: targets.targetWaterMl,
      });
      Alert.alert(
        'Đã lưu chỉ số',
        `Hạn mức mới: ${targets.targetCalories} kcal & ${targets.targetWaterMl} ml/ngày`
      );
    } catch {
      Alert.alert(
        'Đã tính toán cục bộ',
        `BMI: ${targets.bmi} (${targets.category}) — Chưa kết nối được API.`
      );
    }

    if (user) {
      const weightKey = `@healthlife/weight_history_${user.id}`;
      const rawHistory = await AsyncStorage.getItem(weightKey);
      let history: { date: string; weightKg: number }[] = [];
      if (rawHistory) {
        try {
          history = JSON.parse(rawHistory);
        } catch {
          history = [];
        }
      }
      const nextHistory = [
        ...history.filter((h) => h.date !== activeDate),
        { date: activeDate, weightKg: Number(weightKg) },
      ].slice(-30);
      await AsyncStorage.setItem(weightKey, JSON.stringify(nextHistory));

      await appendJournalActivity(
        user.id,
        activeDate,
        `🩺 Thể chất: ${weightKg}kg, ${heightCm}cm (BMI ${targets.bmi} - ${targets.category})`
      );
    }
  };

  const handleAddVital = async () => {
    const s = Number(systolic);
    const d = Number(diastolic);
    const hr = Number(heartRate);
    const bs = Number(bloodSugar);
    if (!s || !d || !hr || !bs) {
      Alert.alert('Lỗi', 'Vui lòng nhập đầy đủ chỉ số sinh tồn.');
      return;
    }

    const evaluation = evaluateVitals({
      systolic: s,
      diastolic: d,
      heartRate: hr,
      bloodSugar: bs,
    });

    try {
      const created = await healthApi.createVital({
        systolic: s,
        diastolic: d,
        heart_rate: hr,
        blood_sugar: bs,
      });
      setVitalsList((prev) => [created, ...prev]);
    } catch {
      setVitalsList((prev) => [
        {
          id: Date.now(),
          systolic: s,
          diastolic: d,
          heart_rate: hr,
          blood_sugar: bs,
          status_color: evaluation.color,
          warnings: evaluation.warnings,
          recorded_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      await enqueueOfflineAction('CREATE_VITAL', {
        systolic: s,
        diastolic: d,
        heart_rate: hr,
        blood_sugar: bs,
      });
    }

    if (user) {
      const warnSuffix =
        evaluation.warnings.length > 0
          ? ` ⚠️ ${evaluation.warnings.join(', ')}`
          : ' (Bình thường)';
      await appendJournalActivity(
        user.id,
        activeDate,
        `❤️ Sinh tồn: HA ${s}/${d} mmHg, Tim ${hr} bpm, Đường huyết ${bs} mmol/L${warnSuffix}`
      );
    }
  };

  const bmiTw = targets ? STATUS_TW[targets.color] : STATUS_TW.green;

  return (
    <PageContainer
      title={
        activeSection === 'vitals'
          ? '🩺 Sổ Chỉ Số Sinh Tồn'
          : '⚖️ Chỉ Số BMI / BMR / TDEE'
      }
      subtitle="Theo dõi huyết áp, nhịp tim, đường huyết và tính hạn mức năng lượng khuyến nghị">
      <View className="mb-4 rounded-2xl border border-amber-200/80 bg-amber-50 p-3.5">
        <Text className="text-xs font-medium leading-relaxed text-amber-900">
          ⚕️ <Text className="font-bold">Lưu ý y khoa:</Text> Các chỉ số BMI/BMR/TDEE và ngưỡng sinh tồn (mmHg, bpm, mmol/L) chỉ mang tính tham khảo. Nếu giá trị ngoài khoảng tham khảo, hãy nghỉ ngơi, đo lại sau 15 phút hoặc trao đổi với nhân viên y tế; ứng dụng không thay thế chẩn đoán hay cấp cứu.
        </Text>
      </View>

      {/* PHẦN 1: SỔ THEO DÕI CHỈ SỐ SINH TỒN (ƯU TIÊN DÙNG THƯỜNG XUYÊN) */}
      {activeSection === 'vitals' && (
        <>
          <View className="mb-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <Text className="mb-3.5 text-base font-bold text-slate-900">
              Ghi nhận lần đo mới
            </Text>

            <View className="mb-3 flex-row gap-3">
              <View className="flex-1">
                <Text className="mb-1 text-xs font-semibold text-slate-600">
                  Huyết áp tâm thu (mmHg)
                </Text>
                <TextInput
                  value={systolic}
                  onChangeText={setSystolic}
                  placeholder="120"
                  keyboardType="numeric"
                  className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-xs font-semibold text-slate-600">
                  Huyết áp tâm trương (mmHg)
                </Text>
                <TextInput
                  value={diastolic}
                  onChangeText={setDiastolic}
                  placeholder="78"
                  keyboardType="numeric"
                  className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
                />
              </View>
            </View>

            <View className="mb-4 flex-row gap-3">
              <View className="flex-1">
                <Text className="mb-1 text-xs font-semibold text-slate-600">
                  Nhịp tim lúc nghỉ (bpm)
                </Text>
                <TextInput
                  value={heartRate}
                  onChangeText={setHeartRate}
                  placeholder="72"
                  keyboardType="numeric"
                  className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-xs font-semibold text-slate-600">
                  Đường huyết (mmol/L)
                </Text>
                <TextInput
                  value={bloodSugar}
                  onChangeText={setBloodSugar}
                  placeholder="5.3"
                  keyboardType="decimal-pad"
                  className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
                />
              </View>
            </View>

            <Pressable
              onPress={handleAddVital}
              className="items-center rounded-xl bg-sky-600 py-3 shadow-sm active:opacity-80">
              <Text className="text-sm font-bold text-white">
                Lưu chỉ số sinh tồn
              </Text>
            </Pressable>
          </View>

          <Text className="mb-2.5 text-sm font-bold text-slate-800">
            Lịch sử đo gần đây ({vitalsList.length})
          </Text>
          {vitalsList.length === 0 ? (
            <View className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 items-center">
              <Text className="text-xs italic text-slate-400">
                Chưa có bản ghi sinh tồn nào. Hãy nhập lần đo đầu tiên ở trên.
              </Text>
            </View>
          ) : (
            vitalsList.map((v) => {
              const st = STATUS_COLORS[v.status_color];
              const tw = STATUS_TW[v.status_color];
              return (
                <View
                  key={v.id}
                  className={`mb-2.5 rounded-2xl border border-l-4 border-slate-200/80 bg-white p-4 shadow-sm ${tw.borderL}`}>
                  <View className="mb-1 flex-row items-center justify-between">
                    <Text className="text-sm font-bold text-slate-900">
                      HA: {v.systolic}/{v.diastolic} mmHg • Tim: {v.heart_rate} bpm
                    </Text>
                    <View className={`rounded-full px-2.5 py-0.5 ${tw.bg}`}>
                      <Text className={`text-[11px] font-bold ${tw.text}`}>
                        {st.label}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-xs text-slate-500">
                    Đường huyết: {v.blood_sugar} mmol/L •{' '}
                    {v.recorded_at.slice(0, 16).replace('T', ' ')}
                  </Text>
                  {v.warnings.length > 0 && (
                    <Text className="mt-1.5 text-xs font-semibold text-rose-700">
                      ⚠️ {v.warnings.join(' | ')}
                    </Text>
                  )}
                </View>
              );
            })
          )}
        </>
      )}

      {/* PHẦN 2: CHỈ SỐ THỂ CHẤT BMI / BMR / TDEE */}
      {activeSection === 'profile' && (
        <View className="mb-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <Text className="mb-3.5 text-base font-bold text-slate-900">
            Tính toán BMI, BMR, TDEE & Hạn mức khuyến nghị
          </Text>

          <View className="mb-3 flex-row gap-3">
            <View className="flex-1">
              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Chiều cao (cm)
              </Text>
              <TextInput
                value={heightCm}
                onChangeText={setHeightCm}
                placeholder="168"
                keyboardType="numeric"
                className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
              />
            </View>
            <View className="flex-1">
              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Cân nặng (kg)
              </Text>
              <TextInput
                value={weightKg}
                onChangeText={setWeightKg}
                placeholder="60"
                keyboardType="numeric"
                className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
              />
            </View>
            <View className="flex-1">
              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Tuổi
              </Text>
              <TextInput
                value={age}
                onChangeText={setAge}
                placeholder="24"
                keyboardType="numeric"
                className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
              />
            </View>
          </View>

          <View className="mb-3 flex-row gap-2">
            {(['female', 'male'] as const).map((g) => (
              <Pressable
                key={g}
                onPress={() => setGender(g)}
                className={`flex-1 items-center rounded-xl py-2.5 active:opacity-80 ${
                  gender === g ? 'bg-slate-900' : 'bg-slate-100'
                }`}>
                <Text
                  className={`text-xs font-bold ${
                    gender === g ? 'text-white' : 'text-slate-700'
                  }`}>
                  {g === 'female' ? 'Nữ' : 'Nam'}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text className="mb-1.5 text-xs font-semibold text-slate-600">
            Mức độ vận động
          </Text>
          <View className="mb-3 flex-row flex-wrap gap-1.5">
            {(
              [
                { key: 'sedentary', label: 'Ít vận động' },
                { key: 'light', label: 'Nhẹ' },
                { key: 'moderate', label: 'Trung bình' },
                { key: 'active', label: 'Năng động' },
                { key: 'very_active', label: 'Rất nặng' },
              ] as const
            ).map((act) => (
              <Pressable
                key={act.key}
                onPress={() => setActivityLevel(act.key)}
                className={`rounded-full px-3 py-1.5 active:opacity-80 ${
                  activityLevel === act.key ? 'bg-sky-600' : 'bg-slate-100'
                }`}>
                <Text
                  className={`text-xs font-bold ${
                    activityLevel === act.key ? 'text-white' : 'text-slate-700'
                  }`}>
                  {act.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text className="mb-1.5 text-xs font-semibold text-slate-600">
            Mục tiêu thể hình
          </Text>
          <View className="mb-4 flex-row gap-2">
            {(
              [
                { key: 'lose', label: 'Giảm cân' },
                { key: 'maintain', label: 'Giữ dáng' },
                { key: 'gain', label: 'Tăng cơ' },
              ] as const
            ).map((item) => (
              <Pressable
                key={item.key}
                onPress={() => setGoal(item.key)}
                className={`flex-1 items-center rounded-xl py-2.5 active:opacity-80 ${
                  goal === item.key ? 'bg-emerald-600' : 'bg-slate-100'
                }`}>
                <Text
                  className={`text-xs font-bold ${
                    goal === item.key ? 'text-white' : 'text-slate-700'
                  }`}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {targets && (
            <View className={`mb-4 rounded-2xl border border-slate-200/60 p-4 ${bmiTw.bg}`}>
              <Text className={`mb-1 text-base font-extrabold ${bmiTw.text}`}>
                BMI: {targets.bmi} — {targets.category}
              </Text>
              <Text className="text-xs font-medium text-slate-700">
                BMR: {targets.bmr} kcal • TDEE: {targets.tdee} kcal
              </Text>
              <Text className="mt-1 text-xs font-semibold text-slate-800">
                Khuyến nghị: {targets.targetCalories} kcal/ngày •{' '}
                {targets.targetWaterMl} ml nước/ngày
              </Text>
            </View>
          )}

          <Pressable
            onPress={handleSaveProfile}
            className="items-center rounded-xl bg-emerald-600 py-3 shadow-sm active:opacity-80">
            <Text className="text-sm font-bold text-white">
              Lưu chỉ số & Cập nhật hạn mức
            </Text>
          </Pressable>
        </View>
      )}
    </PageContainer>
  );
}
