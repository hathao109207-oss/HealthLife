import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const testDbRel = './data/healthlife.test.db';
const absTestDb = path.resolve(process.cwd(), 'server', testDbRel);
for (const suffix of ['', '-wal', '-shm']) {
  if (fs.existsSync(absTestDb + suffix)) fs.unlinkSync(absTestDb + suffix);
}

process.env.DB_PATH = testDbRel;
process.env.JWT_SECRET = 'test_secret_key';

const app = require('../server/index.js');
const { db } = require('../server/config/db.js');

test('Backend API v1: Auth (scrypt + JWT), chống IDOR và Idempotency-Key', async () => {
  const srv = app.listen(0);
  const port = srv.address().port;
  const base = `http://127.0.0.1:${port}/api/v1`;

  try {
    // 1. Chặn truy cập khi chưa đăng nhập
    const unauth = await fetch(`${base}/vitals`);
    assert.equal(unauth.status, 401);

    // 2. Đăng ký User A & User B
    const regA = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'User A',
        email: 'usera@test.vn',
        password: 'password123',
      }),
    }).then((r) => r.json());
    assert.ok(regA.token);

    const regB = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'User B',
        email: 'userb@test.vn',
        password: 'password123',
      }),
    }).then((r) => r.json());
    assert.ok(regB.token);

    // 3. User A tạo bản ghi sinh tồn kèm Idempotency-Key
    const idemKey = 'idem_test_001';
    const vital1 = await fetch(`${base}/vitals`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regA.token}`,
        'Idempotency-Key': idemKey,
      },
      body: JSON.stringify({
        systolic: 145,
        diastolic: 92,
        heart_rate: 85,
        blood_sugar: 5.5,
      }),
    });
    assert.equal(vital1.status, 201);
    const v1Body = await vital1.json();
    assert.equal(v1Body.status_color, 'red');

    // Gửi lặp lại cùng Idempotency-Key -> không tạo trùng bản ghi
    const vitalReplay = await fetch(`${base}/vitals`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regA.token}`,
        'Idempotency-Key': idemKey,
      },
      body: JSON.stringify({
        systolic: 145,
        diastolic: 92,
        heart_rate: 85,
        blood_sugar: 5.5,
      }),
    });
    assert.equal(vitalReplay.status, 200);
    const vReplayBody = await vitalReplay.json();
    assert.equal(vReplayBody.id, v1Body.id);

    const listA = await fetch(`${base}/vitals`, {
      headers: { Authorization: `Bearer ${regA.token}` },
    }).then((r) => r.json());
    assert.equal(listA.length, 1);

    // 4. Kiểm tra chống IDOR: User B không thấy dữ liệu của User A
    const listB = await fetch(`${base}/vitals`, {
      headers: { Authorization: `Bearer ${regB.token}` },
    }).then((r) => r.json());
    assert.equal(listB.length, 0);

    // 5. User thường không được gọi endpoint Admin
    const adminForbidden = await fetch(`${base}/admin/stats`, {
      headers: { Authorization: `Bearer ${regA.token}` },
    });
    assert.equal(adminForbidden.status, 403);

    // 6. Đăng ký / Đăng nhập bằng Google (/auth/google)
    const ggFirst = await fetch(`${base}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'minhanh@gmail.com',
        name: 'Minh Anh Google',
        googleId: 'gg_123456',
      }),
    });
    assert.equal(ggFirst.status, 201);
    const ggFirstBody = await ggFirst.json();
    assert.equal(ggFirstBody.isNewUser, true);
    assert.equal(ggFirstBody.user.auth_provider, 'google');
    assert.ok(ggFirstBody.token);

    const ggSecond = await fetch(`${base}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'minhanh@gmail.com',
        name: 'Minh Anh Google',
        googleId: 'gg_123456',
      }),
    });
    assert.equal(ggSecond.status, 200);
    const ggSecondBody = await ggSecond.json();
    assert.equal(ggSecondBody.isNewUser, false);
    assert.equal(ggSecondBody.user.id, ggFirstBody.user.id);
  } finally {
    srv.close();
    db.close();
    const absDb = path.resolve(process.cwd(), 'server', testDbRel);
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(absDb + suffix)) fs.unlinkSync(absDb + suffix);
    }
  }
});
