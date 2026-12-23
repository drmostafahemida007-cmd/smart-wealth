/* SMART WEALTH — الشاشات */
(function () {
  'use strict';
  var V = {};
  function S() { return window.SW; }

  function txRow(t) {
    var S_ = S(), c = S_.cat(t.categoryId);
    var sign = t.type === 'income' ? '+' : '−';
    var sub = t.note ? S_.esc(t.note) : c.name;
    return '<div class="tx" data-act="edit-tx" data-id="' + t.id + '" role="button" tabindex="0">' +
      '<div class="tx-ico">' + S_.catIcon(c) + '</div>' +
      '<div class="tx-main"><b>' + S_.esc(c.name) + '</b><span>' + sub + '</span></div>' +
      '<div class="tx-amt ' + t.type + '">' + S_.moneySigned(t.amount, sign) + '</div>' +
      '</div>';
  }

  V.home = function () {
    var S_ = S();
    var mt = S_.monthTotals();
    var all = S_.state.transactions.slice().sort(function (a, b) { return (b.date + b.createdAt).localeCompare(a.date + a.createdAt); });
    var recent = all.slice(0, 5);
    var pct = mt.base > 0 ? Math.min(100, Math.round(mt.expense / mt.base * 100)) : 0;
    var h = '';

    h += '<section class="hero">' +
      '<div class="hero-label">' + (mt.base > 0 ? 'المتاح للصرف الشهر ده' : 'محتاج تحدد ميزانية أو تسجل دخلك') + '</div>' +
      '<div class="hero-amount">' + (mt.base > 0 ? S_.money(mt.left) : '—') + '</div>' +
      '<div class="hero-bar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="hero-meta"><span>صرفت ' + S_.money(mt.expense) + '</span>' +
      '<span>' + (mt.budget > 0 ? 'الميزانية ' + S_.money(mt.base) : (mt.income > 0 ? 'دخل الشهر ' + S_.money(mt.income) : 'مفيش ميزانية محددة')) + '</span></div>' +
      '<div class="hero-stats">' +
      '<div class="hero-stat"><span>الدخل</span><b>' + S_.money(mt.income) + '</b></div>' +
      '<div class="hero-stat"><span>المصروف</span><b>' + S_.money(mt.expense) + '</b></div>' +
      '<div class="hero-stat"><span>معدل الادخار</span><b>' + (mt.savingsRate === null ? '—' : S_.fmt(Math.round(mt.savingsRate * 100)) + '%') + '</b></div>' +
      '</div></section>';

    if (S_.reminderDue()) {
      h += '<div class="notice" style="align-items:center;justify-content:space-between">' +
        '<div style="display:flex;gap:8px;align-items:flex-start"><svg class="ico"><use href="#i-bell"/></svg>' +
        '<span>فاضل تسجل اللي صرفته؟ ١٠ ثواني وتخلص.</span></div>' +
        '<button class="btn btn-sm btn-primary" data-act="add">سجّل</button></div>';
    }

    var voiceOk = !!(window.SWSpeech && window.SWSpeech.status && window.SWSpeech.status().mode === 'ok');
    if (all.length === 0) {
      h += '<section class="card"><div class="empty-hero"><div class="em"><svg class="ico" style="width:36px;height:36px;color:var(--primary)"><use href="#' + (voiceOk ? 'i-mic' : 'i-plus') + '"/></svg></div>' +
        '<h3>ابدأ بأول عملية</h3>' +
        '<p>' + (voiceOk
          ? 'اضغط الزرار، قول «دفعت ١٥٠ بنزين»، شوف النص، صححه لو محتاج، ووافق. خلاص.'
          : 'اضغط الزرار، اكتب «دفعت ١٥٠ بنزين»، شوف المبلغ والتصنيف، ووافق. خلاص.') + '</p></div>' +
        '<div class="row" style="margin-top:14px">' +
        (voiceOk
          ? '<button class="btn btn-primary" data-act="add">سجّل بالصوت</button>' +
            '<button class="btn" data-act="add-manual">سجّل بإيدك</button>'
          : '<button class="btn btn-primary" data-act="add-manual">سجّل عملية</button>') +
        '</div>' +
        '<div class="chips" style="margin-top:12px;justify-content:center">' +
        '<button class="chip" data-act="example" data-text="دفعت ١٥٠ بنزين">جرّب: دفعت ١٥٠ بنزين</button>' +
        '<button class="chip" data-act="example" data-text="قهوة ٤٠">جرّب: قهوة ٤٠</button></div>' +
        '</section>';
    } else {
      h += '<section class="card"><div class="card-head"><span class="card-title">آخر العمليات</span>' +
        '<button class="link-btn" data-act="tab" data-tab="list">شوف الكل <svg class="ico"><use href="#i-chev"/></svg></button></div>' +
        recent.map(txRow).join('') + '</section>';
    }

    // الهدف
    var g = S_.state.goal;
    if (g && g.target > 0) {
      var gp = Math.min(100, Math.round((g.saved || 0) / g.target * 100));
      h += '<section class="card"><div class="card-head"><span class="card-title"><svg class="ico card-ico"><use href="#i-target"/></svg> ' + S_.esc(g.name) + '</span>' +
        '<button class="link-btn" data-act="goal">إدارة</button></div>' +
        '<div class="bar"><i style="width:' + gp + '%"></i></div>' +
        '<div class="bud-foot"><span>' + S_.money(g.saved) + ' من ' + S_.money(g.target) + '</span><span>' + gp + '%</span></div>' +
        '</section>';
    } else {
      h += '<button class="card" style="width:100%;text-align:right;display:flex;align-items:center;gap:12px;cursor:pointer" data-act="goal">' +
        '<div class="tx-ico"><svg class="ico"><use href="#i-target"/></svg></div><div class="tx-main"><b>حدّد هدف ادخار</b><span>عشان تعرف بتدخر لمين</span></div>' +
        '<svg class="ico" style="color:var(--muted)"><use href="#i-chev"/></svg></button>';
    }

    // ميزانية
    if (mt.budget === 0) {
      h += '<button class="card" style="width:100%;text-align:right;display:flex;align-items:center;gap:12px;cursor:pointer" data-act="tab" data-tab="budget">' +
        '<div class="tx-ico"><svg class="ico"><use href="#i-budget"/></svg></div><div class="tx-main"><b>حدّد ميزانية الشهر</b><span>عشان «المتاح للصرف» يبقى رقم حقيقي</span></div>' +
        '<svg class="ico" style="color:var(--muted)"><use href="#i-chev"/></svg></button>';
    }
    return h;
  };

  V.list = function () {
    var S_ = S();
    var all = S_.state.transactions.slice().sort(function (a, b) { return (b.date + b.createdAt).localeCompare(a.date + a.createdAt); });
    if (!all.length) {
      return '<section class="card"><div class="empty"><div class="empty-ico"><svg class="ico"><use href="#i-list"/></svg></div>' +
        '<p style="margin-top:6px">لسه مفيش عمليات مسجلة.<br>أول ما تسجل، هتلاقيها هنا مرتبة باليوم.</p>' +
        '<button class="btn btn-primary" style="margin-top:14px" data-act="add">سجّل أول عملية</button></div></section>';
    }
    var groups = {}, order = [];
    all.forEach(function (t) {
      if (!groups[t.date]) { groups[t.date] = []; order.push(t.date); }
      groups[t.date].push(t);
    });
    var h = '<section class="card" style="padding-top:6px;padding-bottom:6px">';
    order.forEach(function (d) {
      var day = groups[d];
      var spent = day.reduce(function (a, t) { return a + (t.type === 'expense' ? Number(t.amount) : 0); }, 0);
      var got = day.reduce(function (a, t) { return a + (t.type === 'income' ? Number(t.amount) : 0); }, 0);
      h += '<div class="day-head"><b>' + S_.dayLabel(d) + '</b><span class="day-sum">' +
        (spent ? '<span>صرفت ' + S_.money(spent) + '</span>' : '') +
        (got ? '<span>دخل ' + S_.money(got) + '</span>' : '') +
        '</span></div>';
      h += day.map(txRow).join('');
    });
    h += '</section><p class="hint" style="justify-content:center;padding:4px">اضغط على أي عملية عشان تعدّلها أو تمسحها</p>';
    return h;
  };

  V.budget = function () {
    var S_ = S();
    var now = new Date();
    var mt = S_.monthTotals(now);
    var spent = S_.spentByCat(mt.list);
    var cats = S_.catsOf('expense');
    var h = '';

    var pct = mt.budget > 0 ? Math.round(mt.expense / mt.budget * 100) : 0;
    var cls = pct > 100 ? 'over' : pct >= 80 ? 'warn' : '';
    h += '<section class="card">' +
      '<div class="card-head"><span class="card-title">ميزانية ' + S_.AR_MONTHS[now.getMonth()] + '</span>' +
      '<span class="card-sub">' + (mt.budget > 0 ? S_.money(mt.budget) : 'مش محددة') + '</span></div>' +
      '<div class="bar ' + cls + '"><i style="width:' + Math.min(100, pct) + '%"></i></div>' +
      '<div class="bud-foot"><span>صرفت ' + S_.money(mt.expense) + '</span>' +
      '<span>' + (mt.budget > 0 ? (mt.left >= 0 ? 'فاضل ' : 'زيادة ') + S_.money(Math.abs(mt.left)) : 'حدّد ميزانية كل تصنيف تحت') + '</span></div>' +
      '</section>';

    h += '<section class="card"><div class="card-head"><span class="card-title">حسب التصنيف</span>' +
      '<button class="link-btn" data-act="add-cat">+ تصنيف جديد</button></div>';
    cats.forEach(function (c) {
      var b = Number(S_.state.budgets[c.id] || 0);
      var s = spent[c.id] || 0;
      var p = b > 0 ? Math.round(s / b * 100) : 0;
      var k = b > 0 ? (p > 100 ? 'over' : p >= 80 ? 'warn' : '') : '';
      h += '<div class="bud" data-act="budget-edit" data-id="' + c.id + '" role="button" tabindex="0">' +
        '<div class="bud-top"><div class="tx-ico">' + S_.catIcon(c) + '</div>' +
        '<div class="bud-name">' + S_.esc(c.name) + '</div>' +
        '<div class="bud-val"><b><span class="num">' + S_.fmt(s) + '</span></b>' + (b ? ' <span style="opacity:.6">من</span> <span class="num">' + S_.fmt(b) + '</span>' : '') + '</div></div>' +
        (b ? '<div class="bar ' + k + '"><i style="width:' + Math.min(100, p) + '%"></i></div>' +
          '<div class="bud-foot"><span>' + (p >= 100 ? 'خلصت الميزانية' : 'فاضل ' + S_.money(Math.max(0, b - s))) + '</span><span>' + p + '%</span></div>'
          : '<div class="bud-foot"><span style="color:var(--muted)">من غير ميزانية — اضغط تحدد</span></div>') +
        '</div>';
    });
    h += '</section>';

    var g = S_.state.goal;
    if (g && g.target > 0) {
      var gp = Math.min(100, Math.round((g.saved || 0) / g.target * 100));
      var remaining = Math.max(0, g.target - (g.saved || 0));
      var months = 1;
      if (g.dueDate) {
        var d = S_.parseISO(g.dueDate), t = new Date();
        months = Math.max(1, (d.getFullYear() - t.getFullYear()) * 12 + (d.getMonth() - t.getMonth()));
      }
      h += '<section class="card"><div class="goal-top"><div><div class="card-sub">🎯 ' + S_.esc(g.name) + '</div>' +
        '<div class="goal-amt">' + S_.money(g.saved) + '</div></div>' +
        '<button class="btn btn-sm" data-act="goal">تعديل</button></div>' +
        '<div class="bar" style="margin-top:10px"><i style="width:' + gp + '%"></i></div>' +
        '<div class="bud-foot"><span>من ' + S_.money(g.target) + '</span><span>' + gp + '%</span></div>' +
        '<div class="goal-grid"><div class="goal-cell"><span>محتاج شهريًا</span><b>' + S_.money(Math.ceil(remaining / months)) + '</b></div>' +
        '<div class="goal-cell"><span>محتاج أسبوعيًا</span><b>' + S_.money(Math.ceil(remaining / (months * 4.33))) + '</b></div></div>' +
        '<button class="btn btn-primary btn-block" style="margin-top:12px" data-act="goal-add">ضيف مبلغ للهدف</button></section>';
    } else {
      h += '<button class="card" style="width:100%;text-align:right;display:flex;align-items:center;gap:12px;cursor:pointer" data-act="goal">' +
        '<div class="tx-ico"><svg class="ico"><use href="#i-target"/></svg></div><div class="tx-main"><b>هدف ادخار واحد</b><span>حدد المبلغ والتاريخ، ونحسبلك المطلوب شهريًا</span></div>' +
        '<svg class="ico" style="color:var(--muted)"><use href="#i-chev"/></svg></button>';
    }
    return h;
  };

  V.report = function () {
    var S_ = S();
    var now = new Date();
    var ws = S_.startOfWeek(now);
    var we = new Date(ws); we.setDate(we.getDate() + 6);
    var lws = new Date(ws); lws.setDate(lws.getDate() - 7);
    var lwe = new Date(ws); lwe.setDate(lwe.getDate() - 1);
    var thisWeek = S_.txsBetween(S_.iso(ws), S_.iso(we));
    var lastWeek = S_.txsBetween(S_.iso(lws), S_.iso(lwe));
    var tExp = S_.sum(thisWeek, 'expense'), lExp = S_.sum(lastWeek, 'expense');
    var tInc = S_.sum(thisWeek, 'income');
    var h = '';

    if (!thisWeek.length && !lastWeek.length) {
      return '<section class="card"><div class="empty"><div class="empty-ico"><svg class="ico"><use href="#i-report"/></svg></div>' +
        '<p style="margin-top:8px">التقرير بيبان بعد أول أسبوع من التسجيل.<br>سجّل كام عملية وارجع هنا.</p>' +
        '<button class="btn btn-primary" style="margin-top:14px" data-act="add">سجّل عملية</button></div></section>';
    }

    var delta = lExp > 0 ? Math.round((tExp - lExp) / lExp * 100) : null;
    var maxV = Math.max(tExp, lExp, 1);
    var range = ws.getDate() + ' ' + S_.AR_MONTHS[ws.getMonth()] + ' — ' + we.getDate() + ' ' + S_.AR_MONTHS[we.getMonth()];

    h += '<section class="card"><div class="card-head"><span class="card-title">الأسبوع ده</span>' +
      '<span class="card-sub">' + range + '</span></div>' +
      '<div class="wk"><div class="card-sub">صرفت الأسبوع ده</div></div>' +
      '<div class="wk-amt">' + S_.money(tExp) + '</div>' +
      (delta === null ? '' : '<div class="delta ' + (delta > 0 ? 'up' : 'down') + '">' + (delta > 0 ? '▲ ' : '▼ ') + S_.fmt(Math.abs(delta)) + '% عن الأسبوع اللي فات</div>') +
      '<div class="cmp">' +
      '<div class="cmp-col"><div class="cmp-bar" style="height:' + Math.max(3, Math.round(lExp / maxV * 100)) + '%"></div>' +
      '<span>اللي فات</span><span class="cmp-val num">' + S_.fmt(lExp) + '</span></div>' +
      '<div class="cmp-col this"><div class="cmp-bar" style="height:' + Math.max(3, Math.round(tExp / maxV * 100)) + '%"></div>' +
      '<span>الأسبوع ده</span><span class="cmp-val num">' + S_.fmt(tExp) + '</span></div>' +
      '</div>' +
      (tInc ? '<div class="bud-foot" style="margin-top:12px"><span>دخل الأسبوع</span><span>' + S_.money(tInc) + '</span></div>' : '') +
      '</section>';

    var byCat = S_.spentByCat(thisWeek);
    var top = Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; }).slice(0, 4);
    if (top.length) {
      h += '<section class="card"><div class="card-head"><span class="card-title">أكبر التصنيفات</span></div>';
      top.forEach(function (id) {
        var c = S_.cat(id), v = byCat[id], p = tExp > 0 ? Math.round(v / tExp * 100) : 0;
        h += '<div class="bud"><div class="bud-top"><div class="tx-ico">' + S_.catIcon(c) + '</div>' +
          '<div class="bud-name">' + S_.esc(c.name) + '</div><div class="bud-val">' + S_.money(v) + '</div></div>' +
          '<div class="bar"><i style="width:' + p + '%"></i></div>' +
          '<div class="bud-foot"><span>' + p + '% من صرف الأسبوع</span><span></span></div></div>';
      });
      h += '</section>';
    }

    var lastByCat = S_.spentByCat(lastWeek);
    var changes = [], ids = {};
    Object.keys(byCat).forEach(function (k) { ids[k] = 1; });
    Object.keys(lastByCat).forEach(function (k) { ids[k] = 1; });
    Object.keys(ids).forEach(function (id) {
      var d = (byCat[id] || 0) - (lastByCat[id] || 0);
      if (Math.abs(d) > 0) changes.push({ id: id, d: d });
    });
    changes.sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); });
    if (changes.length) {
      var ch = changes[0], cc = S_.cat(ch.id);
      h += '<section class="card"><div class="card-head"><span class="card-title">أكبر تغيير</span></div>' +
        '<div class="tx"><div class="tx-ico">' + S_.catIcon(cc) + '</div><div class="tx-main"><b>' + S_.esc(cc.name) + '</b>' +
        '<span>' + (ch.d > 0 ? 'زاد' : 'قل') + ' عن الأسبوع اللي فات</span></div>' +
        '<div class="tx-amt ' + (ch.d > 0 ? 'expense' : 'income') + '">' + S_.moneySigned(Math.abs(ch.d), ch.d > 0 ? '+' : '−') + '</div></div></section>';
    }

    var mt = S_.monthTotals(now);
    h += '<section class="card"><div class="card-head"><span class="card-title">الشهر لحد دلوقتي</span></div>' +
      '<div class="bud-foot"><span>دخل</span><span>' + S_.money(mt.income) + '</span></div>' +
      '<div class="bud-foot"><span>مصروف</span><span>' + S_.money(mt.expense) + '</span></div>' +
      '<div class="bud-foot"><span>معدل الادخار</span><span>' + (mt.savingsRate === null ? '—' : S_.fmt(Math.round(mt.savingsRate * 100)) + '%') + '</span></div>' +
      '<div class="bud-foot"><span>عدد العمليات</span><span>' + mt.list.length + '</span></div></section>';

    return h;
  };

  window.SWViews = V;
})();
