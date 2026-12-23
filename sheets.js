/* SMART WEALTH — النوافذ (تسجيل، ميزانية، هدف، إعدادات) */
(function () {
  'use strict';
  var rec = null;
  var goalDraft = null;

  function S() { return window.SW; }
  function uid() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function sheetHead(title, extra) {
    return '<div class="sheet-head"><h2 id="sheetTitle">' + title + '</h2>' +
      '<div style="display:flex;gap:8px">' + (extra || '') +
      '<button class="icon-btn" data-act="close" aria-label="إغلاق"><svg class="ico"><use href="#i-close"/></svg></button></div></div>';
  }

  /* ---------------- تسجيل عملية ---------------- */
  function recCatsHtml() {
    var S_ = S();
    var list = S_.catsOf(rec.type);
    var suggested = rec.parse && rec.parse.categoryId;
    return list.map(function (c) {
      var on = rec.categoryId === c.id;
      var sug = !on && suggested === c.id;
      return '<button class="chip ' + (on ? 'on' : '') + ' ' + (sug ? 'suggest' : '') + '" data-act="pick-cat" data-id="' + c.id + '">' +
        '<span class="em">' + S_.catIcon(c) + '</span>' + S_.esc(c.name) + '</button>';
    }).join('') + '<button class="chip" data-act="add-cat" data-inline="1"><span class="em">＋</span>تصنيف جديد</button>';
  }

  function recHintHtml() {
    if (!rec.parse || !rec.text.trim()) return '<span class="hint">اكتب أو اتكلم، وإحنا نطلع المبلغ والتصنيف.</span>';
    var p = rec.parse, out = '';
    if (p.amountConfidence === 'none') {
      out = '<span class="hint warn">مش لاقي مبلغ في الكلام — اكتبه في الخانة.</span>';
    } else if (p.amountConfidence === 'low') {
      out = '<span class="hint warn">فيه أكتر من مبلغ. اختار الصح:</span>' +
        '<div class="chips" style="margin-top:6px">' + p.amountCandidates.map(function (v) {
          return '<button class="chip" data-act="pick-amt" data-val="' + v + '">' + S().fmt(v) + '</button>';
        }).join('') + '</div>';
    } else if (!rec.categoryId) {
      out = '<span class="hint">المبلغ تمام. اختار التصنيف بنفسك — مش هخمّن.</span>';
    } else {
      out = '<span class="hint"><svg class="ico" style="width:14px;height:14px"><use href="#i-check"/></svg> اتقرأ من كلامك. عدّل أي حاجة قبل الحفظ.</span>';
    }
    return out;
  }

  function recSaveLabel() {
    var amt = parseAmount(rec.amount);
    var c = rec.categoryId ? S().cat(rec.categoryId) : null;
    if (!amt) return 'سجّل';
    return 'سجّل ' + S().fmt(amt) + ' ج.م' + (c ? ' · ' + c.name : '');
  }

  /* ---------------- الصوت جوه نافذة التسجيل ---------------- */
  function voiceBlockHtml() {
    var v = (window.SWSpeech && window.SWSpeech.status) ? window.SWSpeech.status() : { mode: 'noapi', app: '' };
    if (v.mode === 'ok') {
      return '<div class="mic-wrap"><button class="mic" id="recMic" data-act="mic" aria-label="ابدأ الكلام">' +
        '<svg class="ico"><use href="#i-mic"/></svg></button>' +
        '<div class="mic-hint" id="recMicHint">اضغط واتكلم — «دفعت ١٥٠ بنزين»</div>' +
        '<button class="link-btn vn-type" data-act="type-instead">أو اكتبها بإيدك</button></div>';
    }
    return voiceNoteHtml(v.mode, v.app);
  }

  function voiceNoteHtml(mode, app) {
    var S_ = S();
    var head = '', body = '', retry = false;
    if (mode === 'inapp') {
      head = 'افتح اللينك في Chrome عشان تستخدم الصوت';
      body = 'المايك مش شغال جوه التطبيق اللي فتحت منه اللينك' + (app ? ' (' + app + ')' : '') +
        '. انسخ العنوان اللي تحت وافتحه في Chrome، أو اكتب العملية بإيدك من هنا — كل حاجة تانية شغالة عادي.';
    } else if (mode === 'noapi') {
      head = 'المتصفح اللي فاتح بيه مش بيدعم التسجيل بالصوت';
      body = 'اكتب العملية بإيدك — المبلغ والتصنيف والحفظ كلهم شغالين عادي.';
    } else if (mode === 'insecure') {
      head = 'التسجيل بالصوت محتاج اللينك يفتح على https';
      body = 'افتح نفس اللينك على https، أو اكتب العملية بإيدك من هنا.';
    } else if (mode === 'denied') {
      head = 'المايك مقفول للتطبيق ده';
      body = 'اسمح بالمايك من علامة القفل جنب العنوان، أو افتح اللينك في Chrome. وبرضه تقدر تكتب العملية بإيدك من هنا.';
      retry = true;
    } else if (mode === 'audio-capture') {
      head = 'مفيش مايك متاح على الجهاز';
      body = 'لو المايك مشغول بتطبيق تاني اقفله وجرب تاني، أو اكتب العملية بإيدك.';
      retry = true;
    } else if (mode === 'audio-busy') {
      head = 'المايك مشغول بتطبيق تاني';
      body = 'اقفل التطبيق التاني وجرب تاني، أو اكتب العملية بإيدك.';
      retry = true;
    } else if (mode === 'network') {
      head = 'التسجيل بالصوت محتاج إنترنت';
      body = 'شغّل النت وجرب تاني، أو اكتب العملية بإيدك.';
      retry = true;
    } else if (mode === 'lang') {
      head = 'المتصفح مش عارف يفهم عربي في التسجيل';
      body = 'جرّب تفتح اللينك في Chrome، أو اكتب العملية بإيدك من هنا.';
    } else {
      head = 'التسجيل بالصوت مش شغال دلوقتي';
      body = 'اكتب العملية بإيدك — المبلغ والتصنيف والحفظ كلهم شغالين.';
      retry = true;
    }

    var h = '<div class="voice-note"><div class="vn-head"><span class="vn-ico">' +
      '<svg class="ico"><use href="#i-mic"/></svg></span>' +
      '<div class="vn-txt"><h3>' + S_.esc(head) + '</h3><p>' + S_.esc(body) + '</p></div></div>';

    if (mode === 'inapp') {
      h += '<div class="vn-url" id="vnUrl" dir="ltr">' + S_.esc(location.href) + '</div>';
    }

    h += '<div class="vn-actions">' +
      '<button class="btn btn-sm btn-primary" data-act="type-instead">اكتبها بإيدك</button>' +
      (mode === 'inapp' ? '<button class="btn btn-sm" data-act="copy-link">انسخ اللينك</button>' : '') +
      (retry ? '<button class="btn btn-sm" data-act="mic">جرّب المايك تاني</button>' : '') +
      '</div></div>';
    return h;
  }

  function textLabel() {
    var v = (window.SWSpeech && window.SWSpeech.status) ? window.SWSpeech.status() : { mode: 'noapi' };
    return v.mode === 'ok' ? 'اللي قلته — عدّله بإيدك لو محتاج' : 'اكتب اللي حصل';
  }

  function syncLabel() {
    var lb = document.getElementById('recTextLabel');
    if (lb) lb.textContent = document.getElementById('recMic') ? 'اللي قلته — عدّله بإيدك لو محتاج' : 'اكتب اللي حصل';
  }

  function refreshVoice() {
    var el = document.getElementById('recVoice');
    if (el) el.innerHTML = voiceBlockHtml();
    syncLabel();
  }

  function voiceFailed(code) {
    var el = document.getElementById('recVoice');
    if (!el) return;
    var mode = code;
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      var st = (window.SWSpeech && window.SWSpeech.status) ? window.SWSpeech.status().mode : 'denied';
      mode = (st === 'inapp') ? 'inapp' : 'denied';
    }
    el.innerHTML = voiceNoteHtml(mode);
    syncLabel();
  }

  function recHtml() {
    var S_ = S();
    var isEdit = !!rec.id;
    var h = sheetHead(isEdit ? 'عدّل العملية' : 'سجّل عملية');
    h += '<div class="sheet-body">';

    h += '<div id="recVoice">' + voiceBlockHtml() + '</div>';

    h += '<div class="field"><label for="recText" id="recTextLabel">' + textLabel() + '</label>' +
      '<textarea class="textarea" id="recText" data-role="text" rows="2" placeholder="مثال: دفعت ١٥٠ بنزين">' + S_.esc(rec.text) + '</textarea>' +
      '<div id="recHint">' + recHintHtml() + '</div></div>';

    h += '<div class="field"><label for="recAmount">المبلغ</label>' +
      '<div class="amount-wrap"><input class="amount-input" id="recAmount" data-role="amount" inputmode="decimal" autocomplete="off" value="' + S_.esc(rec.amount) + '" placeholder="0" />' +
      '<span class="amount-cur">ج.م</span></div></div>';

    h += '<div id="recSeg"><div class="seg">' +
      '<button data-act="type" data-type="expense" class="' + (rec.type === 'expense' ? 'on' : '') + '">مصروف</button>' +
      '<button data-act="type" data-type="income" class="' + (rec.type === 'income' ? 'on' : '') + '">دخل</button></div></div>';

    h += '<div class="field"><label>التصنيف</label><div class="chips" id="recCats">' + recCatsHtml() + '</div></div>';

    h += '<div class="field"><label>التاريخ</label><div class="date-row" id="recDate">' + recDateHtml() + '</div></div>';

    h += '</div><div class="sheet-foot">' +
      '<button class="btn btn-primary btn-block" id="recSave" data-act="save-tx">' + recSaveLabel() + '</button>' +
      (isEdit ? '<button class="btn btn-danger btn-block" style="margin-top:8px" data-act="del-tx" data-id="' + rec.id + '">امسح العملية</button>' : '') +
      '</div>';
    return h;
  }

  function recDateHtml() {
    var S_ = S();
    var t = S_.todayISO();
    var y = new Date(); y.setDate(y.getDate() - 1);
    var yISO = S_.iso(y);
    var opts = [{ k: t, l: 'النهارده' }, { k: yISO, l: 'امبارح' }];
    var html = opts.map(function (o) {
      return '<button class="chip ' + (rec.date === o.k ? 'on' : '') + '" data-act="date" data-val="' + o.k + '">' + o.l + '</button>';
    }).join('');
    html += '<button class="chip ' + (rec.date !== t && rec.date !== yISO ? 'on' : '') + '" data-act="date-pick">' +
      (rec.date !== t && rec.date !== yISO ? S_.dayLabel(rec.date) : 'تاريخ تاني') + '</button>';
    html += '<input type="date" id="recDateInput" value="' + rec.date + '" style="display:none" />';
    return html;
  }

  function parseAmount(v) {
    if (v == null) return 0;
    var s = String(v).replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .replace(/[,\u066C\s]/g, '').replace(/\u066B/g, '.').replace(/[^\d.]/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? Math.round(n * 100) / 100 : 0;
  }

  function refreshRec(parts) {
    var S_ = S();
    parts = parts || {};
    if (parts.cats) document.getElementById('recCats').innerHTML = recCatsHtml();
    if (parts.hint) document.getElementById('recHint').innerHTML = recHintHtml();
    if (parts.seg) document.getElementById('recSeg').innerHTML = '<div class="seg">' +
      '<button data-act="type" data-type="expense" class="' + (rec.type === 'expense' ? 'on' : '') + '">مصروف</button>' +
      '<button data-act="type" data-type="income" class="' + (rec.type === 'income' ? 'on' : '') + '">دخل</button></div>';
    if (parts.amount) {
      var el = document.getElementById('recAmount');
      el.value = rec.amount;
      el.classList.toggle('uncertain', !!(rec.parse && rec.parse.amountConfidence === 'low'));
    }
    if (parts.date) document.getElementById('recDate').innerHTML = recDateHtml();
    var sv = document.getElementById('recSave');
    if (sv) sv.textContent = recSaveLabel();
  }

  function onTextChange(val) {
    rec.text = val;
    var r = S().P.parse(val);
    rec.parse = r;
    var changed = {};
    if (!rec.amountTouched) { rec.amount = r.amount ? String(r.amount) : ''; changed.amount = true; }
    if (!rec.catTouched) { rec.categoryId = r.categoryId; changed.cats = true; }
    if (!rec.typeTouched && r.type !== rec.type) { rec.type = r.type; changed.seg = true; changed.cats = true; }
    changed.hint = true;
    refreshRec(changed);
  }

  function openRecord(txId) {
    var S_ = S();
    var t = txId ? S_.state.transactions.filter(function (x) { return x.id === txId; })[0] : null;
    if (t) {
      rec = { id: t.id, type: t.type, amount: String(t.amount), categoryId: t.categoryId, date: t.date, text: t.note || '', source: t.source || 'manual', parse: null, amountTouched: true, catTouched: true, typeTouched: true, createdAt: t.createdAt };
    } else {
      rec = { id: null, type: 'expense', amount: '', categoryId: null, date: S_.todayISO(), text: '', source: 'manual', parse: null, amountTouched: false, catTouched: false, typeTouched: false };
    }
    if (window.SWSpeech) window.SWSpeech.resetVoice();
    S_.openSheet(recHtml());
    if (window.SWSpeech) {
      window.SWSpeech.probe(function () { refreshVoice(); });
      window.SWSpeech.autoStart();
    }
  }

  function saveTx() {
    var S_ = S();
    var amt = parseAmount(rec.amount);
    if (!amt || amt <= 0) {
      S_.toast('اكتب المبلغ الأول');
      var a = document.getElementById('recAmount');
      if (a) { a.focus(); a.select && a.select(); }
      return;
    }
    if (!rec.categoryId) {
      S_.toast('اختار التصنيف');
      var c = document.getElementById('recCats');
      if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    var now = new Date().toISOString();
    if (rec.id) {
      var t = S_.state.transactions.filter(function (x) { return x.id === rec.id; })[0];
      if (t) {
        t.type = rec.type; t.amount = amt; t.categoryId = rec.categoryId;
        t.note = (rec.text || '').trim(); t.date = rec.date;
      }
    } else {
      S_.state.transactions.push({
        id: uid(), type: rec.type, amount: amt, categoryId: rec.categoryId,
        note: (rec.text || '').trim(), date: rec.date, createdAt: now,
        source: rec.text && window.SWSpeech && window.SWSpeech.usedVoice ? 'voice' : 'manual'
      });
    }
    S_.state.settings.reminder.snoozedUntil = null;
    S_.save();
    if (window.SWSpeech) window.SWSpeech.stop();
    S_.closeSheet();
    S_.render();
    S_.toast(rec.id ? 'اتعدلت ✓' : 'اتسجلت ✓');
  }

  /* ---------------- ميزانية تصنيف ---------------- */
  function openBudget(catId) {
    var S_ = S(), c = S_.cat(catId);
    var cur = Number(S_.state.budgets[catId] || 0);
    var h = sheetHead('<svg class="ico card-ico"><use href="#i-cat-' + (c.icon || 'other') + '"/></svg> ' + S_.esc(c.name));
    h += '<div class="sheet-body"><div class="field"><label>ميزانية الشهر للتصنيف ده</label>' +
      '<div class="amount-wrap"><input class="amount-input" id="budAmt" data-role="budget" inputmode="decimal" value="' + (cur ? cur : '') + '" placeholder="0" data-autofocus />' +
      '<span class="amount-cur">ج.م</span></div>' +
      '<div class="hint">سيبها فاضية لو مش عايز ميزانية للتصنيف ده.</div></div></div>' +
      '<div class="sheet-foot"><button class="btn btn-primary btn-block" data-act="save-budget" data-id="' + catId + '">حفظ</button>' +
      (cur ? '<button class="btn btn-block btn-ghost" style="margin-top:8px" data-act="clear-budget" data-id="' + catId + '">شيل الميزانية</button>' : '') + '</div>';
    S_.openSheet(h);
  }

  /* ---------------- الهدف ---------------- */
  function openGoal() {
    var S_ = S(), g = S_.state.goal;
    goalDraft = { name: g.name || 'هدف الادخار', target: g.target || '', saved: g.saved || 0, dueDate: g.dueDate || '' };
    var h = sheetHead('هدف الادخار');
    h += '<div class="sheet-body">' +
      '<div class="field"><label>الهدف اسمه إيه؟</label><input class="input" id="gName" data-role="gname" value="' + S_.esc(goalDraft.name) + '" placeholder="مثال: طوارئ ٣ شهور" /></div>' +
      '<div class="field"><label>المبلغ المطلوب</label><div class="amount-wrap">' +
      '<input class="amount-input" id="gTarget" data-role="gtarget" inputmode="decimal" value="' + S_.esc(goalDraft.target) + '" placeholder="0" />' +
      '<span class="amount-cur">ج.م</span></div></div>' +
      '<div class="field"><label>اللي جمعته لحد دلوقتي</label><div class="amount-wrap">' +
      '<input class="amount-input" id="gSaved" data-role="gsaved" inputmode="decimal" value="' + S_.esc(goalDraft.saved || '') + '" placeholder="0" />' +
      '<span class="amount-cur">ج.م</span></div></div>' +
      '<div class="field"><label>عايز توصل امتى؟ (اختياري)</label><input class="input" id="gDue" data-role="gdue" type="month" value="' + S_.esc(goalDraft.dueDate) + '" />' +
      '<div class="hint">بنحسب على أساسها المطلوب شهريًا وأسبوعيًا.</div></div>' +
      '</div><div class="sheet-foot"><button class="btn btn-primary btn-block" data-act="save-goal">حفظ الهدف</button></div>';
    S_.openSheet(h);
  }

  function openGoalAdd() {
    var S_ = S();
    var h = sheetHead('ضيف مبلغ للهدف');
    h += '<div class="sheet-body"><div class="field"><label>المبلغ</label><div class="amount-wrap">' +
      '<input class="amount-input" id="gAdd" data-role="gadd" inputmode="decimal" placeholder="0" data-autofocus />' +
      '<span class="amount-cur">ج.م</span></div>' +
      '<div class="hint">هيتحسب على إنه جزء من مدخراتك، مش مصروف.</div></div></div>' +
      '<div class="sheet-foot"><button class="btn btn-primary btn-block" data-act="save-goal-add">ضيف</button></div>';
    S_.openSheet(h);
  }

  /* ---------------- تصنيف جديد ---------------- */
  var NEW_ICONS = ['other', 'food', 'coffee', 'transport', 'health', 'fun', 'home', 'education', 'clothes', 'bills', 'salary', 'family'];
  function openCategory(inline) {
    var S_ = S();
    var h = sheetHead('تصنيف جديد');
    h += '<div class="sheet-body">' +
      '<div class="field"><label>اسم التصنيف</label><input class="input" id="cName" data-role="cname" placeholder="مثال: قسط العربية" data-autofocus /></div>' +
      '<div class="field"><label>النوع</label><div class="seg" id="cSeg">' +
      '<button data-act="cat-type" data-type="expense" class="on">مصروف</button>' +
      '<button data-act="cat-type" data-type="income">دخل</button></div></div>' +
      '<div class="field"><label>الشكل</label><div class="chips" id="cEm">' + NEW_ICONS.map(function (e, i) {
        return '<button class="chip ' + (i === 0 ? 'on' : '') + '" data-act="cat-icon" data-icon="' + e + '"><span class="em"><svg class="ico"><use href="#i-cat-' + e + '"/></svg></span></button>';
      }).join('') + '</div></div></div>' +
      '<div class="sheet-foot"><button class="btn btn-primary btn-block" data-act="save-cat" data-inline="' + (inline ? '1' : '') + '">أضف التصنيف</button></div>';
    S_.openSheet(h);
  }
  var catDraft = { type: 'expense', icon: 'other' };

  /* ---------------- الإعدادات ---------------- */
  function hourLabel(h) {
    if (isNaN(h)) h = 0;
    var ap = h < 12 ? 'ص' : 'م', hh = h % 12;
    if (hh === 0) hh = 12;
    return hh + ' ' + ap;
  }
  function hourOptions(v) {
    var cur = parseInt(String(v || '0').split(':')[0], 10);
    if (isNaN(cur)) cur = 0;
    var o = '';
    for (var i = 0; i < 24; i++) o += '<option value="' + i + '"' + (i === cur ? ' selected' : '') + '>' + hourLabel(i) + '</option>';
    return o;
  }

  function openSettings() {
    var S_ = S(), st = S_.state.settings, r = st.reminder;
    var themeName = st.theme === 'dark' ? 'غامق' : st.theme === 'light' ? 'فاتح' : 'حسب النظام';
    var h = sheetHead('الإعدادات');
    h += '<div class="sheet-body">';

    h += '<div class="card" style="box-shadow:none"><div class="card-title" style="margin-bottom:10px">الشكل</div>' +
      '<div class="seg"><button data-act="theme" data-theme="light" class="' + (st.theme === 'light' ? 'on' : '') + '">فاتح</button>' +
      '<button data-act="theme" data-theme="dark" class="' + (st.theme === 'dark' ? 'on' : '') + '">غامق</button></div>' +
      '<button class="chip" style="margin-top:8px;' + (st.theme === 'auto' ? 'border-color:var(--primary);color:var(--primary)' : '') + '" data-act="theme" data-theme="auto">حسب النظام</button></div>';

    h += '<div class="card" style="box-shadow:none"><div class="card-title" style="margin-bottom:4px">التذكير</div>' +
      '<div class="set-row"><div class="lbl"><b>فكّرني أسجل</b><span>كل ' + r.everyHours + ' ساعات تقريبًا</span></div>' +
      '<button class="switch ' + (r.enabled ? 'on' : '') + '" data-act="toggle-reminder" aria-label="تشغيل التذكير"><i></i></button></div>' +
      '<div class="set-row"><div class="lbl"><b>كل قد إيه</b><span>بين كل تذكير والتاني</span></div>' +
      '<select class="select" style="width:auto;min-height:40px;padding:6px 10px" data-role="every">' +
      [1, 2, 3, 4, 6, 8].map(function (n) { return '<option value="' + n + '"' + (Number(r.everyHours) === n ? ' selected' : '') + '>' + n + ' ساعات</option>'; }).join('') +
      '</select></div>' +
      '<div class="set-row"><div class="lbl"><b>وقت الهدوء</b><span>من ' + hourLabel(parseInt(r.quietFrom, 10)) + ' لحد ' + hourLabel(parseInt(r.quietTo, 10)) + '</span></div>' +
      '<div style="display:flex;gap:6px;align-items:center">' +
      '<select class="select" style="width:auto;min-height:40px;padding:6px 8px" data-role="qfrom">' + hourOptions(r.quietFrom) + '</select>' +
      '<span style="color:var(--muted)">—</span>' +
      '<select class="select" style="width:auto;min-height:40px;padding:6px 8px" data-role="qto">' + hourOptions(r.quietTo) + '</select></div></div>' +
      '<div class="set-row"><div class="lbl"><b>تأجيل</b><span>اسكت ساعة</span></div>' +
      '<button class="btn btn-sm" data-act="snooze">فكّرني بعد ساعة</button></div></div>';

    h += '<div class="card" style="box-shadow:none"><div class="card-title" style="margin-bottom:10px">بياناتك</div>' +
      '<button class="btn btn-block" data-act="export-json"><svg class="ico"><use href="#i-download"/></svg> صدّر نسخة كاملة (JSON)</button>' +
      '<button class="btn btn-block" style="margin-top:8px" data-act="export-csv"><svg class="ico"><use href="#i-download"/></svg> صدّر العمليات (CSV)</button>' +
      '<div class="hint" style="margin-top:8px">كل حاجة على جهازك. التصدير بيحميك لو مسحت المتصفح أو غيّرت الموبايل.</div></div>';

    if (window.SWInstall && window.SWInstall.available()) {
      h += '<button class="btn btn-primary btn-block" data-act="install">ثبّت التطبيق على الشاشة</button>';
    }

    h += '<div class="card" style="box-shadow:none"><div class="card-title" style="margin-bottom:8px">عن التطبيق</div>' +
      '<div class="hint">SMART WEALTH — النسخة الأولى ١.٠<br>البيانات محفوظة على جهازك بس، ومفيش حساب ولا سيرفر.<br>العملة: الجنيه المصري.</div>' +
      '<button class="btn btn-danger btn-block" style="margin-top:12px" data-act="wipe">امسح كل البيانات</button></div>';

    h += '</div>';
    S_.openSheet(h);
  }

  /* ---------------- التصدير ---------------- */
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
  }
  function exportJSON() {
    var S_ = S();
    download('smart-wealth-' + S_.todayISO() + '.json', JSON.stringify(S_.state, null, 2));
    S_.toast('اتصدّر ✓');
  }
  function exportCSV() {
    var S_ = S();
    var rows = [['التاريخ', 'النوع', 'التصنيف', 'المبلغ', 'الملاحظة']];
    S_.state.transactions.slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).forEach(function (t) {
      rows.push([t.date, t.type === 'income' ? 'دخل' : 'مصروف', S_.cat(t.categoryId).name, t.amount, (t.note || '').replace(/"/g, "'")]);
    });
    var csv = '\ufeff' + rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c) + '"'; }).join(',');
    }).join('\n');
    download('smart-wealth-' + S_.todayISO() + '.csv', csv, 'text/csv;charset=utf-8');
    S_.toast('اتصدّر ✓');
  }

  window.SWSheets = {
    openRecord: openRecord, saveTx: saveTx, openBudget: openBudget, openGoal: openGoal,
    openGoalAdd: openGoalAdd, openCategory: openCategory, openSettings: openSettings,
    exportJSON: exportJSON, exportCSV: exportCSV, download: download,
    get rec() { return rec; }, set rec(v) { rec = v; },
    get catDraft() { return catDraft; }, set catDraft(v) { catDraft = v; },
    get goalDraft() { return goalDraft; }, set goalDraft(v) { goalDraft = v; },
    parseAmount: parseAmount, onTextChange: onTextChange, refreshRec: refreshRec, uid: uid,
    voiceFailed: voiceFailed, refreshVoice: refreshVoice, voiceBlockHtml: voiceBlockHtml,
    reopen: function () { if (rec) S().openSheet(recHtml()); }
  };
})();
