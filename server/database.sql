-- Set timezone to Asia/Jakarta
SET TIME ZONE 'Asia/Jakarta';

-- Users Table
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    username VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('Admin', 'Production Staff', 'Chiller Staff', 'Supervisor')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Chillers Table
CREATE TABLE chillers (
    chiller_id SERIAL PRIMARY KEY,
    location_name VARCHAR(255) NOT NULL,
    capacity INTEGER
);

-- Pre-populate chillers 1 to 10
INSERT INTO chillers (location_name) VALUES
('Chiller 1'), ('Chiller 2'), ('Chiller 3'), ('Chiller 4'), ('Chiller 5'),
('Chiller 6'), ('Chiller 7'), ('Chiller 8'), ('Chiller 9'), ('Chiller 10');

-- Products Table
CREATE TABLE products (
    product_id SERIAL PRIMARY KEY,
    unique_id VARCHAR(255) UNIQUE NOT NULL,
    product_code VARCHAR(50) NOT NULL,
    product_name VARCHAR(255) NOT NULL,
    variant VARCHAR(255),
    size VARCHAR(50),
    production_date TIMESTAMPTZ NOT NULL,
    expiry_date TIMESTAMPTZ NOT NULL,
    chiller_id INTEGER REFERENCES chillers(chiller_id),
    status VARCHAR(50) NOT NULL DEFAULT 'In Stock' CHECK (status IN ('In Stock', 'Distributed', 'Returned', 'Wasted')),
    waste_note TEXT
);

-- Activity Logs Table
CREATE TABLE activity_logs (
    log_id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES products(product_id) ON DELETE SET NULL,
    user_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    action VARCHAR(255) NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    from_chiller_id INTEGER REFERENCES chillers(chiller_id),
    to_chiller_id INTEGER REFERENCES chillers(chiller_id),
    details TEXT
);

-- Barcodes Table
-- Each product has 4 barcodes. This table links a barcode hash to a product and an action type.
CREATE TABLE barcodes (
    barcode_id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES products(product_id) ON DELETE CASCADE,
    barcode_hash VARCHAR(255) UNIQUE NOT NULL, -- The actual data encoded in the barcode
    type VARCHAR(50) NOT NULL CHECK (type IN ('production', 'distribution', 'return', 'waste'))
);

-- Indexes for faster lookups
CREATE INDEX idx_products_status ON products(status);
CREATE INDEX idx_products_chiller_id ON products(chiller_id);
CREATE INDEX idx_activity_logs_action ON activity_logs(action);
CREATE INDEX idx_barcodes_hash ON barcodes(barcode_hash);
