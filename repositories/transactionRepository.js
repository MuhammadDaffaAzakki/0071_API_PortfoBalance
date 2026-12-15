const pool = require('../config/db');

const findAllByUser = async (userId, { searchQuery, transactionType, walletId, assetId }) => {
  const conditions = ['t.user_id = $1'];
  const values = [userId];
  let idx = 2;

  if (searchQuery && searchQuery.trim() !== '') {
    conditions.push(`(a.ticker ILIKE $${idx} OR a.asset_name ILIKE $${idx} OR w.wallet_name ILIKE $${idx} OR t.notes ILIKE $${idx})`);
    values.push(`%${searchQuery.trim()}%`);
    idx++;
  }

  if (transactionType && ['BUY', 'SELL', 'DIVIDEND'].includes(transactionType.toUpperCase())) {
    conditions.push(`t.transaction_type = $${idx}`);
    values.push(transactionType.toUpperCase());
    idx++;
  }

  if (walletId) {
    conditions.push(`t.wallet_id = $${idx}`);
    values.push(walletId);
    idx++;
  }

  if (assetId) {
    conditions.push(`t.asset_id = $${idx}`);
    values.push(assetId);
    idx++;
  }

  const result = await pool.query(
    `SELECT t.transaction_id, t.user_id, t.wallet_id, w.wallet_name, w.platform_name,
            t.asset_id, a.ticker, a.asset_name, a.currency, c.category_name,
            t.transaction_type, t.units, t.price_per_unit, t.fee, t.total_amount,
            t.transaction_date, t.notes, t.created_at
     FROM transactions t
     JOIN wallets w ON t.wallet_id = w.wallet_id
     JOIN master_assets a ON t.asset_id = a.asset_id
     LEFT JOIN asset_categories c ON a.category_id = c.category_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY t.transaction_date DESC, t.created_at DESC`,
    values
  );

  return result.rows;
};

const findByIdAndUser = async (transactionId, userId, client = pool) => {
  const result = await client.query(
    `SELECT t.transaction_id, t.user_id, t.wallet_id, w.wallet_name, w.platform_name,
            t.asset_id, a.ticker, a.asset_name, a.currency, c.category_name,
            t.transaction_type, t.units, t.price_per_unit, t.fee, t.total_amount,
            t.transaction_date, t.notes, t.created_at
     FROM transactions t
     JOIN wallets w ON t.wallet_id = w.wallet_id
     JOIN master_assets a ON t.asset_id = a.asset_id
     LEFT JOIN asset_categories c ON a.category_id = c.category_id
     WHERE t.transaction_id = $1 AND t.user_id = $2`,
    [transactionId, userId]
  );

  return result.rows[0] || null;
};

const getNetUnitsByUserAndAsset = async (userId, assetId, excludeTransactionId = null, client = pool) => {
  const values = [userId, assetId];
  let excludeClause = '';

  if (excludeTransactionId) {
    excludeClause = 'AND transaction_id <> $3';
    values.push(excludeTransactionId);
  }

  const result = await client.query(
    `SELECT COALESCE(SUM(
        CASE
          WHEN transaction_type = 'BUY' THEN units
          WHEN transaction_type = 'SELL' THEN -units
          ELSE 0
        END
      ), 0) AS net_units
     FROM transactions
     WHERE user_id = $1 AND asset_id = $2 ${excludeClause}`,
    values
  );

  return parseFloat(result.rows[0].net_units) || 0;
};

const getHoldingsByUser = async (userId) => {
  const result = await pool.query(
    `SELECT a.asset_id, a.ticker, a.asset_name, a.currency, a.current_price,
            c.category_id, c.category_name,
            COALESCE(SUM(
              CASE
                WHEN t.transaction_type = 'BUY' THEN t.units
                WHEN t.transaction_type = 'SELL' THEN -t.units
                ELSE 0
              END
            ), 0) AS total_units,
            COALESCE(SUM(
              CASE
                WHEN t.transaction_type = 'BUY' THEN t.total_amount
                ELSE 0
              END
            ), 0) AS total_buy_cost,
            COALESCE(SUM(
              CASE
                WHEN t.transaction_type = 'BUY' THEN t.units
                ELSE 0
              END
            ), 0) AS total_buy_units
     FROM transactions t
     JOIN master_assets a ON t.asset_id = a.asset_id
     LEFT JOIN asset_categories c ON a.category_id = c.category_id
     WHERE t.user_id = $1
     GROUP BY a.asset_id, a.ticker, a.asset_name, a.currency, a.current_price, c.category_id, c.category_name
     HAVING COALESCE(SUM(
       CASE
         WHEN t.transaction_type = 'BUY' THEN t.units
         WHEN t.transaction_type = 'SELL' THEN -t.units
         ELSE 0
       END
     ), 0) > 0
     ORDER BY a.ticker ASC`,
    [userId]
  );

  return result.rows;
};

const createWithBalanceUpdate = async ({
  userId,
  walletId,
  assetId,
  transactionType,
  units,
  pricePerUnit,
  fee,
  totalAmount,
  balanceDelta,
  transactionDate,
  notes
}) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE wallets
       SET balance = balance + $1,
           updated_at = NOW()
       WHERE wallet_id = $2 AND user_id = $3`,
      [balanceDelta, walletId, userId]
    );

    const insertRes = await client.query(
      `INSERT INTO transactions
         (user_id, wallet_id, asset_id, transaction_type, units, price_per_unit, fee, total_amount, transaction_date, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING transaction_id`,
      [userId, walletId, assetId, transactionType, units, pricePerUnit, fee, totalAmount, transactionDate, notes]
    );

    const created = await findByIdAndUser(insertRes.rows[0].transaction_id, userId, client);
    await client.query('COMMIT');
    return created;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const updateWithBalanceUpdate = async (
  transactionId,
  userId,
  {
    oldWalletId,
    oldBalanceDelta,
    walletId,
    assetId,
    transactionType,
    units,
    pricePerUnit,
    fee,
    totalAmount,
    newBalanceDelta,
    transactionDate,
    notes
  }
) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Kembalikan dampak saldo dari transaksi lama
    await client.query(
      `UPDATE wallets
       SET balance = balance - $1,
           updated_at = NOW()
       WHERE wallet_id = $2 AND user_id = $3`,
      [oldBalanceDelta, oldWalletId, userId]
    );

    // Terapkan dampak saldo dari transaksi baru
    await client.query(
      `UPDATE wallets
       SET balance = balance + $1,
           updated_at = NOW()
       WHERE wallet_id = $2 AND user_id = $3`,
      [newBalanceDelta, walletId, userId]
    );

    await client.query(
      `UPDATE transactions
       SET wallet_id = $1,
           asset_id = $2,
           transaction_type = $3,
           units = $4,
           price_per_unit = $5,
           fee = $6,
           total_amount = $7,
           transaction_date = $8,
           notes = $9
       WHERE transaction_id = $10 AND user_id = $11`,
      [walletId, assetId, transactionType, units, pricePerUnit, fee, totalAmount, transactionDate, notes, transactionId, userId]
    );

    const updated = await findByIdAndUser(transactionId, userId, client);
    await client.query('COMMIT');
    return updated;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const deleteWithBalanceUpdate = async (transactionId, userId, walletId, oldBalanceDelta) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE wallets
       SET balance = balance - $1,
           updated_at = NOW()
       WHERE wallet_id = $2 AND user_id = $3`,
      [oldBalanceDelta, walletId, userId]
    );

    await client.query(
      'DELETE FROM transactions WHERE transaction_id = $1 AND user_id = $2',
      [transactionId, userId]
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

module.exports = {
  findAllByUser,
  findByIdAndUser,
  getNetUnitsByUserAndAsset,
  getHoldingsByUser,
  createWithBalanceUpdate,
  updateWithBalanceUpdate,
  deleteWithBalanceUpdate
};