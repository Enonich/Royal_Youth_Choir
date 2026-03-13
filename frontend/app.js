/* ====================================
   Ahenema Kokoben Royal CHOIR MANAGER — app.js  (core)
   Data · Utils · Navigation · Dashboard · Session · Modals
   ==================================== */

// ──────────────────────────────────────
// DATA STORE
// ──────────────────────────────────────
// Purge any stale demo data from a previous session
(function purgeDemoCache() {
  const stored = JSON.parse(localStorage.getItem('Ahenema Kokoben RoyalData') || 'null');
  if (stored && stored.members && stored.members.some(m => m.email === 'kofi@mail.com')) {
    localStorage.removeItem('Ahenema Kokoben RoyalData');
  }
})();

let data = JSON.parse(localStorage.getItem('Ahenema Kokoben RoyalData') || 'null') || {
  members: [],
  songs: [],
  rehearsals: [],
  quarterly: {},
  nextId: { member: 1, song: 1, rehearsal: 1 }
};

function save() { /* data is now persisted server-side */ }

// ──────────────────────────────────────
// API HELPER
// ──────────────────────────────────────
function getToken() {
  const raw = sessionStorage.getItem('Ahenema Kokoben Royal_auth');
  return raw ? (JSON.parse(raw).token || null) : null;
}

function getCurrentUserEmail() {
  const raw = sessionStorage.getItem('Ahenema Kokoben Royal_auth');
  if (!raw) return null;
  try { return JSON.parse(raw).email || null; } catch { return null; }
}

async function api(method, path, body) {
  const token = getToken();
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    },
  };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

async function loadAll() {
  try {
    const [members, songs, rehearsals] = await Promise.all([
      api('GET', '/members/'),
      api('GET', '/songs/'),
      api('GET', '/rehearsals/'),
    ]);
    data.members    = members;
    data.songs      = songs;
    data.rehearsals = rehearsals;
    const q = currentQuarterKey();
    try {
      const qd = await api('GET', `/quarterly/${q}`);
      data.quarterly[q] = qd.songs;
    } catch { data.quarterly[q] = []; }
    renderDashboard();
  } catch (e) {
    console.error('loadAll failed:', e);
    toast('Failed to load data from server', 'error');
  }
}

// ──────────────────────────────────────
// UTILS
// ──────────────────────────────────────
const voiceColors = {
  Soprano: '#c8a96e',
  Alto:    '#a0c4a0',
  Tenor:   '#7eb8c9',
  Bass:    '#c49ab5',
};

const execColors = [
  '#c8a96e','#7eb8c9','#a0c4a0','#c49ab5','#e07860','#8080c0','#c0a080'
];

function initials(name) {
  return name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':');
  const hr = parseInt(h);
  return `${hr > 12 ? hr - 12 : hr}:${m} ${hr >= 12 ? 'PM' : 'AM'}`;
}

function dayOf(dateStr)   { return new Date(dateStr + 'T00:00:00').getDate(); }
function monthOf(dateStr) { return new Date(dateStr + 'T00:00:00').toLocaleString('en', { month: 'short' }); }

function toast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.borderColor = type === 'error' ? 'var(--red)' : 'var(--soft-gold)';
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2800);
}

function currentQuarterKey() {
  const now = new Date();
  const q = Math.ceil((now.getMonth() + 1) / 3);
  return `Q${q}-${now.getFullYear()}`;
}

// ──────────────────────────────────────
// ROLE HELPER  (used by all modules)
// ──────────────────────────────────────
function isAdmin() {
  const raw = sessionStorage.getItem('Ahenema Kokoben Royal_auth');
  return raw ? (JSON.parse(raw).role || 'member') === 'admin' : false;
}

// ──────────────────────────────────────
// NAVIGATION
// ──────────────────────────────────────
const pageTitles = {
  dashboard:  'Dashboard',
  members:    'Members',
  songs:      'Song Library',
  rehearsals: 'Rehearsals',
  quarterly:  'Quarterly Planner',
  admin:      'Admin Panel',
};

function showPage(pageId) {
  if (pageId === 'admin' && !isAdmin()) pageId = 'dashboard';

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`page-${pageId}`).classList.add('active');
  const navBtn = document.querySelector(`[data-page="${pageId}"]`);
  if (navBtn) navBtn.classList.add('active');
  document.getElementById('pageTitle').textContent = pageTitles[pageId];

  if (pageId === 'dashboard')  renderDashboard();
  if (pageId === 'members')    renderMembers('all');
  if (pageId === 'songs')      renderSongs('all');
  if (pageId === 'rehearsals') renderRehearsals('upcoming');
  if (pageId === 'quarterly')  loadAndRenderQuarter();
}

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    showPage(btn.dataset.page);
    document.getElementById('sidebar').classList.remove('open');
  });
});

document.getElementById('menuToggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

// ──────────────────────────────────────
// DASHBOARD
// ──────────────────────────────────────
function renderDashboard() {
  document.getElementById('stat-members').textContent    = data.members.length;
  document.getElementById('stat-songs').textContent      = data.songs.length;
  document.getElementById('stat-rehearsals').textContent = data.rehearsals.length;
  const q = currentQuarterKey();
  document.getElementById('stat-quarterly').textContent  = (data.quarterly[q] || []).length;

  // ── Voice Part Distribution (dynamic) ──
  const parts = [
    { label: 'Soprano', color: '#c8a96e' },
    { label: 'Alto',    color: '#a0c4a0' },
    { label: 'Tenor',   color: '#7eb8c9' },
    { label: 'Bass',    color: '#c49ab5' },
  ];
  const total = data.members.length || 1;
  const chart = document.getElementById('voice-chart');
  if (chart) {
    if (!data.members.length) {
      chart.innerHTML = `<div style="color:var(--text3);font-size:13px;text-align:center;padding:20px">No members yet</div>`;
    } else {
      chart.innerHTML = parts.map(p => {
        const count = data.members.filter(m => m.part === p.label).length;
        const pct   = Math.round(count / total * 100);
        return `<div class="vc-bar-wrap">
          <div class="vc-label">${p.label}</div>
          <div class="vc-bar-track"><div class="vc-bar" style="width:${pct}%;--bc:${p.color}"></div></div>
          <div class="vc-count">${count}</div>
        </div>`;
      }).join('');
    }
  }

  const execList = document.getElementById('exec-list');
  const execs = data.members.filter(m => m.role === 'Executive').slice(0, 5);
  if (!execs.length) {
    execList.innerHTML = `<div class="empty-state" style="padding:32px 0">
      <div class="empty-state-icon">◉</div>
      <div class="empty-state-text">No executives added yet</div>
    </div>`;
  } else {
    execList.innerHTML = execs.map((m, i) => `
      <div class="exec-item">
        <div class="exec-avatar" style="background:${execColors[i % execColors.length]}">${initials(m.name)}</div>
        <div>
          <div class="exec-name">${m.name}</div>
          <div class="exec-title-label">${m.title || m.part}</div>
        </div>
        <div style="margin-left:auto">
          <span class="badge badge-gold" style="font-size:10px">${m.part}</span>
        </div>
      </div>
    `).join('');
  }

  // ── Upcoming Rehearsal (dynamic) ──
  const upcomingCard = document.getElementById('upcoming-rehearsal-card');
  if (upcomingCard) {
    const today = new Date(); today.setHours(0,0,0,0);
    const upcoming = data.rehearsals
      .filter(r => r.date && new Date(r.date) >= today)
      .sort((a, b) => new Date(a.date) - new Date(b.date))[0];
    if (!upcoming) {
      upcomingCard.innerHTML = `<div class="empty-state" style="padding:24px 0">
        <div class="empty-state-icon">◷</div>
        <div class="empty-state-text">No upcoming rehearsals scheduled</div>
      </div>`;
    } else {
      const d   = new Date(upcoming.date + 'T00:00:00');
      const day = d.getDate();
      const mon = d.toLocaleString('default', { month: 'short' });
      const songs = (upcoming.songs || []).slice(0, 4)
        .map(sid => { const s = data.songs.find(x => x.id === sid); return s ? s.title : null; })
        .filter(Boolean);
      const songTags = songs.length
        ? songs.map(title => `<span class="sp-tag">${title}</span>`).join('')
        : '<span style="color:var(--text3);font-size:13px">No songs planned yet</span>';
      upcomingCard.innerHTML = `
        <div class="rehearsal-preview">
          <div class="rp-date">
            <span class="rp-day">${day}</span>
            <span class="rp-month">${mon}</span>
          </div>
          <div class="rp-details">
            <div class="rp-title">${upcoming.title}</div>
            ${upcoming.time ? `<div class="rp-time">${upcoming.time}</div>` : ''}
            ${upcoming.venue ? `<div class="rp-venue">${upcoming.venue}</div>` : ''}
          </div>
        </div>
        <div class="song-plan-wrap">
          <div class="sp-label">Songs Planned</div>
          <div class="sp-tags">${songTags}</div>
        </div>`;
    }
  }

  // ── Recent Activity (derived from real data) ──
  const activityList = document.getElementById('activity-list');
  if (activityList) {
    const items = [];
    // Last 3 members added (by id descending)
    [...data.members].sort((a,b) => b.id - a.id).slice(0, 2).forEach(m => {
      items.push({ color: voiceColors[m.part] || '#c8a96e', text: `${m.name} joined as ${m.part}` });
    });
    // Last 2 songs added
    [...data.songs].sort((a,b) => b.id - a.id).slice(0, 2).forEach(s => {
      items.push({ color: '#7eb8c9', text: `"${s.title}" added to Song Library` });
    });
    // Last rehearsal with attendance marked
    const lastAttended = [...data.rehearsals]
      .filter(r => r.attendance && Object.keys(r.attendance).length > 0)
      .sort((a,b) => new Date(b.date) - new Date(a.date))[0];
    if (lastAttended) {
      const present = Object.values(lastAttended.attendance).filter(Boolean).length;
      items.push({ color: '#a0c4a0', text: `Attendance marked — ${lastAttended.title} (${present}/${data.members.length})` });
    }
    if (!items.length) {
      activityList.innerHTML = `<div style="color:var(--text3);font-size:13px;padding:20px 0;text-align:center">No recent activity yet</div>`;
    } else {
      activityList.innerHTML = items.slice(0, 5).map(it => `
        <div class="activity-item">
          <div class="act-dot" style="background:${it.color}"></div>
          <div class="act-content">
            <div class="act-text">${it.text}</div>
          </div>
        </div>`).join('');
    }
  }
}

// ──────────────────────────────────────
// MODAL UTILITIES
// ──────────────────────────────────────
function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});

document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) overlay.classList.remove('open');
  });
});

function clearForm(ids) {
  ids.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
}

// ──────────────────────────────────────
// GLOBAL SEARCH
// ──────────────────────────────────────
document.querySelector('.search-input').addEventListener('input', e => {
  const q = e.target.value.toLowerCase().trim();
  if (!q) return;
  const memberMatch = data.members.find(m => m.name.toLowerCase().includes(q));
  const songMatch   = data.songs.find(s => s.title.toLowerCase().includes(q));
  if (memberMatch)      { showPage('members'); renderMembers('all'); }
  else if (songMatch)   { showPage('songs');   renderSongs('all'); }
});

// ──────────────────────────────────────
// INIT
// ──────────────────────────────────────
if (!sessionStorage.getItem('Ahenema Kokoben Royal_auth')) {
  window.location.replace('auth.html');
} else {
  loadAll();
}

// ──────────────────────────────────────
// SESSION / AUTH
// ──────────────────────────────────────
(function initSession() {
  const raw = sessionStorage.getItem('Ahenema Kokoben Royal_auth');
  if (!raw) return;
  const user = JSON.parse(raw);
  const name = user.name || user.email.split('@')[0];
  const roleLabel = (user.role || 'member').charAt(0).toUpperCase() + (user.role || 'member').slice(1);

  document.getElementById('topbarAvatar').textContent = initials(name);
  document.getElementById('topbarName').textContent   = name;
  document.getElementById('udName').textContent       = name;
  document.getElementById('udEmail').textContent      = user.email || '';
  document.getElementById('udRole').textContent       = roleLabel;

  const welcome = document.getElementById('welcomeName');
  if (welcome) welcome.textContent = name;

  // Hide admin-only UI for members
  if (!isAdmin()) {
    const adminNav = document.querySelector('.nav-item[data-page="admin"]');
    if (adminNav) adminNav.style.display = 'none';
    ['addMemberBtn', 'importMembersBtn', 'addSongBtn', 'addRehearsalBtn'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
    const sub = document.getElementById('memberPageSub');
    if (sub) sub.style.display = 'none';
  }
})();

document.getElementById('userMenu').addEventListener('click', () => {
  document.getElementById('userDropdown').classList.toggle('open');
});

document.addEventListener('click', e => {
  const menu = document.getElementById('userMenu');
  if (menu && !menu.contains(e.target)) {
    document.getElementById('userDropdown').classList.remove('open');
  }
});

document.getElementById('signOutBtn').addEventListener('click', e => {
  e.stopPropagation();
  sessionStorage.removeItem('Ahenema Kokoben Royal_auth');
  window.location.replace('auth.html');
});

document.getElementById('myProfileBtn').addEventListener('click', () => {
  document.getElementById('userDropdown').classList.remove('open');
  showPage('members');
  const email = getCurrentUserEmail();
  setTimeout(() => {
    const me = email && data.members.find(m => m.email === email);
    if (me) openMemberDetail(me.id);
    else toast('Your account is not linked to a member profile yet', 'info');
  }, 50);
});
