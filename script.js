const API_URL = 'https://college-backend-5b6l.onrender.com/api';

// ===== UI LOGIC FOR INDEX.HTML =====
document.addEventListener('DOMContentLoaded', () => {
    
    // Redirect if already logged in
    if(window.location.pathname.endsWith('index.html') || window.location.pathname === '/') {
       const token = localStorage.getItem('token');
       const role = localStorage.getItem('role');
       if(token && role) {
           window.location.href = role === 'student' ? 'student-dashboard.html' : 'teacher-dashboard.html';
       }
    }

    const authTabs = document.querySelectorAll('.auth-tab');
    if (authTabs.length > 0) {
        authTabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                // Remove active from all tabs
                authTabs.forEach(t => t.classList.remove('active'));
                // Add active to clicked tab
                e.target.classList.add('active');
                
                // Hide all panels
                document.querySelectorAll('.form-panel').forEach(p => p.classList.remove('active'));
                
                // Show target panel
                const targetId = e.target.getAttribute('data-target');
                document.getElementById(targetId).classList.add('active');
                
                // Ensure forgot password is hidden when switching tabs
                document.getElementById('forgotPanel').classList.remove('active');
                document.getElementById('authTabs').style.display = 'flex';
                clearAlert();
            });
        });
    }

    const roleOptions = document.querySelectorAll('.role-option');
    if (roleOptions.length > 0) {
        roleOptions.forEach(opt => {
            opt.addEventListener('click', (e) => {
                roleOptions.forEach(o => o.classList.remove('selected'));
                e.target.classList.add('selected');
                document.getElementById('regRole').value = e.target.getAttribute('data-value');
            });
        });
    }

    // Forms
    const loginForm = document.getElementById('loginForm');
    if(loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    const registerForm = document.getElementById('registerForm');
    if(registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
    const forgotForm = document.getElementById('forgotForm');
    if(forgotForm) {
        forgotForm.addEventListener('submit', handleForgotPassword);
    }
});

function toggleForgotPassword(show) {
    if(show) {
        document.getElementById('authTabs').style.display = 'none';
        document.getElementById('loginPanel').classList.remove('active');
        document.getElementById('registerPanel').classList.remove('active');
        document.getElementById('forgotPanel').classList.add('active');
    } else {
        document.getElementById('authTabs').style.display = 'flex';
        document.getElementById('forgotPanel').classList.remove('active');
        document.getElementById('loginPanel').classList.add('active');
    }
    clearAlert();
}

function showAlert(message, type = 'error') {
    const alertBox = document.getElementById('authAlert');
    alertBox.textContent = message;
    alertBox.className = `alert-box alert-${type}`;
    alertBox.style.display = 'block';
}

function clearAlert() {
    const alertBox = document.getElementById('authAlert');
    if(alertBox) alertBox.style.display = 'none';
}

// ===== API CALLS =====

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const res = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();

        if (res.ok) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('role', data.role);
            localStorage.setItem('userName', data.name);
            showAlert('Login successful! Initializing Uplink...', 'success');
            setTimeout(() => {
                window.location.href = data.role === 'student' ? 'student-dashboard.html' : 'teacher-dashboard.html';
            }, 1000);
        } else {
            showAlert(data.message || 'Login failed');
        }
    } catch (error) {
        showAlert('Server Error: ' + error.message);
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('regName').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;
    const role = document.getElementById('regRole').value;

    try {
        const res = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password, role })
        });
        const data = await res.json();

        if (res.ok) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('role', data.role);
            localStorage.setItem('userName', data.name);
            showAlert('Profile Initialized! Accessing Nexus...', 'success');
            setTimeout(() => {
                window.location.href = data.role === 'student' ? 'student-dashboard.html' : 'teacher-dashboard.html';
            }, 1000);
        } else {
            showAlert(data.message || 'Registration failed');
        }
    } catch (error) {
        showAlert('Server Error: ' + error.message);
    }
}

async function handleForgotPassword(e) {
    e.preventDefault();
    const email = document.getElementById('forgotEmail').value;
    const newPassword = document.getElementById('newPassword').value;

    try {
        const res = await fetch(`${API_URL}/auth/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, newPassword })
        });
        const data = await res.json();

        if (res.ok) {
            showAlert('Password Restored. You may now login.', 'success');
            setTimeout(() => {
                toggleForgotPassword(false);
            }, 2000);
        } else {
            showAlert(data.message || 'Reset failed');
        }
    } catch (error) {
        showAlert('Server Error: ' + error.message);
    }
}

// ===== UTILS EXPORTED TO WINDOW FOR DASHBOARDS =====
window.logout = function() {
    localStorage.clear();
    window.location.href = 'index.html';
};

window.fetchWithAuth = async function(endpoint, options = {}) {
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = 'index.html';
        throw new Error("No token found");
    }

    const headers = {
        'Authorization': `Bearer ${token}`,
        ...options.headers
    };

    const config = {
        ...options,
        headers
    };

    const res = await fetch(`${API_URL}${endpoint}`, config);
    if (res.status === 401 || res.status === 403) {
        localStorage.clear();
        window.location.href = 'index.html';
    }
    return res;
};
