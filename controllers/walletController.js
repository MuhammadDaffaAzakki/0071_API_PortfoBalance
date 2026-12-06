const walletService = require('../services/walletService');

// GET /api/wallets?q=&currency=
exports.getAllWallets = async (req, res) => {
  try {
    const wallets = await walletService.listWallets(
      req.user.user_id,
      req.query.q,
      req.query.currency
    );
    return res.status(200).json({
      status: 'success',
      count: wallets.length,
      data: wallets
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Gagal memuat daftar dompet sekuritas.'
    });
  }
};

// GET /api/wallets/:id
exports.getWalletById = async (req, res) => {
  try {
    const wallet = await walletService.getWalletDetail(req.user.user_id, req.params.id);
    return res.status(200).json({
      status: 'success',
      data: wallet
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Gagal mengambil detail dompet.'
    });
  }
};

// POST /api/wallets
exports.createWallet = async (req, res) => {
  try {
    const newWallet = await walletService.createNewWallet(req.user.user_id, req.body);
    return res.status(201).json({
      status: 'success',
      message: 'Dompet sekuritas berhasil ditambahkan.',
      data: newWallet
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Gagal menambahkan dompet sekuritas.'
    });
  }
};

// PUT /api/wallets/:id
exports.updateWallet = async (req, res) => {
  try {
    const updatedWallet = await walletService.updateExistingWallet(
      req.user.user_id,
      req.params.id,
      req.body
    );
    return res.status(200).json({
      status: 'success',
      message: 'Data dompet berhasil diperbarui.',
      data: updatedWallet
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Gagal memperbarui data dompet.'
    });
  }
};

// DELETE /api/wallets/:id
exports.deleteWallet = async (req, res) => {
  try {
    await walletService.removeWallet(req.user.user_id, req.params.id);
    return res.status(200).json({
      status: 'success',
      message: 'Dompet sekuritas berhasil dihapus.'
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Gagal menghapus dompet sekuritas.'
    });
  }
};