/**
 * Hằng số và ngưỡng đánh giá y tế cho HealthLife.
 * Lưu ý: Chỉ mang tính tham khảo hỗ trợ theo dõi lối sống hằng ngày.
 */

export type Gender = 'male' | 'female';

export type ActivityLevel =
  | 'sedentary'      // Ít vận động (1.2)
  | 'light'          // Nhẹ nhàng 1-3 buổi/tuần (1.375)
  | 'moderate'       // Trung bình 3-5 buổi/tuần (1.55)
  | 'active'         // Năng động 6-7 buổi/tuần (1.725)
  | 'very_active';   // Rất nặng (1.9)

export type FitnessGoal = 'lose' | 'maintain' | 'gain';

export type HealthStatusColor = 'green' | 'yellow' | 'red';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const GOAL_CALORIE_OFFSET: Record<FitnessGoal, number> = {
  lose: -400,
  maintain: 0,
  gain: 350,
};

/** Ngưỡng BMI chuẩn WHO (áp dụng cho người trưởng thành) */
export const BMI_THRESHOLDS = {
  UNDERWEIGHT_MAX: 18.5,
  NORMAL_MAX: 24.9,
  OVERWEIGHT_MAX: 29.9,
} as const;

/** Ngưỡng chỉ số sinh tồn tham khảo */
export const VITAL_THRESHOLDS = {
  /** Huyết áp tâm thu (mmHg) */
  SYSTOLIC_LOW: 90,
  SYSTOLIC_NORMAL_MAX: 129,
  SYSTOLIC_HIGH: 140,
  /** Huyết áp tâm trương (mmHg) */
  DIASTOLIC_LOW: 60,
  DIASTOLIC_NORMAL_MAX: 84,
  DIASTOLIC_HIGH: 90,
  /** Nhịp tim lúc nghỉ (bpm) */
  HEART_RATE_LOW: 55,
  HEART_RATE_NORMAL_MAX: 100,
  /** Đường huyết lúc đói (mmol/L) */
  BLOOD_SUGAR_LOW: 3.9,
  BLOOD_SUGAR_NORMAL_MAX: 6.9,
  BLOOD_SUGAR_HIGH: 7.0,
} as const;

export const STATUS_COLORS: Record<
  HealthStatusColor,
  { label: string; hex: string; bgHex: string; textHex: string }
> = {
  green: {
    label: 'Bình thường',
    hex: '#16A34A',
    bgHex: '#DCFCE7',
    textHex: '#15803D',
  },
  yellow: {
    label: 'Cần chú ý',
    hex: '#CA8A04',
    bgHex: '#FEF9C3',
    textHex: '#A16207',
  },
  red: {
    label: 'Cảnh báo',
    hex: '#DC2626',
    bgHex: '#FEE2E2',
    textHex: '#B91C1C',
  },
};

export const MUSCLE_GROUPS = ['Ngực', 'Lưng', 'Chân', 'Cardio'] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export interface ExerciseTemplate {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  defaultDurationSec: number;
  defaultRestSec: number;
  caloriesPerMin: number;
}

export const EXERCISE_LIBRARY: ExerciseTemplate[] = [
  {
    id: 'chest-pushup',
    name: 'Hít đất (Push-up)',
    muscleGroup: 'Ngực',
    defaultDurationSec: 45,
    defaultRestSec: 30,
    caloriesPerMin: 7.5,
  },
  {
    id: 'chest-dip',
    name: 'Chống đẩy ghế (Bench Dip)',
    muscleGroup: 'Ngực',
    defaultDurationSec: 40,
    defaultRestSec: 30,
    caloriesPerMin: 6.5,
  },
  {
    id: 'back-superman',
    name: 'Gập lưng Superman',
    muscleGroup: 'Lưng',
    defaultDurationSec: 45,
    defaultRestSec: 25,
    caloriesPerMin: 5.0,
  },
  {
    id: 'back-row',
    name: 'Kéo xà / Row tạ đơn',
    muscleGroup: 'Lưng',
    defaultDurationSec: 50,
    defaultRestSec: 35,
    caloriesPerMin: 7.0,
  },
  {
    id: 'leg-squat',
    name: 'Squat cơ bản',
    muscleGroup: 'Chân',
    defaultDurationSec: 50,
    defaultRestSec: 30,
    caloriesPerMin: 8.0,
  },
  {
    id: 'leg-lunge',
    name: 'Chùng chân (Lunges)',
    muscleGroup: 'Chân',
    defaultDurationSec: 45,
    defaultRestSec: 30,
    caloriesPerMin: 7.5,
  },
  {
    id: 'cardio-jumping-jacks',
    name: 'Bật nhảy (Jumping Jacks)',
    muscleGroup: 'Cardio',
    defaultDurationSec: 60,
    defaultRestSec: 20,
    caloriesPerMin: 10.0,
  },
  {
    id: 'cardio-plank',
    name: 'Plank giữ thăng bằng',
    muscleGroup: 'Cardio',
    defaultDurationSec: 45,
    defaultRestSec: 25,
    caloriesPerMin: 5.5,
  },
];

export const DEFAULT_HABITS = [
  { id: 'sleep-early', title: 'Ngủ trước 23h', icon: 'moon-outline' },
  { id: 'walk-30m', title: 'Đi bộ 30 phút', icon: 'walk-outline' },
  { id: 'read-book', title: 'Đọc sách 15 phút', icon: 'book-outline' },
  { id: 'meditate', title: 'Thiền thư giãn 10 phút', icon: 'leaf-outline' },
] as const;
