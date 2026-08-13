// Small fetch wrapper + auth/session helpers shared by every page.
const API_BASE = ''; // same-origin: backend also serves this frontend, so no host needed

const Auth = {
  getToken: () => localStorage.getItem('mpn_token'),
  getUser: () => JSON.parse(localStorage.getItem('mpn_user') || 'null'),
  setSession: (token, user) => {
    localStorage.setItem('mpn_token', token);
    localStorage.setItem('mpn_user', JSON.stringify(user));
  },
  clear: () => {
    localStorage.removeItem('mpn_token');
    localStorage.removeItem('mpn_user');
  },
  isLoggedIn: () => !!localStorage.getItem('mpn_token')
};

async function apiRequest(path, { method = 'GET', body, isForm = false } = {}) {
  const headers = {};
  const token = Auth.getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!isForm && body) headers['Content-Type'] = 'application/json';

  const res = await fetch(API_BASE + path, {
    method,
    headers,
    body: isForm ? body : (body ? JSON.stringify(body) : undefined)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// Renders the shared top navigation bar into any element with id="topbar"
function renderTopbar() {
  const el = document.getElementById('topbar');
  if (!el) return;
  const user = Auth.getUser();
  const homeHref = user ? 'dashboard.html' : 'welcome.html';
  el.innerHTML = `
    <a class="brand" href="${homeHref}"><span class="beacon-dot"></span> MPN</a>
    <nav>
      ${user ? `<a href="dashboard.html">Dashboard</a>` : ''}
      <a href="browse.html">Browse Cases</a>
      <a href="map.html">Map</a>
      <a href="ai-match.html">AI Match</a>
      ${user ? `<a href="new-report.html">Report Missing</a>` : ''}
      ${user ? `<a href="#" id="logoutLink">Logout (${user.name})</a>` : `<a href="login.html">Login</a> <a href="register.html">Register</a>`}
    </nav>
  `;
  const logoutLink = document.getElementById('logoutLink');
  if (logoutLink) {
    logoutLink.addEventListener('click', (e) => {
      e.preventDefault();
      Auth.clear();
      window.location.href = 'welcome.html';
    });
  }
}

document.addEventListener('DOMContentLoaded', renderTopbar);
