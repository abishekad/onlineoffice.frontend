import {
  adminUpdateAttendance,
  API_BASE,
  approveEmployee,
  checkIn,
  checkOut,
  getEmployees,
  getSummary,
  loginUser,
  registerUser,
  updateAttendanceStatus,
} from './api.js';

const authSection = document.getElementById('auth-section');
const mainApp = document.getElementById('main-app');
const employeeSection = document.getElementById('employee-section');
const hrSection = document.getElementById('hr-section');
const logoutBtn = document.getElementById('logout-btn');
const userWelcome = document.getElementById('user-welcome');

const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const loginFeedback = document.getElementById('login-feedback');
const registerFeedback = document.getElementById('register-feedback');

const TAB_BUTTONS = document.querySelectorAll('.tab-btn');

const clockStatusEl = document.getElementById('clock-status');
const lastActivityEl = document.getElementById('last-activity');
const daysPresentEl = document.getElementById('days-present');
const totalHoursEl = document.getElementById('hours-total');
const attendanceRowsEl = document.getElementById('attendance-rows');
const attendanceEmptyEl = document.getElementById('attendance-empty');
const refreshAttendanceBtn = document.getElementById('refresh-attendance');
const clockInBtn = document.getElementById('clock-in-btn');
const clockOutBtn = document.getElementById('clock-out-btn');
const toggleHistoryBtn = document.getElementById('toggle-history-btn');
const historyTableWrapper = document.getElementById('history-table-wrapper');

const hrRowsEl = document.getElementById('hr-rows');
const hrEmptyEl = document.getElementById('hr-empty');
const hrFilterSelect = document.getElementById('hr-filter');
const hrRefreshBtn = document.getElementById('hr-refresh');
const hrExportBtn = document.getElementById('hr-export');
const pendingUsersCard = document.getElementById('pending-users-card');
const pendingUsersList = document.getElementById('pending-users-list');
const pendingEmptyEl = document.getElementById('pending-empty');
const pendingRefreshBtn = document.getElementById('pending-refresh');
const hrEditPanel = document.getElementById('hr-edit-panel');
const hrEditForm = document.getElementById('hr-edit-form');
const hrCancelEditBtn = document.getElementById('hr-cancel-edit');

const state = {
  user: null,
  token: null,
  attendance: [],
  loadingAttendance: false,
  hrEntries: [],
  loadingHr: false,
  hrFilter: 'all',
  selectedRecordId: null,
  pendingUsers: [],
  loadingPendingUsers: false,
};

function setFeedback(target, message, type = 'error') {
  target.textContent = message;
  target.classList.remove('success', 'error');
  if (message) {
    target.classList.add(type);
  }
}

function setLoading(form, isLoading) {
  const submitBtn = form.querySelector('button[type="submit"]');
  if (!submitBtn.dataset.defaultLabel) {
    submitBtn.dataset.defaultLabel = submitBtn.textContent;
  }
  submitBtn.disabled = isLoading;
  submitBtn.textContent = isLoading ? 'Please wait...' : submitBtn.dataset.defaultLabel;
}

function persistSession(user, token) {
  state.user = user;
  state.token = token;
  if (token) {
    localStorage.setItem('office_token', token);
    localStorage.setItem('office_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('office_token');
    localStorage.removeItem('office_user');
  }
  handleStateChange();
}

function restoreSession() {
  const savedToken = localStorage.getItem('office_token');
  const savedUser = localStorage.getItem('office_user');
  if (savedToken && savedUser) {
    state.token = savedToken;
    state.user = JSON.parse(savedUser);
    handleStateChange();
  }
}

function handleStateChange() {
  // Routing Logic
  const path = window.location.pathname;
  const isDashboard = path.includes('dashboard.html');
  const isLogin = path.includes('index.html') || path === '/' || path.endsWith('/');

  console.log('handleStateChange:', { path, isDashboard, isLogin, user: state.user, token: state.token });

  updateView();
  if (!state.user || !state.token) {
    state.attendance = [];
    state.hrEntries = [];
    state.selectedRecordId = null;
    state.pendingUsers = [];
    renderAttendance();
    selectHrRecord(null);
    renderPendingUsers();

    if (isDashboard) {
      window.location.href = 'index.html';
    }
    return;
  }

  if (userWelcome) {
    userWelcome.textContent = `Welcome, ${state.user.name || 'User'}`;
  }

  if (state.user && state.token) {
    console.log('User logged in:', state.user);
    // User is logged in
    if (isLogin) {
      window.location.href = 'dashboard.html';
      return;
    }

    // Default to employee if role is missing or invalid
    const role = state.user.role || 'employee';

    if (role === 'employee') {
      refreshAttendance();
    } else if (role === 'hr') {
      refreshHrDashboard();
      refreshPendingUsers();
    } else {
      console.warn('Unknown role:', role);
      // Fallback to employee view just in case
      refreshAttendance();
    }
  } else {
    // User is NOT logged in
    if (isDashboard) {
      window.location.href = 'index.html';
      return;
    }
  }
}

function updateView() {
  const isAuthed = Boolean(state.user && state.token);

  if (authSection) authSection.classList.toggle('hidden', isAuthed);
  if (mainApp) mainApp.classList.toggle('hidden', !isAuthed);

  if (isAuthed) {
    const role = state.user.role || 'employee';
    if (employeeSection) employeeSection.classList.toggle('hidden', role !== 'employee');
    if (hrSection) hrSection.classList.toggle('hidden', role !== 'hr');
  }
}

function switchTab(targetTab) {
  TAB_BUTTONS.forEach((btn) => {
    const isActive = btn.dataset.tab === targetTab;
    btn.classList.toggle('active', isActive);
  });
  loginForm.classList.toggle('hidden', targetTab !== 'login');
  registerForm.classList.toggle('hidden', targetTab !== 'register');
}

function resetForms() {
  loginForm.reset();
  registerForm.reset();
  setFeedback(loginFeedback, '');
  setFeedback(registerFeedback, '');
}

if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(loginForm);
    const payload = Object.fromEntries(formData.entries());

    setFeedback(loginFeedback, '');
    setLoading(loginForm, true);
    try {
      const { token, user } = await loginUser(payload);
      setFeedback(loginFeedback, 'Success! Redirecting...', 'success');
      // Small delay to show success message
      setTimeout(() => persistSession(user, token), 500);
    } catch (error) {
      setFeedback(loginFeedback, error.message);
    } finally {
      setLoading(loginForm, false);
    }
  });
}

if (registerForm) {
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(registerForm);
    const payload = Object.fromEntries(formData.entries());

    setFeedback(registerFeedback, '');
    setLoading(registerForm, true);
    try {
      await registerUser(payload);
      setFeedback(registerFeedback, 'Account created! Please wait for HR approval.', 'success');
      registerForm.reset();
      setTimeout(() => switchTab('login'), 2000);
    } catch (error) {
      setFeedback(registerFeedback, error.message);
    } finally {
      setLoading(registerForm, false);
    }
  });
}

TAB_BUTTONS.forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    console.log('Logout clicked');
    persistSession(null, null);
    resetForms();
    // Force redirect to index.html
    window.location.href = 'index.html';
  });
}

// Show/Hide Password Toggle
const showPasswordCheckbox = document.getElementById('show-password-login');
if (showPasswordCheckbox) {
  showPasswordCheckbox.addEventListener('change', (e) => {
    const passwordInput = loginForm.querySelector('input[name="password"]');
    if (passwordInput) {
      passwordInput.type = e.target.checked ? 'text' : 'password';
    }
  });
}

clockInBtn?.addEventListener('click', async () => {
  console.log('Check-in button clicked');
  setClockLoading(true);
  try {
    console.log('Calling checkIn API...');
    const result = await checkIn();
    console.log('Check-in successful:', result);
    // Immediately add the new entry to state
    state.attendance.unshift(result); // Add to beginning for proper sorting
    // Force re-render to show the Check Out button immediately
    renderAttendance();
    console.log('UI updated - Check Out button should now be visible');
  } catch (error) {
    console.error('Check-in error:', error);
    alert(error.message);
  } finally {
    setClockLoading(false);
  }
});

toggleHistoryBtn?.addEventListener('click', () => {
  const isHidden = historyTableWrapper.classList.contains('hidden');
  if (isHidden) {
    historyTableWrapper.classList.remove('hidden');
    toggleHistoryBtn.textContent = 'Hide History';
  } else {
    historyTableWrapper.classList.add('hidden');
    toggleHistoryBtn.textContent = 'View History';
  }
});

clockOutBtn?.addEventListener('click', async () => {
  setClockLoading(true);
  try {
    await checkOut();
    // Force refresh to get updated data with hours calculated
    state.loadingAttendance = false; // Reset the guard
    await refreshAttendance();
  } catch (error) {
    alert(error.message);
  } finally {
    setClockLoading(false);
  }
});

refreshAttendanceBtn?.addEventListener('click', () => {
  refreshAttendance();
});

hrFilterSelect?.addEventListener('change', (event) => {
  state.hrFilter = event.target.value;
  renderHrPanel();
});

hrRefreshBtn?.addEventListener('click', () => {
  refreshHrDashboard();
});

hrExportBtn?.addEventListener('click', () => {
  exportHrCsv();
});

pendingRefreshBtn?.addEventListener('click', () => {
  refreshPendingUsers();
});

pendingUsersList?.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-approve-id]');
  if (!button) return;
  const { approveId } = button.dataset;
  try {
    await approveEmployee(approveId);
    await Promise.all([refreshPendingUsers(), refreshHrDashboard()]);
  } catch (error) {
    alert(error.message);
  }
});

hrRowsEl?.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  if (!id) return;
  if (action === 'approve' || action === 'reject') {
    try {
      await updateAttendanceStatus(id, action === 'approve' ? 'approved' : 'rejected');
      await refreshHrDashboard();
    } catch (error) {
      alert(error.message);
    }
  }
  if (action === 'edit') {
    selectHrRecord(id);
    hrEditPanel?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});

hrEditForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(hrEditForm);
  const id = formData.get('id');
  if (!id) return;
  const payload = {
    id,
    clockIn: toIsoString(formData.get('clockIn')),
    status: formData.get('status'),
  };
  const clockOutValue = formData.get('clockOut');
  payload.clockOut = clockOutValue ? toIsoString(clockOutValue) : null;
  try {
    await adminUpdateAttendance(payload);
    await refreshHrDashboard();
    selectHrRecord(id);
  } catch (error) {
    alert(error.message);
  }
});

hrCancelEditBtn?.addEventListener('click', () => selectHrRecord(null));

function setClockLoading(isLoading) {
  if (!clockInBtn || !clockOutBtn || !refreshAttendanceBtn) return;
  clockInBtn.disabled = isLoading;
  clockOutBtn.disabled = isLoading;
  refreshAttendanceBtn.disabled = isLoading;
}

async function refreshAttendance() {
  if (state.loadingAttendance) return;
  state.loadingAttendance = true;
  try {
    const entries = await getSummary();
    state.attendance = entries;
    renderAttendance();
  } catch (error) {
    console.error(error);
  } finally {
    state.loadingAttendance = false;
  }
}



async function refreshHrDashboard() {
  if (state.loadingHr) return;
  state.loadingHr = true;
  try {
    const entries = await getSummary();
    state.hrEntries = entries;
    renderHrPanel();
    if (state.selectedRecordId) {
      selectHrRecord(state.selectedRecordId);
    }
  } catch (error) {
    console.error(error);
  } finally {
    state.loadingHr = false;
  }
}

async function refreshPendingUsers() {
  if (!state.user || state.user.role !== 'hr' || state.loadingPendingUsers) {
    return;
  }
  state.loadingPendingUsers = true;
  try {
    const users = await getEmployees();
    state.pendingUsers = users;
    renderPendingUsers();
  } catch (error) {
    console.error(error);
  } finally {
    state.loadingPendingUsers = false;
  }
}

function renderHrPanel() {
  if (!hrRowsEl) return;
  const filtered = getFilteredHrEntries();

  hrRowsEl.innerHTML = filtered
    .map((entry) => {
      const selectedClass = entry.id === state.selectedRecordId ? 'selected' : '';
      return `<tr data-id="${entry.id}" class="${selectedClass}">
        <td>${entry.userName}</td>
        <td>${formatDate(entry.clockIn)}</td>
        <td>${entry.clockIn ? formatTime(entry.clockIn) : '—'}</td>
        <td>${entry.clockOut ? formatTime(entry.clockOut) : '—'}</td>
        <td>${entry.hours ? entry.hours.toFixed(2) : '—'}</td>
        <td class="status-${entry.status}">${entry.status}</td>
        <td>
          <button class="tiny-btn edit" data-action="edit" data-id="${entry.id}">Edit</button>
        </td>
      </tr>`;
    })
    .join('');

  if (hrEmptyEl) {
    hrEmptyEl.hidden = filtered.length > 0;
  }
}

function selectHrRecord(id) {
  state.selectedRecordId = id;
  if (!id || !hrEditPanel || !hrEditForm) {
    state.selectedRecordId = null;
    hrEditPanel?.classList.add('hidden');
    hrEditForm?.reset();
    renderHrPanel();
    return;
  }
  const entry = state.hrEntries.find((item) => item.id === id);
  if (!entry) {
    selectHrRecord(null);
    return;
  }
  hrEditPanel.classList.remove('hidden');
  hrEditForm.elements.id.value = entry.id;
  hrEditForm.elements.clockIn.value = toLocalInputValue(entry.clockIn);
  hrEditForm.elements.clockOut.value = entry.clockOut ? toLocalInputValue(entry.clockOut) : '';
  hrEditForm.elements.status.value = entry.status;
  renderHrPanel();
}

// Update renderAttendance to show both buttons
function renderAttendance() {
  if (!clockStatusEl) return;
  const entries = state.attendance || [];
  const sorted = [...entries].sort((a, b) => new Date(b.clockIn) - new Date(a.clockIn));

  if (attendanceRowsEl) {
    attendanceRowsEl.innerHTML = sorted
      .map((entry) => {
        const inTime = entry.clockIn ? formatTime(entry.clockIn) : '—';
        const outTime = entry.clockOut ? formatTime(entry.clockOut) : '—';
        const hours = entry.hours ? entry.hours.toFixed(2) : '—';
        return `<tr>
          <td>${formatDate(entry.clockIn)}</td>
          <td>${inTime}</td>
          <td>${outTime}</td>
          <td>${hours}</td>
          <td class="status-${entry.status}">${entry.status}</td>
        </tr>`;
      })
      .join('');
  }

  if (attendanceEmptyEl) {
    attendanceEmptyEl.hidden = sorted.length > 0;
  }

  const openEntry = sorted.find((entry) => !entry.clockOut);
  clockStatusEl.textContent = openEntry ? 'Checked In' : 'Checked Out';
  clockStatusEl.className = openEntry ? 'status-text text-success' : 'status-text text-muted';

  if (lastActivityEl) {
    lastActivityEl.textContent = sorted[0] ? formatRelative(sorted[0].clockIn) : 'No records yet';
  }
  if (clockInBtn) {
    clockInBtn.disabled = Boolean(openEntry);
    clockInBtn.style.display = openEntry ? 'none' : 'inline-block';
  }
  if (clockOutBtn) {
    clockOutBtn.disabled = !openEntry;
    clockOutBtn.style.display = openEntry ? 'inline-block' : 'none';
  }

  const totalHours = sorted.reduce((sum, entry) => (entry.hours ? sum + entry.hours : sum), 0);
  if (totalHoursEl) {
    totalHoursEl.textContent = `${totalHours.toFixed(1)}h`;
  }

  // Calculate unique days present (only count completed check-ins)
  const uniqueDays = new Set();
  sorted.forEach((entry) => {
    if (entry.clockOut) { // Only count completed days
      const dateKey = formatDateKey(entry.clockIn);
      uniqueDays.add(dateKey);
    }
  });

  if (daysPresentEl) {
    daysPresentEl.textContent = uniqueDays.size;
  }
}

function renderPendingUsers() {
  if (!pendingUsersCard || !pendingUsersList || !pendingEmptyEl) return;
  if (!state.user || state.user.role !== 'hr') {
    pendingUsersCard.classList.add('hidden');
    return;
  }
  const pending = state.pendingUsers.filter((user) => user.approved === false);
  pendingUsersCard.classList.toggle('hidden', pending.length === 0);
  pendingEmptyEl.hidden = pending.length > 0;
  pendingUsersList.innerHTML = pending
    .map(
      (user) => `<li>
        <span>
          ${user.name}
          <small>${user.email}</small>
        </span>
        <button class="primary-btn" data-approve-id="${user.id}">Approve access</button>
      </li>`
    )
    .join('');
}

function getFilteredHrEntries() {
  const filter = state.hrFilter || 'all';
  return state.hrEntries.filter((entry) => {
    if (filter === 'pending') return entry.status !== 'approved';
    if (filter === 'approved') return entry.status === 'approved';
    if (filter === 'rejected') return entry.status === 'rejected';
    return true;
  });
}

function exportHrCsv() {
  const filtered = getFilteredHrEntries();
  if (!filtered.length) {
    alert('No matching records to export.');
    return;
  }

  const headers = ['Employee', 'Date', 'Check In', 'Check Out', 'Hours', 'Status'];
  const rows = filtered.map((entry) => [
    entry.userName,
    formatDate(entry.clockIn),
    entry.clockIn ? formatTime(entry.clockIn) : '—',
    entry.clockOut ? formatTime(entry.clockOut) : '—',
    entry.hours ? entry.hours.toFixed(2) : '0',
    entry.status || '—',
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `attendance_export_${Date.now()}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatDateKey(iso) {
  if (!iso) return '';
  return iso.split('T')[0];
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelative(iso) {
  if (!iso) return '—';
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffHours = Math.floor(diffMs / 36e5);
  if (diffHours < 1) {
    const diffMinutes = Math.max(1, Math.floor(diffMs / 6e4));
    return `${diffMinutes} min ago`;
  }
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function toLocalInputValue(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  const tzOffset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - tzOffset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

function toIsoString(localValue) {
  if (!localValue) return null;
  const date = new Date(localValue);
  return date.toISOString();
}

// Auto-checkout on tab close
window.addEventListener('beforeunload', (event) => {
  if (state.user && state.user.role === 'employee') {
    // Only attempt to clock out if there's an active check-in
    const openEntry = state.attendance.find((entry) => !entry.clockOut);
    if (openEntry) {
      const token = localStorage.getItem('office_token');
      if (token) {
        // Use sendBeacon for reliable checkout on page unload
        const url = `${API_BASE}/attendance/check-out`;
        const blob = new Blob([JSON.stringify({ token })], { type: 'application/json' });

        // Try sendBeacon first (most reliable)
        const beaconSent = navigator.sendBeacon(url, blob);

        // Fallback to fetch with keepalive if sendBeacon fails
        if (!beaconSent) {
          fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({}),
            keepalive: true
          }).catch(() => {
            // Silently fail if checkout doesn't work
          });
        }
      }
    }
  }
});

restoreSession();

