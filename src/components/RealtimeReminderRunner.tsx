import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useAuth } from '@/contexts/AuthContext';
import {
  AutoNotificationLog,
  checkAndTriggerDueReminders,
} from '@/services/notifications';

/**
 * Bộ chạy ngầm kiểm tra đồng hồ thời gian thực và tự động hiển thị / gửi thông báo khi đến giờ nhắc nhở.
 */
export function RealtimeReminderRunner() {
  const { user } = useAuth();
  const [activeAlert, setActiveAlert] = useState<AutoNotificationLog | null>(
    null
  );

  useEffect(() => {
    if (!user) return;

    const runCheck = async () => {
      try {
        const triggered = await checkAndTriggerDueReminders(user.id, new Date());
        if (triggered.length > 0) {
          setActiveAlert(triggered[0]);
        }
      } catch {
        // Bỏ qua lỗi đọc storage tạm thời
      }
    };

    runCheck();
    const timer = setInterval(runCheck, 5000);
    return () => clearInterval(timer);
  }, [user]);

  useEffect(() => {
    if (!activeAlert) return;
    const hideTimer = setTimeout(() => setActiveAlert(null), 8000);
    return () => clearTimeout(hideTimer);
  }, [activeAlert]);

  if (!activeAlert) return null;

  return (
    <View className="absolute left-4 right-4 top-3 z-50 flex-row items-center justify-between rounded-2xl border border-emerald-300 bg-emerald-900 p-3.5 shadow-xl">
      <View className="flex-1 pr-3">
        <Text className="text-xs font-extrabold text-emerald-300">
          🔔 THÔNG BÁO TỰ ĐỘNG • {new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
        </Text>
        <Text className="mt-0.5 text-sm font-bold text-white">
          {activeAlert.title}
        </Text>
        <Text className="mt-0.5 text-xs text-emerald-100">
          {activeAlert.body}
        </Text>
      </View>
      <Pressable
        onPress={() => setActiveAlert(null)}
        className="rounded-full bg-emerald-800 p-1.5">
        <Ionicons name="close" size={16} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}
