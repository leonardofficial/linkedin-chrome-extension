(() => {
  const POST_SELECTOR =
    '[data-id*="urn:li:activity"], [data-id*="urn:li:aggregate"]';
  const FEED_SELECTOR = '.scaffold-finite-scroll__content';

  let filterEnabled = false;
  let scanPending = false;
  let lastUrl = location.href;
  let feedObserver = null;
  let spacer = null;

  // ── Find the element to collapse ────────────────────────────────────────
  // Collapse the direct child of the feed container (the outermost wrapper
  // for a given post), not post.parentElement blindly.

  function getHideTarget(post) {
    const feed = document.querySelector(FEED_SELECTOR);
    if (!feed) return post;

    let el = post;
    while (el.parentElement && el.parentElement !== feed) {
      el = el.parentElement;
    }
    return el.parentElement === feed ? el : post;
  }

  // ── Show / hide ─────────────────────────────────────────────────────────

  function applyVisibility(post) {
    const shouldHide = filterEnabled && post.dataset.lfSuggested === '0';
    getHideTarget(post).toggleAttribute('data-lf-hidden', shouldHide);
  }

  // ── Scan all posts in the DOM ───────────────────────────────────────────
  // Classification works in two passes:
  //   1. Mark every new [data-id] post as not-suggested by default.
  //   2. Find every element containing the text "Suggested" and walk UP
  //      from it until we find a container that holds a [data-id] post —
  //      that post gets marked as suggested.
  // This avoids assumptions about whether the header is a child or sibling
  // of the [data-id] element.

  function scanAll() {
    scanPending = false;

    // Pass 1: register new posts (default: not suggested)
    document.querySelectorAll(POST_SELECTOR).forEach((post) => {
      if (!post.dataset.lfProcessed) {
        post.dataset.lfProcessed = '1';
        post.dataset.lfSuggested = '0';
      }
    });

    // Pass 2: find "Suggested" labels, walk up to their post, mark it
    document
      .querySelectorAll('.update-components-header__text-view')
      .forEach((textView) => {
        if (textView.textContent.trim() !== 'Suggested') return;

        let el = textView.parentElement;
        while (el && el !== document.body) {
          const post = el.querySelector(POST_SELECTOR);
          if (post?.dataset.lfProcessed) {
            post.dataset.lfSuggested = '1';
            break;
          }
          el = el.parentElement;
        }
      });

    // Apply visibility to all registered posts
    document.querySelectorAll('[data-lf-processed]').forEach(applyVisibility);

    maintainScrollHeight();
    pushStats();
  }

  function scheduleScan() {
    if (scanPending) return;
    scanPending = true;
    requestAnimationFrame(scanAll);
  }

  // ── Scroll height maintenance ───────────────────────────────────────────
  // When posts are collapsed (height 0), the page becomes too short for
  // LinkedIn's infinite-scroll sentinel to leave the viewport. A spacer
  // appended to <body> keeps the total scroll height at ~4× the viewport
  // so the user can continue scrolling and trigger more post loads.

  function maintainScrollHeight() {
    if (!filterEnabled) {
      if (spacer) spacer.style.height = '0';
      return;
    }

    if (!spacer) {
      spacer = document.createElement('div');
      spacer.id = 'lf-scroll-spacer';
      spacer.style.pointerEvents = 'none';
      document.body.appendChild(spacer);
    }

    // Calculate how much extra height is needed beyond existing content
    const spacerHeight = spacer.offsetHeight;
    const contentHeight = document.documentElement.scrollHeight - spacerHeight;
    const target = window.innerHeight * 4;
    spacer.style.height = Math.max(0, target - contentHeight) + 'px';
  }

  // ── Stats (read by popup via storage) ──────────────────────────────────

  function pushStats() {
    try {
      const total = document.querySelectorAll('[data-lf-processed]').length;
      const suggested = document.querySelectorAll(
        '[data-lf-processed][data-lf-suggested="1"]'
      ).length;
      chrome.storage.local.set({ lfStats: { total, suggested } });
    } catch {
      // Extension was reloaded while this content script was still running.
      // Silently ignore — the new instance will take over.
    }
  }

  // ── Feed observer ───────────────────────────────────────────────────────

  function startObserver() {
    if (feedObserver) feedObserver.disconnect();

    const container =
      document.querySelector(FEED_SELECTOR) || document.body;

    feedObserver = new MutationObserver(scheduleScan);
    feedObserver.observe(container, { childList: true, subtree: true });

    scheduleScan();
  }

  // ── SPA navigation ──────────────────────────────────────────────────────

  new MutationObserver(() => {
    if (location.href === lastUrl) return;
    lastUrl = location.href;

    document
      .querySelectorAll('[data-lf-hidden]')
      .forEach((el) => el.removeAttribute('data-lf-hidden'));

    document.querySelectorAll('[data-lf-processed]').forEach((el) => {
      delete el.dataset.lfProcessed;
      delete el.dataset.lfSuggested;
    });

    startObserver();
  }).observe(document.body, { childList: true, subtree: false });

  // ── Storage ─────────────────────────────────────────────────────────────

  chrome.storage.sync.get({ enabled: false }, (result) => {
    filterEnabled = result.enabled;
    startObserver();
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (!('enabled' in changes)) return;
    filterEnabled = changes.enabled.newValue;

    document.querySelectorAll('[data-lf-processed]').forEach(applyVisibility);
    maintainScrollHeight();
    pushStats();

    // After posts collapse the page shrinks; nudge LinkedIn's scroll
    // listeners so they re-evaluate whether more posts need to load.
    if (filterEnabled) {
      setTimeout(() => window.dispatchEvent(new Event('scroll')), 100);
    }
  });
})();
