-- ==========================================================
-- MIGRASI MINGGU 5: KATEGORI ASET, MASTER ASET & TRANSAKSI
-- ==========================================================

-- 1. Tabel Kategori Aset (Saham, ETF, Reksa Dana, Obligasi, Kas)
CREATE TABLE IF NOT EXISTS asset_categories (
    category_id SERIAL PRIMARY KEY,
    category_name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE asset_categories
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- 2. Tabel Master Aset
CREATE TABLE IF NOT EXISTS master_assets (
    asset_id SERIAL PRIMARY KEY,
    category_id INT REFERENCES asset_categories(category_id) ON DELETE RESTRICT,
    ticker VARCHAR(20) UNIQUE NOT NULL,
    asset_name VARCHAR(150) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'IDR' CHECK (currency IN ('IDR', 'USD')),
    current_price NUMERIC(18, 2) NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE master_assets
    ADD COLUMN IF NOT EXISTS category_id INT REFERENCES asset_categories(category_id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS ticker VARCHAR(20),
    ADD COLUMN IF NOT EXISTS asset_name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'IDR',
    ADD COLUMN IF NOT EXISTS current_price NUMERIC(18, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- 3. Tabel Transaksi Investasi (BUY, SELL, DIVIDEND)
CREATE TABLE IF NOT EXISTS transactions (
    transaction_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    wallet_id INT NOT NULL REFERENCES wallets(wallet_id) ON DELETE RESTRICT,
    asset_id INT NOT NULL REFERENCES master_assets(asset_id) ON DELETE RESTRICT,
    transaction_type VARCHAR(15) NOT NULL CHECK (transaction_type IN ('BUY', 'SELL', 'DIVIDEND')),
    units NUMERIC(18, 6) NOT NULL DEFAULT 0,
    price_per_unit NUMERIC(18, 2) NOT NULL DEFAULT 0,
    fee NUMERIC(18, 2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(18, 2) NOT NULL,
    transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS transaction_type VARCHAR(15) NOT NULL DEFAULT 'BUY',
    ADD COLUMN IF NOT EXISTS units NUMERIC(18, 6) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS price_per_unit NUMERIC(18, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS fee NUMERIC(18, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
    ADD COLUMN IF NOT EXISTS notes TEXT;

-- 4. Data Awal (Seed) Kategori & Contoh Instrumen Investasi
INSERT INTO asset_categories (category_name, description) VALUES
    ('ETF Syariah Global', 'Exchange-Traded Fund berbasis indeks saham syariah global'),
    ('Reksa Dana Pasar Uang', 'Instrumen pasar uang berisiko rendah dan likuiditas tinggi'),
    ('Saham Domestik', 'Ekuitas perusahaan tercatat di Bursa Efek Indonesia (BEI)')
ON CONFLICT (category_name) DO NOTHING;

INSERT INTO master_assets (category_id, ticker, asset_name, currency, current_price)
SELECT c.category_id, 'SPUS', 'SP Funds S&P 500 Sharia Industry Exclusions ETF', 'USD', 42.50
FROM asset_categories c WHERE c.category_name = 'ETF Syariah Global'
ON CONFLICT (ticker) DO NOTHING;

INSERT INTO master_assets (category_id, ticker, asset_name, currency, current_price)
SELECT c.category_id, 'RDPU-MJR', 'Majoris Pasar Uang Syariah Indonesia', 'IDR', 1520.00
FROM asset_categories c WHERE c.category_name = 'Reksa Dana Pasar Uang'
ON CONFLICT (ticker) DO NOTHING;

INSERT INTO master_assets (category_id, ticker, asset_name, currency, current_price)
SELECT c.category_id, 'BBCA', 'Bank Central Asia Tbk', 'IDR', 10250.00
FROM asset_categories c WHERE c.category_name = 'Saham Domestik'
ON CONFLICT (ticker) DO NOTHING;