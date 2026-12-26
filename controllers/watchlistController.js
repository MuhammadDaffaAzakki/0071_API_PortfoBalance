const watchlistService = require('../services/watchlistService');

const getUserIdFromReq = (req) => req.user.user_id || req.user.id;

const sendError = (res, err, fallbackMessage) => {
  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    status: 'error',
    message: statusCode >= 500 ? fallbackMessage : (err.message || fallbackMessage)
  });
};

const getWatchlists = async (req, res) => {
  try {
    const userId = getUserIdFromReq(req);
    const items = await watchlistService.getWatchlists(userId, req.query.q);

    return res.status(200).json({
      status: 'success',
      message: 'Daftar watchlist berhasil dimuat.',
      data: items
    });
  } catch (err) {
    return sendError(res, err, 'Gagal memuat daftar watchlist.');
  }
};

const addWatchlist = async (req, res) => {
  try {
    const userId = getUserIdFromReq(req);
    const created = await watchlistService.addWatchlist(userId, req.body);

    return res.status(201).json({
      status: 'success',
      message: 'Aset berhasil ditambahkan ke watchlist.',
      data: created
    });
  } catch (err) {
    return sendError(res, err, 'Gagal menambahkan aset ke watchlist.');
  }
};

const updateWatchlist = async (req, res) => {
  try {
    const userId = getUserIdFromReq(req);
    const updated = await watchlistService.updateWatchlist(req.params.id, userId, req.body);

    return res.status(200).json({
      status: 'success',
      message: 'Item watchlist berhasil diperbarui.',
      data: updated
    });
  } catch (err) {
    return sendError(res, err, 'Gagal memperbarui item watchlist.');
  }
};

const deleteWatchlist = async (req, res) => {
  try {
    const userId = getUserIdFromReq(req);
    await watchlistService.deleteWatchlist(req.params.id, userId);

    return res.status(200).json({
      status: 'success',
      message: 'Item watchlist berhasil dihapus.'
    });
  } catch (err) {
    return sendError(res, err, 'Gagal menghapus item watchlist.');
  }
};

module.exports = {
  getWatchlists,
  addWatchlist,
  updateWatchlist,
  deleteWatchlist
};
