// ========================================
// API CLIENT FOR SEVGYUPSAL
// Replaces localStorage with MySQL backend
// ========================================

const API_BASE_URL = 'http://localhost/sevgyupsal';

// simple JSON parser that catches errors
function safeJSON(json, fallback = null) {
    if (!json) return fallback;
    try { return JSON.parse(json); } catch (err) { console.error('safeJSON parse error:', err, json); return fallback; }
}

// Generic API request function
async function apiRequest(endpoint, method = 'GET', data = null) {
    const url = `${API_BASE_URL}/${endpoint}`; // Combines base URL with endpoint
    
    const options = {
        method: method,
        headers: {
            'Content-Type': 'application/json'
        },
        credentials: 'include' // Important for PHP sessions
    };
    
    if (data && (method === 'POST' || method === 'PUT')) {
        options.body = JSON.stringify(data);
    }

    try {
        const response = await fetch(url, options);
        
        // This is where the magic happens: 
        // We wait for the JSON and return it so 'result' isn't undefined
        const result = await response.json();
        
        if (!response.ok) {
            throw new Error(result.message || 'Network response was not ok');
        }
        
        return result; 
    } catch (error) {
        console.error('API Request Error:', error);
        throw error; // Rethrow so script.js can catch it and show a notification
    }
}

// ========================================
// AUTHENTICATION API
// ========================================

const AuthAPI = {
    async login(email, password) {
        return apiRequest('auth.php?action=login', 'POST', { email, password });
    },
    
    async register(userData) {
        return apiRequest('auth.php?action=register', 'POST', userData);
    },
    
    async adminLogin(username, password) {
        return apiRequest('auth.php?action=admin_login', 'POST', { username, password });
    },
    
    async logout() {
        return apiRequest('auth.php?action=logout', 'POST');
    },
    
    async checkSession() {
        return apiRequest('auth.php?action=check', 'GET');
    }
};

// ========================================
// TABLES API
// ========================================

const TablesAPI = {
    async getAll() {
        const result = await apiRequest('tables.php?action=getAll', 'GET');
        return result.tables;
    },

    async update(tableData) {
        return apiRequest('tables.php?action=update', 'PUT', tableData);
    },

    async add(tableData) {
        return apiRequest('tables.php?action=create', 'POST', tableData);
    },

    async delete(tableId) {
        return apiRequest('tables.php?action=delete', 'DELETE', { id: tableId });
    }
};

// ========================================
// RESERVATIONS API
// ========================================

const ReservationsAPI = {
    async getAll(filters = {}) {
        let url = 'reservations.php?action=getAll';
        const params = new URLSearchParams();

        if (filters.user_id) params.append('user_id', filters.user_id);
        if (filters.status) params.append('status', filters.status);

        if (params.toString()) {
            url += '&' + params.toString();
        }

        const result = await apiRequest(url, 'GET');
        return result.reservations;
    },

    async create(reservationData) {
        return apiRequest('reservations.php?action=create', 'POST', reservationData);
    },

    async update(reservationCode, status) {
        return apiRequest('reservations.php?action=update', 'PUT', {
            reservation_code: reservationCode,
            status: status
        });
    },

    async cancel(reservationCode) {
        const code = encodeURIComponent(reservationCode);
        return apiRequest(`reservations.php?action=delete&code=${code}`, 'DELETE');
    },

    /** Tables bookable for a specific slot (excludes conflicts and maintenance/occupied). */
    async getAvailableTables(date, time, partySize, durationMinutes = 60) {
        const params = new URLSearchParams({
            date: String(date),
            time: String(time),
            partySize: String(Math.max(1, parseInt(partySize, 10) || 1)),
            durationMinutes: String(Math.max(15, Math.min(480, parseInt(durationMinutes, 10) || 60)))
        });
        const result = await apiRequest(`reservations.php?action=getAvailableTables&${params.toString()}`, 'GET');
        return result.availableTables || [];
    }
};

// ========================================
// BACKWARD COMPATIBILITY HELPERS
// These help transition from localStorage to API
// ========================================

// Store user data temporarily (for session only)
function storeUserSession(userData) {
    sessionStorage.setItem('sevgyupsal_user', JSON.stringify(userData));
}

function getUserSession() {
    const data = sessionStorage.getItem('sevgyupsal_user');
    return safeJSON(data, null);
}

function clearUserSession() {
    sessionStorage.removeItem('sevgyupsal_user');
}

// Export for use in other scripts
window.API = {
    Auth: AuthAPI,
    Tables: TablesAPI,
    Reservations: ReservationsAPI,
    storeUserSession,
    getUserSession,
    clearUserSession
};