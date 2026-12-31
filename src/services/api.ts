import { Platform } from 'react-native';

const DEFAULT_HOST =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || `${DEFAULT_HOST}/api/v1`;

let authToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  authToken = token;
}

function createRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function request<T>(
  path: string,
  options?: RequestInit & { timeoutMs?: number; idempotencyKey?: string }
): Promise<T> {
  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? 8000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Request-Id': createRequestId(),
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    ...(options?.idempotencyKey
      ? { 'Idempotency-Key': options.idempotencyKey }
      : {}),
    ...((options?.headers as Record<string, string>) || {}),
  };

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const msg =
        body?.error?.message || body?.error || `API Error (${res.status})`;
      throw new ApiError(msg, res.status, body?.error?.code);
    }

    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface AuthUserDTO {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: 'user' | 'admin';
  status: 'active' | 'locked';
  auth_provider?: 'local' | 'google';
}

export interface AuthResponseDTO {
  token: string;
  isNewUser?: boolean;
  user: AuthUserDTO;
}

export interface ProfileDTO {
  user_id?: string;
  name: string;
  height_cm: number;
  weight_kg: number;
  age: number;
  gender: 'male' | 'female';
  activity_level: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  goal: 'lose' | 'maintain' | 'gain';
  target_calories: number;
  target_water_ml: number;
  updated_at: string;
}

export interface VitalDTO {
  id: number;
  systolic: number;
  diastolic: number;
  heart_rate: number;
  blood_sugar: number;
  unit_sugar?: string;
  status_color: 'green' | 'yellow' | 'red';
  warnings: string[];
  recorded_at: string;
}

export interface DailyLogDTO {
  log_date: string;
  timezone?: string;
  water_ml: number;
  calories_in: number;
  sleep_hours: number;
  updated_at: string;
}

export interface WorkoutPlanDTO {
  id: number;
  day_of_week: string;
  exercise_id: string;
  exercise_name: string;
  muscle_group: string;
  duration_sec: number;
  rest_sec: number;
}

export interface WorkoutSessionDTO {
  id: number;
  exercise_name: string;
  muscle_group: string;
  duration_sec: number;
  calories_burned: number;
  completed_at: string;
}

export interface HabitDTO {
  id: string;
  title: string;
  icon: string;
  completed: boolean;
}

export interface HabitsResponseDTO {
  date: string;
  habits: HabitDTO[];
  completedDates: string[];
}

export const authApi = {
  register: (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
  }) =>
    request<AuthResponseDTO>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponseDTO>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  googleAuth: (payload: {
    idToken?: string;
    accessToken?: string;
    email?: string;
    name?: string;
    googleId?: string;
  }) =>
    request<AuthResponseDTO>('/auth/google', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetPassword: (payload: { email: string; newPassword: string }) =>
    request<{ updated: boolean }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ updated: boolean }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: AuthUserDTO }>('/auth/me'),
};

export const healthApi = {
  getProfile: () => request<ProfileDTO | null>('/profile'),
  updateProfile: (payload: Partial<ProfileDTO>) =>
    request<ProfileDTO>('/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listVitals: () => request<VitalDTO[]>('/vitals'),
  createVital: (
    payload: {
      systolic: number;
      diastolic: number;
      heart_rate: number;
      blood_sugar: number;
    },
    idempotencyKey?: string
  ) =>
    request<VitalDTO>('/vitals', {
      method: 'POST',
      idempotencyKey,
      body: JSON.stringify(payload),
    }),

  listDailyLogs: () => request<DailyLogDTO[]>('/logs'),
  upsertDailyLog: (
    payload: {
      log_date?: string;
      timezone?: string;
      water_ml?: number;
      delta_water_ml?: number;
      calories_in?: number;
      delta_calories_in?: number;
      sleep_hours?: number;
    },
    idempotencyKey?: string
  ) =>
    request<DailyLogDTO>('/logs', {
      method: 'POST',
      idempotencyKey,
      body: JSON.stringify(payload),
    }),

  listWorkoutPlans: () => request<WorkoutPlanDTO[]>('/workouts/plans'),
  createWorkoutPlan: (payload: Omit<WorkoutPlanDTO, 'id'>) =>
    request<WorkoutPlanDTO>('/workouts/plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteWorkoutPlan: (id: number) =>
    request<{ deleted: boolean }>(`/workouts/plans/${id}`, { method: 'DELETE' }),

  listWorkoutSessions: () => request<WorkoutSessionDTO[]>('/workouts/sessions'),
  createWorkoutSession: (
    payload: Omit<WorkoutSessionDTO, 'id' | 'completed_at'>,
    idempotencyKey?: string
  ) =>
    request<WorkoutSessionDTO>('/workouts/sessions', {
      method: 'POST',
      idempotencyKey,
      body: JSON.stringify(payload),
    }),

  listHabits: (date?: string) =>
    request<HabitsResponseDTO>(`/habits${date ? `?date=${date}` : ''}`),
  toggleHabit: (id: string, date?: string) =>
    request<{ habit_id: string; log_date: string; completed: boolean }>(
      `/habits/${id}/toggle`,
      {
        method: 'POST',
        body: JSON.stringify({ date }),
      }
    ),
};
