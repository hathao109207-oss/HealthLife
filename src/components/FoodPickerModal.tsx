import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { FoodItem, VIETNAMESE_FOODS } from '@/constants/foods';
import { getManagedFoods } from '@/services/contentStore';

interface FoodPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectFood: (food: FoodItem, servingMultiplier: number) => void;
}

const CATEGORIES = ['Tất cả', 'Món chính', 'Đồ uống', 'Ăn nhẹ', 'Tráng miệng'] as const;
const SERVING_OPTIONS = [0.5, 1, 1.5, 2] as const;

export function FoodPickerModal({
  visible,
  onClose,
  onSelectFood,
}: FoodPickerModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Tất cả');
  const [serving, setServing] = useState<number>(1);
  const [foodsList, setFoodsList] = useState<FoodItem[]>(VIETNAMESE_FOODS);

  useEffect(() => {
    if (visible) {
      getManagedFoods().then(setFoodsList);
    }
  }, [visible]);

  const filteredFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return foodsList.filter((f) => {
      const matchCat = category === 'Tất cả' || f.category === category;
      const matchQuery = !q || f.name.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [query, category, foodsList]);

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View className="flex-1 justify-end bg-black/40">
        <View className="max-h-[85%] rounded-t-3xl bg-white p-4">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-lg font-extrabold text-slate-900">
              🍲 Kho món ăn Việt Nam
            </Text>
            <Pressable
              onPress={onClose}
              className="rounded-full bg-slate-100 p-1.5">
              <Ionicons name="close" size={20} color="#334155" />
            </Pressable>
          </View>

          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Tìm phở, cơm tấm, bún bò, gỏi cuốn..."
            className="mb-2.5 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          {/* Chọn khẩu phần */}
          <View className="mb-2.5 flex-row items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
            <Text className="text-xs font-bold text-slate-700">Khẩu phần:</Text>
            <View className="flex-row gap-1.5">
              {SERVING_OPTIONS.map((opt) => (
                <Pressable
                  key={opt}
                  onPress={() => setServing(opt)}
                  className={`rounded-lg px-2.5 py-1 ${
                    serving === opt ? 'bg-orange-600' : 'bg-white border border-slate-200'
                  }`}>
                  <Text
                    className={`text-xs font-bold ${
                      serving === opt ? 'text-white' : 'text-slate-700'
                    }`}>
                    {opt}x
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mb-3 flex-grow-0">
            <View className="flex-row gap-1.5">
              {CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  className={`rounded-full px-3 py-1.5 ${
                    category === cat ? 'bg-green-600' : 'bg-slate-100'
                  }`}>
                  <Text
                    className={`text-xs font-bold ${
                      category === cat ? 'text-white' : 'text-slate-700'
                    }`}>
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          <ScrollView className="max-h-[360px]">
            {filteredFoods.map((food) => {
              const cal = Math.round(food.calories * serving);
              const p = Math.round(food.proteinG * serving);
              const c = Math.round(food.carbsG * serving);
              const f = Math.round(food.fatG * serving);
              return (
                <Pressable
                  key={food.id}
                  onPress={() => {
                    onSelectFood(food, serving);
                    onClose();
                  }}
                  className="mb-2 flex-row items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <View className="flex-1 pr-2">
                    <Text className="text-sm font-bold text-slate-900">
                      {food.name}
                    </Text>
                    <Text className="mt-0.5 text-xs text-slate-500">
                      {serving}× ({food.servingLabel}) • P: {p}g | C: {c}g | F: {f}g
                    </Text>
                  </View>
                  <View className="rounded-lg bg-orange-100 px-2.5 py-1">
                    <Text className="text-xs font-extrabold text-orange-700">
                      +{cal} kcal
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
