const crypto = require('node:crypto');
const {
  db,
  hashPasswordScrypt,
  verifyPasswordScrypt,
} = require('../config/db');
const { sendError, signToken } = require('../middlewares/auth');

const todayISO = () => new Date().toISOString().slice(0, 10);

function evaluateVitalStatus({ systolic, diastolic, heartRate, bloodSugar }) {
  const warnings = [];
  let hasRed = false;
  let hasYellow = false;

  if (systolic >= 140 || diastolic >= 90) {
    hasRed = true;
    warnings.push(`Huyết áp cao (${systolic}/${diastolic} mmHg)`);
  } else if (systolic < 90 || diastolic < 60) {
    hasRed = true;
    warnings.push(`Huyết áp thấp (${systolic}/${diastolic} mmHg)`);
  } else if (systolic > 129 || diastolic > 84) {
    hasYellow = true;
    warnings.push(`Huyết áp tiền tăng (${systolic}/${diastolic} mmHg)`);
  }

  if (heartRate < 55 || heartRate > 100) {
    hasRed = true;
    warnings.push(`Nhịp tim ngoài khoảng tham khảo (${heartRate} bpm)`);
  }

  if (bloodSugar >= 7.0) {
    hasRed = true;
    warnings.push(`Đường huyết cao (${bloodSugar} mmol/L)`);
  } else if (bloodSugar < 3.9) {
    hasRed = true;
    warnings.push(`Đường huyết thấp (${bloodSugar} mmol/L)`);
  }

  return {
    statusColor: hasRed ? 'red' : hasYellow ? 'yellow' : 'green',
    warnings,
  };
}

function getIdempotentResponse(req) {
  const idemKey = req.headers['idempotency-key'];
  if (!idemKey || !req.user?.id) return null;
  const row = db
    .prepare('SELECT response_json FROM idempotency_keys WHERE idem_key = ? AND user_id = ?')
    .get(String(idemKey), req.user.id);
  return row ? JSON.parse(row.response_json) : null;
}

function saveIdempotentResponse(req, payload) {
  const idemKey = req.headers['idempotency-key'];
  if (!idemKey || !req.user?.id) return;
  db.prepare(
    'INSERT OR IGNORE INTO idempotency_keys (idem_key, user_id, response_json, created_at) VALUES (?, ?, ?, ?)'
  ).run(String(idemKey), req.user.id, JSON.stringify(payload), new Date().toISOString());
}

function seedUserDefaultHabits(userId) {
  const insertHabit = db.prepare('INSERT OR IGNORE INTO habits (id, user_id, title, icon) VALUES (?, ?, ?, ?)');
  insertHabit.run(`${userId}_sleep-early`, userId, 'Ngủ trước 23h', 'moon-outline');
  insertHabit.run(`${userId}_walk-30m`, userId, 'Đi bộ 30 phút', 'walk-outline');
  insertHabit.run(`${userId}_read-book`, userId, 'Đọc sách 15 phút', 'book-outline');
  insertHabit.run(`${userId}_meditate`, userId, 'Thiền thư giãn 10 phút', 'leaf-outline');
}

// --- 0. Auth ---
exports.register = (req, res) => {
  const { name, email, phone = null, password } = req.body;
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();

  if (!cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return sendError(req, res, 400, 'VALIDATION_ERROR', 'Tên hoặc email không hợp lệ.');
  }
  if (!password || String(password).length < 6) {
    return sendError(req, res, 400, 'VALIDATION_ERROR', 'Mật khẩu phải có ít nhất 6 ký tự.');
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    return sendError(req, res, 409, 'EMAIL_EXISTS', 'Email đã được đăng ký.');
  }

  const userId = `u_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const passwordHash = hashPasswordScrypt(String(password));

  db.prepare(
    'INSERT INTO users (id, name, email, phone, role, status, auth_provider, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(userId, cleanName, cleanEmail, phone, 'user', 'active', 'local', passwordHash, now);

  seedUserDefaultHabits(userId);

  const token = signToken({ sub: userId, email: cleanEmail, role: 'user' });
  res.status(201).json({
    token,
    user: { id: userId, name: cleanName, email: cleanEmail, phone, role: 'user', status: 'active', auth_provider: 'local' },
  });
};

exports.googleAuth = async (req, res) => {
  const { idToken, accessToken, email: fallbackEmail, name: fallbackName, googleId: fallbackSub } = req.body;

  let verifiedEmail = '';
  let verifiedName = '';
  let verifiedGoogleId = '';

  try {
    if (idToken) {
      const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
      if (!resp.ok) {
        return sendError(req, res, 401, 'INVALID_GOOGLE_TOKEN', 'Token Google không hợp lệ.');
      }
      const data = await resp.json();
      if (process.env.GOOGLE_CLIENT_ID && data.aud !== process.env.GOOGLE_CLIENT_ID) {
        return sendError(req, res, 401, 'INVALID_GOOGLE_AUD', 'Google Client ID không khớp.');
      }
      verifiedEmail = String(data.email || '').trim().toLowerCase();
      verifiedName = String(data.name || verifiedEmail.split('@')[0] || 'Google User').trim();
      verifiedGoogleId = String(data.sub || '');
    } else if (accessToken) {
      const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!resp.ok) {
        return sendError(req, res, 401, 'INVALID_GOOGLE_TOKEN', 'Access token Google không hợp lệ.');
      }
      const data = await resp.json();
      verifiedEmail = String(data.email || '').trim().toLowerCase();
      verifiedName = String(data.name || verifiedEmail.split('@')[0] || 'Google User').trim();
      verifiedGoogleId = String(data.sub || '');
    } else if (fallbackEmail && process.env.NODE_ENV !== 'production') {
      // Chế độ thử nghiệm cục bộ khi chưa cấu hình GOOGLE_CLIENT_ID trên môi trường dev
      verifiedEmail = String(fallbackEmail).trim().toLowerCase();
      verifiedName = String(fallbackName || verifiedEmail.split('@')[0] || 'Google User').trim();
      verifiedGoogleId = String(fallbackSub || `dev_gg_${crypto.randomUUID()}`);
    } else {
      return sendError(req, res, 400, 'VALIDATION_ERROR', 'Thiếu Google idToken hoặc accessToken.');
    }
  } catch {
    return sendError(req, res, 502, 'GOOGLE_VERIFY_FAILED', 'Không thể xác thực với máy chủ Google.');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(verifiedEmail)) {
    return sendError(req, res, 400, 'VALIDATION_ERROR', 'Email Google không hợp lệ.');
  }

  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(verifiedEmail);
  let isNewUser = false;

  if (!user) {
    isNewUser = true;
    const userId = `u_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const randomPass = hashPasswordScrypt(crypto.randomBytes(24).toString('hex'));

    db.prepare(
      'INSERT INTO users (id, name, email, phone, role, status, auth_provider, google_id, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(userId, verifiedName, verifiedEmail, null, 'user', 'active', 'google', verifiedGoogleId, randomPass, now);

    seedUserDefaultHabits(userId);
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  } else if (user.status === 'locked') {
    return sendError(req, res, 403, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa.');
  }

  const token = signToken({ sub: user.id, email: user.email, role: user.role });
  res.status(isNewUser ? 201 : 200).json({
    token,
    isNewUser,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      status: user.status,
      auth_provider: user.auth_provider || 'google',
    },
  });
};

exports.resetPassword = (req, res) => {
  const { email, newPassword } = req.body;
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return sendError(req, res, 400, 'VALIDATION_ERROR', 'Email không hợp lệ.');
  }
  if (!newPassword || String(newPassword).length < 6) {
    return sendError(req, res, 400, 'VALIDATION_ERROR', 'Mật khẩu mới tối thiểu 6 ký tự.');
  }
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (!user) {
    return sendError(req, res, 404, 'NOT_FOUND', 'Không tìm thấy tài khoản với email này.');
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
    hashPasswordScrypt(String(newPassword)),
    user.id
  );
  res.json({ updated: true });
};

exports.changePassword = (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || String(newPassword).length < 6) {
    return sendError(req, res, 400, 'VALIDATION_ERROR', 'Mật khẩu mới tối thiểu 6 ký tự.');
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return sendError(req, res, 404, 'NOT_FOUND', 'Không tìm thấy tài khoản.');
  if (!verifyPasswordScrypt(String(currentPassword || ''), user.password_hash)) {
    return sendError(req, res, 400, 'INVALID_PASSWORD', 'Mật khẩu hiện tại không đúng.');
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
    hashPasswordScrypt(String(newPassword)),
    user.id
  );
  res.json({ updated: true });
};

exports.login = (req, res) => {
  const { email, password } = req.body;
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !password) {
    return sendError(req, res, 400, 'VALIDATION_ERROR', 'Vui lòng nhập email và mật khẩu.');
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!user || !verifyPasswordScrypt(String(password), user.password_hash)) {
    return sendError(req, res, 401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác.');
  }
  if (user.status === 'locked') {
    return sendError(req, res, 403, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa.');
  }

  const token = signToken({ sub: user.id, email: user.email, role: user.role });
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      status: user.status,
    },
  });
};

exports.me = (req, res) => {
  const user = db
    .prepare('SELECT id, name, email, phone, role, status, created_at FROM users WHERE id = ?')
    .get(req.user.id);
  if (!user) return sendError(req, res, 404, 'NOT_FOUND', 'Không tìm thấy tài khoản.');
  res.json({ user });
};

// --- 1. Hồ sơ thể chất ---
exports.getProfile = (req, res) => {
  const profile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
  res.json(profile || null);
};

exports.upsertProfile = (req, res) => {
  const {
    name = 'Người dùng HealthLife',
    height_cm,
    weight_kg,
    age,
    gender,
    activity_level = 'moderate',
    goal = 'maintain',
    target_calories,
    target_water_ml,
  } = req.body;

  if (!height_cm || !weight_kg || !age || !['male', 'female'].includes(gender)) {
    return sendError(req, res, 400, 'VALIDATION_ERROR', 'Thông tin hồ sơ thể chất không hợp lệ.');
  }

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO profiles (
      user_id, name, height_cm, weight_kg, age, gender,
      activity_level, goal, target_calories, target_water_ml, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      name = excluded.name,
      height_cm = excluded.height_cm,
      weight_kg = excluded.weight_kg,
      age = excluded.age,
      gender = excluded.gender,
      activity_level = excluded.activity_level,
      goal = excluded.goal,
      target_calories = excluded.target_calories,
      target_water_ml = excluded.target_water_ml,
      updated_at = excluded.updated_at
  `).run(
    req.user.id,
    name,
    Number(height_cm),
    Number(weight_kg),
    Number(age),
    gender,
    activity_level,
    goal,
    Number(target_calories || 2000),
    Number(target_water_ml || 2000),
    now
  );

  const updated = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
  res.json(updated);
};

// --- 2. Chỉ số sinh tồn ---
exports.listVitals = (req, res) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
  const rows = db
    .prepare('SELECT * FROM vitals WHERE user_id = ? ORDER BY recorded_at DESC LIMIT ?')
    .all(req.user.id, limit)
    .map((r) => ({ ...r, warnings: JSON.parse(r.warnings_json) }));
  res.json(rows);
};

exports.createVital = (req, res) => {
  const cached = getIdempotentResponse(req);
  if (cached) return res.status(200).json(cached);

  const { systolic, diastolic, heart_rate, blood_sugar, unit_sugar = 'mmol/L' } = req.body;
  if ([systolic, diastolic, heart_rate, blood_sugar].some((v) => v === undefined || Number.isNaN(Number(v)))) {
    return sendError(req, res, 400, 'VALIDATION_ERROR', 'Vui lòng nhập đầy đủ chỉ số sinh tồn hợp lệ.');
  }

  const s = Number(systolic);
  const d = Number(diastolic);
  const hr = Number(heart_rate);
  const bs = Number(blood_sugar);
  const { statusColor, warnings } = evaluateVitalStatus({
    systolic: s,
    diastolic: d,
    heartRate: hr,
    bloodSugar: bs,
  });

  const recordedAt = new Date().toISOString();
  const info = db
    .prepare(
      'INSERT INTO vitals (user_id, systolic, diastolic, heart_rate, blood_sugar, unit_sugar, status_color, warnings_json, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(req.user.id, s, d, hr, bs, unit_sugar, statusColor, JSON.stringify(warnings), recordedAt);

  const result = {
    id: Number(info.lastInsertRowid),
    user_id: req.user.id,
    systolic: s,
    diastolic: d,
    heart_rate: hr,
    blood_sugar: bs,
    unit_sugar,
    status_color: statusColor,
    warnings,
    recorded_at: recordedAt,
  };
  saveIdempotentResponse(req, result);
  res.status(201).json(result);
};

// --- 3 & 4 & 5. Nhật ký sinh hoạt theo ngày ---
exports.listDailyLogs = (req, res) => {
  const limit = Math.min(90, Math.max(1, Number(req.query.limit || 30)));
  const rows = db
    .prepare('SELECT * FROM daily_logs WHERE user_id = ? ORDER BY log_date DESC LIMIT ?')
    .all(req.user.id, limit);
  res.json(rows);
};

exports.upsertDailyLog = (req, res) => {
  const cached = getIdempotentResponse(req);
  if (cached) return res.status(200).json(cached);

  const logDate = req.body.log_date || todayISO();
  const timezone = req.body.timezone || 'Asia/Ho_Chi_Minh';
  const existing = db
    .prepare('SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?')
    .get(req.user.id, logDate);

  const waterMl =
    req.body.water_ml !== undefined
      ? Number(req.body.water_ml)
      : (existing?.water_ml ?? 0) + Number(req.body.delta_water_ml ?? 0);

  const caloriesIn =
    req.body.calories_in !== undefined
      ? Number(req.body.calories_in)
      : (existing?.calories_in ?? 0) + Number(req.body.delta_calories_in ?? 0);

  const sleepHours =
    req.body.sleep_hours !== undefined
      ? Number(req.body.sleep_hours)
      : (existing?.sleep_hours ?? 0);

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO daily_logs (user_id, log_date, timezone, water_ml, calories_in, sleep_hours, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, log_date) DO UPDATE SET
      timezone = excluded.timezone,
      water_ml = excluded.water_ml,
      calories_in = excluded.calories_in,
      sleep_hours = excluded.sleep_hours,
      updated_at = excluded.updated_at
  `).run(req.user.id, logDate, timezone, Math.max(0, waterMl), Math.max(0, caloriesIn), Math.max(0, sleepHours), now);

  const saved = db
    .prepare('SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?')
    .get(req.user.id, logDate);
  saveIdempotentResponse(req, saved);
  res.json(saved);
};

// --- 6, 7, 8. Tập luyện ---
exports.listWorkoutPlans = (req, res) => {
  const rows = db
    .prepare('SELECT * FROM workout_plans WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  res.json(rows);
};

exports.createWorkoutPlan = (req, res) => {
  const { day_of_week, exercise_id, exercise_name, muscle_group, duration_sec, rest_sec } = req.body;
  if (!day_of_week || !exercise_name || !muscle_group) {
    return sendError(req, res, 400, 'VALIDATION_ERROR', 'Thiếu thông tin bài tập trong kế hoạch.');
  }
  const info = db
    .prepare(
      'INSERT INTO workout_plans (user_id, day_of_week, exercise_id, exercise_name, muscle_group, duration_sec, rest_sec) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(req.user.id, day_of_week, exercise_id || 'custom', exercise_name, muscle_group, Number(duration_sec || 45), Number(rest_sec || 30));

  res.status(201).json({
    id: Number(info.lastInsertRowid),
    user_id: req.user.id,
    day_of_week,
    exercise_id: exercise_id || 'custom',
    exercise_name,
    muscle_group,
    duration_sec: Number(duration_sec || 45),
    rest_sec: Number(rest_sec || 30),
  });
};

exports.deleteWorkoutPlan = (req, res) => {
  const info = db
    .prepare('DELETE FROM workout_plans WHERE id = ? AND user_id = ?')
    .run(Number(req.params.id), req.user.id);
  if (info.changes === 0) {
    return sendError(req, res, 404, 'NOT_FOUND', 'Không tìm thấy lịch tập.');
  }
  res.json({ deleted: true });
};

exports.listWorkoutSessions = (req, res) => {
  const rows = db
    .prepare('SELECT * FROM workout_sessions WHERE user_id = ? ORDER BY completed_at DESC LIMIT 50')
    .all(req.user.id);
  res.json(rows);
};

exports.createWorkoutSession = (req, res) => {
  const cached = getIdempotentResponse(req);
  if (cached) return res.status(200).json(cached);

  const { exercise_name, muscle_group, duration_sec, calories_burned } = req.body;
  if (!exercise_name || !duration_sec) {
    return sendError(req, res, 400, 'VALIDATION_ERROR', 'Thiếu thông tin phiên tập.');
  }
  const completedAt = new Date().toISOString();
  const info = db
    .prepare(
      'INSERT INTO workout_sessions (user_id, exercise_name, muscle_group, duration_sec, calories_burned, completed_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(req.user.id, exercise_name, muscle_group || 'Cardio', Number(duration_sec), Number(calories_burned || 0), completedAt);

  const result = {
    id: Number(info.lastInsertRowid),
    user_id: req.user.id,
    exercise_name,
    muscle_group: muscle_group || 'Cardio',
    duration_sec: Number(duration_sec),
    calories_burned: Number(calories_burned || 0),
    completed_at: completedAt,
  };
  saveIdempotentResponse(req, result);
  res.status(201).json(result);
};

// --- 9 & 10. Thói quen & Streak ---
exports.listHabits = (req, res) => {
  const logDate = req.query.date || todayISO();
  const habits = db.prepare('SELECT * FROM habits WHERE user_id = ?').all(req.user.id);
  const completedRows = db
    .prepare('SELECT habit_id FROM habit_logs WHERE user_id = ? AND log_date = ?')
    .all(req.user.id, logDate);
  const completedSet = new Set(completedRows.map((r) => r.habit_id));

  const allLogDates = db
    .prepare('SELECT DISTINCT log_date FROM habit_logs WHERE user_id = ? ORDER BY log_date ASC')
    .all(req.user.id)
    .map((r) => r.log_date);

  res.json({
    date: logDate,
    habits: habits.map((h) => ({ ...h, completed: completedSet.has(h.id) })),
    completedDates: allLogDates,
  });
};

exports.toggleHabit = (req, res) => {
  const habitId = req.params.id;
  const logDate = req.body.date || todayISO();

  const habit = db
    .prepare('SELECT id FROM habits WHERE id = ? AND user_id = ?')
    .get(habitId, req.user.id);
  if (!habit) {
    return sendError(req, res, 404, 'NOT_FOUND', 'Không tìm thấy thói quen.');
  }

  const existing = db
    .prepare('SELECT 1 FROM habit_logs WHERE user_id = ? AND habit_id = ? AND log_date = ?')
    .get(req.user.id, habitId, logDate);

  if (existing) {
    db.prepare('DELETE FROM habit_logs WHERE user_id = ? AND habit_id = ? AND log_date = ?')
      .run(req.user.id, habitId, logDate);
    return res.json({ habit_id: habitId, log_date: logDate, completed: false });
  }

  db.prepare('INSERT INTO habit_logs (user_id, habit_id, log_date) VALUES (?, ?, ?)')
    .run(req.user.id, habitId, logDate);
  res.json({ habit_id: habitId, log_date: logDate, completed: true });
};

// --- Admin Overview ---
exports.adminStats = (_req, res) => {
  const totalUsers = db.prepare('SELECT COUNT(*) as cnt FROM users').get().cnt;
  const totalVitals = db.prepare('SELECT COUNT(*) as cnt FROM vitals').get().cnt;
  const totalLogs = db.prepare('SELECT COUNT(*) as cnt FROM daily_logs').get().cnt;
  const totalWorkouts = db.prepare('SELECT COUNT(*) as cnt FROM workout_sessions').get().cnt;
  res.json({ totalUsers, totalVitals, totalLogs, totalWorkouts });
};
