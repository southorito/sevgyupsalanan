// ========================================
// SEVGYUPSAL - BOOKING PAGE JAVASCRIPT
// Interactive Floor Plan & Reservation System
// ========================================

document.addEventListener('DOMContentLoaded', function() {

    // ========================================
    // AUTHENTICATION CHECK
    // ========================================
    let currentUser = null;

    function safeJSON(json, fallback = null) {
        if (!json) return fallback;
        try { return JSON.parse(json); }
        catch (err) { console.error('safeJSON parse error:', err, json); return fallback; }
    }

    function isValidEmail(email) {
        return /\S+@\S+\.\S+/.test(email);
    }
    function isValidPhone(phone) {
        return /^\+?[0-9\-\s]{7,15}$/.test(phone);
    }

    async function checkAuthentication() {
        try {
            const result = await API.Auth.checkSession();
            if (!result.success) {
                window.location.href = 'index.html';
                return false;
            }
            currentUser = result.user;
            API.storeUserSession(result.user);
            updateUIForLoggedInUser();
            return true;
        } catch (error) {
            window.location.href = 'index.html';
            return false;
        }
    }

    function updateUIForLoggedInUser() {
        const userName = document.getElementById('userName');
        if (userName && currentUser) {
            userName.textContent = currentUser.firstName || 'User';
        }

        if (currentUser) {
            const resFirstName = document.getElementById('resFirstName');
            const resLastName = document.getElementById('resLastName');
            const resEmail = document.getElementById('resEmail');
            const resPhone = document.getElementById('resPhone');
            
            if (resFirstName) resFirstName.value = currentUser.firstName || '';
            if (resLastName) resLastName.value = currentUser.lastName || '';
            if (resEmail) resEmail.value = currentUser.email || '';
            if (resPhone) resPhone.value = currentUser.phone || '';
        }
    }

    // Initialize authentication check
    (async () => {
        if (!(await checkAuthentication())) return;

        // ========================================
        // LOGOUT HANDLER
        // ========================================
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async function(e) {
                e.preventDefault();
                try {
                    await API.Auth.logout();
                    API.clearUserSession();
                    window.location.href = 'index.html';
                } catch (error) {
                    console.error('Logout error:', error);
                    // Still redirect even if API fails
                    window.location.href = 'index.html';
                }
            });
        }

    // Back to Home button (success modal)
    const backHomeBtn = document.getElementById('backHomeBtn');
    if (backHomeBtn) {
        backHomeBtn.addEventListener('click', function(e) {
            e && e.preventDefault();
            window.location.href = 'index.html';
        });
    }

    // ========================================
    // DATE & TIME PICKERS
    // ========================================
    let datePicker;
    if (document.getElementById('datePicker')) {
        datePicker = flatpickr('#datePicker', {
            minDate: 'today',
            maxDate: new Date().fp_incr(30),
            dateFormat: 'Y-m-d',
            theme: 'dark'
        });
    }

    // Slot-based layout system (must match admin-script.js)
    const SLOT_CONFIG = {
        layout: 'grid',
        rows: 4,
        cols: 6,
        slots: [
            // Row A (Window/Front)
            { id: 'A1', name: 'Window 1', zone: 'Front', capacity: 2 },
            { id: 'A2', name: 'Window 2', zone: 'Front', capacity: 2 },
            { id: 'A3', name: 'Window 3', zone: 'Front', capacity: 4 },
            { id: 'A4', name: 'Window 4', zone: 'Front', capacity: 4 },
            { id: 'A5', name: 'Window 5', zone: 'Front', capacity: 2 },
            { id: 'A6', name: 'Window 6', zone: 'Front', capacity: 2 },
            // Row B (Left Wall)
            { id: 'B1', name: 'Left Booth 1', zone: 'Left', capacity: 4 },
            { id: 'B2', name: 'Left Booth 2', zone: 'Left', capacity: 4 },
            { id: 'B3', name: 'Center 1', zone: 'Center', capacity: 2 },
            { id: 'B4', name: 'Center 2', zone: 'Center', capacity: 2 },
            { id: 'B5', name: 'Right 1', zone: 'Right', capacity: 2 },
            { id: 'B6', name: 'Right 2', zone: 'Right', capacity: 4 },
            // Row C (Center Section)
            { id: 'C1', name: 'Left Booth 3', zone: 'Left', capacity: 4 },
            { id: 'C2', name: 'Center 3', zone: 'Center', capacity: 4 },
            { id: 'C3', name: 'Center 4', zone: 'Center', capacity: 2 },
            { id: 'C4', name: 'Center 5', zone: 'Center', capacity: 2 },
            { id: 'C5', name: 'Right 3', zone: 'Right', capacity: 4 },
            { id: 'C6', name: 'Right 4', zone: 'Right', capacity: 2 },
            // Row D (Back/VIP Section)
            { id: 'D1', name: 'Group Table 1', zone: 'Back', capacity: 6 },
            { id: 'D2', name: 'Group Table 2', zone: 'Back', capacity: 6 },
            { id: 'D3', name: 'VIP 1', zone: 'VIP', capacity: 6 },
            { id: 'D4', name: 'VIP 2', zone: 'VIP', capacity: 8 },
            { id: 'D5', name: 'Group Table 3', zone: 'Back', capacity: 6 },
            { id: 'D6', name: 'Empty', zone: 'Back', capacity: 0 }
        ]
    };

    let tables = [];
    let availableTableIds = null; // Set of table ids free for chosen slot
    let availabilityChecked = false;
    let tablesSyncTimer = null;
    let selectedTable = null;
    let selectedDate = null;
    let selectedTime = null;
    let selectedGuests = null;

    function normalizeTimeForApi(t) {
        if (!t) return t;
        const s = String(t).trim();
        if (s.length === 5 && s.indexOf(':') === 2) return s + ':00';
        return s;
    }

    function getEffectiveStatus(table) {
        const guests = selectedGuests ? parseInt(selectedGuests, 10) : 0;
        if (table.status === 'maintenance') return 'maintenance';
        if (table.status === 'occupied') return 'occupied';
        if (guests > 0 && table.capacity < guests) return 'too-small';
        if (availabilityChecked && availableTableIds) {
            return availableTableIds.has(table.id) ? 'available' : 'reserved';
        }
        if (table.status === 'reserved') return 'reserved';
        return 'available';
    }

    function statusLabel(st) {
        const map = {
            available: 'AVAILABLE',
            reserved: 'BOOKED',
            occupied: 'IN USE',
            maintenance: 'CLOSED',
            'too-small': 'TOO SMALL',
            selected: 'SELECTED'
        };
        return map[st] || String(st).toUpperCase();
    }

    async function syncTablesFromServer(silent) {
        try {
            tables = await API.Tables.getAll();
            if (selectedTable) {
                const sid = selectedTable.id;
                selectedTable = tables.find((t) => t.id === sid) || null;
            }
            if (availabilityChecked && selectedDate && selectedTime && selectedGuests) {
                const list = await API.Reservations.getAvailableTables(
                    selectedDate,
                    normalizeTimeForApi(selectedTime),
                    selectedGuests,
                    60
                );
                availableTableIds = new Set(list.map((t) => t.id));
            } else {
                availableTableIds = null;
            }
            if (selectedTable && getEffectiveStatus(selectedTable) !== 'available') {
                selectedTable = null;
                const proceedBookingBtn = document.getElementById('proceedBooking');
                if (proceedBookingBtn) proceedBookingBtn.disabled = true;
                const noSelection = document.querySelector('.no-selection');
                const selectedInfo = document.getElementById('selectedTableInfo');
                if (noSelection && selectedInfo) {
                    selectedInfo.classList.add('d-none');
                    noSelection.parentElement.classList.remove('d-none');
                }
                if (!silent) {
                    showNotification('That table is no longer free for this time. Please pick another.', 'warning');
                }
            }
            renderFloorPlan();
            updateSidebar();
        } catch (error) {
            console.error('Failed to sync tables:', error);
            if (!silent) {
                showNotification('Failed to load floor plan. Please refresh.', 'error');
            }
        }
    }

    function startTablesPolling() {
        if (tablesSyncTimer) return;
        tablesSyncTimer = setInterval(() => {
            syncTablesFromServer(true);
        }, 6000);
    }

    async function initialLoadTables() {
        await syncTablesFromServer(true);
        startTablesPolling();
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                syncTablesFromServer(true);
            }
        });
    }

    // ========================================
    // RENDER FLOOR PLAN
    // ========================================
    function renderFloorPlan() {
        const canvas = document.getElementById('floorPlanCanvas');
        if (!canvas) {
            console.error('Floor plan canvas not found!');
            return;
        }
        
        // Create slot-based grid
        canvas.innerHTML = '';
        canvas.style.display = 'grid';
        canvas.style.gridTemplateColumns = `repeat(${SLOT_CONFIG.cols}, 1fr)`;
        canvas.style.gridTemplateRows = `repeat(${SLOT_CONFIG.rows}, auto)`;
        canvas.style.gap = '15px';
        canvas.style.padding = '20px';

        // Render slots with tables
        SLOT_CONFIG.slots.forEach((slot) => {
            const slotDiv = document.createElement('div');
            slotDiv.id = `booking-slot-${slot.id}`;
            slotDiv.className = 'booking-slot';
            slotDiv.setAttribute('data-slot-id', slot.id);
            slotDiv.style.cssText = `
                border: 2px solid #ddd;
                border-radius: 8px;
                padding: 10px;
                min-height: 100px;
                background: #f9f9f9;
                display: flex;
                align-items: center;
                justify-content: center;
                position: relative;
            `;
            
            // Find table in this slot
            const table = tables.find(t => t.slotId === slot.id);
            
            if (table) {
                const tableEl = document.createElement('div');
                const eff = getEffectiveStatus(table);
                const isSelected = selectedTable && selectedTable.id === table.id;
                const displayStatus = isSelected && eff === 'available' ? 'selected' : eff;
                const isClickable = eff === 'available';

                const shape = table.shape || 'rect';
                const vipClass = table.id === 'T-18' || table.id === 'T-19' ? ' booking-table-vip' : '';
                tableEl.className = `booking-table table-${shape} status-${displayStatus}${vipClass}`;
                tableEl.setAttribute('data-table-id', table.id);
                tableEl.style.cssText = `
                    width: 90%;
                    min-height: 90px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    font-weight: bold;
                    transition: transform 0.2s ease, box-shadow 0.2s ease;
                `;

                tableEl.innerHTML = `
                    <span style="font-size: 16px;">${table.id}</span>
                    <span style="font-size: 12px;">${table.capacity} seats</span>
                    <span style="font-size: 10px; opacity: 0.85;">${statusLabel(displayStatus)}</span>
                `;

                if (isClickable) {
                    tableEl.addEventListener('click', function(e) {
                        e.preventDefault();
                        e.stopPropagation();
                        selectTable(table);
                    });
                }

                slotDiv.appendChild(tableEl);
            } else {
                // Empty slot
                const emptyDiv = document.createElement('div');
                emptyDiv.style.cssText = `
                    color: #ccc;
                    font-size: 12px;
                    text-align: center;
                `;
                emptyDiv.textContent = 'Empty';
                slotDiv.appendChild(emptyDiv);
            }
            
            canvas.appendChild(slotDiv);
        });
    }
    
    // ========================================
    // ADD FLOOR PLAN FEATURES
    // ========================================
    function addFloorPlanFeatures(canvas) {
        // Entrance
        const entrance = document.createElement('div');
        entrance.className = 'floor-feature entrance';
        entrance.innerHTML = '<span>🚪 ENTRANCE</span>';
        entrance.style.left = '150px';
        entrance.style.top = '-5px';
        canvas.appendChild(entrance);

        // Bar counter
        const bar = document.createElement('div');
        bar.className = 'floor-feature bar-counter';
        bar.innerHTML = '<span class="bar-label">BAR</span>';
        bar.style.left = '380px';
        bar.style.top = '100px';
        bar.style.width = '100px';
        bar.style.height = '180px';
        canvas.appendChild(bar);

        // Grill Station
        const kitchen = document.createElement('div');
        kitchen.className = 'floor-feature kitchen-area';
        kitchen.innerHTML = '<span class="kitchen-label">🔥 GRILL</span>';
        kitchen.style.left = '380px';
        kitchen.style.top = '320px';
        kitchen.style.width = '90px';
        kitchen.style.height = '120px';
        canvas.appendChild(kitchen);

        // Divider wall
        const wall = document.createElement('div');
        wall.className = 'wall vertical';
        wall.style.left = '130px';
        wall.style.top = '110px';
        wall.style.height = '180px';
        canvas.appendChild(wall);

        // VIP Label
        const vipLabel = document.createElement('div');
        vipLabel.className = 'section-label vip-label';
        vipLabel.textContent = 'VIP SECTION';
        vipLabel.style.left = '310px';
        vipLabel.style.top = '340px';
        canvas.appendChild(vipLabel);

        // Main Dining Label
        const centerLabel = document.createElement('div');
        centerLabel.className = 'section-label';
        centerLabel.textContent = 'MAIN DINING';
        centerLabel.style.left = '170px';
        centerLabel.style.top = '105px';
        canvas.appendChild(centerLabel);
    }

    // ========================================
    // SELECT TABLE
    // ========================================
    function selectTable(table) {
        if (getEffectiveStatus(table) !== 'available') {
            showNotification('This table is not available for your party size and time.', 'error');
            return;
        }
        selectedTable = table;
        renderFloorPlan();
        updateSidebar();

        const proceedBtn = document.getElementById('proceedBooking');
        if (proceedBtn) {
            proceedBtn.disabled = false;
        }
    }

    // ========================================
    // UPDATE SIDEBAR
    // ========================================
    function updateSidebar() {
        const noSelection = document.querySelector('.no-selection');
        const selectedInfo = document.getElementById('selectedTableInfo');

        if (!noSelection || !selectedInfo) return;

        if (selectedTable) {
            noSelection.parentElement.classList.add('d-none');
            selectedInfo.classList.remove('d-none');

            const elTableId = document.getElementById('selectedTableId');
            const elCapacity = document.getElementById('selectedTableCapacity');
            const elLocation = document.getElementById('selectedTableLocation');
            const elDate = document.getElementById('selectedDate');
            const elTime = document.getElementById('selectedTime');
            const elGuests = document.getElementById('selectedGuests');

            if (elTableId) elTableId.textContent = selectedTable.id;
            if (elCapacity) elCapacity.textContent = selectedTable.capacity + ' seats';
            if (elLocation) elLocation.textContent = selectedTable.location;
            if (elDate) elDate.textContent = selectedDate || '-';
            if (elTime) elTime.textContent = selectedTime || '-';
            if (elGuests) elGuests.textContent = selectedGuests || '-';
        }
    }

    // ========================================
    // CHECK AVAILABILITY
    // ========================================
    const checkBtn = document.getElementById('checkAvailability');
    if (checkBtn) {
        checkBtn.addEventListener('click', function(e) {
            e && e.preventDefault();
            const dateEl = document.getElementById('datePicker');
            const timeEl = document.getElementById('timePicker');
            const guestsEl = document.getElementById('guestCount');

            selectedDate = dateEl ? dateEl.value : null;
            selectedTime = timeEl ? timeEl.value : null;
            selectedGuests = guestsEl ? guestsEl.value : null;

            if (!selectedDate || !selectedTime || !selectedGuests) {
                showNotification('Please select date, time, and number of guests', 'error');
                return;
            }

            checkBtn.textContent = 'Checking...';
            checkBtn.disabled = true;

            availabilityChecked = true;
            syncTablesFromServer(true)
                .then(() => {
                    checkBtn.textContent = 'Check Availability';
                    checkBtn.disabled = false;
                    showNotification('Live availability loaded. Booked tables show as BOOKED.', 'success');
                })
                .catch(() => {
                    checkBtn.textContent = 'Check Availability';
                    checkBtn.disabled = false;
                    showNotification('Could not load availability. Try again.', 'error');
                });
        });
    }

    // ========================================
    // PROCEED TO RESERVATION
    // ========================================
    const proceedBtn = document.getElementById('proceedBooking');
    if (proceedBtn) {
        proceedBtn.addEventListener('click', function(e) {
            e && e.preventDefault();
            if (!availabilityChecked) {
                showNotification('Click Check Availability first so we can load live bookings.', 'error');
                return;
            }
            if (!selectedTable || !selectedDate || !selectedTime) {
                showNotification('Please complete all selections', 'error');
                return;
            }
            if (getEffectiveStatus(selectedTable) !== 'available') {
                showNotification('That table is no longer available. Refresh and pick another.', 'error');
                return;
            }

            const modalTableId = document.getElementById('modalTableId');
            const modalDate = document.getElementById('modalDate');
            const modalTime = document.getElementById('modalTime');
            const modalGuests = document.getElementById('modalGuests');
            const modalTableType = document.getElementById('modalTableType');

            if (modalTableId) modalTableId.textContent = selectedTable.id;
            if (modalDate) modalDate.textContent = selectedDate;
            if (modalTime) modalTime.textContent = selectedTime;
            if (modalGuests) modalGuests.textContent = selectedGuests + ' People';
            if (modalTableType) modalTableType.textContent = selectedTable.type + ' (' + selectedTable.location + ')';

            const reservationModalEl = document.getElementById('reservationModal');
            if (reservationModalEl) {
                const reservationModal = bootstrap.Modal.getOrCreateInstance(reservationModalEl);
                reservationModal.show();
            }
        });
    }

    // ========================================
    // RESERVATION FORM SUBMIT
    // ========================================
    const reservationForm = document.getElementById('reservationForm');
    if (reservationForm) {
        reservationForm.addEventListener('submit', async function(e) {
            e && e.preventDefault();
            e.preventDefault();

            // ensure selection completed
            if (!availabilityChecked || !selectedTable || !selectedDate || !selectedTime) {
                showNotification('Please run Check Availability and select a free table before confirming.', 'error');
                return;
            }
            if (getEffectiveStatus(selectedTable) !== 'available') {
                showNotification('This table was just booked. Choose another table.', 'error');
                return;
            }

            // validate inputs
            const emailVal = document.getElementById('resEmail').value;
            const phoneVal = document.getElementById('resPhone').value;
            if (!isValidEmail(emailVal)) {
                showNotification('Please enter a valid email address.', 'error');
                return;
            }
            if (!isValidPhone(phoneVal)) {
                showNotification('Please enter a valid phone number.', 'error');
                return;
            }

            const submitBtn = reservationForm.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.textContent = 'Confirming...';
                submitBtn.disabled = true;
            }

            try {
                const reservationData = {
                    tableId: selectedTable.id,
                    firstName: currentUser.firstName || '',
                    lastName: currentUser.lastName || '',
                    email: currentUser.email || emailVal,
                    phone: phoneVal,
                    date: selectedDate,
                    time: normalizeTimeForApi(selectedTime),
                    partySize: parseInt(selectedGuests, 10),
                    durationMinutes: 60,
                    specialRequests: document.getElementById('resRequests').value || ''
                };

                const result = await API.Reservations.create(reservationData);

                if (result.success) {
                    // Close reservation modal
                    const reservationModalEl = document.getElementById('reservationModal');
                    if (reservationModalEl) {
                        const reservationModal = bootstrap.Modal.getOrCreateInstance(reservationModalEl);
                        reservationModal.hide();
                    }

                    selectedTable = null;
                    const proceedAfter = document.getElementById('proceedBooking');
                    if (proceedAfter) proceedAfter.disabled = true;
                    await syncTablesFromServer(true);

                    // Show reservation code in success modal
                    const reservationCodeEl = document.getElementById('reservationCode');
                    if (reservationCodeEl) {
                        reservationCodeEl.textContent = result.reservationCode || result.reservationNumber || '';
                    }

                    const successModalEl = document.getElementById('successModal');
                    if (successModalEl) {
                        const successModal = bootstrap.Modal.getOrCreateInstance(successModalEl);
                        successModal.show();
                    }

                    showNotification('Reservation created successfully!', 'success');
                } else {
                    showNotification('Failed to create reservation. Please try again.', 'error');
                }
            } catch (error) {
                console.error('Reservation creation error:', error);
                showNotification(error.message || 'Failed to create reservation. Please try again.', 'error');
            } finally {
                if (submitBtn) {
                    submitBtn.textContent = 'Confirm Reservation';
                    submitBtn.disabled = false;
                }
            }
        });
    }

    // ========================================
    // NOTIFICATION SYSTEM
    // ========================================
    function showNotification(message, type = 'info') {
        const existing = document.querySelector('.custom-notification');
        if (existing) existing.remove();

        let bgGradient, borderColor, icon;
        switch(type) {
            case 'success':
                bgGradient = 'linear-gradient(135deg, #28a745 0%, #20c997 100%)';
                borderColor = '#28a745';
                icon = '✅';
                break;
            case 'warning':
                bgGradient = 'linear-gradient(135deg, #fd7e14 0%, #e36402 100%)';
                borderColor = '#fd7e14';
                icon = '⚠️';
                break;
            case 'error':
                bgGradient = 'linear-gradient(135deg, #dc3545 0%, #c82333 100%)';
                borderColor = '#dc3545';
                icon = '❌';
                break;
            default:
                bgGradient = 'linear-gradient(135deg, #770404 0%, #C90606 100%)';
                borderColor = '#FFD500';
                icon = '🔔';
        }

        const notification = document.createElement('div');
        notification.className = 'custom-notification';
        notification.innerHTML = `
            <div class="notification-content">
                <span class="notification-icon">${icon}</span>
                <span class="notification-text">${message}</span>
                <button class="notification-close">&times;</button>
            </div>
        `;

        notification.style.cssText = `
            position: fixed;
            top: 100px;
            right: 20px;
            background: ${bgGradient};
            color: white;
            padding: 20px 25px;
            border-radius: 10px;
            box-shadow: 0 5px 20px rgba(0,0,0,0.3);
            z-index: 9999;
            max-width: 400px;
            animation: slideIn 0.3s ease;
            border: 1px solid ${borderColor};
        `;

        if (!document.getElementById('notification-styles')) {
            const style = document.createElement('style');
            style.id = 'notification-styles';
            style.textContent = `
                @keyframes slideIn {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                @keyframes slideOut {
                    from { transform: translateX(0); opacity: 1; }
                    to { transform: translateX(100%); opacity: 0; }
                }
                .notification-content {
                    display: flex;
                    align-items: center;
                    gap: 15px;
                }
                .notification-icon {
                    font-size: 1.5rem;
                }
                .notification-text {
                    flex: 1;
                    font-size: 0.95rem;
                }
                .notification-close {
                    background: none;
                    border: none;
                    color: white;
                    font-size: 1.5rem;
                    cursor: pointer;
                    padding: 0;
                    width: 30px;
                    height: 30px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 50%;
                    transition: background 0.3s;
                }
                .notification-close:hover {
                    background: rgba(255,255,255,0.2);
                }
            `;
            document.head.appendChild(style);
        }

        document.body.appendChild(notification);

        notification.querySelector('.notification-close').addEventListener('click', () => {
            notification.style.animation = 'slideOut 0.3s ease forwards';
            setTimeout(() => notification.remove(), 300);
        });

        setTimeout(() => {
            if (notification.parentNode) {
                notification.style.animation = 'slideOut 0.3s ease forwards';
                setTimeout(() => notification.remove(), 300);
            }
        }, 5000);
    }

    // ========================================
    // INITIALIZE
    // ========================================
    initialLoadTables();

    console.log('🥩 Sevgyupsal Booking Page Loaded Successfully!');
    })();
});