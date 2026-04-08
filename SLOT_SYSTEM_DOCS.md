# Slot-Based Table Management System

## 🎯 Overview

The restaurant floor plan has been refactored from **absolute coordinates** (pixel positioning) to a **Slot-Based System**. This approach is:

- **Intuitive**: Tables move between named slots (A1, B2, etc.)
- **Responsive**: Flexbox/Grid layout adapts to any screen size
- **Easy to Manage**: No pixel-perfect positioning needed
- **Status-Aware**: Occupied/reserved tables automatically disappear from user view

---

## 📐 Slot Layout

### Grid Structure
- **Dimensions**: 4 rows × 6 columns (24 slots total)
- **Slot Naming**: 
  - Row A: A1-A6 (Window/Front)
  - Row B: B1-B6 (Left Booths + Center)
  - Row C: C1-C6 (Center Section)
  - Row D: D1-D6 (Back/VIP)

### Example Slots
```
A1: Window 1 (2 seats)
B1: Left Booth 1 (4 seats)
C2: Center 3 (4 seats)
D3: VIP 1 (6 seats)
```

### Slot Configuration
```javascript
const SLOT_CONFIG = {
    slots: [
        { id: 'A1', name: 'Window 1', zone: 'Front', capacity: 2 },
        { id: 'B1', name: 'Left Booth 1', zone: 'Left', capacity: 4 },
        // ... 22 more slots
    ]
}
```

---

## 👨‍💼 Admin Dashboard Usage

### How It Works

1. **Select Table**: Click any table in the floor plan
2. **Choose Slot**: Use the properties panel dropdown to pick a slot
3. **Save**: Click "💾 Save Changes"
4. **Or Click-to-Move**: 
   - Select a table
   - Click on any empty slot to move it there instantly

### Admin Properties Panel

```
🎯 Slot Assignment
[Dropdown: A1 ▼]
📍 Tip: Select a slot to move this table there
```

**Available slots** are shown in the dropdown. Empty/occupied slots are automatically filtered.

### Movement Flow

```
Admin selects Table T-05
     ↓
Clicks empty slot C3
     ↓
T-05.slotId = 'C3'
     ↓
Database updated (localStorage)
     ↓
Floor plan re-renders
```

### Status Management

Admin can mark tables as:
- **Available** (Gold) - Open for booking
- **Occupied** (Red) - Currently in use
- **Reserved** (Blue) - Reservation confirmed
- **Maintenance** (Gray) - Not available

**Important**: Changing status to "occupied" immediately hides the table from the user booking page!

---

## 👥 User Booking Page  

### Feature: Click-to-Book Flow

1. **View Floor Plan**: Grid shows all available tables
2. **See Slots**: Each slot displays if it has a table or is empty
3. **Visual Status**:
   - 🟨 Gold background = Available (clickable)
   - 🔴 Red background = Occupied (grayed out, not clickable)
   - 🔵 Blue background = Reserved (grayed out, not clickable)
4. **Click Table**: Select an available table
5. **Confirm**: Fills first empty booking form

### Status-Based Styling

```javascript
if (table.status === 'available') {
    // Gold, full opacity, clickable ✓
} else if (table.status === 'occupied') {
    // Red, 50% opacity, cursor: not-allowed ✗
} else if (table.status === 'reserved') {
    // Blue, 50% opacity, cursor: not-allowed ✗
}
```

### Auto-Sync with Admin

```javascript
setInterval(async () => {
    await loadTables();  // Pulls latest from API every 30 seconds
}, 30000);
```

**Real-world example**:
- 2:00 PM: Admin marks Table T05 as "occupied"
- 2:00 PM: User booking page still shows T05 (uses cached data)
- 2:00 PM + 30 seconds: User page refreshes, T05 disappears 🎯

---

## 🗂️ Data Structure

### Table Object (Old vs New)

**Old System** (Grid Coordinates):
```javascript
{
    id: 'T-01',
    gridRow: 0,
    gridCol: 2,
    width: 70,
    height: 70,
    // ... other properties
}
```

**New System** (Slot-Based):
```javascript
{
    id: 'T-01',
    slotId: 'A2',        // ← Simple slot reference
    capacity: 2,
    type: 'Standard',
    location: 'Window',
    status: 'available',
    shape: 'circle'
    // ... other properties
}
```

### Benefits of slotId
✅ Human-readable (A1, B3, D4)
✅ Deterministic (same slot = same position always)
✅ Easy to serialize/save
✅ Mobile-friendly (grid automatically scales)

---

## 🎨 Layout System

### Admin Dashboard Floor Plan

Uses **CSS Grid**:
```css
display: grid;
grid-template-columns: repeat(6, 1fr);
grid-template-rows: repeat(4, 120px);
gap: 10px;
```

- **6 columns** × **4 rows** layout
- Each slot is a grid cell
- Responsive: Adapts to screen size automatically
- Hor zones: Front (top), Left/Center/Right (middle), Back/VIP (bottom)

### User Booking Floor Plan

Same **CSS Grid** for consistency:
```css
grid-template-columns: repeat(6, 1fr);
grid-template-rows: repeat(4, auto);
```

---

## 🔄 Movement Workflow

### Scenario: Move T-05 from B1 to C2

#### Admin Process

```
1. Click T-05 in floor plan (highlights)
2. Properties panel shows:
   Slot: B1 ▼
   [Available slots: A1, A2, A5, A6, B3, B4, B5, B6, C1, C2, C3, C4, C5, C6, D1, D2, D5, D6]
3. Select "C2 - Center 3"
4. Click "💾 Save Changes"
5. System validates:
   ✓ Slot C2 exists
   ✓ Slot C2 is empty (no other table)
6. Update: T-05.slotId = 'C2'
7. Save to localStorage
8. Re-render floor plan
9. Toast: "Table T-05 moved to slot C2 ✓"
```

#### Quick Alternative: Click-to-Move

```
1. Click T-05 (select it)
2. Hover over empty C2 slot (highlights in gold)
3. Click C2
4. Same as above, but faster!
```

---

## 🚨 Error Handling

### Invalid Moves

**Cannot move to occupied slot:**
```
Admin selects T-02
Tries to move to B1 (already has T-05)
Error: "Slot B1 is already occupied by T-05"
```

**Cannot move to invalid slot:**
```
Invalid slot ID provided
Error: "Invalid slot ID"
```

---

## 📱 Responsive Design

### Desktop (1200px+)
- Full 6-column grid
- 120px slot height
- Easy to see all tables at once

### Tablet (768px - 1199px)
- CSS Grid auto-scales columns
- Each slot still ~100px
- Might need scrolling to see all rows

### Mobile (< 768px)
- Grid remains responsive
- Slots stack naturally
- Touch-friendly sizing

---

## 🔐 Admin vs. User Logic

### Admin Responsibilities
✓ Layout management (move tables between slots)
✓ Status control (mark tables available/occupied/reserved)
✓ Capacity/type editing
✓ Table creation/deletion

### User Responsibilities  
✓ View available tables only
✓ Select table for booking
✓ See live status (auto-syncs every 30 seconds)
✗ Cannot modify table positions/status

### The Sync Link
```
Admin Changes Status
        ↓
API.Tables.update() 
        ↓
localStorage updated
        ↓
Booking page polls API (every 30 sec)
        ↓
User sees updated availability immediately
```

---

## 🛠️ Technical Details

### Slot Validation
```javascript
function getAvailableSlots(editorTables) {
    const usedSlots = editorTables.map(t => t.slotId);
    return SLOT_CONFIG.slots.filter(s => !usedSlots.includes(s.id));
}

// Result: Only empty slots shown in properties dropdown
```

### Status Color Function
```javascript
function getTableStatusColor(status) {
    return {
        available: '#FFD500',  // Gold
        occupied: '#C90606',   // Red
        reserved: '#17a2b8',   // Blue
        maintenance: '#6c757d' // Gray
    }[status];
}
```

### Table-Slot Lookup
```javascript
// Find table in a slot
const table = tables.find(t => t.slotId === slot.id);

// If found, render table inside slot
// If not found, show "Empty"
```

---

## 🚀 Usage Tips

### For Restaurants
1. Define slot layout based on actual restaurant layout
2. Adjust `SLOT_CONFIG.slots` array with real zone names
3. Test on mobile/tablet before going live

### For Management
- **Peak Hours**: Mark tables "occupied" as customers arrive
- **Maintenance**: Mark table "maintenance" while cleaning
- **Early Booking**: Mark "reserved" when advance bookings come in
- **Auto-Update**: User sees changes within 30 seconds

### For Users
- **Missing Table?**: Table might be occupied - try refreshing
- **Can't Click?**: Table is occupied/reserved (wait for availability)
- **Mobile Friendly**: Scroll to see all slots on small screens

---

## 📋 Migration Checklist

If migrating from grid-based system:

- [x] Converted table data: gridRow/gridCol → slotId
- [x] Updated admin rendering: pixel positioning → CSS Grid
- [x] Updated user rendering: absolute positioning → CSS Grid
- [x] Updated properties panel: grid dropdowns → slot dropdown
- [x] Updated movement logic: grid validation → slot validation
- [x] Added slot configuration object
- [x] Tested auto-sync between admin and user
- [x] Verified status-based rendering

---

## 🔗 File References

- **admin-script.js**: Slot definitions, admin movement logic, properties panel
- **booking-script.js**: Slot rendering, status-based styling, auto-sync
- **admin.html**: Floor plan editor container with CSS Grid
- **booking.html**: User floor plan canvas with CSS Grid

---

## 🐛 Troubleshooting

**Q: Table not moving?**
A: Check if slot is empty. Refresh page if needed.

**Q: User still sees occupied table?**
A: Auto-sync happens every 30 seconds. Manually refresh if urgent.

**Q: Slots not displaying in grid?**
A: Verify CSS Grid properties on canvas element.

**Q: Mobile layout broken?**
A: CSS Grid is responsive by default. Check for viewport meta tag.

---

## 🎓 Learning Resources

- CSS Grid: https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Grid_Layout
- Flexbox: https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Flexible_Box_Layout
- Responsive Design: https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout/Responsive_Design
