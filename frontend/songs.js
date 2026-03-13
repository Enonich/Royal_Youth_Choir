/* ====================================
   Ahenema Kokoben Royal — songs.js
   Song library rendering.
   Add/Delete restricted to admin role.
   ==================================== */

function ytEmbedUrl(url) {
  if (!url) return null;
  // Handle youtu.be/ID and youtube.com/watch?v=ID and /embed/ID
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}?autoplay=1` : null;
}

window.openYouTube = function(url, title) {
  const embed = ytEmbedUrl(url);
  document.getElementById('ytModalTitle').textContent = title || 'Video';
  document.getElementById('ytFrame').src = embed || url;
  document.getElementById('youtubeModal').classList.add('open');
};

window.closeYouTube = function() {
  document.getElementById('youtubeModal').classList.remove('open');
  document.getElementById('ytFrame').src = '';
};

window.previewUpload = function(fileInputId, hintId, urlInputId) {
  const file = document.getElementById(fileInputId).files[0];
  if (!file) return;
  document.getElementById(hintId).textContent = `✔ ${file.name} selected`;
  document.getElementById(urlInputId).value = '';
};

async function uploadIfNeeded(fileInputId, urlInputId) {
  const fileInput = document.getElementById(fileInputId);
  const file = fileInput && fileInput.files[0];
  if (!file) return document.getElementById(urlInputId).value.trim();
  const fd = new FormData();
  fd.append('file', file);
  const token = getToken();
  const res = await fetch('/uploads/', {
    method: 'POST',
    headers: token ? { 'Authorization': `Bearer ${token}` } : {},
    body: fd,
  });
  if (!res.ok) throw new Error('File upload failed');
  const data = await res.json();
  return data.url;
}

let songFilter = 'all';
const quarterKey = currentQuarterKey();

function isSongUsed(id) {
  return (data.quarterly[quarterKey] || []).includes(id);
}

function catBadge(cat) {
  const map = { Worship: 'badge-gold', Praise: 'badge-teal', Anthem: 'badge-green', Special: 'badge', Processional: 'badge' };
  return map[cat] || 'badge';
}

function renderSongs(filter) {
  songFilter = filter;
  let list = data.songs;
  if (filter !== 'all') list = list.filter(s => s.category === filter);

  const tbody = document.getElementById('songsTableBody');
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--text3)">No songs found</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(s => {
    const used = isSongUsed(s.id);
    const videoBtn = s.video
      ? `<button class="res-icon video" onclick="openYouTube('${s.video.replace(/'/g,"&#39;")}','${s.title.replace(/'/g,"&#39;")}')\" title="Play video">▶</button>`
      : `<span class="res-icon disabled" title="No video">▶</span>`;
    const sheetLink = s.sheet
      ? `<a href="${s.sheet}" target="_blank" class="res-icon sheet" title="Sheet music">♩</a>`
      : `<span class="res-icon disabled" title="No sheet music">♩</span>`;
    return `<tr>
      <td>
        <div class="song-title-wrap">${s.title}</div>
        ${s.notes ? `<div class="song-notes">${s.notes.slice(0, 60)}${s.notes.length > 60 ? '…' : ''}</div>` : ''}
      </td>
      <td><span class="badge ${catBadge(s.category)}">${s.category}</span></td>
      <td><span class="key-badge">${s.key}</span></td>
      <td>
        <div class="resource-icons">
          ${s.audio ? `<a href="${s.audio}" target="_blank" class="res-icon audio" title="Audio">♪</a>` : `<span class="res-icon disabled" title="No audio">♪</span>`}
          ${videoBtn}
          ${sheetLink}
        </div>
      </td>
      <td><span class="status-pill ${used ? 'status-used' : 'status-active'}">${used ? 'Used this quarter' : 'Available'}</span></td>
      <td>
        ${isAdmin() ? `<button class="action-btn" onclick="deleteSong(${s.id})" title="Remove song">✕</button>` : ''}
      </td>
    </tr>`;
  }).join('');
}

// ── Delete Song (admin only) ──────────
window.deleteSong = async function(id) {
  if (!isAdmin()) return;
  const s = data.songs.find(x => x.id === id);
  if (!s) return;
  try {
    await api('DELETE', `/songs/${id}`);
    data.songs = data.songs.filter(x => x.id !== id);
    for (const q in data.quarterly) data.quarterly[q] = (data.quarterly[q] || []).filter(x => x !== id);
    renderSongs(songFilter);
    renderDashboard();
    toast(`"${s.title}" removed from library.`);
  } catch (e) {
    toast(e.message || 'Failed to delete song', 'error');
  }
};

// Filter tabs
document.querySelectorAll('[data-filter-song]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-filter-song]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderSongs(btn.dataset.filterSong);
  });
});

// ── Add Song (admin only) ─────────────
document.getElementById('addSongBtn').addEventListener('click', () => {
  if (!isAdmin()) return;
  openModal('addSongModal');
});

document.getElementById('saveSongBtn').addEventListener('click', async () => {
  if (!isAdmin()) return;
  const title = document.getElementById('s-title').value.trim();
  if (!title) { toast('Please enter a song title', 'error'); return; }

  try {
    const [audioUrl, sheetUrl] = await Promise.all([
      uploadIfNeeded('s-audio-file', 's-audio'),
      uploadIfNeeded('s-sheet-file', 's-sheet'),
    ]);
    const song = await api('POST', '/songs/', {
      title,
      category: document.getElementById('s-cat').value,
      key:      document.getElementById('s-key').value,
      audio:    audioUrl,
      video:    document.getElementById('s-video').value.trim(),
      sheet:    sheetUrl,
      notes:    document.getElementById('s-notes').value.trim(),
    });
    data.songs.push(song);
    closeModal('addSongModal');
    // Clear file inputs and hints
    ['s-audio-file','s-sheet-file'].forEach(id => { const el=document.getElementById(id); if(el) el.value=''; });
    ['s-audio-hint','s-sheet-hint'].forEach(id => { const el=document.getElementById(id); if(el) el.textContent=''; });
    clearForm(['s-title', 's-audio', 's-video', 's-sheet', 's-notes']);
    renderSongs(songFilter);
    renderDashboard();
    toast(`"${song.title}" added to library!`);
  } catch (e) {
    toast(e.message || 'Failed to add song', 'error');
  }
});
