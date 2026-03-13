/* ====================================
   Ahenema Kokoben Royal — quarterly.js
   Quarterly song planner.
   Add/Remove restricted to admin role.
   ==================================== */

let qDisplay = currentQuarterKey();

function renderQuarterly() {
  document.getElementById('qsLabel').textContent = qDisplay.replace('-', ' · ');

  const used  = data.quarterly[qDisplay] || [];
  const usedSongs = used.map(id => data.songs.find(s => s.id === id)).filter(Boolean);
  const availableSongs = data.songs.filter(s => !used.includes(s.id));

  const usedEl = document.getElementById('usedSongsList');
  if (!usedSongs.length) {
    usedEl.innerHTML = `<div style="color:var(--text3);font-size:13px;text-align:center;padding:20px">No songs used yet this quarter</div>`;
  } else {
    usedEl.innerHTML = usedSongs.map((s, i) => `
      <div class="qg-song-item used">
        <span class="qg-song-num">${i + 1}</span>
        <span class="qg-song-title">${s.title}</span>
        <span class="qg-song-cat">${s.category}</span>
        ${isAdmin() ? `<button class="qg-remove" onclick="removeFromQuarter(${s.id})" title="Remove from quarter">✕</button>` : ''}
      </div>`).join('');
  }

  renderAvailableSongs(availableSongs, '');
}

function renderAvailableSongs(list, q) {
  const filtered = q ? list.filter(s => s.title.toLowerCase().includes(q)) : list;
  const avEl = document.getElementById('availableSongsList');

  if (!filtered.length) {
    avEl.innerHTML = `<div style="color:var(--text3);font-size:13px;text-align:center;padding:20px">All songs are scheduled this quarter!</div>`;
    return;
  }

  avEl.innerHTML = filtered.map(s => `
    <div class="qg-song-item ${isAdmin() ? 'available' : ''}" ${isAdmin() ? `onclick="addToQuarter(${s.id})"` : ''}>
      <span class="qg-song-title">${s.title}</span>
      <span class="qg-song-cat">${s.key} · ${s.category}</span>
      ${isAdmin() ? `<button class="qg-add" title="Add to quarter">+</button>` : ''}
    </div>`).join('');
}

// Add to quarter (admin only)
window.addToQuarter = async function(id) {
  if (!isAdmin()) return;
  try {
    const result = await api('POST', `/quarterly/${qDisplay}/songs`, { song_id: id });
    data.quarterly[qDisplay] = result.songs;
    renderQuarterly();
    const s = data.songs.find(x => x.id === id);
    toast(`"${s ? s.title : 'Song'}" added to ${qDisplay}!`);
  } catch (e) {
    toast(e.message || 'Failed to add song to quarter', 'error');
  }
};

// Remove from quarter (admin only)
window.removeFromQuarter = async function(id) {
  if (!isAdmin()) return;
  try {
    const result = await api('DELETE', `/quarterly/${qDisplay}/songs/${id}`);
    data.quarterly[qDisplay] = result.songs;
    renderQuarterly();
    toast('Song removed from quarter.');
  } catch (e) {
    toast(e.message || 'Failed to remove song from quarter', 'error');
  }
};

// Search available songs
document.getElementById('qSongSearch').addEventListener('input', e => {
  const q = e.target.value.toLowerCase().trim();
  const used = data.quarterly[qDisplay] || [];
  const available = data.songs.filter(s => !used.includes(s.id));
  renderAvailableSongs(available, q);
});

// Quarter navigation
const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];

async function loadAndRenderQuarter() {
  if (data.quarterly[qDisplay] === undefined) {
    try {
      const qd = await api('GET', `/quarterly/${qDisplay}`);
      data.quarterly[qDisplay] = qd.songs;
    } catch { data.quarterly[qDisplay] = []; }
  }
  renderQuarterly();
}

function qPrev() {
  const [q, y] = qDisplay.split('-');
  const qi = QUARTERS.indexOf(q);
  qDisplay = qi === 0 ? `Q4-${parseInt(y) - 1}` : `${QUARTERS[qi - 1]}-${y}`;
  loadAndRenderQuarter();
}

function qNext() {
  const [q, y] = qDisplay.split('-');
  const qi = QUARTERS.indexOf(q);
  qDisplay = qi === 3 ? `Q1-${parseInt(y) + 1}` : `${QUARTERS[qi + 1]}-${y}`;
  loadAndRenderQuarter();
}

document.getElementById('qsPrev').addEventListener('click', qPrev);
document.getElementById('qsNext').addEventListener('click', qNext);
