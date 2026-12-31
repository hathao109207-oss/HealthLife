import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { EXERCISE_LIBRARY } = require('../.tmp-test/constants/health.js');
const {
  calculateBMI,
  calculateBMR,
  calculateRecommendedTargets,
  calculateRunningWalkingMetrics,
  calculateSleepMetrics,
  calculateStreak,
  evaluateVitals,
} = require('../.tmp-test/utils/healthCalculations.js');
const { calculateMacroTargets } = require('../.tmp-test/constants/foods.js');
const { generateSmartCoachingTips } = require('../.tmp-test/utils/smartCoaching.js');
const {
  evaluateBadges,
  getChallengeLeaderboard,
} = require('../.tmp-test/utils/gamification.js');
const {
  generateRecommendedWorkoutWeek,
} = require('../.tmp-test/utils/workoutPlanner.js');

test('calculateBMI phân loại đúng Xanh / Vàng / Đỏ', () => {
  const normal = calculateBMI(65, 170);
  assert.equal(normal.bmi, 22.5);
  assert.equal(normal.color, 'green');

  const under = calculateBMI(48, 170);
  assert.equal(under.color, 'yellow');
  assert.equal(under.category, 'Thiếu cân');

  const over = calculateBMI(80, 170);
  assert.equal(over.color, 'red');
});

test('calculateBMR và calculateRecommendedTargets tính đúng cho nam/nữ', () => {
  const bmrMale = calculateBMR(70, 175, 25, 'male');
  assert.equal(bmrMale, 1674);

  const targets = calculateRecommendedTargets({
    weightKg: 70,
    heightCm: 175,
    age: 25,
    gender: 'male',
    activityLevel: 'moderate',
    goal: 'maintain',
  });
  assert.equal(targets.tdee, Math.round(1674 * 1.55));
  assert.equal(targets.targetCalories, targets.tdee);
  assert.equal(targets.targetWaterMl, 2450);
});

test('evaluateVitals cảnh báo đỏ khi vượt ngưỡng an toàn', () => {
  const safe = evaluateVitals({
    systolic: 118,
    diastolic: 76,
    heartRate: 72,
    bloodSugar: 5.2,
  });
  assert.equal(safe.color, 'green');
  assert.equal(safe.isAlert, false);
  assert.equal(safe.warnings.length, 0);

  const danger = evaluateVitals({
    systolic: 145,
    diastolic: 95,
    heartRate: 110,
    bloodSugar: 7.8,
  });
  assert.equal(danger.color, 'red');
  assert.equal(danger.isAlert, true);
  assert.equal(danger.warnings.length, 3);
});

test('calculateStreak tính đúng chuỗi hiện tại và chuỗi dài nhất', () => {
  const res = calculateStreak(
    ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-12', '2026-12-13', '2026-12-14'],
    '2026-12-14'
  );
  assert.equal(res.currentStreak, 3);
  assert.equal(res.longestStreak, 3);

  const broken = calculateStreak(['2026-12-10', '2026-12-11'], '2026-12-14');
  assert.equal(broken.currentStreak, 0);
  assert.equal(broken.longestStreak, 2);
});

test('calculateMacroTargets tính đúng Protein - Carbs - Fat từ Calo', () => {
  const macros = calculateMacroTargets(2000);
  assert.equal(macros.proteinG, 150);
  assert.equal(macros.carbsG, 225);
  assert.equal(macros.fatG, 56);
});

test('generateSmartCoachingTips sinh cảnh báo y tế và dinh dưỡng phù hợp', () => {
  const tips = generateSmartCoachingTips({
    targetCalories: 2000,
    targetWaterMl: 2000,
    todayWaterMl: 500,
    todayCaloriesIn: 1000,
    todaySleepHours: 5.5,
    latestVitalAlert: true,
    weeklyWorkoutsCount: 1,
  });
  assert.ok(tips.some((t) => t.id === 'vital-alert' && t.priority === 'high'));
  assert.ok(tips.some((t) => t.id === 'water-low'));
  assert.ok(tips.some((t) => t.id === 'sleep-low'));
});

test('evaluateBadges và getChallengeLeaderboard mở khóa đúng huy hiệu', () => {
  const badges = evaluateBadges({
    longestStreak: 10,
    currentStreak: 10,
    totalWorkouts: 6,
    todayWaterMl: 2200,
    targetWaterMl: 2000,
    vitalsCount: 3,
    userName: 'Thảo',
  });
  assert.equal(badges.find((b) => b.id === 'streak-7')?.unlocked, true);
  assert.equal(badges.find((b) => b.id === 'streak-30')?.unlocked, false);
  assert.equal(badges.find((b) => b.id === 'hydration-pro')?.unlocked, true);
  assert.equal(badges.find((b) => b.id === 'workout-5')?.unlocked, true);
  assert.equal(badges.find((b) => b.id === 'vital-care')?.unlocked, true);

  const board = getChallengeLeaderboard('Thảo', 10);
  assert.equal(board[0].streakDays, 12);
  assert.equal(board[1].isCurrentUser, true);
});

test('calculateRunningWalkingMetrics tính đúng tốc độ, pace và Calo tiêu hao', () => {
  const run = calculateRunningWalkingMetrics({
    activity: 'run',
    distanceKm: 5,
    durationMin: 30,
    weightKg: 60,
  });
  assert.equal(run.speedKmh, 10);
  assert.equal(run.paceMinPerKm, 6);
  assert.equal(run.estimatedCalories, 315);
});

test('calculateSleepMetrics tính đúng thời gian nằm giường và hiệu suất giấc ngủ', () => {
  const sleep = calculateSleepMetrics({
    bedTime: '22:30',
    wakeTime: '06:30',
    actualSleepHours: 7.2,
  });
  assert.equal(sleep.timeInBedHours, 8);
  assert.equal(sleep.actualSleepHours, 7.2);
  assert.equal(sleep.efficiencyPercent, 90);
  assert.equal(sleep.qualityLabel, 'Tốt');
});

test('generateRecommendedWorkoutWeek tự xếp lịch phù hợp mục tiêu và cảnh báo sinh tồn', () => {
  const losePlan = generateRecommendedWorkoutWeek({
    goal: 'lose',
    activityLevel: 'moderate',
    library: EXERCISE_LIBRARY,
  });
  assert.equal(losePlan.activeDaysCount, 5);
  assert.equal(losePlan.entries.length, 10);
  assert.ok(losePlan.entries.some((e) => e.muscle_group === 'Cardio'));

  const cautiousPlan = generateRecommendedWorkoutWeek({
    goal: 'gain',
    activityLevel: 'active',
    hasVitalAlert: true,
    library: EXERCISE_LIBRARY,
  });
  assert.equal(cautiousPlan.activeDaysCount, 3);
  assert.ok(cautiousPlan.entries[0].rest_sec >= 40);
});
