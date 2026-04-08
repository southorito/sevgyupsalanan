# Quick Reference: Common SQL Queries for Sevgyupsal

## Using in XAMPP phpMyAdmin

1. Open http://localhost/phpmyadmin
2. Select database `sevgyupsal`
3. Click "SQL" tab
4. Paste any query below
5. Click "Go"

---

## USERS QUERIES

### View All Users
```sql
SELECT id, email, firstName, lastName, phone, role, is_admin, created_at FROM users;
```

### Create New Admin User
```sql
INSERT INTO users (email, password, firstName, lastName, phone, role, is_admin) 
VALUES ('newadmin@sevgyupsal.com', 'temp_password', 'Admin', 'Name', '555-0000', 'admin', TRUE);
```

### Promote User to Admin
```sql
UPDATE users SET is_admin = TRUE, role = 'admin' WHERE email = 'user@example.com';
```

### Change User Password (after running password_hash in PHP)
```sql
UPDATE users SET password = 'hashed_password_here' WHERE email = 'user@example.com';
```

### Find User by Email
```sql
SELECT * FROM users WHERE email = 'john@example.com';
```

---

## TABLES QUERIES

### View All Restaurant Tables
```sql
SELECT id, capacity, type, slotId, status, location FROM tables ORDER BY slotId;
```

### View Tables by Zone
```sql
-- Front area (A1-A6)
SELECT * FROM tables WHERE slotId LIKE 'A%' ORDER BY slotId;

-- Left/Center (B1-B6)
SELECT * FROM tables WHERE slotId LIKE 'B%' ORDER BY slotId;

-- Center (C1-C6)
SELECT * FROM tables WHERE slotId LIKE 'C%' ORDER BY slotId;

-- VIP/Back (D1-D6)
SELECT * FROM tables WHERE slotId LIKE 'D%' ORDER BY slotId;
```

### View Available Tables (Not Booked)
```sql
SELECT * FROM available_tables;
```

### Update Table Status
```sql
-- Mark table as occupied
UPDATE tables SET status = 'occupied' WHERE id = 'T-01';

-- Mark table as available
UPDATE tables SET status = 'available' WHERE id = 'T-01';

-- Mark table for maintenance
UPDATE tables SET status = 'maintenance' WHERE id = 'T-01';
```

### Add Notes to Table
```sql
UPDATE tables SET notes = 'Damaged chair - out of service' WHERE id = 'T-05';
```

### Find Tables by Capacity
```sql
-- Tables that seat 4 or more
SELECT * FROM tables WHERE capacity >= 4 ORDER BY capacity;

-- Tables for 2-person bookings
SELECT * FROM tables WHERE capacity = 2;
```

---

## RESERVATIONS QUERIES

### View All Reservations
```sql
SELECT reservationNumber, firstName, lastName, email, date, time, partySize, status, tableId 
FROM reservations ORDER BY date DESC, time DESC;
```

### View All Confirmed Reservations
```sql
SELECT reservationNumber, firstName, lastName, tableId, date, time, partySize 
FROM reservations WHERE status = 'confirmed' ORDER BY date, time;
```

### View All Pending Reservations (Not Confirmed Yet)
```sql
SELECT reservationNumber, firstName, lastName, email, phone, date, time, partySize, specialRequests
FROM reservations WHERE status = 'pending' ORDER BY created_at DESC;
```

### View Reservations for Specific Date
```sql
SELECT reservationNumber, time, firstName, lastName, tableId, partySize, status 
FROM reservations WHERE date = '2026-04-06' ORDER BY time;
```

### View Customer Reservation History
```sql
SELECT reservationNumber, date, time, partySize, status, specialRequests 
FROM reservations WHERE email = 'john@example.com' ORDER BY date DESC;
```

### Check Which Tables Are Booked for Specific Time
```sql
SELECT DISTINCT tableId 
FROM reservations 
WHERE date = '2026-04-06' AND time = '19:00' AND status IN ('confirmed', 'pending');
```

### Find Available Tables for Booking
```sql
-- Get tables with capacity for 4 people on 2026-04-06 at 19:00
SELECT t.id, t.capacity, t.type, t.slotId, t.location
FROM tables t
WHERE t.capacity >= 4
  AND t.id NOT IN (
    SELECT tableId FROM reservations 
    WHERE date = '2026-04-06' AND time = '19:00' AND status IN ('confirmed', 'pending')
  )
ORDER BY t.slotId;
```

### Count Reservations by Status
```sql
SELECT status, COUNT(*) as count FROM reservations GROUP BY status;
```

### Find Most Popular Tables
```sql
SELECT tableId, COUNT(*) as reservation_count 
FROM reservations 
WHERE status IN ('confirmed', 'completed')
GROUP BY tableId 
ORDER BY reservation_count DESC;
```

### Get Revenue by Table (Party Size)
```sql
SELECT 
    tableId, 
    COUNT(*) as total_bookings,
    AVG(partySize) as avg_party_size,
    SUM(partySize) as total_covers
FROM reservations 
WHERE status IN ('confirmed', 'completed')
GROUP BY tableId 
ORDER BY total_covers DESC;
```

### Update Reservation Status
```sql
-- Confirm a pending reservation
UPDATE reservations SET status = 'confirmed' WHERE reservationNumber = 'RES-2026-0001';

-- Cancel a reservation
UPDATE reservations SET status = 'cancelled' WHERE reservationNumber = 'RES-2026-0001';

-- Mark as completed
UPDATE reservations SET status = 'completed' WHERE reservationNumber = 'RES-2026-0001';
```

### Delete Reservation
```sql
DELETE FROM reservations WHERE reservationNumber = 'RES-2026-0001';
```

---

## CUSTOMER INSIGHTS QUERIES

### View Best Customer History
```sql
SELECT * FROM customer_history ORDER BY totalReservations DESC LIMIT 10;
```

### Get Customer Stats
```sql
SELECT 
    email,
    CONCAT(firstName, ' ', lastName) as name,
    COUNT(*) as total_visits,
    MAX(date) as last_visit,
    AVG(partySize) as avg_party_size
FROM reservations
WHERE status IN ('confirmed', 'completed')
GROUP BY email
ORDER BY last_visit DESC;
```

### Find VIP Customers (5+ Visits)
```sql
SELECT 
    email,
    CONCAT(firstName, ' ', lastName) as customer_name,
    COUNT(*) as visits,
    MAX(date) as last_visit
FROM reservations
WHERE status = 'confirmed'
GROUP BY email
HAVING COUNT(*) >= 5
ORDER BY visits DESC;
```

### Busiest Days
```sql
SELECT 
    date,
    COUNT(*) as reservation_count,
    SUM(partySize) as total_guests
FROM reservations 
WHERE status IN ('confirmed', 'pending')
GROUP BY date 
ORDER BY reservation_count DESC
LIMIT 10;
```

### Most Popular Times
```sql
SELECT 
    time,
    COUNT(*) as reservation_count
FROM reservations 
WHERE status = 'confirmed'
GROUP BY time
ORDER BY reservation_count DESC;
```

---

## MAINTENANCE QUERIES

### Create Backup of All Data
```sql
-- Tables with data
SELECT * INTO OUTFILE '/tmp/tables_backup.sql' FROM tables;
SELECT * INTO OUTFILE '/tmp/reservations_backup.sql' FROM reservations;
SELECT * INTO OUTFILE '/tmp/users_backup.sql' FROM users;
```

### Clean Up Old Cancelled Reservations (Older than 90 Days)
```sql
DELETE FROM reservations 
WHERE status = 'cancelled' AND created_at < DATE_SUB(NOW(), INTERVAL 90 DAY);
```

### Reset All Table Status to Available
```sql
UPDATE tables SET status = 'available';
```

### Remove Maintenance Notes from All Tables
```sql
UPDATE tables SET notes = NULL WHERE notes LIKE '%Maintenance%';
```

### Check Database Size
```sql
SELECT 
    table_name,
    ROUND(((data_length + index_length) / 1024 / 1024), 2) AS 'Size in MB'
FROM information_schema.TABLES 
WHERE table_schema = 'sevgyupsal';
```

---

## REPORTS

### Daily Summary Report
```sql
SELECT 
    DATE(created_at) as date,
    COUNT(*) as total_bookings,
    SUM(partySize) as total_covers,
    COUNT(DISTINCT email) as unique_customers,
    GROUP_CONCAT(DISTINCT status) as statuses
FROM reservations 
WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
GROUP BY DATE(created_at)
ORDER BY date DESC;
```

### Table Utilization Report
```sql
SELECT 
    t.id,
    t.type,
    t.capacity,
    t.slotId,
    COUNT(r.id) as total_reservations,
    COUNT(CASE WHEN r.status = 'confirmed' THEN 1 END) as confirmed,
    COUNT(CASE WHEN r.status = 'pending' THEN 1 END) as pending,
    COUNT(CASE WHEN r.status = 'cancelled' THEN 1 END) as cancelled
FROM tables t
LEFT JOIN reservations r ON t.id = r.tableId
GROUP BY t.id
ORDER BY total_reservations DESC;
```

---

## TIPS

✅ Always use `ORDER BY` to sort results  
✅ Use `LIMIT` to restrict large result sets  
✅ Use `GROUP BY` with aggregates (COUNT, SUM, AVG)  
✅ Use `WHERE` to filter before grouping  
✅ Backup frequently before making bulk changes  
✅ Test queries in phpMyAdmin first before integrating into code  
✅ Use `LIKE '%pattern%'` for partial text searches  
✅ Date format: 'YYYY-MM-DD' (2026-04-06)  
✅ Time format: 'HH:MM:SS' (19:00:00)  

---

## Common Issues & Fixes

| Issue | Query |
|-------|-------|
| Need to find reservation # | `SELECT reservationNumber FROM reservations WHERE email = 'customer@email.com';` |
| Table showing wrong status | `UPDATE tables SET status = 'available' WHERE status IS NULL;` |
| Duplicate reservation created | `DELETE FROM reservations WHERE id = [newer_duplicate_id];` |
| Show me all reservations for staff | `SELECT * FROM reservations_detail ORDER BY date, time;` |
| Which admin account exists? | `SELECT email, firstName, lastName FROM users WHERE is_admin = TRUE;` |

Run these directly in phpMyAdmin SQL tab!
