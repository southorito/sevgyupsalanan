// ========================================
// SEVGYUPSAL - ADMIN DASHBOARD JAVASCRIPT
// Backend Simulation with LocalStorage
// ========================================

document.addEventListener('DOMContentLoaded', function() {
    
    // safe JSON parser (returns fallback when parsing fails)
    function safeJSON(json, fallback = null) {
        if (!json) return fallback;
        try {
            return JSON.parse(json);
        } catch (err) {
            console.error('safeJSON parse error:', err, json);
            return fallback;
        }
    }

    // simple debounce helper for search inputs
    function debounce(fn, delay = 300) {
        let timer;
        return function(...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), delay);
        };
    }

    // basic validation helpers
    function isValidEmail(email) {
        return /\S+@\S+\.\S+/.test(email);
    }
    function isValidPhone(phone) {
        return /^\+?[0-9\-\s]{7,15}$/.test(phone);
    }

    // ensure anchor navigation works across pages
    document.querySelectorAll('.btn-reserve-nav').forEach(el => {
        el.addEventListener('click', function(e) {
            if (!window.location.pathname.endsWith('index.html') && window.location.pathname !== '/') {
                e.preventDefault();
                window.location.href = 'index.html#reserve';
            }
        });
    });

    // ========================================
    // ADMIN AUTHENTICATION
    // ========================================
    const ADMIN_CREDENTIALS = {
        username: 'admin',
        password: 'sevgyupsal2024'
    };
    
    let isAdminLoggedIn = false;
    let currentSection = 'dashboard';
    let selectedTableElement = null;
    let isAddingTable = false;
    
    // Check existing admin session
    async function checkAdminSession() {
        try {
            const result = await API.Auth.checkSession();
            if (result.success && result.user_type === 'admin') {
                showDashboard();
            }
        } catch (error) {
            console.log('No admin session:', error.message);
        }
    }
    
    // Admin Login Handler
    const adminLoginForm = document.getElementById('adminLoginForm');
    if (adminLoginForm) {
        adminLoginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const username = document.getElementById('adminUsername').value;
            const password = document.getElementById('adminPassword').value;
            
            try {
                const result = await API.Auth.adminLogin(username, password);
                if (result.success) {
                    sessionStorage.setItem('sevgyupsal_admin', 'true');
                    showDashboard();
                    showToast('Welcome back, Administrator!', 'success');
                } else {
                    showToast('Invalid credentials. Please try again.', 'error');
                }
            } catch (error) {
                showToast(error.message || 'Login failed', 'error');
            }
        });
    }
    
    // Show Dashboard
    async function showDashboard() {
        const overlay = document.getElementById('adminLoginOverlay');
        const dashboard = document.getElementById('adminDashboard');
        
        if (overlay) overlay.style.display = 'none';
        if (dashboard) dashboard.classList.remove('d-none');
        
        isAdminLoggedIn = true;
        await initializeDashboard();
    }
    
    // Admin Logout
    const adminLogoutBtn = document.getElementById('adminLogoutBtn');
    if (adminLogoutBtn) {
        adminLogoutBtn.addEventListener('click', async function(e) {
            e.preventDefault && e.preventDefault();
            try {
                await API.Auth.logout();
                sessionStorage.removeItem('sevgyupsal_admin');
                location.reload();
            } catch (error) {
                console.error('Admin logout error:', error);
                // Still reload even if API fails
                location.reload();
            }
        });
    }
    
    // ========================================
    // SIDEBAR NAVIGATION
    // ========================================
    const navItems = document.querySelectorAll('.nav-item');
    const sections = document.querySelectorAll('.content-section');
    const sectionTitle = document.getElementById('sectionTitle');
    
    const sectionTitles = {
        dashboard: 'Dashboard Overview',
        reservations: 'Reservation Management',
        tables: 'Table Management',
        customers: 'Customer Database',
        reports: 'Reports & Analytics'
    };
    
    navItems.forEach(item => {
        item.addEventListener('click', async function(e) {
            e.preventDefault();
            const targetSection = this.getAttribute('data-section');
            
            if (!targetSection) return;
            
            // Update nav active state
            navItems.forEach(nav => nav.classList.remove('active'));
            this.classList.add('active');
            
            // Show target section
            sections.forEach(section => section.classList.remove('active'));
            const targetElement = document.getElementById(targetSection + 'Section');
            if (targetElement) {
                targetElement.classList.add('active');
            }
            
            // Update title
            if (sectionTitle) {
                sectionTitle.textContent = sectionTitles[targetSection] || 'Dashboard';
            }
            
            currentSection = targetSection;
            
            // Initialize section-specific functionality
            if (targetSection === 'dashboard') {
                await updateDashboardStats();
                await renderRecentReservations();
                await initCharts();
            } else if (targetSection === 'reservations') {
                await renderAllReservations();
            } else if (targetSection === 'tables') {
                await initFloorPlanEditor();
            } else if (targetSection === 'customers') {
                await renderCustomers();
            } else if (targetSection === 'reports') {
                await initReportsSection();
            }
        });
    });
    
    // Mobile Sidebar Toggle
    const toggleSidebar = document.getElementById('toggleSidebar');
    const sidebar = document.querySelector('.admin-sidebar');
    
    if (toggleSidebar && sidebar) {
        toggleSidebar.addEventListener('click', function(e) {
            e && e.preventDefault();
            sidebar.classList.toggle('show');
        });
    }
    
    // ========================================
    // DASHBOARD FUNCTIONALITY
    // ========================================
    async function initializeDashboard() {
        await updateDashboardStats();
        await renderRecentReservations();
        await initCharts();
        await updateSidebarBadge();
    }
    
    async function updateDashboardStats() {
        const reservations = await getAllReservations();
        const tables = await getAllTables();
        const today = ymdLocal(new Date());
        const tableStatus = summarizeTableStatuses(tables);

        const pending = reservations.filter((r) => r.status === 'pending').length;
        const confirmedToday = reservations.filter((r) => r.status === 'confirmed' && r.date === today).length;

        const setText = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };

        setText('totalTablesCount', tables.length);
        setText('pendingCount', pending);
        setText('confirmedCount', confirmedToday);
        setText('occupiedCount', tableStatus.occupied.count);
        setText('availableTablesCount', tableStatus.available.count);
        setText('occupiedTablesCount2', tableStatus.occupied.count);
        setText('reservedTablesCount', tableStatus.reserved.count);
        setText('maintenanceTablesCount', tableStatus.maintenance.count);
        setText('availableTablesList', tableStatus.available.listText);
        setText('occupiedTablesList', tableStatus.occupied.listText);
        setText('reservedTablesList', tableStatus.reserved.listText);
    }
    
    async function updateSidebarBadge() {
        const reservations = await getAllReservations();
        const pending = reservations.filter(r => r.status === 'pending').length;
        const badge = document.getElementById('sidebarPendingBadge');
        if (badge) {
            badge.textContent = pending;
            badge.style.display = pending > 0 ? 'inline-block' : 'none';
        }
    }
    
    // ========================================
    // CHARTS INITIALIZATION
    // ========================================
    let reservationChart = null;
    let tableStatusChart = null;
    let revenueChart = null;
    let popularTablesChart = null;
    
    function loadChartLibrary() {
        return new Promise(resolve => {
            if (window.Chart) return resolve();
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/chart.js';
            script.onload = resolve;
            document.head.appendChild(script);
        });
    }

    async function initCharts() {
        await loadChartLibrary();
        await initReservationChart();
        await initTableStatusChart();
        await initRevenueChart();
        await initPopularTablesChart();
    }

    /** Reports section uses same charts; refresh when that nav is opened */
    async function initReportsSection() {
        await loadChartLibrary();
        await initRevenueChart();
        await initPopularTablesChart();
    }
    
    async function initReservationChart() {
        const ctx = document.getElementById('reservationChart');
        if (!ctx) return;
        
        if (reservationChart) {
            reservationChart.destroy();
        }
        
        const reservations = await getAllReservations();
        const last7Days = getLast7DaysData(reservations);
        
        reservationChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: last7Days.labels,
                datasets: [{
                    label: 'Reservations (excl. cancelled)',
                    data: last7Days.data,
                    borderColor: '#FFD500',
                    backgroundColor: 'rgba(255, 213, 0, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: '#ffffff' }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: 'rgba(255, 255, 255, 0.6)' },
                        grid: { color: 'rgba(255, 255, 255, 0.1)' }
                    },
                    y: {
                        ticks: { color: 'rgba(255, 255, 255, 0.6)' },
                        grid: { color: 'rgba(255, 255, 255, 0.1)' }
                    }
                }
            }
        });
    }
    
    async function initTableStatusChart() {
        const ctx = document.getElementById('tableStatusChart');
        if (!ctx) return;
        
        if (tableStatusChart) {
            tableStatusChart.destroy();
        }
        
        const tables = await getAllTables();
        const tableStatus = summarizeTableStatuses(tables);

        tableStatusChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Available', 'Occupied', 'Marked reserved', 'Maintenance'],
                datasets: [{
                    data: [
                        tableStatus.available.count,
                        tableStatus.occupied.count,
                        tableStatus.reserved.count,
                        tableStatus.maintenance.count
                    ],
                    backgroundColor: ['#FFD500', '#C90606', '#17a2b8', '#6c757d'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });
    }

    function ymdLocal(d) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function normalizeTableStatus(status) {
        const normalized = String(status || '').trim().toLowerCase();
        if (['available', 'occupied', 'reserved', 'maintenance'].includes(normalized)) {
            return normalized;
        }
        return 'available';
    }

    function tableSortById(a, b) {
        const getNum = (id) => {
            const match = String(id || '').match(/\d+/);
            return match ? parseInt(match[0], 10) : Number.MAX_SAFE_INTEGER;
        };
        const numA = getNum(a?.id);
        const numB = getNum(b?.id);
        if (numA !== numB) return numA - numB;
        return String(a?.id || '').localeCompare(String(b?.id || ''));
    }

    function summarizeTableStatuses(tables) {
        const buckets = {
            available: [],
            occupied: [],
            reserved: [],
            maintenance: []
        };
        tables.forEach((table) => {
            const status = normalizeTableStatus(table.status);
            buckets[status].push(table);
        });

        Object.keys(buckets).forEach((key) => buckets[key].sort(tableSortById));

        const formatList = (list) => (list.length ? list.map((t) => t.id).join(', ') : 'None');
        return {
            available: { count: buckets.available.length, listText: formatList(buckets.available) },
            occupied: { count: buckets.occupied.length, listText: formatList(buckets.occupied) },
            reserved: { count: buckets.reserved.length, listText: formatList(buckets.reserved) },
            maintenance: { count: buckets.maintenance.length, listText: formatList(buckets.maintenance) }
        };
    }

    async function initRevenueChart() {
        const ctx = document.getElementById('revenueChart');
        if (!ctx) return;
        if (revenueChart) revenueChart.destroy();
        const reservations = await getAllReservations();
        const labels = [];
        const data = [];
        for (let w = 3; w >= 0; w--) {
            const end = new Date();
            end.setHours(0, 0, 0, 0);
            end.setDate(end.getDate() - w * 7);
            const start = new Date(end);
            start.setDate(end.getDate() - 6);
            const startStr = ymdLocal(start);
            const endStr = ymdLocal(end);
            labels.push(`${start.getMonth() + 1}/${start.getDate()}–${end.getMonth() + 1}/${end.getDate()}`);
            let c = 0;
            reservations.forEach((r) => {
                if (!r.date || r.status === 'cancelled') return;
                if (r.date >= startStr && r.date <= endStr) c++;
            });
            data.push(c);
        }
        revenueChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Bookings (excl. cancelled)',
                    data,
                    backgroundColor: '#FFD500'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: '#ffffff' } }
                },
                scales: {
                    x: { ticks: { color: 'rgba(255,255,255,0.65)' }, grid: { color: 'rgba(255,255,255,0.08)' } },
                    y: { ticks: { color: 'rgba(255,255,255,0.65)', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.08)' } }
                }
            }
        });
    }

    async function initPopularTablesChart() {
        const ctx = document.getElementById('popularTablesChart');
        if (!ctx) return;
        if (popularTablesChart) popularTablesChart.destroy();
        const reservations = await getAllReservations();
        const counts = {};
        reservations.forEach((r) => {
            if (!r.tableId || r.status === 'cancelled') return;
            const id = String(r.tableId);
            counts[id] = (counts[id] || 0) + 1;
        });
        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
        const labels = sorted.length ? sorted.map((x) => `Table ${x[0]}`) : ['No bookings yet'];
        const pieData = sorted.length ? sorted.map((x) => x[1]) : [1];
        const palette = ['#FFD500', '#C90606', '#17a2b8', '#6c757d', '#28a745', '#ffc107', '#e83e8c', '#20c997'];
        const bg = sorted.length ? sorted.map((_, i) => palette[i % palette.length]) : ['#6c757d'];
        popularTablesChart = new Chart(ctx, {
            type: 'pie',
            data: {
                labels,
                datasets: [{
                    data: pieData,
                    backgroundColor: bg
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: '#ffffff' } }
                }
            }
        });
    }
    
    function getLast7DaysData(reservations) {
        const labels = [];
        const data = [];
        
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setHours(0, 0, 0, 0);
            date.setDate(date.getDate() - i);
            const dateStr = ymdLocal(date);
            const label = date.toLocaleDateString('en-US', { weekday: 'short' });
            
            labels.push(label);
            
            const count = reservations.filter((r) => {
                if (!r.date || r.status === 'cancelled') return false;
                return r.date === dateStr;
            }).length;
            
            data.push(count);
        }
        
        return { labels, data };
    }

    // ========================================
    // RESERVATIONS MANAGEMENT
    // ========================================
    async function renderRecentReservations() {
        const tableBody = document.getElementById('recentReservationsTable');
        if (!tableBody) return;
        
        const reservations = (await getAllReservations()).slice(0, 5);
        tableBody.innerHTML = '';
        
        reservations.forEach(res => {
            const row = createReservationRow(res, true);
            tableBody.appendChild(row);
        });
    }
    
    async function renderAllReservations() {
        const tableBody = document.getElementById('allReservationsTable');
        if (!tableBody) return;
        
        const reservations = await getAllReservations();
        tableBody.innerHTML = '';
        
        reservations.forEach(res => {
            const row = createReservationRow(res, false);
            tableBody.appendChild(row);
        });
        
        // Update showing text
        document.getElementById('showingStart').textContent = reservations.length > 0 ? '1' : '0';
        document.getElementById('showingEnd').textContent = reservations.length;
        document.getElementById('totalEntries').textContent = reservations.length;
    }
    
    function createReservationRow(res, isSimple) {
        const row = document.createElement('tr');
        
        const statusClass = 'status-' + (res.status || 'pending');
        const statusText = (res.status || 'pending').toUpperCase();
        
        if (isSimple) {
            row.innerHTML = `
                <td><strong>${res.reservationCode || '-'}</strong></td>
                <td>${res.firstName || '-'} ${res.lastName || '-'}</td>
                <td>${res.tableId || '-'}</td>
                <td>${formatDateTime(res.date, res.time)}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>
                    <button class="btn-action-sm btn-view" aria-label="View reservation">
                        <i class="bi bi-eye"></i>
                    </button>
                </td>
            `;
            const btn = row.querySelector('.btn-view');
            if (btn) btn.addEventListener('click', () => viewReservation(res.reservationCode));
        } else {
            row.innerHTML = `
                <td><input type="checkbox" class="form-check-input"></td>
                <td><strong>${res.reservationCode || '-'}</strong></td>
                <td>${formatDate(res.createdAt)}</td>
                <td>${res.firstName || '-'} ${res.lastName || '-'}</td>
                <td>${res.email || '-'}<br><small>${res.phone || '-'}</small></td>
                <td>${res.tableId || '-'}</td>
                <td>${formatDateTime(res.date, res.time)}</td>
                <td>${res.guests || '-'}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>
                    <button class="btn-action-sm btn-view" title="View" aria-label="View reservation">
                        <i class="bi bi-eye"></i>
                    </button>
                    <button class="btn-action-sm btn-edit" title="Edit" aria-label="Edit reservation">
                        <i class="bi bi-pencil"></i>
                    </button>
                    ${res.status === 'pending' ? `
                        <button class="btn-action-sm btn-approve" title="Approve" aria-label="Approve reservation">
                            <i class="bi bi-check-lg"></i>
                        </button>
                    ` : ''}
                    ${res.status !== 'cancelled' ? `
                        <button class="btn-action-sm btn-delete" title="Cancel" aria-label="Cancel reservation">
                            <i class="bi bi-x-lg"></i>
                        </button>
                    ` : ''}
                </td>
            `;

            const viewBtn = row.querySelector('.btn-view');
            if (viewBtn) viewBtn.addEventListener('click', () => viewReservation(res.reservationCode));
            const editBtn = row.querySelector('.btn-edit');
            if (editBtn) editBtn.addEventListener('click', () => editReservation(res.reservationCode));
            const approveBtn = row.querySelector('.btn-approve');
            if (approveBtn) approveBtn.addEventListener('click', () => approveReservation(res.reservationCode));
            const deleteBtn = row.querySelector('.btn-delete');
            if (deleteBtn) deleteBtn.addEventListener('click', () => cancelReservation(res.reservationCode));
        }
        
        return row;
    }
    
    // Search and Filter
    const reservationSearch = document.getElementById('reservationSearch');
    const statusFilter = document.getElementById('statusFilter');
    const dateFilter = document.getElementById('dateFilter');
    
    async function filterReservations() {
        const searchTerm = reservationSearch ? reservationSearch.value.toLowerCase() : '';
        const status = statusFilter ? statusFilter.value : 'all';
        const dateRange = dateFilter ? dateFilter.value : 'all';
        
        let reservations = await getAllReservations();
        
        // Search filter
        if (searchTerm) {
            reservations = reservations.filter(r => 
                (r.firstName && r.firstName.toLowerCase().includes(searchTerm)) ||
                (r.lastName && r.lastName.toLowerCase().includes(searchTerm)) ||
                (r.email && r.email.toLowerCase().includes(searchTerm)) ||
                (r.reservationCode && r.reservationCode.toLowerCase().includes(searchTerm)) ||
                (r.tableId && r.tableId.toLowerCase().includes(searchTerm))
            );
        }
        
        // Status filter
        if (status !== 'all') {
            reservations = reservations.filter(r => r.status === status);
        }
        
        // Date filter
        if (dateRange !== 'all') {
            const today = new Date().toISOString().split('T')[0];
            const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
            
            reservations = reservations.filter(r => {
                if (!r.date) return false;
                if (dateRange === 'today') return r.date === today;
                if (dateRange === 'tomorrow') return r.date === tomorrow;
                if (dateRange === 'week') {
                    const resDate = new Date(r.date);
                    const weekFromNow = new Date(Date.now() + 7 * 86400000);
                    return resDate <= weekFromNow;
                }
                return true;
            });
        }
        
        // Render filtered results
        const tableBody = document.getElementById('allReservationsTable');
        if (tableBody) {
            tableBody.innerHTML = '';
            reservations.forEach(res => {
                tableBody.appendChild(createReservationRow(res, false));
            });
            document.getElementById('showingEnd').textContent = reservations.length;
        }
    }
    
    if (reservationSearch) reservationSearch.addEventListener('input', debounce(async () => await filterReservations(), 300));
    if (statusFilter) statusFilter.addEventListener('change', async () => await filterReservations());
    if (dateFilter) dateFilter.addEventListener('change', async () => await filterReservations());

    const customerSearch = document.getElementById('customerSearch');
    if (customerSearch) {
        customerSearch.addEventListener('input', debounce(function() {
            const term = this.value.toLowerCase();
            const rows = document.querySelectorAll('#customersTable tr');
            rows.forEach(row => {
                const text = row.textContent.toLowerCase();
                row.style.display = text.includes(term) ? '' : 'none';
            });
        }, 300));
    }
    
    // ========================================
    // RESERVATION ACTIONS (Global Functions)
    // ========================================
    window.viewReservation = async function(code) {
        const reservations = await getAllReservations();
        const res = reservations.find(r => r.reservationCode === code);
        if (!res) return;
        
        // Populate modal
        document.getElementById('detailCustomerName').textContent = `${res.firstName || '-'} ${res.lastName || '-'}`;
        document.getElementById('detailCustomerEmail').textContent = res.email || '-';
        document.getElementById('detailCustomerPhone').textContent = res.phone || '-';
        document.getElementById('detailResCode').textContent = res.reservationCode || '-';
        document.getElementById('detailResDate').textContent = res.date || '-';
        document.getElementById('detailResTime').textContent = res.time || '-';
        document.getElementById('detailResGuests').textContent = res.guests || '-';
        document.getElementById('detailTableId').textContent = res.tableId || '-';
        document.getElementById('detailTableType').textContent = res.tableType || 'Standard';
        document.getElementById('detailTableLocation').textContent = res.tableLocation || 'Main Floor';
        document.getElementById('detailRequests').textContent = res.requests || 'No special requests';
        
        // Setup action buttons based on status
        const actionsDiv = document.getElementById('reservationActions');
        actionsDiv.innerHTML = '';

        if (res.status === 'pending') {
            const btn = document.createElement('button');
            btn.className = 'btn btn-success';
            btn.dataset.bsDismiss = 'modal';
            btn.innerHTML = '<i class="bi bi-check-lg"></i> Approve';
            btn.addEventListener('click', () => approveReservation(code));
            actionsDiv.appendChild(btn);
        }

        if (res.status !== 'cancelled' && res.status !== 'completed') {
            const btn = document.createElement('button');
            btn.className = 'btn btn-danger';
            btn.dataset.bsDismiss = 'modal';
            btn.innerHTML = '<i class="bi bi-x-lg"></i> Cancel';
            btn.addEventListener('click', () => cancelReservation(code));
            actionsDiv.appendChild(btn);
        }

        const closeBtn = document.createElement('button');
        closeBtn.className = 'btn btn-secondary';
        closeBtn.dataset.bsDismiss = 'modal';
        closeBtn.textContent = 'Close';
        actionsDiv.appendChild(closeBtn);

        const modalEl = document.getElementById('reservationDetailModal');
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
    };
    
    window.approveReservation = async function(code) {
        try {
            await updateReservationStatus(code, 'confirmed');
            showToast('Reservation approved successfully!', 'success');
            await renderAllReservations();
            await updateDashboardStats();
            await updateSidebarBadge();
        } catch (error) {
            showToast('Failed to approve reservation', 'error');
        }
    };
    
    window.cancelReservation = async function(code) {
        if (!confirm('Are you sure you want to cancel this reservation?')) return;
        
        try {
            await updateReservationStatus(code, 'cancelled');
            showToast('Reservation cancelled successfully!', 'info');
            await renderAllReservations();
            await updateDashboardStats();
            await updateSidebarBadge();
        } catch (error) {
            showToast('Failed to cancel reservation', 'error');
        }
    };
    
    window.editReservation = function(code) {
        viewReservation(code);
    };
    
    async function updateReservationStatus(code, newStatus) {
        try {
            await API.Reservations.update(code, newStatus);
        } catch (error) {
            console.error('Failed to update reservation status:', error);
            throw error;
        }
    }

    // ========================================
    // TABLE MANAGEMENT - FLOOR PLAN EDITOR
    // ========================================
    let editorTables = [];
    let selectedEditorTable = null;
    let isDragging = false;
    let dragOffset = { x: 0, y: 0 };
    let adminAvailableIds = null;
    /** tableId -> overlapping reservations for current preview date/time */
    let adminBookingsByTable = {};
    let adminOccTimer = null;
    let adminOccupancyControlsBound = false;

    function escapeAdminHtml(str) {
        if (str == null) return '';
        const d = document.createElement('div');
        d.textContent = String(str);
        return d.innerHTML;
    }

    function normalizeAdminTimeStr(t) {
        const s = String(t || '').trim();
        if (s.length === 5 && s.indexOf(':') === 2) return s + ':00';
        return s;
    }

    function adminReservationWindow(res) {
        const d = res.date;
        const t0 = normalizeAdminTimeStr(res.time);
        const start = new Date(`${d}T${t0}`);
        let end;
        if (res.endTime) {
            end = new Date(`${d}T${normalizeAdminTimeStr(res.endTime)}`);
            if (end <= start) {
                end = new Date(end.getTime() + 86400000);
            }
        } else {
            end = new Date(start.getTime() + (res.durationMinutes || 60) * 60000);
        }
        return [start, end];
    }

    function adminPreviewWindow(dateStr, timeStr, durationMinutes) {
        const t = normalizeAdminTimeStr(timeStr.length === 5 ? timeStr : timeStr.substring(0, 8));
        const start = new Date(`${dateStr}T${t}`);
        const end = new Date(start.getTime() + durationMinutes * 60000);
        return [start, end];
    }

    function adminIntervalsOverlap(a0, a1, b0, b1) {
        return a0 < b1 && b0 < a1;
    }

    function buildAdminBookingsByTable(reservations, dateStr, timeStr, durationMinutes) {
        const map = {};
        if (!dateStr || !timeStr) return map;
        const [ps, pe] = adminPreviewWindow(dateStr, timeStr, durationMinutes);
        reservations.forEach((r) => {
            if (r.date !== dateStr) return;
            if (r.status !== 'pending' && r.status !== 'confirmed') return;
            const [rs, re] = adminReservationWindow(r);
            if (adminIntervalsOverlap(ps, pe, rs, re)) {
                if (!map[r.tableId]) map[r.tableId] = [];
                map[r.tableId].push(r);
            }
        });
        return map;
    }

    function getAdminBookingDisplay(tableId) {
        const list = adminBookingsByTable[tableId];
        if (!list || !list.length) return null;
        const first = list[0];
        const name = `${first.firstName || ''} ${first.lastName || ''}`.trim() || first.email || 'Guest';
        const short = list.length > 1 ? `${name} +${list.length - 1}` : name;
        const full = list
            .map(
                (r) =>
                    `${r.firstName} ${r.lastName} · ${r.reservationCode || r.reservationNumber} · ${String(r.time || '').substring(0, 5)}–${String(r.endTime || '').substring(0, 5) || '?'} · ${r.status}`
            )
            .join('\n');
        return { short, full };
    }

    function getAdminTableDisplayStatus(table) {
        const gEl = document.getElementById('adminPreviewGuests');
        const guests = gEl ? parseInt(gEl.value, 10) || 1 : 1;
        if (table.status === 'maintenance') return 'maintenance';
        if (table.status === 'occupied') return 'occupied';
        if (guests > 0 && table.capacity < guests) return 'too-small';
        if (adminAvailableIds) {
            return adminAvailableIds.has(table.id) ? 'available' : 'reserved';
        }
        if (table.status === 'reserved') return 'reserved';
        return 'available';
    }

    function getAdminOccupancyColor(st) {
        const colors = {
            available: '#FFD500',
            reserved: '#17a2b8',
            occupied: '#C90606',
            maintenance: '#6c757d',
            'too-small': '#495057'
        };
        return colors[st] || '#FFD500';
    }

    async function refreshAdminOccupancyPreview() {
        const dEl = document.getElementById('adminPreviewDate');
        const tEl = document.getElementById('adminPreviewTime');
        if (!dEl || !tEl || !dEl.value || !tEl.value) {
            adminAvailableIds = null;
            adminBookingsByTable = {};
            return;
        }
        const gEl = document.getElementById('adminPreviewGuests');
        const g = gEl ? parseInt(gEl.value, 10) || 2 : 2;
        let timeVal = tEl.value;
        if (timeVal.length === 5) timeVal += ':00';
        const durationMin = 60;
        try {
            const list = await API.Reservations.getAvailableTables(dEl.value, timeVal, g, durationMin);
            adminAvailableIds = new Set(list.map((x) => x.id));
            const allRes = await getAllReservations();
            adminBookingsByTable = buildAdminBookingsByTable(allRes, dEl.value, timeVal, durationMin);
        } catch (err) {
            console.error('Admin occupancy preview failed:', err);
            adminAvailableIds = null;
            adminBookingsByTable = {};
        }
    }

    function bindAdminOccupancyControls() {
        if (adminOccupancyControlsBound) return;
        adminOccupancyControlsBound = true;
        const onChange = debounce(async () => {
            await refreshAdminOccupancyPreview();
            if (currentSection === 'tables') {
                renderSlotGrid();
            }
        }, 350);
        document.getElementById('adminRefreshOccupancy')?.addEventListener('click', async (e) => {
            e.preventDefault();
            await refreshAdminOccupancyPreview();
            renderSlotGrid();
            showToast('Floor plan synced with reservations.', 'success');
        });
        ['adminPreviewDate', 'adminPreviewTime', 'adminPreviewGuests'].forEach((id) => {
            document.getElementById(id)?.addEventListener('change', onChange);
        });
    }

    function startAdminOccupancyPoll() {
        if (adminOccTimer) clearInterval(adminOccTimer);
        adminOccTimer = setInterval(async () => {
            if (currentSection !== 'tables') return;
            const d = document.getElementById('adminPreviewDate')?.value;
            if (!d) return;
            await refreshAdminOccupancyPreview();
            renderSlotGrid();
        }, 6000);
    }

    function inferTableShape(t) {
        const ty = (t.type || '').toLowerCase();
        if (ty.includes('booth') || ty.includes('group') || ty.includes('vip')) return 'rect';
        return 'circle';
    }

    function enrichEditorTables(list) {
        return list.map((t) => ({
            ...t,
            shape: t.shape || inferTableShape(t),
            notes: t.notes || ''
        }));
    }

    async function initFloorPlanEditor() {
        bindAdminOccupancyControls();
        const dEl = document.getElementById('adminPreviewDate');
        if (dEl && !dEl.value) {
            dEl.value = new Date().toISOString().slice(0, 10);
        }
        editorTables = enrichEditorTables(await getAllTables());
        await refreshAdminOccupancyPreview();
        renderSlotGrid();
        renderTablesList();
        startAdminOccupancyPoll();
    }
    
    function renderSlotGrid() {
        const canvas = document.getElementById('editorCanvas');
        if (!canvas) return;
        
        // Create the grid container
        canvas.innerHTML = '';
        canvas.style.display = 'grid';
        canvas.style.gridTemplateColumns = `repeat(${SLOT_CONFIG.cols}, 1fr)`;
        canvas.style.gridTemplateRows = `repeat(${SLOT_CONFIG.rows}, 120px)`;
        canvas.style.gap = '10px';
        canvas.style.padding = '20px';
        
        // Create a slot for each position
        SLOT_CONFIG.slots.forEach(slot => {
            const slotDiv = document.createElement('div');
            slotDiv.id = `slot-${slot.id}`;
            slotDiv.className = 'floor-slot';
            slotDiv.setAttribute('data-slot-id', slot.id);
            slotDiv.style.cssText = `
                border: 2px dashed #666;
                border-radius: 8px;
                background: #2a2a2a;
                padding: 10px;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                transition: all 0.3s ease;
                position: relative;
                min-height: 120px;
            `;
            
            // Slot label
            const label = document.createElement('div');
            label.style.cssText = 'position: absolute; top: 5px; left: 5px; font-size: 11px; color: #aaa;';
            label.textContent = slot.id;
            slotDiv.appendChild(label);
            
            // Check if slot has a table
            const table = editorTables.find(t => t.slotId === slot.id);
            if (table) {
                // Render table inside slot
                const tableEl = document.createElement('div');
                const occStatus = getAdminTableDisplayStatus(table);
                const bookingInfo = getAdminBookingDisplay(table.id);
                const labelColor = ['reserved', 'occupied', 'maintenance', 'too-small'].includes(occStatus) ? '#fff' : '#000';
                tableEl.className = `editor-table editor-table-card occ-${occStatus}`;
                tableEl.setAttribute('data-table-id', table.id);
                tableEl.setAttribute('data-db-status', table.status);
                const statusWords =
                    occStatus === 'reserved' && bookingInfo
                        ? 'BOOKED'
                        : occStatus === 'occupied'
                          ? 'IN USE'
                          : occStatus.replace('-', ' ').toUpperCase();
                let titleParts = [table.id, statusWords];
                if (bookingInfo) titleParts.push(bookingInfo.full);
                else if (table.status === 'occupied' && !bookingInfo) titleParts.push('Marked in use on floor (no booking in this time window)');
                tableEl.setAttribute('title', titleParts.join('\n'));
                tableEl.style.cssText = `
                    width: 95%;
                    height: 95%;
                    background: ${getAdminOccupancyColor(occStatus)};
                    border-radius: 6px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    transition: all 0.3s ease;
                    color: ${labelColor};
                    font-weight: bold;
                    border: 2px solid rgba(0,0,0,0.15);
                    padding: 4px;
                    box-sizing: border-box;
                    overflow: hidden;
                `;

                const guestLine = bookingInfo
                    ? `<span style="font-size: 8px; font-weight: 600; opacity: 0.95; text-align: center; line-height: 1.15; max-height: 2.4em; overflow: hidden;">${escapeAdminHtml(bookingInfo.short)}</span>`
                    : occStatus === 'occupied'
                      ? `<span style="font-size: 8px; opacity: 0.9;">No booking this slot</span>`
                      : '';

                tableEl.innerHTML = `
                    <span style="font-size: 15px;">${table.id}</span>
                    <span style="font-size: 11px;">${table.capacity} seats</span>
                    <span style="font-size: 8px; opacity: 0.9; text-transform: uppercase; letter-spacing: 0.3px;">${statusWords}</span>
                    ${guestLine}
                `;
                
                tableEl.addEventListener('click', (e) => {
                    e.stopPropagation();
                    selectTable(table, tableEl);
                });
                
                slotDiv.appendChild(tableEl);
                slotDiv.style.borderStyle = 'solid';
            } else {
                slotDiv.addEventListener('click', () => {
                    if (isAddingTable) {
                        addNewTableAtSlot(slot.id);
                        return;
                    }
                    moveSelectedTableToSlot(slot.id);
                });
                slotDiv.addEventListener('mouseover', () => {
                    if (selectedEditorTable || isAddingTable) slotDiv.style.borderColor = '#FFD500';
                });
                slotDiv.addEventListener('mouseout', () => {
                    slotDiv.style.borderColor = '#666';
                });
            }
            
            canvas.appendChild(slotDiv);
        });
    }
    
    function addNewTableAtSlot(slotId) {
        if (!getSlotById(slotId)) return;
        if (editorTables.some((t) => t.slotId === slotId)) {
            showToast(`Slot ${slotId} is not empty.`, 'warning');
            return;
        }
        const newTable = {
            id: generateTableId(),
            capacity: 4,
            type: 'Standard',
            location: 'Main Floor',
            status: 'available',
            slotId: slotId,
            shape: 'circle',
            notes: ''
        };
        editorTables.push(newTable);
        isAddingTable = false;
        const addBtn = document.getElementById('addTableBtn');
        if (addBtn) addBtn.classList.remove('active');
        const overlay = document.getElementById('editorOverlay');
        if (overlay) overlay.classList.remove('active');
        renderSlotGrid();
        renderTablesList();
        const el = document.querySelector(`[data-table-id="${newTable.id}"]`);
        selectTable(newTable, el);
        showToast('Table added. Click Save to store in the database.', 'success');
    }

    function moveSelectedTableToSlot(slotId) {
        if (!selectedEditorTable) {
            showToast('Please select a table first', 'info');
            return;
        }

        const tableInSlot = editorTables.find(t => t.slotId === slotId);
        if (tableInSlot) {
            showToast(`Slot ${slotId} is already occupied by ${tableInSlot.id}`, 'warning');
            return;
        }

        selectedEditorTable.slotId = slotId;
        renderSlotGrid();
        renderTablesList();
        showToast(`${selectedEditorTable.id} moved to slot ${slotId}. Click Save to persist.`, 'success');
    }
    
    function renderTablesList() {
        const list = document.getElementById('tablesList');
        if (!list) return;
        
        list.innerHTML = '';
        
        editorTables.forEach(table => {
            const item = document.createElement('div');
            item.className = 'table-list-item' + (selectedEditorTable?.id === table.id ? ' active' : '');
            item.innerHTML = `
                <div class="table-list-icon">🪑</div>
                <div class="table-list-info">
                    <div class="table-list-name">${table.id}</div>
                    <div class="table-list-meta">${table.type} • ${table.capacity} seats • ${table.location}</div>
                </div>
                <div class="table-list-status" style="background: ${getAdminOccupancyColor(getAdminTableDisplayStatus(table))}"></div>
            `;
            
            item.addEventListener('click', () => {
                const tableEl = document.querySelector(`[data-table-id="${table.id}"]`);
                selectTable(table, tableEl);
            });
            
            list.appendChild(item);
        });
    }
    
    function getStatusColor(status) {
        const colors = {
            available: '#FFD500',
            occupied: '#C90606',
            reserved: '#17a2b8',
            maintenance: '#6c757d'
        };
        return colors[status] || '#FFD500';
    }
    
    // Add Table Button
    const addTableBtn = document.getElementById('addTableBtn');
    if (addTableBtn) {
        addTableBtn.addEventListener('click', function(e) {
            e && e.preventDefault();
            isAddingTable = !isAddingTable;
            this.classList.toggle('active');
            
            const overlay = document.getElementById('editorOverlay');
            if (isAddingTable) {
                overlay.classList.add('active');
                overlay.querySelector('.editor-hint p').textContent = 'Click an empty slot on the grid to add a table, then click Save.';
            } else {
                overlay.classList.remove('active');
            }
        });
    }
    
    const editorCanvas = document.getElementById('editorCanvas');
    if (editorCanvas) {
        editorCanvas.addEventListener('click', function(e) {
            if (!isAddingTable) return;
            if (e.target === editorCanvas || e.target.classList.contains('editor-canvas')) {
                showToast('Click a dashed empty slot to place a new table.', 'info');
            }
        });
    }
    
    function generateTableId() {
        const maxNum = editorTables.reduce((max, t) => {
            const num = parseInt(t.id.replace('T-', ''));
            return num > max ? num : max;
        }, 0);
        return `T-${String(maxNum + 1).padStart(2, '0')}`;
    }
    // Select Table
    function selectTable(table, element) {
        // Deselect previous
        document.querySelectorAll('.editor-table').forEach(el => el.classList.remove('selected'));
        document.querySelectorAll('.table-list-item').forEach(el => el.classList.remove('active'));
        
        // Select new
        selectedEditorTable = table;
        if (element) element.classList.add('selected');
        
        // Update list
        renderTablesList();
        
        // Show properties
        showTableProperties(table);
    }
    
    function showTableProperties(table) {
        const panel = document.getElementById('propertiesContent');
        if (!panel) return;
        
        // Generate slot options
        const availableSlots = getAvailableSlots(editorTables);
        let slotOptions = `<option value="${table.slotId}" selected>${table.slotId} (Current)</option>`;
        availableSlots.forEach(slot => {
            slotOptions += `<option value="${slot.id}">${slot.id} - ${slot.name}</option>`;
        });
        
        panel.innerHTML = `
            <div class="property-group">
                <label>Table ID</label>
                <div class="property-value">${table.id}</div>
                <small style="color:#888;display:block;margin-top:6px;">ID is fixed (used in reservations). Delete and add a new table to change it.</small>
            </div>
            <div class="property-group">
                <label style="color: #FFD500; font-weight: bold;">🎯 Slot Assignment</label>
                <select class="form-control admin-input" id="propSlotId" style="background: #444; border: 2px solid #FFD500;">
                    ${slotOptions}
                </select>
                <small style="color: #aaa; display: block; margin-top: 8px;">📍 Tip: Select a slot to move this table there</small>
                <div style="margin-top: 10px; padding: 10px; background: #333; border-radius: 4px; font-size: 12px;">
                    <strong>Hint:</strong> Click on empty slots in the floor plan to quickly move the table
                </div>
            </div>
            <hr style="border-color: #666;">
            <div class="property-group">
                <label>Capacity</label>
                <select class="form-control admin-input" id="propCapacity">
                    <option value="2" ${table.capacity === 2 ? 'selected' : ''}>2 seats</option>
                    <option value="4" ${table.capacity === 4 ? 'selected' : ''}>4 seats</option>
                    <option value="6" ${table.capacity === 6 ? 'selected' : ''}>6 seats</option>
                    <option value="8" ${table.capacity === 8 ? 'selected' : ''}>8 seats</option>
                </select>
            </div>
            <div class="property-group">
                <label>Type</label>
                <select class="form-control admin-input" id="propType">
                    <option value="Standard" ${table.type === 'Standard' ? 'selected' : ''}>Standard</option>
                    <option value="Booth" ${table.type === 'Booth' ? 'selected' : ''}>Booth</option>
                    <option value="Group" ${table.type === 'Group' ? 'selected' : ''}>Group</option>
                    <option value="VIP" ${table.type === 'VIP' ? 'selected' : ''}>VIP</option>
                    <option value="Bar" ${table.type === 'Bar' ? 'selected' : ''}>Bar</option>
                </select>
            </div>
            <div class="property-group">
                <label>Status (Admin Controls)</label>
                <select class="form-control admin-input" id="propStatus">
                    <option value="available" ${table.status === 'available' ? 'selected' : ''}>Available</option>
                    <option value="occupied" ${table.status === 'occupied' ? 'selected' : ''}>Occupied</option>
                    <option value="reserved" ${table.status === 'reserved' ? 'selected' : ''}>Reserved</option>
                    <option value="maintenance" ${table.status === 'maintenance' ? 'selected' : ''}>Maintenance</option>
                </select>
                <small style="color: #aaa; display: block; margin-top: 4px;">Physical floor status (separate from booking time blocks).</small>
            </div>
            <div class="property-group">
                <label>Location</label>
                <input type="text" class="form-control admin-input" id="propLocation" value="">
            </div>
            <div class="d-grid gap-2 mt-4">
                <button type="button" class="btn btn-gold" id="updateTableBtn">💾 Save Changes</button>
                <button type="button" class="btn btn-outline-danger" id="deleteTableBtn">🗑️ Delete Table</button>
            </div>
        `;

        const locInput = document.getElementById('propLocation');
        if (locInput) locInput.value = table.location || '';
        
        document.getElementById('updateTableBtn').addEventListener('click', async () => {
            const newSlotId = document.getElementById('propSlotId').value;
            const occupant = editorTables.find((t) => t.slotId === newSlotId && t.id !== table.id);
            if (occupant) {
                showToast(`Slot ${newSlotId} is already used by ${occupant.id}.`, 'warning');
                return;
            }

            table.capacity = parseInt(document.getElementById('propCapacity').value, 10) || 4;
            table.type = document.getElementById('propType').value;
            table.status = document.getElementById('propStatus').value;
            table.location = document.getElementById('propLocation').value;
            table.slotId = newSlotId;
            table.shape = inferTableShape(table);

            renderSlotGrid();
            renderTablesList();
            try {
                await persistTablesToServer();
                showTableProperties(editorTables.find((t) => t.id === table.id) || table);
            } catch (err) {
                /* persistTablesToServer already notified */
            }
        });
        
        document.getElementById('deleteTableBtn').addEventListener('click', async () => {
            if (!confirm('Delete this table from the database? Fails if active reservations exist.')) return;

            const idToRemove = table.id;
            editorTables = editorTables.filter((t) => t.id !== idToRemove);
            renderSlotGrid();
            renderTablesList();
            panel.innerHTML = `
                <div class="no-selection">
                    <i class="bi bi-cursor"></i>
                    <p>Select a table to edit properties</p>
                </div>
            `;
            selectedEditorTable = null;
            try {
                await persistTablesToServer();
            } catch (err) {
                await initFloorPlanEditor();
            }
        });
    }
    
    // Save Layout Button
    const saveLayoutBtn = document.getElementById('saveLayoutBtn');
    if (saveLayoutBtn) {
        saveLayoutBtn.addEventListener('click', async function(e) {
            e && e.preventDefault();
            try {
                await persistTablesToServer();
            } catch (err) {
                /* handled inside */
            }
        });
    }

    const resetLayoutBtn = document.getElementById('resetLayoutBtn');
    if (resetLayoutBtn) {
        resetLayoutBtn.addEventListener('click', async function(e) {
            e && e.preventDefault();
            if (!confirm('Reload table layout from the server? Unsaved local changes will be lost.')) return;
            try {
                await initFloorPlanEditor();
                showToast('Reloaded from server.', 'success');
            } catch (err) {
                showToast('Could not reload tables.', 'error');
            }
        });
    }

    function tablePayload(t) {
        return {
            id: t.id,
            capacity: parseInt(t.capacity, 10) || 4,
            type: t.type || 'Standard',
            slotId: t.slotId,
            status: t.status || 'available',
            location: t.location || '',
            notes: t.notes || ''
        };
    }

    async function persistTablesToServer() {
        let serverList;
        try {
            serverList = await API.Tables.getAll();
        } catch (err) {
            showToast('Could not reach server to save tables.', 'error');
            throw err;
        }

        const editorIds = new Set(editorTables.map((t) => t.id));

        for (const st of serverList) {
            if (!editorIds.has(st.id)) {
                try {
                    await API.Tables.delete(st.id);
                } catch (err) {
                    showToast(`Cannot remove ${st.id} — cancel reservations first or keep the table.`, 'error');
                    throw err;
                }
            }
        }

        serverList = await API.Tables.getAll();
        const serverIds = new Set(serverList.map((t) => t.id));

        for (const t of editorTables) {
            const p = tablePayload(t);
            try {
                if (serverIds.has(t.id)) {
                    await API.Tables.update(p);
                } else {
                    await API.Tables.add(p);
                }
            } catch (err) {
                showToast(`Save failed for ${t.id}: ${err.message || 'Error'}`, 'error');
                throw err;
            }
        }

        editorTables = enrichEditorTables(await getAllTables());
        await refreshAdminOccupancyPreview();
        renderSlotGrid();
        renderTablesList();
        showToast('All tables saved to the database.', 'success');
        try {
            await updateDashboardStats();
            await initTableStatusChart();
        } catch (err) {
            console.warn('Dashboard refresh after table save:', err);
        }
    }

    // ========================================
    // CUSTOMERS MANAGEMENT
    // ========================================
    async function renderCustomers() {
        const tableBody = document.getElementById('customersTable');
        if (!tableBody) return;
        
        const reservations = await getAllReservations();
        const customers = aggregateCustomers(reservations);
        
        tableBody.innerHTML = '';
        
        customers.forEach(customer => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><strong>${customer.name}</strong></td>
                <td>${customer.email}</td>
                <td>${customer.phone}</td>
                <td><span class="badge bg-gold">${customer.visits}</span></td>
                <td>${customer.lastVisit}</td>
                <td>
                    <button class="btn-action-sm btn-view" title="View History">
                        <i class="bi bi-eye"></i>
                    </button>
                    <button class="btn-action-sm btn-edit" title="Edit">
                        <i class="bi bi-pencil"></i>
                    </button>
                </td>
            `;
            tableBody.appendChild(row);
        });
    }
    
    function aggregateCustomers(reservations) {
        const customerMap = {};
        
        reservations.forEach(res => {
            const key = res.email;
            if (!customerMap[key]) {
                customerMap[key] = {
                    name: `${res.firstName} ${res.lastName}`,
                    email: res.email,
                    phone: res.phone,
                    visits: 0,
                    lastVisit: res.date
                };
            }
            customerMap[key].visits++;
            if (new Date(res.date) > new Date(customerMap[key].lastVisit)) {
                customerMap[key].lastVisit = res.date;
            }
        });
        
        return Object.values(customerMap);
    }
    
    
    // ========================================
    // UTILITY FUNCTIONS
    // ========================================
    async function getAllReservations() {
        try {
            return await API.Reservations.getAll();
        } catch (error) {
            console.error('Failed to fetch reservations:', error);
            return [];
        }
    }
    
    async function getAllTables() {
        try {
            return await API.Tables.getAll();
        } catch (error) {
            console.error('Failed to fetch tables:', error);
            return [];
        }
    }
    
    // ========================================
    // SLOT-BASED LAYOUT SYSTEM
    // ========================================
    const SLOT_CONFIG = {
        layout: 'grid',  // 'grid' for CSS Grid layout
        rows: 4,
        cols: 6,
        // Define slot names and their properties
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
            { id: 'D6', name: 'Empty', zone: 'Back', capacity: 0 }  // Reserve slot
        ]
    };

    function getSlotById(slotId) {
        return SLOT_CONFIG.slots.find(s => s.id === slotId);
    }

    function getAvailableSlots(editorTables) {
        const usedSlots = editorTables.map(t => t.slotId);
        return SLOT_CONFIG.slots.filter(s => !usedSlots.includes(s.id));
    }

    function getDefaultTables() {
        return [
            { id: 'T-01', capacity: 2, type: 'Standard', location: 'Window', status: 'available', slotId: 'A1', shape: 'circle' },
            { id: 'T-02', capacity: 2, type: 'Standard', location: 'Window', status: 'available', slotId: 'A2', shape: 'circle' },
            { id: 'T-03', capacity: 4, type: 'Standard', location: 'Window', status: 'occupied', slotId: 'A3', shape: 'circle' },
            { id: 'T-04', capacity: 4, type: 'Standard', location: 'Window', status: 'available', slotId: 'A4', shape: 'circle' },
            { id: 'T-05', capacity: 4, type: 'Booth', location: 'Left Wall', status: 'available', slotId: 'B1', shape: 'rect' },
            { id: 'T-06', capacity: 4, type: 'Booth', location: 'Left Wall', status: 'occupied', slotId: 'B2', shape: 'rect' },
            { id: 'T-07', capacity: 4, type: 'Booth', location: 'Left Wall', status: 'available', slotId: 'C1', shape: 'rect' },
            { id: 'T-08', capacity: 2, type: 'Standard', location: 'Center', status: 'available', slotId: 'B3', shape: 'circle' },
            { id: 'T-09', capacity: 2, type: 'Standard', location: 'Center', status: 'available', slotId: 'B4', shape: 'circle' },
            { id: 'T-10', capacity: 4, type: 'Standard', location: 'Center', status: 'occupied', slotId: 'C2', shape: 'circle' },
            { id: 'T-11', capacity: 4, type: 'Standard', location: 'Center', status: 'available', slotId: 'C3', shape: 'circle' },
            { id: 'T-12', capacity: 2, type: 'Standard', location: 'Right Side', status: 'available', slotId: 'B5', shape: 'circle' },
            { id: 'T-13', capacity: 2, type: 'Standard', location: 'Right Side', status: 'available', slotId: 'C5', shape: 'circle' },
            { id: 'T-14', capacity: 4, type: 'Standard', location: 'Right Side', status: 'occupied', slotId: 'C6', shape: 'circle' },
            { id: 'T-15', capacity: 6, type: 'Group', location: 'Back', status: 'available', slotId: 'D1', shape: 'rect' },
            { id: 'T-16', capacity: 6, type: 'Group', location: 'Back', status: 'available', slotId: 'D2', shape: 'rect' },
            { id: 'T-17', capacity: 8, type: 'Group', location: 'Back', status: 'occupied', slotId: 'D5', shape: 'rect' },
            { id: 'T-18', capacity: 6, type: 'VIP', location: 'VIP Section', status: 'available', slotId: 'D3', shape: 'rect' },
            { id: 'T-19', capacity: 8, type: 'VIP', location: 'VIP Section', status: 'available', slotId: 'D4', shape: 'rect' },
            { id: 'T-20', capacity: 2, type: 'Bar', location: 'Bar', status: 'available', slotId: 'A6', shape: 'circle' }
        ];
    }
    
    function formatDate(dateStr) {
        if (!dateStr) return '-';
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    
    function formatDateTime(date, time) {
        if (!date) return '-';
        const dateObj = new Date(date);
        const dateFormatted = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return time ? `${dateFormatted}, ${time}` : dateFormatted;
    }
    
    function showToast(message, type = 'info') {
        const toastEl = document.getElementById('adminToast');
        const toastBody = document.getElementById('toastMessage');
        
        if (!toastEl || !toastBody) {
            alert(message);
            return;
        }
        
        toastBody.textContent = message;
        
        const toast = new bootstrap.Toast(toastEl);
        toast.show();
    }
    
    // ========================================
    // INITIALIZATION
    // ========================================
    (async () => {
        await checkAdminSession();
        
        console.log('🥩 Sevgyupsal Admin Dashboard Loaded Successfully!');
    })();
});

