# Sevgyupsal Restaurant Reservation System - Complete Setup Guide

## Database Connection Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    XAMPP MySQL Database                         │
│                      (sevgyupsal)                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐  │
│  │    USERS     │    │   TABLES     │    │  RESERVATIONS    │  │
│  ├──────────────┤    ├──────────────┤    ├──────────────────┤  │
│  │ id           │    │ id (T-01...) │    │ id               │  │
│  │ email        │    │ capacity     │    │ reservationNum   │  │
│  │ password     │    │ type         │    │ tableId ------┐  │  │
│  │ firstName    │    │ slotId       │    │ firstName     │  │  │
│  │ lastName     │    │ status       │    │ lastName      │  │  │
│  │ phone        │    │ location     │    │ email         │  │  │
│  │ role         │    │ notes        │    │ phone         │  │  │
│  │ is_admin     │    │ created_at   │    │ date          │  │  │
│  │ created_at   │    │ updated_at   │    │ time          │  │  │
│  └──────────────┘    └──────────────┘    │ partySize     │  │  │
│                             ▲             │ status        │  │  │
│                             │             │ created_at    │  │  │
│                             └─────────────┴───────────────┘  │  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
         ▲                      ▲
         │                      │
         │                      │
      config.php            (PDO/MySQLi)
         │                      │
         │                      │
    ┌────┴──────────────────────┴────┐
    │    PHP API Controllers         │
    ├────────────────────────────────┤
    │ • api/check_session.php        │
    │ • api/tables.php               │
    │ • api/reservations.php         │
    │ (RESTful CRUD operations)      │
    └────────┬───────────────────────┘
             │
    ┌────────┴──────────────┐
    │                       │
    │  JavaScript Clients   │
    ├───────────────────────┤
    │ • booking-script.js   │
    │ • admin-script.js     │
    │ • api-client.js       │
    │ (Fetch API calls)     │
    └───────────────────────┘
```

## Setup Workflow

### 1. Database Setup (SQL Statements)

**Files Provided:**
- `database_setup.sql` - Complete SQL schema with sample data

**Steps:**
1. Open XAMPP Control Panel
2. Start Apache + MySQL
3. Go to http://localhost/phpmyadmin
4. Import `database_setup.sql` or paste content into SQL tab
5. Verify tables created in `sevgyupsal` database

**Tables Created:**
- `users` - Authentication (admin + regular users)
- `tables` - Restaurant floor plan (20 tables with slot positions)
- `reservations` - Customer bookings
- Views: `available_tables`, `reservations_detail`, `customer_history`

---

### 2. PHP Backend (API Endpoints)

**Config File:**
```php
config.php
├── DB Connection (mysqli)
├── Utility Functions (sanitize, sendJSON)
└── CORS Headers
```

**API Files (in /api folder):**

#### check_session.php
- **Purpose:** Verify user authentication
- **Method:** GET
- **Returns:** User data or 401 if not logged in
- **Usage:** Called on page load to check if user is still logged in

#### tables.php
- **Purpose:** CRUD operations for restaurant tables
- **Admin Only Actions:** create, update, delete, getById
- **Public Actions:** getAll (everyone can view available tables)
- **Endpoints:**
  ```
  GET    /api/tables.php?action=getAll
  GET    /api/tables.php?action=getById&id=T-01
  POST   /api/tables.php?action=create
  PUT    /api/tables.php?action=update
  DELETE /api/tables.php?action=delete
  ```

#### reservations.php
- **Purpose:** CRUD operations for bookings
- **Public Actions:** create (customer booking), getAvailableTables
- **Admin Actions:** getAll, getById, update, delete
- **Endpoints:**
  ```
  GET    /api/reservations.php?action=getAll
  GET    /api/reservations.php?action=getAvailableTables?date=2026-04-06&time=19:00&partySize=4
  POST   /api/reservations.php?action=create
  PUT    /api/reservations.php?action=update
  DELETE /api/reservations.php?action=delete
  ```

---

### 3. JavaScript Client (Frontend)

**api-client.js** provides wrapper functions:

```javascript
// Authentication
API.Auth.login(email, password)
API.Auth.register(userData)
API.Auth.logout()
API.Auth.checkSession()

// Tables
API.Tables.getAll()
API.Tables.getById(tableId)
API.Tables.create(tableData)
API.Tables.update(tableId, tableData)
API.Tables.delete(tableId)

// Reservations
API.Reservations.getAll()
API.Reservations.getAvailableTables(date, time, partySize)
API.Reservations.create(reservationData)
API.Reservations.update(reservationId, reservationData)
API.Reservations.delete(reservationId)
```

---

## Data Flow Examples

### Example 1: Customer Books a Table
```
booking.html (User selects date/time/party size)
         ↓
booking-script.js (loadTables() + renderFloorPlan())
         ↓
api-client.js (API.Tables.getAll(), API.Reservations.getAvailableTables())
         ↓
API endpoints (/api/tables.php, /api/reservations.php)
         ↓
PHP Backend (Check database for available tables)
         ↓
MySQL Database (Query available_tables view)
         ↓
Return JSON response with available tables
         ↓
booking.html (Display slots with availability)
         ↓
User clicks table → submitReservation()
         ↓
api-client.js (API.Reservations.create(reservationData))
         ↓
API endpoint (/api/reservations.php?action=create)
         ↓
PHP Backend (Insert reservation record)
         ↓
MySQL Database (INSERT into reservations table)
         ↓
Return confirmation with reservation number
         ↓
booking.html (Show booking confirmation)
```

### Example 2: Admin Updates Table Status
```
admin.html (Admin clicks table → changes status)
         ↓
admin-script.js (moveSelectedTableToSlot() / updateTableSlot())
         ↓
api-client.js (API.Tables.update(tableId, { status: 'occupied' }))
         ↓
API endpoint (/api/tables.php?action=update)
         ↓
PHP Backend (Admin auth check → update table)
         ↓
MySQL Database (UPDATE tables SET status = 'occupied' WHERE id = 'T-01')
         ↓
Return success response
         ↓
booking-script.js (30-second auto-sync fetches updated table status)
         ↓
booking.html (Table status updated → remove from available list)
```

---

## SQL Statements Quick Reference

### View All Available Tables
```sql
SELECT * FROM available_tables;
```

### View All Reservations with Details
```sql
SELECT * FROM reservations_detail;
```

### View Customer History
```sql
SELECT * FROM customer_history;
```

### Get Available Tables for Specific Date/Time
```sql
SELECT t.id, t.capacity, t.type, t.slotId, t.location
FROM tables t
WHERE t.id NOT IN (
    SELECT tableId FROM reservations 
    WHERE date = '2026-04-06' AND time = '19:00' AND status IN ('confirmed', 'pending')
)
AND t.capacity >= 4
ORDER BY t.slotId;
```

### Create New Reservation
```sql
INSERT INTO reservations 
(reservationNumber, tableId, firstName, lastName, email, phone, date, time, partySize, specialRequests, status)
VALUES ('RES-2026-0001', 'T-01', 'John', 'Doe', 'john@example.com', '555-1234', '2026-04-06', '19:00', 2, 'Window seat', 'confirmed');
```

### Check Reservation History for Customer
```sql
SELECT * FROM reservations WHERE email = 'john@example.com' ORDER BY date DESC;
```

### Get Tables by Slot Zone
```sql
SELECT * FROM tables WHERE slotId LIKE 'A%' ORDER BY slotId;
```

---

## Authentication Flow

### Login Process
```
1. User enters email/password in login form
2. JavaScript sends POST to /api/check_session.php?action=login
3. PHP Backend:
   - Sanitizes input
   - Checks if user exists in users table
   - Verifies password with password_verify()
   - Sets $_SESSION['user_id'] and $_SESSION['user_type']
   - Returns user data in JSON
4. JavaScript stores user data in localStorage
5. Sets Authorization header for future API calls
```

### Session Persistence
```
1. On page load, JavaScript calls checkSession()
2. PHP checks if $_SESSION exists
3. Returns current user data
4. If no session, returns 401 Unauthorized
5. JavaScript redirects to login page
```

---

## Testing API Endpoints

### Using XAMPP (Postman or cURL)
```bash
# Test database connection
curl http://localhost/sevgyupsal/api/check_session.php

# Get all tables
curl http://localhost/sevgyupsal/api/tables.php?action=getAll

# Get available tables for specific date/time
curl "http://localhost/sevgyupsal/api/reservations.php?action=getAvailableTables&date=2026-04-06&time=19:00&partySize=4"

# Create reservation (POST)
curl -X POST http://localhost/sevgyupsal/api/reservations.php?action=create \
  -H "Content-Type: application/json" \
  -d '{
    "tableId": "T-01",
    "firstName": "John",
    "lastName": "Smith",
    "email": "john@example.com",
    "phone": "555-1234",
    "date": "2026-04-06",
    "time": "19:00",
    "partySize": 2
  }'
```

---

## Security Checklist

- [x] Input sanitization in all PHP functions
- [x] Prepared statements (MySQLi) for SQL injection prevention
- [x] Session-based authentication
- [x] Role-based access control (admin vs user)
- [x] Password hashing (PHP password_hash/verify)
- [x] CORS headers configured
- [x] HTTP method validation
- [x] JSON response format (prevents JavaScript execution)
- [ ] **TODO:** Update admin user password after first login
- [ ] **TODO:** Enable HTTPS in production
- [ ] **TODO:** Implement rate limiting

---

## File Structure Summary

```
sevgyupsal/
├── index.html                 (Landing/Login page)
├── config.php                 (Database configuration)
├── auth.php                   (Authentication handling)
├── database_setup.sql         (SQL schema - run once to create database)
├── DATABASE_SETUP.md          (Setup instructions)
│
├── admin.html                 (Admin dashboard template)
├── admin-script.js            (Admin dashboard logic)
├── admin-styles.css           (Admin styling)
│
├── booking.html               (Customer booking page)
├── booking-script.js          (Customer booking logic)
├── booking-styles.css         (Booking styling)
│
├── api-client.js              (JavaScript API wrapper)
├── styles.css                 (Global styling)
├── script.js                  (Global scripts)
│
└── api/
    ├── check_session.php      (Session verification)
    ├── tables.php             (Table CRUD operations)
    └── reservations.php       (Reservation CRUD operations)
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "Connection failed: Connection refused" | Check MySQL is running in XAMPP; verify DB_HOST in config.php |
| "Table 'sevgyupsal.tables' doesn't exist" | Run database_setup.sql to create tables |
| "Access denied for user 'root'" | Verify password in config.php (default is empty) |
| API returns "Unauthorized" | Call checkSession() first; ensure session is valid |
| Reservation creation fails | Check date/time not in past; verify party size ≤ table capacity |
| Admin features not visible | Ensure user has is_admin=TRUE in database |

---

## Next Steps

1. ✅ Create database with `database_setup.sql`
2. ✅ Configure `config.php` with database credentials
3. ✅ Verify API endpoints are accessible
4. ✅ Test login/registration flow
5. ⚠️ **Hash admin password** using password_hash() before going live
6. Test full booking workflow (view availability → create reservation)
7. Test admin features (table management, reservation updates)
8. Deploy to production server
9. Set up SSL/HTTPS
10. Configure backup strategy for database
