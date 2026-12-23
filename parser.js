/* SMART WEALTH — محلل النص العربي (بدون أي ذكاء اصطناعي)
   المبدأ: قواعد ثابتة + قاموس كلمات. لو مش متأكد بيرجع ثقة منخفضة
   والتطبيق بيسأل المستخدم بدل ما يخمّن. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SWParser = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var AR_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g;

  function normalize(s) {
    if (!s) return '';
    s = String(s);
    s = s.replace(AR_DIGITS, function (d) {
      var c = d.charCodeAt(0);
      return c >= 0x0660 && c <= 0x0669 ? String(c - 0x0660) : String(c - 0x06F0);
    });
    s = s.replace(/\u066B/g, '.').replace(/\u066C/g, ' ');
    s = s.replace(/[\u064B-\u0652\u0670\u0640]/g, '');
    s = s.replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
    s = s.replace(/ة/g, 'ه');
    s = s.toLowerCase();
    s = s.replace(/[^\p{L}\p{N}\.\s]/gu, ' ');
    s = s.replace(/([\p{L}])(\d)/gu, '$1 $2').replace(/(\d)([\p{L}])/gu, '$1 $2');
    return s.replace(/\s+/g, ' ').trim();
  }

  var WORDS = {
    'صفر': 0, 'واحد': 1, 'واحده': 1, 'اتنين': 2, 'اثنين': 2, 'تنين': 2,
    'تلاته': 3, 'ثلاثه': 3, 'تلات': 3, 'ثلاث': 3,
    'اربعه': 4, 'اربع': 4, 'خمسه': 5, 'خمس': 5, 'سته': 6, 'ست': 6,
    'سبعه': 7, 'سبع': 7, 'تمانيه': 8, 'ثمانيه': 8, 'تمن': 8,
    'تسعه': 9, 'تسع': 9, 'عشره': 10, 'عشر': 10,
    'حداشر': 11, 'احداشر': 11, 'حدعشر': 11, 'اتناشر': 12, 'اثناشر': 12,
    'تلاتاشر': 13, 'تلتاشر': 13, 'اربعتاشر': 14, 'اربعطاشر': 14,
    'خمستاشر': 15, 'خمسطاشر': 15, 'ستاشر': 16, 'سطاشر': 16,
    'سبعتاشر': 17, 'سبعطاشر': 17, 'تمنتاشر': 18, 'تمنطاشر': 18,
    'تسعتاشر': 19, 'تسعطاشر': 19,
    'عشرين': 20, 'عشرون': 20, 'تلاتين': 30, 'ثلاثين': 30,
    'اربعين': 40, 'خمسين': 50, 'ستين': 60, 'سبعين': 70,
    'تمانين': 80, 'ثمانين': 80, 'تسعين': 90,
    'ميتين': 200, 'ميتان': 200, 'تلتميه': 300, 'ربعميه': 400,
    'خمسميه': 500, 'ستهميه': 600, 'سبعميه': 700, 'تمنميه': 800, 'تسعميه': 900,
    'الفين': 2000, 'مليونين': 2000000, 'نص': 0.5, 'نصف': 0.5
  };
  var SCALES = { 'ميه': 100, 'مئه': 100, 'مايه': 100, 'الف': 1000, 'تلاف': 1000, 'الاف': 1000, 'مليون': 1000000 };

  var CURRENCY = ['جنيه', 'جنية', 'جنيها', 'جنيهات', 'جم', 'قرش', 'ريال', 'دولار', 'يورو'];
  var TIME_BEFORE = ['الساعه', 'ساعه', 'الساعة', 'ساعة', 'الساعه', 'يوم', 'شهر'];

  function baseWord(t) {
    if (!t || t === 'و') return null;
    if (WORDS[t] !== undefined || SCALES[t]) return t;
    if (t.charAt(0) === 'و' && (WORDS[t.slice(1)] !== undefined || SCALES[t.slice(1)])) return t.slice(1);
    return null;
  }
  function isConj(t) { return t === 'و' || (t.charAt(0) === 'و' && baseWord(t)); }
  function hasCurrency(tokens, from) {
    for (var k = from; k < Math.min(tokens.length, from + 3); k++) {
      if (CURRENCY.indexOf(tokens[k]) >= 0) return true;
      // ج.م اتحولت لـ "ج م"
      if (tokens[k] === 'ج' && tokens[k + 1] === 'م') return true;
    }
    return false;
  }

  function seqValue(seq) {
    var cur = 0, any = false;
    for (var i = 0; i < seq.length; i++) {
      var t = seq[i];
      if (SCALES[t]) { cur = (cur || 1) * SCALES[t]; any = true; }
      else if (WORDS[t] !== undefined) { cur += WORDS[t]; any = true; }
    }
    return any ? cur : null;
  }

  function extractAmounts(norm) {
    var tokens = norm ? norm.split(' ') : [];
    var hasDigits = /\d/.test(norm);
    var out = [], seen = {};

    function add(value, conf, text) {
      if (!value || !isFinite(value) || value <= 0 || value > 100000000) return;
      value = Math.round(value * 100) / 100;
      if (seen[value]) { if (conf === 'high') out[seen[value] - 1].confidence = 'high'; return; }
      seen[value] = out.length + 1;
      out.push({ value: value, confidence: conf, text: text });
    }

    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];

      // أرقام مكتوبة
      var m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(t);
      if (m) {
        var val = parseFloat(m[1] + (m[2] ? '.' + m[2] : ''));
        var next = tokens[i + 1];
        var conf = hasCurrency(tokens, i + 1) ? 'high' : 'medium';
        if (next && SCALES[next]) { add(val * SCALES[next], hasCurrency(tokens, i + 2) ? 'high' : 'medium', t + ' ' + next); continue; }
        if (TIME_BEFORE.indexOf(tokens[i - 1]) >= 0) continue;
        add(val, conf, t);
        continue;
      }

      // أرقام بالكلمات
      var bw = baseWord(t);
      if (!bw) continue;
      if (TIME_BEFORE.indexOf(tokens[i - 1]) >= 0) continue;
      var seq = [bw], j = i + 1;
      while (j < tokens.length) {
        var nb = baseWord(tokens[j]);
        if (!nb) break;
        if (SCALES[nb] && !isConj(tokens[j])) { seq.push(nb); j++; continue; }
        if (!isConj(tokens[j])) break;
        seq.push(nb); j++;
        if (seq.length > 8) break;
      }
      var v = seqValue(seq);
      var cur = hasCurrency(tokens, j);
      if (cur) add(v, 'high', seq.join(' '));
      else if (!hasDigits && v >= 5 && i > 0) add(v, 'medium', seq.join(' '));
      i = j - 1;
    }
    return out;
  }

  var CATS = [
    { id: 'transport', kw: ['بنزين', 'بنزينه', 'محطه', 'ميكروباص', 'توك توك', 'تكتك', 'تاكسي', 'اوبر', 'كريم', 'مترو', 'اتوبيس', 'باص', 'قطر', 'باركينج', 'سولار', 'زيت عربيه', 'صيانه عربيه', 'غسيل عربيه', 'سواق', 'مشاوير', 'مواصلات'] },
    { id: 'food', kw: ['اكل', 'مطعم', 'فطار', 'فطور', 'غدا', 'غداء', 'عشا', 'عشاء', 'كشري', 'فول', 'طعميه', 'ساندوتش', 'بيتزا', 'برجر', 'فراخ', 'لحمه', 'سمك', 'دليفري', 'شاورما', 'مكرونه', 'وجبه', 'سناك', 'اكل وشرب', 'عشا'] },
    { id: 'coffee', kw: ['قهوه', 'كافيه', 'كافي', 'نسكافيه', 'شاي', 'لاتيه', 'كابتشينو', 'اسبرسو', 'عصير', 'مشروب', 'ستاربكس', 'قهوه وكافيهات'] },
    { id: 'grocery', kw: ['سوبر ماركت', 'سوبرماركت', 'بقاله', 'بقال', 'خضار', 'فاكهه', 'فواكه', 'جبنه', 'لبن', 'بيض', 'عيش', 'خبز', 'كارفور', 'هايبر', 'ماركت', 'بنده', 'سكر', 'منظفات', 'طلبات البيت', 'سوبر', 'بقاله وسوبر ماركت'] },
    { id: 'bills', kw: ['فاتوره', 'فواتير', 'كهربا', 'غاز', 'مياه', 'انترنت', 'نت', 'واي فاي', 'اشتراك', 'تليفون', 'موبايل', 'شحن', 'رصيد', 'تامين', 'فواتير واشتراكات'] },
    { id: 'health', kw: ['دوا', 'دواء', 'صيدليه', 'صيدلي', 'دكتور', 'دكتوره', 'عياده', 'كشف', 'تحاليل', 'مستشفي', 'اسنان', 'ضرس', 'علاج', 'فيتامين', 'نضاره', 'صحه'] },
    { id: 'education', kw: ['كورس', 'كتاب', 'كتب', 'مدرسه', 'دروس', 'جامعه', 'تعليم', 'محاضره', 'شهاده', 'تعليم'] },
    { id: 'clothes', kw: ['هدوم', 'لبس', 'ملابس', 'قميص', 'تيشيرت', 'بنطلون', 'جزمه', 'حزام', 'جاكيت', 'هديه', 'ملابس'] },
    { id: 'fun', kw: ['سينما', 'فيلم', 'لعبه', 'العاب', 'خروجه', 'حفله', 'بلايستيشن', 'نتفليكس', 'ترفيه', 'فسحه', 'ترفيه'] },
    { id: 'home', kw: ['ايجار', 'صيانه', 'سباك', 'كهربائي', 'نجار', 'تنظيف', 'ادوات', 'موبليات', 'ستاير', 'دهان', 'تصليح', 'بيت', 'ايجار الشقه'] },
    { id: 'family', kw: ['تحويل', 'اهلي', 'ماما', 'بابا', 'اخويا', 'اختي', 'مصروف البيت', 'سلفه', 'دين', 'عيله'] },
    { id: 'other', kw: ['مصاريف', 'متنوع', 'حاجه', 'حاجات'] }
  ];

  var INCOME_KW = ['قبضت', 'قبض', 'مرتب', 'راتب', 'دخل', 'استلمت', 'مكافاه', 'بونص', 'فريلانس', 'ايراد', 'بيعت', 'كسبت'];

  function stripAl(norm) {
    return norm.split(' ').map(function (w) {
      return w.length > 3 && w.slice(0, 2) === 'ال' ? w.slice(2) : w;
    }).join(' ');
  }

  function suggestCategory(norm) {
    var hay = ' ' + norm + ' ' + stripAl(norm) + ' ';
    var best = null, bestScore = 0, tie = false;
    for (var i = 0; i < CATS.length; i++) {
      var c = CATS[i], score = 0;
      for (var k = 0; k < c.kw.length; k++) {
        if (hay.indexOf(' ' + c.kw[k] + ' ') >= 0) score++;
      }
      if (score > bestScore) { bestScore = score; best = c.id; tie = false; }
      else if (score === bestScore && score > 0 && best && c.id !== best) tie = true;
    }
    if (!best || tie) return { categoryId: null, confidence: 'low' };
    return { categoryId: best, confidence: 'high' };
  }

  function parse(text) {
    var norm = normalize(text);
    var tokens = norm ? norm.split(' ') : [];
    var amounts = extractAmounts(norm);
    var hay = ' ' + norm + ' ' + stripAl(norm) + ' ';
    var incomeHit = INCOME_KW.some(function (k) { return hay.indexOf(' ' + k + ' ') >= 0; });
    var cat = suggestCategory(norm);

    var chosen = null, ambiguous = false;
    if (amounts.length === 1) chosen = amounts[0];
    else if (amounts.length > 1) {
      var highs = amounts.filter(function (a) { return a.confidence === 'high'; });
      if (highs.length === 1) chosen = highs[0];
      else { chosen = (highs[0] || amounts[0]); ambiguous = true; }
    }

    return {
      normalized: norm,
      type: incomeHit ? 'income' : 'expense',
      amount: chosen ? chosen.value : null,
      amountConfidence: !chosen ? 'none' : (ambiguous ? 'low' : chosen.confidence),
      amountCandidates: amounts.map(function (a) { return a.value; }),
      categoryId: incomeHit ? 'salary' : cat.categoryId,
      categoryConfidence: incomeHit ? 'high' : cat.confidence,
      tokens: tokens
    };
  }

  return { parse: parse, normalize: normalize, CATS: CATS };
});
