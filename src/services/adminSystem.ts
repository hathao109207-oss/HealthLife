import AsyncStorage from '@react-native-async-storage/async-storage';

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  detail: string;
  timestamp: string;
}

export interface SystemBroadcast {
  id: string;
  title: string;
  message: string;
  targetGroup: 'all' | 'user' | 'admin';
  createdBy: string;
  createdAt: string;
}

export interface SystemConfig {
  allowRegistration: boolean;
  maintenanceMode: boolean;
  defaultWaterGoalMl: number;
}

const AUDIT_KEY = '@healthlife/audit_logs';
const BROADCAST_KEY = '@healthlife/system_broadcasts';
const CONFIG_KEY = '@healthlife/system_config';

export async function getAuditLogs(): Promise<AuditLogEntry[]> {
  const raw = await AsyncStorage.getItem(AUDIT_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function logAuditEvent(
  actor: string,
  action: string,
  detail: string
): Promise<void> {
  const logs = await getAuditLogs();
  const next: AuditLogEntry[] = [
    {
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      actor,
      action,
      detail,
      timestamp: new Date().toISOString(),
    },
    ...logs,
  ].slice(0, 100);
  await AsyncStorage.setItem(AUDIT_KEY, JSON.stringify(next));
}

export async function getSystemBroadcasts(): Promise<SystemBroadcast[]> {
  const raw = await AsyncStorage.getItem(BROADCAST_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function createSystemBroadcast(input: {
  title: string;
  message: string;
  targetGroup: 'all' | 'user' | 'admin';
  createdBy: string;
}): Promise<SystemBroadcast[]> {
  const list = await getSystemBroadcasts();
  const next: SystemBroadcast[] = [
    {
      id: `bc_${Date.now()}`,
      title: input.title.trim(),
      message: input.message.trim(),
      targetGroup: input.targetGroup,
      createdBy: input.createdBy,
      createdAt: new Date().toISOString(),
    },
    ...list,
  ];
  await AsyncStorage.setItem(BROADCAST_KEY, JSON.stringify(next));
  await logAuditEvent(
    input.createdBy,
    'Gửi thông báo hệ thống',
    `[${input.targetGroup}] ${input.title}`
  );
  return next;
}

export async function deleteSystemBroadcast(
  id: string,
  actor: string
): Promise<SystemBroadcast[]> {
  const list = await getSystemBroadcasts();
  const next = list.filter((b) => b.id !== id);
  await AsyncStorage.setItem(BROADCAST_KEY, JSON.stringify(next));
  await logAuditEvent(actor, 'Xóa thông báo', `ID: ${id}`);
  return next;
}

export async function getSystemConfig(): Promise<SystemConfig> {
  const raw = await AsyncStorage.getItem(CONFIG_KEY);
  if (!raw) {
    return {
      allowRegistration: true,
      maintenanceMode: false,
      defaultWaterGoalMl: 2000,
    };
  }
  try {
    return JSON.parse(raw) as SystemConfig;
  } catch {
    return {
      allowRegistration: true,
      maintenanceMode: false,
      defaultWaterGoalMl: 2000,
    };
  }
}

export async function saveSystemConfig(
  config: SystemConfig,
  actor: string
): Promise<SystemConfig> {
  await AsyncStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  await logAuditEvent(
    actor,
    'Cập nhật cấu hình hệ thống',
    `Đăng ký: ${config.allowRegistration ? 'Bật' : 'Tắt'}, Bảo trì: ${config.maintenanceMode ? 'Bật' : 'Tắt'}`
  );
  return config;
}
