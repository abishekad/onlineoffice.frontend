export const API_BASE = 'https://onlineoffice-server.onrender.com';

function request(path, options = {}) {
  const token = localStorage.getItem('office_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  }).then(async (res) => {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || 'Request failed');
    }
    return data;
  });
}

export function registerUser(payload) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getSummary() {
  return request('/attendance/summary');
}

export function checkIn() {
  return request('/attendance/check-in', { method: 'POST' });
}

export function checkOut(options = {}) {
  return request('/attendance/check-out', {
    method: 'POST',
    ...options
  });
}

export function updateAttendanceStatus(id, status) {
  return request(`/attendance/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function adminUpdateAttendance(payload) {
  return request('/attendance/admin/update', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function getEmployees() {
  return request('/users');
}

export function approveEmployee(id) {
  return request(`/users/${id}/approve`, {
    method: 'PATCH',
    body: JSON.stringify({ approved: true }),
  });
}



