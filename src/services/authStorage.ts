import AsyncStorage from '@react-native-async-storage/async-storage';

import { getSystemConfig, logAuditEvent } from '@/services/adminSystem';
import { ApiError, authApi, AuthUserDTO, setApiAuthToken } from '@/services/api';

const USERS_KEY = '@healthlife/users';
const CURRENT_USER_KEY = '@healthlife/current_user';
const LAST_EMAIL_KEY = '@healthlife/last_email';
const AUTH_TOKEN_KEY = '@healthlife/auth_token';

export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'locked';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  birthDate?: string;
  role: UserRole;
  status: UserStatus;
  authProvider?: 'local' | 'google';
  loginCount: number;
  lastLoginAt?: string;
  passwordHash: string;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  birthDate?: string;
  role: UserRole;
  status: UserStatus;
  authProvider?: 'local' | 'google';
  loginCount: number;
  lastLoginAt?: string;
  createdAt: string;
}

/**
 * Băm mật khẩu đơn giản để không lưu plaintext trong AsyncStorage.
 */
export function hashPassword(raw: string): string {
  let hash = 2166136261;
  const salted = `healthlife::${raw}`;
  for (let i = 0; i < salted.length; i++) {
    hash ^= salted.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `hl_${(hash >>> 0).toString(16)}`;
}

export function toPublicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    birthDate: user.birthDate,
    role: user.role || 'user',
    status: user.status || 'active',
    authProvider: user.authProvider || 'local',
    loginCount: user.loginCount ?? 0,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

async function persistRemoteSession(token: string, remoteUser: AuthUserDTO): Promise<AuthUser> {
  setApiAuthToken(token);
  const users = await getStoredUsers();
  const now = new Date().toISOString();
  const idx = users.findIndex((u) => u.email === remoteUser.email.toLowerCase());
  const existing = idx >= 0 ? users[idx] : null;

  const syncedStored: StoredUser = {
    id: remoteUser.id,
    name: remoteUser.name,
    email: remoteUser.email.toLowerCase(),
    phone: remoteUser.phone ?? existing?.phone,
    birthDate: existing?.birthDate,
    role: remoteUser.role,
    status: remoteUser.status,
    authProvider: remoteUser.auth_provider || existing?.authProvider || 'local',
    loginCount: (existing?.loginCount ?? 0) + 1,
    lastLoginAt: now,
    passwordHash: existing?.passwordHash || 'remote_managed',
    createdAt: existing?.createdAt || now,
  };

  const nextUsers =
    idx >= 0
      ? users.map((u, i) => (i === idx ? syncedStored : u))
      : [...users, syncedStored];

  const publicUser = toPublicUser(syncedStored);
  await Promise.all([
    AsyncStorage.setItem(USERS_KEY, JSON.stringify(nextUsers)),
    AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(publicUser)),
    AsyncStorage.setItem(LAST_EMAIL_KEY, publicUser.email),
    AsyncStorage.setItem(AUTH_TOKEN_KEY, token),
  ]);
  return publicUser;
}

export async function getStoredUsers(): Promise<StoredUser[]> {
  const raw = await AsyncStorage.getItem(USERS_KEY);
  let users: StoredUser[] = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) users = parsed;
    } catch {
      users = [];
    }
  }

  // Đảm bảo luôn có 1 tài khoản Admin mặc định để quản trị hệ thống
  const hasAdmin = users.some((u) => u.role === 'admin');
  if (!hasAdmin) {
    const defaultAdmin: StoredUser = {
      id: 'u_admin_default',
      name: 'Quản trị viên HealthLife',
      email: 'admin@healthlife.vn',
      phone: '0900000001',
      role: 'admin',
      status: 'active',
      loginCount: 1,
      passwordHash: hashPassword('admin123'),
      createdAt: new Date().toISOString(),
    };
    users = [defaultAdmin, ...users];
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  return users;
}

export async function getCurrentSession(): Promise<{
  user: AuthUser | null;
  registeredCount: number;
  lastEmail: string;
}> {
  const [users, currentRaw, lastEmail, savedToken] = await Promise.all([
    getStoredUsers(),
    AsyncStorage.getItem(CURRENT_USER_KEY),
    AsyncStorage.getItem(LAST_EMAIL_KEY),
    AsyncStorage.getItem(AUTH_TOKEN_KEY),
  ]);

  setApiAuthToken(savedToken);

  let user: AuthUser | null = null;
  if (currentRaw) {
    try {
      const parsed = JSON.parse(currentRaw) as AuthUser;
      const latest = users.find((u) => u.id === parsed.id);
      if (latest && latest.status !== 'locked') {
        user = toPublicUser(latest);
      } else {
        await AsyncStorage.removeItem(CURRENT_USER_KEY);
      }
    } catch {
      user = null;
    }
  }

  return {
    user,
    registeredCount: users.length,
    lastEmail: lastEmail || (users[0]?.email ?? ''),
  };
}

export async function registerLocalUser(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<AuthUser> {
  const config = await getSystemConfig();
  if (!config.allowRegistration) {
    throw new Error('Hệ thống hiện đang tạm khóa chức năng đăng ký mới.');
  }

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone?.trim() || undefined;
  const password = input.password;

  if (!name) {
    throw new Error('Vui lòng nhập họ và tên.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Email không hợp lệ.');
  }
  if (password.length < 6) {
    throw new Error('Mật khẩu phải có ít nhất 6 ký tự.');
  }

  try {
    const res = await authApi.register({ name, email, phone, password });
    const publicUser = await persistRemoteSession(res.token, res.user);
    await logAuditEvent(name, 'Đăng ký tài khoản (API)', `Email: ${email}`);
    return publicUser;
  } catch (err) {
    if (err instanceof ApiError) throw err;
  }

  const users = await getStoredUsers();
  const exists = users.some((u) => u.email === email);
  if (exists) {
    throw new Error('Email này đã được đăng ký. Vui lòng chuyển sang Đăng nhập.');
  }

  const now = new Date().toISOString();
  const newUser: StoredUser = {
    id: `u_${Date.now()}`,
    name,
    email,
    phone,
    role: 'user',
    status: 'active',
    authProvider: 'local',
    loginCount: 1,
    lastLoginAt: now,
    passwordHash: hashPassword(password),
    createdAt: now,
  };

  const nextUsers = [...users, newUser];
  const publicUser = toPublicUser(newUser);

  await Promise.all([
    AsyncStorage.setItem(USERS_KEY, JSON.stringify(nextUsers)),
    AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(publicUser)),
    AsyncStorage.setItem(LAST_EMAIL_KEY, email),
    logAuditEvent(name, 'Đăng ký tài khoản', `Email: ${email}`),
  ]);

  return publicUser;
}

export async function loginLocalUser(input: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!email || !password) {
    throw new Error('Vui lòng nhập đầy đủ email và mật khẩu.');
  }

  try {
    const res = await authApi.login({ email, password });
    const config = await getSystemConfig();
    if (config.maintenanceMode && res.user.role !== 'admin') {
      throw new Error('Hệ thống đang bảo trì. Chỉ Quản trị viên có thể đăng nhập.');
    }
    const publicUser = await persistRemoteSession(res.token, res.user);
    await logAuditEvent(publicUser.name, 'Đăng nhập (API)', `Quyền: ${publicUser.role}`);
    return publicUser;
  } catch (err) {
    if (err instanceof ApiError) throw err;
  }

  const users = await getStoredUsers();
  const idx = users.findIndex((u) => u.email === email);
  if (idx === -1) {
    throw new Error('Tài khoản chưa tồn tại. Vui lòng đăng ký trước.');
  }

  const matched = users[idx];
  if (matched.status === 'locked') {
    throw new Error('Tài khoản đã bị khóa bởi Quản trị viên.');
  }

  if (matched.passwordHash !== hashPassword(password)) {
    throw new Error('Mật khẩu không chính xác.');
  }

  const config = await getSystemConfig();
  if (config.maintenanceMode && matched.role !== 'admin') {
    throw new Error('Hệ thống đang bảo trì. Chỉ Quản trị viên có thể đăng nhập.');
  }

  const now = new Date().toISOString();
  const updatedUser: StoredUser = {
    ...matched,
    loginCount: (matched.loginCount ?? 0) + 1,
    lastLoginAt: now,
  };
  const nextUsers = [...users];
  nextUsers[idx] = updatedUser;

  const publicUser = toPublicUser(updatedUser);
  await Promise.all([
    AsyncStorage.setItem(USERS_KEY, JSON.stringify(nextUsers)),
    AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(publicUser)),
    AsyncStorage.setItem(LAST_EMAIL_KEY, email),
    logAuditEvent(updatedUser.name, 'Đăng nhập', `Quyền: ${updatedUser.role}`),
  ]);

  return publicUser;
}

export async function googleAuthUser(input: {
  idToken?: string;
  accessToken?: string;
  email?: string;
  name?: string;
  googleId?: string;
}): Promise<AuthUser> {
  try {
    const res = await authApi.googleAuth(input);
    const publicUser = await persistRemoteSession(res.token, res.user);
    await logAuditEvent(
      publicUser.name,
      res.isNewUser ? 'Đăng ký bằng Google (API)' : 'Đăng nhập bằng Google (API)',
      `Email: ${publicUser.email}`
    );
    return publicUser;
  } catch (err) {
    if (err instanceof ApiError) throw err;
  }

  const email = (input.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Không lấy được email hợp lệ từ Google.');
  }
  const name = (input.name || email.split('@')[0] || 'Google User').trim();
  const users = await getStoredUsers();
  const idx = users.findIndex((u) => u.email === email);
  const now = new Date().toISOString();

  let targetUser: StoredUser;
  let nextUsers: StoredUser[];

  if (idx >= 0) {
    if (users[idx].status === 'locked') {
      throw new Error('Tài khoản đã bị khóa bởi Quản trị viên.');
    }
    targetUser = {
      ...users[idx],
      authProvider: 'google',
      loginCount: (users[idx].loginCount ?? 0) + 1,
      lastLoginAt: now,
    };
    nextUsers = users.map((u, i) => (i === idx ? targetUser : u));
  } else {
    targetUser = {
      id: `u_gg_${Date.now()}`,
      name,
      email,
      role: 'user',
      status: 'active',
      authProvider: 'google',
      loginCount: 1,
      lastLoginAt: now,
      passwordHash: hashPassword(`gg_${Date.now()}`),
      createdAt: now,
    };
    nextUsers = [...users, targetUser];
  }

  const publicUser = toPublicUser(targetUser);
  await Promise.all([
    AsyncStorage.setItem(USERS_KEY, JSON.stringify(nextUsers)),
    AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(publicUser)),
    AsyncStorage.setItem(LAST_EMAIL_KEY, email),
    logAuditEvent(name, 'Đăng nhập/Đăng ký bằng Google', `Email: ${email}`),
  ]);

  return publicUser;
}

export async function logoutLocalUser(actorName?: string): Promise<void> {
  setApiAuthToken(null);
  await Promise.all([
    AsyncStorage.removeItem(CURRENT_USER_KEY),
    AsyncStorage.removeItem(AUTH_TOKEN_KEY),
  ]);
  if (actorName) {
    await logAuditEvent(actorName, 'Đăng xuất', 'Kết thúc phiên làm việc');
  }
}

export async function resetLocalPassword(input: {
  email: string;
  newPassword: string;
}): Promise<void> {
  const email = input.email.trim().toLowerCase();
  const newPassword = input.newPassword;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Vui lòng nhập email hợp lệ.');
  }
  if (newPassword.length < 6) {
    throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự.');
  }

  try {
    await authApi.resetPassword({ email, newPassword });
    await AsyncStorage.setItem(LAST_EMAIL_KEY, email);
    await logAuditEvent(email, 'Đặt lại mật khẩu (API)', `Email: ${email}`);
    return;
  } catch (err) {
    if (err instanceof ApiError) throw err;
  }

  const users = await getStoredUsers();
  const idx = users.findIndex((u) => u.email === email);
  if (idx === -1) {
    throw new Error('Không tìm thấy tài khoản nào với email này.');
  }

  const updatedUsers = [...users];
  updatedUsers[idx] = {
    ...updatedUsers[idx],
    passwordHash: hashPassword(newPassword),
  };

  await Promise.all([
    AsyncStorage.setItem(USERS_KEY, JSON.stringify(updatedUsers)),
    AsyncStorage.setItem(LAST_EMAIL_KEY, email),
    logAuditEvent(updatedUsers[idx].name, 'Đặt lại mật khẩu', `Email: ${email}`),
  ]);
}

export async function changeLocalPassword(input: {
  userId: string;
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  if (input.newPassword.length < 6) {
    throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự.');
  }
  try {
    await authApi.changePassword({
      currentPassword: input.currentPassword,
      newPassword: input.newPassword,
    });
    await logAuditEvent(input.userId, 'Đổi mật khẩu (API)', 'Cập nhật mật khẩu cá nhân');
    return;
  } catch (err) {
    if (err instanceof ApiError) throw err;
  }

  const users = await getStoredUsers();
  const idx = users.findIndex((u) => u.id === input.userId);
  if (idx === -1) throw new Error('Không tìm thấy tài khoản.');
  if (users[idx].passwordHash !== hashPassword(input.currentPassword)) {
    throw new Error('Mật khẩu hiện tại không đúng.');
  }

  const updatedUsers = [...users];
  updatedUsers[idx] = {
    ...updatedUsers[idx],
    passwordHash: hashPassword(input.newPassword),
  };
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify(updatedUsers));
  await logAuditEvent(users[idx].name, 'Đổi mật khẩu', 'Cập nhật mật khẩu cá nhân');
}

export async function adminCreateUser(
  input: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: UserRole;
  },
  actorName: string
): Promise<AuthUser[]> {
  const email = input.email.trim().toLowerCase();
  if (!input.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Tên hoặc email không hợp lệ.');
  }
  if (input.password.length < 6) {
    throw new Error('Mật khẩu tối thiểu 6 ký tự.');
  }
  const users = await getStoredUsers();
  if (users.some((u) => u.email === email)) {
    throw new Error('Email đã tồn tại.');
  }
  const next: StoredUser[] = [
    ...users,
    {
      id: `u_${Date.now()}`,
      name: input.name.trim(),
      email,
      phone: input.phone?.trim() || undefined,
      role: input.role,
      status: 'active',
      loginCount: 0,
      passwordHash: hashPassword(input.password),
      createdAt: new Date().toISOString(),
    },
  ];
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify(next));
  await logAuditEvent(actorName, 'Thêm người dùng', `${email} (${input.role})`);
  return next.map(toPublicUser);
}

export async function adminUpdateUser(
  userId: string,
  patch: { name?: string; phone?: string; birthDate?: string; role?: UserRole },
  actorName: string
): Promise<AuthUser[]> {
  const users = await getStoredUsers();
  const next = users.map((u) =>
    u.id === userId
      ? {
          ...u,
          name: patch.name !== undefined ? patch.name.trim() : u.name,
          phone: patch.phone !== undefined ? patch.phone.trim() : u.phone,
          birthDate: patch.birthDate !== undefined ? patch.birthDate.trim() : u.birthDate,
          role: patch.role ?? u.role,
        }
      : u
  );
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify(next));
  await logAuditEvent(actorName, 'Cập nhật người dùng', `ID: ${userId}`);
  return next.map(toPublicUser);
}

export async function toggleUserLockStatus(
  userId: string,
  actorName: string
): Promise<AuthUser[]> {
  const users = await getStoredUsers();
  const target = users.find((u) => u.id === userId);
  const newStatus: UserStatus =
    target?.status === 'locked' ? 'active' : 'locked';
  const next = users.map((u) =>
    u.id === userId ? { ...u, status: newStatus } : u
  );
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify(next));
  await logAuditEvent(
    actorName,
    newStatus === 'locked' ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
    `ID: ${userId}`
  );
  return next.map(toPublicUser);
}

export async function updateStoredUserRole(
  userId: string,
  role: UserRole,
  actorName: string = 'Admin'
): Promise<AuthUser[]> {
  const users = await getStoredUsers();
  const next = users.map((u) => (u.id === userId ? { ...u, role } : u));
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify(next));
  await logAuditEvent(actorName, 'Phân quyền tài khoản', `ID: ${userId} → ${role}`);
  return next.map(toPublicUser);
}

export async function deleteStoredUser(
  userId: string,
  actorName: string = 'Admin'
): Promise<AuthUser[]> {
  const users = await getStoredUsers();
  const next = users.filter((u) => u.id !== userId);
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify(next));
  await logAuditEvent(actorName, 'Xóa tài khoản', `ID: ${userId}`);
  return next.map(toPublicUser);
}
