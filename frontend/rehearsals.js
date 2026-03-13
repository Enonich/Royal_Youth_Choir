/* ====================================
   Ahenema Kokoben Royal — rehearsals.js
   Rehearsal list rendering & attendance.
   Add/Delete restricted to admin role.
   Attendance marking available to all.
   ==================================== */

let rFilter = 'upcoming';
let activeRehearsalForAtt = null;

function renderRehearsals(filter) {
  rFilter = filter;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let list = [...data.rehearsals].sort((a, b) => new Date(a.date) - new Date(b.date));
  if (filter === 'upcoming') list = list.filter(r => new Date(r.date + 'T00:00:00') >= today);
  else                       list = list.filter(r => new Date(r.date + 'T00:00:00') < today);

  const container = document.getElementById('rehearsalsList');
  if (!list.length) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-state-icon">◷</div>
      <div class="empty-state-text">No ${filter} rehearsals</div>
    </div>`;
    return;
  }

  container.innerHTML = list.map(r => {
    const songList = (r.songs || []).map(sid => {
      const s = data.songs.find(x => x.id === sid);
      return s ? `<span class="rc-song-tag">${s.title}</span>` : '';
    }).join('');

    const attTotal = Object.keys(r.attendance || {}).length;
    const attPres  = Object.values(r.attendance || {}).filter(Boolean).length;
    const hasAtt   = attTotal > 0;

    return `<div class="rehearsal-card">
      <div class="rc-date-block">
        <div class="rc-day">${dayOf(r.date)}</div>
        <div class="rc-month">${monthOf(r.date)}</div>
      </div>
      <div class="rc-main">
        <div class="rc-title">${r.title}</div>
        <div class="rc-meta">${formatTime(r.time)} · ${r.venue || 'TBD'}${r.notes ? ' · ' + r.notes : ''}</div>
        <div class="rc-songs">${songList || '<span style="color:var(--text3);font-size:12px">No songs assigned</span>'}</div>
      </div>
      <div class="rc-actions">
        ${hasAtt ? `<div class="rc-attendance-info">
          <div class="rc-att-fraction">${attPres}/${attTotal}</div>
          <div class="rc-att-lbl">Attendance</div>
        </div>` : ''}
        <button class="btn-primary btn-sm" onclick="openAttendance(${r.id})">
          ${hasAtt ? 'Edit Attendance' : 'Mark Attendance'}
        </button>
        ${isAdmin() ? `<button class="btn-ghost btn-sm" onclick="deleteRehearsal(${r.id})">Delete</button>` : ''}
      </div>
    </div>`;
  }).join('');
}

// Filter tabs
document.querySelectorAll('[data-rfilter]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-rfilter]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderRehearsals(btn.dataset.rfilter);
  });
});

// ── Attendance (available to all) ─────
window.openAttendance = function(rid) {
  activeRehearsalForAtt = rid;
  const r = data.rehearsals.find(x => x.id === rid);
  if (!r) return;
  document.getElementById('apTitle').textContent = `Attendance — ${r.title} (${formatDate(r.date)})`;

  const att = r.attendance || {};
  document.getElementById('apList').innerHTML = data.members.map(m => {
    const present = att[m.id] === true;
    return `<div class="ap-member-row ${present ? 'present' : ''}" data-mid="${m.id}" onclick="toggleAttendance(${m.id})">
      <div class="ap-check">${present ? '✓' : ''}</div>
      <div class="ap-member-name">${m.name}</div>
      <div class="ap-member-part" style="color:${voiceColors[m.part]}">${m.part}</div>
    </div>`;
  }).join('');

  updateAttStats();
  const panel = document.getElementById('attendancePanel');
  panel.style.display = 'block';
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.toggleAttendance = function(mid) {
  const r = data.rehearsals.find(x => x.id === activeRehearsalForAtt);
  if (!r) return;
  if (!r.attendance) r.attendance = {};
  r.attendance[mid] = !r.attendance[mid];

  const row = document.querySelector(`.ap-member-row[data-mid="${mid}"]`);
  if (r.attendance[mid]) {
    row.classList.add('present');
    row.querySelector('.ap-check').textContent = '✓';
  } else {
    row.classList.remove('present');
    row.querySelector('.ap-check').textContent = '';
  }
  updateAttStats();
};

function updateAttStats() {
  const r = data.rehearsals.find(x => x.id === activeRehearsalForAtt);
  if (!r || !r.attendance) return;
  const present = Object.values(r.attendance).filter(Boolean).length;
  document.getElementById('apPresent').textContent = present;
  document.getElementById('apAbsent').textContent  = data.members.length - present;
}

document.getElementById('saveAttendance').addEventListener('click', async () => {
  const r = data.rehearsals.find(x => x.id === activeRehearsalForAtt);
  if (!r) return;
  try {
    const updated = await api('PUT', `/rehearsals/${r.id}/attendance`, { attendance: r.attendance || {} });
    const idx = data.rehearsals.findIndex(x => x.id === r.id);
    if (idx !== -1) data.rehearsals[idx] = updated;
    document.getElementById('attendancePanel').style.display = 'none';
    renderRehearsals(rFilter);
    toast('Attendance saved!');
  } catch (e) {
    toast(e.message || 'Failed to save attendance', 'error');
  }
});

document.getElementById('apClose').addEventListener('click', () => {
  document.getElementById('attendancePanel').style.display = 'none';
});

// ── Delete Rehearsal (admin only) ─────
window.deleteRehearsal = async function(id) {
  if (!isAdmin()) return;
  try {
    await api('DELETE', `/rehearsals/${id}`);
    data.rehearsals = data.rehearsals.filter(x => x.id !== id);
    renderRehearsals(rFilter);
    renderDashboard();
    toast('Rehearsal deleted.');
  } catch (e) {
    toast(e.message || 'Failed to delete rehearsal', 'error');
  }
};

// ── Add Rehearsal (admin only) ────────
document.getElementById('addRehearsalBtn').addEventListener('click', () => {
  if (!isAdmin()) return;
  const picker = document.getElementById('rehearsalSongPicker');
  picker.innerHTML = data.songs.map(s => `
    <div class="sms-item" data-sid="${s.id}" onclick="toggleSongPick(${s.id})">
      <div class="sms-check">✓</div>
      <span>${s.title}</span>
      <span style="margin-left:auto;font-size:11px;color:var(--text3)">${s.category}</span>
    </div>`).join('');
  openModal('addRehearsalModal');
});

window.toggleSongPick = function(sid) {
  document.querySelector(`.sms-item[data-sid="${sid}"]`).classList.toggle('selected');
};

document.getElementById('saveRehearsalBtn').addEventListener('click', async () => {
  if (!isAdmin()) return;
  const date = document.getElementById('r-date').value;
  if (!date) { toast('Please pick a date', 'error'); return; }

  const selectedSongs = [...document.querySelectorAll('.sms-item.selected')].map(el => parseInt(el.dataset.sid));
  try {
    const r = await api('POST', '/rehearsals/', {
      title: document.getElementById('r-title').value.trim() || 'Rehearsal',
      date,
      time:  document.getElementById('r-time').value,
      venue: document.getElementById('r-venue').value.trim(),
      notes: document.getElementById('r-notes').value.trim(),
      songs: selectedSongs,
    });
    data.rehearsals.push(r);
    closeModal('addRehearsalModal');
    clearForm(['r-title', 'r-date', 'r-venue', 'r-notes']);
    renderRehearsals(rFilter);
    renderDashboard();
    toast('Rehearsal scheduled!');
  } catch (e) {
    toast(e.message || 'Failed to schedule rehearsal', 'error');
  }
});
