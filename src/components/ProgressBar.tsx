import React from 'react';
import { Text, View } from 'react-native';

interface ProgressBarProps {
  label: string;
  current: number;
  target: number;
  unit: string;
  barClassName?: string;
}

export const ProgressBar = React.memo(function ProgressBar({
  label,
  current,
  target,
  unit,
  barClassName = 'bg-emerald-600',
}: ProgressBarProps) {
  const safeTarget = Math.max(1, target);
  const ratio = Math.min(1, Math.max(0, current / safeTarget));
  const percent = Math.round((current / safeTarget) * 100);

  return (
    <View className="mb-3.5">
      <View className="mb-1.5 flex-row items-center justify-between">
        <Text className="text-sm font-semibold text-slate-800">{label}</Text>
        <Text className="text-xs font-bold text-slate-600">
          {current} / {target} {unit}{' '}
          <Text className="text-slate-400">({percent}%)</Text>
        </Text>
      </View>
      <View className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <View
          className={`h-full rounded-full ${barClassName}`}
          style={{ width: `${Math.min(100, ratio * 100)}%` }}
        />
      </View>
    </View>
  );
});
