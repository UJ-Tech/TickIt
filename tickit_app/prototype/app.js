(function () {
  'use strict';

  const FRAMES = window.TICKIT_FRAMES || {};
  const MAIN = ['signin', 'workspace-setup', 'today', 'timeline', 'tray', 'boards', 'task-focus', 'me'];
  const CUSTOM = ['note-editor', 'chat', 'rules', 'settings'];
  const OVERLAYS = ['quick-add', 'workspace-switcher', 'notifications', 'rule-setup', 'conflict', 'search'];
  const FORCED_BASE = { 'quick-add': 'today', 'rule-setup': 'rules', 'conflict': 'settings', search: 'today' };
  const FALLBACK_BASE = 'today';

  const frameScreen = document.getElementById('frame-screen');
  const iframe = document.getElementById('screen-frame');
  const veil = document.getElementById('frame-veil');
  const toast = document.getElementById('toast');
  const syncBadge = document.getElementById('sync-badge');
  const toolbar = document.getElementById('prototype-toolbar');
  const toolbarShow = document.getElementById('toolbar-show');
  const links = Array.from(document.querySelectorAll('.screen-link'));
  const splash = document.querySelector('.screen.screen-splash[data-screen="splash"]');
  const customScreens = Array.from(document.querySelectorAll('.screen.custom-screen'));
  const sheetLayers = Array.from(document.querySelectorAll('.screen.sheet-layer'));

  let currentBase = 'splash';
  let loadedFrame = null;
  let frameReady = false;
  let activeOverlay = null;
  let overlayBase = null;
  let toastTimer = null;

  /* ---------------- small UI helpers ---------------- */
  function showToast(message) {
    if (!message) return;
    toast.textContent = message;
    toast.classList.remove('hidden');
    toast.style.animation = 'none';
    void toast.offsetWidth;
    toast.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 2200);
  }

  function setActiveToolbar(screen) {
    links.forEach(link => link.classList.toggle('active', link.dataset.screen === screen));
  }

  function hideSplash() { splash.classList.remove('active'); }

  function hideCustomScreens() { customScreens.forEach(screen => screen.classList.remove('active')); }

  function hideSheetLayers() {
    sheetLayers.forEach(layer => layer.classList.remove('active'));
    activeOverlay = null;
  }

  function showFrame() {
    frameScreen.classList.add('active');
    frameScreen.setAttribute('aria-hidden', 'false');
  }

  function hideFrame() {
    frameScreen.classList.remove('active');
    frameScreen.setAttribute('aria-hidden', 'true');
  }

  function isBaseScreen(id) { return MAIN.includes(id) || CUSTOM.includes(id); }

  /* ---------------- frame loading ---------------- */
  function loadFrame(screen) {
    if (!FRAMES[screen]) {
      showToast('This screen is not available in the prototype.');
      return;
    }
    if (loadedFrame === screen && frameReady) return;

    loadedFrame = screen;
    frameReady = false;
    iframe.dataset.screen = screen;
    veil.classList.add('show');
    iframe.removeAttribute('data-ready');
    iframe.srcdoc = FRAMES[screen];
  }

  iframe.addEventListener('load', function () {
    const screen = iframe.dataset.screen;
    if (!screen || !iframe.contentDocument) return;
    const doc = iframe.contentDocument;
    if (!doc.body) return;

    enhanceFrame(doc, screen);
    frameReady = loadedFrame === screen;
    veil.classList.remove('show');
    iframe.setAttribute('data-ready', 'true');

    if (currentBase === screen && !frameScreen.classList.contains('active')) {
      // Frame finished loading after the user came back to it.
      showFrame();
    }
  });

  /* ---------------- navigation ---------------- */
  function go(screen, opts) {
    opts = opts || {};
    if (!screen) return;

    if (OVERLAYS.includes(screen)) {
      openOverlay(screen, opts.base);
      return;
    }

    hideSheetLayers();

    if (screen === 'splash') {
      hideCustomScreens();
      hideFrame();
      splash.classList.add('active');
      currentBase = 'splash';
      setActiveToolbar('splash');
      if (opts.hash !== false) window.location.hash = screen;
      return;
    }

    if (CUSTOM.includes(screen)) {
      hideSplash();
      hideFrame();
      hideCustomScreens();
      const el = document.querySelector('.screen.custom-screen[data-screen="' + screen + '"]');
      if (el) el.classList.add('active');
      currentBase = screen;
      setActiveToolbar(screen);
      if (opts.hash !== false) window.location.hash = screen;
      return;
    }

    if (MAIN.includes(screen)) {
      hideSplash();
      hideCustomScreens();
      showFrame();
      loadFrame(screen);
      currentBase = screen;
      setActiveToolbar(screen);
      if (opts.hash !== false) window.location.hash = screen;
    }
  }

  function openOverlay(screen, forcedBase) {
    if (!OVERLAYS.includes(screen)) return;

    let base = forcedBase || FORCED_BASE[screen] || (isBaseScreen(currentBase) ? currentBase : FALLBACK_BASE);
    if (base === 'splash' || OVERLAYS.includes(base)) base = FORCED_BASE[screen] || FALLBACK_BASE;

    hideSheetLayers();

    if (currentBase !== base || (!MAIN.includes(base) && !CUSTOM.includes(base))) {
      go(base, { hash: false });
    }

    const layer = document.querySelector('.screen.sheet-layer[data-screen="' + screen + '"]');
    if (!layer) return;
    layer.classList.add('active');
    activeOverlay = screen;
    overlayBase = base;
    setActiveToolbar(screen);
    if (screen === 'search') {
      setTimeout(function () {
        if (searchField) searchField.focus();
      }, 420);
    }
  }

  function closeOverlay() {
    if (!activeOverlay) return;
    hideSheetLayers();
    setActiveToolbar(currentBase);
  }

  /* ---------------- frame enhancement ----------------
     The original pages are injected with srcdoc, so they are same-origin.
     We keep every visual pixel from the source page and only add behavior
     (click paths) and the current-tab state. */
  function enhanceFrame(doc, screen) {
    if (!doc || !doc.body) return;
    if (doc.body.dataset.tickitEnhanced === '1') return;
    doc.body.dataset.tickitEnhanced = '1';
    doc.body.dataset.tickitScreen = screen;

    const style = doc.createElement('style');
    style.textContent = [
      '.tickit-tap { cursor: pointer; }',
      '.tickit-tap:active { opacity: .96; }',
      'button, a { -webkit-tap-highlight-color: transparent; }'
    ].join('\n');
    (doc.head || doc.documentElement).appendChild(style);

    const buttons = Array.from(doc.querySelectorAll('button'));
    const header = doc.querySelector('header');
    const headerButtons = header ? Array.from(header.querySelectorAll('button')) : [];

    const click = (el, fn, capture) => {
      if (!el) return;
      el.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        fn(event);
      }, !!capture);
    };

    const nav = (to, message) => () => {
      if (message) showToast(message);
      go(to);
    };

    /* 1. Current tab state — keep the original dock design, just point it at the right screen. */
    setDockActive(doc, screen);

    /* 2. Dock navigation + add button */
    Array.from(doc.querySelectorAll('[data-path]')).forEach(function (el) {
      let target = el.dataset.path;
      if (target === 'incoming') target = 'tray';
      if (!MAIN.includes(target)) return;
      el.classList.add('tickit-tap');
      click(el, () => go(target));
    });

    const addButton = doc.querySelector('button[aria-label*="Create new task"]');
    click(addButton, () => openOverlay('quick-add', screen));

    /* 3. Header controls */
    headerButtons.forEach(function (btn) {
      const label = (btn.getAttribute('aria-label') || '').toLowerCase();
      const icon = (btn.querySelector('.material-symbols-outlined') || {}).textContent || '';
      const text = (btn.innerText || '').trim();

      if (label.includes('notification')) return click(btn, () => openOverlay('notifications', screen));
      if (label.includes('search')) return click(btn, () => openOverlay('search', screen));
      if (label.includes('go back') || label.includes('dismiss')) {
        if (screen === 'signin') return click(btn, () => go('splash'));
        if (screen === 'workspace-setup') return click(btn, () => go('signin'));
        if (screen === 'task-focus') return click(btn, () => go('today'));
        return click(btn, () => go('today'));
      }
      if (label.includes('profile settings')) return click(btn, () => go('settings'));
      if (icon === 'tune') return click(btn, () => go('settings'));
      if (text.includes('Design Core') || text.includes('Personal') || text.includes('Ops B')) {
        return click(btn, () => openOverlay('workspace-switcher', screen));
      }
    });

    /* Workspace chips also exist in the Me content. */
    buttons.forEach(function (btn) {
      const text = (btn.innerText || '').trim();
      if (text === 'Design Core' || text === 'Personal' || text === 'Ops B' || text === 'Client Studio') {
        click(btn, () => openOverlay('workspace-switcher', screen));
      }
    });

    /* Header avatars → Me */
    const profileImage = doc.querySelector('header img[alt*="Sarah"], header img[alt*="Profile"]');
    if (profileImage) {
      const avatar = profileImage.closest('div') || profileImage;
      avatar.classList.add('tickit-tap');
      click(avatar, () => go('me'));
    }
    const boardsAvatar = header ? header.querySelector('.rounded-full.bg-primary') : null;
    if (boardsAvatar && screen === 'boards') {
      boardsAvatar.classList.add('tickit-tap');
      click(boardsAvatar, () => go('me'));
    }

    /* 4. The floating focus capsule → Task Focus. Keep the pause button native. */
    const timerButton = doc.getElementById('timer-toggle-btn');
    if (timerButton) {
      const capsule = timerButton.parentElement && timerButton.parentElement.parentElement;
      if (capsule) {
        capsule.classList.add('tickit-tap');
        capsule.addEventListener('click', function (event) {
          if (event.target.closest('button')) return;
          go('task-focus');
        });
      }
    }

    /* 5. Screen-specific behavior */
    if (screen === 'signin') enhanceSignin(doc, click);
    if (screen === 'workspace-setup') enhanceWorkspaceSetup(doc, click);
    if (screen === 'today') enhanceToday(doc, click);
    if (screen === 'timeline') enhanceTimeline(doc, click);
    if (screen === 'tray') enhanceTray(doc, buttons, click);
    if (screen === 'boards') enhanceBoards(doc, buttons, click);
    if (screen === 'task-focus') enhanceTaskFocus(doc, buttons, click);
    if (screen === 'me') enhanceMe(doc, buttons, click);
  }

  function setDockActive(doc, screen) {
    const expected = screen === 'boards' ? 'boards' : screen;
    const dockLinks = Array.from(doc.querySelectorAll('a[data-path]'));
    if (!dockLinks.length) return;

    const compactDock = dockLinks.some(link => String(link.className).indexOf('bg-inverse-surface') !== -1);

    dockLinks.forEach(function (link) {
      let path = link.dataset.path;
      if (path === 'incoming') path = 'tray';
      const isActive = path === expected;

      if (compactDock) {
        link.classList.toggle('bg-inverse-surface', isActive);
        link.classList.toggle('text-primary-fixed-dim', isActive);
        link.classList.toggle('text-white/60', !isActive);
        link.classList.toggle('hover:text-white', !isActive);
        if (isActive) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
        return;
      }

      link.classList.toggle('text-primary-container', isActive);
      link.classList.toggle('relative', isActive);
      link.classList.toggle('group', isActive);
      link.classList.toggle('text-surface-container-highest/80', !isActive);
      link.classList.toggle('hover:text-white', !isActive);

      Array.from(link.querySelectorAll('span')).forEach(function (span) {
        if (String(span.className).indexOf('-bottom-1') !== -1 && String(span.className).indexOf('rounded-full') !== -1) {
          span.remove();
        }
      });

      if (isActive) {
        const dot = doc.createElement('span');
        dot.className = 'absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-primary-container shadow-[0_0_8px_#f59e0b]';
        link.appendChild(dot);
      }
    });
  }

  function cardForTitle(el, classHint) {
    let node = el;
    while (node && node !== document.body) {
      if (node.matches && node.matches(classHint)) return node;
      node = node.parentElement;
    }
    return null;
  }

  function enhanceSignin(doc, click) {
    const buttons = Array.from(doc.querySelectorAll('button'));
    buttons.forEach(function (btn) {
      const text = (btn.innerText || '').trim();
      if (text.indexOf('Continue with Google') !== -1 || text.indexOf('Continue with Apple') !== -1) {
        click(btn, () => {
          showToast('Signed in with sample account');
          setTimeout(() => go('today'), 260);
        });
      }
    });

    const form = doc.getElementById('signin-form');
    if (form) {
      form.addEventListener('submit', function () {
        showToast('Signing in • preparing your sample workspace');
        setTimeout(() => go('today'), 1150);
      });
    }

    Array.from(doc.querySelectorAll('a')).forEach(function (a) {
      if ((a.innerText || '').toLowerCase().indexOf('create an account') !== -1) {
        click(a, () => go('workspace-setup'));
      } else if ((a.innerText || '').toLowerCase().indexOf('privacy') !== -1 || (a.innerText || '').toLowerCase().indexOf('terms') !== -1) {
        click(a, () => showToast('Opens the legal page in the real app'));
      }
    });

    const forgot = buttons.find(btn => (btn.innerText || '').trim() === 'Forgot?');
    if (forgot) click(forgot, () => showToast('Password reset link sent'));
  }

  function enhanceWorkspaceSetup(doc, click) {
    const buttons = Array.from(doc.querySelectorAll('button'));
    buttons.forEach(function (btn) {
      const text = (btn.innerText || '').trim().toLowerCase();
      if (text.indexOf('complete setup') !== -1) {
        click(btn, () => {
          showToast('Workspace ready • sample content kept');
          go('today');
        });
      }
      if (text.indexOf("configure this later") !== -1) {
        click(btn, () => go('today'));
      }
    });
  }

  function enhanceToday(doc, click) {
    // Timeline cards → Task Focus
    Array.from(doc.querySelectorAll('main h3')).forEach(function (title) {
      const card = cardForTitle(title, 'div[class*="rounded-[26px]"]') || cardForTitle(title, 'div[class*="rounded-2xl"]');
      if (!card) return;
      card.classList.add('tickit-tap');
      click(card, (event) => {
        if (event.target.closest('button')) return;
        go('task-focus');
      });
    });

    // The "Mark Done" action lives on the urgent focus card.
    Array.from(doc.querySelectorAll('button')).forEach(function (btn) {
      if ((btn.innerText || '').indexOf('Mark Done') !== -1) {
        btn.addEventListener('click', function () {
          showToast('Task marked done • synced to all views');
        });
      }
    });
  }

  function enhanceTimeline(doc, click) {
    Array.from(doc.querySelectorAll('main h2, main h3')).forEach(function (title) {
      const card = cardForTitle(title, 'div[class*="rounded-lg"]') || cardForTitle(title, 'div[class*="rounded-2xl"]');
      if (!card) return;
      card.classList.add('tickit-tap');
      click(card, (event) => {
        if (event.target.closest('button')) return;
        go('task-focus');
      });
    });
  }

  function enhanceTray(doc, buttons, click) {
    const snooze = buttons.find(btn => (btn.innerText || '').indexOf('Snooze') !== -1);
    if (snooze) {
      snooze.removeAttribute('onclick');
      const icon = snooze.querySelector('.material-symbols-outlined');
      if (icon) icon.textContent = 'edit';
      Array.from(snooze.childNodes).forEach(function (node) {
        if (node.nodeType === 3 && node.textContent.indexOf('Snooze') !== -1) {
          node.textContent = node.textContent.replace('Snooze', 'Edit');
        }
      });
      click(snooze, () => go('task-focus'));
    }

    const accept = buttons.find(btn => (btn.innerText || '').indexOf('Accept') !== -1);
    if (accept) {
      accept.addEventListener('click', function () {
        showToast('Accepted • moved to Today');
      });
    }

    const ask = buttons.find(btn => (btn.getAttribute('aria-label') || '').indexOf('Ask for details') !== -1);
    if (ask) click(ask, () => go('chat'));

    const approve = buttons.find(btn => (btn.innerText || '').indexOf('Approve & Publish') !== -1);
    if (approve) {
      approve.addEventListener('click', function () {
        showToast('Approved • published to Ops B');
      });
    }

    const requestChanges = buttons.find(btn => (btn.innerText || '').indexOf('Request Changes') !== -1);
    if (requestChanges) click(requestChanges, () => go('note-editor'));

    const diff = buttons.find(btn => (btn.innerText || '').indexOf('View Detailed Diff') !== -1);
    if (diff) click(diff, () => go('rules'));

    const preview = buttons.find(btn => (btn.getAttribute('aria-label') || '').indexOf('Preview document') !== -1);
    if (preview) click(preview, () => go('note-editor'));

    const traySettings = buttons.find(btn => (btn.getAttribute('aria-label') || '').indexOf('Tray Settings') !== -1);
    if (traySettings) click(traySettings, () => go('settings'));
  }

  function enhanceBoards(doc, buttons, click) {
    const newCard = buttons.find(btn => (btn.innerText || '').indexOf('New Card') !== -1);
    if (newCard) click(newCard, () => openOverlay('quick-add', 'boards'));

    buttons.forEach(function (btn) {
      if ((btn.innerText || '').trim() === 'Add') click(btn, () => openOverlay('quick-add', 'boards'));
    });

    const expandNote = buttons.find(btn => (btn.innerText || '').indexOf('Expand Note') !== -1);
    if (expandNote) click(expandNote, () => go('note-editor'));

    const filter = buttons.find(btn => (btn.innerText || '').indexOf('Filter') !== -1);
    if (filter) click(filter, () => showToast('Filter panel opened'));

    Array.from(doc.querySelectorAll('h4')).forEach(function (title) {
      const card = cardForTitle(title, 'div[class*="rounded-2xl"]');
      if (!card) return;
      card.classList.add('tickit-tap');
      click(card, (event) => {
        if (event.target.closest('button')) return;
        go('task-focus');
      });
    });
  }

  function enhanceTaskFocus(doc, buttons, click) {
    const start = buttons.find(btn => (btn.innerText || '').indexOf('Start Focus Session') !== -1);
    if (start) {
      start.addEventListener('click', function () {
        showToast('Focus session started • timer running');
      });
    }

    const bottomTimer = buttons.find(btn => (btn.innerText || '').trim() === 'timer');
    if (bottomTimer) click(bottomTimer, () => showToast('Focus timer is already running'));
  }

  function enhanceMe(doc, buttons, click) {
    buttons.forEach(function (btn) {
      const text = (btn.innerText || '').trim();
      if (text.indexOf('Offline Sync') !== -1 || text.indexOf('Privacy & Zero-Knowledge') !== -1 || text.indexOf('App Preferences') !== -1) {
        click(btn, () => go('settings'));
      }
      if (text.indexOf('Export Personal Archive') !== -1) {
        click(btn, () => showToast('Export queued • you will get a download link'));
      }
      if (text.indexOf('Log Out') !== -1) {
        click(btn, () => go('splash'));
      }
      if (text === 'add' || btn.getAttribute('aria-label') === 'Add workspace') {
        click(btn, () => openOverlay('workspace-switcher', 'me'));
      }
    });
  }

  /* ---------------- parent UI events ---------------- */
  links.forEach(function (link) {
    link.addEventListener('click', function () {
      go(link.dataset.screen);
    });
  });

  document.addEventListener('click', function (event) {
    const closeEl = event.target.closest('[data-close-sheet]');
    const navEl = event.target.closest('[data-nav]');
    const toastEl = event.target.closest('[data-toast]');
    const workspaceEl = event.target.closest('[data-workspace]');
    const chipEl = event.target.closest('[data-chip]');
    const toggleEl = event.target.closest('[data-toggle]');
    const threadEl = event.target.closest('[data-open-thread]');
    const ruleToggleEl = event.target.closest('[data-rule-toggle]');

    if (threadEl) {
      const thread = document.getElementById('thread-sheet');
      if (thread) {
        thread.classList.add('thread-focus');
        thread.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    if (ruleToggleEl) {
      const card = ruleToggleEl.closest('.rule-card');
      const pills = card ? Array.from(card.querySelectorAll('.rule-top .pill')) : [];
      const pill = pills[pills.length - 1] || null;
      const paused = ruleToggleEl.dataset.paused === '1';
      ruleToggleEl.dataset.paused = paused ? '0' : '1';
      ruleToggleEl.textContent = paused ? 'Pause rule' : 'Resume rule';
      if (pill) {
        pill.textContent = paused ? 'Enabled' : 'Paused';
        pill.classList.toggle('green', paused);
        pill.classList.toggle('gray', !paused);
      }
      showToast(paused ? 'Rule resumed • guardrails still on' : 'Rule paused • run history preserved');
      return;
    }

    if (toggleEl) {
      const on = toggleEl.classList.toggle('on');
      showToast(on ? 'Preference on • changes sync when online' : 'Preference off • saved locally');
      return;
    }

    if (chipEl) {
      chipEl.classList.toggle('active');
      return;
    }

    if (workspaceEl) {
      const rows = document.querySelectorAll('[data-workspace]');
      rows.forEach(row => {
        row.classList.toggle('active', row === workspaceEl);
        const check = row.querySelector('.space-check');
        if (check) check.textContent = row === workspaceEl ? 'check_circle' : 'radio_button_unchecked';
      });
      showToast('Switched to ' + workspaceEl.dataset.workspace);
      setTimeout(closeOverlay, 220);
      return;
    }

    if (toastEl && toastEl.dataset.toast) showToast(toastEl.dataset.toast);

    if (closeEl) {
      closeOverlay();
      return;
    }

    if (navEl) {
      go(navEl.dataset.nav);
    }
  });

  /* ---------------- search sheet ---------------- */
  const searchField = document.getElementById('search-field');
  const searchRows = Array.from(document.querySelectorAll('#search-results .search-result'));
  const searchEmpty = document.getElementById('search-empty');
  const searchChips = Array.from(document.querySelectorAll('[data-search-filter]'));
  let searchKind = 'all';

  function applySearch() {
    const term = ((searchField && searchField.value) || '').trim().toLowerCase();
    let shown = 0;
    searchRows.forEach(function (row) {
      const kindOk = searchKind === 'all' || row.dataset.searchKind === searchKind;
      const text = ((row.dataset.searchText || '') + ' ' + (row.innerText || '')).toLowerCase();
      const show = kindOk && (!term || text.indexOf(term) !== -1);
      row.classList.toggle('hidden', !show);
      if (show) shown += 1;
    });
    if (searchEmpty) searchEmpty.classList.toggle('hidden', shown > 0);
  }

  if (searchField) {
    searchField.addEventListener('input', applySearch);
    searchField.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        const first = searchRows.find(row => !row.classList.contains('hidden'));
        if (first) first.click();
      }
      if (event.key === 'Escape') closeOverlay();
    });
  }

  searchChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      searchKind = chip.dataset.searchFilter;
      searchChips.forEach(c => c.classList.toggle('active', c === chip));
      applySearch();
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && activeOverlay) closeOverlay();
  });

  /* ---------------- channel tabs ---------------- */
  const chatTabs = Array.from(document.querySelectorAll('[data-chat-tab]'));
  const chatPanels = Array.from(document.querySelectorAll('[data-chat-panel]'));
  const threadCard = document.getElementById('thread-sheet');

  chatTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      const target = tab.dataset.chatTab;
      chatTabs.forEach(t => t.classList.toggle('active', t === tab));
      chatPanels.forEach(panel => panel.classList.toggle('hidden', panel.dataset.chatPanel !== target));

      if (threadCard) threadCard.classList.toggle('thread-focus', target === 'threads');

      if (target === 'threads') {
        if (threadCard) threadCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        showToast('Showing focused threads');
        return;
      }

      const scroller = tab.closest('.custom-body');
      if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
      showToast('Viewing #' + target);
    });
  });

  document.getElementById('state-offline').addEventListener('click', function () {
    const hidden = syncBadge.classList.toggle('hidden');
    showToast(hidden ? 'Back online • everything synced' : 'Offline mode • changes saved on this device');
  });

  document.getElementById('state-conflict').addEventListener('click', function () {
    showToast('Conflict detected • review needed');
    openOverlay('conflict', 'settings');
  });

  document.getElementById('toolbar-toggle').addEventListener('click', function () {
    toolbar.classList.add('hidden');
    toolbarShow.classList.remove('hidden');
  });

  toolbarShow.addEventListener('click', function () {
    toolbar.classList.remove('hidden');
    toolbarShow.classList.add('hidden');
  });

  window.addEventListener('hashchange', function () {
    const id = (window.location.hash || '#splash').slice(1);
    if (id && id !== (activeOverlay || currentBase)) go(id, { hash: false });
  });

  window.Tickit = { go, showToast, closeOverlay };

  const initial = (window.location.hash || '#splash').replace('#', '');
  go(initial, { hash: false });
})();
