import { Platform, Share } from 'react-native';

import { DailyLogDTO, ProfileDTO, VitalDTO, WorkoutSessionDTO } from '@/services/api';

export interface HealthReportPayload {
  userName: string;
  profile: ProfileDTO | null;
  logs: DailyLogDTO[];
  vitals: VitalDTO[];
  workouts: WorkoutSessionDTO[];
}

/**
 * Tạo nội dung CSV chuẩn UTF-8 để chia sẻ cho bác sĩ hoặc lưu trữ bảng tính.
 */
export function buildHealthReportCSV(payload: HealthReportPayload): string {
  const lines: string[] = [
    `Bao cao suc khoe HealthLife - Nguoi dung: ${payload.userName}`,
    `Ngay xuat: ${new Date().toISOString()}`,
    '',
    '=== NHAT KY SINH HOAT ===',
    'Ngay,Nuoc (ml),Calo (kcal),Giac ngu (gio)',
    ...payload.logs.map(
      (l) => `${l.log_date},${l.water_ml},${l.calories_in},${l.sleep_hours}`
    ),
    '',
    '=== CHI SO SINH TON ===',
    'Thoi gian,Tam thu (mmHg),Tam truong (mmHg),Nhip tim (bpm),Duong huyet (mmol/L),Trang thai,Canh bao',
    ...payload.vitals.map(
      (v) =>
        `${v.recorded_at},${v.systolic},${v.diastolic},${v.heart_rate},${v.blood_sugar},${v.status_color},"${v.warnings.join('; ')}"`
    ),
    '',
    '=== LICH SU TAP LUYEN ===',
    'Thoi gian,Bai tap,Nhom co,Thoi luong (s),Calo tieu hao',
    ...payload.workouts.map(
      (w) =>
        `${w.completed_at},"${w.exercise_name}",${w.muscle_group},${w.duration_sec},${w.calories_burned}`
    ),
  ];

  return lines.join('\n');
}

/**
 * Xuất báo cáo CSV (tải file trực tiếp trên Web hoặc mở Share Sheet trên Mobile).
 */
export async function exportHealthReportCSV(
  payload: HealthReportPayload
): Promise<{ ok: boolean; message: string }> {
  const csv = buildHealthReportCSV(payload);

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `HealthLife_Report_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { ok: true, message: 'Đã tải xuống báo cáo CSV!' };
  }

  await Share.share({
    title: 'Báo cáo sức khỏe HealthLife (CSV)',
    message: csv,
  });
  return { ok: true, message: 'Đã mở hộp thoại chia sẻ báo cáo.' };
}

/**
 * Xuất báo cáo dạng in PDF (trên Web mở cửa sổ Print -> Save as PDF; trên Mobile chia sẻ tóm tắt).
 */
export async function exportHealthReportPDF(
  payload: HealthReportPayload
): Promise<{ ok: boolean; message: string }> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const printWin = window.open('', '_blank', 'width=840,height=720');
    if (!printWin) {
      return {
        ok: false,
        message: 'Trình duyệt đã chặn popup in PDF. Vui lòng cho phép popup.',
      };
    }

    const vitalRows = payload.vitals
      .slice(0, 20)
      .map(
        (v) =>
          `<tr><td>${v.recorded_at.slice(0, 16).replace('T', ' ')}</td><td>${v.systolic}/${v.diastolic}</td><td>${v.heart_rate}</td><td>${v.blood_sugar}</td><td>${v.status_color.toUpperCase()}</td></tr>`
      )
      .join('');

    printWin.document.write(`
      <html>
        <head>
          <title>Báo cáo HealthLife - ${payload.userName}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
            h1 { color: #16a34a; margin-bottom: 4px; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; margin-bottom: 20px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; font-size: 13px; }
            th { background: #f1f5f9; }
          </style>
        </head>
        <body>
          <h1>🌿 Báo cáo sức khỏe HealthLife</h1>
          <p><strong>Người dùng:</strong> ${payload.userName} • <strong>Ngày xuất:</strong> ${new Date().toLocaleDateString('vi-VN')}</p>
          <h3>Chỉ số sinh tồn gần đây</h3>
          <table>
            <thead><tr><th>Thời gian</th><th>Huyết áp (mmHg)</th><th>Nhịp tim (bpm)</th><th>Đường huyết (mmol/L)</th><th>Đánh giá</th></tr></thead>
            <tbody>${vitalRows || '<tr><td colspan="5">Chưa có dữ liệu sinh tồn</td></tr>'}</tbody>
          </table>
          <p style="font-size:11px;color:#64748b;">Lưu ý: Dữ liệu chỉ mang tính tham khảo hỗ trợ theo dõi lối sống hằng ngày.</p>
        </body>
      </html>
    `);
    printWin.document.close();
    printWin.focus();
    printWin.print();
    return { ok: true, message: 'Đã mở hộp thoại lưu/in PDF.' };
  }

  return exportHealthReportCSV(payload);
}
