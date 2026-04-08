## XAMPP Database Setup Guide

### Step 1: Open phpMyAdmin
1. Start XAMPP (Apache and MySQL modules)
2. Open browser and go to: **http://localhost/phpmyadmin**
3. Login (default: root, no password)

### Step 2: Create Database Using SQL File

#### Option A: Import SQL File (Recommended)
1. In phpMyAdmin, go to top menu
2. Click **Import**
3. Click **Choose File** and select `database_setup.sql`
4. Click **Go** at bottom
5. Database and tables will be created automatically

#### Option B: Paste SQL Directly
1. In phpMyAdmin, click **SQL** tab
2. Copy all content from `database_setup.sql`
3. Paste into the SQL query box
4. Click **Go**

#### Option C: MySQL Command Line
```bash
# Open XAMPP MySQL console (in XAMPP control panel, click Shell)
# Or in command prompt:
cd C:\xampp\mysql\bin
mysql -u root

# Then paste the SQL from database_setup.sql
```

### Step 3: Verify Setup
1. In phpMyAdmin, refresh the page
2. You should see database **sevgyupsal** in left sidebar
3. Click it and verify tables exist:
   - **users** (with default admin account)
   - **tables** (with 20 restaurant tables)
   - **reservations** (with sample data)

### Step 4: Update PHP Config
Your `config.php` file should have these settings:

```php
<?php
define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'sevgyupsal');

// Create connection
$conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);

// Check connection
if ($conn->connect_error) {
    die("Connection failed: " . $conn->connect_error);
}

// Set charset
$conn->set_charset("utf8");
?>
```

### Database Structure Overview

**USERS Table**
- For admin and user authentication
- Fields: id, email, password, firstName, lastName, phone, role, is_admin, timestamps

**TABLES Table**
- Restaurant floor plan tables (20 tables in your case)
- Linked to the slot system (A1-D6)
- Fields: id (T-01, T-02, etc), capacity, type, slotId, status, location

**RESERVATIONS Table**
- Customer bookings
- Links to USERS via email (customer info)
- Links to TABLES via tableId (which table booked)
- Fields: id, reservationNumber, tableId, firstName, lastName, email, phone, date, time, partySize, status

**VIEWS Created**
1. `available_tables` - Shows only available tables
2. `reservations_detail` - Reservations with table info
3. `customer_history` - Customer statistics

### Default Login
- **Email**: admin@sevgyupsal.com
- **Password**: admin

### Important Notes
- All passwords should be hashed using PHP's `password_hash()` function
- Update the admin password after first login
- The system supports role-based access (admin vs user)
- Dates are stored as DATE (YYYY-MM-DD)
- Times are stored as TIME (HH:MM:SS)
- All timestamps are automatically managed by MySQL

### Troubleshooting

**"Can't connect to MySQL"**
- Make sure MySQL module is running in XAMPP
- Check if DB_HOST is 'localhost' or '127.0.0.1'

**"Access denied for user"**
- Verify DB_USER and DB_PASS in config.php match XAMPP settings
- Default XAMPP uses: user=root, password=(empty)

**"Tables not showing"**
- Refresh phpMyAdmin
- Click on 'sevgyupsal' database name
- Check if tables tab shows the tables
