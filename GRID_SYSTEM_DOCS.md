# Grid-Based Table Management System

## Overview
The table management system has been upgraded from **pixel-perfect dragging** to a **grid-based coordinate system** that is easier to manage and automatically syncs between admin and user interfaces.

---

## Grid System Specifications

### Grid Layout
- **Dimensions**: 8 rows × 8 columns
- **Cell Size**: 50 pixels per cell
- **Grid Range**: 
  - Rows: 0-7
  - Columns: 0-7

### Coordinate System
Each table has:
- **gridRow**: Vertical position (0-7, top to bottom)
- **gridCol**: Horizontal position (0-7, left to right)

### Pixel Conversion
Tables are rendered using pixel positions calculated from grid coordinates:
```javascript
// Grid to Pixel conversion
pixelX = gridCol * 50
pixelY = gridRow * 50
```

---

## Admin Dashboard (admin-script.js)

### Layout Management
1. **Select a Table**: Click on any table in the floor plan editor to select it
2. **Edit Position**: Use the **Grid Position dropdowns** in the properties panel:
   - Select **Row** (0-7)
   - Select **Column** (0-7)
3. **Save**: Click "💾 Save Changes" button

### Key Features
- **No More Dragging**: Tables are positioned via simple dropdowns instead of mouse dragging
- **Easy Synchronization**: Changes auto-save to localStorage and sync via API
- **Grid Display**: Each table shows its grid position (e.g., "R2C3" for Row 2, Column 3)

### Admin Controls
- **Status Management**: Can mark tables as:
  - `available` - Available for booking
  - `occupied` - Currently in use
  - `reserved` - Reserved by a booking
  - `maintenance` - Temporarily unavailable
  
**💡 Important**: When admin changes a table status, it immediately syncs to the user booking page (30-second refresh interval)

---

## Booking/User Page (booking-script.js)

### User Experience
1. **View Available Tables**: Users see only tables with status = `available`
2. **Occupied/Reserved Tables**: Appear grayed out and cannot be clicked
3. **Auto-Sync**: The page auto-refreshes every 30 seconds to pull latest table statuses

### How Sync Works
```javascript
// Booking page pulls from same API source
const tables = await API.Tables.getAll();

// Every 30 seconds, it refreshes
setInterval(async () => {
    await loadTables(); // Gets latest from admin
}, 30000);
```

---

## API Integration

### Single Source of Truth
Both admin and user pages query the same API endpoint:

```javascript
// Admin uses:
const tables = await getAllTables();

// User uses:
const tables = await API.Tables.getAll();

// Both get data from: API.Tables.getAll()
```

### Data Structure
Tables now include grid coordinates:

```javascript
{
    id: 'T-01',
    capacity: 2,
    type: 'Standard',
    location: 'Window',
    status: 'available',
    gridRow: 0,      // ← New: Grid row (0-7)
    gridCol: 0,      // ← New: Grid column (0-7)
    width: 70,
    height: 70,
    shape: 'circle'
}
```

---

## Admin vs. User Logic Separation

### Admin Dashboard (Layout & Status)
```
Focus: Layout Management + Status Control
├── Drag tables between grid positions (via dropdowns)
├── Change table status (affects user availability)
├── Edit table properties (capacity, type, location)
└── Delete tables
```

### Booking Page (Availability & Booking)
```
Focus: User Availability + Booking
├── Display only "available" tables (status filtering)
├── Prevent booking occupied/reserved tables
├── Auto-sync with admin status changes
└── Collect reservation details
```

### The Link
```
Admin Status Change
        ↓
API.Tables.update() 
        ↓
localStorage updated
        ↓
Booking page API.Tables.getAll() (every 30 sec)
        ↓
User sees updated table availability
```

---

## Migration Notes

### Old System
- Tables stored with pixel coordinates: `x: 100, y: 150`
- Dragging caused constant recalculation
- Difficult to sync between admin and user

### New System
- Tables stored with grid coordinates: `gridRow: 2, gridCol: 3`
- Position automatically calculated from grid
- Easier to save, sync, and manage
- Backward compatible (still supports x/y if not migrated)

---

## Example: Moving a Table

### Step 1: Select Table in Admin
Click on Table T-05 in the floor plan editor

### Step 2: Change Grid Position
In Properties Panel:
- **Row**: Select "2"
- **Column**: Select "3"

### Step 3: Save
Click "💾 Save Changes"

### Result
```
Old approach: 8-10 steps of dragging, pixel perfect positioning
New approach: 3 simple dropdown selections

Table position: gridRow=2, gridCol=3 (pixels: 100px × 150px)
Status: Admin-controlled, user-visible
Sync: Automatic within 30 seconds
```

---

## Troubleshooting

### Tables Not Moving
1. Check if you selected the table (should be highlighted)
2. Verify grid values are in range (0-7)
3. Click "Save Changes" button

### Status Not Syncing to Booking Page
1. Wait up to 30 seconds for auto-refresh
2. Manually refresh the booking page
3. Check browser console for API errors

### Grid Position Display Wrong
1. Clear localStorage: `localStorage.removeItem('sevgyupsal_tables')`
2. Reload admin page (loads defaults)
3. Reconfigure table positions

---

## Future Enhancements
- [ ] Configurable grid dimensions
- [ ] Drag-to-grid positioning (hybrid approach)
- [ ] Save multiple floor plans (breakfast, lunch, dinner layouts)
- [ ] Automatic grid snapping
- [ ] Responsive grid sizing for different screen sizes
