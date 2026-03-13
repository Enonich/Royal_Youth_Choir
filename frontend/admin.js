/* ====================================
   Ahenema Kokoben Royal — admin.js
   Admin panel: settings, data export,
   and pending admin approval.
   ==================================== */

document.getElementById('openSettingsBtn').addEventListener('click', () => {
  const panel = document.getElementById('adminSettings');
  if (panel) panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
});

document.getElementById('closeSettings').addEventListener('click', () => {
  const panel = document.getElementById('adminSettings');
  if (panel) panel.style.display = 'none';
});

document.getElementById('exportDataBtn').addEventListener('click', () => {
  const rows = [
    ['Name', 'Voice Part', 'Role', 'Title', 'Phone', 'Email', 'Joined'],
    ...data.members.map(m => [
      m.name, m.part, m.role, m.title || '', m.phone || '', m.email || '', m.joined || ''
    ])
  ];
  const csv  = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `Ahenema Kokoben Royal_members_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast('Members list exported as CSV!');
});

// ── Pending Admin Approvals ───────────────────────────────────────────
async function loadPendingRequests() {
  if (!isAdmin()) return;
  try {
    const pending = await api('GET', '/auth/pending');
    const section = document.getElementById('pendingSection');
    const badge   = document.getElementById('pendingBadge');
    const list    = document.getElementById('pendingList');

    badge.textContent = pending.length;
    section.style.display = pending.length ? 'block' : 'none';

    if (!pending.length) return;

    list.innerHTML = pending.map(u => `
      <div class="pending-card" id="pending-${u.id}">
        <div class="pending-avatar">${u.name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0,2)}</div>
        <div class="pending-info">
          <div class="pending-name">${u.name}</div>
          <div class="pending-email">${u.email}</div>
          <div class="pending-role-tag">Requesting: <strong>Admin</strong></div>
        </div>
        <div class="pending-actions">
          <button class="btn-primary btn-sm" onclick="approveUser(${u.id},'${u.name}')">Approve</button>
          <button class="btn-danger btn-sm" onclick="rejectUser(${u.id},'${u.name}')">Reject</button>
        </div>
      </div>
    `).join('');
  } catch (e) {
    console.error('Could not load pending requests:', e);
  }
}

window.approveUser = async function(id, name) {
  try {
    await api('POST', `/auth/approve/${id}`);
    document.getElementById(`pending-${id}`)?.remove();
    const remaining = document.querySelectorAll('.pending-card').length;
    document.getElementById('pendingBadge').textContent = remaining;
    if (!remaining) document.getElementById('pendingSection').style.display = 'none';
    toast(`${name} approved as Admin!`);
  } catch (e) {
    toast(e.message || 'Failed to approve user', 'error');
  }
};

window.rejectUser = async function(id, name) {
  try {
    await api('POST', `/auth/reject/${id}`);
    document.getElementById(`pending-${id}`)?.remove();
    const remaining = document.querySelectorAll('.pending-card').length;
    document.getElementById('pendingBadge').textContent = remaining;
    if (!remaining) document.getElementById('pendingSection').style.display = 'none';
    toast(`${name}'s request rejected.`);
  } catch (e) {
    toast(e.message || 'Failed to reject user', 'error');
  }
};

// Load pending requests when the admin page is shown
const _origShowPage = window.showPage;
window.showPage = function(pageId) {
  _origShowPage(pageId);
  if (pageId === 'admin') loadPendingRequests();
};
