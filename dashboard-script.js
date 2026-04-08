// ========================================
// SEVGYUPSAL - USER DASHBOARD JAVASCRIPT
// ========================================

document.addEventListener('DOMContentLoaded', function() {

    // ========================================
    // AUTHENTICATION CHECK
    // ========================================
    let currentUser = null;
    let userReservations = [];
    let reservationToCancel = null;

    function safeJSON(json, fallback = null) {
        if (!json) return fallback;
        try { return JSON.parse(json); } catch (err) { console.error('safeJSON parse error:', err, json); return fallback; }
    }

    function isValidEmail(email) {
        return /\S+@\S+\.\S+/.test(email);
    }
    function isValidPhone(phone) {
        return /^\+?[0-9\-\s]{7,15}$/.test(phone);
    }

    function checkAuthentication() {
        const savedUser = localStorage.getItem('sevgyupsal_user');
        if (!savedUser) {
            window.location.href = 'index.html';
            return false;
        }
        currentUser = safeJSON(savedUser);
        return true;
    }

    async function checkAuthenticationAPI() {
        try {
            const result = await API.Auth.checkSession();
            if (!result.success) {
                window.location.href = 'index.html';
                return false;
            }
            currentUser = result.user;
            API.storeUserSession(result.user);
            return true;
        } catch (error) {
            window.location.href = 'index.html';
            return false;
        }
    }

    // Check auth on load
    (async () => {
        if (!(await checkAuthenticationAPI())) return;

    // ========================================
    // INITIALIZE DASHBOARD
    // ========================================
    async function initializeDashboard() {
        // Update user name displays
        document.getElementById('userName').textContent = currentUser.firstName || 'User';
        document.getElementById('dashboardUserName').textContent = currentUser.firstName || 'User';

        // Load reservations
        await loadReservations();

        // Pre-fill profile form
        prefillProfileForm();
    }

    // ========================================
    // LOAD RESERVATIONS
    // ========================================
    async function loadReservations() {
        try {
            const reservations = await API.Reservations.getAll({ user_id: currentUser.id });
            userReservations = reservations;

            // Sort by date (newest first)
            userReservations.sort((a, b) => {
                const da = `${a.date}T${normalizeTimeForDateInput(a.time)}`;
                const db = `${b.date}T${normalizeTimeForDateInput(b.time)}`;
                return new Date(db) - new Date(da);
            });

            renderReservations(userReservations);
            updateStats();
        } catch (error) {
            console.error('Failed to load reservations:', error);
            showNotification('Failed to load reservations. Please try again.', 'error');
        }
    }

    function normalizeTimeForDateInput(t) {
        if (!t) return '00:00:00';
        const s = String(t).trim();
        return s.length === 5 ? s + ':00' : s;
    }

    function getReservationEndDateTime(res) {
        if (res.endTime) {
            return new Date(`${res.date}T${normalizeTimeForDateInput(res.endTime)}`);
        }
        const start = new Date(`${res.date}T${normalizeTimeForDateInput(res.time)}`);
        return new Date(start.getTime() + (res.durationMinutes || 60) * 60 * 1000);
    }

    function getReservationTimelineCategory(res) {
        if (res.status === 'cancelled') return 'cancelled';
        if (getReservationEndDateTime(res) < new Date()) return 'completed';
        return 'upcoming';
    }

    function getReservationStatusBadge(res) {
        if (res.status === 'cancelled') return { css: 'cancelled', text: 'Cancelled' };
        if (getReservationEndDateTime(res) < new Date()) return { css: 'completed', text: 'Completed' };
        if (res.status === 'pending') return { css: 'pending', text: 'Awaiting confirmation' };
        if (res.status === 'confirmed') return { css: 'confirmed', text: 'Confirmed' };
        return { css: 'upcoming', text: res.status || 'Scheduled' };
    }

    function formatTimeSlot(res) {
        const a = String(res.time || '').substring(0, 5);
        const b = res.endTime ? String(res.endTime).substring(0, 5) : '';
        if (b) return `${a} – ${b}`;
        return a;
    }

    // ========================================
    // RENDER RESERVATIONS
    // ========================================
    function renderReservations(reservations) {
        const container = document.getElementById('reservationsList');
        const emptyState = document.getElementById('emptyState');

        // Clear existing cards (except empty state)
        const existingCards = container.querySelectorAll('.reservation-card');
        existingCards.forEach(card => card.remove());

        if (reservations.length === 0) {
            emptyState.style.display = 'block';
            return;
        }

        emptyState.style.display = 'none';

        reservations.forEach(reservation => {
            const card = createReservationCard(reservation);
            container.appendChild(card);
        });
    }

    function createReservationCard(reservation) {
        const date = new Date(reservation.date + 'T12:00:00');
        const timeline = getReservationTimelineCategory(reservation);
        const badge = getReservationStatusBadge(reservation);
        const canCancel = timeline === 'upcoming' && reservation.status !== 'cancelled';

        const card = document.createElement('div');
        card.className = `reservation-card ${timeline}`;
        card.setAttribute('data-reservation-code', reservation.reservationCode);

        card.innerHTML = `
            <div class="reservation-date">
                <div class="date-day">${date.getDate()}</div>
                <div class="date-month">${date.toLocaleString('default', { month: 'short' })}</div>
                <div class="date-year">${date.getFullYear()}</div>
            </div>
            <div class="reservation-details">
                <span class="reservation-code">${reservation.reservationCode}</span>
                <div class="reservation-info">
                    <span class="info-item">
                        <span class="info-icon">🕐</span>
                        ${formatTimeSlot(reservation)} (${reservation.durationMinutes || 60} min)
                    </span>
                    <span class="info-item">
                        <span class="info-icon">👥</span>
                        ${reservation.guests} Guests
                    </span>
                    <span class="info-item">
                        <span class="info-icon">🪑</span>
                        Table ${reservation.tableId}
                    </span>
                    <span class="info-item">
                        <span class="info-icon">📍</span>
                        ${reservation.tableType || 'Standard'}
                    </span>
                </div>
                <span class="reservation-status status-${badge.css}">${badge.text}</span>
            </div>
            <div class="reservation-actions">
                <button class="btn-action btn-view" aria-label="View details">
                    View Details
                </button>
                ${canCancel ? `
                    <button class="btn-action btn-cancel" aria-label="Cancel reservation">
                        Cancel
                    </button>
                ` : ''}
            </div>
        `;

        const viewBtn = card.querySelector('.btn-view');
        if (viewBtn) viewBtn.addEventListener('click', () => viewReservation(reservation.reservationCode));
        if (canCancel) {
            const cancelBtn = card.querySelector('.btn-cancel');
            if (cancelBtn) cancelBtn.addEventListener('click', () => showCancelModal(reservation.reservationCode));
        }

        return card;
    }

    // ========================================
    // FILTER TABS
    // ========================================
    const filterTabs = document.querySelectorAll('.filter-tab');

    filterTabs.forEach(tab => {
        tab.addEventListener('click', function(e) {
            e && e.preventDefault();
            // Update active state
            filterTabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');

            const filter = this.getAttribute('data-filter');
            filterReservations(filter);
        });
    });

    function filterReservations(filter) {
        if (filter === 'all') {
            renderReservations(userReservations);
            return;
        }
        if (filter === 'upcoming') {
            const filtered = userReservations.filter((res) => getReservationTimelineCategory(res) === 'upcoming');
            renderReservations(filtered);
            return;
        }
        if (filter === 'cancelled') {
            const filtered = userReservations.filter((res) => res.status === 'cancelled');
            renderReservations(filtered);
            return;
        }
        renderReservations(userReservations);
    }

    // ========================================
    // UPDATE STATS
    // ========================================
    function updateStats() {
        const upcoming = userReservations.filter((res) => getReservationTimelineCategory(res) === 'upcoming').length;
        const pendingLive = userReservations.filter(
            (res) => res.status === 'pending' && getReservationTimelineCategory(res) === 'upcoming'
        ).length;
        const completed = userReservations.filter((res) => getReservationTimelineCategory(res) === 'completed').length;

        document.getElementById('upcomingCount').textContent = upcoming;
        document.getElementById('completedCount').textContent = completed;
        const hint = document.getElementById('pendingApprovalHint');
        if (hint) {
            hint.textContent = pendingLive ? `${pendingLive} awaiting restaurant approval` : '';
        }

        if (currentUser.signupTime) {
            const year = new Date(currentUser.signupTime).getFullYear();
            document.getElementById('memberSince').textContent = year;
        }
    }

    // ========================================
    // VIEW RESERVATION
    // ========================================
    window.viewReservation = function(reservationCode) {
        const reservation = userReservations.find(res => res.reservationCode === reservationCode);
        if (!reservation) return;

        // Create and show modal with full details
        const b = getReservationStatusBadge(reservation);
        showNotification(
            `Reservation ${reservation.reservationCode}\n` +
                `Status: ${b.text}\n` +
                `Date: ${reservation.date}\n` +
                `Time: ${formatTimeSlot(reservation)} (${reservation.durationMinutes || 60} min)\n` +
                `Table: ${reservation.tableId}\n` +
                `Guests: ${reservation.guests}\n` +
                `${reservation.firstName} ${reservation.lastName}`,
            'info'
        );
    };

    // ========================================
    // CANCEL RESERVATION
    // ========================================
    window.showCancelModal = function(reservationCode) {
        reservationToCancel = reservationCode;
        const cancelModalEl = document.getElementById('cancelModal');
        const cancelModal = bootstrap.Modal.getOrCreateInstance(cancelModalEl);
        cancelModal.show();
    };

    const confirmCancelBtn = document.getElementById('confirmCancel');
    if (confirmCancelBtn) {
        confirmCancelBtn.addEventListener('click', async function(e) {
            e && e.preventDefault();
            if (!reservationToCancel) return;

            try {
                await API.Reservations.cancel(reservationToCancel);

                // Reload reservations
                await loadReservations();

                // Close modal
                const cancelModal = bootstrap.Modal.getOrCreateInstance(document.getElementById('cancelModal'));
                cancelModal.hide();

                showNotification('Reservation cancelled successfully', 'success');
            } catch (error) {
                showNotification('Failed to cancel reservation. Please try again.', 'error');
            }

            reservationToCancel = null;
        });
    }

    // ========================================
    // PROFILE SETTINGS
    // ========================================
    function prefillProfileForm() {
        document.getElementById('profileFirstName').value = currentUser.firstName || '';
        document.getElementById('profileLastName').value = currentUser.lastName || '';
        document.getElementById('profileEmail').value = currentUser.email || '';
        document.getElementById('profilePhone').value = currentUser.phone || '';
        document.getElementById('profileDietary').value = currentUser.dietary || '';
    }

    // Profile settings button
    const profileSettingsBtn = document.getElementById('profileSettings');
    if (profileSettingsBtn) {
        profileSettingsBtn.addEventListener('click', function(e) {
            e.preventDefault();
            const profileModalEl = document.getElementById('profileModal');
            const profileModal = bootstrap.Modal.getOrCreateInstance(profileModalEl);
            profileModal.show();
        });
    }

    // Profile form submit
    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
        profileForm.addEventListener('submit', function(e) {
            e.preventDefault();

            // validation
            const emailVal = document.getElementById('profileEmail').value;
            const phoneVal = document.getElementById('profilePhone').value;
            if (!isValidEmail(emailVal)) {
                showNotification('Please enter a valid email address.', 'error');
                return;
            }
            if (!isValidPhone(phoneVal)) {
                showNotification('Please enter a valid phone number.', 'error');
                return;
            }

            // Update user data
            currentUser.firstName = document.getElementById('profileFirstName').value;
            currentUser.lastName = document.getElementById('profileLastName').value;
            currentUser.email = emailVal;
            currentUser.phone = phoneVal;
            currentUser.dietary = document.getElementById('profileDietary').value;

            // Update session storage
            API.storeUserSession(currentUser);

            // Update UI
            document.getElementById('userName').textContent = currentUser.firstName;
            document.getElementById('dashboardUserName').textContent = currentUser.firstName;

            // Close modal
            const profileModal = bootstrap.Modal.getOrCreateInstance(document.getElementById('profileModal'));
            profileModal.hide();

            showNotification('Profile updated successfully!', 'success');
        });
    }

    // ========================================
    // LOGOUT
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
            white-space: pre-line;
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
    initializeDashboard();

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            loadReservations();
        }
    });
    setInterval(() => loadReservations(), 25000);

    console.log('🥩 Sevgyupsal Dashboard Loaded Successfully!');
    })();
});