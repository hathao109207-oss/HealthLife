import AsyncStorage from '@react-native-async-storage/async-storage';

import { logAuditEvent } from '@/services/adminSystem';

export type BloodType =
  | 'Chưa rõ'
  | 'A+'
  | 'A-'
  | 'B+'
  | 'B-'
  | 'AB+'
  | 'AB-'
  | 'O+'
  | 'O-';

export interface MedicalPersonalProfile {
  // 1. Thông tin hành chính & Định danh
  fullName: string;
  birthDate: string;
  gender: 'Nam' | 'Nữ' | 'Khác';
  cccdNumber: string;
  bhytNumber: string;
  phone: string;
  email: string;
  address: string;

  // 2. Thông tin y tế & Tiền sử
  bloodType: BloodType;
  allergies: string;
  chronicConditions: string;
  currentMedications: string;
  smokingStatus: 'Không' | 'Thỉnh thoảng' | 'Thường xuyên';
  alcoholStatus: 'Không' | 'Thỉnh thoảng' | 'Thường xuyên';

  // 3. Liên hệ khẩn cấp
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactPhone: string;

  updatedAt: string;
}

const MEDICAL_PROFILE_PREFIX = '@healthlife/medical_profile_';

export function createEmptyMedicalProfile(defaults?: {
  fullName?: string;
  email?: string;
  phone?: string;
}): MedicalPersonalProfile {
  return {
    fullName: defaults?.fullName || '',
    birthDate: '',
    gender: 'Nữ',
    cccdNumber: '',
    bhytNumber: '',
    phone: defaults?.phone || '',
    email: defaults?.email || '',
    address: '',
    bloodType: 'Chưa rõ',
    allergies: '',
    chronicConditions: '',
    currentMedications: '',
    smokingStatus: 'Không',
    alcoholStatus: 'Không',
    emergencyContactName: '',
    emergencyContactRelation: '',
    emergencyContactPhone: '',
    updatedAt: '',
  };
}

export async function getMedicalProfile(
  userId: string,
  defaults?: { fullName?: string; email?: string; phone?: string }
): Promise<MedicalPersonalProfile> {
  const raw = await AsyncStorage.getItem(`${MEDICAL_PROFILE_PREFIX}${userId}`);
  if (!raw) return createEmptyMedicalProfile(defaults);
  try {
    const parsed = JSON.parse(raw) as Partial<MedicalPersonalProfile>;
    return {
      ...createEmptyMedicalProfile(defaults),
      ...parsed,
    };
  } catch {
    return createEmptyMedicalProfile(defaults);
  }
}

export async function saveMedicalProfile(
  userId: string,
  profile: MedicalPersonalProfile
): Promise<MedicalPersonalProfile> {
  const next: MedicalPersonalProfile = {
    ...profile,
    updatedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(
    `${MEDICAL_PROFILE_PREFIX}${userId}`,
    JSON.stringify(next)
  );
  await logAuditEvent(
    next.fullName || userId,
    'Cập nhật hồ sơ y tế cá nhân',
    `Nhóm máu: ${next.bloodType}, BHYT: ${next.bhytNumber || 'Chưa nhập'}`
  );
  return next;
}
