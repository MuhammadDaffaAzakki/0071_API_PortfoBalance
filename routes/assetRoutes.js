const express = require('express');
const router = express.Router();
const assetController = require('../controllers/assetController');
const { verifyToken, requireAdmin } = require('../middleware/authMiddleware');

// Endpoint Kategori Aset (Semua pengguna login bisa baca; hanya ADMIN yang bisa kelola)
router.get('/asset-categories', verifyToken, assetController.getCategories);
router.post('/asset-categories', verifyToken, requireAdmin, assetController.createCategory);
router.put('/asset-categories/:id', verifyToken, requireAdmin, assetController.updateCategory);
router.delete('/asset-categories/:id', verifyToken, requireAdmin, assetController.deleteCategory);

// Endpoint Master Aset (Semua pengguna login bisa baca; hanya ADMIN yang bisa kelola)
router.get('/master-assets', verifyToken, assetController.getAssets);
router.get('/master-assets/:id', verifyToken, assetController.getAssetById);
router.post('/master-assets', verifyToken, requireAdmin, assetController.createAsset);
router.put('/master-assets/:id', verifyToken, requireAdmin, assetController.updateAsset);
router.delete('/master-assets/:id', verifyToken, requireAdmin, assetController.deleteAsset);

module.exports = router;