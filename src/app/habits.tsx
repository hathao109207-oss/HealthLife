import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { PageContainer } from '@/components/PageContainer';
import { ProgressBar } from '@/components/ProgressBar';
import { DEFAULT_HABITS } from '@/constants/health';
import { useAuth } from '@/contexts/AuthContext';
import { HabitDTO, healthApi } from '@/services/api';
import { appendJournalActivity } from '@/services/dailyJournal';
import { enqueueOfflineAction } from '@/services/offlineSync';
import { getLocalISODate } from '@/utils/dateUtils';
import { calculateStreak } from '@/utils/healthCalculations';

const TODAY = getLocalISODate();

export default function HabitsScreen() {
  const { user, activeDate } = useAuth();
  const [habits, setHabits] = useState<HabitDTO[]>(
    DEFAULT_HABITS.map((h) => ({ ...h, completed: false }))
  );
  const [completedDates, setCompletedDates] = useState<string[]>([]);
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const storageKey = user ? `@healthlife/habits_${user.id}` : '@healthlife/habits_guest';

  const loadHabits = useCallback(async () => {
    const localRaw = await AsyncStorage.getItem(storageKey);
    let localHabits: HabitDTO[] | null = null;
    if (localRaw) {
      try {
        localHabits = JSON.parse(localRaw) as HabitDTO[];
      } catch {
        localHabits = null;
      }
    }

    try {
      const res = await healthApi.listHabits(TODAY);
      setHabits(localHabits ?? res.habits);
      setCompletedDates(res.completedDates);
    } catch {
      if (localHabits) setHabits(localHabits);
    }
  }, [storageKey]);

  useEffect(() => {
    loadHabits();
  }, [loadHabits]);

  const saveLocalHabits = async (nextHabits: HabitDTO[]) => {
    setHabits(nextHabits);
    await AsyncStorage.setItem(storageKey, JSON.stringify(nextHabits));
  };

  const handleCreateHabit = async () => {
    const title = newHabitTitle.trim();
    if (!title) return;
    const next: HabitDTO[] = [
      ...habits,
      {
        id: `habit_${Date.now()}`,
        title,
        icon: 'checkmark-circle-outline',
        completed: false,
      },
    ];
    await saveLocalHabits(next);
    setNewHabitTitle('');
  };

  const handleSaveEdit = async (id: string) => {
    const title = editingTitle.trim();
    if (!title) return;
    const next = habits.map((h) => (h.id === id ? { ...h, title } : h));
    await saveLocalHabits(next);
    setEditingId(null);
    setEditingTitle('');
  };

  const handleDeleteHabit = async (id: string) => {
    const next = habits.filter((h) => h.id !== id);
    await saveLocalHabits(next);
  };

  const toggleHabit = async (habitId: string) => {
    const nextHabits = habits.map((h) =>
      h.id === habitId ? { ...h, completed: !h.completed } : h
    );
    await saveLocalHabits(nextHabits);

    const anyCompletedToday = nextHabits.some((h) => h.completed);
    setCompletedDates((prev) => {
      const withoutToday = prev.filter((d) => d !== TODAY);
      return anyCompletedToday ? [...withoutToday, TODAY] : withoutToday;
    });

    try {
      await healthApi.toggleHabit(habitId, TODAY);
    } catch {
      await enqueueOfflineAction('TOGGLE_HABIT', { id: habitId, date: TODAY });
    }

    if (user) {
      const toggled = nextHabits.find((h) => h.id === habitId);
      const doneCnt = nextHabits.filter((h) => h.completed).length;
      if (toggled) {
        await appendJournalActivity(
          user.id,
          activeDate,
          `🔥 Thói quen: ${toggled.completed ? 'Hoàn thành' : 'Bỏ chọn'} "${toggled.title}" (${doneCnt}/${nextHabits.length})`
        );
      }
    }
  };

  const completedCount = useMemo(
    () => habits.filter((h) => h.completed).length,
    [habits]
  );

  const streak = useMemo(
    () => calculateStreak(completedDates, TODAY),
    [completedDates]
  );

  return (
    <PageContainer
      title="🔥 Kỷ Luật & Thói Quen"
      subtitle="Xây dựng thói quen lành mạnh hằng ngày và bảo vệ chuỗi Streak liên tiếp">
        {/* Streak Banner */}
        <View className="mb-4 flex-row items-center justify-between rounded-2xl border border-orange-200 bg-orange-50 p-5 shadow-sm">
          <View>
            <Text className="text-[13px] font-bold text-orange-800">
              CHUỖI DUY TRÌ HIỆN TẠI
            </Text>
            <Text className="mt-0.5 text-[32px] font-extrabold text-orange-600">
              🔥 {streak.currentStreak} ngày
            </Text>
          </View>
          <View className="items-end">
            <Text className="text-xs text-orange-800">Kỷ lục</Text>
            <Text className="text-lg font-extrabold text-orange-700">
              🏆 {streak.longestStreak} ngày
            </Text>
          </View>
        </View>

        {/* Tỷ lệ hoàn thành trong ngày */}
        <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
          <ProgressBar
            label="Hoàn thành thói quen hôm nay"
            current={completedCount}
            target={Math.max(1, habits.length)}
            unit="thói quen"
            barClassName="bg-green-600"
          />

          <View className="mt-2 flex-row gap-2">
            <TextInput
              value={newHabitTitle}
              onChangeText={setNewHabitTitle}
              placeholder="Thêm thói quen mới (VD: Uống trà xanh)"
              className="flex-1 rounded-[10px] border border-slate-300 px-2.5 py-2 text-[13px]"
            />
            <Pressable
              onPress={handleCreateHabit}
              className="justify-center rounded-[10px] bg-green-600 px-3.5">
              <Text className="text-[13px] font-bold text-white">+ Tạo</Text>
            </Pressable>
          </View>
        </View>

        {/* Danh sách thói quen (Tạo / Sửa / Xóa / Hoàn thành) */}
        {habits.map((habit) => (
          <View
            key={habit.id}
            className={`mb-2.5 rounded-[14px] border p-3.5 ${
              habit.completed
                ? 'border-green-300 bg-green-50'
                : 'border-slate-200 bg-white'
            }`}>
            {editingId === habit.id ? (
              <View className="flex-row items-center gap-2">
                <TextInput
                  value={editingTitle}
                  onChangeText={setEditingTitle}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                />
                <Pressable
                  onPress={() => handleSaveEdit(habit.id)}
                  className="rounded-lg bg-green-600 px-3 py-1.5">
                  <Text className="text-xs font-bold text-white">Lưu</Text>
                </Pressable>
                <Pressable
                  onPress={() => setEditingId(null)}
                  className="rounded-lg bg-slate-200 px-2.5 py-1.5">
                  <Text className="text-xs font-bold text-slate-700">Hủy</Text>
                </Pressable>
              </View>
            ) : (
              <View className="flex-row items-center justify-between">
                <Pressable
                  onPress={() => toggleHabit(habit.id)}
                  className="flex-1 flex-row items-center gap-3 pr-2">
                  <Ionicons
                    name={habit.completed ? 'checkmark-circle' : 'ellipse-outline'}
                    size={24}
                    color={habit.completed ? '#16A34A' : '#94A3B8'}
                  />
                  <Text
                    className={`flex-1 text-[15px] font-semibold ${
                      habit.completed
                        ? 'text-green-700 line-through'
                        : 'text-slate-900'
                    }`}>
                    {habit.title}
                  </Text>
                </Pressable>
                <View className="flex-row items-center gap-2.5">
                  <Pressable
                    onPress={() => {
                      setEditingId(habit.id);
                      setEditingTitle(habit.title);
                    }}>
                    <Ionicons name="create-outline" size={18} color="#0284C7" />
                  </Pressable>
                  <Pressable onPress={() => handleDeleteHabit(habit.id)}>
                    <Ionicons name="trash-outline" size={18} color="#DC2626" />
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        ))}
    </PageContainer>
  );
}
