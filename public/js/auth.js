/* ═══════════════════════════════════════════════
   Auth UI Controller
   ═══════════════════════════════════════════════ */
const AuthManager = {
    initialized: false,

    init() {
        if (this.initialized) return;
        this.initialized = true;

        // Tab switching
        document.querySelectorAll('.auth-tab').forEach(tab => {
            tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
        });

        // Login form
        document.getElementById('login-form').addEventListener('submit', (e) => this.handleLogin(e));

        // Register form
        document.getElementById('register-form').addEventListener('submit', (e) => this.handleRegister(e));

        // Password visibility toggles
        this.setupPasswordToggles();
    },

    setupPasswordToggles() {
        document.querySelectorAll('.password-toggle').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetId = btn.dataset.target;
                const input = document.getElementById(targetId);
                if (!input) return;

                if (input.type === 'password') {
                    input.type = 'text';
                    btn.textContent = '🙈';
                } else {
                    input.type = 'password';
                    btn.textContent = '👁️';
                }
                input.focus();
            });
        });
    },

    switchTab(tab) {
        // Update tab buttons
        document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
        document.querySelector(`[data-tab="${tab}"]`).classList.add('active');

        // Toggle forms
        const loginForm = document.getElementById('login-form');
        const registerForm = document.getElementById('register-form');

        if (tab === 'login') {
            loginForm.classList.remove('hidden');
            registerForm.classList.add('hidden');
        } else {
            loginForm.classList.add('hidden');
            registerForm.classList.remove('hidden');
        }

        this.clearErrors();
    },

    async handleLogin(e) {
        e.preventDefault();
        this.clearErrors();

        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;

        if (!email || !password) {
            this.showError('login', 'Please fill in all fields.');
            return;
        }

        const submitBtn = document.getElementById('login-submit');
        this.setLoading(submitBtn, true);

        try {
            const data = await API.login({ email, password });
            API.setToken(data.token);
            window.dispatchEvent(new CustomEvent('auth:success', { detail: data.user }));
        } catch (err) {
            this.showError('login', err.message);
        } finally {
            this.setLoading(submitBtn, false);
        }
    },

    async handleRegister(e) {
        e.preventDefault();
        this.clearErrors();

        const username = document.getElementById('register-username').value.trim();
        const email = document.getElementById('register-email').value.trim();
        const password = document.getElementById('register-password').value;
        const confirm = document.getElementById('register-confirm').value;

        if (!username || !email || !password || !confirm) {
            this.showError('register', 'Please fill in all fields.');
            return;
        }

        if (username.length < 3) {
            this.showError('register', 'Username must be at least 3 characters.');
            return;
        }

        if (password.length < 6) {
            this.showError('register', 'Password must be at least 6 characters.');
            return;
        }

        if (password !== confirm) {
            this.showError('register', 'Passwords do not match.');
            return;
        }

        const submitBtn = document.getElementById('register-submit');
        this.setLoading(submitBtn, true);

        try {
            const data = await API.register({ username, email, password });
            API.setToken(data.token);
            window.dispatchEvent(new CustomEvent('auth:success', { detail: data.user }));
        } catch (err) {
            this.showError('register', err.message);
        } finally {
            this.setLoading(submitBtn, false);
        }
    },

    showError(form, message) {
        const errorDiv = document.getElementById(`${form}-error`);
        errorDiv.textContent = message;
        errorDiv.classList.remove('hidden');

        // Auto-hide after 5 seconds
        setTimeout(() => {
            errorDiv.classList.add('hidden');
        }, 5000);
    },

    clearErrors() {
        document.querySelectorAll('.auth-error').forEach(el => el.classList.add('hidden'));
    },

    setLoading(btn, loading) {
        const text = btn.querySelector('.btn-text');
        const loader = btn.querySelector('.btn-loader');
        if (loading) {
            text.classList.add('hidden');
            loader.classList.remove('hidden');
            btn.disabled = true;
        } else {
            text.classList.remove('hidden');
            loader.classList.add('hidden');
            btn.disabled = false;
        }
    },

    resetForms() {
        document.getElementById('login-form').reset();
        document.getElementById('register-form').reset();
        this.switchTab('login');
        this.clearErrors();
    }
};

window.AuthManager = AuthManager;
