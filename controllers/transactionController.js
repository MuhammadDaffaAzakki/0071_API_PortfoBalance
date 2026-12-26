const transactionService = require('../services/transactionService');

const getUserIdFromReq = (req) => req.user.user_id || req.user.id;

const sendError = (res, err, fallbackMessage = 'Terjadi kesalahan pada server.') => {
  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    status: 'error',
    message: statusCode >= 500 ? fallbackMessage : (err.message || fallbackMessage)
  });
};

const getTransactions = async (req, res) => {
  try {
    const userId = getUserIdFromReq(req);
    const { q, type, wallet_id, asset_id } = req.query;

    const transactions = await transactionService.getTransactions(userId, {
      searchQuery: q,
      transactionType: type,
      walletId: wallet_id,
      assetId: asset_id
    });

    return res.status(200).json({
      status: 'success',
      message: 'Daftar riwayat transaksi berhasil dimuat.',
      data: transactions
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const getHoldings = async (req, res) => {
  try {
    const userId = getUserIdFromReq(req);
    const holdings = await transactionService.getPortfolioHoldings(userId);

    return res.status(200).json({
      status: 'success',
      message: 'Daftar kepemilikan aset portofolio berhasil dimuat.',
      data: holdings
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const getTransactionById = async (req, res) => {
  try {
    const userId = getUserIdFromReq(req);
    const transaction = await transactionService.getTransactionById(req.params.id, userId);

    return res.status(200).json({
      status: 'success',
      message: 'Detail transaksi berhasil dimuat.',
      data: transaction
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const createTransaction = async (req, res) => {
  try {
    const userId = getUserIdFromReq(req);
    const {
      wallet_id,
      asset_id,
      transaction_type,
      units,
      price_per_unit,
      fee,
      total_amount,
      transaction_date,
      notes
    } = req.body && typeof req.body === 'object' ? req.body : {};

    const created = await transactionService.createTransaction(userId, {
      walletId: wallet_id,
      assetId: asset_id,
      transactionType: transaction_type,
      units,
      pricePerUnit: price_per_unit,
      fee,
      totalAmount: total_amount,
      transactionDate: transaction_date,
      notes
    });

    return res.status(201).json({
      status: 'success',
      message: 'Transaksi investasi berhasil dicatat dan saldo dompet diperbarui.',
      data: created
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const updateTransaction = async (req, res) => {
  try {
    const userId = getUserIdFromReq(req);
    const {
      wallet_id,
      asset_id,
      transaction_type,
      units,
      price_per_unit,
      fee,
      total_amount,
      transaction_date,
      notes
    } = req.body && typeof req.body === 'object' ? req.body : {};

    const updated = await transactionService.updateTransaction(req.params.id, userId, {
      walletId: wallet_id,
      assetId: asset_id,
      transactionType: transaction_type,
      units,
      pricePerUnit: price_per_unit,
      fee,
      totalAmount: total_amount,
      transactionDate: transaction_date,
      notes
    });

    return res.status(200).json({
      status: 'success',
      message: 'Transaksi investasi berhasil diperbarui.',
      data: updated
    });
  } catch (err) {
    return sendError(res, err);
  }
};

const deleteTransaction = async (req, res) => {
  try {
    const userId = getUserIdFromReq(req);
    await transactionService.deleteTransaction(req.params.id, userId);

    return res.status(200).json({
      status: 'success',
      message: 'Transaksi investasi berhasil dihapus dan saldo dompet disesuaikan.'
    });
  } catch (err) {
    return sendError(res, err);
  }
};

module.exports = {
  getTransactions,
  getHoldings,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction
};
