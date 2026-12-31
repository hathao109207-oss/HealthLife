import { Ionicons } from '@expo/vector-icons';
import { Slot, useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/contexts/AuthContext';

interface NavChildItem {
  label: string;
  href: string;
  matchTab?: string;
}

interface NavGroupItem {
  key: string;
  category?: string;
  label: string;
  href: '/' | '/habits' | '/workout' | '/vitals' | '/insights' | '/profile' | '/admin';
  icon: keyof typeof Ionicons.glyphMap;
  children?: NavChildItem[];
}

/**
 * Sắp xếp theo tần suất sử dụng thực tế (hằng ngày ở trên, thiết lập/tài khoản ở dưới)
 * và đặt từng mục con về đúng miền nghiệp vụ.
 */
const USER_NAV_GROUPS: NavGroupItem[] = [
  {
    key: 'today',
    category: 'HẰNG NGÀY',
    label: 'Hôm nay',
    href: '/',
    icon: 'sunny-outline',
    children: [
      { label: 'Tiến độ & Dinh dưỡng', href: '/?section=progress', matchTab: 'progress' },
      { label: 'Mục tiêu & Nhật ký', href: '/?section=journal', matchTab: 'journal' },
      { label: 'Theo dõi giấc ngủ', href: '/?section=sleep', matchTab: 'sleep' },
    ],
  },
  {
    key: 'habits',
    label: 'Thói quen',
    href: '/habits',
    icon: 'flame-outline',
  },
  {
    key: 'workout',
    label: 'Tập luyện',
    href: '/workout',
    icon: 'barbell-outline',
    children: [
      { label: 'Đồng hồ & Chạy/Đi bộ', href: '/workout?section=active', matchTab: 'active' },
      { label: 'Lịch tập theo thứ', href: '/workout?section=planner', matchTab: 'planner' },
    ],
  },
  {
    key: 'vitals',
    category: 'SỨC KHỎE & PHÂN TÍCH',
    label: 'Sức khỏe & Sinh tồn',
    href: '/vitals',
    icon: 'heart-outline',
    children: [
      { label: 'Sổ chỉ số sinh tồn', href: '/vitals?section=vitals', matchTab: 'vitals' },
      { label: 'Chỉ số BMI / BMR / TDEE', href: '/vitals?section=profile', matchTab: 'profile' },
    ],
  },
  {
    key: 'insights',
    label: 'Phân tích & Tiện ích',
    href: '/insights',
    icon: 'stats-chart-outline',
    children: [
      { label: 'Biểu đồ xu hướng', href: '/insights?section=charts', matchTab: 'charts' },
      { label: 'Nhắc nhở tự động', href: '/insights?section=reminders', matchTab: 'reminders' },
      { label: 'Coaching, Huy hiệu & Báo cáo', href: '/insights?section=tools', matchTab: 'tools' },
    ],
  },
  {
    key: 'profile',
    category: 'TÀI KHOẢN',
    label: 'Hồ sơ cá nhân',
    href: '/profile',
    icon: 'person-circle-outline',
    children: [
      { label: 'Thông tin hành chính & BHYT', href: '/profile?section=identity', matchTab: 'identity' },
      { label: 'Tiền sử y tế & Nhóm máu', href: '/profile?section=medical', matchTab: 'medical' },
      { label: 'Liên hệ khẩn cấp', href: '/profile?section=emergency', matchTab: 'emergency' },
      { label: 'Bảo mật & Đổi mật khẩu', href: '/profile?section=security', matchTab: 'security' },
    ],
  },
];

const ADMIN_NAV_GROUPS: NavGroupItem[] = [
  {
    key: 'admin',
    category: 'QUẢN TRỊ HỆ THỐNG',
    label: 'Quản trị',
    href: '/admin',
    icon: 'shield-checkmark-outline',
    children: [
      { label: 'Tổng quan & Dữ liệu', href: '/admin?tab=overview', matchTab: 'overview' },
      { label: 'Quản lý người dùng', href: '/admin?tab=users', matchTab: 'users' },
      { label: 'Quản lý nội dung', href: '/admin?tab=content', matchTab: 'content' },
      { label: 'Thông báo hệ thống', href: '/admin?tab=notifications', matchTab: 'notifications' },
      { label: 'Bảo mật & Nhật ký', href: '/admin?tab=security', matchTab: 'security' },
    ],
  },
  {
    key: 'insights',
    category: 'THEO DÕI CHUNG',
    label: 'Phân tích & Báo cáo',
    href: '/insights',
    icon: 'stats-chart-outline',
    children: [
      { label: 'Biểu đồ xu hướng', href: '/insights?section=charts', matchTab: 'charts' },
      { label: 'Nhắc nhở tự động', href: '/insights?section=reminders', matchTab: 'reminders' },
      { label: 'Coaching & Báo cáo', href: '/insights?section=tools', matchTab: 'tools' },
    ],
  },
];

export default function AppTabs() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ tab?: string; section?: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();

  const isDesktop = width >= 768;
  const isAdmin = user?.role === 'admin';
  const navGroups = isAdmin ? ADMIN_NAV_GROUPS : USER_NAV_GROUPS;

  const [expandedKey, setExpandedKey] = useState<string>(
    isAdmin ? 'admin' : 'today'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const initials = useMemo(() => {
    const parts = (user?.name || 'HL').trim().split(/\s+/);
    return parts
      .slice(-2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
  }, [user?.name]);

  useEffect(() => {
    if (isAdmin && pathname === '/') {
      router.replace('/admin?tab=overview');
    } else if (!isAdmin && pathname === '/admin') {
      router.replace('/');
    }
  }, [isAdmin, pathname, router]);

  useEffect(() => {
    const matched = navGroups.find((g) => g.href === pathname);
    if (matched) {
      setExpandedKey(matched.key);
    }
  }, [pathname, navGroups]);

  const activeSubKey = params.tab || params.section || '';

  const renderNavTree = (onNavigate?: () => void) => (
    <View className="gap-1">
      {navGroups.map((group) => {
        const isGroupActive = pathname === group.href;
        const isExpanded = expandedKey === group.key;
        const hasChildren = Boolean(group.children && group.children.length > 0);

        return (
          <View key={group.key}>
            {group.category ? (
              <Text className="mb-1.5 mt-3 px-3 text-[10px] font-bold tracking-widest text-slate-400">
                {group.category}
              </Text>
            ) : null}

            <Pressable
              onPress={() => {
                if (hasChildren) {
                  setExpandedKey((prev) =>
                    prev === group.key ? '' : group.key
                  );
                }
                const targetHref =
                  hasChildren && !isGroupActive
                    ? group.children![0].href
                    : group.href;
                router.replace(targetHref as never);
                if (!hasChildren) onNavigate?.();
              }}
              className={`flex-row items-center justify-between rounded-xl px-3 py-2.5 active:opacity-80 ${
                isGroupActive ? 'bg-emerald-600 shadow-sm' : 'bg-transparent'
              }`}>
              <View className="flex-row items-center gap-3">
                <Ionicons
                  name={group.icon}
                  size={18}
                  color={isGroupActive ? '#FFFFFF' : '#475569'}
                />
                <Text
                  className={`text-[13px] font-bold ${
                    isGroupActive ? 'text-white' : 'text-slate-700'
                  }`}>
                  {group.label}
                </Text>
              </View>
              {hasChildren ? (
                <Ionicons
                  name={isExpanded ? 'chevron-down' : 'chevron-forward'}
                  size={14}
                  color={isGroupActive ? '#FFFFFF' : '#94A3B8'}
                />
              ) : null}
            </Pressable>

            {hasChildren && isExpanded ? (
              <View className="ml-4 mt-1 border-l-2 border-emerald-200/80 pl-2.5">
                {group.children!.map((child) => {
                  const isChildActive =
                    isGroupActive &&
                    (activeSubKey === child.matchTab ||
                      (!activeSubKey && child === group.children![0]));
                  return (
                    <Pressable
                      key={child.href}
                      onPress={() => {
                        router.replace(child.href as never);
                        onNavigate?.();
                      }}
                      className={`mb-0.5 rounded-lg px-2.5 py-2 active:opacity-75 ${
                        isChildActive ? 'bg-emerald-50' : 'bg-transparent'
                      }`}>
                      <Text
                        className={`text-xs ${
                          isChildActive
                            ? 'font-bold text-emerald-700'
                            : 'font-medium text-slate-600'
                        }`}>
                        {child.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );

  if (isDesktop) {
    return (
      <View className="flex-1 flex-row bg-slate-50">
        {/* Thanh navbar dọc bên trái tinh gọn, phân tầng theo ưu tiên */}
        <View className="w-[268px] justify-between border-r border-slate-200/90 bg-white px-3.5 py-4 shadow-sm">
          <ScrollView showsVerticalScrollIndicator={false}>
            <View className="mb-3 flex-row items-center gap-3 px-2 py-1">
              <View className="h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100">
                <Ionicons name="leaf" size={22} color="#059669" />
              </View>
              <View>
                <Text className="text-base font-extrabold tracking-tight text-slate-900">
                  HealthLife
                </Text>
                <Text className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">
                  {isAdmin ? 'Admin Portal' : 'Wellness Hub'}
                </Text>
              </View>
            </View>

            {renderNavTree()}
          </ScrollView>

          <View className="mt-3 border-t border-slate-100 pt-3">
            <View className="mb-2.5 flex-row items-center gap-2.5 px-1.5">
              <View className="h-9 w-9 items-center justify-center rounded-full bg-emerald-600">
                <Text className="text-xs font-extrabold text-white">
                  {initials}
                </Text>
              </View>
              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="text-xs font-bold text-slate-900">
                  {user?.name ?? 'Người dùng'}
                </Text>
                <Text numberOfLines={1} className="text-[11px] text-slate-500">
                  {user?.email ?? ''}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={logout}
              className="flex-row items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2 active:opacity-75">
              <Ionicons name="log-out-outline" size={15} color="#475569" />
              <Text className="text-xs font-bold text-slate-700">
                Đăng xuất
              </Text>
            </Pressable>
          </View>
        </View>

        <View className="flex-1">
          <Slot />
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-white">
      <View className="border-b border-slate-200 bg-white px-3.5 py-2.5 shadow-sm">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => setMobileMenuOpen((o) => !o)}
              className="rounded-xl bg-slate-100 p-1.5 active:opacity-75">
              <Ionicons
                name={mobileMenuOpen ? 'close' : 'menu'}
                size={20}
                color="#0F172A"
              />
            </Pressable>
            <Ionicons name="leaf" size={18} color="#059669" />
            <Text className="text-sm font-extrabold text-slate-900">
              HealthLife
            </Text>
            <View
              className={`rounded-full px-2 py-0.5 ${
                isAdmin ? 'bg-purple-100' : 'bg-emerald-100'
              }`}>
              <Text
                className={`text-[10px] font-extrabold ${
                  isAdmin ? 'text-purple-700' : 'text-emerald-700'
                }`}>
                {isAdmin ? 'ADMIN' : 'USER'}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={logout}
            className="flex-row items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 active:opacity-75">
            <Ionicons name="log-out-outline" size={13} color="#334155" />
            <Text className="text-[11px] font-bold text-slate-700">Thoát</Text>
          </Pressable>
        </View>

        {mobileMenuOpen ? (
          <View className="mt-2.5 max-h-[420px] border-t border-slate-100 pt-2">
            <ScrollView showsVerticalScrollIndicator={false}>
              {renderNavTree(() => setMobileMenuOpen(false))}
            </ScrollView>
          </View>
        ) : null}
      </View>

      <View className="flex-1 bg-slate-50">
        <Slot />
      </View>
    </SafeAreaView>
  );
}
