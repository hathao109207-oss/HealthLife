/**
 * Tiện ích ngày giờ theo múi giờ cục bộ (IANA) của người dùng,
 * tránh lỗi lệch ngày khi dùng UTC toISOString() vào khung 00:00–06:59 sáng (UTC+7).
 */
export function getLocalISODate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh';
  } catch {
    return 'Asia/Ho_Chi_Minh';
  }
}
