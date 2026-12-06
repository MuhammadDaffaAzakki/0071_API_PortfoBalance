-- ==========================================================
-- MIGRASI MINGGU 4: TABEL REFRESH TOKENS & PEMBARUAN WALLETS
-- ==========================================================

-- 1. Tabel Refresh Tokens (Mendukung Access Token + Refresh Token & Revoke Logout)
CREATE TABLE IF NOT EXISTS refresh_tokens (
    token_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Penyesuaian kolom tabel wallets sesuai SRS (Mata uang IDR/USD & Catatan)
ALTER TABLE wallets
    ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'IDR' CHECK (currency IN ('IDR', 'USD')),
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Pastikan nama dompet unik per pengguna
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_wallets_user_wallet_name'
    ) THEN
        ALTER TABLE wallets ADD CONSTRAINT uq_wallets_user_wallet_name UNIQUE (user_id, wallet_name);
    END IF;
END $$;