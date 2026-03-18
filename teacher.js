document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('teacher-dashboard.html')) {
        initTeacherDashboard();
    }
});

function switchView(viewId, element) {
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    
    document.getElementById(viewId).classList.add('active');
    element.classList.add('active');
}

async function initTeacherDashboard() {
    const name = localStorage.getItem('userName');
    if(name) {
        document.getElementById('teacherName').textContent = name;
    }

    try {
        await loadDashboardStats();
        await loadDropdownAssignments();
        await loadStudentsRoster();
        
        document.getElementById('createAssignmentForm').addEventListener('submit', handleCreateAssignment);
        document.getElementById('gradeForm').addEventListener('submit', submitGrade);
    } catch (err) {
        console.error(err);
    }
}

async function loadDashboardStats() {
    const res = await window.fetchWithAuth('/teacher/dashboard');
    if(res.ok) {
        const data = await res.json();
        
        document.getElementById('statStudents').textContent = data.stats.studentCount || 0;
        document.getElementById('statAssignments').textContent = data.stats.assignmentCount || 0;
        document.getElementById('statSubmissions').textContent = data.stats.submissionCount || 0;
        
        const tbody = document.getElementById('recentActivityBody');
        tbody.innerHTML = '';
        if(data.recentSubmissions && data.recentSubmissions.length > 0) {
            data.recentSubmissions.forEach(sub => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${sub.studentId.name}</td>
                    <td>${sub.assignmentId.title}</td>
                    <td style="color:${sub.status === 'graded' ? 'var(--level-green)' : 'var(--xp-gold)'}">${sub.status}</td>
                    <td><button class="btn btn-secondary" style="padding:0.4rem; font-size:0.75rem;" onclick="switchView('gradingView', document.querySelectorAll('.nav-item')[2]); document.getElementById('assignmentSelect').value='${sub.assignmentId._id}'; loadSubmissionsForAssignment();">Review</button></td>
                `;
                tbody.appendChild(tr);
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="4">No recent activity detected.</td></tr>';
        }
    }
}

async function handleCreateAssignment(e) {
    e.preventDefault();
    const title = document.getElementById('assignTitle').value;
    const description = document.getElementById('assignDesc').value;
    const dueDate = document.getElementById('assignDate').value;
    const xpReward = document.getElementById('assignXP').value;
    const file = document.getElementById('assignFile').files[0];

    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('dueDate', dueDate);
    formData.append('xpReward', xpReward);
    if(file) {
        formData.append('file', file);
    }

    const token = localStorage.getItem('token');
    const alertBox = document.getElementById('missionAlert');
    
    try {
        const res = await fetch(`${API_URL}/teacher/assignments`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
        });

        if(res.ok) {
            alertBox.style.display = 'block';
            alertBox.className = 'alert-box alert-success';
            alertBox.textContent = 'Mission successfully deployed to all students.';
            document.getElementById('createAssignmentForm').reset();
            loadDashboardStats();
            loadDropdownAssignments();
            setTimeout(() => { alertBox.style.display = 'none'; }, 3000);
        } else {
            const data = await res.json();
            alertBox.style.display = 'block';
            alertBox.className = 'alert-box alert-error';
            alertBox.textContent = data.message;
        }
    } catch(err) {
        console.error(err);
    }
}

async function loadDropdownAssignments() {
    const res = await window.fetchWithAuth('/teacher/assignments');
    if(res.ok) {
        const data = await res.json();
        const select = document.getElementById('assignmentSelect');
        // keep first option, delete rest
        while (select.options.length > 1) { select.remove(1); }
        
        // attach loaded data to window object for reference when grading
        window.currentAssignments = data; 
        
        data.forEach(assign => {
            const opt = document.createElement('option');
            opt.value = assign._id;
            opt.textContent = assign.title;
            select.appendChild(opt);
        });
    }
}

async function loadSubmissionsForAssignment() {
    const select = document.getElementById('assignmentSelect');
    const assignmentId = select.value;
    const tbody = document.getElementById('submissionsTableBody');
    
    if(!assignmentId) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Select a mission to view data.</td></tr>';
        return;
    }

    // find max xp
    const assignment = window.currentAssignments.find(a => a._id === assignmentId);
    window.currentMaxXP = assignment ? assignment.xpReward : 50;

    const res = await window.fetchWithAuth(`/teacher/assignments/${assignmentId}/submissions`);
    if(res.ok) {
        const submissions = await res.json();
        tbody.innerHTML = '';
        
        if(submissions.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">No submissions for this mission yet.</td></tr>';
            return;
        }

        submissions.forEach(sub => {
            const isGraded = sub.status === 'graded';
            const statusColor = isGraded ? 'var(--level-green)' : 'var(--xp-gold)';
            const scoreText = isGraded ? `${sub.grade} | +${sub.xpEarned}XP` : '---';
            
            const btn = `<button class="btn btn-secondary" style="padding:0.4rem; font-size:0.75rem;" onclick="openGradeModal('${sub._id}')">${isGraded ? 'Update' : 'Evaluate'}</button>`;
            
            // link to download resource if we mapped it, or just show text
            const backendBase = API_URL.replace('/api', '');
            const fileLink = `<a href="${backendBase}/uploads/${sub.filePath}" target="_blank" style="color:var(--primary-neon); text-decoration:none;">${sub.originalFileName}</a>`;

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><div>${sub.studentId.name}</div><div style="font-size:0.75rem; color:var(--text-muted)">Lvl: ${sub.studentId.level} | XP: ${sub.studentId.xp}</div></td>
                <td>${fileLink}</td>
                <td style="color:${statusColor}; font-weight:bold; text-transform:uppercase; font-size:0.8rem;">${sub.status}</td>
                <td style="color:var(--text-main); font-family:'Orbitron';">${scoreText}</td>
                <td>${btn}</td>
            `;
            tbody.appendChild(tr);
        });
    }
}

function openGradeModal(submissionId) {
    document.getElementById('gradeSubmissionId').value = submissionId;
    document.getElementById('maxXPLabel').textContent = window.currentMaxXP;
    document.getElementById('gradeXP').max = window.currentMaxXP;
    document.getElementById('gradeXP').value = window.currentMaxXP; // default to max
    
    document.getElementById('gradeModalOverlay').classList.add('active');
}

function closeGradeModal() {
    document.getElementById('gradeModalOverlay').classList.remove('active');
    document.getElementById('gradeForm').reset();
}

async function submitGrade(e) {
    e.preventDefault();
    const id = document.getElementById('gradeSubmissionId').value;
    const gradeVal = document.getElementById('gradeScore').value;
    const xpVal = document.getElementById('gradeXP').value;
    const feedback = document.getElementById('gradeFeedback').value;

    const res = await window.fetchWithAuth(`/teacher/submissions/${id}/grade`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grade: gradeVal, xpEarned: xpVal, feedback })
    });

    if(res.ok) {
        closeGradeModal();
        loadSubmissionsForAssignment();
        loadDashboardStats();
    } else {
        alert("Failed to grade submission.");
    }
}

async function loadStudentsRoster() {
    const res = await window.fetchWithAuth('/teacher/students');
    if(res.ok) {
        const students = await res.json();
        const tbody = document.getElementById('studentsTableBody');
        tbody.innerHTML = '';
        
        students.forEach(student => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong style="color:white">${student.name}</strong></td>
                <td>${student.email}</td>
                <td style="color:var(--level-green); font-weight:bold; font-family:'Orbitron';">LVL ${student.level}</td>
                <td style="color:var(--xp-gold); font-family:'Orbitron';">${student.xp}</td>
                <td style="display:flex; gap:0.5rem;">
                    <button class="btn btn-secondary" style="padding:0.4rem; font-size:0.75rem; border-color:var(--level-green); color:var(--level-green);" onclick="markAttendance('${student._id}', 'present')">+ Present</button>
                    <button class="btn btn-secondary" style="padding:0.4rem; font-size:0.75rem; border-color:var(--secondary-neon); color:var(--secondary-neon);" onclick="markAttendance('${student._id}', 'absent')">- Absent</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }
}

async function markAttendance(studentId, status) {
    const dateVal = document.getElementById('attendanceDate').value;
    const semVal = document.getElementById('attendanceSemester').value;

    if (!dateVal) {
        alert("Please select an attendance date.");
        return;
    }

    const res = await window.fetchWithAuth(`/teacher/attendance/${studentId}`, {
         method: 'PUT',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ status: status, date: dateVal, semester: Number(semVal) })
    });
    
    if(res.ok) {
         loadStudentsRoster(); // Reload to see xp changes
    } else {
         const data = await res.json();
         alert("Failed to mark attendance: " + data.message);
    }
}
