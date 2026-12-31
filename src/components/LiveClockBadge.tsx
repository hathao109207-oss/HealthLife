import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

/**
 * Component đồng hồ thời gian thực độc lập (memo hóa) để tránh làm re-render cả trang Insights mỗi giây.
 */
export const LiveClockBadge = React.memo(function LiveClockBadge() {
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(
        new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <View className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1">
      <Text className="text-xs font-extrabold text-emerald-800">🕒 {clock}</Text>
    </View>
  );
});
