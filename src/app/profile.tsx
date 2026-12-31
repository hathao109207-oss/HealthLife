import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';

import { PageContainer } from '@/components/PageContainer';
import { useAuth } from '@/contexts/AuthContext';
import { changeLocalPassword } from '@/services/authStorage';
import {
  BloodType,
  createEmptyMedicalProfile,
  getMedicalProfile,
  MedicalPersonalProfile,
  saveMedicalProfile,
} from '@/services/medicalProfile';

const BLOOD_TYPES: BloodType[] = [
  'Chưa rõ',
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
];

const LIFESTYLE_OPTIONS = ['Không', 'Thỉnh thoảng', 'Thường xuyên'] as const;

export default function PersonalProfileScreen() {
  const { user } = useAuth();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const activeSection: 'identity' | 'medical' | 'emergency' | 'security' =
    section === 'medical' || section === 'emergency' || section === 'security'
      ? section
      : 'identity';

  const [form, setForm] = useState<MedicalPersonalProfile>(() =>
    createEmptyMedicalProfile({
      fullName: user?.name,
      email: user?.email,
      phone: user?.phone,
    })
  );
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      getMedicalProfile(user.id, {
        fullName: user.name,
        email: user.email,
        phone: user.phone,
      }).then(setForm);
    }, [user])
  );

  const handleSave = async () => {
    if (!user) return;
    if (!form.fullName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập Họ và tên đầy đủ.');
      return;
    }
    const saved = await saveMedicalProfile(user.id, form);
    setForm(saved);
    setSavedBanner('Đã lưu hồ sơ y tế cá nhân thành công!');
    setTimeout(() => setSavedBanner(null), 3000);
  };

  const handleChangePassword = async () => {
    if (!user) return;
    setPassMsg(null);
    try {
      await changeLocalPassword({
        userId: user.id,
        currentPassword: currentPass,
        newPassword: newPass,
      });
      setCurrentPass('');
      setNewPass('');
      setPassMsg('✅ Đã đổi mật khẩu thành công!');
    } catch (err) {
      setPassMsg(
        `⚠️ ${err instanceof Error ? err.message : 'Không thể đổi mật khẩu.'}`
      );
    }
  };

  return (
    <PageContainer
      title="🪪 Hồ Sơ Y Tế Cá Nhân"
      subtitle="Thông tin định danh, thẻ BHYT, tiền sử y tế, liên hệ khẩn cấp và bảo mật tài khoản">
      {/* Thẻ tóm tắt Sổ Sức Khỏe Điện Tử */}
      <View className="mb-5 rounded-2xl bg-emerald-900 p-5 shadow-md">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
              Thẻ Sức Khỏe Điện Tử
            </Text>
            <Text className="mt-1 text-xl font-extrabold text-white">
              {form.fullName || user?.name || 'Chưa cập nhật'}
            </Text>
            <Text className="mt-1 text-xs text-emerald-100">
              BHYT: {form.bhytNumber || 'Chưa khai báo'} • SĐT:{' '}
              {form.phone || 'Chưa có'}
            </Text>
          </View>
          <View className="items-center rounded-2xl bg-emerald-800/90 px-4 py-2.5">
            <Text className="text-[10px] font-bold text-emerald-200">
              NHÓM MÁU
            </Text>
            <Text className="text-lg font-extrabold text-white">
              {form.bloodType}
            </Text>
          </View>
        </View>
        {form.allergies ? (
          <View className="mt-3 rounded-xl bg-rose-950/60 px-3 py-2">
            <Text className="text-xs font-semibold text-rose-100">
              ⚠️ Dị ứng: {form.allergies}
            </Text>
          </View>
        ) : null}
      </View>

      {savedBanner && (
        <View className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <Text className="text-xs font-bold text-emerald-800">
            ✅ {savedBanner}
          </Text>
        </View>
      )}

      {/* PHẦN 1: THÔNG TIN HÀNH CHÍNH & BHYT */}
      {activeSection === 'identity' && (
        <View className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <Text className="mb-3.5 text-base font-bold text-slate-900">
            1. Thông tin hành chính & Định danh
          </Text>

          <View className="mb-3">
            <Text className="mb-1 text-xs font-semibold text-slate-600">
              Họ và tên *
            </Text>
            <TextInput
              value={form.fullName}
              onChangeText={(t) => setForm({ ...form, fullName: t })}
              placeholder="Nguyễn Văn A"
              className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
            />
          </View>

          <View className="mb-3 flex-row gap-3">
            <View className="flex-1">
              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Ngày sinh
              </Text>
              <TextInput
                value={form.birthDate}
                onChangeText={(t) => setForm({ ...form, birthDate: t })}
                placeholder="DD/MM/YYYY"
                className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
              />
            </View>
            <View className="flex-1">
              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Số điện thoại
              </Text>
              <TextInput
                value={form.phone}
                onChangeText={(t) => setForm({ ...form, phone: t })}
                placeholder="09xx xxx xxx"
                keyboardType="phone-pad"
                className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
              />
            </View>
          </View>

          <View className="mb-3">
            <Text className="mb-1 text-xs font-semibold text-slate-600">
              Giới tính
            </Text>
            <View className="flex-row gap-2">
              {(['Nữ', 'Nam', 'Khác'] as const).map((g) => (
                <Pressable
                  key={g}
                  onPress={() => setForm({ ...form, gender: g })}
                  className={`flex-1 items-center rounded-xl py-2.5 active:opacity-80 ${
                    form.gender === g ? 'bg-slate-900' : 'bg-slate-100'
                  }`}>
                  <Text
                    className={`text-xs font-bold ${
                      form.gender === g ? 'text-white' : 'text-slate-700'
                    }`}>
                    {g}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="mb-3 flex-row gap-3">
            <View className="flex-1">
              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Số CCCD / CMND
              </Text>
              <TextInput
                value={form.cccdNumber}
                onChangeText={(t) => setForm({ ...form, cccdNumber: t })}
                placeholder="079xxxxxxxxx"
                keyboardType="numeric"
                className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
              />
            </View>
            <View className="flex-1">
              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Số thẻ BHYT
              </Text>
              <TextInput
                value={form.bhytNumber}
                onChangeText={(t) => setForm({ ...form, bhytNumber: t })}
                placeholder="DN479xxxxxxxxxx"
                autoCapitalize="characters"
                className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
              />
            </View>
          </View>

          <View className="mb-3">
            <Text className="mb-1 text-xs font-semibold text-slate-600">
              Email liên hệ
            </Text>
            <TextInput
              value={form.email}
              onChangeText={(t) => setForm({ ...form, email: t })}
              placeholder="email@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
            />
          </View>

          <View className="mb-4">
            <Text className="mb-1 text-xs font-semibold text-slate-600">
              Địa chỉ thường trú / Nơi ở hiện tại
            </Text>
            <TextInput
              value={form.address}
              onChangeText={(t) => setForm({ ...form, address: t })}
              placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP"
              className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
            />
          </View>

          <Pressable
            onPress={handleSave}
            className="items-center rounded-xl bg-emerald-600 py-3 shadow-sm active:opacity-80">
            <Text className="text-sm font-bold text-white">
              Lưu thông tin hành chính
            </Text>
          </Pressable>
        </View>
      )}

      {/* PHẦN 2: TIỀN SỬ Y TẾ & NHÓM MÁU */}
      {activeSection === 'medical' && (
        <View className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <Text className="mb-3.5 text-base font-bold text-slate-900">
            2. Tiền sử y tế, Dị ứng & Nhóm máu
          </Text>

          <Text className="mb-1.5 text-xs font-semibold text-slate-600">
            Nhóm máu
          </Text>
          <View className="mb-4 flex-row flex-wrap gap-2">
            {BLOOD_TYPES.map((bt) => (
              <Pressable
                key={bt}
                onPress={() => setForm({ ...form, bloodType: bt })}
                className={`rounded-xl px-3.5 py-2 active:opacity-80 ${
                  form.bloodType === bt
                    ? 'bg-rose-600'
                    : 'border border-slate-200 bg-slate-50'
                }`}>
                <Text
                  className={`text-xs font-bold ${
                    form.bloodType === bt ? 'text-white' : 'text-slate-700'
                  }`}>
                  {bt}
                </Text>
              </Pressable>
            ))}
          </View>

          <View className="mb-3">
            <Text className="mb-1 text-xs font-semibold text-slate-600">
              Tiền sử dị ứng (Thuốc, Thực phẩm, Thời tiết...)
            </Text>
            <TextInput
              value={form.allergies}
              onChangeText={(t) => setForm({ ...form, allergies: t })}
              placeholder="VD: Dị ứng hải sản, Penicillin (ghi 'Không' nếu không có)"
              multiline
              className="rounded-xl border border-slate-300 bg-slate-50/50 p-3 text-sm"
            />
          </View>

          <View className="mb-3">
            <Text className="mb-1 text-xs font-semibold text-slate-600">
              Bệnh lý nền / Mãn tính
            </Text>
            <TextInput
              value={form.chronicConditions}
              onChangeText={(t) => setForm({ ...form, chronicConditions: t })}
              placeholder="VD: Tăng huyết áp, Tiểu đường tuýp 2, Hen phế quản..."
              multiline
              className="rounded-xl border border-slate-300 bg-slate-50/50 p-3 text-sm"
            />
          </View>

          <View className="mb-3">
            <Text className="mb-1 text-xs font-semibold text-slate-600">
              Thuốc đang sử dụng thường xuyên
            </Text>
            <TextInput
              value={form.currentMedications}
              onChangeText={(t) => setForm({ ...form, currentMedications: t })}
              placeholder="Tên thuốc, liều lượng hằng ngày (nếu có)"
              multiline
              className="rounded-xl border border-slate-300 bg-slate-50/50 p-3 text-sm"
            />
          </View>

          <Text className="mb-1.5 text-xs font-semibold text-slate-600">
            Hút thuốc lá
          </Text>
          <View className="mb-3 flex-row gap-2">
            {LIFESTYLE_OPTIONS.map((opt) => (
              <Pressable
                key={opt}
                onPress={() => setForm({ ...form, smokingStatus: opt })}
                className={`flex-1 items-center rounded-xl py-2 active:opacity-80 ${
                  form.smokingStatus === opt ? 'bg-slate-900' : 'bg-slate-100'
                }`}>
                <Text
                  className={`text-xs font-bold ${
                    form.smokingStatus === opt ? 'text-white' : 'text-slate-700'
                  }`}>
                  {opt}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text className="mb-1.5 text-xs font-semibold text-slate-600">
            Sử dụng rượu bia
          </Text>
          <View className="mb-4 flex-row gap-2">
            {LIFESTYLE_OPTIONS.map((opt) => (
              <Pressable
                key={opt}
                onPress={() => setForm({ ...form, alcoholStatus: opt })}
                className={`flex-1 items-center rounded-xl py-2 active:opacity-80 ${
                  form.alcoholStatus === opt ? 'bg-slate-900' : 'bg-slate-100'
                }`}>
                <Text
                  className={`text-xs font-bold ${
                    form.alcoholStatus === opt ? 'text-white' : 'text-slate-700'
                  }`}>
                  {opt}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={handleSave}
            className="items-center rounded-xl bg-emerald-600 py-3 shadow-sm active:opacity-80">
            <Text className="text-sm font-bold text-white">
              Lưu tiền sử y tế
            </Text>
          </Pressable>
        </View>
      )}

      {/* PHẦN 3: LIÊN HỆ KHẨN CẤP */}
      {activeSection === 'emergency' && (
        <View className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <View className="mb-2 flex-row items-center gap-2">
            <Ionicons name="call-outline" size={18} color="#E11D48" />
            <Text className="text-base font-bold text-slate-900">
              3. Người liên hệ khẩn cấp (Người thân)
            </Text>
          </View>
          <Text className="mb-3.5 text-xs text-slate-500">
            Thông tin người thân để liên hệ khi có sự cố y tế cần hỗ trợ.
          </Text>

          <View className="mb-3">
            <Text className="mb-1 text-xs font-semibold text-slate-600">
              Họ và tên người liên hệ
            </Text>
            <TextInput
              value={form.emergencyContactName}
              onChangeText={(t) =>
                setForm({ ...form, emergencyContactName: t })
              }
              placeholder="Nguyễn Văn B"
              className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
            />
          </View>

          <View className="mb-4 flex-row gap-3">
            <View className="flex-1">
              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Mối quan hệ
              </Text>
              <TextInput
                value={form.emergencyContactRelation}
                onChangeText={(t) =>
                  setForm({ ...form, emergencyContactRelation: t })
                }
                placeholder="Bố / Mẹ / Vợ / Chồng"
                className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
              />
            </View>
            <View className="flex-1">
              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Số điện thoại khẩn cấp
              </Text>
              <TextInput
                value={form.emergencyContactPhone}
                onChangeText={(t) =>
                  setForm({ ...form, emergencyContactPhone: t })
                }
                placeholder="09xx xxx xxx"
                keyboardType="phone-pad"
                className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
              />
            </View>
          </View>

          <Pressable
            onPress={handleSave}
            className="items-center rounded-xl bg-rose-600 py-3 shadow-sm active:opacity-80">
            <Text className="text-sm font-bold text-white">
              Lưu liên hệ khẩn cấp
            </Text>
          </Pressable>
        </View>
      )}

      {/* PHẦN 4: BẢO MẬT & ĐỔI MẬT KHẨU (ĐÃ CHUYỂN VỀ ĐÚNG CHỖ TÀI KHOẢN) */}
      {activeSection === 'security' && (
        <View className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <Text className="mb-1 text-base font-bold text-slate-900">
            🔐 Bảo mật tài khoản & Đổi mật khẩu
          </Text>
          <Text className="mb-3.5 text-xs text-slate-500">
            Tài khoản hiện tại: {user?.email}
          </Text>

          <View className="mb-3">
            <Text className="mb-1 text-xs font-semibold text-slate-600">
              Mật khẩu hiện tại
            </Text>
            <TextInput
              value={currentPass}
              onChangeText={setCurrentPass}
              placeholder="Nhập mật khẩu hiện tại"
              secureTextEntry
              className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
            />
          </View>

          <View className="mb-4">
            <Text className="mb-1 text-xs font-semibold text-slate-600">
              Mật khẩu mới (tối thiểu 6 ký tự)
            </Text>
            <TextInput
              value={newPass}
              onChangeText={setNewPass}
              placeholder="Nhập mật khẩu mới"
              secureTextEntry
              className="rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-sm"
            />
          </View>

          {passMsg && (
            <Text className="mb-3 text-xs font-semibold text-slate-800">
              {passMsg}
            </Text>
          )}

          <Pressable
            onPress={handleChangePassword}
            className="items-center rounded-xl bg-slate-900 py-3 shadow-sm active:opacity-80">
            <Text className="text-sm font-bold text-white">
              Cập nhật mật khẩu
            </Text>
          </Pressable>
        </View>
      )}
    </PageContainer>
  );
}
