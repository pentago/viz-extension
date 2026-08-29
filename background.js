// Service worker: tab operations that content scripts cannot perform.
chrome.runtime.onMessage.addListener((msg, sender, _sendResponse) => {
  if (!sender.tab) return;
  if (msg.type === 'duplicateTab') {
    chrome.tabs.duplicate(sender.tab.id);
  } else if (msg.type === 'closeTab') {
    chrome.tabs.remove(sender.tab.id);
  } else if (msg.type === 'restoreTab') {
    chrome.sessions.restore();
  }
});
