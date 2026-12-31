import React from 'react';
import { Text, View } from 'react-native';

export interface ChartPoint {
  label: string;
  value: number;
  secondaryValue?: number;
  alert?: boolean;
}

interface TrendBarChartProps {
  title: string;
  subtitle?: string;
  unit: string;
  data: ChartPoint[];
  barClassName?: string;
  alertBarClassName?: string;
  targetValue?: number;
}

/**
 * Biểu đồ cột xu hướng theo tuần/tháng thuần NativeWind (được memo hóa tránh render thừa).
 */
export const TrendBarChart = React.memo(function TrendBarChart({
  title,
  subtitle,
  unit,
  data,
  barClassName = 'bg-sky-500',
  alertBarClassName = 'bg-rose-500',
  targetValue,
}: TrendBarChartProps) {
  const maxVal = Math.max(1, targetValue ?? 0, ...data.map((d) => d.value));

  return (
    <View className="mb-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <View className="mb-3 flex-row items-baseline justify-between">
        <View>
          <Text className="text-base font-bold text-slate-900">{title}</Text>
          {subtitle ? (
            <Text className="mt-0.5 text-xs text-slate-500">{subtitle}</Text>
          ) : null}
        </View>
        {targetValue !== undefined ? (
          <View className="rounded-full bg-slate-100 px-2.5 py-0.5">
            <Text className="text-[11px] font-bold text-slate-600">
              Mục tiêu: {targetValue} {unit}
            </Text>
          </View>
        ) : null}
      </View>

      {data.length === 0 ? (
        <Text className="py-8 text-center text-xs italic text-slate-400">
          Chưa đủ dữ liệu để vẽ biểu đồ xu hướng.
        </Text>
      ) : (
        <View className="h-40 flex-row items-end justify-between gap-2 pt-4">
          {data.map((item, idx) => {
            const pct = Math.min(
              100,
              Math.max(5, Math.round((item.value / maxVal) * 100))
            );
            return (
              <View key={`${item.label}-${idx}`} className="flex-1 items-center">
                <Text className="mb-1 text-[10px] font-bold text-slate-600">
                  {item.value > 0 ? item.value : '0'}
                </Text>
                <View className="h-24 w-full max-w-[30px] justify-end overflow-hidden rounded-t-xl bg-slate-100">
                  <View
                    className={`w-full rounded-t-xl ${
                      item.alert ? alertBarClassName : barClassName
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </View>
                <Text className="mt-1.5 text-[10px] font-semibold text-slate-500">
                  {item.label}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
});
