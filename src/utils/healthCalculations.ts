import {
  ACTIVITY_MULTIPLIERS,
  ActivityLevel,
  BMI_THRESHOLDS,
  FitnessGoal,
  Gender,
  GOAL_CALORIE_OFFSET,
  HealthStatusColor,
  VITAL_THRESHOLDS,
} from '../constants/health';

export interface PhysicalProfileInput {
  heightCm: number;
  weightKg: number;
  age: number;
  gender: Gender;
  activityLevel?: ActivityLevel;
  goal?: FitnessGoal;
}

export interface BMIResult {
  bmi: number;
  category: string;
  color: HealthStatusColor;
}

export interface HealthTargetsResult extends BMIResult {
  bmr: number;
  tdee: number;
  targetCalories: number;
  targetWaterMl: number;
}

export interface VitalRecordInput {
  systolic: number;   // Huyết áp tâm thu (mmHg)
  diastolic: number;  // Huyết áp tâm trương (mmHg)
  heartRate: number;  // Nhịp tim (bpm)
  bloodSugar: number; // Đường huyết (mmol/L)
}

export interface VitalEvaluationResult {
  color: HealthStatusColor;
  isAlert: boolean;
  warnings: string[];
}

export interface StreakResult {
  currentStreak: number;
  longestStreak: number;
}

/**
 * Tính chỉ số BMI và phân loại theo ngưỡng WHO.
 * Xanh: Bình thường | Vàng: Thiếu cân | Đỏ: Thừa cân / Béo phì
 */
export function calculateBMI(weightKg: number, heightCm: number): BMIResult {
  if (weightKg <= 0 || heightCm <= 0) {
    throw new Error('Chiều cao và cân nặng phải lớn hơn 0.');
  }

  const heightM = heightCm / 100;
  const rawBmi = weightKg / (heightM * heightM);
  const bmi = Math.round(rawBmi * 10) / 10;

  if (bmi < BMI_THRESHOLDS.UNDERWEIGHT_MAX) {
    return { bmi, category: 'Thiếu cân', color: 'yellow' };
  }
  if (bmi <= BMI_THRESHOLDS.NORMAL_MAX) {
    return { bmi, category: 'Bình thường', color: 'green' };
  }
  if (bmi <= BMI_THRESHOLDS.OVERWEIGHT_MAX) {
    return { bmi, category: 'Thừa cân', color: 'red' };
  }
  return { bmi, category: 'Béo phì', color: 'red' };
}

/**
 * Tính BMR theo công thức Mifflin-St Jeor.
 */
export function calculateBMR(
  weightKg: number,
  heightCm: number,
  age: number,
  gender: Gender
): number {
  if (weightKg <= 0 || heightCm <= 0 || age <= 0) {
    throw new Error('Thông số chiều cao, cân nặng và tuổi phải lớn hơn 0.');
  }

  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(gender === 'male' ? base + 5 : base - 161);
}

/**
 * Tính TDEE từ BMR và mức độ vận động.
 */
export function calculateTDEE(
  bmr: number,
  activityLevel: ActivityLevel = 'moderate'
): number {
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.55;
  return Math.round(bmr * multiplier);
}

/**
 * Tính toán toàn bộ chỉ số thể chất và hạn mức Calo/Nước khuyến nghị hằng ngày.
 */
export function calculateRecommendedTargets(
  profile: PhysicalProfileInput
): HealthTargetsResult {
  const {
    heightCm,
    weightKg,
    age,
    gender,
    activityLevel = 'moderate',
    goal = 'maintain',
  } = profile;

  const bmiResult = calculateBMI(weightKg, heightCm);
  const bmr = calculateBMR(weightKg, heightCm, age, gender);
  const tdee = calculateTDEE(bmr, activityLevel);

  const offset = GOAL_CALORIE_OFFSET[goal] ?? 0;
  const targetCalories = Math.max(1200, Math.round(tdee + offset));

  // Khuyến nghị nước uống cơ bản: ~35ml/kg, làm tròn tới bội số 50ml, tối thiểu 1500ml
  const rawWater = Math.max(1500, weightKg * 35);
  const targetWaterMl = Math.round(rawWater / 50) * 50;

  return {
    ...bmiResult,
    bmr,
    tdee,
    targetCalories,
    targetWaterMl,
  };
}

/**
 * Đánh giá chỉ số sinh tồn và trả về danh sách cảnh báo khi vượt ngưỡng an toàn.
 */
export function evaluateVitals(vitals: VitalRecordInput): VitalEvaluationResult {
  const warnings: string[] = [];
  let hasRed = false;
  let hasYellow = false;

  if (
    vitals.systolic >= VITAL_THRESHOLDS.SYSTOLIC_HIGH ||
    vitals.diastolic >= VITAL_THRESHOLDS.DIASTOLIC_HIGH
  ) {
    hasRed = true;
    warnings.push(
      `Huyết áp cao (${vitals.systolic}/${vitals.diastolic} mmHg)`
    );
  } else if (
    vitals.systolic < VITAL_THRESHOLDS.SYSTOLIC_LOW ||
    vitals.diastolic < VITAL_THRESHOLDS.DIASTOLIC_LOW
  ) {
    hasRed = true;
    warnings.push(
      `Huyết áp thấp (${vitals.systolic}/${vitals.diastolic} mmHg)`
    );
  } else if (
    vitals.systolic > VITAL_THRESHOLDS.SYSTOLIC_NORMAL_MAX ||
    vitals.diastolic > VITAL_THRESHOLDS.DIASTOLIC_NORMAL_MAX
  ) {
    hasYellow = true;
    warnings.push(
      `Huyết áp tiền tăng (${vitals.systolic}/${vitals.diastolic} mmHg)`
    );
  }

  if (
    vitals.heartRate < VITAL_THRESHOLDS.HEART_RATE_LOW ||
    vitals.heartRate > VITAL_THRESHOLDS.HEART_RATE_NORMAL_MAX
  ) {
    hasRed = true;
    warnings.push(`Nhịp tim ngoài ngưỡng bình thường (${vitals.heartRate} bpm)`);
  }

  if (vitals.bloodSugar >= VITAL_THRESHOLDS.BLOOD_SUGAR_HIGH) {
    hasRed = true;
    warnings.push(`Đường huyết cao (${vitals.bloodSugar} mmol/L)`);
  } else if (vitals.bloodSugar < VITAL_THRESHOLDS.BLOOD_SUGAR_LOW) {
    hasRed = true;
    warnings.push(`Đường huyết thấp (${vitals.bloodSugar} mmol/L)`);
  }

  const color: HealthStatusColor = hasRed
    ? 'red'
    : hasYellow
      ? 'yellow'
      : 'green';

  return {
    color,
    isAlert: hasRed,
    warnings,
  };
}

/**
 * Tính chuỗi ngày duy trì liên tiếp (Streak) từ danh sách ngày định dạng YYYY-MM-DD.
 */
export function calculateStreak(
  completedDates: string[],
  referenceDate: string = new Date().toISOString().slice(0, 10)
): StreakResult {
  if (completedDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const uniqueSorted = Array.from(new Set(completedDates)).sort();

  const toDayNumber = (isoDate: string): number => {
    const [y, m, d] = isoDate.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  };

  let longestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const diff = toDayNumber(uniqueSorted[i]) - toDayNumber(uniqueSorted[i - 1]);
    if (diff === 1) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 1;
    }
  }

  const dateSet = new Set(uniqueSorted);
  const refDay = toDayNumber(referenceDate);
  const lastDay = toDayNumber(uniqueSorted[uniqueSorted.length - 1]);

  // Nếu chưa hoàn thành hôm nay nhưng đã hoàn thành hôm qua thì streak vẫn được giữ
  let currentStreak = 0;
  let cursor = dateSet.has(referenceDate) ? refDay : refDay - 1;
  if (lastDay >= refDay - 1) {
    const daySet = new Set(uniqueSorted.map(toDayNumber));
    while (daySet.has(cursor)) {
      currentStreak += 1;
      cursor -= 1;
    }
  }

  return { currentStreak, longestStreak };
}

export interface PaceSpeedResult {
  speedKmh: number;
  paceMinPerKm: number;
  estimatedCalories: number;
}

/**
 * Tính tốc độ (km/h), pace (phút/km) và ước tính Calo tiêu hao khi chạy bộ hoặc đi bộ.
 */
export function calculateRunningWalkingMetrics(input: {
  activity: 'walk' | 'run';
  distanceKm: number;
  durationMin: number;
  weightKg?: number;
}): PaceSpeedResult {
  if (input.distanceKm <= 0 || input.durationMin <= 0) {
    throw new Error('Quãng đường và thời gian phải lớn hơn 0.');
  }

  const hours = input.durationMin / 60;
  const speedKmh = Math.round((input.distanceKm / hours) * 10) / 10;
  const paceMinPerKm = Math.round((input.durationMin / input.distanceKm) * 10) / 10;

  // MET tham khảo: đi bộ ~3.5-4.5, chạy bộ ~8.0-11.0 tùy tốc độ
  const met =
    input.activity === 'walk'
      ? speedKmh >= 5.5
        ? 4.3
        : 3.5
      : speedKmh >= 10
        ? 10.5
        : 8.3;
  const weight = input.weightKg && input.weightKg > 0 ? input.weightKg : 60;
  const estimatedCalories = Math.round(met * weight * hours);

  return { speedKmh, paceMinPerKm, estimatedCalories };
}

export interface SleepMetricsResult {
  timeInBedHours: number;
  actualSleepHours: number;
  efficiencyPercent: number;
  qualityLabel: string;
}

/**
 * Tính thời lượng nằm trên giường và hiệu suất giấc ngủ (%) từ giờ đi ngủ và giờ thức dậy (HH:mm).
 */
export function calculateSleepMetrics(input: {
  bedTime: string;
  wakeTime: string;
  actualSleepHours?: number;
}): SleepMetricsResult {
  const parseMinutes = (hhmm: string): number => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
    if (!match) {
      throw new Error('Định dạng giờ phải là HH:mm (ví dụ: 22:30).');
    }
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h < 0 || h > 23 || m < 0 || m > 59) {
      throw new Error('Giờ hoặc phút không hợp lệ.');
    }
    return h * 60 + m;
  };

  const bedMin = parseMinutes(input.bedTime);
  const wakeMin = parseMinutes(input.wakeTime);
  let diffMin = wakeMin - bedMin;
  if (diffMin <= 0) diffMin += 24 * 60;

  const timeInBedHours = Math.round((diffMin / 60) * 10) / 10;
  const actualSleepHours =
    input.actualSleepHours !== undefined && input.actualSleepHours > 0
      ? Math.min(timeInBedHours, Math.round(input.actualSleepHours * 10) / 10)
      : timeInBedHours;

  const efficiencyPercent = Math.min(
    100,
    Math.round((actualSleepHours / Math.max(0.1, timeInBedHours)) * 100)
  );

  const qualityLabel =
    efficiencyPercent >= 85
      ? 'Tốt'
      : efficiencyPercent >= 70
        ? 'Trung bình'
        : 'Cần cải thiện';

  return {
    timeInBedHours,
    actualSleepHours,
    efficiencyPercent,
    qualityLabel,
  };
}
