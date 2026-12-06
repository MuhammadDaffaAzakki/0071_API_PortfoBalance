const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../config/db');

const getRefreshSecret = () => process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const generateAccessToken = (user) => {
  return jwt.sign(
    { user_id: user.user_id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    { user_id: user.user_id, role: user.role },
    getRefreshSecret(),
    { expiresIn: '7d' }
  );
};

// POST /api/auth/register
exports.register = async (req, res) => {
  const { full_name, email, password, role } = req.body;

  if (!full_name || !email || !password) {
    return res.status(400).json({
      status: 'error',
      message: 'Nama lengkap, email, dan kata sandi wajib diisi.'
    });
  }

  try {
    const existingUser = await pool.query(
      'SELECT user_id FROM users WHERE email = $1',
      [email.trim().toLowerCase()]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'Email sudah terdaftar.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const assignedRole = role === 'ADMIN' ? 'ADMIN' : 'INVESTOR';

    const newUser = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING user_id, full_name, email, role, created_at`,
      [full_name.trim(), email.trim().toLowerCase(), passwordHash, assignedRole]
    );

    return res.status(201).json({
      status: 'success',
      message: 'Registrasi akun berhasil.',
      data: newUser.rows[0]
    });
  } catch (error) {
    return res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan pada server.',
      detail: error.message
    });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      status: 'error',
      message: 'Email dan kata sandi wajib diisi.'
    });
  }

  try {
    const result = await pool.query(
      'SELECT user_id, full_name, email, password_hash, role FROM users WHERE email = $1',
      [email.trim().toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        status: 'error',
        message: 'Email atau kata sandi salah.'
      });
    }

    const user = result.rows[0];
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(401).json({
        status: 'error',
        message: 'Email atau kata sandi salah.'
      });
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    const refreshTokenHash = hashToken(refreshToken);

    await pool.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '7 days')`,
      [user.user_id, refreshTokenHash]
    );

    return res.status(200).json({
      status: 'success',
      message: 'Login berhasil.',
      token: accessToken,
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    return res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan pada server.',
      detail: error.message
    });
  }
};

// POST /api/auth/refresh
exports.refresh = async (req, res) => {
  const { refresh_token } = req.body;

  if (!refresh_token) {
    return res.status(400).json({
      status: 'error',
      message: 'Refresh token wajib disertakan.'
    });
  }

  try {
    const decoded = jwt.verify(refresh_token, getRefreshSecret());
    const tokenHash = hashToken(refresh_token);

    const tokenRecord = await pool.query(
      `SELECT token_id FROM refresh_tokens
       WHERE user_id = $1 AND token_hash = $2 AND revoked_at IS NULL AND expires_at > NOW()`,
      [decoded.user_id, tokenHash]
    );

    if (tokenRecord.rows.length === 0) {
      return res.status(401).json({
        status: 'error',
        message: 'Refresh token tidak valid atau sudah dicabut.'
      });
    }

    const userResult = await pool.query(
      'SELECT user_id, email, role FROM users WHERE user_id = $1',
      [decoded.user_id]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Pengguna tidak ditemukan.'
      });
    }

    const newAccessToken = generateAccessToken(userResult.rows[0]);

    return res.status(200).json({
      status: 'success',
      message: 'Access token berhasil diperbarui.',
      token: newAccessToken,
      access_token: newAccessToken
    });
  } catch (error) {
    return res.status(401).json({
      status: 'error',
      message: 'Refresh token kedaluwarsa atau tidak valid.'
    });
  }
};

// POST /api/auth/logout
exports.logout = async (req, res) => {
  const { refresh_token } = req.body;

  try {
    if (refresh_token) {
      const tokenHash = hashToken(refresh_token);
      await pool.query(
        'UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL',
        [tokenHash]
      );
    }

    return res.status(200).json({
      status: 'success',
      message: 'Logout berhasil.'
    });
  } catch (error) {
    return res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan saat logout.',
      detail: error.message
    });
  }
};

// GET /api/auth/me
exports.getProfile = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT user_id, full_name, email, role, created_at FROM users WHERE user_id = $1',
      [req.user.user_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Pengguna tidak ditemukan.'
      });
    }

    return res.status(200).json({
      status: 'success',
      data: result.rows[0]
    });
  } catch (error) {
    return res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan pada server.',
      detail: error.message
    });
  }
};