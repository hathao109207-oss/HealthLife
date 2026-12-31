import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageContainer } from '@/components/PageContainer';
import { ChartPoint, TrendBarChart } from '@/components/TrendCharts';
import { FoodItem } from '@/constants/foods';
import { ExerciseTemplate, MuscleGroup } from '@/constants/health';
import { useAuth } from '@/contexts/AuthContext';
import {
  AuditLogEntry,
  createSystemBroadcast,
  deleteSystemBroadcast,
  getAuditLogs,
  getSystemBroadcasts,
  getSystemConfig,
  saveSystemConfig,
  SystemBroadcast,
  SystemConfig,
} from '@/services/adminSystem';
import {
  DailyLogDTO,
  healthApi,
  ProfileDTO,
  VitalDTO,
  WorkoutSessionDTO,
} from '@/services/api';
import {
  adminCreateUser,
  adminUpdateUser,
  AuthUser,
  deleteStoredUser,
  getStoredUsers,
  toggleUserLockStatus,
  toPublicUser,
  updateStoredUserRole,
  UserRole,
} from '@/services/authStorage';
import {
  getHealthArticles,
  getManagedExercises,
  getManagedFoods,
  HealthArticle,
  saveHealthArticles,
  saveManagedExercises,
  saveManagedFoods,
} from '@/services/contentStore';
import { calculateBMI } from '@/utils/healthCalculations';

type AdminTab = 'overview' | 'users' | 'content' | 'notifications' | 'security';

export default function AdminScreen() {
  const { user } = useAuth();
  const { tab } = useLocalSearchParams<{ tab?: AdminTab }>();
  const activeTab: AdminTab =
    tab === 'users' ||
    tab === 'content' ||
    tab === 'notifications' ||
    tab === 'security'
      ? tab
      : 'overview';
  const [banner, setBanner] = useState<string | null>(null);

  // 1.1 & 1.2 Users
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<AuthUser | null>(null);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserPass, setNewUserPass] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('user');

  // 1.3 Health Data
  const [profile, setProfile] = useState<ProfileDTO | null>(null);
  const [vitals, setVitals] = useState<VitalDTO[]>([]);
  const [logs, setLogs] = useState<DailyLogDTO[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutSessionDTO[]>([]);

  // 1.4 Content
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [exercises, setExercises] = useState<ExerciseTemplate[]>([]);
  const [articles, setArticles] = useState<HealthArticle[]>([]);
  const [foodName, setFoodName] = useState('');
  const [foodCal, setFoodCal] = useState('');
  const [exerciseName, setExerciseName] = useState('');
  const [exerciseGroup, setExerciseGroup] = useState<MuscleGroup>('Cardio');
  const [articleTitle, setArticleTitle] = useState('');
  const [articleSummary, setArticleSummary] = useState('');

  // 1.5 Broadcast Notifications
  const [broadcasts, setBroadcasts] = useState<SystemBroadcast[]>([]);
  const [bcTitle, setBcTitle] = useState('');
  const [bcMessage, setBcMessage] = useState('');
  const [bcTarget, setBcTarget] = useState<'all' | 'user' | 'admin'>('all');

  // 1.6 Audit & System Config
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [sysConfig, setSysConfig] = useState<SystemConfig>({
    allowRegistration: true,
    maintenanceMode: false,
    defaultWaterGoalMl: 2000,
  });

  const actor = user?.name ?? 'Admin';

  const loadAdminData = useCallback(async () => {
    const [stored, fList, eList, aList, bcList, audList, cfg] =
      await Promise.all([
        getStoredUsers(),
        getManagedFoods(),
        getManagedExercises(),
        getHealthArticles(),
        getSystemBroadcasts(),
        getAuditLogs(),
        getSystemConfig(),
      ]);

    setUsers(stored.map(toPublicUser));
    setFoods(fList);
    setExercises(eList);
    setArticles(aList);
    setBroadcasts(bcList);
    setAuditLogs(audList);
    setSysConfig(cfg);

    try {
      const [p, v, l, w] = await Promise.all([
        healthApi.getProfile(),
        healthApi.listVitals(),
        healthApi.listDailyLogs(),
        healthApi.listWorkoutSessions(),
      ]);
      setProfile(p);
      setVitals(v);
      setLogs(l);
      setWorkouts(w);
    } catch {
      // Giữ trạng thái cục bộ nếu server chưa bật
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAdminData();
    }, [loadAdminData])
  );

  // --- Derived stats ---
  const totalLogins = useMemo(
    () => users.reduce((sum, u) => sum + (u.loginCount ?? 0), 0),
    [users]
  );

  const activeUsersCount = useMemo(
    () => users.filter((u) => u.status === 'active').length,
    [users]
  );

  const newUsersCount = useMemo(() => {
    const cutoff = Date.now() - 7 * 86_400_000;
    return users.filter((u) => new Date(u.createdAt).getTime() >= cutoff).length;
  }, [users]);

  const userGrowthChart: ChartPoint[] = useMemo(() => {
    const byDate: Record<string, number> = {};
    users.forEach((u) => {
      const day = u.createdAt.slice(5, 10);
      byDate[day] = (byDate[day] ?? 0) + 1;
    });
    return Object.entries(byDate)
      .slice(-7)
      .map(([label, value]) => ({ label, value }));
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone ?? '').toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const alertVitals = useMemo(
    () =>
      vitals.filter(
        (v) => v.status_color === 'red' || v.status_color === 'yellow'
      ),
    [vitals]
  );

  // --- Handlers ---
  const handleAddUser = async () => {
    try {
      const updated = await adminCreateUser(
        {
          name: newUserName,
          email: newUserEmail,
          phone: newUserPhone,
          password: newUserPass,
          role: newUserRole,
        },
        actor
      );
      setUsers(updated);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPhone('');
      setNewUserPass('');
      setBanner('Đã thêm tài khoản mới.');
      setAuditLogs(await getAuditLogs());
    } catch (err) {
      Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không thể thêm.');
    }
  };

  const handleToggleLock = async (target: AuthUser) => {
    if (target.id === user?.id) return;
    const updated = await toggleUserLockStatus(target.id, actor);
    setUsers(updated);
    setAuditLogs(await getAuditLogs());
  };

  const handleToggleRole = async (target: AuthUser) => {
    if (target.id === user?.id) return;
    const nextRole = target.role === 'admin' ? 'user' : 'admin';
    const updated = await updateStoredUserRole(target.id, nextRole, actor);
    setUsers(updated);
    setAuditLogs(await getAuditLogs());
  };

  const handleDeleteUser = async (target: AuthUser) => {
    if (target.id === user?.id) return;
    const updated = await deleteStoredUser(target.id, actor);
    setUsers(updated);
    if (selectedUser?.id === target.id) setSelectedUser(null);
    setAuditLogs(await getAuditLogs());
  };

  const handleSaveUserEdit = async () => {
    if (!selectedUser) return;
    const updated = await adminUpdateUser(
      selectedUser.id,
      {
        name: selectedUser.name,
        phone: selectedUser.phone,
        role: selectedUser.role,
      },
      actor
    );
    setUsers(updated);
    setBanner(`Đã cập nhật thông tin ${selectedUser.name}`);
    setAuditLogs(await getAuditLogs());
  };

  const handleAddFood = async () => {
    if (!foodName.trim() || !Number(foodCal)) return;
    const next: FoodItem[] = [
      {
        id: `food_${Date.now()}`,
        name: foodName.trim(),
        servingLabel: '1 phần',
        calories: Number(foodCal),
        proteinG: Math.round((Number(foodCal) * 0.25) / 4),
        carbsG: Math.round((Number(foodCal) * 0.5) / 4),
        fatG: Math.round((Number(foodCal) * 0.25) / 9),
        category: 'Món chính',
      },
      ...foods,
    ];
    setFoods(await saveManagedFoods(next, actor, `Thêm món: ${foodName.trim()}`));
    setFoodName('');
    setFoodCal('');
  };

  const handleDeleteFood = async (id: string) => {
    const next = foods.filter((f) => f.id !== id);
    setFoods(await saveManagedFoods(next, actor, `Xóa món ID: ${id}`));
  };

  const handleAddExercise = async () => {
    if (!exerciseName.trim()) return;
    const next: ExerciseTemplate[] = [
      {
        id: `ex_${Date.now()}`,
        name: exerciseName.trim(),
        muscleGroup: exerciseGroup,
        defaultDurationSec: 45,
        defaultRestSec: 30,
        caloriesPerMin: 7,
      },
      ...exercises,
    ];
    setExercises(
      await saveManagedExercises(next, actor, `Thêm bài tập: ${exerciseName.trim()}`)
    );
    setExerciseName('');
  };

  const handleDeleteExercise = async (id: string) => {
    const next = exercises.filter((e) => e.id !== id);
    setExercises(await saveManagedExercises(next, actor, `Xóa bài tập ID: ${id}`));
  };

  const handleAddArticle = async () => {
    if (!articleTitle.trim() || !articleSummary.trim()) return;
    const next: HealthArticle[] = [
      {
        id: `art_${Date.now()}`,
        title: articleTitle.trim(),
        category: 'Kiến thức sức khỏe',
        summary: articleSummary.trim(),
        createdAt: new Date().toISOString(),
      },
      ...articles,
    ];
    setArticles(
      await saveHealthArticles(next, actor, `Đăng bài: ${articleTitle.trim()}`)
    );
    setArticleTitle('');
    setArticleSummary('');
  };

  const handleDeleteArticle = async (id: string) => {
    const next = articles.filter((a) => a.id !== id);
    setArticles(await saveHealthArticles(next, actor, `Xóa bài ID: ${id}`));
  };

  const handleSendBroadcast = async () => {
    if (!bcTitle.trim() || !bcMessage.trim()) return;
    const next = await createSystemBroadcast({
      title: bcTitle,
      message: bcMessage,
      targetGroup: bcTarget,
      createdBy: actor,
    });
    setBroadcasts(next);
    setBcTitle('');
    setBcMessage('');
    setBanner('Đã gửi thông báo hệ thống!');
    setAuditLogs(await getAuditLogs());
  };

  const handleDeleteBroadcast = async (id: string) => {
    setBroadcasts(await deleteSystemBroadcast(id, actor));
  };

  const handleUpdateConfig = async (patch: Partial<SystemConfig>) => {
    const next = await saveSystemConfig({ ...sysConfig, ...patch }, actor);
    setSysConfig(next);
    setAuditLogs(await getAuditLogs());
  };

  if (user?.role !== 'admin') {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-slate-50 p-6">
        <Ionicons name="shield-outline" size={48} color="#DC2626" />
        <Text className="mt-3 text-lg font-extrabold text-slate-900">
          Khu vực dành riêng cho Quản trị viên
        </Text>
        <Text className="mt-1 text-center text-xs text-slate-500">
          Vui lòng đăng nhập bằng tài khoản Admin để truy cập.
        </Text>
      </SafeAreaView>
    );
  }

  const adminTabTitle =
    activeTab === 'users'
      ? '👥 Quản Lý Người Dùng'
      : activeTab === 'content'
        ? '📚 Quản Lý Nội Dung Hệ Thống'
        : activeTab === 'notifications'
          ? '🔔 Thông Báo Hệ Thống'
          : activeTab === 'security'
            ? '🔐 Bảo Mật & Nhật Ký Hoạt Động'
            : '🛡️ Tổng Quan Quản Trị & Dữ Liệu';

  return (
    <PageContainer
      title={adminTabTitle}
      subtitle={`Quản trị viên: ${user.name} (${user.email})`}>

        {banner && (
          <View className="mb-3 flex-row items-center justify-between rounded-xl border border-green-200 bg-green-50 p-3">
            <Text className="text-xs font-semibold text-green-800">
              ✅ {banner}
            </Text>
            <Pressable onPress={() => setBanner(null)}>
              <Ionicons name="close" size={16} color="#166534" />
            </Pressable>
          </View>
        )}

        {/* TAB 1: DASHBOARD & DỮ LIỆU SỨC KHỎE (1.1 & 1.3) */}
        {activeTab === 'overview' && (
          <View>
            <View className="mb-4 flex-row flex-wrap gap-2.5">
              <View className="min-w-[145px] flex-1 rounded-2xl border border-slate-200 bg-white p-3.5">
                <Text className="text-xs font-semibold text-slate-500">
                  Tổng người dùng
                </Text>
                <Text className="mt-1 text-2xl font-extrabold text-slate-900">
                  {users.length}
                </Text>
                <Text className="text-[11px] text-emerald-700">
                  Mới 7 ngày: +{newUsersCount}
                </Text>
              </View>
              <View className="min-w-[145px] flex-1 rounded-2xl border border-slate-200 bg-white p-3.5">
                <Text className="text-xs font-semibold text-slate-500">
                  Đang hoạt động
                </Text>
                <Text className="mt-1 text-2xl font-extrabold text-emerald-600">
                  {activeUsersCount}
                </Text>
                <Text className="text-[11px] text-slate-500">
                  Bị khóa: {users.length - activeUsersCount}
                </Text>
              </View>
              <View className="min-w-[145px] flex-1 rounded-2xl border border-slate-200 bg-white p-3.5">
                <Text className="text-xs font-semibold text-slate-500">
                  Lượt đăng nhập
                </Text>
                <Text className="mt-1 text-2xl font-extrabold text-sky-600">
                  {totalLogins}
                </Text>
                <Text className="text-[11px] text-slate-500">
                  Tổng phiên toàn hệ thống
                </Text>
              </View>
              <View className="min-w-[145px] flex-1 rounded-2xl border border-slate-200 bg-white p-3.5">
                <Text className="text-xs font-semibold text-slate-500">
                  Cảnh báo sinh tồn
                </Text>
                <Text className="mt-1 text-2xl font-extrabold text-red-600">
                  {alertVitals.length}
                </Text>
                <Text className="text-[11px] text-slate-500">
                  Trên {vitals.length} bản ghi
                </Text>
              </View>
            </View>

            <TrendBarChart
              title="📈 Biểu đồ tăng trưởng người dùng"
              subtitle="Số tài khoản tạo mới theo ngày"
              unit="user"
              data={userGrowthChart}
              barClassName="bg-emerald-600"
            />

            {/* 1.3 Quản lý dữ liệu sức khỏe toàn hệ thống */}
            <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-2 text-base font-bold text-slate-900">
                🏥 Thống kê dữ liệu sức khỏe (1.3)
              </Text>
              {profile ? (
                <Text className="text-xs text-slate-700">
                  • Hồ sơ mẫu: {profile.height_cm} cm, {profile.weight_kg} kg (BMI{' '}
                  {calculateBMI(profile.weight_kg, profile.height_cm).bmi})
                </Text>
              ) : (
                <Text className="text-xs text-slate-500">
                  • Đang chạy chế độ cục bộ (chưa kết nối DB server).
                </Text>
              )}
              <Text className="mt-1 text-xs text-slate-700">
                • Nhật ký dinh dưỡng & giấc ngủ: {logs.length} bản ghi • Buổi tập:{' '}
                {workouts.length} buổi
              </Text>
              <Text className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-500">
                🔒 Chính sách bảo mật: Chỉ Quản trị viên được cấp quyền mới xem được thống kê tổng hợp.
              </Text>
            </View>
          </View>
        )}

        {/* TAB 2: QUẢN LÝ NGƯỜI DÙNG (1.2) */}
        {activeTab === 'users' && (
          <View>
            <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-2.5 text-base font-bold text-slate-900">
                ➕ Thêm tài khoản người dùng
              </Text>
              <View className="mb-2 flex-row gap-2">
                <TextInput
                  value={newUserName}
                  onChangeText={setNewUserName}
                  placeholder="Họ và tên"
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <TextInput
                  value={newUserPhone}
                  onChangeText={setNewUserPhone}
                  placeholder="Số điện thoại"
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </View>
              <View className="mb-2 flex-row gap-2">
                <TextInput
                  value={newUserEmail}
                  onChangeText={setNewUserEmail}
                  placeholder="Email"
                  autoCapitalize="none"
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <TextInput
                  value={newUserPass}
                  onChangeText={setNewUserPass}
                  placeholder="Mật khẩu (>=6)"
                  secureTextEntry
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </View>
              <View className="flex-row items-center justify-between">
                <View className="flex-row gap-2">
                  {(['user', 'admin'] as const).map((r) => (
                    <Pressable
                      key={r}
                      onPress={() => setNewUserRole(r)}
                      className={`rounded-lg px-3 py-1.5 ${
                        newUserRole === r ? 'bg-slate-900' : 'bg-slate-100'
                      }`}>
                      <Text
                        className={`text-xs font-bold ${
                          newUserRole === r ? 'text-white' : 'text-slate-700'
                        }`}>
                        {r.toUpperCase()}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable
                  onPress={handleAddUser}
                  className="rounded-xl bg-green-600 px-4 py-2">
                  <Text className="text-xs font-bold text-white">Thêm mới</Text>
                </Pressable>
              </View>
            </View>

            {selectedUser && (
              <View className="mb-4 rounded-2xl border border-sky-200 bg-sky-50 p-4">
                <View className="mb-2 flex-row justify-between">
                  <Text className="text-sm font-bold text-sky-900">
                    ✏️ Chi tiết & Sửa: {selectedUser.email}
                  </Text>
                  <Pressable onPress={() => setSelectedUser(null)}>
                    <Text className="text-xs font-bold text-sky-700">Đóng</Text>
                  </Pressable>
                </View>
                <View className="mb-2 flex-row gap-2">
                  <TextInput
                    value={selectedUser.name}
                    onChangeText={(t) =>
                      setSelectedUser({ ...selectedUser, name: t })
                    }
                    placeholder="Họ tên"
                    className="flex-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <TextInput
                    value={selectedUser.phone ?? ''}
                    onChangeText={(t) =>
                      setSelectedUser({ ...selectedUser, phone: t })
                    }
                    placeholder="SĐT"
                    className="flex-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </View>
                <Text className="mb-2 text-[11px] text-sky-800">
                  Lượt đăng nhập: {selectedUser.loginCount} • Tạo ngày:{' '}
                  {selectedUser.createdAt.slice(0, 10)}
                </Text>
                <Pressable
                  onPress={handleSaveUserEdit}
                  className="items-center rounded-lg bg-sky-600 py-2">
                  <Text className="text-xs font-bold text-white">
                    Lưu thay đổi
                  </Text>
                </Pressable>
              </View>
            )}

            <View className="rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-2 text-base font-bold text-slate-900">
                👥 Danh sách người dùng ({filteredUsers.length})
              </Text>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Tìm theo tên, email hoặc SĐT..."
                className="mb-3 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              {filteredUsers.map((u) => (
                <View
                  key={u.id}
                  className="mb-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <View className="flex-row items-center justify-between">
                    <Pressable
                      onPress={() => setSelectedUser(u)}
                      className="flex-1 pr-2">
                      <View className="flex-row items-center gap-1.5">
                        <Text className="text-sm font-bold text-slate-900">
                          {u.name}
                        </Text>
                        <Text
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            u.role === 'admin'
                              ? 'bg-purple-100 text-purple-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}>
                          {u.role.toUpperCase()}
                        </Text>
                        {u.status === 'locked' && (
                          <Text className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-extrabold text-red-700">
                            ĐÃ KHÓA
                          </Text>
                        )}
                      </View>
                      <Text className="mt-0.5 text-xs text-slate-500">
                        {u.email} {u.phone ? `• ${u.phone}` : ''}
                      </Text>
                    </Pressable>
                    {u.id !== user.id && (
                      <View className="flex-row gap-1.5">
                        <Pressable
                          onPress={() => handleToggleRole(u)}
                          className="rounded-lg bg-sky-100 px-2 py-1.5">
                          <Text className="text-[11px] font-bold text-sky-700">
                            Quyền
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleToggleLock(u)}
                          className="rounded-lg bg-amber-100 px-2 py-1.5">
                          <Text className="text-[11px] font-bold text-amber-800">
                            {u.status === 'locked' ? 'Mở' : 'Khóa'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleDeleteUser(u)}
                          className="rounded-lg bg-red-100 px-2 py-1.5">
                          <Ionicons name="trash-outline" size={14} color="#DC2626" />
                        </Pressable>
                      </View>
                    )}
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* TAB 3: QUẢN LÝ NỘI DUNG HỆ THỐNG (1.4) */}
        {activeTab === 'content' && (
          <View className="gap-4">
            {/* Thực phẩm */}
            <View className="rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-2 text-base font-bold text-slate-900">
                🍲 Quản lý thực phẩm ({foods.length})
              </Text>
              <View className="mb-2.5 flex-row gap-2">
                <TextInput
                  value={foodName}
                  onChangeText={setFoodName}
                  placeholder="Tên món ăn"
                  className="flex-1 rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                />
                <TextInput
                  value={foodCal}
                  onChangeText={setFoodCal}
                  placeholder="Calo"
                  keyboardType="numeric"
                  className="w-20 rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                />
                <Pressable
                  onPress={handleAddFood}
                  className="justify-center rounded-xl bg-green-600 px-3">
                  <Text className="text-xs font-bold text-white">+ Thêm</Text>
                </Pressable>
              </View>
              {foods.slice(0, 6).map((f) => (
                <View
                  key={f.id}
                  className="flex-row items-center justify-between border-t border-slate-100 py-2">
                  <Text className="text-xs font-semibold text-slate-800">
                    {f.name} ({f.calories} kcal)
                  </Text>
                  <Pressable onPress={() => handleDeleteFood(f.id)}>
                    <Ionicons name="trash-outline" size={15} color="#DC2626" />
                  </Pressable>
                </View>
              ))}
            </View>

            {/* Bài tập */}
            <View className="rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-2 text-base font-bold text-slate-900">
                🏋️ Quản lý bài tập ({exercises.length})
              </Text>
              <View className="mb-2.5 flex-row gap-2">
                <TextInput
                  value={exerciseName}
                  onChangeText={setExerciseName}
                  placeholder="Tên bài tập"
                  className="flex-1 rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                />
                <Pressable
                  onPress={() =>
                    setExerciseGroup((g) =>
                      g === 'Cardio' ? 'Ngực' : g === 'Ngực' ? 'Lưng' : g === 'Lưng' ? 'Chân' : 'Cardio'
                    )
                  }
                  className="justify-center rounded-xl bg-slate-100 px-2.5">
                  <Text className="text-xs font-bold text-slate-700">
                    {exerciseGroup}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleAddExercise}
                  className="justify-center rounded-xl bg-green-600 px-3">
                  <Text className="text-xs font-bold text-white">+ Thêm</Text>
                </Pressable>
              </View>
              {exercises.slice(0, 6).map((e) => (
                <View
                  key={e.id}
                  className="flex-row items-center justify-between border-t border-slate-100 py-2">
                  <Text className="text-xs font-semibold text-slate-800">
                    {e.name} • {e.muscleGroup}
                  </Text>
                  <Pressable onPress={() => handleDeleteExercise(e.id)}>
                    <Ionicons name="trash-outline" size={15} color="#DC2626" />
                  </Pressable>
                </View>
              ))}
            </View>

            {/* Bài viết kiến thức sức khỏe */}
            <View className="rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-2 text-base font-bold text-slate-900">
                📰 Bài viết kiến thức sức khỏe ({articles.length})
              </Text>
              <TextInput
                value={articleTitle}
                onChangeText={setArticleTitle}
                placeholder="Tiêu đề bài viết"
                className="mb-2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <TextInput
                value={articleSummary}
                onChangeText={setArticleSummary}
                placeholder="Nội dung tóm tắt..."
                multiline
                className="mb-2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <Pressable
                onPress={handleAddArticle}
                className="mb-3 items-center rounded-xl bg-sky-600 py-2">
                <Text className="text-xs font-bold text-white">Đăng bài viết</Text>
              </Pressable>
              {articles.map((a) => (
                <View
                  key={a.id}
                  className="mb-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <View className="flex-row justify-between">
                    <Text className="flex-1 text-xs font-bold text-slate-900">
                      {a.title}
                    </Text>
                    <Pressable onPress={() => handleDeleteArticle(a.id)}>
                      <Ionicons name="trash-outline" size={15} color="#DC2626" />
                    </Pressable>
                  </View>
                  <Text className="mt-1 text-[11px] text-slate-600">
                    {a.summary}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* TAB 4: QUẢN LÝ THÔNG BÁO (1.5) */}
        {activeTab === 'notifications' && (
          <View>
            <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-2.5 text-base font-bold text-slate-900">
                🔔 Gửi thông báo hệ thống
              </Text>
              <TextInput
                value={bcTitle}
                onChangeText={setBcTitle}
                placeholder="Tiêu đề thông báo"
                className="mb-2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <TextInput
                value={bcMessage}
                onChangeText={setBcMessage}
                placeholder="Nội dung thông báo gửi đến người dùng..."
                multiline
                className="mb-2.5 min-h-[64px] rounded-xl border border-slate-300 p-2.5 text-xs"
                textAlignVertical="top"
              />
              <View className="flex-row items-center justify-between">
                <View className="flex-row gap-1.5">
                  {(
                    [
                      { key: 'all', label: 'Toàn bộ' },
                      { key: 'user', label: 'Nhóm User' },
                      { key: 'admin', label: 'Nhóm Admin' },
                    ] as const
                  ).map((g) => (
                    <Pressable
                      key={g.key}
                      onPress={() => setBcTarget(g.key)}
                      className={`rounded-lg px-2.5 py-1.5 ${
                        bcTarget === g.key ? 'bg-slate-900' : 'bg-slate-100'
                      }`}>
                      <Text
                        className={`text-[11px] font-bold ${
                          bcTarget === g.key ? 'text-white' : 'text-slate-700'
                        }`}>
                        {g.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable
                  onPress={handleSendBroadcast}
                  className="rounded-xl bg-green-600 px-4 py-2">
                  <Text className="text-xs font-bold text-white">Gửi ngay</Text>
                </Pressable>
              </View>
            </View>

            <View className="rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-2 text-base font-bold text-slate-900">
                Danh sách thông báo đã gửi ({broadcasts.length})
              </Text>
              {broadcasts.map((b) => (
                <View
                  key={b.id}
                  className="mb-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <View className="flex-row justify-between">
                    <Text className="text-xs font-bold text-slate-900">
                      [{b.targetGroup.toUpperCase()}] {b.title}
                    </Text>
                    <Pressable onPress={() => handleDeleteBroadcast(b.id)}>
                      <Ionicons name="trash-outline" size={15} color="#DC2626" />
                    </Pressable>
                  </View>
                  <Text className="mt-1 text-xs text-slate-600">{b.message}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* TAB 5: HỆ THỐNG & BẢO MẬT (1.6) */}
        {activeTab === 'security' && (
          <View className="gap-4">
            <View className="rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-2.5 text-base font-bold text-slate-900">
                ⚙️ Cấu hình hệ thống
              </Text>
              <View className="flex-row items-center justify-between border-t border-slate-100 py-2.5">
                <Text className="text-xs font-semibold text-slate-800">
                  Cho phép người dùng tự đăng ký mới
                </Text>
                <Switch
                  value={sysConfig.allowRegistration}
                  onValueChange={(v) =>
                    handleUpdateConfig({ allowRegistration: v })
                  }
                />
              </View>
              <View className="flex-row items-center justify-between border-t border-slate-100 py-2.5">
                <Text className="text-xs font-semibold text-slate-800">
                  Chế độ bảo trì (chỉ Admin đăng nhập)
                </Text>
                <Switch
                  value={sysConfig.maintenanceMode}
                  onValueChange={(v) =>
                    handleUpdateConfig({ maintenanceMode: v })
                  }
                />
              </View>
            </View>

            <View className="rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="mb-2.5 text-base font-bold text-slate-900">
                📜 Lịch sử hoạt động & Phiên truy cập (Audit Logs)
              </Text>
              {auditLogs.slice(0, 20).map((log) => (
                <View
                  key={log.id}
                  className="border-t border-slate-100 py-2">
                  <Text className="text-xs font-bold text-slate-800">
                    {log.actor} • {log.action}
                  </Text>
                  <Text className="text-[11px] text-slate-500">
                    {log.detail} • {log.timestamp.slice(0, 16).replace('T', ' ')}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
    </PageContainer>
  );
}
