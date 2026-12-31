require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { attachRequestId, sendError } = require('./middlewares/auth');
const healthRoutes = require('./routes/healthRoutes');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '256kb' }));
app.use(attachRequestId);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'HealthLife API', version: 'v1', timestamp: new Date().toISOString() });
});

app.use('/api/v1', healthRoutes);
app.use('/api', healthRoutes);

app.use((err, req, res, _next) => {
  console.error(`[${req.requestId}]`, err.message);
  sendError(req, res, 500, 'INTERNAL_ERROR', 'Lỗi máy chủ nội bộ.');
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`HealthLife API v1 đang chạy tại http://localhost:${PORT}`);
  });
}

module.exports = app;
