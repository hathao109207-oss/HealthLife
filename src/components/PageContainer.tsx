import React from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface PageContainerProps {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  children: React.ReactNode;
}

/**
 * Khung trang chuẩn hóa cho toàn bộ Web & Mobile:
 * giới hạn max-w-4xl căn giữa trên màn hình lớn để bố cục thoáng, cân đối và mượt mà.
 */
export const PageContainer = React.memo(function PageContainer({
  title,
  subtitle,
  rightSlot,
  refreshing,
  onRefresh,
  children,
}: PageContainerProps) {
  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="px-4 py-5 md:px-8 md:py-6 pb-12"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={Boolean(refreshing)}
              onRefresh={onRefresh}
            />
          ) : undefined
        }>
        <View className="mx-auto w-full max-w-4xl">
          <View className="mb-5 flex-row flex-wrap items-center justify-between gap-3">
            <View className="flex-1 min-w-[200px]">
              <Text className="text-2xl font-extrabold tracking-tight text-slate-900">
                {title}
              </Text>
              {subtitle ? (
                <Text className="mt-1 text-xs font-medium text-slate-500">
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {rightSlot ? <View>{rightSlot}</View> : null}
          </View>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
});
