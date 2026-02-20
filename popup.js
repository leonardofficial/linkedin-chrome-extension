const toggle = document.getElementById('toggle');
const suggestedEl = document.getElementById('suggested-count');
const totalEl = document.getElementById('total-count');

function updateStats(stats) {
  if (!stats) return;
  suggestedEl.textContent = stats.suggested;
  totalEl.textContent = stats.total;
}

// Load current state
chrome.storage.sync.get({ enabled: false }, (result) => {
  toggle.checked = result.enabled;
});

chrome.storage.local.get('lfStats', (result) => {
  updateStats(result.lfStats);
});

// Live updates while popup is open
chrome.storage.onChanged.addListener((changes) => {
  if (changes.lfStats) updateStats(changes.lfStats.newValue);
});

// Toggle filter
toggle.addEventListener('change', () => {
  chrome.storage.sync.set({ enabled: toggle.checked });
});
