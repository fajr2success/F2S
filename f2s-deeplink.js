/* F2S notification deep links.
   Notification links look like  #/feed?open=telitask  and are opened inside the app:
     telitask            -> Feed > TeliTask
     updates             -> Feed > Updates
     board-t5-daily      -> Board > T5 > Daily
     board-star          -> Board > F2S Star
     board-fcb           -> Board > FCB Star
     wallet              -> Profile > FCB Wallet
     chat:<groupId>      -> Groups > that group's chat
   Works in the PWA (service worker opens the link) and in the APK (push tap sets the hash). */
(function () {
  if (window.__f2sDeepLink) return;
  window.__f2sDeepLink = true;

  function q(sel) { return document.querySelector(sel); }
  function wait(fn, ms, tries) {
    return new Promise(function (resolve) {
      var n = 0;
      (function tick() {
        var v = null;
        try { v = fn(); } catch (e) {}
        if (v || n++ >= tries) return resolve(v || null);
        setTimeout(tick, ms);
      })();
    });
  }
  function nav(dest) {
    var b = q('#f2sGlobalNav button[data-dest="' + dest + '"]') || q('button[data-dest="' + dest + '"]');
    if (b) { b.click(); return true; }
    return false;
  }
  function click(sel) {
    return wait(function () { return q(sel); }, 250, 40).then(function (el) {
      if (el) el.click();
      return !!el;
    });
  }

  var running = false;
  function run(spec) {
    if (!spec || running) return;
    running = true;
    var done = function () { running = false; };
    try {
      if (spec === 'telitask') {
        nav('feed');
        click('[data-feed-filter="telitask"]').then(done, done);
      } else if (spec === 'updates') {
        nav('feed');
        click('[data-feed-filter="updates"]').then(done, done);
      } else if (spec === 'board-t5-daily') {
        nav('leaderboard');
        click('[data-board-tab="t5"]').then(function () { return click('[data-t5-view="daily"]'); }).then(done, done);
      } else if (spec === 'board-star') {
        nav('leaderboard');
        click('[data-board-tab="star"]').then(done, done);
      } else if (spec === 'board-fcb') {
        nav('leaderboard');
        click('[data-board-tab="fcb"]').then(done, done);
      } else if (spec === 'wallet') {
        nav('profile');
        wait(function () { return q('.f2s-profile-fcb-wallet'); }, 300, 50).then(function (el) {
          if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }).then(done, done);
      } else if (spec.indexOf('chat:') === 0) {
        var gid = spec.slice(5).replace(/"/g, '');
        nav('groups');
        click('[data-eg-chat="' + gid + '"]').then(done, done);
      } else {
        done();
      }
    } catch (e) { done(); }
  }

  function pending() {
    var h = location.hash || '';
    var i = h.indexOf('?');
    if (i < 0) return null;
    var v = null;
    try { v = new URLSearchParams(h.slice(i + 1)).get('open'); } catch (e) {}
    return v;
  }
  function consume() {
    var spec = pending();
    if (!spec) return;
    try { history.replaceState(history.state, '', location.pathname + location.search + location.hash.replace(/\?.*$/, '')); } catch (e) {}
    /* wait until the app shell is ready, then open the target */
    wait(function () { return q('#f2sGlobalNav'); }, 300, 80).then(function (ok) {
      if (ok) setTimeout(function () { run(spec); }, 400);
    });
  }

  window.addEventListener('hashchange', consume);
  if (document.readyState === 'complete') consume();
  else window.addEventListener('load', consume);
  window.f2sOpenLink = function (url) {
    try {
      var h = String(url || '').split('#')[1];
      if (h) location.hash = '#' + h;
    } catch (e) {}
  };
})();
