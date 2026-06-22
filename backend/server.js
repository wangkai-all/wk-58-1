const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: '蜂场管理系统后端服务运行正常' });
});

app.use('/api/farms', require('./routes/farms'));
app.use('/api/hives', require('./routes/hives'));
app.use('/api/health-checks', require('./routes/healthChecks'));
app.use('/api/batches', require('./routes/batches'));
app.use('/api/quality-tests', require('./routes/qualityTests'));
app.use('/api/trace-codes', require('./routes/traceCodes'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/trace', require('./routes/trace'));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: '服务器内部错误', message: err.message });
});

app.listen(PORT, () => {
  console.log(`蜂场管理系统后端服务运行在 http://localhost:${PORT}`);
});
