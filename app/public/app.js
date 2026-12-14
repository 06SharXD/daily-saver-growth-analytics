(() => {
  const STORAGE_KEY_ID = 'daily_saver_anon_id';
  const STORAGE_KEY_QUEUE = 'daily_saver_offline_queue';
  const STORAGE_KEY_TOKEN = 'daily_saver_mixpanel_token';

  const NOTIFICATION_COPY = {
    control: 'Daily Saver reminder: log your virtual savings today.',
    streak_reminder: 'Don’t break your streak! Save ₹50+ virtually today to keep your flame alive.',
    small_reward_nudge: 'You’re 1 virtual deposit away from a 7-day habit badge. Tap to save!',
    social_proof: '74% of Daily Saver pilot users saved before 9 PM today. Join them!',
  };

  let state = {
    user: null,
    mixpanelReady: false,
    simulatedOffline: false,
    simulatedDate: new Date().toISOString().slice(0, 10),
    activeNotifId: null,
  };

  const el = (id) => document.getElementById(id);

  function generateEventId() {
    if (window.crypto && crypto.randomUUID) {
      return `evt_${crypto.randomUUID()}`;
    }
    return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function initMixpanel(token) {
    if (!token || !window.mixpanel) return;
    try {
      window.mixpanel.init(token, { track_pageview: false, persistence: 'localStorage' });
      state.mixpanelReady = true;
      el('mixpanelStatus').textContent = 'Mixpanel: Connected';
      el('mixpanelStatus').classList.add('online');
      if (state.user) {
        window.mixpanel.identify(state.user.anon_id);
        window.mixpanel.people.set({ experiment_arm: state.user.experiment_arm });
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
      app_version: '1.0.0',
      is_offline_queued: false,
      properties: {
        experiment_arm: state.user.experiment_arm,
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
    const cfgRes = await fetch('/api/config');
    const cfg = await cfgRes.json();
    const savedToken = localStorage.getItem(STORAGE_KEY_TOKEN) || cfg.mixpanelToken;
    if (savedToken) initMixpanel(savedToken);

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

  el('btnSignup').addEventListener('click', async () => {
    const goal = Number(el('goalInput').value) || 100;
    const res = await fetch('/api/users/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ daily_goal_virtual: goal }),
    });
    const data = await res.json();
    state.user = data.user;
    localStorage.setItem(STORAGE_KEY_ID, state.user.anon_id);
    if (state.mixpanelReady && window.mixpanel) {
      window.mixpanel.identify(state.user.anon_id);
    }
    renderUser();
    await trackEvent('app_open', { returning_user: false });
    await trackEvent('signup', { daily_goal_virtual: goal });
  });

  document.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      el('customAmount').value = btn.dataset.amt;
    });
  });

  el('btnDeposit').addEventListener('click', async () => {
    const amount = Number(el('customAmount').value);
    if (!amount || amount <= 0) return;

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
    if (!res.ok) return alert(data.error || 'Deposit failed');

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
  });

  el('btnWithdraw').addEventListener('click', async () => {
    const amount = Number(el('customAmount').value);
    if (!amount || amount <= 0) return;

    const res = await fetch(`/api/users/${state.user.anon_id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'withdraw', amount_virtual: amount }),
    });
    const data = await res.json();
    if (!res.ok) return alert(data.error || 'Insufficient virtual balance');

    state.user = data.user;
    renderUser();
    await trackEvent('withdraw_virtual', {
      amount_virtual: amount,
      remaining_balance: state.user.balance_virtual,
    });
  });

  el('btnTriggerNotif').addEventListener('click', async () => {
    if (!state.user.notifications_enabled) {
      return alert('User has opted out of notifications.');
    }
    const arm = state.user.experiment_arm;
    state.activeNotifId = `notif_${Date.now()}`;
    el('notifVariantTag').textContent = `Experiment Arm: ${arm}`;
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
  });

  el('simulateOfflineToggle').addEventListener('change', async (e) => {
    state.simulatedOffline = e.target.checked;
    updateNetworkChip();
    if (!state.simulatedOffline) {
      await flushOfflineQueue();
    }
  });

  el('btnRefreshEvents').addEventListener('click', refreshTelemetry);
  el('btnSettings').addEventListener('click', () => el('settingsModal').classList.remove('hidden'));
  el('btnCloseModal').addEventListener('click', () => el('settingsModal').classList.add('hidden'));
  el('btnSaveToken').addEventListener('click', () => {
    const token = el('mixpanelTokenInput').value.trim();
    if (token) {
      localStorage.setItem(STORAGE_KEY_TOKEN, token);
      initMixpanel(token);
    }
    el('settingsModal').classList.add('hidden');
  });

  window.addEventListener('online', () => {
    updateNetworkChip();
    flushOfflineQueue();
  });
  window.addEventListener('offline', updateNetworkChip);

  initApp();
})();
