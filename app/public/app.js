(() => {
  const STORAGE_KEY_ID = 'daily_saver_anon_id';
  const STORAGE_KEY_QUEUE = 'daily_saver_offline_queue';
  const STORAGE_KEY_TOKEN = 'daily_saver_mixpanel_token';
  const STORAGE_KEY_TEST = 'daily_saver_is_test';

  const NOTIFICATION_COPY = {
    control: 'Daily Saver reminder: log your virtual savings today.',
    streak_reminder: 'Don’t break your streak! Save ₹50+ virtually today to keep your flame alive.',
    small_reward_nudge: 'You’re 1 virtual deposit away from a 5-day habit badge. Tap to save!',
    social_proof: 'Other pilot members are logging their daily save today. Join them!',
  };

  let state = {
    user: null,
    mixpanelReady: false,
    simulatedOffline: false,
    simulatedDate: new Date().toISOString().slice(0, 10),
    activeNotifId: null,
    devMode: new URLSearchParams(window.location.search).get('dev') === '1',
    isTestSession: localStorage.getItem(STORAGE_KEY_TEST) === '1',
    selectedRating: 5,
  };

  const el = (id) => document.getElementById(id);

  function showToast(msg, isError = false) {
    const container = el('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast${isError ? ' error' : ''}`;
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  }

  function generateEventId() {
    if (window.crypto && crypto.randomUUID) {
      return `evt_${crypto.randomUUID()}`;
    }
    return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function applyDevVisibility() {
    document.querySelectorAll('.dev-only').forEach((node) => {
      node.classList.toggle('hidden', !state.devMode);
    });
    el('btnToggleDev').textContent = state.devMode ? 'Hide QA' : 'QA / Dev';
  }

  function initMixpanel(token, apiHost) {
    if (!token || !window.mixpanel) return;
    try {
      const cfg = { track_pageview: false, persistence: 'localStorage' };
      if (apiHost) cfg.api_host = apiHost;
      window.mixpanel.init(token, cfg);
      state.mixpanelReady = true;
      window.mixpanel.register({ is_test: state.isTestSession });
      el('mixpanelStatus').textContent = 'Mixpanel: Connected';
      el('mixpanelStatus').classList.add('online');
      if (state.user) {
        window.mixpanel.identify(state.user.anon_id);
        window.mixpanel.people.set({
          experiment_arm: state.user.experiment_arm,
          is_test: state.isTestSession,
        });
      }
    } catch (err) {
      console.warn('Mixpanel init failed:', err);
    }
  }

  function getOfflineQueue() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY_QUEUE) || '[]');
    } catch {
      return [];
    }
  }

  function saveOfflineQueue(queue) {
    localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(queue));
  }

  async function flushOfflineQueue() {
    if (state.simulatedOffline || !navigator.onLine) return;
    const queue = getOfflineQueue();
    if (!queue.length) return;

    const remaining = [];
    for (const payload of queue) {
      try {
        const res = await fetch('/api/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) remaining.push(payload);
      } catch {
        remaining.push(payload);
      }
    }
    saveOfflineQueue(remaining);
    updateNetworkChip();
    if (remaining.length < queue.length) {
      await refreshTelemetry();
    }
  }

  async function trackEvent(eventName, properties = {}) {
    if (!state.user) return;
    const payload = {
      event_id: generateEventId(),
      anon_id: state.user.anon_id,
      event_name: eventName,
      timestamp_utc: new Date().toISOString(),
      tz_offset_minutes: -new Date().getTimezoneOffset(),
      platform: 'web',
      app_version: '1.1.0',
      is_offline_queued: false,
      is_test: state.isTestSession,
      properties: {
        experiment_arm: state.user.experiment_arm,
        is_test: state.isTestSession,
        ...properties,
      },
    };

    if (state.mixpanelReady && window.mixpanel) {
      window.mixpanel.track(eventName, {
        event_id: payload.event_id,
        ...payload.properties,
      });
    }

    if (state.simulatedOffline || !navigator.onLine) {
      const queue = getOfflineQueue();
      queue.push({ ...payload, is_offline_queued: true });
      saveOfflineQueue(queue);
      updateNetworkChip();
      return;
    }

    try {
      await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      await refreshTelemetry();
    } catch {
      const queue = getOfflineQueue();
      queue.push({ ...payload, is_offline_queued: true });
      saveOfflineQueue(queue);
      updateNetworkChip();
    }
  }

  function updateNetworkChip() {
    const chip = el('networkStatus');
    const qLen = getOfflineQueue().length;
    if (state.simulatedOffline || !navigator.onLine) {
      chip.textContent = `Offline (${qLen} queued)`;
      chip.className = 'status-chip offline';
    } else {
      chip.textContent = qLen > 0 ? `Online (${qLen} flushing)` : 'Online';
      chip.className = 'status-chip online';
    }
  }

  function renderUser() {
    if (!state.user) return;
    el('signupCard').classList.add('hidden');
    el('appDashboard').classList.remove('hidden');

    el('balanceDisplay').textContent = `₹${state.user.balance_virtual.toLocaleString('en-IN')}`;
    el('streakCount').textContent = state.user.current_streak;
    el('goalDisplay').textContent = `₹${state.user.daily_goal_virtual}`;
    el('longestStreakDisplay').textContent = `${state.user.longest_streak} days`;
    el('anonIdDisplay').textContent = state.user.anon_id;
    el('armDisplay').textContent = state.user.experiment_arm;
    el('simDateDisplay').textContent = state.simulatedDate;
    el('notifOptInToggle').checked = Boolean(state.user.notifications_enabled);

    const pct = Math.min(100, Math.round((state.user.balance_virtual / state.user.daily_goal_virtual) * 100));
    el('goalProgressFill').style.width = `${pct}%`;
  }

  async function refreshTelemetry() {
    if (!state.devMode) return;
    try {
      const res = await fetch('/api/events?limit=25');
      const data = await res.json();
      const tbody = el('eventTableBody');
      tbody.innerHTML = (data.events || [])
        .map((row) => `
          <tr>
            <td><code>${row.event_name}</code></td>
            <td>${row.timestamp_utc}</td>
            <td>${row.is_offline_queued ? 'Yes' : 'No'}</td>
            <td>${row.is_test ? 'Yes' : 'No'}</td>
            <td><code>${row.properties_json}</code></td>
          </tr>
        `)
        .join('');

      const countsGrid = el('eventCountsGrid');
      countsGrid.innerHTML = (data.counts || [])
        .map((c) => `<div class="mini-stat"><span>${c.event_name}</span><strong>${c.count}</strong></div>`)
        .join('');
    } catch (err) {
      console.warn('Telemetry refresh failed', err);
    }
  }

  async function initApp() {
    applyDevVisibility();
    el('testSessionToggle').checked = state.isTestSession;

    const cfgRes = await fetch('/api/config');
    const cfg = await cfgRes.json();
    const savedToken = localStorage.getItem(STORAGE_KEY_TOKEN) || cfg.mixpanelToken;
    if (savedToken) initMixpanel(savedToken, cfg.mixpanelApiHost);

    const existingAnon = localStorage.getItem(STORAGE_KEY_ID);
    if (existingAnon) {
      const res = await fetch('/api/users/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anon_id: existingAnon }),
      });
      const data = await res.json();
      state.user = data.user;
      renderUser();
      await trackEvent('app_open', { returning_user: true });
      await flushOfflineQueue();
      await refreshTelemetry();
    }
  }

  document.querySelectorAll('.goal-preset').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.goal-preset').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      el('goalInput').value = btn.dataset.goal;
    });
  });

  el('btnSignup').addEventListener('click', async () => {
    if (!el('consentCheckbox').checked) {
      return showToast('Please accept the privacy notice before starting.', true);
    }
    const goal = Number(el('goalInput').value) || 100;
    const res = await fetch('/api/users/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        daily_goal_virtual: goal,
        consent_given: true,
        is_test: state.isTestSession,
      }),
    });
    const data = await res.json();
    state.user = data.user;
    localStorage.setItem(STORAGE_KEY_ID, state.user.anon_id);
    if (state.mixpanelReady && window.mixpanel) {
      window.mixpanel.identify(state.user.anon_id);
      window.mixpanel.people.set({
        experiment_arm: state.user.experiment_arm,
        is_test: state.isTestSession,
      });
    }
    renderUser();
    await trackEvent('app_open', { returning_user: false });
    await trackEvent('signup', { daily_goal_virtual: goal, consent_given: true });
    showToast('Welcome! Your virtual vault is ready.');
  });

  document.querySelectorAll('.amt-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.amt-chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      el('customAmount').value = btn.dataset.amt;
    });
  });

  el('btnDeposit').addEventListener('click', async () => {
    const amount = Number(el('customAmount').value);
    if (!amount || amount <= 0) return showToast('Enter a valid virtual amount.', true);

    const res = await fetch(`/api/users/${state.user.anon_id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'deposit',
        amount_virtual: amount,
        simulated_date: state.simulatedDate,
      }),
    });
    const data = await res.json();
    if (!res.ok) return showToast(data.error || 'Deposit failed', true);

    state.user = data.user;
    renderUser();

    if (data.is_first_deposit) {
      await trackEvent('first_deposit_virtual', { amount_virtual: amount });
    }
    if (data.streak_event === 'streak_continued') {
      await trackEvent('streak_continued', {
        streak_count: state.user.current_streak,
        amount_virtual: amount,
      });
    } else if (data.streak_event === 'streak_broken') {
      await trackEvent('streak_broken', {
        previous_streak: data.broken_previous_streak,
        reset_to: 1,
      });
      await trackEvent('streak_continued', {
        streak_count: 1,
        amount_virtual: amount,
      });
    }
    showToast(`Saved ₹${amount} virtually! Streak: ${state.user.current_streak}d`);
  });

  el('btnWithdraw').addEventListener('click', async () => {
    const amount = Number(el('customAmount').value);
    if (!amount || amount <= 0) return showToast('Enter a valid amount.', true);

    const res = await fetch(`/api/users/${state.user.anon_id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'withdraw', amount_virtual: amount }),
    });
    const data = await res.json();
    if (!res.ok) return showToast(data.error || 'Insufficient virtual balance', true);

    state.user = data.user;
    renderUser();
    await trackEvent('withdraw_virtual', {
      amount_virtual: amount,
      remaining_balance: state.user.balance_virtual,
    });
    showToast(`Withdrew ₹${amount} virtually.`);
  });

  el('btnTriggerNotif').addEventListener('click', async () => {
    if (!state.user.notifications_enabled) {
      return showToast('User has opted out of notifications.', true);
    }
    const arm = state.user.experiment_arm;
    state.activeNotifId = `notif_${Date.now()}`;
    el('notifVariantTag').textContent = `Arm: ${arm}`;
    el('notifMessage').textContent = NOTIFICATION_COPY[arm] || NOTIFICATION_COPY.control;
    el('notifBanner').classList.remove('hidden');

    await trackEvent('notification_received', {
      variant: arm,
      channel: 'in_app',
      notification_id: state.activeNotifId,
    });
  });

  el('btnNotifClick').addEventListener('click', async () => {
    el('notifBanner').classList.add('hidden');
    await trackEvent('notification_clicked', {
      variant: state.user.experiment_arm,
      channel: 'in_app',
      notification_id: state.activeNotifId,
    });
    showToast('Tap Save Virtual ₹ to log today’s habit!');
  });

  el('btnNotifDismiss').addEventListener('click', () => {
    el('notifBanner').classList.add('hidden');
  });

  el('btnNextDay').addEventListener('click', () => {
    const d = new Date(`${state.simulatedDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    state.simulatedDate = d.toISOString().slice(0, 10);
    renderUser();
  });

  el('btnSkip2Days').addEventListener('click', () => {
    const d = new Date(`${state.simulatedDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 2);
    state.simulatedDate = d.toISOString().slice(0, 10);
    renderUser();
  });

  el('notifOptInToggle').addEventListener('change', async (e) => {
    const res = await fetch(`/api/users/${state.user.anon_id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_notifications',
        notifications_enabled: e.target.checked,
      }),
    });
    const data = await res.json();
    state.user = data.user;
    renderUser();
    showToast(e.target.checked ? 'Reminders enabled.' : 'Reminders turned off.');
  });

  el('simulateOfflineToggle').addEventListener('change', async (e) => {
    state.simulatedOffline = e.target.checked;
    updateNetworkChip();
    if (!state.simulatedOffline) {
      await flushOfflineQueue();
    }
  });

  el('testSessionToggle').addEventListener('change', (e) => {
    state.isTestSession = e.target.checked;
    localStorage.setItem(STORAGE_KEY_TEST, state.isTestSession ? '1' : '0');
    if (state.mixpanelReady && window.mixpanel) {
      window.mixpanel.register({ is_test: state.isTestSession });
    }
    showToast(state.isTestSession ? 'Events tagged as TEST.' : 'Events tagged as REAL.');
  });

  el('btnToggleDev').addEventListener('click', () => {
    state.devMode = !state.devMode;
    applyDevVisibility();
    if (state.devMode) refreshTelemetry();
  });

  el('btnRefreshEvents').addEventListener('click', refreshTelemetry);
  el('btnSettings').addEventListener('click', () => el('settingsModal').classList.remove('hidden'));
  el('btnCloseModal').addEventListener('click', () => el('settingsModal').classList.add('hidden'));
  el('btnSaveToken').addEventListener('click', () => {
    const token = el('mixpanelTokenInput').value.trim();
    if (token) {
      localStorage.setItem(STORAGE_KEY_TOKEN, token);
      initMixpanel(token);
      showToast('Mixpanel token saved.');
    }
    el('settingsModal').classList.add('hidden');
  });

  const openFeedback = () => el('feedbackModal').classList.remove('hidden');
  el('btnOpenFeedback').addEventListener('click', openFeedback);
  el('btnFeedbackCard').addEventListener('click', openFeedback);
  el('btnFooterFeedback').addEventListener('click', openFeedback);
  el('btnCloseFeedback').addEventListener('click', () => el('feedbackModal').classList.add('hidden'));

  document.querySelectorAll('.rate-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.rate-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.selectedRating = Number(btn.dataset.rate);
    });
  });

  el('btnSubmitFeedback').addEventListener('click', async () => {
    const message = el('feedbackText').value.trim();
    if (message.length < 2) return showToast('Please write a short note first.', true);
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        anon_id: state.user ? state.user.anon_id : null,
        rating: state.selectedRating,
        message,
      }),
    });
    if (!res.ok) return showToast('Could not save feedback.', true);
    el('feedbackText').value = '';
    el('feedbackModal').classList.add('hidden');
    showToast('Thanks for your feedback!');
  });

  window.addEventListener('online', () => {
    updateNetworkChip();
    flushOfflineQueue();
  });
  window.addEventListener('offline', updateNetworkChip);

  initApp();
})();
