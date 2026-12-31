const express = require('express');
const controller = require('../controllers/healthController');
const {
  authRateLimit,
  requireAdmin,
  requireAuth,
} = require('../middlewares/auth');

const router = express.Router();

// Xác thực (Public + Rate Limited)
router.post('/auth/register', authRateLimit, controller.register);
router.post('/auth/login', authRateLimit, controller.login);
router.post('/auth/google', authRateLimit, controller.googleAuth);
router.post('/auth/reset-password', authRateLimit, controller.resetPassword);
router.post('/auth/change-password', requireAuth, controller.changePassword);
router.get('/auth/me', requireAuth, controller.me);

// Hồ sơ thể chất (Scoped theo req.user.id)
router.get('/profile', requireAuth, controller.getProfile);
router.put('/profile', requireAuth, controller.upsertProfile);

// Chỉ số sinh tồn
router.get('/vitals', requireAuth, controller.listVitals);
router.post('/vitals', requireAuth, controller.createVital);

// Nhật ký sinh hoạt
router.get('/logs', requireAuth, controller.listDailyLogs);
router.post('/logs', requireAuth, controller.upsertDailyLog);

// Kế hoạch & Phiên tập luyện
router.get('/workouts/plans', requireAuth, controller.listWorkoutPlans);
router.post('/workouts/plans', requireAuth, controller.createWorkoutPlan);
router.delete('/workouts/plans/:id', requireAuth, controller.deleteWorkoutPlan);
router.get('/workouts/sessions', requireAuth, controller.listWorkoutSessions);
router.post('/workouts/sessions', requireAuth, controller.createWorkoutSession);

// Thói quen & Streak
router.get('/habits', requireAuth, controller.listHabits);
router.post('/habits/:id/toggle', requireAuth, controller.toggleHabit);

// Admin thống kê hệ thống
router.get('/admin/stats', requireAuth, requireAdmin, controller.adminStats);

module.exports = router;
