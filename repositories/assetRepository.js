const pool = require('../config/db');

// ==================== KATEGORI ASET ====================

const findAllCategories = async (searchQuery) => {
  if (searchQuery && searchQuery.trim() !== '') {
    const result = await pool.query(
      `SELECT category_id, category_name, description, created_at
       FROM asset_categories
       WHERE category_name ILIKE $1 OR description ILIKE $1
       ORDER BY category_name ASC`,
      [`%${searchQuery.trim()}%`]
    );
    return result.rows;
  }

  const result = await pool.query(
    `SELECT category_id, category_name, description, created_at
     FROM asset_categories
     ORDER BY category_name ASC`
  );
  return result.rows;
};

const findCategoryById = async (categoryId) => {
  const result = await pool.query(
    `SELECT category_id, category_name, description, created_at
     FROM asset_categories
     WHERE category_id = $1`,
    [categoryId]
  );
  return result.rows[0] || null;
};

const createCategory = async ({ categoryName, description }) => {
  const result = await pool.query(
    `INSERT INTO asset_categories (category_name, description)
     VALUES ($1, $2)
     RETURNING category_id, category_name, description, created_at`,
    [categoryName, description || null]
  );
  return result.rows[0];
};

const updateCategory = async (categoryId, { categoryName, description }) => {
  const result = await pool.query(
    `UPDATE asset_categories
     SET category_name = $1,
         description = $2
     WHERE category_id = $3
     RETURNING category_id, category_name, description, created_at`,
    [categoryName, description || null, categoryId]
  );
  return result.rows[0] || null;
};

const deleteCategory = async (categoryId) => {
  const result = await pool.query(
    'DELETE FROM asset_categories WHERE category_id = $1 RETURNING category_id',
    [categoryId]
  );
  return result.rows.length > 0;
};

const hasAssetsInCategory = async (categoryId) => {
  const result = await pool.query(
    'SELECT asset_id FROM master_assets WHERE category_id = $1 LIMIT 1',
    [categoryId]
  );
  return result.rows.length > 0;
};

// ==================== MASTER ASET ====================

const findAllAssets = async ({ searchQuery, categoryId, currency }) => {
  const conditions = [];
  const values = [];
  let idx = 1;

  if (searchQuery && searchQuery.trim() !== '') {
    conditions.push(`(a.ticker ILIKE $${idx} OR a.asset_name ILIKE $${idx})`);
    values.push(`%${searchQuery.trim()}%`);
    idx++;
  }

  if (categoryId) {
    conditions.push(`a.category_id = $${idx}`);
    values.push(categoryId);
    idx++;
  }

  if (currency && (currency.toUpperCase() === 'IDR' || currency.toUpperCase() === 'USD')) {
    conditions.push(`a.currency = $${idx}`);
    values.push(currency.toUpperCase());
    idx++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query(
    `SELECT a.asset_id, a.category_id, c.category_name, a.ticker, a.asset_name,
            a.currency, a.current_price, a.is_active, a.created_at, a.updated_at
     FROM master_assets a
     LEFT JOIN asset_categories c ON a.category_id = c.category_id
     ${whereClause}
     ORDER BY a.ticker ASC`,
    values
  );
  return result.rows;
};

const findAssetById = async (assetId) => {
  const result = await pool.query(
    `SELECT a.asset_id, a.category_id, c.category_name, a.ticker, a.asset_name,
            a.currency, a.current_price, a.is_active, a.created_at, a.updated_at
     FROM master_assets a
     LEFT JOIN asset_categories c ON a.category_id = c.category_id
     WHERE a.asset_id = $1`,
    [assetId]
  );
  return result.rows[0] || null;
};

const createAsset = async ({ categoryId, ticker, assetName, currency, currentPrice, isActive }) => {
  const result = await pool.query(
    `INSERT INTO master_assets (category_id, ticker, asset_name, currency, current_price, is_active)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING asset_id`,
    [categoryId, ticker.toUpperCase(), assetName, currency.toUpperCase(), currentPrice, isActive ?? true]
  );
  return findAssetById(result.rows[0].asset_id);
};

const updateAsset = async (assetId, { categoryId, ticker, assetName, currency, currentPrice, isActive }) => {
  const result = await pool.query(
    `UPDATE master_assets
     SET category_id = $1,
         ticker = $2,
         asset_name = $3,
         currency = $4,
         current_price = $5,
         is_active = $6,
         updated_at = NOW()
     WHERE asset_id = $7
     RETURNING asset_id`,
    [categoryId, ticker.toUpperCase(), assetName, currency.toUpperCase(), currentPrice, isActive ?? true, assetId]
  );
  if (result.rows.length === 0) return null;
  return findAssetById(result.rows[0].asset_id);
};

const deleteAsset = async (assetId) => {
  const result = await pool.query(
    'DELETE FROM master_assets WHERE asset_id = $1 RETURNING asset_id',
    [assetId]
  );
  return result.rows.length > 0;
};

const hasTransactionsForAsset = async (assetId) => {
  const result = await pool.query(
    'SELECT transaction_id FROM transactions WHERE asset_id = $1 LIMIT 1',
    [assetId]
  );
  return result.rows.length > 0;
};

module.exports = {
  findAllCategories,
  findCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  hasAssetsInCategory,
  findAllAssets,
  findAssetById,
  createAsset,
  updateAsset,
  deleteAsset,
  hasTransactionsForAsset
};