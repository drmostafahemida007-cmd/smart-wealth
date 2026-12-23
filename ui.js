/* SMART WEALTH — الأحداث، الصوت، التثبيت */
(function () {
  'use strict';
  function S() { return window.SW; }
  function Sh() { return window.SWSheets; }

  /* ---------------- الصوت ---------------- */
  var Speech = (function () {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var recog = null, listening = false, base = '', usedVoice = false;

    function supported() { return !!SR; }

    function setUI(on) {
      var mic = document.getElementById('recMic');
      var hint = document.getElementById('recMicHint');
      if (mic) {
        mic.classList.toggle('rec', on);
        mic.innerHTML = '<svg class="ico"><use href="#' + (on ? 'i-stop' : 'i-mic') + '"/></svg>';
      }
      if (hint) hint.textContent = on ? 'بسمعك… اتكلم' : 'اضغط واتكلم — «دفعت ١٥٠ بنزين»';
    }

    function start() {
      if (!SR || listening) return;
      var r = Sh().rec;
      if (!r) return;
      try {
        recog = new SR();
        recog.lang = 'ar-EG';
        recog.interimResults = true;
        recog.continuous = false;
        recog.maxAlternatives = 1;
        base = (r.text || '').trim();
        listening = true;
        setUI(true);

        recog.onresult = function (ev) {
          var interim = '', final = '';
          for (var i = ev.resultIndex; i < ev.results.length; i++) {
            var res = ev.results[i];
            if (res.isFinal) final += res[0].transcript;
            else interim += res[0].transcript;
          }
          var ta = document.getElementById('recText');
          if (ta) ta.value = (base ? base + ' ' : '') + (final || interim);
          if (final) {
            usedVoice = true;
            Sh().onTextChange(((base ? base + ' ' : '') + final).trim());
          }
        };
        recog.onerror = function (ev) {
          listening = false;
          setUI(false);
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            S().toast('لازم تسمح للمتصفح بالمايك');
          } else if (ev.error === 'no-speech') {
            S().toast('مسمعتش حاجة — جرّب تاني');
          } else if (ev.error === 'network') {
            S().toast('المساعد الصوتي محتاج إنترنت. اكتب بإيدك.');
          }
        };
        recog.onend = function () { listening = false; setUI(false); };
        recog.start();
      } catch (e) {
        listening = false;
        setUI(false);
        S().toast('المايك مش شغال — اكتب بإيدك');
      }
    }

    function stop() {
      if (recog && listening) { try { recog.stop(); } catch (e) {} }
      listening = false;
      setUI(false);
    }

    function autoStart() {
      if (!SR) return;
      try {
        if (!navigator.permissions || !navigator.permissions.query) return;
        navigator.permissions.query({ name: 'microphone' }).then(function (p) {
          if (p.state === 'granted') start();
        }).catch(function () {});
      } catch (e) {}
    }

    return {
      supported: supported, start: start, stop: stop, autoStart: autoStart,
      get listening() { return listening; },
      get usedVoice() { return usedVoice; },
      resetVoice: function () { usedVoice = false; }
    };
  })();
  window.SWSpeech = Speech;

  /* ---------------- التثبيت ---------------- */
  var deferred = null;
  window.SWInstall = {
    available: function () { return !!deferred; },
    prompt: function () {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.then(function () { deferred = null; S().closeSheet(); });
    }
  };
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
  });

  /* ---------------- ربط حقول النافذة ---------------- */
  window.SWBind = function (scope) {
    function on(sel, ev, fn) {
      var el = scope.querySelector(sel);
      if (el) el.addEventListener(ev, fn);
    }
    on('[data-role="text"]', 'input', function (e) { Sh().onTextChange(e.target.value); });
    on('[data-role="amount"]', 'input', function (e) {
      Sh().rec.amountTouched = true;
      Sh().rec.amount = e.target.value;
      e.target.classList.remove('uncertain');
      var sv = document.getElementById('recSave');
      if (sv) sv.textContent = (function () {
        var a = Sh().parseAmount(Sh().rec.amount);
        var c = Sh().rec.categoryId ? S().cat(Sh().rec.categoryId) : null;
        return a ? 'سجّل ' + S().fmt(a) + ' ج.م' + (c ? ' · ' + c.name : '') : 'سجّل';
      })();
    });
    on('[data-role="amount"]', 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); Sh().saveTx(); } });
    on('[data-role="budget"]', 'input', function (e) { e.target.classList.remove('uncertain'); });
    on('[data-role="every"]', 'change', function (e) {
      S().state.settings.reminder.everyHours = Number(e.target.value);
      S().save(); S().toast('تمام');
    });
    function hh(v) { var n = parseInt(v, 10); if (isNaN(n)) n = 0; return (n < 10 ? '0' + n : '' + n) + ':00'; }
    on('[data-role="qfrom"]', 'change', function (e) {
      S().state.settings.reminder.quietFrom = hh(e.target.value); S().save(); Sh().openSettings();
    });
    on('[data-role="qto"]', 'change', function (e) {
      S().state.settings.reminder.quietTo = hh(e.target.value); S().save(); Sh().openSettings();
    });
    on('[data-role="gname"]', 'input', function (e) { Sh().goalDraft.name = e.target.value; });
    on('[data-role="gtarget"]', 'input', function (e) { Sh().goalDraft.target = e.target.value; });
    on('[data-role="gsaved"]', 'input', function (e) { Sh().goalDraft.saved = e.target.value; });
    on('[data-role="gdue"]', 'change', function (e) { Sh().goalDraft.dueDate = e.target.value; });
  };

  /* ---------------- الأحداث ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    var S_ = S();

    switch (act) {
      case 'tab': S_.setTab(el.getAttribute('data-tab')); break;
      case 'add': Sh().openRecord(null); break;
      case 'add-manual': Sh().openRecord(null); setTimeout(function () { var t = document.getElementById('recText'); if (t) t.focus(); }, 280); break;
      case 'example':
        Sh().openRecord(null);
        setTimeout(function () { Sh().onTextChange(el.getAttribute('data-text')); var t = document.getElementById('recText'); if (t) t.value = el.getAttribute('data-text'); }, 60);
        break;
      case 'edit-tx': Sh().openRecord(el.getAttribute('data-id')); break;
      case 'close': S_.closeSheet(); break;
      case 'mic': if (Speech.listening) Speech.stop(); else Speech.start(); break;
      case 'type':
        Sh().rec.type = el.getAttribute('data-type');
        Sh().rec.typeTouched = true;
        if (Sh().rec.categoryId && S_.cat(Sh().rec.categoryId).type !== Sh().rec.type) { Sh().rec.categoryId = null; Sh().rec.catTouched = false; }
        Sh().refreshRec({ seg: true, cats: true, hint: true });
        break;
      case 'pick-cat':
        Sh().rec.categoryId = el.getAttribute('data-id');
        Sh().rec.catTouched = true;
        Sh().refreshRec({ cats: true, hint: true });
        break;
      case 'pick-amt':
        Sh().rec.amount = el.getAttribute('data-val');
        Sh().rec.amountTouched = true;
        Sh().refreshRec({ amount: true, hint: true });
        break;
      case 'date':
        Sh().rec.date = el.getAttribute('data-val');
        Sh().refreshRec({ date: true });
        break;
      case 'date-pick':
        var di = document.getElementById('recDateInput');
        if (di) { di.style.display = 'block'; try { di.showPicker ? di.showPicker() : di.click(); } catch (err) { di.click(); } }
        break;
      case 'save-tx': Sh().saveTx(); break;
      case 'del-tx': {
        var id = el.getAttribute('data-id');
        if (confirm('تمسح العملية دي؟')) {
          S_.state.transactions = S_.state.transactions.filter(function (t) { return t.id !== id; });
          S_.save(); S_.closeSheet(); S_.render(); S_.toast('اتمسحت');
        }
        break;
      }
      case 'budget-edit': Sh().openBudget(el.getAttribute('data-id')); break;
      case 'save-budget': {
        var cid = el.getAttribute('data-id');
        var inp = document.getElementById('budAmt');
        var v = Sh().parseAmount(inp ? inp.value : '');
        if (v > 0) S_.state.budgets[cid] = v; else delete S_.state.budgets[cid];
        S_.save(); S_.closeSheet(); S_.render(); S_.toast('اتحفظت ✓');
        break;
      }
      case 'clear-budget':
        delete S_.state.budgets[el.getAttribute('data-id')];
        S_.save(); S_.closeSheet(); S_.render(); S_.toast('اتشالت');
        break;
      case 'goal': Sh().openGoal(); break;
      case 'save-goal': {
        var gd = Sh().goalDraft;
        var t = Sh().parseAmount(gd.target);
        if (!gd.name.trim()) { S_.toast('اكتب اسم الهدف'); break; }
        if (!t) { S_.toast('اكتب المبلغ المطلوب'); break; }
        S_.state.goal = { name: gd.name.trim(), target: t, saved: Sh().parseAmount(gd.saved), dueDate: gd.dueDate || '' };
        S_.save(); S_.closeSheet(); S_.render(); S_.toast('الهدف اتحفظ ✓');
        break;
      }
      case 'goal-add': Sh().openGoalAdd(); break;
      case 'save-goal-add': {
        var a = Sh().parseAmount(document.getElementById('gAdd').value);
        if (!a) { S_.toast('اكتب المبلغ'); break; }
        S_.state.goal.saved = Number(S_.state.goal.saved || 0) + a;
        S_.save(); S_.closeSheet(); S_.render(); S_.toast('اتضاف للهدف ✓');
        break;
      }
      case 'add-cat': Sh().openCategory(el.getAttribute('data-inline') === '1'); break;
      case 'cat-type': {
        Sh().catDraft.type = el.getAttribute('data-type');
        var seg = document.getElementById('cSeg');
        if (seg) Array.prototype.forEach.call(seg.children, function (b) { b.classList.toggle('on', b.getAttribute('data-type') === Sh().catDraft.type); });
        break;
      }
      case 'cat-icon': {
        Sh().catDraft.icon = el.getAttribute('data-icon');
        var em = document.getElementById('cEm');
        if (em) Array.prototype.forEach.call(em.children, function (b) { b.classList.toggle('on', b.getAttribute('data-icon') === Sh().catDraft.icon); });
        break;
      }
      case 'save-cat': {
        var nm = (document.getElementById('cName') || {}).value || '';
        nm = nm.trim();
        if (!nm) { S_.toast('اكتب اسم التصنيف'); break; }
        var newId = 'c' + Date.now().toString(36);
        S_.state.categories.push({ id: newId, name: nm, icon: Sh().catDraft.icon || 'other', type: Sh().catDraft.type || 'expense', custom: true });
        S_.save();
        if (el.getAttribute('data-inline') === '1' && Sh().rec) {
          Sh().rec.categoryId = newId; Sh().rec.catTouched = true;
          Sh().rec.type = Sh().catDraft.type || 'expense';
          Sh().reopen();
          S_.toast('التصنيف اتضاف واتختار ✓');
        } else {
          S_.closeSheet(); S_.render(); S_.toast('التصنيف اتضاف ✓');
        }
        break;
      }
      case 'settings': Sh().openSettings(); break;
      case 'theme':
        S_.state.settings.theme = el.getAttribute('data-theme');
        S_.save(); applyTheme(); Sh().openSettings(); break;
      case 'toggle-reminder': {
        var r = S_.state.settings.reminder;
        r.enabled = !r.enabled;
        if (r.enabled && window.Notification && Notification.permission === 'default') {
          Notification.requestPermission().catch(function () {});
        }
        S_.save(); Sh().openSettings(); break;
      }
      case 'snooze':
        S_.state.settings.reminder.snoozedUntil = new Date(Date.now() + 3600000).toISOString();
        S_.save(); S_.closeSheet(); S_.render(); S_.toast('هفكرك بعد ساعة');
        break;
      case 'export-json': Sh().exportJSON(); break;
      case 'export-csv': Sh().exportCSV(); break;
      case 'install': window.SWInstall.prompt(); break;
      case 'wipe':
        if (confirm('هتمسح كل العمليات والميزانية والهدف من الجهاز. متأكد؟')) {
          if (confirm('آخر تأكيد: مفيش رجوع بعد المسح.')) {
            localStorage.removeItem('smartwealth.v1');
            location.reload();
          }
        }
        break;
    }
  });

  document.addEventListener('click', function (e) {
    if (e.target.id === 'scrim') S().closeSheet();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !document.getElementById('sheet').hidden) S().closeSheet();
  });

  // تغيير التاريخ من منتقي التاريخ
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'recDateInput' && e.target.value) {
      Sh().rec.date = e.target.value;
      Sh().refreshRec({ date: true });
    }
  });

  /* ---------------- الشكل ---------------- */
  function applyTheme() {
    var th = S().state.settings.theme || 'auto';
    document.documentElement.setAttribute('data-theme', th);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var dark = th === 'dark' || (th === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      meta.setAttribute('content', dark ? '#080F18' : '#F5F7F9');
    }
  }

  /* ---------------- التذكير ---------------- */
  var lastNotify = 0;
  function reminderTick() {
    if (!S().reminderDue()) return;
    if (!window.Notification || Notification.permission !== 'granted') return;
    if (Date.now() - lastNotify < 3600000) return;
    lastNotify = Date.now();
    try {
      new Notification('SMART WEALTH', { body: 'فاضل تسجل اللي صرفته؟ ١٠ ثواني وتخلص.', tag: 'sw-remind' });
    } catch (e) {}
  }

  /* ---------------- التشغيل ---------------- */
  function init() {
    applyTheme();
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
      if ((S().state.settings.theme || 'auto') === 'auto') applyTheme();
    });
    document.getElementById('btnSettings').addEventListener('click', function () { Sh().openSettings(); });
    document.getElementById('btnAdd').addEventListener('click', function () { Sh().openRecord(null); });
    window.addEventListener('scroll', function () {
      var tb = document.querySelector('.topbar');
      if (tb) tb.classList.toggle('scrolled', window.scrollY > 4);
    }, { passive: true });

    S().setTab('home');
    setInterval(reminderTick, 60000);
    setTimeout(reminderTick, 1500);

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
