const pool = require('../config/db');

const findAllByUser = async (userId, searchQuery, currency) => {
  const conditions = ['user_id = $1'];
  const values = [userId];
  let paramIndex = 2;

  if (searchQuery && searchQuery.trim() !== '') {
    conditions.push(`(wallet_name ILIKE $${paramIndex} OR platform_name ILIKE $${paramIndex})`);
    values.push(`%${searchQuery.trim()}%`);
    paramIndex++;
  }

  if (currency && (currency.toUpperCase() === 'IDR' || currency.toUpperCase() === 'USD')) {
    conditions.push(`currency = $${paramIndex}`);
    values.push(currency.toUpperCase());
    paramIndex++;
  }

  const query = `
    SELECT wallet_id, user_id, wallet_name, platform_name, currency, balance, notes, created_at, updated_at
    FROM wallets
    WHERE ${conditions.join(' AND ')}
    ORDER BY created_at DESC
  `;

  const result = await pool.query(query, values);
  return result.rows;
};

const findByIdAndUser = async (walletId, userId) => {
  const result = await pool.query(
    `SELECT wallet_id, user_id, wallet_name, platform_name, currency, balance, notes, created_at, updated_at
     FROM wallets
     WHERE wallet_id = $1 AND user_id = $2`,
    [walletId, userId]
  );
  return result.rows[0] || null;
};

const create = async ({ userId, walletName, platformName, currency, balance, notes }) => {
  const result = await pool.query(
    `INSERT INTO wallets (user_id, wallet_name, platform_name, currency, balance, notes)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING wallet_id, user_id, wallet_name, platform_name, currency, balance, notes, created_at, updated_at`,
    [userId, walletName, platformName, currency, balance, notes]
  );
  return result.rows[0];
};

const update = async (walletId, userId, { walletName, platformName, currency, balance, notes }) => {
  const result = await pool.query(
    `UPDATE wallets
     SET wallet_name = $1,
         platform_name = $2,
         currency = $3,
         balance = $4,
         notes = $5,
         updated_at = NOW()
     WHERE wallet_id = $6 AND user_id = $7
     RETURNING wallet_id, user_id, wallet_name, platform_name, currency, balance, notes, created_at, updated_at`,
    [walletName, platformName, currency, balance, notes, walletId, userId]
  );
  return result.rows[0] || null;
};

const deleteByIdAndUser = async (walletId, userId) => {
  const result = await pool.query(
    'DELETE FROM wallets WHERE wallet_id = $1 AND user_id = $2 RETURNING wallet_id',
    [walletId, userId]
  );
  return result.rows.length > 0;
};

const hasTransactions = async (walletId) => {
  const result = await pool.query(
    'SELECT transaction_id FROM transactions WHERE wallet_id = $1 LIMIT 1',
    [walletId]
  );
  return result.rows.length > 0;
};

module.exports = {
  findAllByUser,
  findByIdAndUser,
  create,
  update,
  deleteByIdAndUser,
  hasTransactions
};