-- ========================================
-- Migration: 60-minute reservation blocks
-- Run once in phpMyAdmin or mysql CLI on database `sevgyupsal`
-- ========================================

USE sevgyupsal;

ALTER TABLE reservations
    ADD COLUMN duration_minutes INT NOT NULL DEFAULT 60 AFTER time,
    ADD COLUMN end_time TIME NULL AFTER duration_minutes;

-- Backfill end_time from start + duration (same calendar day)
UPDATE reservations
SET end_time = TIME(TIMESTAMPADD(MINUTE, duration_minutes, TIMESTAMP(`date`, `time`)))
WHERE end_time IS NULL;

ALTER TABLE reservations MODIFY end_time TIME NOT NULL;
