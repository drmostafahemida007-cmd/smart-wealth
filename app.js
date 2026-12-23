/* SMART WEALTH — النواة: التخزين، الحالة، الأدوات، التنقل */
(function () {
  'use strict';

  var STORE = 'smartwealth.v1';
  var P = window.SWParser;

  var CATS = [
    { id: 'transport', name: 'مواصلات', icon: 'transport', type: 'expense' },
    { id: 'food', name: 'أكل وشرب', icon: 'food', type: 'expense' },
    { id: 'coffee', name: 'قهوة وكافيهات', icon: 'coffee', type: 'expense' },
    { id: 'grocery', name: 'بقالة وسوبر ماركت', icon: 'grocery', type: 'expense' },
    { id: 'bills', name: 'فواتير واشتراكات', icon: 'bills', type: 'expense' },
    { id: 'health', name: 'صحة', icon: 'health', type: 'expense' },
    { id: 'education', name: 'تعليم', icon: 'education', type: 'expense' },
    { id: 'clothes', name: 'ملابس', icon: 'clothes', type: 'expense' },
    { id: 'fun', name: 'ترفيه', icon: 'fun', type: 'expense' },
    { id: 'home', name: 'بيت وصيانة', icon: 'home', type: 'expense' },
    { id: 'family', name: 'عيلة وتحويلات', icon: 'family', type: 'expense' },
    { id: 'other', name: 'أخرى', icon: 'other', type: 'expense' },
    { id: 'salary', name: 'مرتب', icon: 'salary', type: 'income' },
    { id: 'freelance', name: 'شغل حر', icon: 'freelance', type: 'income' },
    { id: 'extra', name: 'دخل إضافي', icon: 'extra', type: 'income' }
  ];

  function defaults() {
    return {
      version: 1,
      createdAt: new Date().toISOString(),
      settings: {
        theme: 'auto',
        currency: 'EGP',
        reminder: { enabled: true, everyHours: 3, quietFrom: '23:00', quietTo: '08:00', snoozedUntil: null, lastFired: null },
        lastSeenReport: null
      },
      categories: CATS.slice(),
      transactions: [],
      budgets: {},
      goal: { name: 'هدف الادخار', target: 0, saved: 0, dueDate: '' }
    };
  }

  var state = null;
  try {
    var raw = localStorage.getItem(STORE);
    state = raw ? JSON.parse(raw) : defaults();
  } catch (e) { state = defaults(); }
  if (!state || typeof state !== 'object' || !state.version) state = defaults();
  if (!state.categories) state.categories = CATS.slice();
  // ضمان وجود التصنيفات الافتراضية لو النسخة قديمة
  if (!state.settings) state.settings = defaults().settings;
  if (!state.settings.reminder) state.settings.reminder = defaults().settings.reminder;
  if (!state.budgets) state.budgets = {};
  if (!state.goal) state.goal = defaults().goal;

  var saveTimer = null;
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); }
    catch (e) { toast('مش قادر أحفظ — مساحة المتصفح مليانة؟'); }
  }

  /* ---------- أدوات ---------- */
  var nf = new Intl.NumberFormat('ar-EG-u-nu-latn', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
  function fmt(n) { return nf.format(Math.round((Number(n) || 0) * 100) / 100); }
  function money(n) { return '<span class="num">' + fmt(n) + '</span><span class="cur">ج.م</span>'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayISO() { return iso(new Date()); }
  function parseISO(s) { var p = (s || '').split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function monthKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function startOfWeek(d) { // الأسبوع يبدأ السبت
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var day = x.getDay(); // 0=الأحد ... 6=السبت
    var diff = (day + 1) % 7; // السبت=0
    x.setDate(x.getDate() - diff);
    return x;
  }
  var AR_DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
  var AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function dayLabel(dateStr) {
    var d = parseISO(dateStr), t = parseISO(todayISO());
    var diff = Math.round((t - d) / 86400000);
    if (diff === 0) return 'النهارده';
    if (diff === 1) return 'امبارح';
    return AR_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + AR_MONTHS[d.getMonth()];
  }
  function longDate(d) { return AR_DAYS[d.getDay()] + '، ' + d.getDate() + ' ' + AR_MONTHS[d.getMonth()]; }

  function cat(id) {
    for (var i = 0; i < state.categories.length; i++) if (state.categories[i].id === id) return state.categories[i];
    return { id: id, name: 'أخرى', icon: 'other', type: 'expense' };
  }
  function catIcon(c) {
    return '<svg class="ico"><use href="#i-cat-' + ((c && c.icon) || 'other') + '"/></svg>';
  }
  function catsOf(type) { return state.categories.filter(function (c) { return c.type === type; }); }

  /* ---------- حسابات ---------- */
  function txsBetween(fromISO, toISO) {
    return state.transactions.filter(function (t) { return t.date >= fromISO && t.date <= toISO; });
  }
  function sum(list, type) {
    return list.reduce(function (a, t) { return a + (t.type === type ? Number(t.amount) : 0); }, 0);
  }
  function monthTotals(d) {
    var key = monthKey(d || new Date());
    var list = state.transactions.filter(function (t) { return t.date.slice(0, 7) === key; });
    var income = sum(list, 'income'), expense = sum(list, 'expense');
    var budget = Object.keys(state.budgets).reduce(function (a, k) { return a + (Number(state.budgets[k]) || 0); }, 0);
    var base = budget > 0 ? budget : income;
    return { income: income, expense: expense, budget: budget, base: base, left: base - expense, savingsRate: income > 0 ? (income - expense) / income : null, list: list };
  }
  function spentByCat(list) {
    var out = {};
    list.forEach(function (t) { if (t.type === 'expense') out[t.categoryId] = (out[t.categoryId] || 0) + Number(t.amount); });
    return out;
  }
  function lastTxAt() {
    var max = null;
    state.transactions.forEach(function (t) { if (!max || t.createdAt > max) max = t.createdAt; });
    return max;
  }

  /* ---------- تذكير ---------- */
  function minutesOf(hhmm) { var p = (hhmm || '00:00').split(':'); return (+p[0]) * 60 + (+p[1] || 0); }
  function inQuiet(now) {
    var r = state.settings.reminder;
    var cur = now.getHours() * 60 + now.getMinutes(), a = minutesOf(r.quietFrom), b = minutesOf(r.quietTo);
    if (a === b) return false;
    return a < b ? (cur >= a && cur < b) : (cur >= a || cur < b);
  }
  function reminderDue() {
    var r = state.settings.reminder;
    if (!r.enabled) return false;
    var now = new Date();
    if (inQuiet(now)) return false;
    if (r.snoozedUntil && new Date(r.snoozedUntil) > now) return false;
    var ref = lastTxAt() || state.createdAt;
    var hours = (now - new Date(ref)) / 3600000;
    return hours >= (Number(r.everyHours) || 3);
  }

  /* ---------- واجهة ---------- */
  var root = document.getElementById('view');
  var sheetEl = document.getElementById('sheet');
  var scrimEl = document.getElementById('scrim');
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  var activeTab = 'home';

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2400);
  }

  function openSheet(html) {
    sheetEl.innerHTML = '<div class="sheet-grip"></div>' + html;
    sheetEl.hidden = false;
    scrimEl.hidden = false;
    document.body.style.overflow = 'hidden';
    sheetEl.scrollTop = 0;
    if (window.SWBind) window.SWBind(sheetEl);
    var first = sheetEl.querySelector('[data-autofocus]');
    if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) {} }, 260);
  }
  function closeSheet() {
    sheetEl.hidden = true;
    sheetEl.innerHTML = '';
    scrimEl.hidden = true;
    document.body.style.overflow = '';
    if (window.SWOnClose) window.SWOnClose();
  }

  function setTab(tab) {
    activeTab = tab;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === tab);
    });
    render();
    window.scrollTo({ top: 0, behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
  }

  function render() {
    var v = window.SWViews || {};
    var html = '';
    if (activeTab === 'home') html = v.home ? v.home() : '';
    else if (activeTab === 'list') html = v.list ? v.list() : '';
    else if (activeTab === 'budget') html = v.budget ? v.budget() : '';
    else if (activeTab === 'report') html = v.report ? v.report() : '';
    root.innerHTML = html;
    var lbl = document.getElementById('todayLabel');
    if (lbl) lbl.textContent = longDate(new Date());
    if (window.SWAfterRender) window.SWAfterRender();
  }

  window.SW = {
    get state() { return state; },
    save: save, fmt: fmt, money: money, esc: esc, cat: cat, catsOf: catsOf, catIcon: catIcon,
    moneySigned: function (n, sign) {
      return '<span class="num">' + sign + fmt(n) + '</span><span class="cur">ج.م</span>';
    },
    todayISO: todayISO, parseISO: parseISO, iso: iso, monthKey: monthKey, dayLabel: dayLabel,
    longDate: longDate, startOfWeek: startOfWeek, AR_DAYS: AR_DAYS, AR_MONTHS: AR_MONTHS,
    monthTotals: monthTotals, txsBetween: txsBetween, sum: sum, spentByCat: spentByCat,
    reminderDue: reminderDue, inQuiet: inQuiet, toast: toast, openSheet: openSheet,
    closeSheet: closeSheet, render: render, setTab: setTab,
    get tab() { return activeTab; },
    P: P, CATS: CATS
  };
})();
