const walletRepository = require('../repositories/walletRepository');

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const listWallets = async (userId, searchQuery, currency) => {
  return await walletRepository.findAllByUser(userId, searchQuery, currency);
};

const getWalletDetail = async (userId, walletId) => {
  const wallet = await walletRepository.findByIdAndUser(walletId, userId);
  if (!wallet) {
    throw createHttpError(404, 'Dompet tidak ditemukan.');
  }
  return wallet;
};

const createNewWallet = async (userId, payload) => {
  const { wallet_name, platform_name, currency, balance, notes } = payload;

  if (!wallet_name || wallet_name.trim() === '') {
    throw createHttpError(400, 'Nama dompet wajib diisi.');
  }
  if (wallet_name.trim().length > 100) {
    throw createHttpError(400, 'Nama dompet maksimal 100 karakter.');
  }
  if (!platform_name || platform_name.trim() === '') {
    throw createHttpError(400, 'Nama platform sekuritas wajib diisi.');
  }

  const selectedCurrency = currency ? currency.toUpperCase() : 'IDR';
  if (selectedCurrency !== 'IDR' && selectedCurrency !== 'USD') {
    throw createHttpError(400, 'Mata uang hanya boleh IDR atau USD.');
  }

  const initialBalance = balance !== undefined && balance !== null ? Number(balance) : 0;
  if (Number.isNaN(initialBalance) || initialBalance < 0) {
    throw createHttpError(400, 'Saldo kas awal harus berupa angka tidak negatif.');
  }

  try {
    return await walletRepository.create({
      userId,
      walletName: wallet_name.trim(),
      platformName: platform_name.trim(),
      currency: selectedCurrency,
      balance: initialBalance,
      notes: notes ? notes.trim() : null
    });
  } catch (error) {
    if (error.code === '23505') {
      throw createHttpError(409, 'Nama dompet sudah digunakan. Gunakan nama lain.');
    }
    throw error;
  }
};

const updateExistingWallet = async (userId, walletId, payload) => {
  const { wallet_name, platform_name, currency, balance, notes } = payload;

  if (!wallet_name || wallet_name.trim() === '' || !platform_name || platform_name.trim() === '') {
    throw createHttpError(400, 'Nama dompet dan nama platform sekuritas wajib diisi.');
  }

  const parsedBalance = Number(balance);
  if (Number.isNaN(parsedBalance) || parsedBalance < 0) {
    throw createHttpError(400, 'Saldo kas harus berupa angka tidak negatif.');
  }

  const existingWallet = await walletRepository.findByIdAndUser(walletId, userId);
  if (!existingWallet) {
    throw createHttpError(404, 'Dompet tidak ditemukan.');
  }

  const nextCurrency = currency ? currency.toUpperCase() : existingWallet.currency;
  if (nextCurrency !== 'IDR' && nextCurrency !== 'USD') {
    throw createHttpError(400, 'Mata uang hanya boleh IDR atau USD.');
  }

  if (nextCurrency !== existingWallet.currency) {
    const usedInTx = await walletRepository.hasTransactions(walletId);
    if (usedInTx) {
      throw createHttpError(
        400,
        'Mata uang dompet tidak dapat diubah karena sudah memiliki riwayat transaksi.'
      );
    }
  }

  try {
    return await walletRepository.update(walletId, userId, {
      walletName: wallet_name.trim(),
      platformName: platform_name.trim(),
      currency: nextCurrency,
      balance: parsedBalance,
      notes: notes !== undefined ? (notes ? notes.trim() : null) : existingWallet.notes
    });
  } catch (error) {
    if (error.code === '23505') {
      throw createHttpError(409, 'Nama dompet sudah digunakan. Gunakan nama lain.');
    }
    throw error;
  }
};

const removeWallet = async (userId, walletId) => {
  const existingWallet = await walletRepository.findByIdAndUser(walletId, userId);
  if (!existingWallet) {
    throw createHttpError(404, 'Dompet tidak ditemukan.');
  }

  const usedInTx = await walletRepository.hasTransactions(walletId);
  if (usedInTx) {
    throw createHttpError(
      400,
      'Dompet tidak dapat dihapus karena masih memiliki riwayat transaksi.'
    );
  }

  await walletRepository.deleteByIdAndUser(walletId, userId);
};

module.exports = {
  listWallets,
  getWalletDetail,
  createNewWallet,
  updateExistingWallet,
  removeWallet
};