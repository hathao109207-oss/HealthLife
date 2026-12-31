import { Ionicons } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/contexts/AuthContext';

WebBrowser.maybeCompleteAuthSession();

type AuthMode = 'login' | 'register' | 'forgot';

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';
const GOOGLE_ANDROID_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '';
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '';

const HAS_GOOGLE_OAUTH = Boolean(
  GOOGLE_WEB_CLIENT_ID || GOOGLE_ANDROID_CLIENT_ID || GOOGLE_IOS_CLIENT_ID
);

const BG_HEALTH_ICONS: {
  name: keyof typeof Ionicons.glyphMap;
  positionClass: string;
  size: number;
  rotate: string;
  color: string;
}[] = [
  { name: 'heart-outline', positionClass: 'top-[6%] left-[8%]', size: 42, rotate: '-15deg', color: '#10B981' },
  { name: 'leaf-outline', positionClass: 'top-[10%] right-[10%]', size: 48, rotate: '18deg', color: '#059669' },
  { name: 'water-outline', positionClass: 'top-[22%] left-[5%]', size: 34, rotate: '12deg', color: '#0EA5E9' },
  { name: 'fitness-outline', positionClass: 'top-[24%] right-[6%]', size: 40, rotate: '-12deg', color: '#16A34A' },
  { name: 'pulse-outline', positionClass: 'bottom-[24%] left-[6%]', size: 44, rotate: '-10deg', color: '#10B981' },
  { name: 'barbell-outline', positionClass: 'bottom-[20%] right-[7%]', size: 42, rotate: '16deg', color: '#0D9488' },
  { name: 'moon-outline', positionClass: 'bottom-[8%] left-[12%]', size: 36, rotate: '20deg', color: '#6366F1' },
  { name: 'nutrition-outline', positionClass: 'bottom-[7%] right-[11%]', size: 40, rotate: '-18deg', color: '#EA580C' },
];

export function AuthScreen() {
  const {
    registeredCount,
    lastEmail,
    login,
    register,
    loginWithGoogle,
    resetPassword,
  } = useAuth();
  const [mode, setMode] = useState<AuthMode>(
    registeredCount > 0 ? 'login' : 'register'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState(lastEmail);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal nhập nhanh tài khoản Google khi chưa gắn EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [ggEmail, setGgEmail] = useState('');
  const [ggName, setGgName] = useState('');

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: GOOGLE_WEB_CLIENT_ID || 'unconfigured-web-client-id',
    androidClientId:
      GOOGLE_ANDROID_CLIENT_ID || 'unconfigured-android-client-id',
    iosClientId: GOOGLE_IOS_CLIENT_ID || 'unconfigured-ios-client-id',
  });

  useEffect(() => {
    if (lastEmail && !email) {
      setEmail(lastEmail);
    }
  }, [lastEmail, email]);

  useEffect(() => {
    if (response?.type === 'success') {
      const accessToken = response.authentication?.accessToken;
      const idToken = response.params?.id_token;
      if (accessToken || idToken) {
        setSubmitting(true);
        setErrorMsg(null);
        loginWithGoogle({ accessToken, idToken })
          .catch((err) =>
            setErrorMsg(
              err instanceof Error
                ? err.message
                : 'Đăng nhập Google thất bại.'
            )
          )
          .finally(() => setSubmitting(false));
      }
    } else if (response?.type === 'error') {
      setErrorMsg('Xác thực Google bị hủy hoặc gặp lỗi.');
    }
  }, [response, loginWithGoogle]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if ((mode === 'register' || mode === 'forgot') && password !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else if (mode === 'register') {
        await register(name, email, password, phone);
      } else {
        await resetPassword(email, password);
        setPassword('');
        setConfirmPassword('');
        setMode('login');
        setSuccessMsg('Đã cập nhật mật khẩu mới. Vui lòng đăng nhập.');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Có lỗi xảy ra, vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGooglePress = async () => {
    setErrorMsg(null);
    if (HAS_GOOGLE_OAUTH && request) {
      await promptAsync();
      return;
    }
    setGoogleModalOpen(true);
  };

  const handleDevGoogleSubmit = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginWithGoogle({
        email: ggEmail,
        name: ggName,
      });
      setGoogleModalOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể đăng nhập bằng Google.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-emerald-50">
      {/* Hình nền họa tiết logo & icon sức khỏe */}
      <View pointerEvents="none" className="absolute inset-0 overflow-hidden">
        <View className="absolute -right-14 -top-20 h-60 w-60 rounded-full bg-emerald-100 opacity-70" />
        <View className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-teal-100 opacity-75" />
        {BG_HEALTH_ICONS.map((item, idx) => (
          <View
            key={idx}
            className={`absolute opacity-20 ${item.positionClass}`}
            style={{ transform: [{ rotate: item.rotate }] }}>
            <Ionicons name={item.name} size={item.size} color={item.color} />
          </View>
        ))}
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerClassName="flex-grow items-center justify-center p-5"
          keyboardShouldPersistTaps="handled">
          {/* Ô nhỏ chính giữa màn hình */}
          <View className="w-full max-w-[350px] rounded-2xl border border-emerald-100 bg-white/95 p-[18px] shadow-lg">
            {/* Logo nhỏ gọn */}
            <View className="mb-3.5 items-center">
              <View className="mb-1.5 h-11 w-11 items-center justify-center rounded-2xl bg-green-100">
                <Ionicons name="leaf" size={24} color="#16A34A" />
              </View>
              <Text className="text-[19px] font-extrabold text-slate-900">
                HealthLife
              </Text>
              <Text className="mt-0.5 text-[11px] text-slate-500">
                Sức khỏe & Lối sống lành mạnh
              </Text>
            </View>

            {/* Tabs: Đăng nhập / Đăng ký */}
            {mode !== 'forgot' ? (
              <View className="mb-3 flex-row rounded-[10px] bg-slate-100 p-[3px]">
                <Pressable
                  onPress={() => switchMode('login')}
                  className={`flex-1 items-center rounded-lg py-[7px] ${
                    mode === 'login' ? 'bg-white' : ''
                  }`}>
                  <Text
                    className={`text-[13px] font-bold ${
                      mode === 'login' ? 'text-slate-900' : 'text-slate-500'
                    }`}>
                    Đăng nhập
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => switchMode('register')}
                  className={`flex-1 items-center rounded-lg py-[7px] ${
                    mode === 'register' ? 'bg-white' : ''
                  }`}>
                  <Text
                    className={`text-[13px] font-bold ${
                      mode === 'register' ? 'text-slate-900' : 'text-slate-500'
                    }`}>
                    Đăng ký
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View className="mb-3 items-center">
                <Text className="text-sm font-bold text-slate-900">
                  Đặt lại mật khẩu
                </Text>
                <Text className="mt-0.5 text-[11px] text-slate-500">
                  Nhập email đã đăng ký để tạo mật khẩu mới
                </Text>
              </View>
            )}

            {registeredCount > 0 && mode === 'login' && !successMsg && (
              <View className="mb-2.5 rounded-lg border border-green-200 bg-green-50 p-2">
                <Text className="text-[11px] text-green-700">
                  Kết nối API Auth (/api/v1/auth) • Admin: admin@healthlife.vn / admin123
                </Text>
              </View>
            )}

            {successMsg && (
              <View className="mb-2.5 rounded-lg border border-green-300 bg-green-100 p-2">
                <Text className="text-xs font-semibold text-green-700">
                  ✅ {successMsg}
                </Text>
              </View>
            )}

            {errorMsg && (
              <View className="mb-2.5 rounded-lg bg-red-100 p-2">
                <Text className="text-xs font-semibold text-red-700">
                  ⚠️ {errorMsg}
                </Text>
              </View>
            )}

            {mode === 'register' && (
              <>
                <View className="mb-2.5">
                  <Text className="mb-1 text-xs font-semibold text-slate-700">
                    Họ và tên
                  </Text>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="Ví dụ: Minh Anh"
                    className="rounded-[10px] border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  />
                </View>

                <View className="mb-2.5">
                  <Text className="mb-1 text-xs font-semibold text-slate-700">
                    Số điện thoại (tùy chọn)
                  </Text>
                  <TextInput
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="09xx xxx xxx"
                    keyboardType="phone-pad"
                    className="rounded-[10px] border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  />
                </View>
              </>
            )}

            <View className="mb-2.5">
              <Text className="mb-1 text-xs font-semibold text-slate-700">
                Email
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="email@example.com"
                autoCapitalize="none"
                keyboardType="email-address"
                className="rounded-[10px] border border-slate-300 bg-white px-2.5 py-2 text-sm"
              />
            </View>

            <View className={mode === 'login' ? 'mb-1.5' : 'mb-2.5'}>
              <Text className="mb-1 text-xs font-semibold text-slate-700">
                {mode === 'forgot' ? 'Mật khẩu mới' : 'Mật khẩu'}
              </Text>
              <View className="flex-row items-center rounded-[10px] border border-slate-300 bg-white px-2.5">
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Tối thiểu 6 ký tự"
                  secureTextEntry={!showPassword}
                  className="flex-1 py-2 text-sm"
                />
                <Pressable onPress={() => setShowPassword((s) => !s)}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color="#64748B"
                  />
                </Pressable>
              </View>
            </View>

            {mode === 'login' && (
              <Pressable
                onPress={() => switchMode('forgot')}
                className="mb-3 self-end">
                <Text className="text-xs font-semibold text-sky-600">
                  Quên mật khẩu?
                </Text>
              </Pressable>
            )}

            {(mode === 'register' || mode === 'forgot') && (
              <View className="mb-3.5">
                <Text className="mb-1 text-xs font-semibold text-slate-700">
                  {mode === 'forgot'
                    ? 'Xác nhận mật khẩu mới'
                    : 'Xác nhận mật khẩu'}
                </Text>
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Nhập lại mật khẩu"
                  secureTextEntry={!showPassword}
                  className="rounded-[10px] border border-slate-300 bg-white px-2.5 py-2 text-sm"
                />
              </View>
            )}

            <Pressable
              onPress={handleSubmit}
              disabled={submitting}
              className={`items-center rounded-[10px] py-[11px] active:opacity-80 ${
                submitting ? 'bg-green-300' : 'bg-green-600'
              }`}>
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="text-sm font-bold text-white">
                  {mode === 'login'
                    ? 'Đăng nhập'
                    : mode === 'register'
                      ? 'Tạo tài khoản'
                      : 'Xác nhận đổi mật khẩu'}
                </Text>
              )}
            </Pressable>

            {mode !== 'forgot' && (
              <>
                <View className="my-3 flex-row items-center gap-2">
                  <View className="h-[1px] flex-1 bg-slate-200" />
                  <Text className="text-[11px] font-semibold text-slate-400">
                    HOẶC
                  </Text>
                  <View className="h-[1px] flex-1 bg-slate-200" />
                </View>

                <Pressable
                  onPress={handleGooglePress}
                  disabled={submitting}
                  className="flex-row items-center justify-center gap-2 rounded-[10px] border border-slate-300 bg-white py-2.5 active:opacity-80">
                  <Ionicons name="logo-google" size={16} color="#EA4335" />
                  <Text className="text-xs font-bold text-slate-800">
                    {mode === 'login'
                      ? 'Đăng nhập bằng Google'
                      : 'Đăng ký nhanh bằng Google'}
                  </Text>
                </Pressable>
              </>
            )}

            {mode === 'forgot' && (
              <Pressable
                onPress={() => switchMode('login')}
                className="mt-2.5 items-center">
                <Text className="text-xs font-semibold text-slate-500">
                  ← Quay lại đăng nhập
                </Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal chọn tài khoản Google khi chưa cấu hình OAuth Client ID */}
      <Modal visible={googleModalOpen} transparent animationType="fade">
        <View className="flex-1 items-center justify-center bg-black/40 p-5">
          <View className="w-full max-w-[340px] rounded-2xl bg-white p-5 shadow-xl">
            <View className="mb-3 flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <Ionicons name="logo-google" size={18} color="#EA4335" />
                <Text className="text-base font-extrabold text-slate-900">
                  Tài khoản Google
                </Text>
              </View>
              <Pressable onPress={() => setGoogleModalOpen(false)}>
                <Ionicons name="close" size={20} color="#64748B" />
              </Pressable>
            </View>

            <Text className="mb-3 text-[11px] text-slate-500">
              Nhập Gmail để đăng nhập/đăng ký qua API (`/api/v1/auth/google`). Để bật Google OAuth thật, thêm `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` vào `.env`.
            </Text>

            <TextInput
              value={ggEmail}
              onChangeText={setGgEmail}
              placeholder="tenban@gmail.com"
              keyboardType="email-address"
              autoCapitalize="none"
              className="mb-2.5 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <TextInput
              value={ggName}
              onChangeText={setGgName}
              placeholder="Tên hiển thị (VD: Minh Anh)"
              className="mb-3 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />

            <Pressable
              onPress={handleDevGoogleSubmit}
              disabled={submitting}
              className="items-center rounded-xl bg-slate-900 py-2.5 active:opacity-80">
              <Text className="text-xs font-bold text-white">
                Tiếp tục với tài khoản Google này
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
