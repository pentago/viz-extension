(() => {
  'use strict';

  // Sites with their own vim-like keybindings — excluded by default on first run.
  const DEFAULT_EXCLUSIONS = [
    '*mail.google.com*',
    '*calendar.google.com*',
    '*docs.google.com*',
    '*sheets.google.com*',
    '*slides.google.com*',
  ];

  const COMMANDS = {
    'gg': 'scrollTop',
    'G': 'scrollBottom',
    'yt': 'duplicateTab',
    'yy': 'copyUrl',
    'x': 'closeTab',
    'X': 'restoreTab',
    'r': 'reload',
    '/': 'search',
    'n': 'nextMatch',
    'N': 'prevMatch',
  };
  const KEY_TIMEOUT_MS = 1000;

  let exclusions = [];
  let isExcluded = false;
  let keyBuffer = '';
  let keyTimer = null;

  // search state
  let searchActive = false;
  let searchQuery = '';
  let searchBox = null;
  let matches = [];
  let currentMatch = -1;

  // ---------- exclusions ----------
  chrome.storage.sync.get(['exclusions'], (result) => {
    if (result.exclusions === undefined) {
      exclusions = DEFAULT_EXCLUSIONS;
      chrome.storage.sync.set({ exclusions: DEFAULT_EXCLUSIONS });
    } else {
      exclusions = result.exclusions;
    }
    isExcluded = matchesExclusion(window.location.href, exclusions);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !changes.exclusions) return;
    exclusions = changes.exclusions.newValue || [];
    isExcluded = matchesExclusion(window.location.href, exclusions);
  });

  function matchesExclusion(url, patterns) {
    return patterns.some(p => globMatch(p, url));
  }

  function globMatch(pattern, url) {
    const re = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp('^' + re + '$').test(url);
  }

  // ---------- helpers ----------
  function isEditable(el) {
    if (!el) return false;
    const tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return !!el.isContentEditable;
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // ---------- key handling ----------
  document.addEventListener('keydown', handleKey, true);

  function handleKey(e) {
    if (isExcluded) return;
    if (searchActive) { handleSearchKey(e); return; }
    if (e.key === 'Escape') { clearHighlights(); resetBuffer(); return; }
    if (isEditable(document.activeElement)) { resetBuffer(); return; }
    if (e.ctrlKey || e.altKey || e.metaKey) { resetBuffer(); return; }
    if (e.key.length !== 1) { resetBuffer(); return; }

    keyBuffer += e.key;
    clearTimeout(keyTimer);
    keyTimer = setTimeout(resetBuffer, KEY_TIMEOUT_MS);

    const result = matchCommand(keyBuffer);
    if (result === 'prefix') return;
    if (result) {
      e.preventDefault();
      e.stopPropagation();
      executeCommand(result);
      resetBuffer();
    } else {
      resetBuffer();
    }
  }

  function matchCommand(buf) {
    if (COMMANDS[buf]) return COMMANDS[buf];
    for (const cmd of Object.keys(COMMANDS)) {
      if (cmd.startsWith(buf) && cmd !== buf) return 'prefix';
    }
    return null;
  }

  function resetBuffer() {
    keyBuffer = '';
    clearTimeout(keyTimer);
  }

  function executeCommand(cmd) {
    // Non-navigation commands clear existing search highlights.
    if (cmd !== 'nextMatch' && cmd !== 'prevMatch' && cmd !== 'search') {
      clearHighlights();
    }
    switch (cmd) {
      case 'scrollTop':
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        break;
      case 'scrollBottom':
        window.scrollTo({ top: document.documentElement.scrollHeight, left: 0, behavior: 'instant' });
        break;
      case 'duplicateTab':
        chrome.runtime.sendMessage({ type: 'duplicateTab' });
        break;
      case 'copyUrl':
        navigator.clipboard.writeText(window.location.href).catch(() => {});
        flashStatus('URL copied');
        break;
      case 'closeTab':
        chrome.runtime.sendMessage({ type: 'closeTab' });
        break;
      case 'restoreTab':
        chrome.runtime.sendMessage({ type: 'restoreTab' });
        break;
      case 'reload':
        window.location.reload();
        break;
      case 'search':
        enterSearchMode();
        break;
      case 'nextMatch':
        if (matches.length) scrollToMatch((currentMatch + 1) % matches.length);
        break;
      case 'prevMatch':
        if (matches.length) scrollToMatch((currentMatch - 1 + matches.length) % matches.length);
        break;
    }
  }

  // ---------- status flash ----------
  let statusEl = null;
  let statusTimer = null;
  function flashStatus(msg) {
    if (!statusEl) {
      statusEl = document.createElement('div');
      statusEl.id = 'viz-status';
      document.body.appendChild(statusEl);
    }
    statusEl.textContent = msg;
    statusEl.classList.add('viz-show');
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => statusEl.classList.remove('viz-show'), 1000);
  }

  // ---------- search ----------
  function enterSearchMode() {
    if (searchActive) return;
    searchActive = true;
    searchQuery = '';
    clearHighlights();
    searchBox = document.createElement('div');
    searchBox.id = 'viz-search-box';
    searchBox.innerHTML =
      '<span id="viz-search-prompt">/</span>' +
      '<span id="viz-search-text"></span>' +
      '<span id="viz-search-count"></span>';
    document.body.appendChild(searchBox);
    renderSearchBox();
  }

  function handleSearchKey(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') { exitSearchMode(false); return; }
    if (e.key === 'Enter') { exitSearchMode(true); return; }
    if (e.key === 'Backspace') {
      searchQuery = searchQuery.slice(0, -1);
      performSearch(searchQuery);
      renderSearchBox();
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      searchQuery += e.key;
      performSearch(searchQuery);
      renderSearchBox();
      return;
    }
  }

  function exitSearchMode(confirm) {
    searchActive = false;
    if (searchBox) { searchBox.remove(); searchBox = null; }
    searchQuery = '';
    if (!confirm) clearHighlights();
    if (confirm && matches.length) {
      currentMatch = 0;
      // ensure the first match is marked current + visible
      matches[0].classList.add('viz-highlight-current');
      matches[0].scrollIntoView({ block: 'center', behavior: 'instant' });
    } else {
      currentMatch = -1;
    }
  }

  function renderSearchBox() {
    const text = document.getElementById('viz-search-text');
    const count = document.getElementById('viz-search-count');
    if (text) text.textContent = searchQuery;
    if (count) {
      if (!searchQuery) count.textContent = '';
      else if (matches.length === 0) count.textContent = '(0 matches)';
      else count.textContent = '(' + (currentMatch + 1) + '/' + matches.length + ')';
    }
  }

  function collectTextNodes() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        const tag = p.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return NodeFilter.FILTER_REJECT;
        if (p.closest('#viz-search-box') || p.closest('#viz-status')) return NodeFilter.FILTER_REJECT;
        if (p.closest('.viz-highlight')) return NodeFilter.FILTER_REJECT;
        if (!node.textContent) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    let n = walker.nextNode();
    while (n) { nodes.push(n); n = walker.nextNode(); }
    return nodes;
  }

  function performSearch(query) {
    clearHighlights();
    if (!query) { matches = []; currentMatch = -1; renderSearchBox(); return; }
    matches = [];
    const re = new RegExp(escapeRegex(query), 'gi');

    function processNode(node) {
      if (!node.textContent) return;
      re.lastIndex = 0;
      const m = re.exec(node.textContent);
      if (!m) return;
      const start = m.index;
      const end = start + m[0].length;
      try {
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, end);
        const span = document.createElement('span');
        span.className = 'viz-highlight';
        range.surroundContents(span);
        matches.push(span);
        const after = span.nextSibling;
        if (after && after.nodeType === Node.TEXT_NODE) processNode(after);
      } catch (_) { /* range crosses element boundary — skip */ }
    }

    collectTextNodes().forEach(processNode);
    currentMatch = matches.length ? 0 : -1;
    if (currentMatch >= 0) {
      matches[0].classList.add('viz-highlight-current');
      matches[0].scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    renderSearchBox();
  }

  function scrollToMatch(idx) {
    if (idx < 0 || idx >= matches.length) return;
    if (currentMatch >= 0 && currentMatch < matches.length) {
      matches[currentMatch].classList.remove('viz-highlight-current');
    }
    currentMatch = idx;
    matches[idx].classList.add('viz-highlight-current');
    matches[idx].scrollIntoView({ block: 'center', behavior: 'instant' });
    renderSearchBox();
  }

  function clearHighlights() {
    const els = document.querySelectorAll('.viz-highlight');
    els.forEach(el => {
      const parent = el.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(el.textContent), el);
      parent.normalize();
    });
    matches = [];
    currentMatch = -1;
  }
})();
