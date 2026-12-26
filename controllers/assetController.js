const assetService = require('../services/assetService');

const getUserIdFromReq = (req) => req.user.user_id || req.user.id;

const sendError = (res, err, fallbackMessage = 'Terjadi kesalahan pada server.') => {
  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    status: 'error',
    message: statusCode >= 500 ? fallbackMessage : (err.message || fallbackMessage)
  });
};

// ==================== KATEGORI ASET ====================

const getCategories = async (req, res) => {
  try {
    const { q } = req.query;
    const categories = await assetService.getCategories(q);
    return res.status(200).json({
      status: 'success',
      message: 'Daftar kategori aset berhasil dimuat.',
      data: categories
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const getCategoryById = async (req, res) => {
  try {
    const category = await assetService.getCategoryById(req.params.id);
    return res.status(200).json({
      status: 'success',
      message: 'Detail kategori aset berhasil dimuat.',
      data: category
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const createCategory = async (req, res) => {
  try {
    const { category_name, description } = req.body && typeof req.body === 'object' ? req.body : {};
    const category = await assetService.createCategory({
      categoryName: category_name,
      description,
      role: req.user?.role
    });
    return res.status(201).json({
      status: 'success',
      message: 'Kategori aset berhasil ditambahkan.',
      data: category
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const updateCategory = async (req, res) => {
  try {
    const { category_name, description } = req.body && typeof req.body === 'object' ? req.body : {};
    const updated = await assetService.updateCategory(req.params.id, {
      categoryName: category_name,
      description,
      role: req.user?.role
    });
    return res.status(200).json({
      status: 'success',
      message: 'Kategori aset berhasil diperbarui.',
      data: updated
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const patchCategory = async (req, res) => {
  try {
    const { category_name, description } = req.body && typeof req.body === 'object' ? req.body : {};
    const updated = await assetService.updateCategory(req.params.id, {
      categoryName: category_name,
      description,
      role: req.user?.role,
      isPartial: true
    });
    return res.status(200).json({
      status: 'success',
      message: 'Kategori aset berhasil diperbarui.',
      data: updated
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const deleteCategory = async (req, res) => {
  try {
    await assetService.deleteCategory(req.params.id, { role: req.user?.role });
    return res.status(200).json({
      status: 'success',
      message: 'Kategori aset berhasil dihapus.'
    });
  } catch (err) {
    return sendError(res, err);
  }
};

// ==================== MASTER ASET ====================

const getAssets = async (req, res) => {
  try {
    const { q, category_id, currency } = req.query;
    const assets = await assetService.getAssets({
      searchQuery: q,
      categoryId: category_id,
      currency,
      userId: getUserIdFromReq(req),
      role: req.user.role
    });
    return res.status(200).json({
      status: 'success',
      message: 'Daftar master aset berhasil dimuat.',
      data: assets
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const getAssetById = async (req, res) => {
  try {
    const asset = await assetService.getAssetById(req.params.id, {
      userId: getUserIdFromReq(req),
      role: req.user.role
    });
    return res.status(200).json({
      status: 'success',
      message: 'Detail master aset berhasil dimuat.',
      data: asset
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const createAsset = async (req, res) => {
  try {
    const { category_id, ticker, asset_name, currency, current_price, is_active } =
      req.body && typeof req.body === 'object' ? req.body : {};
    const asset = await assetService.createAsset({
      categoryId: category_id,
      ticker,
      assetName: asset_name,
      currency,
      currentPrice: current_price,
      isActive: is_active,
      userId: getUserIdFromReq(req),
      role: req.user.role
    });
    return res.status(201).json({
      status: 'success',
      message: 'Master aset berhasil ditambahkan.',
      data: asset
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const updateAsset = async (req, res) => {
  try {
    const { category_id, ticker, asset_name, currency, current_price, is_active } =
      req.body && typeof req.body === 'object' ? req.body : {};
    const updated = await assetService.updateAsset(req.params.id, {
      categoryId: category_id,
      ticker,
      assetName: asset_name,
      currency,
      currentPrice: current_price,
      isActive: is_active
    }, {
      userId: getUserIdFromReq(req),
      role: req.user.role
    });
    return res.status(200).json({
      status: 'success',
      message: 'Data master aset berhasil diperbarui.',
      data: updated
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const patchAsset = async (req, res) => {
  try {
    const { category_id, ticker, asset_name, currency, current_price, is_active } =
      req.body && typeof req.body === 'object' ? req.body : {};
    const updated = await assetService.updateAsset(req.params.id, {
      categoryId: category_id,
      ticker,
      assetName: asset_name,
      currency,
      currentPrice: current_price,
      isActive: is_active
    }, {
      userId: getUserIdFromReq(req),
      role: req.user.role,
      isPartial: true
    });
    return res.status(200).json({
      status: 'success',
      message: 'Data master aset berhasil diperbarui.',
      data: updated
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const deleteAsset = async (req, res) => {
  try {
    await assetService.deleteAsset(req.params.id, {
      userId: getUserIdFromReq(req),
      role: req.user.role
    });
    return res.status(200).json({
      status: 'success',
      message: 'Master aset berhasil dihapus.'
    });
  } catch (err) {
    return sendError(res, err);
  }
};

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  patchCategory,
  deleteCategory,
  getAssets,
  getAssetById,
  createAsset,
  updateAsset,
  patchAsset,
  deleteAsset
};
