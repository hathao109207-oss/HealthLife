import AsyncStorage from '@react-native-async-storage/async-storage';

import { FoodItem, VIETNAMESE_FOODS } from '@/constants/foods';
import { EXERCISE_LIBRARY, ExerciseTemplate } from '@/constants/health';
import { logAuditEvent } from '@/services/adminSystem';

export interface HealthArticle {
  id: string;
  title: string;
  category: string;
  summary: string;
  createdAt: string;
}

const FOODS_KEY = '@healthlife/content_foods';
const EXERCISES_KEY = '@healthlife/content_exercises';
const ARTICLES_KEY = '@healthlife/content_articles';

const DEFAULT_ARTICLES: HealthArticle[] = [
  {
    id: 'art-water',
    title: 'Uống nước đúng cách giúp tăng cường trao đổi chất',
    category: 'Dinh dưỡng',
    summary:
      'Uống 1 ly nước 250ml sau khi thức dậy và chia đều lượng nước khuyến nghị (~35ml/kg) trong ngày.',
    createdAt: '2026-12-01T08:00:00.000Z',
  },
  {
    id: 'art-sleep',
    title: 'Ngủ trước 23h và bí quyết tối ưu hiệu suất giấc ngủ',
    category: 'Giấc ngủ',
    summary:
      'Duy trì giờ đi ngủ cố định và hạn chế màn hình 30 phút trước khi ngủ giúp đạt hiệu suất trên 85%.',
    createdAt: '2026-12-05T08:00:00.000Z',
  },
];

export async function getManagedFoods(): Promise<FoodItem[]> {
  const raw = await AsyncStorage.getItem(FOODS_KEY);
  if (!raw) return VIETNAMESE_FOODS;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : VIETNAMESE_FOODS;
  } catch {
    return VIETNAMESE_FOODS;
  }
}

export async function saveManagedFoods(
  foods: FoodItem[],
  actor: string,
  actionDetail: string
): Promise<FoodItem[]> {
  await AsyncStorage.setItem(FOODS_KEY, JSON.stringify(foods));
  await logAuditEvent(actor, 'Quản lý thực phẩm', actionDetail);
  return foods;
}

export async function getManagedExercises(): Promise<ExerciseTemplate[]> {
  const raw = await AsyncStorage.getItem(EXERCISES_KEY);
  if (!raw) return EXERCISE_LIBRARY;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : EXERCISE_LIBRARY;
  } catch {
    return EXERCISE_LIBRARY;
  }
}

export async function saveManagedExercises(
  exercises: ExerciseTemplate[],
  actor: string,
  actionDetail: string
): Promise<ExerciseTemplate[]> {
  await AsyncStorage.setItem(EXERCISES_KEY, JSON.stringify(exercises));
  await logAuditEvent(actor, 'Quản lý bài tập', actionDetail);
  return exercises;
}

export async function getHealthArticles(): Promise<HealthArticle[]> {
  const raw = await AsyncStorage.getItem(ARTICLES_KEY);
  if (!raw) return DEFAULT_ARTICLES;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_ARTICLES;
  } catch {
    return DEFAULT_ARTICLES;
  }
}

export async function saveHealthArticles(
  articles: HealthArticle[],
  actor: string,
  actionDetail: string
): Promise<HealthArticle[]> {
  await AsyncStorage.setItem(ARTICLES_KEY, JSON.stringify(articles));
  await logAuditEvent(actor, 'Quản lý bài viết', actionDetail);
  return articles;
}
