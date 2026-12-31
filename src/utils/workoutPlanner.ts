import {
  ActivityLevel,
  ExerciseTemplate,
  FitnessGoal,
  MuscleGroup,
} from '../constants/health';

export interface RecommendedPlanEntry {
  day_of_week: string;
  exercise_id: string;
  exercise_name: string;
  muscle_group: MuscleGroup;
  duration_sec: number;
  rest_sec: number;
}

export interface AutoWorkoutPlanResult {
  summary: string;
  activeDaysCount: number;
  entries: RecommendedPlanEntry[];
}

const GOAL_LABELS: Record<FitnessGoal, string> = {
  lose: 'Giảm cân / Đốt mỡ',
  maintain: 'Giữ dáng / Cân bằng',
  gain: 'Tăng cơ / Sức mạnh',
};

const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Ít vận động',
  light: 'Nhẹ nhàng',
  moderate: 'Trung bình',
  active: 'Năng động',
  very_active: 'Rất nặng',
};

/**
 * Tự động tạo kế hoạch tập luyện cả tuần (T2–CN) phù hợp với mục tiêu,
 * mức độ vận động, BMI và cảnh báo sinh tồn gần nhất của người dùng.
 */
export function generateRecommendedWorkoutWeek(input: {
  goal?: FitnessGoal;
  activityLevel?: ActivityLevel;
  bmi?: number;
  hasVitalAlert?: boolean;
  library: ExerciseTemplate[];
}): AutoWorkoutPlanResult {
  const goal: FitnessGoal = input.goal ?? 'maintain';
  const activityLevel: ActivityLevel = input.activityLevel ?? 'moderate';
  const hasVitalAlert = Boolean(input.hasVitalAlert);

  const byGroup = (group: MuscleGroup): ExerciseTemplate[] =>
    input.library.filter((ex) => ex.muscleGroup === group);

  const pick = (group: MuscleGroup, index: number): ExerciseTemplate | undefined => {
    const list = byGroup(group);
    if (list.length === 0) return input.library[0];
    return list[index % list.length];
  };

  // Chọn số ngày tập/tuần theo mức độ vận động (giảm tải nếu có cảnh báo sinh tồn)
  let trainingDays: string[];
  if (hasVitalAlert || activityLevel === 'sedentary') {
    trainingDays = ['T2', 'T4', 'T6'];
  } else if (activityLevel === 'light') {
    trainingDays = ['T2', 'T3', 'T5', 'T7'];
  } else if (activityLevel === 'moderate' || activityLevel === 'active') {
    trainingDays = ['T2', 'T3', 'T4', 'T6', 'T7'];
  } else {
    trainingDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  }

  // Thứ tự nhóm cơ ưu tiên theo mục tiêu (và BMI cao ưu tiên Cardio nhẹ khớp)
  const highBmi = input.bmi !== undefined && input.bmi >= 25;
  const groupRotation: MuscleGroup[] =
    goal === 'lose' || highBmi
      ? ['Cardio', 'Chân', 'Cardio', 'Lưng', 'Ngực', 'Cardio']
      : goal === 'gain'
        ? ['Ngực', 'Lưng', 'Chân', 'Ngực', 'Lưng', 'Cardio']
        : ['Ngực', 'Cardio', 'Lưng', 'Chân', 'Cardio', 'Ngực'];

  // Điều chỉnh thời lượng tập & nghỉ phù hợp thể trạng
  const durationFactor = hasVitalAlert
    ? 0.75
    : activityLevel === 'sedentary' || activityLevel === 'light'
      ? 0.85
      : activityLevel === 'very_active'
        ? 1.25
        : 1.0;

  const extraRestSec = hasVitalAlert ? 15 : activityLevel === 'sedentary' ? 10 : 0;

  const entries: RecommendedPlanEntry[] = [];

  trainingDays.forEach((day, idx) => {
    const primaryGroup = groupRotation[idx % groupRotation.length];
    const secondaryGroup: MuscleGroup =
      primaryGroup === 'Cardio'
        ? idx % 2 === 0
          ? 'Chân'
          : 'Lưng'
        : 'Cardio';

    const firstEx = pick(primaryGroup, idx);
    const secondEx = pick(secondaryGroup, idx + 1);

    [firstEx, secondEx].forEach((ex) => {
      if (!ex) return;
      entries.push({
        day_of_week: day,
        exercise_id: ex.id,
        exercise_name: ex.name,
        muscle_group: ex.muscleGroup,
        duration_sec: Math.max(20, Math.round((ex.defaultDurationSec * durationFactor) / 5) * 5),
        rest_sec: ex.defaultRestSec + extraRestSec,
      });
    });
  });

  const cautionNote = hasVitalAlert
    ? ' (Đã giảm cường độ & tăng thời gian nghỉ do có cảnh báo sinh tồn)'
    : '';

  return {
    summary: `Mục tiêu ${GOAL_LABELS[goal]} • Mức ${ACTIVITY_LABELS[activityLevel]} → ${trainingDays.length} buổi/tuần${cautionNote}`,
    activeDaysCount: trainingDays.length,
    entries,
  };
}
