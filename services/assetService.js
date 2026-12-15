const assetRepository = require('../repositories/assetRepository');

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// ==================== KATEGORI ASET ====================

const getCategories = async (searchQuery) => {
  return await assetRepository.findAllCategories(searchQuery);
};

const getCategoryById = async (categoryId) => {
  const category = await assetRepository.findCategoryById(categoryId);
  if (!category) {
    throw createHttpError(404, 'Kategori aset tidak ditemukan.');
  }
  return category;
};

const createCategory = async ({ categoryName, description }) => {
  const cleanName = categoryName ? String(categoryName).trim() : '';
  if (!cleanName) {
    throw createHttpError(400, 'Nama kategori aset wajib diisi.');
  }
  if (cleanName.length > 100) {
    throw createHttpError(400, 'Nama kategori aset maksimal 100 karakter.');
  }

  try {
    return await assetRepository.createCategory({
      categoryName: cleanName,
      description: description ? String(description).trim() : null
    });
  } catch (err) {
    if (err.code === '23505') {
      throw createHttpError(409, 'Nama kategori aset sudah terdaftar.');
    }
    throw err;
  }
};

const updateCategory = async (categoryId, { categoryName, description }) => {
  const existing = await assetRepository.findCategoryById(categoryId);
  if (!existing) {
    throw createHttpError(404, 'Kategori aset tidak ditemukan.');
  }

  const cleanName = categoryName ? String(categoryName).trim() : '';
  if (!cleanName) {
    throw createHttpError(400, 'Nama kategori aset wajib diisi.');
  }
  if (cleanName.length > 100) {
    throw createHttpError(400, 'Nama kategori aset maksimal 100 karakter.');
  }

  try {
    return await assetRepository.updateCategory(categoryId, {
      categoryName: cleanName,
      description: description ? String(description).trim() : null
    });
  } catch (err) {
    if (err.code === '23505') {
      throw createHttpError(409, 'Nama kategori aset sudah digunakan.');
    }
    throw err;
  }
};

const deleteCategory = async (categoryId) => {
  const existing = await assetRepository.findCategoryById(categoryId);
  if (!existing) {
    throw createHttpError(404, 'Kategori aset tidak ditemukan.');
  }

  const inUse = await assetRepository.hasAssetsInCategory(categoryId);
  if (inUse) {
    throw createHttpError(400, 'Kategori tidak dapat dihapus karena masih digunakan oleh master aset.');
  }

  await assetRepository.deleteCategory(categoryId);
};

// ==================== MASTER ASET ====================

const validateRole = (role, userId) => {
  if (role !== 'ADMIN' && role !== 'INVESTOR') {
    throw createHttpError(403, 'Akses ditolak. Hanya ADMIN atau INVESTOR yang dapat mengakses master aset.');
  }
  if (role === 'INVESTOR' && (userId === undefined || userId === null || userId === '')) {
    throw createHttpError(403, 'Akses ditolak. Identitas investor tidak valid.');
  }
};

const validateAssetOwnership = (asset, userId, role) => {
  validateRole(role, userId);
  if (role === 'ADMIN' && asset.created_by !== null) {
    throw createHttpError(403, 'Administrator hanya dapat mengubah atau menghapus aset katalog global.');
  }
  if (role === 'INVESTOR' && asset.created_by !== userId) {
    throw createHttpError(403, 'Investor tidak memiliki akses mengubah atau menghapus aset katalog global atau aset milik investor lain.');
  }
};

const getAssets = async ({ searchQuery, categoryId, currency, userId, role }) => {
  validateRole(role, userId);
  const parsedCategoryId = categoryId ? parseInt(categoryId, 10) : null;
  return await assetRepository.findAllAssets({
    searchQuery,
    categoryId: Number.isNaN(parsedCategoryId) ? null : parsedCategoryId,
    currency,
    userId,
    role
  });
};

const getAssetById = async (assetId, { userId, role }) => {
  validateRole(role, userId);
  const asset = await assetRepository.findAssetById(assetId, { userId, role });
  if (!asset) {
    throw createHttpError(404, 'Data master aset tidak ditemukan.');
  }
  return asset;
};

const validateAssetInput = async ({ categoryId, ticker, assetName, currency, currentPrice }) => {
  const parsedCategoryId = parseInt(categoryId, 10);
  if (Number.isNaN(parsedCategoryId)) {
    throw createHttpError(400, 'Kategori aset wajib dipilih.');
  }

  const category = await assetRepository.findCategoryById(parsedCategoryId);
  if (!category) {
    throw createHttpError(404, 'Kategori aset yang dipilih tidak ditemukan.');
  }

  const cleanTicker = ticker ? String(ticker).trim().toUpperCase() : '';
  if (!cleanTicker) {
    throw createHttpError(400, 'Kode ticker aset wajib diisi.');
  }
  if (cleanTicker.length > 20) {
    throw createHttpError(400, 'Kode ticker aset maksimal 20 karakter.');
  }

  const cleanName = assetName ? String(assetName).trim() : '';
  if (!cleanName) {
    throw createHttpError(400, 'Nama aset wajib diisi.');
  }
  if (cleanName.length > 150) {
    throw createHttpError(400, 'Nama aset maksimal 150 karakter.');
  }

  const cleanCurrency = currency ? String(currency).trim().toUpperCase() : '';
  if (cleanCurrency !== 'IDR' && cleanCurrency !== 'USD') {
    throw createHttpError(400, 'Mata uang aset harus IDR atau USD.');
  }

  const parsedPrice =
    currentPrice === undefined || currentPrice === null || String(currentPrice).trim() === ''
      ? 0
      : Number(currentPrice);
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    throw createHttpError(400, 'Harga pasar aset harus berupa angka tidak negatif.');
  }

  return {
    categoryId: parsedCategoryId,
    ticker: cleanTicker,
    assetName: cleanName,
    currency: cleanCurrency,
    currentPrice: parsedPrice
  };
};

const createAsset = async (payload) => {
  validateRole(payload.role, payload.userId);
  const validated = await validateAssetInput(payload);

  try {
    const duplicate = await assetRepository.findTickerConflict(
      validated.ticker,
      payload.userId,
      payload.role
    );
    if (duplicate) {
      throw createHttpError(409, 'Kode ticker sudah terdaftar pada katalog global atau aset milik Anda.');
    }

    return await assetRepository.createAsset({
      ...validated,
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      createdBy: payload.role === 'INVESTOR' ? payload.userId : null
    });
  } catch (err) {
    if (err.statusCode) throw err;
    if (err.code === '23505') {
      throw createHttpError(409, 'Kode ticker sudah terdaftar pada katalog global atau aset milik Anda.');
    }
    throw err;
  }
};

const updateAsset = async (assetId, payload, { userId, role }) => {
  const existing = await assetRepository.findAssetById(assetId);
  if (!existing) {
    throw createHttpError(404, 'Data master aset tidak ditemukan.');
  }
  validateAssetOwnership(existing, userId, role);

  const validated = await validateAssetInput(payload);

  try {
    const duplicate = await assetRepository.findTickerConflict(
      validated.ticker,
      userId,
      role,
      assetId
    );
    if (duplicate) {
      throw createHttpError(409, 'Kode ticker sudah terdaftar pada katalog global atau aset milik Anda.');
    }

    return await assetRepository.updateAsset(assetId, {
      ...validated,
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : existing.is_active
    });
  } catch (err) {
    if (err.statusCode) throw err;
    if (err.code === '23505') {
      throw createHttpError(409, 'Kode ticker aset sudah digunakan aset lain.');
    }
    throw err;
  }
};

const deleteAsset = async (assetId, { userId, role }) => {
  const existing = await assetRepository.findAssetById(assetId);
  if (!existing) {
    throw createHttpError(404, 'Data master aset tidak ditemukan.');
  }
  validateAssetOwnership(existing, userId, role);

  const hasTransactions = await assetRepository.hasTransactionsForAsset(assetId);
  if (hasTransactions) {
    throw createHttpError(400, 'Master aset tidak dapat dihapus karena sudah memiliki riwayat transaksi.');
  }

  await assetRepository.deleteAsset(assetId);
};

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  getAssets,
  getAssetById,
  createAsset,
  updateAsset,
  deleteAsset
};