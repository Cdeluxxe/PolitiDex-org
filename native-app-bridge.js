/* Native app bridge for PolitiDex iOS & Android wrappers (Capacitor).
 * Inert in regular web browsers and PWAs — activates only inside the native shell.
 * Handles: status bar, splash screen, Android hardware back button, deep links,
 * offline banner, push notification token registration, and external-browser
 * redirect for paid membership (no in-app purchases). */
(function (w) {
  'use strict';
  if (w.__pdxNative) return;

  function cap() { return w.Capacitor || null; }
  function isNative() {
    var c = cap();
    return !!(c && typeof c.isNativePlatform === 'function' && c.isNativePlatform());
  }
  function platform() {
    var c = cap();
    return c && typeof c.getPlatform === 'function' ? c.getPlatform() : 'web';
  }
  function plugin(name) {
    var c = cap();
    return c && c.Plugins && c.Plugins[name] ? c.Plugins[name] : null;
  }

  function openExternal(url) {
    if (!url || typeof url !== 'string') return Promise.resolve(false);
    var browser = plugin('Browser');
    if (browser && typeof browser.open === 'function') {
      return browser.open({ url: url, presentationStyle: 'popover' }).then(
        function () { return true; },
        function () { w.open(url, '_blank', 'noopener,noreferrer'); return false; }
      );
    }
    w.open(url, '_blank', 'noopener,noreferrer');
    return Promise.resolve(true);
  }

  // Open paid membership / checkout on the website in the system browser (no IAP).
  function openWebsiteMembership(targetUrl) {
    var dest = (typeof targetUrl === 'string' && /^https:\/\//.test(targetUrl))
      ? targetUrl
      : 'https://politidex.fyi/me';
    return openExternal(dest);
  }

  var _pushToken = null;
  var _pushRegistered = false;

  function getAuthToken() {
    try {
      var auth = w.firebase && typeof w.firebase.auth === 'function' ? w.firebase.auth() : null;
      var user = auth && auth.currentUser ? auth.currentUser : null;
      if (user && typeof user.getIdToken === 'function') {
        return user.getIdToken().catch(function () { return null; });
      }
    } catch (e) {}
    return Promise.resolve(null);
  }

  function sendTokenToServer(token, topics) {
    if (!token) return Promise.resolve(false);
    return getAuthToken().then(function (idToken) {
      var headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
      if (idToken) headers['Authorization'] = 'Bearer ' + idToken;
      return fetch('/api/push/register', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          platform: platform(),
          token: token,
          topics: Array.isArray(topics) && topics.length ? topics : ['ledger_updates', 'followed_politicians'],
          appVersion: '1.0.0'
        })
      }).then(function (r) { return r.ok; }).catch(function () { return false; });
    });
  }

  function requestPushPermission(topics) {
    var push = plugin('PushNotifications');
    if (!isNative() || !push) return Promise.resolve({ granted: false, reason: 'unavailable' });
    return push.checkPermissions().then(function (status) {
      if (status && status.receive === 'granted') return status;
      return push.requestPermissions();
    }).then(function (status) {
      if (!status || status.receive !== 'granted') {
        return { granted: false, reason: 'denied' };
      }
      return push.register().then(function () {
        if (_pushToken) sendTokenToServer(_pushToken, topics);
        return { granted: true };
      });
    }).catch(function () { return { granted: false, reason: 'error' }; });
  }

  function normalizeDeepLinkPath(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    try {
      // Handle custom scheme: politidex://p/mike_lee -> /p/mike_lee
      if (rawUrl.indexOf('politidex://') === 0) {
        var rest = rawUrl.slice('politidex://'.length);
        return '/' + rest.replace(/^\/+/, '');
      }
      var u = new URL(rawUrl);
      if (u.hostname === 'politidex.fyi' || u.hostname === 'www.politidex.fyi' || /\.netlify\.app$/.test(u.hostname)) {
        return (u.pathname || '/') + (u.search || '') + (u.hash || '');
      }
    } catch (e) {}
    return null;
  }

  var api = {
    isNative: isNative,
    platform: platform,
    openExternal: openExternal,
    openWebsiteMembership: openWebsiteMembership,
    requestPushPermission: requestPushPermission,
    syncPushToken: function (topics) { return _pushToken ? sendTokenToServer(_pushToken, topics) : Promise.resolve(false); },
    normalizeDeepLinkPath: normalizeDeepLinkPath
  };
  w.__pdxNative = api;

  if (!isNative()) return;

  // Mark document for any native-specific CSS polish (safe areas, etc.)
  try {
    document.documentElement.classList.add('pdx-native-app');
    document.documentElement.setAttribute('data-pdx-platform', platform());
  } catch (e) {}

  // Status bar & splash screen
  var statusBar = plugin('StatusBar');
  if (statusBar) {
    try {
      if (typeof statusBar.setBackgroundColor === 'function') statusBar.setBackgroundColor({ color: '#0a0f1e' });
      if (typeof statusBar.setStyle === 'function') statusBar.setStyle({ style: 'DARK' });
    } catch (e) {}
  }
  var splash = plugin('SplashScreen');
  if (splash && typeof splash.hide === 'function') {
    if (document.readyState === 'complete') splash.hide().catch(function () {});
    else w.addEventListener('load', function () { splash.hide().catch(function () {}); }, { once: true });
  }

  // Deep links & Android hardware back button
  var app = plugin('App');
  if (app && typeof app.addListener === 'function') {
    app.addListener('appUrlOpen', function (data) {
      var target = normalizeDeepLinkPath(data && data.url);
      if (target && target !== (w.location.pathname + w.location.search + w.location.hash)) {
        w.location.assign(target);
      }
    });
    app.addListener('backButton', function (info) {
      var atRoot = w.location.pathname === '/' || w.location.pathname === '/index.html';
      if (info && info.canGoBack && !atRoot) {
        w.history.back();
      } else if (typeof app.minimizeApp === 'function') {
        app.minimizeApp();
      } else if (typeof app.exitApp === 'function') {
        app.exitApp();
      }
    });
  }

  // Push notification listeners
  var push = plugin('PushNotifications');
  if (push && typeof push.addListener === 'function' && !_pushRegistered) {
    _pushRegistered = true;
    push.addListener('registration', function (tokenObj) {
      _pushToken = tokenObj && tokenObj.value ? String(tokenObj.value) : null;
      if (_pushToken) sendTokenToServer(_pushToken);
    });
    push.addListener('pushNotificationActionPerformed', function (action) {
      var data = action && action.notification && action.notification.data ? action.notification.data : null;
      var target = normalizeDeepLinkPath(data && (data.url || data.path));
      if (target) w.location.assign(target);
    });
    // Auto-register if permission was already granted previously
    if (typeof push.checkPermissions === 'function') {
      push.checkPermissions().then(function (st) {
        if (st && st.receive === 'granted') push.register().catch(function () {});
      }).catch(function () {});
    }
  }

  // Offline banner
  var offlineBar = null;
  function setOfflineUi(isOffline) {
    if (!isOffline) {
      if (offlineBar && offlineBar.parentNode) offlineBar.parentNode.removeChild(offlineBar);
      offlineBar = null;
      return;
    }
    if (offlineBar) return;
    offlineBar = document.createElement('div');
    offlineBar.id = 'pdx-native-offline';
    offlineBar.setAttribute('role', 'status');
    offlineBar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:max(16px,env(safe-area-inset-bottom));z-index:2147483647;background:#111827;color:#f8fafc;border:1px solid #334155;border-radius:12px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;font:500 14px/1.35 system-ui,-apple-system,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45)';
    offlineBar.innerHTML = '<span>You\u2019re offline. Reconnect to load live PolitiDex records.</span><button type="button" style="background:#f59e0b;color:#0a0f1e;border:0;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer">Retry</button>';
    var btn = offlineBar.querySelector('button');
    if (btn) btn.addEventListener('click', function () { w.location.reload(); });
    (document.body || document.documentElement).appendChild(offlineBar);
  }

  var net = plugin('Network');
  if (net && typeof net.addListener === 'function') {
    net.getStatus().then(function (s) { setOfflineUi(s && s.connected === false); }).catch(function () {});
    net.addListener('networkStatusChange', function (s) { setOfflineUi(s && s.connected === false); });
  } else {
    w.addEventListener('offline', function () { setOfflineUi(true); });
    w.addEventListener('online', function () { setOfflineUi(false); });
  }
})(window);
