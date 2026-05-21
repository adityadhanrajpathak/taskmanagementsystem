/* ═══════════════════════════════════════════════
   Main App Controller — Transitions, Mobile Menu
   ═══════════════════════════════════════════════ */
const App = {
    currentUser: null,

    async init() {
        // Check for existing token
        const token = API.getToken();
        if (token) {
            try {
                const data = await API.getProfile();
                this.showDashboard(data.user);
            } catch (err) {
                // Token expired or invalid
                API.removeToken();
                this.showAuth();
            }
        } else {
            this.showAuth();
        }

        // Global event listeners
        window.addEventListener('auth:success', (e) => {
            this.transitionToDashboard(e.detail);
        });

        window.addEventListener('auth:expired', () => {
            this.showAuth();
            TaskManager.showToast('Session expired. Please log in again.', 'error');
        });

        // Mobile menu
        this.initMobileMenu();
    },

    /* ─── Page Transitions ─── */
    transitionToDashboard(user) {
        const authSection = document.getElementById('auth-section');
        const dashSection = document.getElementById('dashboard-section');

        // Animate auth section out
        authSection.classList.add('page-exit');

        setTimeout(() => {
            authSection.classList.add('hidden');
            authSection.classList.remove('page-exit');

            // Show and animate dashboard in
            dashSection.classList.remove('hidden');
            dashSection.classList.add('page-enter');

            this.setupDashboard(user);

            // Remove the animation class after it plays
            setTimeout(() => {
                dashSection.classList.remove('page-enter');
            }, 500);
        }, 450);
    },

    showAuth() {
        this.currentUser = null;
        const authSection = document.getElementById('auth-section');
        const dashSection = document.getElementById('dashboard-section');

        authSection.classList.remove('hidden');
        dashSection.classList.add('hidden');

        AuthManager.init();
        AuthManager.resetForms();

        // Disconnect WebSocket
        TaskWebSocket.disconnect();

        // Close mobile menu
        this.closeMobileMenu();
    },

    showDashboard(user) {
        const authSection = document.getElementById('auth-section');
        const dashSection = document.getElementById('dashboard-section');

        authSection.classList.add('hidden');
        dashSection.classList.remove('hidden');

        this.setupDashboard(user);
    },

    setupDashboard(user) {
        this.currentUser = user;

        // Set user info in header
        document.getElementById('user-name').textContent = user.username;
        document.getElementById('user-avatar').textContent = user.username.charAt(0).toUpperCase();

        // Set mobile sidebar user info
        const mobileAvatar = document.getElementById('mobile-user-avatar');
        const mobileName = document.getElementById('mobile-user-name');
        if (mobileAvatar) mobileAvatar.textContent = user.username.charAt(0).toUpperCase();
        if (mobileName) mobileName.textContent = user.username;

        // Logout handler (desktop)
        document.getElementById('logout-btn').onclick = () => this.handleLogout();

        // Logout handler (mobile)
        const mobileLogout = document.getElementById('mobile-logout-btn');
        if (mobileLogout) mobileLogout.onclick = () => this.handleLogout();

        // Initialize task manager
        TaskManager.init();

        // Connect WebSocket
        TaskWebSocket.connect();
    },

    /* ─── Mobile Menu ─── */
    initMobileMenu() {
        const hamburger = document.getElementById('hamburger-btn');
        const overlay = document.getElementById('mobile-sidebar-overlay');

        if (hamburger) {
            hamburger.addEventListener('click', () => this.toggleMobileMenu());
        }

        if (overlay) {
            overlay.addEventListener('click', () => this.closeMobileMenu());
        }

        // Mobile filter buttons
        document.querySelectorAll('[data-mobile-filter]').forEach(btn => {
            btn.addEventListener('click', () => {
                // Update active state
                document.querySelectorAll('[data-mobile-filter]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                const filter = btn.dataset.mobileFilter;
                const statusValue = filter === 'all' ? '' : filter;

                // Sync with desktop filter buttons
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                const desktopBtn = document.querySelector(`.filter-btn[data-filter="${filter}"]`);
                if (desktopBtn) desktopBtn.classList.add('active');

                TaskManager.updateFilters('status', statusValue);
                this.closeMobileMenu();
            });
        });

        // Mobile priority buttons
        document.querySelectorAll('[data-mobile-priority]').forEach(btn => {
            btn.addEventListener('click', () => {
                const priority = btn.dataset.mobilePriority;

                // Sync with desktop priority select
                const prioritySelect = document.getElementById('priority-filter');
                if (prioritySelect) prioritySelect.value = priority;

                TaskManager.updateFilters('priority', priority);
                this.closeMobileMenu();
            });
        });
    },

    toggleMobileMenu() {
        const sidebar = document.getElementById('mobile-sidebar');
        const overlay = document.getElementById('mobile-sidebar-overlay');
        const hamburger = document.getElementById('hamburger-btn');

        if (!sidebar) return;

        const isOpen = sidebar.classList.contains('active');

        if (isOpen) {
            this.closeMobileMenu();
        } else {
            sidebar.classList.add('active');
            overlay.classList.add('active');
            hamburger.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    },

    closeMobileMenu() {
        const sidebar = document.getElementById('mobile-sidebar');
        const overlay = document.getElementById('mobile-sidebar-overlay');
        const hamburger = document.getElementById('hamburger-btn');

        if (sidebar) sidebar.classList.remove('active');
        if (overlay) overlay.classList.remove('active');
        if (hamburger) hamburger.classList.remove('active');
        document.body.style.overflow = '';
    },

    /* ─── Logout ─── */
    handleLogout() {
        this.closeMobileMenu();
        API.removeToken();
        TaskWebSocket.disconnect();
        TaskManager.reset();
        this.showAuth();
    }
};

// Boot
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});

window.App = App;
