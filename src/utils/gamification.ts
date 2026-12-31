export interface BadgeItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  progressText: string;
}

export interface ChallengeMember {
  name: string;
  streakDays: number;
  isCurrentUser?: boolean;
}

export interface GamificationInput {
  longestStreak: number;
  totalWorkouts: number;
  todayWaterMl: number;
  targetWaterMl: number;
  vitalsCount: number;
  userName: string;
  currentStreak: number;
}

/**
 * Đánh giá các huy hiệu (Badges) đạt được theo tiến độ thực tế của người dùng.
 */
export function evaluateBadges(input: GamificationInput): BadgeItem[] {
  return [
    {
      id: 'streak-7',
      title: 'Khởi đầu bền bỉ',
      description: 'Duy trì chuỗi thói quen 7 ngày liên tiếp',
      icon: '🔥',
      unlocked: input.longestStreak >= 7,
      progressText: `${Math.min(7, input.longestStreak)}/7 ngày`,
    },
    {
      id: 'streak-30',
      title: 'Chiến binh kỷ luật',
      description: 'Duy trì chuỗi thói quen 30 ngày liên tiếp',
      icon: '🏅',
      unlocked: input.longestStreak >= 30,
      progressText: `${Math.min(30, input.longestStreak)}/30 ngày`,
    },
    {
      id: 'streak-100',
      title: 'Huyền thoại 100 ngày',
      description: 'Chạm mốc 100 ngày sống lành mạnh',
      icon: '👑',
      unlocked: input.longestStreak >= 100,
      progressText: `${Math.min(100, input.longestStreak)}/100 ngày`,
    },
    {
      id: 'hydration-pro',
      title: 'Đủ nước mỗi ngày',
      description: 'Hoàn thành 100% mục tiêu nước uống trong ngày',
      icon: '💧',
      unlocked: input.todayWaterMl >= input.targetWaterMl && input.targetWaterMl > 0,
      progressText: `${input.todayWaterMl}/${input.targetWaterMl} ml`,
    },
    {
      id: 'workout-5',
      title: 'Năng lượng vận động',
      description: 'Hoàn thành tối thiểu 5 buổi tập luyện',
      icon: '🏋️',
      unlocked: input.totalWorkouts >= 5,
      progressText: `${Math.min(5, input.totalWorkouts)}/5 buổi`,
    },
    {
      id: 'vital-care',
      title: 'Chủ động tầm soát',
      description: 'Ghi nhận ít nhất 3 lần chỉ số sinh tồn',
      icon: '🩺',
      unlocked: input.vitalsCount >= 3,
      progressText: `${Math.min(3, input.vitalsCount)}/3 lần`,
    },
  ];
}

export function getChallengeLeaderboard(
  userName: string,
  currentStreak: number
): ChallengeMember[] {
  const members: ChallengeMember[] = [
    { name: `${userName} (Bạn)`, streakDays: currentStreak, isCurrentUser: true },
    { name: 'Gia đình • Minh Quân', streakDays: 12 },
    { name: 'Nhóm chạy • Lan Anh', streakDays: 8 },
    { name: 'Bạn bè • Hoàng Nam', streakDays: 5 },
  ];
  return members.sort((a, b) => b.streakDays - a.streakDays);
}
