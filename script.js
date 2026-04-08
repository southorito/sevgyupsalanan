// ========================================
// SEVGYUPSAL - RESTAURANT LANDING PAGE
// JavaScript Functionality with Auth System
// ========================================

document.addEventListener('DOMContentLoaded', function() {

    // ========================================
    // AUTHENTICATION STATE MANAGEMENT
    // ========================================
    let currentUser = null;

    // simple JSON parser with fallback
    function safeJSON(json, fallback = null) {
        if (!json) return fallback;
        try { return JSON.parse(json); }
        catch (err) { console.error('safeJSON parse error:', err, json); return fallback; }
    }

    // Check for existing session via API
    // Check for existing session via API
    async function checkExistingSession() {
        console.log(API);          // 👈 add this
        console.log(API.Auth);
        try {
            // Depending on what you named it in api-client.js, it might be API.Auth.check() or checkSession()
            const result = await API.Auth.checkSession();
            
            if (result && result.success) {
                currentUser = result.user;
                // Store temporarily if your API client has this helper function
                if (typeof API.storeUserSession === 'function') {
                    API.storeUserSession(result.user);
                }
                updateUIForLoggedInUser();
            }
        } catch (error) {
            // We expect an error if the user is just a guest (401 Unauthorized).
            // Instead of panicking, we just log a friendly message and move on!
            if (error.message.includes('Not authenticated') || error.message.includes('Request failed')) {
                console.log('👋 Guest user detected. Browsing anonymously.');
            } else {
                // Only log actual broken code errors
                console.error('Session check error:', error.message);
            }
        }
    }

    // Update UI when user is logged in
    function updateUIForLoggedInUser() {
        const loginBtn = document.getElementById('navLoginBtn');
        const userDropdown = document.getElementById('userDropdown');
        const userName = document.getElementById('userName');

        if (loginBtn && userDropdown && currentUser) {
            loginBtn.classList.add('d-none');
            userDropdown.classList.remove('d-none');
            userName.textContent = currentUser.firstName || 'User';
        }
    }

    // ensure reserve nav links redirect properly when off landing page
    document.querySelectorAll('.btn-reserve-nav').forEach(el => {
        el.addEventListener('click', function(e) {
            if (!window.location.pathname.endsWith('index.html') && window.location.pathname !== '/') {
                e.preventDefault();
                window.location.href = 'index.html#reserve';
            }
        });
    });

    // Update UI when user logs out
    function updateUIForLoggedOutUser() {
        const loginBtn = document.getElementById('navLoginBtn');
        const userDropdown = document.getElementById('userDropdown');

        if (loginBtn && userDropdown) {
            loginBtn.classList.remove('d-none');
            userDropdown.classList.add('d-none');
        }
    }

    // ========================================
    // AUTH TABS FUNCTIONALITY
    // ========================================
    const authTabs = document.querySelectorAll('.auth-tab');
    const authForms = document.querySelectorAll('.auth-form');

    authTabs.forEach(tab => {
        tab.addEventListener('click', function(e) {
            e && e.preventDefault();
            const targetTab = this.getAttribute('data-tab');

            // Update active states
            authTabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');

            // Show corresponding form
            authForms.forEach(form => {
                form.classList.remove('active');
                if (form.id === targetTab + 'Form') {
                    form.classList.add('active');
                }
            });
        });
    });

    // ========================================
    // LOGIN FORM HANDLER
    // ========================================
    const loginForm = document.getElementById('loginFormElement');

    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;

            await handleLogin(email, password, e);
        });
    }

    // We pass the event 'e' so we can grab the button that submitted the form
async function handleLogin(email, password, event) {
    // 1. Grab the submit button and its original text so we can do a loading state
    let btn = null;
    let originalText = '';
    
    if (event && event.target) {
        btn = event.target.querySelector('button[type="submit"]');
        if (btn) {
            originalText = btn.textContent;
            btn.textContent = 'Logging in...'; // Show loading state
            btn.disabled = true;              // Prevent double-clicking
        }
    }

    try {
        // 2. Make the real API call
        const result = await API.Auth.login(email, password);
        
        if (!result) {
            throw new Error("The server sent back an empty response.");
        }

        if (result.success) {
            currentUser = result.user;
            API.storeUserSession(result.user);
            updateUIForLoggedInUser();
            showNotification('Welcome back! You are now logged in.', 'success');
            
            // Close modal
            const authModalEl = document.getElementById('authModal');
            if (authModalEl) {
                const authModal = bootstrap.Modal.getOrCreateInstance(authModalEl);
                authModal.hide();
            }
            
            // Reset form
            if (typeof loginForm !== 'undefined') {
                loginForm.reset();
            }
            
            // Redirect if needed
            const redirect = sessionStorage.getItem('postLoginRedirect');
            if (redirect) {
                sessionStorage.removeItem('postLoginRedirect');
                window.location.href = redirect;
            }
        }
    } catch (error) {
        console.error("Detailed Login Error:", error);
        showNotification(error.message, 'error');
    } finally {
        // 3. ALWAYS restore the button state whether login succeeded or failed
        if (btn) {
            btn.textContent = originalText;
            btn.disabled = false;
        }
    }
}

            
    

    // ========================================
    // SIGNUP FORM HANDLER
    // ========================================
    const signupForm = document.getElementById('signupFormElement');

    if (signupForm) {
        signupForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            const firstName = document.getElementById('signupFirstName').value;
            const lastName = document.getElementById('signupLastName').value;
            const email = document.getElementById('signupEmail').value;
            const phone = document.getElementById('signupPhone').value;
            const password = document.getElementById('signupPassword').value;
            const confirmPassword = document.getElementById('signupConfirmPassword').value;

            // Validation
            if (password !== confirmPassword) {
                showNotification('Passwords do not match!', 'error');
                return;
            }

            if (password.length < 8) {
                showNotification('Password must be at least 8 characters long!', 'error');
                return;
            }

            await handleRegister({ firstName, lastName, email, phone, password });
        });
    }

    async function handleRegister(userData) {
        try {
            const result = await API.Auth.register(userData);
            
            if (result.success) {
                currentUser = result.user;
                API.storeUserSession(result.user);
                updateUIForLoggedInUser();
                showNotification('Account created successfully! Welcome to Sevgyupsal!', 'success');
                
                // Close modal
                const authModalEl = document.getElementById('authModal');
                const authModal = bootstrap.Modal.getOrCreateInstance(authModalEl);
                authModal.hide();
                
                // Reset form
                signupForm.reset();
                
                // Redirect if needed
                const redirect = sessionStorage.getItem('postLoginRedirect');
                if (redirect) {
                    sessionStorage.removeItem('postLoginRedirect');
                    window.location.href = redirect;
                }
            }
        } catch (error) {
            showNotification(error.message, 'error');
        }
    }

    // ========================================
    // LOGOUT HANDLER
    // ========================================
    const logoutBtn = document.getElementById('logoutBtn');

    if (logoutBtn) {
        logoutBtn.addEventListener('click', async function(e) {
            e.preventDefault();

            try {
                await API.Auth.logout();
                currentUser = null;
                API.clearUserSession();
                updateUIForLoggedOutUser();
                showNotification('You have been logged out successfully.', 'info');
            } catch (error) {
                console.error('Logout error:', error);
                // Still clear local state even if API call fails
                currentUser = null;
                API.clearUserSession();
                updateUIForLoggedOutUser();
            }
        });
    }

    // ========================================
    // NAVBAR SCROLL EFFECT
    // ========================================
    const navbar = document.getElementById('mainNav');

    function handleScroll() {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    }

    window.addEventListener('scroll', handleScroll);

    // ========================================
    // SMOOTH SCROLLING FOR NAV LINKS
    // ========================================
    document.querySelectorAll('a.nav-link[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                const headerOffset = 80;
                const elementPosition = target.getBoundingClientRect().top;
                const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

                window.scrollTo({
                    top: offsetPosition,
                    behavior: 'smooth'
                });

                // Close mobile menu if open
                const navbarCollapse = document.querySelector('.navbar-collapse');
                if (navbarCollapse && navbarCollapse.classList.contains('show')) {
                    navbarCollapse.classList.remove('show');
                }
            }
        });
    });

    // ========================================
    // ACTIVE NAV LINK HIGHLIGHTING
    // ========================================
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-link');

    function highlightNavLink() {
        const scrollPos = window.scrollY + 100;

        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            const sectionHeight = section.offsetHeight;
            const sectionId = section.getAttribute('id');

            if (scrollPos >= sectionTop && scrollPos < sectionTop + sectionHeight) {
                navLinks.forEach(link => {
                    link.classList.remove('active');
                    if (link.getAttribute('href') === '#' + sectionId) {
                        link.classList.add('active');
                    }
                });
            }
        });
    }

    window.addEventListener('scroll', highlightNavLink);

    // ========================================
    // NOTIFICATION SYSTEM
    // ========================================
    function showNotification(message, type = 'info') {
        // Remove existing notification
        const existingNotification = document.querySelector('.custom-notification');
        if (existingNotification) {
            existingNotification.remove();
        }

        // Determine colors based on type
        let bgGradient, borderColor;
        switch(type) {
            case 'success':
                bgGradient = 'linear-gradient(135deg, #28a745 0%, #20c997 100%)';
                borderColor = '#28a745';
                break;
            case 'error':
                bgGradient = 'linear-gradient(135deg, #dc3545 0%, #c82333 100%)';
                borderColor = '#dc3545';
                break;
            case 'info':
            default:
                bgGradient = 'linear-gradient(135deg, #770404 0%, #C90606 100%)';
                borderColor = '#FFD500';
                break;
        }

        // Create notification element
        const notification = document.createElement('div');
        notification.className = 'custom-notification';
        notification.innerHTML = `
            <div class="notification-content">
                <span class="notification-icon">${type === 'success' ? '✅' : type === 'error' ? '❌' : '🔔'}</span>
                <span class="notification-text">${message}</span>
                <button class="notification-close">&times;</button>
            </div>
        `;

        // Add styles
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

        // Add animation styles if not already added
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

        // Close button functionality
        const closeBtn = notification.querySelector('.notification-close');
        closeBtn.addEventListener('click', () => {
            notification.style.animation = 'slideOut 0.3s ease forwards';
            setTimeout(() => notification.remove(), 300);
        });

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.style.animation = 'slideOut 0.3s ease forwards';
                setTimeout(() => notification.remove(), 300);
            }
        }, 5000);
    }

    // ========================================
    // SCROLL REVEAL ANIMATION
    // ========================================
    const revealElements = document.querySelectorAll('.menu-card, .contact-card, .hours-item');

    function revealOnScroll() {
        revealElements.forEach(element => {
            const elementTop = element.getBoundingClientRect().top;
            const windowHeight = window.innerHeight;

            if (elementTop < windowHeight - 100) {
                element.style.opacity = '1';
                element.style.transform = 'translateY(0)';
            }
        });
    }

    // Initialize reveal elements
    revealElements.forEach(element => {
        element.style.opacity = '0';
        element.style.transform = 'translateY(30px)';
        element.style.transition = 'all 0.6s ease';
    });

    window.addEventListener('scroll', revealOnScroll);
    revealOnScroll(); // Trigger on load

    // ========================================
    // PARALLAX EFFECT FOR HERO SECTION
    // ========================================
    const heroSection = document.querySelector('.hero-section');

    function parallaxEffect() {
        const scrolled = window.pageYOffset;
        if (heroSection && scrolled < window.innerHeight) {
            heroSection.style.backgroundPositionY = (scrolled * 0.5) + 'px';
        }
    }

    window.addEventListener('scroll', parallaxEffect);

    // ========================================
    // MENU CARD HOVER EFFECT ENHANCEMENT
    // ========================================
    const menuCards = document.querySelectorAll('.menu-card');

    menuCards.forEach(card => {
        card.addEventListener('mouseenter', function() {
            this.style.zIndex = '10';
        });

        card.addEventListener('mouseleave', function() {
            this.style.zIndex = '1';
        });
    });

    // ========================================
    // INITIALIZE
    // ========================================
    
    (async () => {
        // Check existing session first
        await checkExistingSession();
        
        // Reserve button behavior: require login before navigating to booking
        function setupReserveButton(id) {
            const btn = document.getElementById(id);
            if (btn) {
                // Remove any existing click handlers to prevent duplicates
                btn.removeEventListener('click', handleReserveClick);
                // Add click handler
                btn.addEventListener('click', handleReserveClick);
                console.log('✅ Reserve button setup:', id);
            } else {
                console.log('❌ Button not found:', id);
            }
        }
        
        function handleReserveClick(e) {
            e.preventDefault();
            e.stopPropagation();
            
            console.log('🖱️ Reserve button clicked');
            
            const user = API.getUserSession();
            if (user) {
                console.log('✅ User logged in, redirecting to booking...');
                window.location.href = 'booking.html';
            } else {
                console.log('🔒 User not logged in, showing auth modal...');
                sessionStorage.setItem('postLoginRedirect', 'booking.html');
                const authModalEl = document.getElementById('authModal');
                if (authModalEl) {
                    const authModal = bootstrap.Modal.getOrCreateInstance(authModalEl);
                    authModal.show();
                }
            }
        }
        
        // Setup both buttons
        setupReserveButton('reserveHeroBtn');
        setupReserveButton('reserveSectionBtn');

        console.log('🥩 Sevgyupsal Landing Page with Auth System Loaded Successfully!');
    })();


});

