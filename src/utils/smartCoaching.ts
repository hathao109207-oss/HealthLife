import { FitnessGoal } from '../constants/health';

export interface CoachingInput {
  bmi?: number;
  goal?: FitnessGoal;
  targetCalories: number;
  targetWaterMl: number;
  todayWaterMl: number;
  todayCaloriesIn: number;
  todaySleepHours: number;
  latestVitalAlert?: boolean;
  weeklyWorkoutsCount: number;
}

export interface CoachingTip {
  id: string;
  category: 'Dinh dưỡng' | 'Vận động' | 'Y tế' | 'Giấc ngủ';
  priority: 'high' | 'medium' | 'low';
  title: string;
  advice: string;
}

/**
 * Sinh gợi ý cá nhân hóa (Smart Coaching) dựa trên TDEE, nhật ký, sinh tồn và tập luyện.
 */
export function generateSmartCoachingTips(input: CoachingInput): CoachingTip[] {
  const tips: CoachingTip[] = [];

  if (input.latestVitalAlert) {
    tips.push({
      id: 'vital-alert',
      category: 'Y tế',
      priority: 'high',
      title: 'Cảnh báo chỉ số sinh tồn',
      advice:
        'Chỉ số đo gần nhất có dấu hiệu vượt ngưỡng an toàn. Nên nghỉ ngơi, đo lại sau 15 phút và tham khảo ý kiến bác sĩ nếu tình trạng kéo dài.',
    });
  }

  const waterRatio = input.todayWaterMl / Math.max(1, input.targetWaterMl);
  if (waterRatio < 0.5) {
    tips.push({
      id: 'water-low',
      category: 'Dinh dưỡng',
      priority: 'medium',
      title: 'Bổ sung nước uống',
      advice: `Bạn mới đạt ${Math.round(waterRatio * 100)}% mục tiêu nước (${input.todayWaterMl}/${input.targetWaterMl} ml). Hãy uống thêm 1–2 ly 250ml trong 2 giờ tới.`,
    });
  }

  const calDiff = input.targetCalories - input.todayCaloriesIn;
  if (calDiff > 400) {
    const goalHint =
      input.goal === 'gain'
        ? 'ưu tiên bữa phụ giàu đạm (ức gà, trứng, sữa chua).'
        : input.goal === 'lose'
          ? 'chọn món thanh đạm như gỏi cuốn hoặc ức gà luộc.'
          : 'bổ sung bữa ăn cân bằng Protein – Carbs – Fat.';
    tips.push({
      id: 'cal-remaining',
      category: 'Dinh dưỡng',
      priority: 'medium',
      title: `Còn ${calDiff} kcal trong hạn mức hôm nay`,
      advice: `Để đạt mục tiêu ${input.targetCalories} kcal/ngày, bạn nên ${goalHint}`,
    });
  } else if (calDiff < -250) {
    tips.push({
      id: 'cal-over',
      category: 'Dinh dưỡng',
      priority: 'high',
      title: 'Vượt ngưỡng Calo khuyến nghị',
      advice: `Bạn đã nạp vượt ${Math.abs(calDiff)} kcal. Gợi ý đi bộ nhanh hoặc tập Cardio 20–30 phút để cân bằng năng lượng.`,
    });
  }

  if (input.todaySleepHours > 0 && input.todaySleepHours < 6.5) {
    tips.push({
      id: 'sleep-low',
      category: 'Giấc ngủ',
      priority: 'medium',
      title: 'Thời lượng ngủ chưa đủ',
      advice:
        'Ngủ dưới 6.5 giờ làm tăng cortisol và giảm khả năng phục hồi cơ. Hãy cố gắng đi ngủ trước 23h tối nay.',
    });
  }

  if (input.weeklyWorkoutsCount < 3) {
    tips.push({
      id: 'workout-freq',
      category: 'Vận động',
      priority: 'low',
      title: 'Tăng tần suất vận động tuần',
      advice: `Bạn đã hoàn thành ${input.weeklyWorkoutsCount} buổi tập. Mục tiêu lý tưởng là 3–5 buổi/tuần kết hợp Cardio và sức mạnh.`,
    });
  }

  if (tips.length === 0) {
    tips.push({
      id: 'all-good',
      category: 'Vận động',
      priority: 'low',
      title: 'Nhịp độ sinh hoạt rất tốt!',
      advice:
        'Các chỉ số dinh dưỡng, vận động và sinh tồn của bạn đang ở trạng thái cân bằng. Hãy tiếp tục duy trì chuỗi Streak!',
    });
  }

  return tips;
}
