/* ====================================
   Ahenema Kokoben Royal — members.js
   Member page rendering & detail view.
   Add/Delete restricted to admin role.
   ==================================== */

let memberFilter = 'all';

function renderMembers(filter) {
  memberFilter = filter;
  let list = data.members;
  if (filter !== 'all') {
    if (filter === 'Executive') list = list.filter(m => m.role === 'Executive');
    else list = list.filter(m => m.part === filter);
  }

  const grid = document.getElementById('membersGrid');
  if (!list.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <div class="empty-state-icon">◉</div>
      <div class="empty-state-text">No members found</div>
    </div>`;
    return;
  }

  grid.innerHTML = list.map(m => `
    <div class="member-card" style="--part-color:${voiceColors[m.part]}" onclick="openMemberDetail(${m.id})">
      ${m.profile_pic
        ? `<img class="mc-avatar mc-photo" src="${m.profile_pic}" alt="${m.name}" style="background:${voiceColors[m.part]}" onclick="event.stopPropagation();openPhotoLightbox('${m.profile_pic}','${m.name.replace(/'/g, "\\'")}')"/>`
        : `<div class="mc-avatar" style="background:${voiceColors[m.part]}">${initials(m.name)}</div>`}
      <div class="mc-name">${m.name}</div>
      ${m.choir_id ? `<div class="mc-choir-id">${m.choir_id}</div>` : ''}
      <div class="mc-part" style="color:${voiceColors[m.part]}">${m.part}</div>
      <div class="mc-badges">
        ${m.role === 'Executive'
          ? `<span class="badge badge-gold">${m.title || 'Executive'}</span>`
          : '<span class="badge" style="background:rgba(255,255,255,0.04);color:var(--text3)">Member</span>'}
      </div>
    </div>
  `).join('');
}

// Filter tabs
document.querySelectorAll('[data-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderMembers(btn.dataset.filter);
  });
});

// ── Add Member (admin only) ───────────
document.getElementById('addMemberBtn').addEventListener('click', () => {
  if (!isAdmin()) return;
  openModal('addMemberModal');
});

const mRoleSelect = document.getElementById('m-role');
mRoleSelect.addEventListener('change', () => {
  document.getElementById('execTitleRow').style.display =
    mRoleSelect.value === 'Executive' ? 'block' : 'none';
});

document.getElementById('saveMemberBtn').addEventListener('click', async () => {
  if (!isAdmin()) return;
  const name   = document.getElementById('m-name').value.trim();
  const part   = document.getElementById('m-voice').value;
  const role   = document.getElementById('m-role').value;
  const title  = role === 'Executive' ? document.getElementById('m-title').value : '';
  const phone  = document.getElementById('m-phone').value.trim();
  const email  = document.getElementById('m-email').value.trim();
  const joined = document.getElementById('m-joined').value;
  const age    = document.getElementById('m-age').value.trim();

  if (!name) { toast('Please enter a name', 'error'); return; }

  try {
    const member = await api('POST', '/members/', { name, part, role, title, phone, email, joined, age });
    data.members.push(member);
    closeModal('addMemberModal');
    clearForm(['m-name', 'm-phone', 'm-email', 'm-joined', 'm-age']);
    renderMembers(memberFilter);
    renderDashboard();
    toast(`${member.name} added to the choir!`);
  } catch (e) {
    toast(e.message || 'Failed to add member', 'error');
  }
});

// ── Bulk Import ──────────────────────
let parsedCsvRows = [];

document.getElementById('importMembersBtn').addEventListener('click', () => {
  if (!isAdmin()) return;
  parsedCsvRows = [];
  document.getElementById('csvFileInput').value = '';
  document.getElementById('csvFileHint').textContent = '';
  document.getElementById('importPreview').innerHTML = '';
  document.getElementById('confirmImportBtn').disabled = true;
  openModal('importMembersModal');
});

document.getElementById('downloadTemplateBtn').addEventListener('click', () => {
  const csv = 'name,part,role,title,phone,email,joined\nAbena Mensah,Soprano,Member,,+233200000001,abena@mail.com,2024-01-01\n';
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })),
    download: 'members_template.csv',
  });
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
});

document.getElementById('csvFileInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  document.getElementById('csvFileHint').textContent = file.name;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const lines = ev.target.result.trim().split('\n').filter(Boolean);
    if (lines.length < 2) {
      document.getElementById('importPreview').innerHTML =
        '<p style="color:var(--red);font-size:13px">CSV must have at least a header row and one data row.</p>';
      return;
    }
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const nameIdx  = headers.indexOf('name');
    const partIdx  = headers.indexOf('part');
    const roleIdx  = headers.indexOf('role');
    const titleIdx = headers.indexOf('title');
    const phoneIdx = headers.indexOf('phone');
    const emailIdx = headers.indexOf('email');
    const joinIdx  = headers.indexOf('joined');
    if (nameIdx === -1) {
      document.getElementById('importPreview').innerHTML =
        '<p style="color:var(--red);font-size:13px">CSV must have a "name" column.</p>';
      return;
    }
    parsedCsvRows = lines.slice(1).map(line => {
      // handle quoted commas
      const cols = line.match(/(?:"([^"]*)"|([^,]*))/g).map(c => c.replace(/^"|"$/g,'').trim());
      return {
        name:   cols[nameIdx]  || '',
        part:   cols[partIdx]  || 'Soprano',
        role:   cols[roleIdx]  || 'Member',
        title:  cols[titleIdx] || '',
        phone:  cols[phoneIdx] || '',
        email:  cols[emailIdx] || '',
        joined: cols[joinIdx]  || '',
      };
    }).filter(r => r.name);

    const preview = parsedCsvRows.slice(0, 5).map(r =>
      `<tr><td>${r.name}</td><td>${r.part}</td><td>${r.role}</td><td>${r.phone||'—'}</td></tr>`
    ).join('');
    document.getElementById('importPreview').innerHTML = `
      <p style="font-size:12px;color:var(--text3);margin-bottom:8px">${parsedCsvRows.length} member${parsedCsvRows.length!==1?'s':''} found${parsedCsvRows.length>5?' (showing first 5)':''}:</p>
      <table style="width:100%;font-size:12px;border-collapse:collapse">
        <thead><tr style="color:var(--text3)">
          <th style="text-align:left;padding:4px 8px">Name</th>
          <th style="text-align:left;padding:4px 8px">Part</th>
          <th style="text-align:left;padding:4px 8px">Role</th>
          <th style="text-align:left;padding:4px 8px">Phone</th>
        </tr></thead>
        <tbody>${preview}</tbody>
      </table>`;
    document.getElementById('confirmImportBtn').disabled = parsedCsvRows.length === 0;
  };
  reader.readAsText(file);
});

document.getElementById('confirmImportBtn').addEventListener('click', async () => {
  if (!parsedCsvRows.length) return;
  const btn = document.getElementById('confirmImportBtn');
  btn.disabled = true;
  btn.textContent = 'Importing…';
  try {
    const result = await api('POST', '/members/bulk', parsedCsvRows);
    data.members.push(...result.created);
    closeModal('importMembersModal');
    renderMembers(memberFilter);
    renderDashboard();
    toast(`${result.created.length} member${result.created.length!==1?'s':''} imported!${result.skipped>0?' ('+result.skipped+' skipped — duplicate names)':''}`);
  } catch (e) {
    toast(e.message || 'Import failed', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Import Members';
  }
});

function openMemberDetail(id) {
  const m = data.members.find(x => x.id === id);
  if (!m) return;
  document.getElementById('memberDetailName').textContent = m.name;

  const attended = data.rehearsals.filter(r => r.attendance && r.attendance[id] === true).length;
  const total    = data.rehearsals.filter(r => Object.keys(r.attendance || {}).length > 0).length;

  const isOwnProfile  = !!(m.email && getCurrentUserEmail() === m.email);
  // Use != null so an empty string "" (member chose to hide nothing) is respected.
  // null/undefined means the field was never set — default is nothing hidden.
  const hiddenFields  = (m.hidden_fields != null ? m.hidden_fields : '')
                          .split(',').map(f => f.trim()).filter(Boolean);
  // Admins always see every field. Own-profile viewer always sees their own fields.
  const canSeeField   = f => isAdmin() || isOwnProfile || !hiddenFields.includes(f);
  const canUploadPhoto = isAdmin() || isOwnProfile;
  const photoHtml = m.profile_pic
    ? `<div class="md-photo-wrap">
         <img class="md-photo" src="${m.profile_pic}" alt="${m.name}" onclick="openPhotoLightbox('${m.profile_pic}', '${m.name.replace(/'/g, "\\'")}')"/>
         ${canUploadPhoto ? `<label class="md-photo-upload" title="Change photo">✎<input type="file" accept="image/jpeg,image/png,image/webp" onchange="uploadMemberPhoto(${id}, this)" /></label>` : ''}
       </div>`
    : `<div class="md-photo-wrap">
         <div class="md-avatar" style="background:${voiceColors[m.part]};width:64px;height:64px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700;color:#fff;flex-shrink:0">${initials(m.name)}</div>
         ${canUploadPhoto ? `<label class="md-photo-upload" title="Upload photo">✎<input type="file" accept="image/jpeg,image/png,image/webp" onchange="uploadMemberPhoto(${id}, this)" /></label>` : ''}
       </div>`;

  document.getElementById('memberDetailBody').innerHTML = `
    <div class="member-detail-header">
      ${photoHtml}
      <div>
        <div class="md-name">${m.name}</div>
        ${m.choir_id ? `<div style="font-size:11px;font-weight:600;color:var(--blue);letter-spacing:0.08em;text-transform:uppercase;margin-top:2px">${m.choir_id}</div>` : ''}
        <div class="md-meta-row">
          <span class="badge badge-gold">${m.part}</span>
          ${m.role === 'Executive' ? `<span class="badge badge-teal">${m.title || 'Executive'}</span>` : ''}
        </div>
      </div>
    </div>
    <div class="md-info-grid">
      <div class="md-info-item">
        <div class="md-info-label">Attendance</div>
        <div class="md-info-value">${attended}/${total} rehearsals</div>
      </div>
      <div class="md-info-item">
        <div class="md-info-label">Voice Part</div>
        <div class="md-info-value" style="color:${voiceColors[m.part]};font-weight:600">${m.part}</div>
      </div>
      <div class="md-info-item">
        <div class="md-info-label">Role</div>
        <div class="md-info-value">${m.role}${m.title ? ' — ' + m.title : ''}</div>
      </div>
      ${canSeeField('joined') ? `<div class="md-info-item">
        <div class="md-info-label">Date Joined</div>
        <div class="md-info-value">${formatDate(m.joined)}</div>
      </div>` : ''}
      ${canSeeField('phone') ? `<div class="md-info-item">
        <div class="md-info-label">Phone</div>
        <div class="md-info-value">${m.phone || '\u2014'}</div>
      </div>` : ''}
      ${canSeeField('email') ? `<div class="md-info-item">
        <div class="md-info-label">Email</div>
        <div class="md-info-value">${m.email || '\u2014'}</div>
      </div>` : ''}
      ${canSeeField('age') ? `<div class="md-info-item">
        <div class="md-info-label">Age</div>
        <div class="md-info-value">${m.age || '\u2014'}</div>
      </div>` : ''}
    </div>
  `;

  const editBtn   = document.getElementById('editMemberBtn');
  const deleteBtn = document.getElementById('deleteMemberBtn');

  if (isAdmin()) {
    editBtn.style.display   = 'inline-flex';
    editBtn.textContent     = '✏ Edit';
    editBtn.onclick         = () => openEditMemberForm(m);
    deleteBtn.style.display = 'inline-flex';
    deleteBtn.onclick = async () => {
      try {
        await api('DELETE', `/members/${id}`);
        data.members = data.members.filter(x => x.id !== id);
        closeModal('memberDetailModal');
        renderMembers(memberFilter);
        renderDashboard();
        toast(`${m.name} removed from the choir.`);
      } catch (e) {
        toast(e.message || 'Failed to delete member', 'error');
      }
    };
  } else if (isOwnProfile) {
    editBtn.style.display   = 'inline-flex';
    editBtn.textContent     = '\u270F Edit My Profile';
    editBtn.onclick         = () => openSelfEditForm(m);
    deleteBtn.style.display = 'none';
  } else {
    editBtn.style.display   = 'none';
    deleteBtn.style.display = 'none';
  }

  openModal('memberDetailModal');
}

function openSelfEditForm(m) {
  document.getElementById('memberDetailName').textContent = 'Edit My Profile';

  const hidden = (m.hidden_fields != null ? m.hidden_fields : '')
                   .split(',').map(f => f.trim()).filter(Boolean);
  const privacyRows = [
    { key: 'phone',  label: 'Phone number' },
    { key: 'email',  label: 'Email address' },
    { key: 'age',    label: 'Age' },
    { key: 'joined', label: 'Date joined' },
  ].map(f =>
    `<label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-size:14px;color:var(--text2);margin-bottom:10px">
      <input type="checkbox" id="hide-${f.key}" ${hidden.includes(f.key) ? 'checked' : ''} style="accent-color:var(--blue);width:15px;height:15px;flex-shrink:0" />
      Hide <strong style="color:var(--text1)">${f.label}</strong> from other members
    </label>`
  ).join('');

  document.getElementById('memberDetailBody').innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px">
      <div class="form-row">
        <label>Full Name</label>
        <input type="text" class="form-input" id="self-name" value="${(m.name || '').replace(/"/g, '&quot;')}" />
      </div>
      <div class="form-row">
        <label>Voice Part</label>
        <select class="form-input" id="self-part">
          ${['Soprano','Alto','Tenor','Bass'].map(p => `<option${p === m.part ? ' selected' : ''}>${p}</option>`).join('')}
        </select>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px">
      <div class="form-row">
        <label>Phone Number</label>
        <input type="text" class="form-input" id="self-phone" value="${(m.phone || '').replace(/"/g, '&quot;')}" placeholder="e.g. +233 24 000 0000" />
      </div>
      <div class="form-row">
        <label>Age</label>
        <input type="text" class="form-input" id="self-age" value="${(m.age || '').replace(/"/g, '&quot;')}" placeholder="e.g. 22" />
      </div>
    </div>
    <div class="form-row" style="margin-bottom:18px">
      <label>Date Joined</label>
      <input type="date" class="form-input" id="self-joined" value="${m.joined || ''}" />
    </div>
    <div style="padding-top:14px;border-top:1px solid var(--border)">
      <div style="font-size:11px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:12px">Privacy — Hide from other members</div>
      ${privacyRows}
    </div>
  `;

  const editBtn   = document.getElementById('editMemberBtn');
  const deleteBtn = document.getElementById('deleteMemberBtn');
  editBtn.style.display   = 'inline-flex';
  editBtn.textContent     = 'Save Profile';
  editBtn.onclick         = () => saveSelfProfile(m.id);
  deleteBtn.style.display = 'none';
}

async function saveSelfProfile(id) {
  const name   = document.getElementById('self-name').value.trim();
  const part   = document.getElementById('self-part').value;
  const phone  = document.getElementById('self-phone').value.trim();
  const age    = document.getElementById('self-age').value.trim();
  const joined = document.getElementById('self-joined').value;
  const hiddenArr = ['phone', 'email', 'age', 'joined'].filter(f => document.getElementById(`hide-${f}`)?.checked);
  const hidden_fields = hiddenArr.join(',');

  if (!name) { toast('Name cannot be empty', 'error'); return; }
  try {
    const updated = await api('PUT', `/members/${id}/self`, { name, part, phone, age, joined, hidden_fields });
    const idx = data.members.findIndex(x => x.id === id);
    if (idx !== -1) data.members[idx] = updated;
    closeModal('memberDetailModal');
    renderMembers(memberFilter);
    toast('Profile updated successfully!');
  } catch (e) {
    toast(e.message || 'Failed to save profile', 'error');
  }
}

function openEditMemberForm(m) {
  document.getElementById('memberDetailName').textContent = 'Edit: ' + m.name;

  const titles = ['Choir Director','Choir President','Vice President','Secretary','Financial Secretary','Welfare Officer','PRO','Organist / Pianist','Section Leader – Soprano','Section Leader – Alto','Section Leader – Tenor','Section Leader – Bass'];
  const isExec = m.role === 'Executive';

  const photoHtml = m.profile_pic
    ? `<img class="md-photo" src="${m.profile_pic}" alt="${m.name}" />`
    : `<div style="width:64px;height:64px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700;color:#fff;background:${voiceColors[m.part]}">${initials(m.name)}</div>`;

  document.getElementById('memberDetailBody').innerHTML = `
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:20px">
      <div class="md-photo-wrap">
        ${photoHtml}
        <label class="md-photo-upload" title="Change photo">✎
          <input type="file" accept="image/jpeg,image/png,image/webp" onchange="uploadMemberPhoto(${m.id}, this)" />
        </label>
      </div>
      <div style="font-size:12px;color:var(--text3)">Click ✎ to change photo</div>
    </div>
    <div class="form-row-2" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px">
      <div class="form-row">
        <label>Full Name *</label>
        <input type="text" class="form-input" id="edit-name" value="${m.name.replace(/"/g,'&quot;')}" />
      </div>
      <div class="form-row">
        <label>Voice Part</label>
        <select class="form-input" id="edit-part">
          ${['Soprano','Alto','Tenor','Bass'].map(p => `<option${p===m.part?' selected':''}>${p}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-row-2" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px">
      <div class="form-row">
        <label>Role</label>
        <select class="form-input" id="edit-role"
          onchange="document.getElementById('edit-title-row').style.display=this.value==='Executive'?'block':'none'">
          <option${m.role!=='Executive'?' selected':''}>Member</option>
          <option${m.role==='Executive'?' selected':''}>Executive</option>
        </select>
      </div>
      <div class="form-row">
        <label>Age</label>
        <input type="text" class="form-input" id="edit-age" value="${m.age||''}" placeholder="e.g. 22" />
      </div>
    </div>
    <div class="form-row" id="edit-title-row" style="display:${isExec?'block':'none'};margin-bottom:14px">
      <label>Executive Title</label>
      <select class="form-input" id="edit-title">
        ${titles.map(t => `<option${t===m.title?' selected':''}>${t}</option>`).join('')}
      </select>
    </div>
    <div class="form-row-2" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px">
      <div class="form-row">
        <label>Phone</label>
        <input type="text" class="form-input" id="edit-phone" value="${m.phone||''}" />
      </div>
      <div class="form-row">
        <label>Email</label>
        <input type="email" class="form-input" id="edit-email" value="${m.email||''}" />
      </div>
    </div>
    <div class="form-row" style="margin-bottom:0">
      <label>Date Joined</label>
      <input type="date" class="form-input" id="edit-joined" value="${m.joined||''}" />
    </div>
  `;

  const editBtn   = document.getElementById('editMemberBtn');
  const deleteBtn = document.getElementById('deleteMemberBtn');
  editBtn.textContent = 'Save Changes';
  editBtn.onclick     = () => saveEditMember(m.id);
  deleteBtn.style.display = 'none';
}

async function saveEditMember(id) {
  const name  = document.getElementById('edit-name').value.trim();
  const part  = document.getElementById('edit-part').value;
  const role  = document.getElementById('edit-role').value;
  const title = role === 'Executive' ? document.getElementById('edit-title').value : '';
  const phone = document.getElementById('edit-phone').value.trim();
  const email = document.getElementById('edit-email').value.trim();
  const joined= document.getElementById('edit-joined').value;
  const age   = document.getElementById('edit-age').value.trim();

  if (!name) { toast('Name is required', 'error'); return; }
  try {
    const updated = await api('PUT', `/members/${id}`, { name, part, role, title, phone, email, joined, age });
    const idx = data.members.findIndex(x => x.id === id);
    if (idx !== -1) data.members[idx] = updated;
    closeModal('memberDetailModal');
    renderMembers(memberFilter);
    renderDashboard();
    toast(`${updated.name}'s profile updated!`);
  } catch (e) {
    toast(e.message || 'Failed to save changes', 'error');
  }
}

async function uploadMemberPhoto(memberId, input) {
  const file = input.files[0];
  if (!file) return;
  const formData = new FormData();
  formData.append('file', file);
  try {
    const res = await fetch(`/members/${memberId}/photo`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${getToken()}` },
      body: formData,
    });
    if (!res.ok) { const d = await res.json(); toast(d.detail || 'Photo upload failed', 'error'); return; }
    const { profile_pic } = await res.json();
    const m = data.members.find(x => x.id === memberId);
    if (m) m.profile_pic = profile_pic;
    renderMembers(memberFilter);
    // Refresh whichever view we're in
    const imgEl = document.querySelector('.md-photo');
    const initEl = document.querySelector('.md-photo-wrap > div');
    if (imgEl) { imgEl.src = profile_pic; }
    else if (initEl) {
      const img = document.createElement('img');
      img.className = 'md-photo';
      img.src = profile_pic;
      img.alt = m ? m.name : '';
      initEl.replaceWith(img);
    }
    toast('Profile photo updated!');
  } catch {
    toast('Photo upload failed', 'error');
  }
}

function openPhotoLightbox(src, name) {
  document.getElementById('photoLightboxImg').src  = src;
  document.getElementById('photoLightboxName').textContent = name || '';
  document.getElementById('photoLightbox').classList.add('open');
}

function closePhotoLightbox() {
  document.getElementById('photoLightbox').classList.remove('open');
}
