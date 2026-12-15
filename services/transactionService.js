const transactionRepository = require('../repositories/transactionRepository');
const walletRepository = require('../repositories/walletRepository');
const assetRepository = require('../repositories/assetRepository');

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const computeBalanceDelta = (transactionType, totalAmount) => {
  if (transactionType === 'BUY') {
    return -Number(totalAmount);
  }
  return Number(totalAmount); // SELL & DIVIDEND menambah saldo kas dompet
};

const getTransactions = async (userId, filters) => {
  const parsedWalletId = filters.walletId ? parseInt(filters.walletId, 10) : null;
  const parsedAssetId = filters.assetId ? parseInt(filters.assetId, 10) : null;

  return await transactionRepository.findAllByUser(userId, {
    searchQuery: filters.searchQuery,
    transactionType: filters.transactionType,
    walletId: Number.isNaN(parsedWalletId) ? null : parsedWalletId,
    assetId: Number.isNaN(parsedAssetId) ? null : parsedAssetId
  });
};

const getTransactionById = async (transactionId, userId) => {
  const tx = await transactionRepository.findByIdAndUser(transactionId, userId);
  if (!tx) {
    throw createHttpError(404, 'Data transaksi tidak ditemukan.');
  }
  return tx;
};

const getPortfolioHoldings = async (userId) => {
  const rows = await transactionRepository.getHoldingsByUser(userId);
  return rows.map((row) => {
    const totalUnits = parseFloat(row.total_units) || 0;
    const totalBuyCost = parseFloat(row.total_buy_cost) || 0;
    const totalBuyUnits = parseFloat(row.total_buy_units) || 0;
    const currentPrice = parseFloat(row.current_price) || 0;
    const avgBuyPrice = totalBuyUnits > 0 ? totalBuyCost / totalBuyUnits : 0;
    const hasMarketPrice = currentPrice > 0;
    const valuationPrice = hasMarketPrice ? currentPrice : avgBuyPrice;
    const marketValue = totalUnits * valuationPrice;

    return {
      ...row,
      total_units: totalUnits,
      average_buy_price: Number(avgBuyPrice.toFixed(2)),
      market_value: Number(marketValue.toFixed(2)),
      has_market_price: hasMarketPrice
    };
  });
};

const validateAndPrepareTransaction = async (userId, payload, existingTx = null) => {
  const walletId = parseInt(payload.walletId, 10);
  const assetId = parseInt(payload.assetId, 10);

  if (Number.isNaN(walletId)) {
    throw createHttpError(400, 'Dompet sekuritas wajib dipilih.');
  }
  if (Number.isNaN(assetId)) {
    throw createHttpError(400, 'Aset investasi wajib dipilih.');
  }

  const wallet = await walletRepository.findByIdAndUser(walletId, userId);
  if (!wallet) {
    throw createHttpError(404, 'Dompet sekuritas tidak ditemukan.');
  }

  const asset = await assetRepository.findAssetById(assetId, {
    userId,
    role: 'INVESTOR'
  });
  if (!asset) {
    throw createHttpError(404, 'Master aset tidak ditemukan.');
  }

  if (wallet.currency !== asset.currency) {
    throw createHttpError(
      400,
      `Mata uang dompet (${wallet.currency}) harus sama dengan mata uang aset (${asset.currency}).`
    );
  }

  const txType = payload.transactionType ? String(payload.transactionType).trim().toUpperCase() : '';
  if (!['BUY', 'SELL', 'DIVIDEND'].includes(txType)) {
    throw createHttpError(400, 'Jenis transaksi harus BUY, SELL, atau DIVIDEND.');
  }

  const parsedUnits = payload.units !== undefined && payload.units !== null ? Number(payload.units) : 0;
  const parsedPrice = payload.pricePerUnit !== undefined && payload.pricePerUnit !== null ? Number(payload.pricePerUnit) : 0;
  const parsedFee = payload.fee !== undefined && payload.fee !== null ? Number(payload.fee) : 0;

  if (Number.isNaN(parsedUnits) || parsedUnits < 0) {
    throw createHttpError(400, 'Jumlah unit tidak boleh negatif.');
  }
  if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
    throw createHttpError(400, 'Harga per unit tidak boleh negatif.');
  }
  if (Number.isNaN(parsedFee) || parsedFee < 0) {
    throw createHttpError(400, 'Biaya transaksi tidak boleh negatif.');
  }

  let totalAmount = 0;

  if (txType === 'BUY' || txType === 'SELL') {
    if (parsedUnits <= 0) {
      throw createHttpError(400, 'Jumlah unit wajib lebih besar dari 0 untuk transaksi beli/jual.');
    }
    if (parsedPrice <= 0) {
      throw createHttpError(400, 'Harga per unit wajib lebih besar dari 0 untuk transaksi beli/jual.');
    }
    const gross = parsedUnits * parsedPrice;
    totalAmount = txType === 'BUY' ? gross + parsedFee : gross - parsedFee;
    if (totalAmount <= 0) {
      throw createHttpError(400, 'Total nilai transaksi bersih harus lebih besar dari 0.');
    }
  } else {
    // DIVIDEND: bisa diisi via total_amount langsung atau units * price_per_unit
    const rawDividend =
      payload.totalAmount !== undefined && payload.totalAmount !== null && Number(payload.totalAmount) > 0
        ? Number(payload.totalAmount)
        : parsedUnits * parsedPrice;

    totalAmount = rawDividend - parsedFee;
    if (Number.isNaN(totalAmount) || totalAmount <= 0) {
      throw createHttpError(400, 'Nominal dividen bersih wajib lebih besar dari 0.');
    }
  }

  totalAmount = Number(totalAmount.toFixed(2));
  const newBalanceDelta = computeBalanceDelta(txType, totalAmount);

  // Hitung saldo efektif dompet jika sedang mengedit transaksi pada dompet yang sama
  let effectiveWalletBalance = parseFloat(wallet.balance) || 0;
  if (existingTx && existingTx.wallet_id === walletId) {
    const oldDelta = computeBalanceDelta(existingTx.transaction_type, existingTx.total_amount);
    effectiveWalletBalance -= oldDelta;
  }

  if (effectiveWalletBalance + newBalanceDelta < 0) {
    throw createHttpError(400, 'Saldo kas dompet tidak mencukupi untuk menyelesaikan transaksi ini.');
  }

  // Validasi kecukupan unit jika transaksi SELL
  if (txType === 'SELL') {
    const heldUnits = await transactionRepository.getNetUnitsByUserAndAsset(
      userId,
      assetId,
      existingTx ? existingTx.transaction_id : null
    );
    if (parsedUnits > heldUnits) {
      throw createHttpError(
        400,
        `Jumlah unit jual (${parsedUnits}) melebihi kepemilikan aset saat ini (${heldUnits}).`
      );
    }
  }

  const cleanDate = payload.transactionDate
    ? String(payload.transactionDate).trim()
    : new Date().toISOString().slice(0, 10);

  return {
    walletId,
    assetId,
    transactionType: txType,
    units: parsedUnits,
    pricePerUnit: parsedPrice,
    fee: parsedFee,
    totalAmount,
    newBalanceDelta,
    transactionDate: cleanDate,
    notes: payload.notes ? String(payload.notes).trim() : null
  };
};

const createTransaction = async (userId, payload) => {
  const prepared = await validateAndPrepareTransaction(userId, payload, null);

  return await transactionRepository.createWithBalanceUpdate({
    userId,
    walletId: prepared.walletId,
    assetId: prepared.assetId,
    transactionType: prepared.transactionType,
    units: prepared.units,
    pricePerUnit: prepared.pricePerUnit,
    fee: prepared.fee,
    totalAmount: prepared.totalAmount,
    balanceDelta: prepared.newBalanceDelta,
    transactionDate: prepared.transactionDate,
    notes: prepared.notes
  });
};

const updateTransaction = async (transactionId, userId, payload) => {
  const existingTx = await transactionRepository.findByIdAndUser(transactionId, userId);
  if (!existingTx) {
    throw createHttpError(404, 'Data transaksi tidak ditemukan.');
  }

  const prepared = await validateAndPrepareTransaction(userId, payload, existingTx);
  const oldBalanceDelta = computeBalanceDelta(existingTx.transaction_type, existingTx.total_amount);

  return await transactionRepository.updateWithBalanceUpdate(transactionId, userId, {
    oldWalletId: existingTx.wallet_id,
    oldBalanceDelta,
    walletId: prepared.walletId,
    assetId: prepared.assetId,
    transactionType: prepared.transactionType,
    units: prepared.units,
    pricePerUnit: prepared.pricePerUnit,
    fee: prepared.fee,
    totalAmount: prepared.totalAmount,
    newBalanceDelta: prepared.newBalanceDelta,
    transactionDate: prepared.transactionDate,
    notes: prepared.notes
  });
};

const deleteTransaction = async (transactionId, userId) => {
  const existingTx = await transactionRepository.findByIdAndUser(transactionId, userId);
  if (!existingTx) {
    throw createHttpError(404, 'Data transaksi tidak ditemukan.');
  }

  const oldBalanceDelta = computeBalanceDelta(existingTx.transaction_type, existingTx.total_amount);

  // Jika menghapus SELL atau DIVIDEND, pastikan saldo kas dompet masih cukup untuk ditarik kembali
  const wallet = await walletRepository.findByIdAndUser(existingTx.wallet_id, userId);
  if (wallet && parseFloat(wallet.balance) - oldBalanceDelta < 0) {
    throw createHttpError(
      400,
      'Transaksi tidak dapat dihapus karena saldo kas dompet saat ini sudah terpakai untuk transaksi lain.'
    );
  }

  // Jika menghapus BUY, pastikan sisa unit aset tidak menjadi negatif setelah pembelian dibatalkan
  if (existingTx.transaction_type === 'BUY') {
    const remainingUnits = await transactionRepository.getNetUnitsByUserAndAsset(
      userId,
      existingTx.asset_id,
      transactionId
    );
    if (remainingUnits < 0) {
      throw createHttpError(
        400,
        'Transaksi pembelian tidak dapat dihapus karena sebagian unit sudah terjual.'
      );
    }
  }

  await transactionRepository.deleteWithBalanceUpdate(
    transactionId,
    userId,
    existingTx.wallet_id,
    oldBalanceDelta
  );
};

module.exports = {
  getTransactions,
  getTransactionById,
  getPortfolioHoldings,
  createTransaction,
  updateTransaction,
  deleteTransaction
};