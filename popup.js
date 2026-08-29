document.addEventListener('DOMContentLoaded', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const input = document.getElementById('pattern-input');
  const addBtn = document.getElementById('add-btn');

  let prefill = '';
  try {
    const u = new URL(tab.url);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      prefill = '*.' + u.hostname;
    }
  } catch (_) {}
  input.value = prefill;
  input.focus();
  input.select();

  addBtn.addEventListener('click', () => {
    const v = input.value.trim();
    if (!v) return;
    addExclusion(v);
    input.value = prefill;
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addBtn.click();
  });

  renderList();
});

async function getExclusions() {
  const r = await chrome.storage.sync.get({ exclusions: [] });
  return r.exclusions;
}

async function addExclusion(pattern) {
  const list = await getExclusions();
  if (!list.includes(pattern)) list.push(pattern);
  await chrome.storage.sync.set({ exclusions: list });
  renderList();
}

async function removeExclusion(pattern) {
  const list = (await getExclusions()).filter(p => p !== pattern);
  await chrome.storage.sync.set({ exclusions: list });
  renderList();
}

async function renderList() {
  const list = await getExclusions();
  const container = document.getElementById('exclusion-list');
  container.innerHTML = '';
  if (!list.length) {
    container.innerHTML = '<div class="hint">No exclusions.</div>';
    return;
  }
  list.forEach(p => {
    const item = document.createElement('div');
    item.className = 'exclusion-item';
    const span = document.createElement('span');
    span.textContent = p;
    const btn = document.createElement('button');
    btn.textContent = 'Remove';
    btn.addEventListener('click', () => removeExclusion(p));
    item.appendChild(span);
    item.appendChild(btn);
    container.appendChild(item);
  });
}
