-- ========================================
-- Sevgyupsal Restaurant Reservation System
-- Database Setup for XAMPP
-- ========================================

-- Create Database
CREATE DATABASE IF NOT EXISTS sevgyupsal;
USE sevgyupsal;

-- ========================================
-- USERS TABLE (Authentication)
-- ========================================
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    firstName VARCHAR(100),
    lastName VARCHAR(100),
    phone VARCHAR(20),
    role ENUM('admin', 'user') DEFAULT 'user',
    is_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ========================================
-- TABLES TABLE (Floor Plan Tables)
-- ========================================
CREATE TABLE tables (
    id VARCHAR(50) PRIMARY KEY COMMENT 'Table ID like T-01, T-02',
    capacity INT NOT NULL COMMENT 'Number of seats',
    type VARCHAR(50) NOT NULL COMMENT 'Table type (booth, round, counter, etc)',
    slotId VARCHAR(10) NOT NULL COMMENT 'Slot position (A1-D6)',
    status ENUM('available', 'occupied', 'reserved', 'maintenance') DEFAULT 'available',
    location VARCHAR(255) COMMENT 'Table location description',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX (slotId),
    INDEX (status)
);

-- ========================================
-- RESERVATIONS TABLE (Bookings)
-- ========================================
CREATE TABLE reservations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    reservationNumber VARCHAR(50) UNIQUE,
    tableId VARCHAR(50) NOT NULL COMMENT 'Foreign key to tables.id',
    firstName VARCHAR(100) NOT NULL,
    lastName VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    date DATE NOT NULL,
    time TIME NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 60 COMMENT 'Reservation block length (e.g. 60 = 1 hour)',
    end_time TIME NOT NULL COMMENT 'Block end (same day; start + duration)',
    partySize INT NOT NULL COMMENT 'Number of guests',
    specialRequests TEXT,
    status ENUM('pending', 'confirmed', 'cancelled', 'completed') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (tableId) REFERENCES tables(id) ON DELETE RESTRICT,
    INDEX (email),
    INDEX (date),
    INDEX (status),
    INDEX (created_at),
    INDEX idx_res_table_date (tableId, date) -- Fixed syntax here
);

-- ========================================
-- INSERT DEFAULT ADMIN USER
-- ========================================
-- Password: admin123 (hashed with password_hash in PHP)
-- You'll need to update this after creating the account through the app
INSERT INTO users (email, password, firstName, lastName, phone, role, is_admin) 
VALUES ('admin@sevgyupsal.com', 'admin', 'Admin', 'User', '555-0000', 'admin', TRUE);

-- ========================================
-- INSERT DEFAULT TABLES (20 tables)
-- ========================================
INSERT INTO tables (id, capacity, type, slotId, status, location) VALUES
('T-01', 2, 'Round', 'A1', 'available', 'Front Left'),
('T-02', 2, 'Round', 'A2', 'available', 'Front Center-Left'),
('T-03', 4, 'Round', 'A3', 'available', 'Front Center'),
('T-04', 4, 'Round', 'A4', 'available', 'Front Center-Right'),
('T-05', 2, 'Round', 'A5', 'available', 'Front Right-Center'),
('T-06', 2, 'Round', 'A6', 'available', 'Front Right'),
('T-07', 6, 'Booth', 'B1', 'available', 'Left Side - Upper'),
('T-08', 6, 'Booth', 'B2', 'available', 'Left Side - Middle'),
('T-09', 6, 'Booth', 'B3', 'available', 'Left Side - Lower'),
('T-10', 4, 'Counter', 'B4', 'available', 'Center Bar'),
('T-11', 4, 'Counter', 'B5', 'available', 'Center Bar - Extended'),
('T-12', 6, 'Booth', 'B6', 'available', 'Right Side'),
('T-13', 8, 'Booth', 'C1', 'available', 'Center - Upper Left'),
('T-14', 8, 'Booth', 'C2', 'available', 'Center - Upper Right'),
('T-15', 6, 'Round', 'C3', 'available', 'Center - Middle Left'),
('T-16', 6, 'Round', 'C4', 'available', 'Center - Middle Right'),
('T-17', 4, 'Counter', 'C5', 'available', 'Center - Lower'),
('T-18', 10, 'Booth', 'C6', 'available', 'Center - Large Party'),
('T-19', 10, 'VIP Booth', 'D1', 'available', 'VIP Section - Private 1'),
('T-20', 10, 'VIP Booth', 'D2', 'available', 'VIP Section - Private 2');

-- ========================================
-- INSERT SAMPLE RESERVATIONS (for testing)
-- ========================================
INSERT INTO reservations (reservationNumber, tableId, firstName, lastName, email, phone, date, time, duration_minutes, end_time, partySize, specialRequests, status) 
VALUES 
('RES-2026-0001', 'T-01', 'John', 'Smith', 'john@example.com', '555-1001', '2026-04-06', '19:00', 60, '20:00:00', 2, 'Window seat preferred', 'confirmed'),
('RES-2026-0002', 'T-03', 'Maria', 'Garcia', 'maria@example.com', '555-1002', '2026-04-06', '20:00', 60, '21:00:00', 4, 'Birthday celebration', 'confirmed'),
('RES-2026-0003', 'T-07', 'James', 'Wilson', 'james@example.com', '555-1003', '2026-04-07', '18:30', 60, '19:30:00', 6, 'Business dinner', 'pending');

-- ========================================
-- CREATE VIEWS FOR EASIER QUERYING
-- ========================================

-- View of all available tables
CREATE VIEW available_tables AS
SELECT 
    id,
    capacity,
    type,
    slotId,
    location
FROM tables
WHERE status = 'available'
ORDER BY slotId;

-- View of reservations with table details
CREATE VIEW reservations_detail AS
SELECT 
    r.id,
    r.reservationNumber,
    r.firstName,
    r.lastName,
    r.email,
    r.phone,
    r.date,
    r.time,
    r.duration_minutes,
    r.end_time,
    r.partySize,
    r.specialRequests,
    r.status AS reservationStatus,
    t.id AS tableId,
    t.capacity,
    t.type,
    t.slotId,
    t.location
FROM reservations r
JOIN tables t ON r.tableId = t.id
ORDER BY r.date DESC, r.time DESC;

-- View of customer history
CREATE VIEW customer_history AS
SELECT 
    email,
    CONCAT(firstName, ' ', lastName) AS customerName,
    phone,
    COUNT(*) AS totalReservations,
    MAX(date) AS lastVisitDate,
    AVG(partySize) AS averagePartySize
FROM reservations
WHERE status IN ('confirmed', 'completed')
GROUP BY email, phone
ORDER BY lastVisitDate DESC;

-- ========================================
-- CREATE INDEXES FOR PERFORMANCE
-- ========================================
CREATE INDEX idx_reservations_date ON reservations(date);
CREATE INDEX idx_reservations_email ON reservations(email);
CREATE INDEX idx_reservations_status ON reservations(status);
CREATE INDEX idx_tables_slot ON tables(slotId);
CREATE INDEX idx_tables_status ON tables(status);
CREATE INDEX idx_users_email ON users(email);
