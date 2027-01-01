const express = require('express');
const cors = require('cors');
require('dotenv').config();

const pool = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const walletRoutes = require('./routes/walletRoutes');
const assetRoutes = require('./routes/assetRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const rebalancingRoutes = require('./routes/rebalancingRoutes');
const watchlistRoutes = require('./routes/watchlistRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'PortfoBalance REST API siap digunakan'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/wallets', walletRoutes);
app.use('/api', assetRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/rebalancing', rebalancingRoutes);
app.use('/api/watchlists', watchlistRoutes);

// Error handler global agar malformed JSON / error tak terduga tidak membocorkan stack trace HTML
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      status: 'error',
      message: 'Format JSON pada body request tidak valid.'
    });
  }
  const statusCode = err && Number.isInteger(err.statusCode) ? err.statusCode : 500;
  return res.status(statusCode).json({
    status: 'error',
    message: statusCode >= 500 ? 'Terjadi kesalahan pada server.' : (err.message || 'Permintaan tidak dapat diproses.')
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
  pool.query('SELECT NOW()', (err) => {
    if (err) {
      console.error('Gagal terhubung ke database PostgreSQL:', err.message);
    } else {
      console.log('Terhubung ke database PostgreSQL (portfobalance_db)');
    }
  });
});