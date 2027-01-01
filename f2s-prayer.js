/* F2S: prayer times in the Tasks tab (start-end range + alarm per waqt) with a settings sheet. Aladhan monthly calendar, cached offline. */
(function () {
  var NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  var SK = 'f2s_prayer_settings_v1', CK = 'f2s_prayer_cal_v2', TK = 'f2s_prayer_times_v1';
  var CITIES = [['Dhaka', 23.8103, 90.4125], ['Chattogram', 22.3569, 91.7832], ['Rajshahi', 24.3745, 88.6042], ['Khulna', 22.8456, 89.5403], ['Barishal', 22.701, 90.3535], ['Sylhet', 24.8949, 91.8687], ['Rangpur', 25.7439, 89.2752], ['Mymensingh', 24.7471, 90.4203], ['Kishoreganj', 24.426, 90.7766], ['Gazipur', 24.0023, 90.4264], ['Narayanganj', 23.6238, 90.5], ['Cumilla', 23.4607, 91.1809], ["Cox's Bazar", 21.4272, 92.0058], ['Bogura', 24.8465, 89.3773], ['Jashore', 23.1664, 89.2081], ['Dinajpur', 25.6217, 88.6354], ['Tangail', 24.2513, 89.9167], ['Faridpur', 23.607, 89.8429], ['Narsingdi', 23.9193, 90.7176], ['Noakhali', 22.8696, 91.0995], ['Feni', 23.0159, 91.3976], ['Brahmanbaria', 23.9608, 91.1115], ['Pabna', 24.0064, 89.2372], ['Kushtia', 23.9013, 89.1205], ['Netrokona', 24.87, 90.7279]];
  var METHODS = [[1, 'University of Islamic Sciences, Karachi'], [3, 'Muslim World League'], [2, 'ISNA (North America)'], [4, 'Umm al-Qura, Makkah'], [5, 'Egyptian General Authority']];
  var LEADS = [[0, 'At the start of the waqt'], [5, '5 minutes before'], [10, '10 minutes before'], [15, '15 minutes before'], [30, '30 minutes before']];
  var DEF = { city: 'Dhaka', lat: 23.8103, lon: 90.4125, method: 1, school: 1, lead: 0, alarms: {} };
  function z(n) { return n < 10 ? '0' + n : '' + n; }
  function J(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (_) { return d; } }
  function W(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  function settings() {
    var s = J(SK, null);
    if (!s) {
      s = JSON.parse(JSON.stringify(DEF));
      var f = J('f2s_pwa_features_v1', {});
      if (f && f.loc && isFinite(+f.loc.lat) && isFinite(+f.loc.lon)) { s.lat = +f.loc.lat; s.lon = +f.loc.lon; s.city = 'My location'; }
    }
    s.alarms = s.alarms || {}; return s;
  }
  function sig(s) { return [s.lat.toFixed(3), s.lon.toFixed(3), s.method, s.school].join('|'); }
  function mkey(y, m) { return y + '-' + z(m); }
  function dayT(d) {
    var cal = J(CK, {}), s = settings(); if (cal.sig !== sig(s)) return null;
    var arr = (cal.months || {})[mkey(d.getFullYear(), d.getMonth() + 1)]; return arr ? arr[d.getDate() - 1] || null : null;
  }
  function fetchMonth(y, m, done) {
    var s = settings(), cal = J(CK, {});
    if (cal.sig !== sig(s)) cal = { sig: sig(s), months: {} };
    if (cal.months[mkey(y, m)]) return done && done();
    if (!navigator.onLine) return done && done();
    fetch('https://api.aladhan.com/v1/calendar/' + y + '/' + m + '?latitude=' + s.lat + '&longitude=' + s.lon + '&method=' + s.method + '&school=' + s.school)
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.data) return;
        cal.months[mkey(y, m)] = j.data.map(function (x) {
          var t = x.timings, o = {}; NAMES.concat(['Sunrise', 'Sunset', 'Midnight', 'Firstthird', 'Lastthird']).forEach(function (n) { o[n] = String(t[n] || '').slice(0, 5); }); return o;
        });
        W(CK, cal);
      }).catch(function () {}).then(function () { done && done(); });
  }
  function ensure() {
    var d = new Date(), y = d.getFullYear(), m = d.getMonth() + 1;
    fetchMonth(y, m, function () {
      var go = function () { publish(); draw(); schedule(); };
      if (d.getDate() >= 24) { var n = new Date(y, m, 1); fetchMonth(n.getFullYear(), n.getMonth() + 1, go); } else go();
    });
  }
  function publish() {
    var t = dayT(new Date()); if (!t) return;
    var o = { day: y_m_d(new Date()), t: {} }; NAMES.concat(['Sunrise']).forEach(function (n) { o.t[n] = t[n]; }); W(TK, o);
  }
  function y_m_d(d) { return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
  function mins(s) { var a = String(s).split(':'); return (+a[0]) * 60 + (+a[1]); }
  function f12(s) { var m = mins(s), h = Math.floor(m / 60), ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return h + ':' + z(m % 60) + ' ' + ap; }
  function leftTxt(m) { m = Math.max(0, Math.round(m)); var h = Math.floor(m / 60); return (h ? h + 'h ' : '') + (m % 60) + 'm'; }
  function fm(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; return z(Math.floor(m / 60)) + ':' + z(m % 60); }
  function rows() {
    var t = dayT(new Date()); if (!t) return null;
    var tm = dayT(new Date(Date.now() + 864e5)) || t, sr = mins(t.Sunrise), dh = mins(t.Dhuhr), ss = mins(t.Sunset);
    return [
      { n: 'Fajr', s: t.Fajr, e: t.Sunrise, w: 1 },
      { n: 'Sunrise', s: t.Sunrise },
      { n: 'Morning', s: t.Sunrise, e: fm(sr + 20), f: 1 },
      { n: 'Duha', s: fm(sr + 20), e: fm(dh - 10) },
      { n: 'Midday', s: fm(dh - 10), e: t.Dhuhr, f: 1 },
      { n: 'Dhuhr', s: t.Dhuhr, e: t.Asr, w: 1 },
      { n: 'Asr', s: t.Asr, e: fm(ss - 20), w: 1 },
      { n: 'Evening', s: fm(ss - 20), e: t.Sunset, f: 1 },
      { n: 'Sunset', s: t.Sunset },
      { n: 'Maghrib', s: t.Maghrib, e: t.Isha, w: 1 },
      { n: 'Isha', s: t.Isha, e: t.Midnight, w: 1 },
      { n: 'First third', s: t.Firstthird },
      { n: 'Tahajjud', s: t.Lastthird, e: tm.Fajr }
    ];
  }
  function inRange(x, c) { var a = mins(x.s), b = mins(x.e); if (b <= a) b += 1440; if (c >= a && c < b) return b - c; if (c + 1440 >= a && c + 1440 < b) return b - c - 1440; return -1; }
  function status(r, cur) {
    var curR = null, left = 0, i, v;
    for (i = 0; i < r.length; i++) { if (r[i].w && r[i].e) { v = inRange(r[i], cur); if (v >= 0) { curR = r[i]; left = v; break; } } }
    if (!curR) for (i = 0; i < r.length; i++) { if (r[i].e) { v = inRange(r[i], cur); if (v >= 0) { curR = r[i]; left = v; break; } } }
    var nx = null, best = 1e9;
    r.forEach(function (x) { var d = mins(x.s) - cur; if (d <= 0) d += 1440; if (d < best) { best = d; nx = x; } });
    return { cur: curR, left: left, next: nx, nextIn: best };
  }
  function hms(m) { var s = Math.max(0, Math.round(m * 60)), h = Math.floor(s / 3600); return h + ':' + z(Math.floor(s % 3600 / 60)) + ':' + z(s % 60); }
  function ticked(k) { var i = document.querySelector('input[data-checkin="' + k + '"]'); return !!(i && i.checked); }
  function tsig() { return NAMES.map(function (n) { return ticked(n.toLowerCase()) ? 1 : 0; }).join(''); }
  var BELL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  var GEAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  function mount() {
    var tabs = document.querySelector('.f2ss-tabs'), page = document.getElementById('f2sStudySystemPage');
    if (!tabs || !page) return null;
    if (!document.getElementById('f2sPrayerStyle')) {
      var st = document.createElement('style'); st.id = 'f2sPrayerStyle';
      st.textContent = '.f2ss-tabs{grid-template-columns:repeat(6,minmax(0,1fr))!important;gap:3px!important}.f2ss-tab{font-size:9px!important;padding:10px 1px!important}';
      document.head.appendChild(st);
    }
    var btn = tabs.querySelector('[data-study-tab="prayer"]');
    if (!btn) {
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'f2ss-tab'; btn.setAttribute('data-study-tab', 'prayer'); btn.textContent = 'Prayer';
      var tb = tabs.querySelector('[data-study-tab="timer"]'); tabs.insertBefore(btn, tb ? tb.nextSibling : tabs.firstChild);
      btn.addEventListener('click', function () {
        document.querySelectorAll('[data-study-tab]').forEach(function (x) { x.classList.toggle('active', x === btn); });
        document.querySelectorAll('[data-study-panel]').forEach(function (x) { x.classList.toggle('active', x.getAttribute('data-study-panel') === 'prayer'); });
        var di = document.getElementById('f2ssCheckinDate'), td = y_m_d(new Date());
        if (di && di.value !== td) { di.value = td; di.dispatchEvent(new Event('change', { bubbles: true })); }
        draw();
      });
    }
    var panel = page.querySelector('[data-study-panel="prayer"]');
    if (!panel) {
      panel = document.createElement('section'); panel.className = 'f2ss-tab-panel'; panel.setAttribute('data-study-panel', 'prayer');
      panel.innerHTML = '<div class="f2ss-panel" id="f2sPrayerSection" style="padding:0;background:transparent;border:none"></div>';
      var tp = page.querySelector('[data-study-panel="timer"]'); tp.parentNode.insertBefore(panel, tp.nextSibling);
      panel.addEventListener('click', function (e) {
        if (e.target.closest('[data-pr-gear]')) return openSettings();
        var b = e.target.closest('[data-pr-alarm]'); if (b) return toggleAlarm(b.getAttribute('data-pr-alarm'));
        var k = e.target.closest('[data-pr-tick]'); if (k) return tickPrayer(k.getAttribute('data-pr-tick'));
      });
    }
    var old = page.querySelector('[data-study-panel="tasks"] #f2sPrayerSection'); if (old) old.remove();
    return panel.querySelector('#f2sPrayerSection');
  }
  function tickPrayer(k) {
    var di = document.getElementById('f2ssCheckinDate'), td = y_m_d(new Date());
    if (di && di.value !== td) { di.value = td; di.dispatchEvent(new Event('change', { bubbles: true })); }
    var i = document.querySelector('input[data-checkin="' + k + '"]'); if (!i) return;
    i.checked = !i.checked; i.dispatchEvent(new Event('change', { bubbles: true }));
    draw();
  }
  var lastSig = '';
  function topHtml(r) {
    var now = new Date(), cur = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60, v = status(r, cur);
    var c = v.cur, nx = v.next;
    return '<div style="display:flex;justify-content:space-between;align-items:flex-start"><div><div style="color:#8fd9b0;font-size:11px;letter-spacing:.12em;font-weight:600">CURRENT PRAYER</div><div style="color:#fff;font-size:24px;font-weight:700;margin-top:4px">' + (c ? c.n : '—') + '</div></div><div style="text-align:right"><div style="color:#fff;font-size:22px;font-weight:600;font-variant-numeric:tabular-nums">' + (c ? hms(v.left) : '') + '</div><div style="color:#9fcdb3;font-size:12px;margin-top:4px">' + (c && c.e ? f12(c.s) + ' – ' + f12(c.e) : '') + '</div></div></div>' +
      '<div style="height:1px;background:rgba(255,255,255,.14);margin:14px 0"></div><div style="display:flex;justify-content:space-between;align-items:flex-start"><div><div style="color:#8fd9b0;font-size:11px;letter-spacing:.12em;font-weight:600">NEXT EVENT</div><div style="color:#fff;font-size:20px;font-weight:700;margin-top:4px">' + (nx ? (nx.f ? 'Forbidden · ' : '') + nx.n : '') + '</div></div><div style="text-align:right"><div style="color:#fff;font-size:20px;font-weight:600">' + (nx ? leftTxt(v.nextIn) : '') + '</div><div style="color:#9fcdb3;font-size:12px;margin-top:4px">' + (nx ? f12(nx.s) : '') + '</div></div></div>';
  }
  function draw() {
    var box = mount(); if (!box) return;
    var s = settings(), r = rows();
    var gear = '<button type="button" data-pr-gear aria-label="Prayer settings" style="width:40px;height:40px;border-radius:50%;border:1px solid rgba(94,230,168,.3);background:rgba(94,230,168,.08);color:#5ee6a8;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;flex:none">' + GEAR + '</button>';
    var h = '<div style="display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:18px;background:#0c1512;border:1px solid rgba(94,230,168,.2);margin-bottom:10px"><div style="flex:1;min-width:0"><div style="color:#e8f3ee;font-size:15px;font-weight:600">' + s.city + '</div><div style="color:#8fa89c;font-size:11px;letter-spacing:.08em">' + ((Intl.DateTimeFormat().resolvedOptions().timeZone) || '').replace('_', ' ').toUpperCase() + '</div></div>' + gear + '</div>';
    if (!r) { box.innerHTML = h + '<div style="color:#8fa89c;font-size:13px;padding:18px;text-align:center">Prayer times load when you are online.</div>'; return; }
    h += '<div id="f2sPrTop" style="border-radius:20px;background:#14381f;padding:16px;margin-bottom:12px">' + topHtml(r) + '</div>';
    var done = NAMES.filter(function (n) { return ticked(n.toLowerCase()); }).length;
    h += '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 4px 4px"><span style="color:#8fa89c;font-size:11px;letter-spacing:.12em;font-weight:600">TODAY\'S PRAYER SCHEDULE</span><span style="color:#5ee6a8;font-size:12px;font-weight:600">' + done + ' / 5 on time</span></div>';
    var now = new Date(), cur = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    r.forEach(function (x) {
      var act = x.e && inRange(x, cur) >= 0, red = !!x.f, time = x.e ? f12(x.s) + ' – ' + f12(x.e) : f12(x.s), lead;
      if (x.w) {
        var k = x.n.toLowerCase(), on = ticked(k);
        lead = '<button type="button" data-pr-tick="' + k + '" aria-label="Mark ' + x.n + ' done" style="width:30px;height:30px;border-radius:50%;flex:none;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;border:2px solid ' + (on ? '#5ee6a8' : 'rgba(255,255,255,.28)') + ';background:' + (on ? '#5ee6a8' : 'transparent') + ';color:#0c1512">' + (on ? CHECK : '') + '</button>';
      } else lead = '<span style="width:30px;flex:none;display:flex;justify-content:center"><span style="width:8px;height:8px;border-radius:50%;background:' + (red ? '#c25b5b' : 'rgba(255,255,255,.25)') + '"></span></span>';
      var bell = '';
      if (x.w) { var al = !!s.alarms[x.n]; bell = '<button type="button" data-pr-alarm="' + x.n + '" aria-label="Alarm for ' + x.n + '" style="width:36px;height:36px;border-radius:50%;border:none;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;flex:none;background:' + (al ? '#5ee6a8' : 'rgba(255,255,255,.08)') + ';color:' + (al ? '#0c1512' : '#9fb3a8') + '">' + BELL + '</button>'; }
      h += '<div style="display:flex;align-items:center;gap:10px;padding:11px 4px;border-top:1px solid rgba(255,255,255,.06)' + (act ? ';background:rgba(94,230,168,.06);border-radius:12px' : '') + '">' + lead + '<div style="flex:1;min-width:0">' + (red ? '<div style="color:#c25b5b;font-size:10px;letter-spacing:.1em;font-weight:700">FORBIDDEN</div>' : '') + '<div style="color:' + (act ? '#5ee6a8' : '#e8f3ee') + ';font-size:' + (x.w ? 16 : 14) + 'px;font-weight:' + (x.w ? 700 : 500) + '">' + x.n + '</div></div><div style="color:' + (red ? '#d57a7a' : '#cfe3d6') + ';font-size:13px;white-space:nowrap">' + time + '</div>' + bell + '</div>';
    });
    box.innerHTML = h; lastSig = tsig();
  }
  function tickTop() {
    var panel = document.querySelector('[data-study-panel="prayer"]'); if (!panel || !panel.classList.contains('active')) return;
    var r = rows(); if (!r) return;
    if (tsig() !== lastSig) return draw();
    var top = document.getElementById('f2sPrTop'); if (top) top.innerHTML = topHtml(r);
  }
  function toast(t) {
    var d = document.createElement('div'); d.textContent = t;
    d.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#12261d;color:#e8f3ee;border:1px solid rgba(94,230,168,.3);padding:10px 16px;border-radius:14px;font-size:13px;z-index:2147483000';
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2400);
  }
  function toggleAlarm(n) {
    var s = settings(); s.alarms[n] = !s.alarms[n]; W(SK, s); draw(); schedule();
    toast(s.alarms[n] ? n + ' alarm on' : n + ' alarm off');
  }
  function openSettings() {
    var s = settings(), old = document.getElementById('f2sPrayerSheet'); if (old) old.remove();
    var o = document.createElement('div'); o.id = 'f2sPrayerSheet';
    o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:2147482000;display:flex;align-items:flex-end;justify-content:center';
    var sel = 'width:100%;padding:12px;border-radius:12px;background:#12261d;color:#e8f3ee;border:1px solid rgba(94,230,168,.25);font-size:14px;margin:6px 0 14px';
    var lab = 'color:#8fa89c;font-size:11px;letter-spacing:.1em';
    var cityOpts = CITIES.map(function (c) { return '<option value="' + c[0] + '"' + (s.city === c[0] ? ' selected' : '') + '>' + c[0] + '</option>'; }).join('') + '<option value="__gps"' + (s.city === 'My location' ? ' selected' : '') + '>My location (GPS)</option>';
    o.innerHTML = '<div style="width:100%;max-width:520px;max-height:88vh;overflow:auto;background:#0c1512;border-radius:24px 24px 0 0;padding:20px;color:#e8f3ee;box-sizing:border-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><b style="font-size:17px">Prayer settings</b><button type="button" id="prX" aria-label="Close" style="background:none;border:none;color:#8fa89c;font-size:22px;cursor:pointer">✕</button></div>' +
      '<div style="' + lab + '">LOCATION</div><select id="prCity" style="' + sel + '">' + cityOpts + '</select><div id="prGpsMsg" style="color:#8fa89c;font-size:12px;margin:-8px 0 14px"></div>' +
      '<div style="' + lab + '">CALCULATION METHOD</div><select id="prMethod" style="' + sel + '">' + METHODS.map(function (m) { return '<option value="' + m[0] + '"' + (+s.method === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select>' +
      '<div style="' + lab + '">ASR CALCULATION</div><select id="prSchool" style="' + sel + '"><option value="1"' + (+s.school === 1 ? ' selected' : '') + '>Hanafi (later Asr)</option><option value="0"' + (+s.school === 0 ? ' selected' : '') + '>Shafi, Maliki, Hanbali</option></select>' +
      '<div style="' + lab + '">ALARM TIME</div><select id="prLead" style="' + sel + '">' + LEADS.map(function (m) { return '<option value="' + m[0] + '"' + (+s.lead === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select>' +
      '<div style="' + lab + ';margin-bottom:8px">ALARMS</div><div style="display:flex;gap:8px;margin-bottom:6px"><button type="button" id="prAll" style="flex:1;padding:11px;border-radius:12px;border:1px solid rgba(94,230,168,.3);background:rgba(94,230,168,.08);color:#5ee6a8;font-size:13px;cursor:pointer">All on</button><button type="button" id="prNone" style="flex:1;padding:11px;border-radius:12px;border:1px solid rgba(255,255,255,.15);background:transparent;color:#9fb3a8;font-size:13px;cursor:pointer">All off</button></div>' +
      '<div style="color:#8fa89c;font-size:12px;margin:8px 0 16px">Alarms ring even when the app is closed on the Android app. In the browser they work only while F2S is open.</div>' +
      '<button type="button" id="prSave" style="width:100%;padding:14px;border-radius:14px;border:none;background:#5ee6a8;color:#0c1512;font-size:15px;font-weight:600;cursor:pointer">Save</button></div>';
    document.body.appendChild(o);
    var gps = null, q = function (id) { return o.querySelector('#' + id); };
    o.addEventListener('click', function (e) { if (e.target === o || e.target.id === 'prX') o.remove(); });
    q('prAll').onclick = function () { var x = settings(); NAMES.forEach(function (n) { x.alarms[n] = true; }); W(SK, x); draw(); schedule(); toast('All alarms on'); };
    q('prNone').onclick = function () { var x = settings(); x.alarms = {}; W(SK, x); draw(); schedule(); toast('All alarms off'); };
    q('prCity').onchange = function () {
      if (this.value !== '__gps') return;
      q('prGpsMsg').textContent = 'Getting your location…';
      if (!navigator.geolocation) { q('prGpsMsg').textContent = 'Location is not available on this device.'; return; }
      navigator.geolocation.getCurrentPosition(function (p) { gps = { lat: p.coords.latitude, lon: p.coords.longitude }; q('prGpsMsg').textContent = 'Location found.'; }, function () { q('prGpsMsg').textContent = 'Could not get location. Allow location access or pick a city.'; }, { timeout: 15000 });
    };
    q('prSave').onclick = function () {
      var x = settings(), c = q('prCity').value;
      if (c === '__gps') { if (gps) { x.city = 'My location'; x.lat = gps.lat; x.lon = gps.lon; } }
      else { var f = CITIES.filter(function (k) { return k[0] === c; })[0]; if (f) { x.city = f[0]; x.lat = f[1]; x.lon = f[2]; } }
      x.method = +q('prMethod').value; x.school = +q('prSchool').value; x.lead = +q('prLead').value;
      W(SK, x); o.remove(); toast('Prayer settings saved'); ensure();
    };
  }
  /* alarms */
  var timers = [];
  function schedule() {
    var s = settings(), items = [], now = Date.now();
    for (var k = 0; k < 7; k++) {
      var d = new Date(Date.now() + k * 864e5), t = dayT(d); if (!t) continue;
      NAMES.forEach(function (n, i) {
        if (!s.alarms[n] || !t[n]) return;
        var m = mins(t[n]) - (+s.lead || 0), at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0).getTime() + m * 60000;
        if (at > now + 5000) items.push({ id: +(y_m_d(d).replace(/-/g, '').slice(2)) * 10 + i, at: at, title: n + ' time', body: (+s.lead ? n + ' starts in ' + s.lead + ' minutes. ' : 'It is time for ' + n + '. ') + 'Hasten to prayer, in shaa Allah.' });
      });
    }
    var P = window.__f2sTimerPlugin;
    if (P && P.prayerAlarms) { try { P.prayerAlarms({ items: items }); } catch (_) {} return; }
    timers.forEach(clearTimeout); timers = [];
    items.slice(0, 3).forEach(function (it) {
      var ms = it.at - Date.now(); if (ms <= 0 || ms > 2147000000) return;
      timers.push(setTimeout(function () {
        try { if (navigator.serviceWorker) navigator.serviceWorker.ready.then(function (r) { r.showNotification(it.title, { body: it.body, icon: './icon-192.png', requireInteraction: true, vibrate: [200, 100, 200] }); }); } catch (_) {}
      }, ms));
    });
  }
  ensure(); draw();
  setInterval(draw, 30000);
  setInterval(tickTop, 1000);
  setInterval(function () { if (!document.getElementById('f2sPrayerSection')) draw(); }, 2000);
  setInterval(ensure, 6 * 3600 * 1000);
  window.addEventListener('online', ensure);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { ensure(); draw(); } });
})();
