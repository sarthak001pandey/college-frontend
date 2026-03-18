document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('student-dashboard.html')) {
        initStudentDashboard();
    }
});

function switchView(viewId, element) {
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

    document.getElementById(viewId).classList.add('active');
    element.classList.add('active');
}

async function initStudentDashboard() {
    const name = localStorage.getItem('userName');
    if (name) {
        document.getElementById('studentName').textContent = name;
    }

    try {
        await loadStudentProfile();
        await loadStudentAssignments();
        initChatWidget();
    } catch (err) {
        console.error(err);
    }
}

async function loadStudentProfile() {
    const res = await window.fetchWithAuth('/student/profile');
    if (res.ok) {
        const profile = await res.json();

        // Update DOM Stats
        document.getElementById('studentLevel').textContent = profile.level;
        const currentLevelXp = profile.xp % 100;
        document.getElementById('xpText').textContent = `${currentLevelXp} / 100 XP`;

        // Progress bar width
        document.getElementById('xpBar').style.width = `${currentLevelXp}%`;

        document.getElementById('statXp').textContent = profile.xp;
        document.getElementById('statSubmissions').textContent = profile.attendanceCount; // Mock value for submissions based on attendance logic

        if (profile.totalClasses > 0) {
            const pct = Math.round((profile.attendanceCount / profile.totalClasses) * 100);
            document.getElementById('statAttendance').textContent = `${pct}%`;
        } else {
            document.getElementById('statAttendance').textContent = `100%`;
        }
        
        // Save attendance records globally for the detail view
        window.studentAttendanceRecords = profile.attendanceRecords || [];
        renderAttendanceLog();
    }
}

async function loadStudentAssignments() {
    const res = await window.fetchWithAuth('/student/assignments');
    if (res.ok) {
        const assignments = await res.json();
        const container = document.getElementById('assignmentsContainer');
        container.innerHTML = '';

        let subCount = 0;

        assignments.forEach(assign => {
            if (assign.submissionStatus !== 'pending') subCount++;

            const card = document.createElement('div');
            card.className = 'glass-panel assignment-card';

            const dateStr = new Date(assign.dueDate).toLocaleDateString();

            let statusBadge = `<div class="badge-status badge-${assign.submissionStatus}">${assign.submissionStatus}</div>`;

            let actionArea = '';
            if (assign.submissionStatus === 'pending') {
                actionArea = `
                    <div class="file-upload-wrapper" onclick="document.getElementById('upload_${assign._id}').click()">
                        Upload Mission Intel (File)
                    </div>
                    <input type="file" id="upload_${assign._id}" style="display:none;" onchange="submitAssignment('${assign._id}')">
                `;
            } else if (assign.submissionStatus === 'graded') {
                actionArea = `<p style="margin-top:1rem; color:var(--level-green); font-weight:bold;">Score: ${assign.grade} / 100</p>`;
            } else {
                actionArea = `<p style="margin-top:1rem; color:var(--primary-neon);">Evaluation Pending...</p>`;
            }

            card.innerHTML = `
                ${statusBadge}
                <h3 style="color:var(--primary-neon); margin-bottom:0.5rem; font-family:'Orbitron'; padding-right: 60px;">${assign.title}</h3>
                <p style="color:var(--text-muted); font-size:0.9rem; margin-bottom:1rem;">Taught by: Commander ${assign.teacherId.name}</p>
                <p style="margin-bottom:1rem; font-size: 0.95rem;">${assign.description}</p>
                
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:1rem; border-top:1px solid rgba(255,255,255,0.1); padding-top:1rem;">
                    <div style="font-size:0.85rem; color:var(--text-muted);">Due: ${dateStr}</div>
                    <div style="color:var(--xp-gold); font-weight:bold;">+${assign.xpReward} XP</div>
                </div>
                ${actionArea}
            `;
            container.appendChild(card);
        });

        document.getElementById('statSubmissions').textContent = subCount;
    }
}

async function submitAssignment(assignmentId) {
    const fileInput = document.getElementById(`upload_${assignmentId}`);
    if (!fileInput.files.length) return;

    const file = fileInput.files[0];
    const formData = new FormData();
    formData.append('file', file);

    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/student/assignments/${assignmentId}/submit`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });

        if (res.ok) {
            alert("Mission intel uploaded successfully! +5 XP");
            loadStudentAssignments(); // reload UI
            loadStudentProfile();
        } else {
            const data = await res.json();
            alert("Error: " + data.message);
        }
    } catch (err) {
        alert("Upload failed.");
    }
}

async function renderAttendanceLog() {
    const filter = document.getElementById('semesterFilter').value;
    const tbody = document.getElementById('attendanceLogBody');
    const statsDiv = document.getElementById('semesterAttendanceStats');
    
    tbody.innerHTML = '';
    
    let records = window.studentAttendanceRecords || [];
    
    // Sort records descending by date
    records.sort((a, b) => new Date(b.date) - new Date(a.date));

    // Filter by semester if not 'all'
    if (filter !== 'all') {
        records = records.filter(r => r.semester === Number(filter));
    }

    if (records.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding: 2rem;">No attendance intel found for this sector.</td></tr>';
        statsDiv.textContent = '';
        return;
    }

    let presentCount = 0;
    records.forEach(rc => {
        if (rc.status === 'present') presentCount++;
        
        const tr = document.createElement('tr');
        const d = new Date(rc.date).toLocaleDateString();
        const statusColor = rc.status === 'present' ? 'var(--level-green)' : 'var(--secondary-neon)';
        const statusText = rc.status.toUpperCase();
        
        tr.innerHTML = `
            <td>${d}</td>
            <td>SEMESTER ${rc.semester}</td>
            <td style="color:${statusColor}; font-weight:bold; font-family:'Orbitron';">${statusText}</td>
        `;
        tbody.appendChild(tr);
    });

    const pct = Math.round((presentCount / records.length) * 100);
    statsDiv.textContent = `SECTOR ATTENDANCE: ${pct}%`;
}

// ==== CHATBOT LOGIC ====
function initChatWidget() {
    const toggleBtn = document.getElementById('chatToggleBtn');
    const closeBtn = document.getElementById('chatCloseBtn');
    const widget = document.getElementById('chatWidget');
    const chatForm = document.getElementById('chatForm');

    toggleBtn.addEventListener('click', () => {
        widget.classList.add('open');
    });

    closeBtn.addEventListener('click', () => {
        widget.classList.remove('open');
    });

    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('chatInput');
        const text = input.value.trim();
        if (!text) return;

        appendMessage('user', text);
        input.value = '';

        // Add loading state
        const messages = document.getElementById('chatMessages');
        const loadingBox = document.createElement('div');
        loadingBox.className = 'msg-bubble msg-ai';
        loadingBox.id = 'typingBubble';
        loadingBox.textContent = 'Processing...';
        messages.appendChild(loadingBox);
        messages.scrollTop = messages.scrollHeight;

        try {
            const res = await window.fetchWithAuth('/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: text })
            });
            const data = await res.json();

            document.getElementById('typingBubble').remove();
            if (res.ok) {
                appendMessage('ai', data.reply);
            } else {
                appendMessage('ai', "Error contacting central command.");
            }
        } catch (err) {
            document.getElementById('typingBubble').remove();
            appendMessage('ai', "Critical failure in AI unit.");
        }
    });
}

function appendMessage(sender, text) {
    const messages = document.getElementById('chatMessages');
    const div = document.createElement('div');
    div.className = `msg-bubble msg-${sender}`;
    div.textContent = text;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
}
