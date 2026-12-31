/**
 * Kho thực phẩm Việt Nam phổ biến kèm thông số dinh dưỡng đa lượng (Macros).
 */

export interface FoodItem {
  id: string;
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  category: 'Món chính' | 'Đồ uống' | 'Ăn nhẹ' | 'Tráng miệng';
}

export interface MacroTotals {
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export const VIETNAMESE_FOODS: FoodItem[] = [
  {
    id: 'pho-bo',
    name: 'Phở bò tái chín',
    servingLabel: '1 tô vừa',
    calories: 450,
    proteinG: 26,
    carbsG: 56,
    fatG: 12,
    category: 'Món chính',
  },
  {
    id: 'com-tam-suon',
    name: 'Cơm tấm sườn bì chả',
    servingLabel: '1 đĩa',
    calories: 620,
    proteinG: 32,
    carbsG: 72,
    fatG: 22,
    category: 'Món chính',
  },
  {
    id: 'bun-bo-hue',
    name: 'Bún bò Huế',
    servingLabel: '1 tô vừa',
    calories: 480,
    proteinG: 25,
    carbsG: 58,
    fatG: 15,
    category: 'Món chính',
  },
  {
    id: 'banh-mi-thit',
    name: 'Bánh mì thịt nguội trứng',
    servingLabel: '1 ổ',
    calories: 380,
    proteinG: 18,
    carbsG: 44,
    fatG: 14,
    category: 'Món chính',
  },
  {
    id: 'com-ga-xoi-mo',
    name: 'Cơm ức gà luộc + rau củ',
    servingLabel: '1 phần',
    calories: 410,
    proteinG: 38,
    carbsG: 46,
    fatG: 7,
    category: 'Món chính',
  },
  {
    id: 'goi-cuon',
    name: 'Gỏi cuốn tôm thịt',
    servingLabel: '2 cuốn',
    calories: 160,
    proteinG: 12,
    carbsG: 20,
    fatG: 3,
    category: 'Ăn nhẹ',
  },
  {
    id: 'trung-luoc',
    name: 'Trứng gà luộc',
    servingLabel: '2 quả',
    calories: 155,
    proteinG: 13,
    carbsG: 1,
    fatG: 11,
    category: 'Ăn nhẹ',
  },
  {
    id: 'sua-chua-khong-duong',
    name: 'Sữa chua không đường + hạt chia',
    servingLabel: '1 hũ',
    calories: 120,
    proteinG: 6,
    carbsG: 12,
    fatG: 5,
    category: 'Tráng miệng',
  },
  {
    id: 'ca-phe-sua-da',
    name: 'Cà phê sữa đá',
    servingLabel: '1 ly',
    calories: 140,
    proteinG: 3,
    carbsG: 22,
    fatG: 4,
    category: 'Đồ uống',
  },
  {
    id: 'sinh-to-bo',
    name: 'Sinh tố bơ ít đường',
    servingLabel: '1 ly',
    calories: 240,
    proteinG: 4,
    carbsG: 24,
    fatG: 15,
    category: 'Đồ uống',
  },
];

/**
 * Tính mục tiêu đa lượng khuyến nghị (30% Protein, 45% Carbs, 25% Fat) từ Calo mục tiêu.
 */
export function calculateMacroTargets(targetCalories: number): MacroTotals {
  const safeCal = Math.max(1200, targetCalories);
  return {
    proteinG: Math.round((safeCal * 0.3) / 4),
    carbsG: Math.round((safeCal * 0.45) / 4),
    fatG: Math.round((safeCal * 0.25) / 9),
  };
}
