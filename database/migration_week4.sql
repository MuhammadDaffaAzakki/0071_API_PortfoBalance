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

-- 2. Penyesuaian kolom tabel wallets sesuai SRS (Platform Sekuritas, Saldo, Mata uang IDR/USD & Catatan)
ALTER TABLE wallets
    ADD COLUMN IF NOT EXISTS platform_name VARCHAR(100) NOT NULL DEFAULT 'Umum',
    ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'IDR' CHECK (currency IN ('IDR', 'USD')),
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- 3. Sinkronisasi kolom saldo & relaksasi kolom lama dari skema awal
DO $$
DECLARE
    col_record RECORD;
BEGIN
    -- Pastikan kolom saldo bernama 'balance'
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'wallets' AND column_name = 'cash_balance'
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'wallets' AND column_name = 'balance'
    ) THEN
        ALTER TABLE wallets RENAME COLUMN cash_balance TO balance;
    ELSE
        ALTER TABLE wallets ADD COLUMN IF NOT EXISTS balance NUMERIC(18, 2) NOT NULL DEFAULT 0;
    END IF;

    -- Beri nilai default pada kolom lama platform_type agar INSERT tidak ditolak
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'wallets' AND column_name = 'platform_type'
    ) THEN
        ALTER TABLE wallets ALTER COLUMN platform_type SET DEFAULT 'SEKURITAS';
        ALTER TABLE wallets ALTER COLUMN platform_type DROP NOT NULL;
    END IF;

    -- Lepaskan batasan NOT NULL pada kolom lama lain yang tidak dipakai API Minggu 4
    FOR col_record IN
        SELECT column_name
        FROM information_schema.columns
        WHERE table_name = 'wallets'
          AND is_nullable = 'NO'
          AND column_default IS NULL
          AND column_name NOT IN ('wallet_id', 'user_id', 'wallet_name', 'platform_name', 'currency', 'balance')
    LOOP
        EXECUTE format('ALTER TABLE wallets ALTER COLUMN %I DROP NOT NULL', col_record.column_name);
    END LOOP;
END $$;

-- 4. Pastikan nama dompet unik per pengguna
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_wallets_user_wallet_name'
    ) THEN
        ALTER TABLE wallets ADD CONSTRAINT uq_wallets_user_wallet_name UNIQUE (user_id, wallet_name);
    END IF;
END $$;