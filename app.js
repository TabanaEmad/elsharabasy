/* الشرشابي — تطبيق الموقع
   كل البيانات بتتقرا من data.json وقت التشغيل. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var CART_KEY = 'sh.cart.v2';
  var FAV_KEY = 'sh.fav.v2';
  var CUSTOMER_KEY = 'sh.customer.v2';
  var MY_KEY = 'sh.myorders.v1';

  var D = null;
  var RAW = null;
  var root = $('#root');

  /* ---------- الشحن (الشحن بيتقرا من data.json → shipping) ---------- */
  var SHIP_FALLBACK = {
    updated: '', minOrder: 0, freeOver: 0,
    note: 'الشحن للقطع الجاهزة. القطع الكبيرة أو المقاسات الخاصة بيتأكد سعر شحنها مع الورشة قبل التصنيع.',
    lead: 'بنشحن لكل محافظات مصر. سعر الشحن بيتحدد حسب المحافظة.',
    zones: [
      { id: 'cairo', name: 'القاهرة والجيزة', price: 60, days: '١–٣ أيام عمل', govs: ['القاهرة', 'الجيزة'] },
      { id: 'qalyubia', name: 'القليوبية', price: 70, days: '١–٣ أيام عمل', govs: ['القليوبية'] },
      { id: 'alex', name: 'الإسكندرية', price: 90, days: '٢–٤ أيام عمل', govs: ['الإسكندرية'] },
      { id: 'delta', name: 'الدلتا', price: 90, days: '٢–٤ أيام عمل', govs: ['المنوفية', 'الغربية', 'الدقهلية', 'الشرقية', 'البحيرة', 'كفر الشيخ', 'دمياط'] },
      { id: 'canal', name: 'القناة', price: 100, days: '٣–٥ أيام عمل', govs: ['بورسعيد', 'الإسماعيلية', 'السويس'] },
      { id: 'north-said', name: 'شمال الصعيد', price: 110, days: '٣–٥ أيام عمل', govs: ['الفيوم', 'بني سويف', 'المنيا'] },
      { id: 'mid-said', name: 'وسط الصعيد', price: 130, days: '٤–٦ أيام عمل', govs: ['أسيوط', 'سوهاج', 'قنا'] },
      { id: 'south-said', name: 'جنوب الصعيد والبحر الأحمر', price: 150, days: '٤–٧ أيام عمل', govs: ['الأقصر', 'أسوان', 'البحر الأحمر'] },
      { id: 'sinai', name: 'سيناء', price: 150, days: '٤–٧ أيام عمل', govs: ['شمال سيناء', 'جنوب سيناء'] },
      { id: 'west', name: 'مطروح والوادي الجديد', price: 170, days: '٥–٨ أيام عمل', govs: ['مطروح', 'الوادي الجديد'] }
    ]
  };
  function shipCfg() {
    var s = (D && D.shipping) || {};
    var out = {};
    Object.keys(SHIP_FALLBACK).forEach(function (k) { out[k] = SHIP_FALLBACK[k]; });
    Object.keys(s).forEach(function (k) { out[k] = s[k]; });
    if (!out.zones || !out.zones.length) out.zones = SHIP_FALLBACK.zones;
    return out;
  }
  function shipGovList() {
    var out = [];
    shipCfg().zones.forEach(function (z) {
      (z.govs || []).forEach(function (g) { out.push({ gov: g, zone: z }); });
    });
    return out;
  }
  /* سعر الشحن بيتعرض للزبون بس لو الورشة أكدته لمحافظة بعينها من /admin.
     أي محافظة لسه تقديرية = «بيتحدد مع الورشة». */
  function shipFor(gov) {
    var hit = null, cfg = shipCfg();
    shipGovList().forEach(function (x) { if (x.gov === gov) hit = x; });
    if (!hit) return { gov: gov, price: 0, days: '', zone: null };
    var z = hit.zone, conf = (cfg.govConfirmed || {})[gov];
    var p = 0;
    if (conf) {
      var gp = (z.govPrices || {})[gov];
      p = Number(gp != null ? gp : z.price) || 0;
    }
    return { gov: gov, price: p, days: z.days || '', zone: z };
  }
  function shipMinPrice() {
    var p = shipGovList().map(function (x) { return shipFor(x.gov).price; }).filter(function (n) { return n > 0; });
    return p.length ? Math.min.apply(null, p) : 0;
  }
  function shipCalc(subtotal, gov) {
    var c = shipCfg(), s = shipFor(gov || ''), sub = Number(subtotal) || 0;
    var free = Number(c.freeOver) > 0 && sub > 0 && sub >= Number(c.freeOver);
    var fee = free ? 0 : s.price;
    return { fee: fee, free: free, days: s.days, gov: s.gov, subtotal: sub, total: sub > 0 ? sub + fee : 0 };
  }


  /* ---------- اللغة والمظهر ---------- */
  var LANG = readLS('sh.lang', 'ar') === 'en' ? 'en' : 'ar';
  var THEME_KEY = 'sh.theme';
  var EN = (window.SH_I18N && window.SH_I18N.en) || {};
  var RULES = (window.SH_I18N && window.SH_I18N.rules) || [];

  function t(s) {
    if (LANG !== 'en' || s == null) return s;
    var k = String(s), flat = k.replace(/\s+/g, ' ').trim();
    if (EN[k]) return EN[k];
    if (EN[flat]) return EN[flat];
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(flat)) return flat.replace(RULES[i][0], RULES[i][1]);
    return s;
  }
  function trDom(el) {
    if (LANG !== 'en' || !el) return;
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = w.nextNode())) nodes.push(n);
    nodes.forEach(function (node) {
      var v = node.nodeValue;
      if (!v || !/[\u0600-\u06FF]/.test(v)) return;
      var trimmed = v.trim();
      if (!trimmed) return;
      var en = t(trimmed);
      if (en && en !== trimmed) node.nodeValue = v.replace(trimmed, en);
    });
    Array.prototype.forEach.call(el.querySelectorAll('[placeholder],[aria-label],[title],[alt]'), function (node) {
      ['placeholder', 'aria-label', 'title', 'alt'].forEach(function (a) {
        var v = node.getAttribute(a);
        if (!v || !/[\u0600-\u06FF]/.test(v)) return;
        var en = t(v.trim());
        if (en && en !== v) node.setAttribute(a, en);
      });
    });
  }
  function deepLocalize(o) {
    if (!o || typeof o !== 'object') return;
    Object.keys(o).forEach(function (k) {
      if (/_en$/.test(k)) return;
      var v = o[k], e = o[k + '_en'];
      if (typeof v === 'string') {
        if (typeof e === 'string' && e.trim()) o[k] = e;
      } else if (Array.isArray(v) && Array.isArray(e) && e.length === v.length) {
        o[k] = e;
      } else if (v && typeof v === 'object') deepLocalize(v);
    });
  }
  function dataForLang() {
    if (!RAW) return D;
    var copy = JSON.parse(JSON.stringify(RAW));
    if (LANG === 'en') deepLocalize(copy);
    return copy;
  }
  function applyLang() {
    var h = document.documentElement;
    h.setAttribute('lang', LANG === 'en' ? 'en' : 'ar');
    h.setAttribute('dir', LANG === 'en' ? 'ltr' : 'rtl');
  }
  function themeValue() {
    var saved = '';
    try { saved = localStorage.getItem(THEME_KEY) || ''; } catch (e) {}
    if (saved === 'dark' || saved === 'light') return saved;
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  function applyTheme() {
    var v = themeValue();
    document.documentElement.setAttribute('data-theme', v);
    var m = document.querySelector('meta[name=theme-color]');
    if (m) m.setAttribute('content', v === 'dark' ? '#14130f' : '#3d4749');
    return v;
  }
  function toggleTheme() {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    applyTheme();
  }
  function setLang(l) {
    LANG = l === 'en' ? 'en' : 'ar';
    writeLS('sh.lang', LANG);
    applyLang();
    if (RAW) { D = dataForLang(); window.SH_DATA = D; }
    render();
  }
  var cart = readLS(CART_KEY, []);
  var favs = readLS(FAV_KEY, []);
  var customer = readLS(CUSTOMER_KEY, {});

  function myOrders() { return readLS(MY_KEY, []); }
  function saveMyOrder(o) {
    var list = myOrders().filter(function (x) { return x.code !== o.code; });
    list.unshift(o);
    writeLS(MY_KEY, list.slice(0, 40));
  }
  function readLS(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { return (Number(n) || 0).toLocaleString(LANG === 'en' ? 'en-US' : 'ar-EG'); }
  function curLabel() { return LANG === 'en' ? 'EGP' : ((D && D.settings && D.settings.currency) || 'ج.م'); }
  /* السعر بيظهر للزبون لو وفقط لو عماد أكّده من /admin — يعني الحقل price_source موجود.
     أي سعر لسه من غير تأكيد بيتحول 0 = «السعر عند الطلب». مفيش أي قرار من الكود. */
  var FORCE_SHOW_ALL_PRICES = false; /* true = اعرض أي سعر في الداتا مهما كان (طوارئ فقط) */
  function applyPricePolicy(d) {
    if (!d) return d;
    (d.products || []).forEach(function (p) {
      if (FORCE_SHOW_ALL_PRICES) return;
      if (!p.price_source) p.price = 0;
      (p.variants || []).forEach(function (v) {
        if (v.custom) { v.price = 0; return; }
        if (!v.price_source) v.price = 0;
      });
    });
    return d;
  }
  function money(n) { return Number(n) > 0 ? num(n) + ' ' + curLabel() : t('السعر عند الطلب'); }
  function dayLabel(v) {
    if (!v) return '';
    var d = new Date(v);
    if (isNaN(d.getTime())) return '';
    return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
  }
  function money0(n) { return num(Number(n) || 0) + ' ' + curLabel(); }
  function methodLabel(m) {
    var x = { instapay: 'إنستاباي', vodafone: 'فودافون كاش', cash: 'كاش', other: 'تاني' };
    return t(x[m] || m || '—');
  }
  function img(p) { return p ? String(p) : 'img/steel-plate-400.webp'; }

  /* ---------- data helpers ---------- */
  function products() {
    return (D.products || []).filter(function (p) { return !p.hidden; }).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function product(id) {
    var list = D.products || [], i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function collections() {
    return (D.collections || []).filter(function (c) { return !c.hidden; }).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function coll(id) {
    var list = D.collections || [], i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function variantsOf(p) {
    if (!p) return [];
    if (p.variants && p.variants.length) {
      return p.variants.map(function (v, i) {
        return { i: i, size: v.size || '', price: Number(v.price) || 0, available: v.available !== false, custom: !!v.custom };
      });
    }
    var base = Number(p.price) || 0;
    return (p.options || []).map(function (o, i) {
      return { i: i, size: o, price: base, available: true, custom: /خاص|تاني|أخرى/.test(o) };
    });
  }
  function pricedVariants(p) { return variantsOf(p).filter(function (v) { return v.price > 0; }); }
  function priceLabel(p) {
    var pv = pricedVariants(p);
    if (!pv.length) return money(Number(p.price) > 0 ? p.price : 0);
    var min = Math.min.apply(null, pv.map(function (v) { return v.price; }));
    var max = Math.max.apply(null, pv.map(function (v) { return v.price; }));
    if (min === max) return money(min);
    return t('من') + ' ' + money(min);
  }

  function inColl(cid) { return products().filter(function (p) { return p.collection === cid; }); }
  function wa(extra) {
    var b = D.brand;
    return 'https://wa.me/' + (b.whatsapp || '') + (extra ? '?text=' + encodeURIComponent(extra) : '');
  }
  function tel() { return 'tel:' + (D.brand.phoneIntl || D.brand.phone || ''); }
  function mapUrl() { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(D.brand.mapQuery || D.brand.addresses[0].text); }

  /* ---------- cart ---------- */
  function cartCount() { return cart.reduce(function (n, l) { return n + (Number(l.qty) || 0); }, 0); }
  function cartTotal() { return cart.reduce(function (n, l) { return n + (Number(l.price) || 0) * (Number(l.qty) || 0); }, 0); }
  function saveCart() { writeLS(CART_KEY, cart); paintCartCount(); }
  function addToCart(p, size, qty, custom) {
    var key = p.id + '|' + (size || '') + (custom ? '|' + (custom.place || '') : '');
    var hit = cart.filter(function (l) { return l.key === key; })[0];
    if (hit) hit.qty += qty;
    else cart.push({ key: key, id: p.id, title: p.title, size: size || '', price: Number(p.price) || 0, image: (p.images || [])[0] || '', qty: qty, custom: custom || null });
    saveCart(); renderCart(); toast('اتضافت للسلة', 'شوف السلة', '#/cart');
  }
  function setQty(key, q) {
    cart = cart.map(function (l) { return l.key === key ? Object.assign({}, l, { qty: Math.max(1, Math.min(20, q)) }) : l; });
    saveCart(); renderCart(); if (route().name === 'cart') render();
  }
  function removeLine(key) { cart = cart.filter(function (l) { return l.key !== key; }); saveCart(); renderCart(); if (route().name === 'cart') render(); }
  function clearCart() { cart = []; saveCart(); renderCart(); if (route().name === 'cart') render(); }
  function paintCartCount() {
    var n = cartCount();
    var d = $('#cartDot');
    if (d) { d.textContent = n; d.hidden = !n; }
  }

  /* ---------- toast ---------- */
  var toastT = null;
  function toast(msg, linkText, href) {
    var el = $('#toast');
    el.innerHTML = '<span>' + esc(t(msg)) + '</span>' + (linkText ? '<a href="' + esc(href || '#') + '">' + esc(t(linkText)) + '</a>' : '');
    el.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.classList.remove('on'); }, 4200);
  }

  /* ---------- router ---------- */
  function route() {
    var h = (location.hash || '#/').replace(/^#/, '');
    var q = {};
    var qi = h.indexOf('?');
    if (qi >= 0) { h.slice(qi + 1).split('&').forEach(function (kv) { var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); }); h = h.slice(0, qi); }
    var parts = h.split('/').filter(Boolean);
    if (!parts.length) return { name: 'home', q: q };
    if (parts[0] === 'c' && parts[1]) return { name: 'collection', id: parts[1], q: q };
    if (parts[0] === 'p' && parts[1]) return { name: 'product', id: parts[1], q: q };
    if (['cart', 'order', 'confirm', 'done', 'track', 'myorders', 'shipping', 'returns', 'about', 'faq', 'contacts', 'privacy', 'terms', 'favorites', 'search', 'products'].indexOf(parts[0]) >= 0) return { name: parts[0], q: q };
    return { name: '404', q: q };
  }

  function go(hash) { location.hash = hash; }

  /* ---------- chrome (header/footer) ---------- */
  function header() {
    var r = route();
    var nav = collections().slice(0, 4).map(function (c) {
      var on = (r.name === 'collection' && r.id === c.id) ? ' class="on"' : '';
      return '<a href="#/c/' + esc(c.id) + '"' + on + '>' + esc(c.name) + '</a>';
    }).join('');
    return '' +
      '<div class="strip">' + esc(D.brand.announce || '') + ' <span class="strip__dot">·</span> <a href="#/about">' + esc(t('الورشة')) + '</a></div>' +
      '<header class="hdr"><div class="hdr__in">' +
        '<a class="logo" href="#/"><b>' + esc(D.brand.name) + '</b><span>' + esc(D.brand.sub) + '</span></a>' +
        '<nav class="hdr__nav">' + nav + '</nav>' +
        '<div class="hdr__side">' +
          '<button class="iconbtn langbtn" id="langBtn" aria-label="اللغة">' + (LANG === 'en' ? 'ع' : 'EN') + '</button>' +
          '<button class="iconbtn" id="themeBtn" aria-label="الوضع الليلي">' + icon(document.documentElement.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon') + '</button>' +
          '<button class="iconbtn" id="searchBtn" aria-label="بحث">' + icon('search') + '</button>' +
          '<a class="iconbtn" href="#/favorites" aria-label="المفضلة">' + icon('heart') + '</a>' +
          '<button class="iconbtn" id="cartBtn" aria-label="السلة">' + icon('bag') + '<span class="dot" id="cartDot" hidden>0</span></button>' +
        '</div>' +
      '</div></header>';
  }

  function footer() {
    var links = collections().map(function (c) { return '<li><a href="#/c/' + esc(c.id) + '">' + esc(c.name) + '</a></li>'; }).join('');
    var addrs = (D.brand.addresses || []).map(function (a) { return '<li>' + esc(a.text) + '</li>'; }).join('');
    return '' +
      '<footer class="foot"><div class="wrap"><div class="foot__grid">' +
        '<div><h4>' + esc(D.brand.name) + ' · ' + esc(D.brand.sub) + '</h4>' +
          '<ul><li>' + esc(D.brand.tagline || '') + '</li><li><a href="' + tel() + '"><span>' + esc(t('تليفون')) + ':</span> ' + esc(D.brand.phone) + '</a></li>' + addrs + '</ul></div>' +
        '<div><h4>المتجر</h4><ul><li><a href="#/products">كل المنتجات</a></li>' + links + '</ul></div>' +
        '<div><h4>الورشة</h4><ul>' +
          '<li><a href="#/about">عن الشرشابي</a></li>' +
          '<li><a href="#/faq">أسئلة متكررة</a></li>' +
          '<li><a href="#/shipping">الشحن والاسترجاع</a></li>' +
          '<li><a href="#/contacts">تواصل</a></li>' +
          '<li><a href="#/track">متابعة طلب</a></li>' +
          '<li><a href="#/myorders">طلباتي</a></li>' +
        '</ul></div>' +
      '</div><div class="foot__bot"><span>© ' + esc(D.brand.name) + ' — <span>' + esc(t('كل الحقوق محفوظة')) + '</span></span>' +
        '<span class="row" style="gap:12px"><a href="#/shipping">الشحن والاسترجاع</a><a href="#/returns">سياسة الاسترجاع</a><a href="#/privacy">سياسة الخصوصية</a><a href="#/terms">الشروط</a>' +
        '<span class="pay">' + esc(t('الدفع')) + ' ' + (D.brand.payments || []).join(' · ') + '</span></span></div>' +
      '</div></footer>';
  }

  function shell(inner) {
    return header() + '<main id="main">' + inner + '</main>' + footer() +
      '<a class="fab" href="' + wa('مرحبا، عايز أسأل عن ' + D.brand.name) + '" target="_blank" rel="noopener" aria-label="واتساب">' + icon('wa') + '</a>' +
      '<div class="scrim" id="scrim"></div>' +
      '<aside class="drawer" id="drawer" aria-label="السلة">' +
        '<div class="drawer__h"><b>السلة</b><button class="iconbtn" id="drawerX" aria-label="إغلاق">✕</button></div>' +
        '<div class="drawer__b" id="cartBody"></div>' +
        '<div class="drawer__f" id="cartFoot"></div>' +
      '</aside>' +
      '<div class="toast" id="toast"></div>';
  }

  function icon(name) {
    var p = {
      search: '<path d="M11 4a7 7 0 1 0 4.2 12.6l4.3 4.3 1.4-1.4-4.3-4.3A7 7 0 0 0 11 4Zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z"/>',
      heart: '<path d="M12 20s-7-4.4-7-9.2A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.8C19 15.6 12 20 12 20Z" fill="none" stroke="currentColor" stroke-width="1.7"/>',
      bag: '<path d="M6 8h12l-1 12H7L6 8Zm3 0V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
      wa: '<path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3Zm4.6 12.2c-.2.6-1.2 1.1-1.7 1.1-.5 0-2-.5-3.6-2-1.6-1.6-2.1-3.1-2.1-3.6s.5-1.5 1.1-1.7c.2-.1.5 0 .6.2l.7 1.4c.1.2 0 .4-.1.5l-.4.5c.6 1 1.4 1.8 2.4 2.4l.5-.4c.1-.1.3-.2.5-.1l1.4.7c.2.1.3.4.2.6Z" fill="currentColor"/>',
      moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
      truck: '<path d="M2.5 7.5h10.5v7.5H2.5V7.5Zm10.5 3h3.6l2.9 2.9v1.6h-6.5v-4.5Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="6" cy="17.2" r="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="16.8" cy="17.2" r="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/>',
      sun: '<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
    }[name] || '';
    return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' + p + '</svg>';
  }

  /* ---------- cart drawer paint ---------- */
  function renderCart() {
    var body = $('#cartBody'), foot = $('#cartFoot');
    if (!body) return;
    if (!cart.length) {
      body.innerHTML = '<div class="empty"><b>السلة فاضية</b>لسه مفيش قطع. ابدأ من المتجر.</div>';
      foot.innerHTML = '<a class="btn btn--block" href="#/c/' + (collections()[0] ? collections()[0].id : '') + '" data-close>شوف القطع</a>';
    } else {
      body.innerHTML = cart.map(function (l) {
        return '<div class="line"><div class="line__img"><img src="' + esc(img(l.image)) + '" alt=""></div>' +
          '<div class="line__b"><b>' + esc(l.title) + '</b>' + (l.size ? '<span>' + esc(l.size) + '</span>' : '') + (l.custom ? '<span class="line__meta">' + esc(lineMeta(l)) + '</span>' : '') +
          '<div class="row" style="gap:8px;margin-top:6px"><div class="qty" style="height:34px"><button data-q="-" data-key="' + esc(l.key) + '" aria-label="أقل">−</button><span style="min-width:26px;font-size:13px">' + l.qty + '</span><button data-q="+" data-key="' + esc(l.key) + '" aria-label="أكتر">+</button></div>' +
          '<span class="tiny muted">' + money(l.price * l.qty) + '</span></div></div>' +
          '<button class="line__x" data-x="' + esc(l.key) + '" aria-label="حذف">✕</button></div>';
      }).join('');
      foot.innerHTML = '<div class="between" style="margin-bottom:10px"><span class="muted tiny">الإجمالي</span><b>' + money(cartTotal()) + '</b></div>' +
        (cartTotal() === 0 ? '<div class="tiny muted" style="margin-bottom:10px">السعر النهائي بيتحدد بعد مراجعة الورشة للمقاس والتشطيب.</div>' : '') +
        '<a class="btn btn--primary btn--block" href="#/order" data-close>إرسال الطلب للمراجعة</a>' +
        '<a class="btn btn--ghost btn--block" href="#/cart" data-close style="margin-top:8px">مراجعة السلة</a>';
    }
    paintCartCount();
    trDom(body); trDom(foot);
  }

  function openDrawer() { $('#scrim').classList.add('on'); $('#drawer').classList.add('on'); }
  function closeDrawer() { $('#scrim').classList.remove('on'); $('#drawer').classList.remove('on'); }

  /* ---------- product card ---------- */
  function card(p) {
    var isFav = favs.indexOf(p.id) >= 0;
    return '<article class="pc"><a href="#/p/' + esc(p.id) + '" class="pc__img">' +
      '<img src="' + esc(img((p.images || [])[0])) + '" alt="' + esc(p.title) + '" loading="lazy">' +
      (p.featured ? '<span class="badge badge--gold">مختار من الورشة</span>' : '') +
      '</a>' +
      '<button class="fav' + (isFav ? ' on' : '') + '" data-fav="' + esc(p.id) + '" aria-label="المفضلة">' + icon('heart') + '</button>' +
      '<div class="pc__b"><a href="#/p/' + esc(p.id) + '"><b>' + esc(p.title) + '</b></a>' +
      '<span class="pc__meta">' + esc(p.size || '') + '</span>' +
      '<span class="pc__price">' + priceLabel(p) + '</span></div></article>';
  }

  /* ---------- views ---------- */
  function viewHome() {
    var cols = collections().map(function (c) {
      return '<a class="coll" href="#/c/' + esc(c.id) + '"><img src="' + esc(img(c.image)) + '" alt="' + esc(c.name) + '" loading="lazy">' +
        '<div class="coll__b"><b>' + esc(c.name) + '</b><span>' + esc(c.short || '') + '</span></div></a>';
    }).join('');
    var feat = products().filter(function (p) { return p.featured; });
    if (feat.length < 3) feat = products().slice(0, 4);
    var steps = (D.home.steps || []).map(function (s, i) {
      return '<div class="step"><em>0' + (i + 1) + '</em><b>' + esc(s.title) + '</b><p>' + esc(s.text) + '</p></div>';
    }).join('');
    return '<div class="wrap">' +
      '<section class="hero"><div class="hero__grid">' +
        '<div><div class="kicker">' + esc(D.home.heroKicker) + '</div>' +
          '<h1>' + esc(D.home.heroTitle) + '</h1>' +
          '<p>' + esc(D.home.heroText) + '</p>' +
          '<div class="hero__badges"><span>مقاس على المكان</span><span>تشطيب مصقول أو PVD</span><span>تصنيع بعد التأكيد</span></div>' +
          '<div class="row" style="margin-top:18px;gap:10px;flex-wrap:wrap">' +
            '<a class="btn btn--primary" href="#/c/' + (collections()[0] ? collections()[0].id : '') + '">شوف القطع</a>' +
            '<a class="btn" href="' + wa('مرحبا، عايز أطلب مقاس خاص') + '" target="_blank" rel="noopener">اطلب مقاس</a>' +
          '</div>' +
          '<div class="hero__note">' + esc(D.home.heroNote) + '</div>' +
        '</div>' +
        '<div class="hero__media"><img src="' + esc(img(D.home.heroImage)) + '" alt="' + esc(D.brand.name) + '"></div>' +
      '</div></section>' +
      '<section class="sec"><div class="sec__head"><h2>المجموعات</h2><a class="more" href="#/c/' + (collections()[0] ? collections()[0].id : '') + '">الكل</a></div>' +
        '<div class="colls">' + cols + '</div></section>' +
      '<section class="sec"><div class="sec__head"><h2>مختار من الورشة</h2></div><div class="grid">' + feat.map(card).join('') + '</div></section>' +
      '<section class="sec"><div class="card pad"><div class="kicker">' + esc(D.home.materialTitle) + '</div>' +
        '<h2 style="margin-top:8px;font-size:20px">' + esc(D.home.materialLead) + '</h2>' +
        '<p class="muted" style="margin-top:8px;max-width:62ch">' + esc(D.home.materialText) + '</p></div></section>' +
      '<section class="sec"><div class="sec__head"><h2>إزاي بنشتغل</h2></div><div class="steps">' + steps + '</div></section>' +
      '</div>';
  }

  function viewProducts(q) {
    var cid = (q && q.c) || '';
    var all = products();
    var list = all.filter(function (p) { return !cid || p.collection === cid; });
    var chips = '<a class="size' + (cid ? '' : ' on') + '" href="#/products">الكل</a>' +
      collections().map(function (x) {
        return '<a class="size' + (x.id === cid ? ' on' : '') + '" href="#/products?c=' + esc(x.id) + '">' + esc(x.name) + '</a>';
      }).join('');
    return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>كل المنتجات</span></div>' +
      '<div class="between" style="margin:6px 0 14px"><div><h1 style="font-size:24px">كل المنتجات</h1>' +
      '<p class="muted tiny" style="margin-top:4px">' + list.length + ' قطعة من الورشة — كلها تتعمل على مقاس المكان.</p></div></div>' +
      '<div class="sizes" style="margin-bottom:18px">' + chips + '</div>' +
      (list.length ? '<div class="grid">' + list.map(card).join('') + '</div>' : '<div class="empty"><b>مفيش قطع في القسم ده لسه</b>شوف «الكل».</div>') +
      '</div>';
  }

  function viewCollection(id) {
    var c = coll(id);
    if (!c) return view404();
    var list = inColl(id);
    var chips = collections().map(function (x) {
      return '<a class="size' + (x.id === id ? ' on' : '') + '" href="#/c/' + esc(x.id) + '">' + esc(x.name) + '</a>';
    }).join('');
    return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>' + esc(c.name) + '</span></div>' +
      '<div class="between" style="margin:6px 0 14px"><div><h1 style="font-size:24px">' + esc(c.name) + '</h1>' +
      '<p class="muted tiny" style="margin-top:4px;max-width:60ch">' + esc(c.text || '') + '</p></div></div>' +
      '<div class="sizes" style="margin-bottom:18px">' + chips + '</div>' +
      (list.length ? '<div class="grid">' + list.map(card).join('') + '</div>' : '<div class="empty"><b>مفيش قطع هنا لسه</b>شوف المجموعات التانية.</div>') +
      '</div>';
  }

  function viewProduct(id) {
    var p = product(id);
    if (!p) return view404();
    var c = coll(p.collection);
    var allV = variantsOf(p);
    var vs = allV.filter(function (v) { return !v.custom; });
    var customVs = allV.filter(function (v) { return v.custom; });
    var opts = vs.map(function (v, i) {
      var first = vs.filter(function (x) { return x.available; })[0] === v;
      var pl = v.price > 0 ? money(v.price) : '';
      return '<button class="size size--v' + (first ? ' on' : '') + (v.available ? '' : ' size--off') + '" data-opt="' + esc(v.size) + '" data-price="' + v.price + '" data-idx="' + v.i + '"' + (v.available ? '' : ' disabled') + '>' +
        '<b>' + esc(v.size) + '</b>' + (v.available ? (pl ? '<span>' + esc(pl) + '</span>' : '') : '<span>خلص</span>') + '</button>';
    }).join('');
    var firstV = vs.filter(function (x) { return x.available; })[0] || vs[0] || { price: 0, custom: false, size: '' };
    var specs = (p.specs || []).map(function (s) { return '<div><dt>' + esc(s.label) + '</dt><dd>' + esc(s.value) + '</dd></div>'; }).join('');
    var imgs = (p.images || []).length ? p.images : ['img/steel-plate-400.webp'];
    var thumbs = imgs.length > 1 ? '<div class="gal__thumbs">' + imgs.map(function (s, i) {
      return '<button data-th="' + i + '" class="' + (i === 0 ? 'on' : '') + '"><img src="' + esc(img(s)) + '" alt=""></button>';
    }).join('') + '</div>' : '';
    var related = products().filter(function (x) { return x.collection === p.collection && x.id !== p.id; }).slice(0, 4);
    if (related.length < 2) related = products().filter(function (x) { return x.id !== p.id; }).slice(0, 4);
    return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span>' +
      (c ? '<a href="#/c/' + esc(c.id) + '">' + esc(c.name) + '</a><span>/</span>' : '') +
      '<span>' + esc(p.title) + '</span></div>' +
      '<div class="pdp">' +
        '<div><div class="gal__main" id="galMain"><img src="' + esc(img(imgs[0])) + '" alt="' + esc(p.title) + '"></div>' + thumbs + '</div>' +
        '<div>' +
          (c ? '<div class="kicker">' + esc(c.name) + '</div>' : '') +
          '<h1 class="pdp__title" style="margin-top:6px">' + esc(p.title) + '</h1>' +
          '<div class="pdp__sub">' + esc(p.short || '') + '</div>' +
          '<div style="margin-top:14px" class="price" id="pdpPrice">' + (firstV.price > 0 ? money(firstV.price) : money(0)) +
            (firstV.price > 0 ? '<small>' + esc(firstV.size || '') + '</small>' : '<small>' + (firstV.custom ? 'المقاس ده بيتحدد مع الورشة' : 'بيتحدد بعد مراجعة المقاس والتشطيب') + '</small>') + '</div>' +
          (opts ? '<div class="fieldset"><div class="fieldset__lbl"><span>المقاسات المتاحة</span><a href="' + wa('عايز أعرف مقاس ' + p.title) + '" target="_blank" rel="noopener">مش لاقي مقاسك؟</a></div><div class="sizes" id="optWrap">' + opts + '</div></div>' : '') +
          '<div class="fieldset custombox"><div class="fieldset__lbl"><span>مقاس على مزاجك</span></div>' +
            '<p class="hint" style="margin-bottom:10px">مش لاقي مقاسك؟ قولنا المكان والأبعاد واللون، والورشة تراجعهم وتبعتلك السعر قبل التصنيع.</p>' +
            '<div class="cgrid">' +
              '<label class="cfield cfield--wide"><span>مكان التركيب</span><input class="inp" id="cplace" placeholder="مثال: صالة الدور الأول، جنب الشباك"></label>' +
              '<label class="cfield"><span>العرض (سم)</span><input class="inp" id="cw" inputmode="numeric" placeholder="120"></label>' +
              '<label class="cfield"><span>الطول (سم)</span><input class="inp" id="ch" inputmode="numeric" placeholder="80"></label>' +
              '<label class="cfield"><span>الارتفاع (سم) — اختياري</span><input class="inp" id="cd" inputmode="numeric" placeholder="75"></label>' +
              '<label class="cfield"><span>لون الاستانلس</span><select class="inp" id="ccolor">' + colorOpts() + '</select></label>' +
              '<label class="cfield" id="cotherWrap" hidden><span>اسم اللون</span><input class="inp" id="cother" placeholder="اكتب اللون"></label>' +
            '</div>' +
            '<button class="btn btn--primary btn--block" id="addCustom" data-id="' + esc(p.id) + '" style="margin-top:10px">أضف مقاس خاص للسلة</button>' +
            '<div class="tiny" id="cwMsg" style="margin-top:6px"></div>' +
          '</div>' +
          '<div class="fieldset"><div class="fieldset__lbl"><span>الكمية</span></div><div class="qty"><button id="qMinus" aria-label="أقل">−</button><span id="qVal">1</span><button id="qPlus" aria-label="أكتر">+</button></div></div>' +
          '<div class="buybar"><button class="btn btn--primary" id="addBtn" data-id="' + esc(p.id) + '">أضف للسلة</button>' +
            '<a class="btn" href="' + wa('مرحبا، عايز أستفسر عن ' + p.title) + '" target="_blank" rel="noopener" aria-label="واتساب">' + icon('wa') + '</a></div>' +
          '<ul class="assure">' +
            '<li>' + tick() + '<span>' + esc(D.brand.madeNote) + '</span></li>' +
            '<li>' + tick() + '<span>' + esc(D.brand.deliveryNote) + '</span></li>' +
            '<li>' + tick() + '<span>' + (LANG === 'en' ? 'Payment: ' + esc((D.brand.payments || []).join(' or ')) + ' once the workshop confirms.' : 'الدفع ' + esc((D.brand.payments || []).join(' أو ')) + ' بعد تأكيد الورشة.') + '</span></li>' +
          '</ul>' +
          '<a class="shipnote" href="#/shipping">' + icon('truck') + '<span>' + (shipMinPrice() > 0 ? 'الشحن من <b>' + money0(shipMinPrice()) + '</b> لكل محافظات مصر · ' : 'الشحن بيتحسب حسب المحافظة بعد تأكيد المقاس · ') + '<b>' + esc(t('الشحن والاسترجاع')) + '</b></span></a>' +
          '<div class="acc">' +
            '<details open><summary>الخامات والتشطيب</summary><div class="acc__b"><dl class="specs" style="margin:0">' + specs + '</dl></div></details>' +
            '<details><summary>المقاسات</summary><div class="acc__b">المقاسات المكتوبة بالسنتيمتر. أي مقاس تاني يتعمل على الطلب، وبيتأكد قبل التصنيع.</div></details>' +
            '<details><summary>التوصيل والتركيب</summary><div class="acc__b">' + esc(D.brand.deliveryNote) +
              '<div style="margin-top:8px"><a href="#/shipping" style="text-decoration:underline;color:var(--gold)">' + esc(t('الشحن والاسترجاع')) + '</a></div></div></details>' +
            '<details><summary>الدفع والتأكيد</summary><div class="acc__b">' + (LANG === 'en'
              ? esc((D.brand.payments || []).join(' or ')) + '. You send the transfer proof, the workshop checks it and confirms the order. Production does not start before that confirmation.'
              : esc((D.brand.payments || []).join(' أو ')) + '. تبعت إثبات التحويل، والورشة تراجعه وتأكد الطلب — التصنيع مايبدأش قبل التأكيد.') + '</div></details>' +
          '</div>' +
        '</div>' +
      '</div>' +
      (related.length ? '<section class="sec"><div class="sec__head"><h2>قطع قريبة</h2></div><div class="grid">' + related.map(card).join('') + '</div></section>' : '') +
      '<div class="mobilebuy"><div class="price" id="mobPrice">' + (firstV.price > 0 ? money(firstV.price) : money(0)) + '</div><button class="btn btn--primary" id="addBtn2" data-id="' + esc(p.id) + '">أضف للسلة</button></div>' +
      '</div>';
  }

  function colorOpts() {
    var cs = (D.brand.colors || []).slice();
    return cs.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '<option value="__other">لون تاني</option>';
  }
  function lineMeta(l) {
    if (!l.custom) return '';
    var c = l.custom, bits = [];
    if (c.place) bits.push('مكان: ' + c.place);
    var dims = (c.w || '؟') + ' × ' + (c.h || '؟') + (c.d ? ' × ' + c.d : '') + ' سم';
    bits.push(dims);
    if (c.color) bits.push('لون: ' + c.color);
    return bits.join(' · ');
  }

  function tick() { return '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }

  function viewCart() {
    if (!cart.length) return '<div class="wrap"><div class="empty" style="padding:60px 12px"><b>السلة فاضية</b>لسه مفيش قطع في السلة.<div style="margin-top:14px"><a class="btn btn--primary" href="#/">شوف القطع</a></div></div></div>';
    var lines = cart.map(function (l) {
      return '<div class="line" style="padding:14px 0"><div class="line__img" style="width:76px;height:76px"><img src="' + esc(img(l.image)) + '" alt=""></div>' +
        '<div class="line__b"><b>' + esc(l.title) + '</b>' + (l.size ? '<span>' + esc(l.size) + '</span>' : '') + (l.custom ? '<span class="line__meta">' + esc(lineMeta(l)) + '</span>' : '') +
        '<div class="row" style="gap:10px;margin-top:8px"><div class="qty" style="height:36px"><button data-q="-" data-key="' + esc(l.key) + '">−</button><span style="min-width:26px;font-size:13px">' + l.qty + '</span><button data-q="+" data-key="' + esc(l.key) + '">+</button></div>' +
        '<span class="tiny muted">' + money(l.price * l.qty) + '</span></div></div>' +
        '<button class="line__x" data-x="' + esc(l.key) + '">✕</button></div>';
    }).join('');
    return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>السلة</span></div>' +
      '<h1 style="font-size:24px;margin:6px 0 14px">السلة</h1>' +
      '<div class="checkout"><div class="card pad"><div>' + lines + '</div>' +
        '<div class="between" style="margin-top:14px"><a class="tiny muted" href="#/" style="text-decoration:underline">كمّل تسوق</a>' +
        '<button class="btn btn--sm" id="clearCart">تفريغ السلة</button></div></div>' +
        '<div class="card pad summary"><h3 style="font-size:16px;margin-bottom:10px">ملخص الطلب</h3>' +
          cart.map(function (l) { return '<div class="sumline"><span>' + esc(l.title) + (l.size ? ' · ' + esc(l.size) : '') + ' — الكمية ' + l.qty + '</span><b>' + money(l.price * l.qty) + '</b></div>'; }).join('') +
          '<div class="sumline sumline--total"><span>الإجمالي</span><span>' + money(cartTotal()) + '</span></div>' +
          (cartTotal() === 0 ? '<div class="notice" style="margin-top:10px">السعر النهائي بيتحدد بعد مراجعة الورشة للمقاس والتشطيب.</div>' : '') +
          '<div class="tiny muted" style="margin-top:8px">الشحن بيتحسب حسب المحافظة في صفحة الطلب — <a href="#/shipping" style="text-decoration:underline">الشحن والاسترجاع</a></div>' +
          '<a class="btn btn--primary btn--block" href="#/order" style="margin-top:12px">إرسال الطلب للمراجعة</a>' +
          '<div class="tiny muted" style="margin-top:8px">مفيش دفع أونلاين. بتدفع بعد ما الورشة تأكد المقاس.</div>' +
        '</div></div></div>';
  }

  function viewFavorites() {
    var list = products().filter(function (p) { return favs.indexOf(p.id) >= 0; });
    return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>المفضلة</span></div>' +
      '<h1 style="font-size:24px;margin:6px 0 14px">المفضلة</h1>' +
      (list.length ? '<div class="grid">' + list.map(card).join('') + '</div>' : '<div class="empty"><b>مفيش حاجة محفوظة</b>اضغط القلب على أي قطعة عشان ترجع لها بسهولة.</div>') + '</div>';
  }

  function viewInfo(name) {
    var P = D.pages || {};
    if (name === 'about') {
      var a = P.about || {};
      return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>' + esc(a.title) + '</span></div>' +
        '<div class="card pad" style="margin-top:10px"><div class="kicker">' + esc(D.brand.name) + '</div>' +
        '<h1 style="font-size:26px;margin:8px 0 10px">' + esc(a.lead) + '</h1>' +
        '<p class="muted">' + esc(a.text) + '</p>' +
        '<dl class="specs" style="margin-top:16px">' + (a.rows || []).map(function (r) { return '<div><dt>' + esc(r.label) + '</dt><dd>' + esc(r.value) + '</dd></div>'; }).join('') + '</dl>' +
        '<div class="row" style="margin-top:16px;gap:10px;flex-wrap:wrap"><a class="btn" href="' + tel() + '">اتصل بالورشة</a><a class="btn btn--wa" href="' + wa('مرحبا') + '" target="_blank" rel="noopener">واتساب</a></div></div></div>';
    }
    if (name === 'faq') {
      var faq = P.faq || [];
      return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>أسئلة متكررة</span></div>' +
        '<h1 style="font-size:24px;margin:6px 0 10px">أسئلة متكررة</h1>' +
        '<div class="card pad"><div class="acc" style="margin:0;border-top:0">' + faq.map(function (f) {
          return '<details><summary>' + esc(f.q) + '</summary><div class="acc__b">' + esc(f.a) + '</div></details>';
        }).join('') + '</div></div></div>';
    }
    if (name === 'contacts') {
      var addrs = (D.brand.addresses || []).map(function (x) {
        return '<div class="specs" style="margin-top:6px"><div><dt>' + esc(x.label) + '</dt><dd>' + esc(x.text) + '</dd></div></div>';
      }).join('');
      return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>تواصل</span></div>' +
        '<h1 style="font-size:24px;margin:6px 0 4px">اتكلم مع الورشة</h1>' +
        '<p class="muted tiny">أسرع طريقة للمقاس الخاص إنك تبعت صورة المكان والمقاس على الواتساب.</p>' +
        '<div class="card pad" style="margin-top:14px"><h3 style="font-size:15px">تليفون</h3>' +
        '<p style="font-size:20px;font-weight:800;direction:ltr;text-align:start"><a href="' + tel() + '">' + esc(D.brand.phone) + '</a></p>' +
        '<h3 style="font-size:15px;margin-top:14px">الفروع</h3>' + addrs +
        (D.brand.hours ? '<h3 style="font-size:15px;margin-top:14px">المواعيد</h3><p class="muted">' + esc(D.brand.hours) + '</p>' : '') +
        '<div class="row" style="margin-top:16px;gap:10px;flex-wrap:wrap"><a class="btn btn--primary" href="' + tel() + '">اتصال</a>' +
        '<a class="btn btn--wa" href="' + wa('مرحبا، عايز أستفسر') + '" target="_blank" rel="noopener">واتساب</a>' +
        '<a class="btn" href="' + mapUrl() + '" target="_blank" rel="noopener">الخريطة</a></div></div></div>';
    }
    if (name === 'privacy' || name === 'terms') {
      var pg = P[name] || { title: '', blocks: [] };
      return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>' + esc(pg.title) + '</span></div>' +
        '<h1 style="font-size:24px;margin:6px 0 12px">' + esc(pg.title) + '</h1>' +
        '<div class="card pad">' + (pg.blocks || []).map(function (b) {
          return '<div style="margin-bottom:14px"><h3 style="font-size:15px">' + esc(b.h) + '</h3><p class="muted" style="margin-top:4px">' + esc(b.p) + '</p></div>';
        }).join('') + '</div></div>';
    }
    return view404();
  }

  /* ---------- الشحن والاسترجاع ---------- */
  function viewShipping() {
    var c = shipCfg();
    var P = (D.pages && D.pages.shipping) || {};
    var rows = '';
    (c.zones || []).forEach(function (z) {
      rows += '<tr class="shiptbl__zone"><td colspan="3">' + esc(z.name) + '</td></tr>';
      (z.govs || []).forEach(function (g) {
        var gpz = shipFor(g).price;
        rows += '<tr><td>' + esc(g) + '</td><td><b>' + (gpz > 0 ? money0(gpz) : 'بيتحدد مع الورشة') + '</b></td><td>' + esc(z.days || '—') + '</td></tr>';
      });
    });
    var facts = '';
    facts += '<div class="notice">الحد الأدنى للطلب: <b>' + (Number(c.minOrder) > 0 ? money0(c.minOrder) : 'مفيش حد أدنى') + '</b></div>';
    if (Number(c.freeOver) > 0) facts += '<div class="notice">الشحن مجاني للطلبات اللي فوق <b>' + money0(c.freeOver) + '</b>.</div>';
    var steps = (c.steps || []).map(function (s) {
      return '<div class="steprow"><b>' + esc(s.h) + '</b><span>' + esc(s.p) + '</span></div>';
    }).join('');
    var sum = (c.returnsSummary || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>الشحن والاسترجاع</span></div>' +
      '<h1 style="font-size:26px;margin:6px 0 4px">الشحن والاسترجاع</h1>' +
      '<p class="muted" style="max-width:680px">' + esc(P.lead || c.lead || '') + '</p>' +
      '<div class="card pad" style="margin-top:16px">' +
        '<div class="between shiptbl-head"><h3 style="font-size:16px">سعر الشحن ومدة التوصيل</h3>' +
          '<span class="tiny muted">آخر تحديث: ' + esc(c.updated || '') + '</span></div>' +
        '<div class="shiptbl-wrap"><table class="shiptbl"><thead><tr><th>المحافظة</th><th>سعر الشحن</th><th>مدة التوصيل</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="stack" style="margin-top:12px">' + facts + '</div>' +
        '<p class="tiny muted" style="margin-top:10px">' + esc(c.note || '') + '</p>' +
      '</div>' +
      (steps ? '<div class="card pad" style="margin-top:12px"><h3 style="font-size:16px">إزاي الشحن بيتم</h3><div class="stack" style="margin-top:10px">' + steps + '</div></div>' : '') +
      '<div class="card pad" style="margin-top:12px"><div class="between"><h3 style="font-size:16px">الاسترجاع والاستبدال</h3>' +
        '<a class="btn btn--sm" href="#/returns">السياسة كاملة</a></div>' +
        '<ul class="policy" style="margin-top:10px">' + sum + '</ul></div>' +
      '<div class="card pad" style="margin-top:12px"><h3 style="font-size:16px">عندك سؤال عن الشحن؟</h3>' +
        '<p class="tiny muted" style="margin-top:6px">كلّمنا على واتساب واكتب محافظتك والقطعة اللي عايزها، وهنقولك الميعاد بالظبط.</p>' +
        '<div class="row" style="margin-top:12px;gap:10px;flex-wrap:wrap">' +
          '<a class="btn btn--wa" href="' + wa('مرحبا، عايز أعرف تفاصيل الشحن') + '" target="_blank" rel="noopener">واتساب</a>' +
          '<a class="btn" href="' + tel() + '">اتصل بالورشة</a>' +
          '<a class="btn" href="#/track">متابعة طلب</a>' +
        '</div></div></div>';
  }

  function viewReturns() {
    var R = (D.pages && D.pages.returns) || {};
    var blocks = (R.blocks || []).map(function (b) {
      return '<div style="margin-bottom:16px"><h3 style="font-size:15px">' + esc(b.h) + '</h3>' +
        '<p class="muted" style="margin-top:4px">' + esc(b.p) + '</p>' +
        (b.list && b.list.length ? '<ul class="policy" style="margin-top:8px">' + b.list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
        '</div>';
    }).join('');
    return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>' + esc(R.title || 'سياسة الاسترجاع والاستبدال') + '</span></div>' +
      '<h1 style="font-size:26px;margin:6px 0 4px">' + esc(R.title || 'سياسة الاسترجاع والاستبدال') + '</h1>' +
      '<p class="muted" style="max-width:680px">' + esc(R.lead || '') + '</p>' +
      '<div class="card pad" style="margin-top:16px">' + blocks + '</div>' +
      '<div class="card pad" style="margin-top:12px"><div class="between"><h3 style="font-size:16px">عايز ترجع أو تستبدل قطعة؟</h3>' +
        '<a class="btn btn--sm" href="#/shipping">الشحن والاسترجاع</a></div>' +
        '<p class="tiny muted" style="margin-top:6px">كلمنا على واتساب واكتب رقم الطلب وصور للقطعة، وهنرد عليك في أقرب وقت.</p>' +
        '<div class="row" style="margin-top:12px;gap:10px;flex-wrap:wrap">' +
          '<a class="btn btn--wa" href="' + wa('مرحبا، عايز أستفسر عن الاسترجاع') + '" target="_blank" rel="noopener">واتساب</a>' +
          '<a class="btn" href="' + tel() + '">اتصل بالورشة</a>' +
        '</div></div></div>';
  }

  function view404() {
    return '<div class="wrap"><div class="empty" style="padding:70px 12px"><b>الصفحة مش موجودة</b>يمكن اللينك قديم أو فيه غلطة.<div style="margin-top:14px"><a class="btn btn--primary" href="#/">الرئيسية</a> <a class="btn" href="#/products">كل المنتجات</a></div></div></div>';
  }


  function viewMyOrders() {
    var list = myOrders();
    if (!list.length) {
      return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>طلباتي</span></div>' +
        '<h1 style="font-size:24px;margin:6px 0 10px">طلباتي</h1>' +
        '<div class="empty" style="padding:50px 12px"><b>مفيش طلبات على الجهاز ده</b>أي طلب تعمله من المتصفح ده هيظهر هنا لوحده.<div style="margin-top:14px"><a class="btn btn--primary" href="#/">شوف القطع</a></div></div>' +
        '<p class="tiny muted center" style="max-width:420px;margin:16px auto">لو عملت طلب من جهاز تاني، تقدر تتابعه برقم الطلب وآخر ٤ أرقام من موبايلك من <a href="#/track" style="text-decoration:underline">صفحة المتابعة</a>.</p></div>';
    }
    var rows = list.map(function (o) {
      var items = (o.items || []).map(function (it) { return esc(it.title) + (it.size ? ' · ' + esc(it.size) : '') + ' × ' + (it.qty || 1); }).join('، ');
      var d = new Date(o.ts);
      var when = d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
      return '<div class="card pad myorder" data-mc="' + esc(o.code) + '" data-l4="' + esc(o.last4 || '') + '">' +
        '<div class="between"><div><div class="tiny muted">' + esc(when) + '</div><div class="code">' + esc(o.code) + '</div></div>' +
        '<span class="chip" data-chip="' + esc(o.code) + '">…</span></div>' +
        '<div class="tiny muted" style="margin-top:8px">' + items + '</div>' +
        '<div class="between" style="margin-top:10px"><b style="font-size:14px">' + (Number(o.total) > 0 ? money(o.total) : 'السعر عند الطلب') + '</b>' +
        '<a class="btn btn--sm" href="#/track?code=' + encodeURIComponent(o.code) + '">التفاصيل</a></div>' +
        '<div class="tiny" data-msg="' + esc(o.code) + '" style="margin-top:6px;color:var(--ink2)"></div>' +
        '</div>';
    }).join('');
    return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>طلباتي</span></div>' +
      '<div class="between" style="margin:6px 0 12px"><h1 style="font-size:24px">طلباتي</h1>' +
      '<button class="btn btn--sm" id="myRefresh">تحديث الحالة</button></div>' +
      '<p class="tiny muted">الطلبات دي محفوظة على الجهاز ده. الحالة بتتحدث من الورشة.</p>' +
      rows + '</div>';
  }

  function bindMyOrders() {
    var s = sb();
    $$('.myorder').forEach(function (el) {
      var code = el.getAttribute('data-mc'), l4 = el.getAttribute('data-l4');
      var chip = el.querySelector('[data-chip]'), msg = el.querySelector('[data-msg]');
      if (!s || !l4) { if (chip) { chip.textContent = '—'; } return; }
      fetch(s.url + '/rest/v1/rpc/track_order', { method: 'POST', headers: sbHeaders(), body: JSON.stringify({ p_code: code, p_last4: l4 }) })
        .then(function (r) { return r.json(); })
        .then(function (o) {
          if (!o || !o.code) { if (chip) chip.textContent = '—'; return; }
          var st = STATUS[o.status] || STATUS.new;
          if (chip) { chip.className = 'chip ' + st.c; chip.textContent = t(st.t); }
          if (msg) {
            var op = Number(o.offer_price || 0);
            if (o.offer_status === 'pending' && op > 0) msg.textContent = t('الورشة حددت سعر طلبك:') + ' ' + money(op) + ' — ' + t('افتح التفاصيل عشان توافق.');
            else if (o.offer_status === 'accepted' && op > 0) msg.textContent = t('وافقت على السعر:') + ' ' + money(op);
            else msg.textContent = t(st.d);
            var pt = Number(o.paid_total || 0), tt = Number(o.total || 0);
            if (op > 0 && (o.offer_status === 'accepted' || o.offer_status === 'pending')) tt = op;
            if (pt > 0 && tt > 0) {
              var rem = Math.max(tt - pt, 0);
              msg.textContent += ' · المدفوع ' + money0(pt) + (rem > 0 ? ' · المتبقي ' + money0(rem) : ' · مدفوع بالكامل');
            }
          }
        })
        .catch(function () { if (chip) chip.textContent = '—'; });
    });
    var b = $('#myRefresh'); if (b) b.addEventListener('click', function () { render(); });
  }

  /* ---------- supabase (orders) ---------- */
  function sb() {
    var s = D.settings || {};
    return (s.supabaseUrl && s.supabaseAnon) ? { url: s.supabaseUrl.replace(/\/$/, ''), key: s.supabaseAnon } : null;
  }
  function sbHeaders() {
    var c = sb();
    return { 'apikey': c.key, 'Authorization': 'Bearer ' + c.key, 'Content-Type': 'application/json' };
  }
  function newCode() {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '', i;
    for (i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)];
    return 'SH-' + s;
  }
  var PEND_KEY = 'sh.pending.v1';
  function savePending(p) { try { sessionStorage.setItem(PEND_KEY, JSON.stringify(p)); } catch (e) {} }
  function readPending() { try { var v = sessionStorage.getItem(PEND_KEY); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function clearPending() { try { sessionStorage.removeItem(PEND_KEY); } catch (e) {} }

  function orderMsg(p) {
    var L = [];
    L.push('طلب جديد ' + (p.code ? '(' + p.code + ')' : ''));
    L.push('');
    (p.items || []).forEach(function (it) {
      var line = '• ' + it.title + (!it.details && it.size ? ' (' + it.size + ')' : '') + ' × ' + (it.qty || 1);
      if (it.details) {
        var d = it.details;
        line += ' — ' + (d.place ? d.place : '') + (d.color ? ' · لون ' + d.color : '') + (d.d ? ' · ارتفاع ' + d.d + ' سم' : '');
      }
      if (Number(it.price) > 0) line += ' — ' + money0(Number(it.price) * (Number(it.qty) || 1));
      L.push(line);
    });
    L.push('');
    L.push('الاسم: ' + (p.name || ''));
    L.push('الموبايل: ' + (p.phone || ''));
    L.push('المحافظة: ' + (p.gov || ''));
    if (p.area) L.push('المدينة / المنطقة: ' + p.area);
    L.push('العنوان: ' + (p.address || ''));
    if (p.note) L.push('ملاحظات: ' + p.note);
    L.push('');
    if (Number(p.subtotal) > 0) {
      L.push('إجمالي القطع: ' + money0(p.subtotal));
      L.push('الشحن (' + (p.gov || '') + '): ' + (Number(p.shipFee) > 0 ? money0(p.shipFee) : 'بيتحدد مع الورشة') + (p.shipDays ? ' — ' + p.shipDays : ''));
      L.push('الإجمالي مع الشحن: ' + money0(p.total));
    } else {
      L.push('السعر والشحن بيتحددوا بعد مراجعة الورشة للمقاس.');
    }
    if (p.pay) L.push('الدفع: ' + p.pay);
    return L.join('\n');
  }

  function uploadProof(s, file, code) {
    var ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
    var path = code + '/' + Date.now().toString(36) + '.' + ext;
    return fetch(s.url + '/storage/v1/object/receipts/' + path, {
      method: 'POST',
      headers: { 'apikey': s.key, 'Authorization': 'Bearer ' + s.key, 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' },
      body: file
    }).then(function (r) { return r.ok ? path : ''; });
  }

  function commitOrder(p, file) {
    var s = sb();
    if (!s) return Promise.reject(new Error('offline'));
    var chain = Promise.resolve('');
    if (file) chain = uploadProof(s, file, p.code).catch(function () { return ''; });
    return chain.then(function (proofPath) {
      var body = {
        p_code: p.code,
        p_customer: { name: p.name, phone: p.phone, gov: p.gov, area: p.area, address: p.address, note: p.note, payment: p.pay },
        p_items: (p.items || []).map(function (it) {
          return { id: it.id || '', size: it.size || '', qty: Number(it.qty) || 1, details: it.details || null };
        }),
        p_proof_path: proofPath || ''
      };
      return fetch(s.url + '/rest/v1/rpc/place_order', { method: 'POST', headers: sbHeaders(), body: JSON.stringify(body) });
    }).then(function (r) {
      if (!r.ok) throw new Error('order ' + r.status);
      return r.json();
    }).then(function (res) {
      var o = res && (Array.isArray(res) ? res[0] : res);
      if (!o || !o.code) throw new Error('bad_response');
      return { subtotal: Number(o.subtotal) || 0, shipping: Number(o.shipping) || 0, total: Number(o.total) || 0 };
    });
  }

  function viewConfirm() {
    var p = readPending();
    if (!p) {
      setTimeout(function () { go('#/order'); }, 10);
      return '<div class="wrap"><div class="empty" style="padding:60px 12px"><b>مفيش طلب في الانتظار</b>بنجهز صفحة الطلب…</div></div>';
    }
    var items = (p.items || []).map(function (it) {
      return '<div class="sumline"><span>' + esc(it.title) + (it.size ? ' · ' + esc(it.size) : '') + ' — الكمية ' + (it.qty || 1) +
        (it.details ? '<br><span class="tiny muted">' + esc(lineMeta({ custom: it.details })) + '</span>' : '') +
        '</span><b>' + (Number(it.price) > 0 ? money(Number(it.price) * (Number(it.qty) || 1)) : t('السعر عند الطلب')) + '</b></div>';
    }).join('');
    var rows = '<div><dt>الاسم</dt><dd>' + esc(p.name) + '</dd></div>' +
      '<div><dt>الموبايل</dt><dd style="direction:ltr;text-align:start">' + esc(p.phone) + '</dd></div>' +
      '<div><dt>المحافظة</dt><dd>' + esc(p.gov) + '</dd></div>' +
      (p.area ? '<div><dt>المدينة / المنطقة</dt><dd>' + esc(p.area) + '</dd></div>' : '') +
      '<div><dt>العنوان</dt><dd>' + esc(p.address) + '</dd></div>' +
      (p.note ? '<div><dt>ملاحظات</dt><dd>' + esc(p.note) + '</dd></div>' : '');
    var shipTxt = Number(p.shipFee) > 0 ? money0(p.shipFee) : t('بيتحدد مع الورشة');
    var totTxt = Number(p.subtotal) > 0 ? money0(p.total) : t('السعر عند الطلب');
    return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><a href="#/cart">السلة</a><span>/</span><span>تأكيد الطلب</span></div>' +
      '<h1 style="font-size:24px;margin:6px 0 4px">تأكيد الطلب</h1>' +
      '<p class="muted tiny">راجع البيانات والإجمالي. لما تضغط «ابعته على واتساب» بنسجل الطلب وبنفتح واتساب برسالة جاهزة فيها القطع والعنوان والشحن والإجمالي ورقم الطلب.</p>' +
      '<div class="checkout" style="margin-top:14px"><div>' +
        '<div class="card pad"><div class="between"><h3 style="font-size:15px">بيانات الاستلام</h3><a class="btn btn--sm" href="#/order">تعديل</a></div>' +
          '<dl class="specs" style="margin-top:10px">' + rows + '</dl></div>' +
        '<div class="card pad" style="margin-top:10px"><h3 style="font-size:15px">القطع</h3><div style="margin-top:8px">' + items + '</div></div>' +
      '</div>' +
      '<div class="card pad summary"><h3 style="font-size:16px;margin-bottom:10px">الإجمالي</h3>' +
        '<div class="sumline"><span>إجمالي القطع</span><b>' + (Number(p.subtotal) > 0 ? money0(p.subtotal) : t('السعر عند الطلب')) + '</b></div>' +
        '<div class="sumline"><span>الشحن — ' + esc(p.gov) + '</span><b>' + shipTxt + '</b></div>' +
        (p.shipDays ? '<div class="tiny muted" style="margin-top:-4px">مدة التوصيل: ' + esc(p.shipDays) + '</div>' : '') +
        '<div class="sumline sumline--total"><span>الإجمالي مع الشحن</span><span>' + totTxt + '</span></div>' +
        '<div class="tiny muted">الدفع: ' + esc(p.pay || '—') + '</div>' +
        '<div style="margin-top:12px"><span class="lbl">إثبات التحويل (اختياري)</span>' +
          '<input class="inp" type="file" id="proofFile" accept="image/*,application/pdf" style="padding:9px">' +
          '<div class="hint">صورة أو PDF لإيصال التحويل. بتوصل للورشة بس — تقدر كمان تبعتها على واتساب.</div></div>' +
        '<button class="btn btn--wa btn--block" id="sendWa" style="margin-top:12px">ابعته على واتساب</button>' +
        '<div class="tiny muted center" style="margin-top:8px">هيتفتح واتساب برسالة جاهزة — ابعت الرسالة عشان الطلب يوصل للورشة.</div>' +
        '<a class="tiny muted" href="#/shipping" style="display:block;margin-top:10px;text-decoration:underline">الشحن والاسترجاع</a>' +
      '</div></div></div>';
  }

  function bindConfirm() {
    var btn = $('#sendWa'); if (!btn) return;
    btn.addEventListener('click', function () {
      var p = readPending();
      if (!p) { go('#/order'); return; }
      btn.disabled = true;
      btn.textContent = 'بنسجل الطلب…';
      var file = ($('#proofFile') && $('#proofFile').files) ? $('#proofFile').files[0] : null;
      var win = null;
      try { win = window.open('', '_blank'); } catch (e) { win = null; }
      commitOrder(p, file).then(function (res) {
        var ord = Object.assign({}, p, { subtotal: res.subtotal, shipFee: res.shipping, total: res.total });
        if (win) { try { win.location.href = wa(orderMsg(ord)); } catch (e) {} }
        done(ord, '');
      }).catch(function () {
        if (win) { try { win.location.href = wa(orderMsg(p)); } catch (e) {} }
        done(p, 'الطلب مش اتسجل على السيرفر. الرسالة اللي على واتساب كفاية — الورشة هتسجله من هناك.');
      });
    });
  }

  function done(p, warn) {
    var rec = Object.assign({}, p, { warn: warn || '' });
    saveMyOrder(rec);
    clearPending();
    clearCart();
    go('#/done?code=' + encodeURIComponent(p.code));
  }

  function viewDone(q) {
    var code = (q && q.code) || '';
    var list = myOrders();
    var o = list.filter(function (x) { return x.code === code; })[0] || list[0];
    if (!o) return view404();
    var items = (o.items || []).map(function (it) {
      return '<div class="sumline"><span>' + esc(it.title) + (it.size ? ' · ' + esc(it.size) : '') + ' — الكمية ' + (it.qty || 1) + '</span><b>' + (Number(it.price) > 0 ? money(Number(it.price) * (Number(it.qty) || 1)) : t('السعر عند الطلب')) + '</b></div>';
    }).join('');
    return '<div class="wrap"><div class="card pad" style="max-width:640px;margin:18px auto">' +
      '<div class="okbox">تم إنشاء طلبك. ابعت الرسالة على واتساب عشان الورشة تستلمه وتبدأ المراجعة.</div>' +
      (o.warn ? '<div class="notice" style="margin-top:10px">' + esc(o.warn) + '</div>' : '') +
      '<div class="center" style="margin-top:18px"><div class="tiny muted">رقم طلبك</div>' +
      '<div class="bigcode">' + esc(o.code) + '</div>' +
      '<div class="tiny" style="color:var(--ink2);margin-top:6px">احفظ الرقم ده — بيه تتابع طلبك.</div></div>' +
      '<a class="btn btn--wa btn--block" href="' + wa(orderMsg(o)) + '" target="_blank" rel="noopener" style="margin-top:16px">ابعته على واتساب</a>' +
      '<div class="row" style="margin-top:10px;gap:10px;flex-wrap:wrap">' +
        '<a class="btn" style="flex:1" href="#/track?code=' + encodeURIComponent(o.code) + '">تابع طلبك</a>' +
        '<a class="btn" style="flex:1" href="#/myorders">كل طلباتي</a>' +
      '</div>' +
      '<div class="card pad" style="margin-top:14px;box-shadow:none"><h3 style="font-size:14px">ملخص الطلب</h3><div style="margin-top:8px">' + items + '</div>' +
        (Number(o.shipFee) > 0 ? '<div class="sumline"><span>الشحن — ' + esc(o.gov || '') + '</span><b>' + money0(o.shipFee) + '</b></div>' : '') +
        '<div class="sumline sumline--total"><span>الإجمالي' + (Number(o.shipFee) > 0 ? ' مع الشحن' : '') + '</span><span>' + (Number(o.total) > 0 ? money0(o.total) : t('السعر عند الطلب')) + '</span></div>' +
        (o.pay ? '<div class="tiny muted">الدفع: ' + esc(o.pay) + '</div>' : '') +
      '</div>' +
      '<p class="tiny muted" style="margin-top:14px">' + esc(D.brand.paymentNote || '') + '</p>' +
      '</div></div>';
  }

  /* ---------- boot ---------- */
  function render() {
    var r = route();
    var inner;
    switch (r.name) {
      case 'home': inner = viewHome(); break;
      case 'collection': inner = viewCollection(r.id); break;
      case 'product': inner = viewProduct(r.id); break;
      case 'cart': inner = viewCart(); break;
      case 'favorites': inner = viewFavorites(); break;
      case 'order': inner = viewOrder(); break;
      case 'confirm': inner = viewConfirm(); break;
      case 'done': inner = viewDone(r.q); break;
      case 'shipping': inner = viewShipping(); break;
      case 'returns': inner = viewReturns(); break;
      case 'track': inner = viewTrack(); break;
      case 'myorders': inner = viewMyOrders(); break;
      case 'search': inner = viewSearch(r.q); break;
      case 'products': inner = viewProducts(r.q); break;
      case 'about': case 'faq': case 'contacts': case 'privacy': case 'terms': inner = viewInfo(r.name); break;
      default: inner = view404();
    }
    root.innerHTML = shell(inner);
    trDom(root);
    document.title = t(title(r));
    renderCart();
    bindGlobal();
    if (r.name === 'product') bindProduct(r.id);
    if (r.name === 'order') bindOrder();
    if (r.name === 'confirm') bindConfirm();
    if (r.name === 'track') bindTrack();
    if (r.name === 'myorders') bindMyOrders();
    if (r.name === 'search') bindSearch();
    if (r.name === 'cart') { var c = $('#clearCart'); if (c) c.addEventListener('click', function () { clearCart(); toast('اتفرغت السلة'); }); }
    window.scrollTo(0, 0);
  }

  function title(r) {
    var base = D.brand.name + ' — ' + (D.brand.tagline || '');
    if (r.name === 'product') { var p = product(r.id); return p ? p.title + ' — ' + D.brand.name : base; }
    if (r.name === 'collection') { var c = coll(r.id); return c ? c.name + ' — ' + D.brand.name : base; }
    var map = { cart: 'السلة', order: 'إتمام الطلب', confirm: 'تأكيد الطلب', done: 'تم الطلب', track: 'متابعة طلب', myorders: 'طلباتي', shipping: 'الشحن والاسترجاع', returns: 'سياسة الاسترجاع والاستبدال', about: 'عن الشرشابي', faq: 'أسئلة متكررة', contacts: 'تواصل', privacy: 'سياسة الخصوصية', terms: 'الشروط', favorites: 'المفضلة', products: 'كل المنتجات' };
    return map[r.name] ? map[r.name] + ' — ' + D.brand.name : base;
  }

  function bindGlobal() {
    var lb = $('#langBtn'); if (lb) lb.addEventListener('click', function () { setLang(LANG === 'en' ? 'ar' : 'en'); });
    var tb = $('#themeBtn'); if (tb) tb.addEventListener('click', function () { toggleTheme(); render(); });
    var cb = $('#cartBtn'); if (cb) cb.addEventListener('click', openDrawer);
    var dx = $('#drawerX'); if (dx) dx.addEventListener('click', closeDrawer);
    var sc = $('#scrim'); if (sc) sc.addEventListener('click', closeDrawer);
    $$('[data-close]').forEach(function (a) { a.addEventListener('click', closeDrawer); });
    $$('[data-q]').forEach(function (b) {
      b.addEventListener('click', function () {
        var key = b.getAttribute('data-key');
        var line = cart.filter(function (l) { return l.key === key; })[0];
        if (!line) return;
        setQty(key, line.qty + (b.getAttribute('data-q') === '+' ? 1 : -1));
      });
    });
    $$('[data-x]').forEach(function (b) { b.addEventListener('click', function () { removeLine(b.getAttribute('data-x')); }); });
    $$('[data-fav]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var id = b.getAttribute('data-fav');
        var i = favs.indexOf(id);
        if (i >= 0) { favs.splice(i, 1); b.classList.remove('on'); } else { favs.push(id); b.classList.add('on'); }
        writeLS(FAV_KEY, favs);
      });
    });
    var sb2 = $('#searchBtn');
    if (sb2) sb2.addEventListener('click', function () { go('#/search'); });
  }

  function bindProduct(id) {
    var p = product(id); if (!p) return;
    var qty = 1;
    var vs = variantsOf(p);
    var cur = vs.filter(function (x) { return x.available; })[0] || vs[0] || { size: '', price: 0 };
    var size = cur.size, curPrice = cur.price;
    function paintPrice() {
      var el = $('#pdpPrice'), mob = $('#mobPrice');
      var html = curPrice > 0 ? money(curPrice) + '<small>' + esc(size) + '</small>'
        : money(0) + '<small>' + t(cur.custom ? 'المقاس ده بيتحدد مع الورشة' : 'بيتحدد بعد مراجعة المقاس والتشطيب') + '</small>';
      if (el) el.innerHTML = html;
      if (mob) mob.innerHTML = curPrice > 0 ? money(curPrice) : money(0);
    }
    $$('#optWrap .size').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.disabled) return;
        $$('#optWrap .size').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        size = b.getAttribute('data-opt');
        curPrice = Number(b.getAttribute('data-price')) || 0;
        cur = vs[Number(b.getAttribute('data-idx'))] || cur;
        paintPrice();
      });
    });
    function paint() { var v = $('#qVal'); if (v) v.textContent = qty; }
    var mi = $('#qMinus'), pl = $('#qPlus');
    if (mi) mi.addEventListener('click', function () { qty = Math.max(1, qty - 1); paint(); });
    if (pl) pl.addEventListener('click', function () { qty = Math.min(20, qty + 1); paint(); });
    function add() { addToCart(Object.assign({}, p, { price: curPrice }), size, qty); }
    var colorSel = $('#ccolor');
    if (colorSel) colorSel.addEventListener('change', function () {
      var wrap = $('#cotherWrap');
      if (wrap) wrap.hidden = colorSel.value !== '__other';
    });
    var ac = $('#addCustom');
    if (ac) ac.addEventListener('click', function () {
      var g = function (id) { var el = $('#' + id); return el ? String(el.value || '').trim() : ''; };
      var place = g('cplace'), w = g('cw').replace(/[^\d]/g, ''), h = g('ch').replace(/[^\d]/g, ''), dd = g('cd').replace(/[^\d]/g, '');
      var color = g('ccolor'), other = g('cother');
      var msg = $('#cwMsg');
      var errs = [];
      if (place.length < 3) errs.push(t('اكتب مكان التركيب'));
      if (!w || !h) errs.push(t('اكتب العرض والطول بالسنتيمتر'));
      if (!color) errs.push(t('اختار لون الاستانلس'));
      if (color === '__other' && other.length < 2) errs.push(t('اكتب اسم اللون'));
      if (errs.length) {
        if (msg) msg.innerHTML = '<span style="color:var(--red)">' + errs.join(' · ') + '</span>';
        return;
      }
      var colorName = color === '__other' ? other : color;
      var custom = { place: place, w: w, h: h, d: dd, color: colorName };
      var label = 'مقاس خاص: ' + w + ' × ' + h + (dd ? ' × ' + dd : '') + ' سم';
      if (msg) msg.innerHTML = '';
      addToCart(Object.assign({}, p, { price: 0 }), label, qty, custom);
    });
    var a1 = $('#addBtn'), a2 = $('#addBtn2');
    if (a1) a1.addEventListener('click', add);
    if (a2) a2.addEventListener('click', add);
    $$('[data-th]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-th'));
        $$('[data-th]').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        var im = $('#galMain img');
        if (im && p.images[i]) im.src = p.images[i];
      });
    });
    var gm = $('#galMain');
    if (gm) gm.addEventListener('click', function () {
      var src = gm.querySelector('img').getAttribute('src');
      var lb = document.createElement('div');
      lb.className = 'lb';
      lb.innerHTML = '<button class="lb__x" aria-label="إغلاق">✕</button><img src="' + esc(src) + '" alt="">';
      lb.addEventListener('click', function () { lb.remove(); });
      document.body.appendChild(lb);
    });
  }

  /* ---------- order (checkout) ---------- */
  function payMethods() {
    var m = D.brand.paymentMethods;
    if (m && m.length) return m;
    return (D.brand.payments || []).map(function (n, i) { return { id: 'm' + i, name: n, kind: 'manual', enabled: true, number: '' }; });
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function viewOrder() {
    if (!cart.length) return '<div class="wrap"><div class="empty" style="padding:60px 12px"><b>السلة فاضية</b>ضيف قطعة الأول.<div style="margin-top:14px"><a class="btn btn--primary" href="#/">شوف القطع</a></div></div></div>';
    var govs = shipGovList();
    var currentGov = customer.gov || (govs[0] ? govs[0].gov : '');
    var govOpts = shipCfg().zones.map(function (z) {
      var inner = (z.govs || []).map(function (g) {
        return '<option value="' + esc(g) + '"' + (currentGov === g ? ' selected' : '') + '>' + esc(g) + ' — ' + money0(z.price) + '</option>';
      }).join('');
      return inner ? '<optgroup label="' + esc(z.name) + '">' + inner + '</optgroup>' : '';
    }).join('');
    var methods = payMethods();
    var pays = methods.map(function (m, i) {
      var dis = m.enabled === false;
      var on = !dis && methods.filter(function (x) { return x.enabled !== false; })[0] === m;
      return '<label class="payopt' + (on ? ' on' : '') + (dis ? ' payopt--off' : '') + '">' +
        '<input type="radio" name="pay" value="' + esc(m.id) + '"' + (on ? ' checked' : '') + (dis ? ' disabled' : '') + '> ' +
        '<span>' + esc(m.name) + '</span>' + (dis ? ' <span class="pilloff">لسه مش متاحة</span>' : '') + '</label>';
    }).join('');
    return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><a href="#/cart">السلة</a><span>/</span><span>الطلب</span></div>' +
      '<h1 style="font-size:24px;margin:6px 0 4px">بيانات الطلب</h1>' +
      '<p class="muted tiny">اكتب بيانات الاستلام، وبعدها هتشوف الإجمالي مع الشحن وتبعته على واتساب. الورشة بتراجع المقاس وطريقة الدفع، وبعد التأكيد التصنيع يبدأ.</p>' +
      '<div class="checkout"><div>' +
        '<form class="card pad form" id="orderForm" novalidate>' +
          '<div class="two">' +
            '<div><label class="lbl" for="fName">الاسم</label><input class="inp" id="fName" name="name" autocomplete="name" value="' + esc(customer.name || '') + '" placeholder="اسمك"></div>' +
            '<div><label class="lbl" for="fPhone">الموبايل</label><input class="inp" id="fPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel" value="' + esc(customer.phone || '') + '" placeholder="01xxxxxxxxx"></div>' +
          '</div>' +
          '<div class="two">' +
            '<div><label class="lbl" for="fGov">المحافظة</label><select class="inp" id="fGov" name="gov">' + govOpts + '</select><div class="hint" id="govShip"></div></div>' +
            '<div><label class="lbl" for="fArea">المدينة / المنطقة</label><input class="inp" id="fArea" name="area" autocomplete="address-level2" value="' + esc(customer.area || '') + '" placeholder="مثال: شبين الكوم"></div>' +
          '</div>' +
          '<div><label class="lbl" for="fAddr">العنوان بالتفصيل</label><textarea class="inp" id="fAddr" name="address" autocomplete="street-address" placeholder="الشارع، رقم العمارة، الدور">' + esc(customer.address || '') + '</textarea></div>' +
          '<div><label class="lbl" for="fNote">ملاحظات للورشة</label><textarea class="inp" id="fNote" name="note" placeholder="المقاسات، المكان، أي تفاصيل تحب الورشة تعرفها"></textarea></div>' +
          '<div><span class="lbl">طريقة الدفع</span><div class="payopts" id="payWrap">' + pays + '</div>' +
            '<div class="payinfo" id="payInfo"></div></div>' +
          '<div id="formErr"></div>' +
          '<button class="btn btn--primary btn--block" type="submit" id="submitBtn">كمّل الطلب</button>' +
          '<div class="tiny muted center">الخطوة اللي بعدها: مراجعة الطلب والإجمالي مع الشحن، وبعدين تبعته على واتساب.</div>' +
        '</form></div>' +
        '<div class="card pad summary"><h3 style="font-size:16px;margin-bottom:10px">ملخص الطلب</h3>' +
          cart.map(function (l) { return '<div class="sumline"><span>' + esc(l.title) + (l.size ? ' · ' + esc(l.size) : '') + ' — الكمية ' + l.qty + '</span><b>' + money(l.price * l.qty) + '</b></div>'; }).join('') +
          '<div class="sumline"><span>إجمالي القطع</span><b id="sumSub">' + (cartTotal() > 0 ? money0(cartTotal()) : t('السعر عند الطلب')) + '</b></div>' +
          '<div class="sumline"><span>الشحن — <span id="sumGov">' + esc(currentGov) + '</span></span><b id="sumShip">—</b></div>' +
          '<div class="tiny muted" id="sumDays" style="margin-top:-4px"></div>' +
          '<div class="sumline sumline--total"><span>الإجمالي مع الشحن</span><span id="sumTot">' + (cartTotal() > 0 ? money0(cartTotal()) : t('السعر عند الطلب')) + '</span></div>' +
          (cartTotal() === 0 ? '<div class="notice" style="margin-top:10px">السعر النهائي بيتحدد بعد مراجعة الورشة.</div>' : '') +
          '<a class="tiny muted" href="#/shipping" style="display:block;margin-top:10px;text-decoration:underline">الشحن والاسترجاع</a>' +
          '<a class="tiny muted" href="#/cart" style="display:block;margin-top:6px;text-decoration:underline">تعديل السلة</a>' +
        '</div></div></div>';
  }

  function payInfoText(m) {
    if (!m) return '';
    if (m.kind === 'card') return 'الدفع بالبطاقة لسه مش متاح. اختار فودافون كاش أو إنستاباي.';
    var t = '';
    if (m.number) t += 'رقم التحويل: <b style="direction:ltr;display:inline-block">' + esc(m.number) + '</b>. ';
    else t += 'رقم التحويل بيتأكد مع الورشة قبل التحويل. ';
    t += 'حوّل المبلغ وارفع صورة الإيصال هنا، والورشة تراجعه وتأكد الطلب.';
    return t;
  }

  function bindOrder() {
    var form = $('#orderForm'); if (!form) return;
    var methods = payMethods();
    function selMethod() {
      var el = form.querySelector('input[name=pay]:checked');
      var id = el ? el.value : '';
      return methods.filter(function (m) { return m.id === id; })[0] || null;
    }
    function paintPay() {
      var m = selMethod();
      var info = $('#payInfo');
      if (info) info.innerHTML = m ? payInfoText(m) : '';
    }
    $$('#payWrap .payopt').forEach(function (l) {
      l.addEventListener('click', function () {
        var inp = l.querySelector('input');
        if (inp && !inp.disabled) {
          $$('#payWrap .payopt').forEach(function (x) { x.classList.remove('on'); });
          l.classList.add('on');
          inp.checked = true;
          paintPay();
        }
      });
    });
    paintPay();

    var govSel = $('#fGov');
    function paintShip() {
      var gov = govSel ? govSel.value : '';
      var calc = shipCalc(cartTotal(), gov);
      var hint = $('#govShip');
      if (hint) {
        hint.innerHTML = calc.fee > 0
          ? 'الشحن: <b>' + money0(calc.fee) + '</b>' + (calc.days ? ' — ' + esc(calc.days) : '')
          : (calc.free ? 'الشحن مجاني على الطلب ده.' : 'سعر الشحن بيتحدد مع الورشة.');
      }
      var set = function (sel, html) { var el = $(sel); if (el) el.innerHTML = html; };
      set('#sumSub', Number(calc.subtotal) > 0 ? money0(calc.subtotal) : t('السعر عند الطلب'));
      set('#sumShip', calc.fee > 0 ? money0(calc.fee) : (calc.free ? t('مجاني') : t('بيتحدد مع الورشة')));
      set('#sumGov', esc(gov || '—'));
      set('#sumDays', calc.days ? 'مدة التوصيل: ' + esc(calc.days) : '');
      set('#sumTot', Number(calc.subtotal) > 0 ? money0(calc.total) : t('السعر عند الطلب'));
    }
    if (govSel) govSel.addEventListener('change', paintShip);
    paintShip();

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('#formErr');
      err.innerHTML = '';
      var m = selMethod();
      var fv = function (n) { var el = form.elements[n]; return el ? String(el.value == null ? '' : el.value) : ''; };
      var v = {
        name: fv('name').trim(),
        phone: fv('phone').replace(/[^\d]/g, ''),
        gov: fv('gov'),
        area: fv('area').trim(),
        address: fv('address').trim(),
        note: fv('note').trim(),
        pay: m ? m.name : ''
      };
      var bad = [];
      if (v.name.length < 3) bad.push(['name', 'اكتب اسمك']);
      if (!/^01[0125]\d{8}$/.test(v.phone)) bad.push(['phone', 'رقم الموبايل مش مظبوط (11 رقم يبدأ بـ 01)']);
      if (v.address.length < 6) bad.push(['address', 'اكتب العنوان بالتفصيل']);
      ['name', 'phone', 'address'].forEach(function (k) { var el = form.elements[k]; if (el) el.removeAttribute('aria-invalid'); });
      if (bad.length) {
        bad.forEach(function (b) { var el = form.elements[b[0]]; if (el) el.setAttribute('aria-invalid', 'true'); });
        err.innerHTML = '<div class="errbox">' + bad.map(function (b) { return esc(b[1]); }).join('<br>') + '</div>';
        var f = form.elements[bad[0][0]]; if (f) f.focus();
        return;
      }
      var cfg = shipCfg(), sub = cartTotal();
      if (Number(cfg.minOrder) > 0 && sub > 0 && sub < Number(cfg.minOrder)) {
        err.innerHTML = '<div class="errbox">الحد الأدنى للطلب ' + money0(cfg.minOrder) + '. زوّد قطعة أو كلّم الورشة.</div>';
        return;
      }
      customer = { name: v.name, phone: v.phone, gov: v.gov, area: v.area, address: v.address };
      writeLS(CUSTOMER_KEY, customer);
      var calc = shipCalc(sub, v.gov);
      savePending({
        id: uuid(),
        code: newCode(),
        ts: Date.now(),
        items: cart.map(function (l) { return { id: l.id, title: l.title, size: l.size, qty: l.qty, price: l.price, details: l.custom || null, image: l.image }; }),
        name: v.name, phone: v.phone, gov: v.gov, area: v.area, address: v.address, note: v.note, pay: v.pay,
        subtotal: sub, shipFee: calc.fee, shipDays: calc.days, total: sub > 0 ? calc.total : 0
      });
      go('#/confirm');
    });
  }

  /* ---------- track ---------- */
  function viewTrack(q) {
    var code = (q && q.code) || '';
    return '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>متابعة طلب</span></div>' +
      '<h1 style="font-size:24px;margin:6px 0 4px">متابعة طلب</h1>' +
      '<p class="muted tiny">' + esc(D.settings.trackNote || '') + '</p>' +
      '<div class="card pad" style="margin-top:14px;max-width:560px">' +
        '<form class="form" id="trackForm">' +
          '<div><label class="lbl" for="tCode">رقم الطلب</label><input class="inp" id="tCode" value="' + esc(code) + '" placeholder="SH-XXXXX" style="direction:ltr;text-align:start"></div>' +
          '<div><label class="lbl" for="tPhone">آخر ٤ أرقام من الموبايل</label><input class="inp" id="tPhone" inputmode="numeric" maxlength="4" placeholder="1234" style="direction:ltr;text-align:start"></div>' +
          '<button class="btn btn--primary" type="submit">اعرف حالة الطلب</button>' +
        '</form><div id="trackOut" style="margin-top:14px"></div>' +
      '</div>' +
      '<div class="center" style="margin-top:12px"><a class="tiny" href="#/myorders" style="text-decoration:underline;color:var(--gold)">شوف كل طلباتي على الجهاز ده</a></div>' +
      '</div>';
  }

  var STATUS = {
    new: { t: 'جديد', c: 'chip--new', d: 'الورشة استلمت الطلب ولسه بتراجعه' },
    preparing: { t: 'بيتجهز', c: 'chip--prep', d: 'الورشة بتراجع المقاس والتصنيع بدأ' },
    ready: { t: 'جاهز', c: 'chip--ready', d: 'القطعة جاهزة للتسليم' },
    delivered: { t: 'اتسلّم', c: 'chip--done', d: 'اتسلّم — شكرًا لتعاملك معانا' },
    canceled: { t: 'ملغي', c: 'chip--cancel', d: 'الطلب اتلغي' },
    price_pending: { t: 'بانتظار موافقة السعر', c: 'chip--prep', d: 'الورشة حددت سعر طلبك ومستنية موافقتك' },
    price_rejected: { t: 'مش موافق على السعر', c: 'chip--cancel', d: 'الورشة هتتواصل معاك بسعر تاني' }
  };

  function bindTrack() {
    var f = $('#trackForm'); if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var code = $('#tCode').value.trim().toUpperCase();
      var last4 = $('#tPhone').value.replace(/\D/g, '').slice(-4);
      var out = $('#trackOut');
      if (!code || last4.length < 4) { out.innerHTML = '<div class="errbox">اكتب رقم الطلب وآخر ٤ أرقام من الموبايل.</div>'; return; }
      var s = sb();
      if (!s) { out.innerHTML = '<div class="notice">متابعة الطلبات مش متاحة دلوقتي. كلّم الورشة على ' + esc(D.brand.phone) + '.</div>'; return; }
      out.innerHTML = '<div class="tiny muted">بندور على الطلب…</div>';
      fetch(s.url + '/rest/v1/rpc/track_order', { method: 'POST', headers: sbHeaders(), body: JSON.stringify({ p_code: code, p_last4: last4 }) })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(function (res) {
          var o = res && (res.order || (Array.isArray(res) ? res[0] : res));
          if (!o || !o.code) { out.innerHTML = '<div class="errbox">مفيش طلب بالرقم ده. اتأكد من رقم الطلب وآخر ٤ أرقام.</div>'; return; }
          out.innerHTML = trackCard(o, last4);
        })
        .catch(function () { out.innerHTML = '<div class="errbox">مش قادرين نجيب الطلب دلوقتي. جرّب تاني أو كلّم الورشة على ' + esc(D.brand.phone) + '.</div>'; });
    });
  }

  function trackCard(o, last4) {
    var st = STATUS[o.status] || STATUS.new;
    st = { t: t(st.t), c: st.c, d: t(st.d) };
    var order = ['new', 'preparing', 'ready', 'delivered'];
    var idx = order.indexOf(o.status);
    var items = (o.items || []).map(function (it) {
      return '<div class="sumline"><span>' + esc(it.title) + (it.size ? ' · ' + esc(it.size) : '') + ' — الكمية ' + (it.qty || 1) + '</span><b>' + money(it.price) + '</b></div>';
    }).join('');
    var tl = order.map(function (k, i) {
      var s2 = STATUS[k];
      var cls = i < idx ? 'on' : (i === idx ? 'now' : '');
      return '<li class="' + cls + '"><span class="pt"></span><div><b>' + s2.t + '</b><span>' + s2.d + '</span></div></li>';
    }).join('');
    var stt = o.offer_status || 'none', op = Number(o.offer_price || 0), offer = '';
    if (stt === 'pending' && op > 0) {
      offer = '<div class="card pad" style="margin-top:12px;border:1px solid var(--gold-line);background:var(--gold-soft)">' +
        '<div class="tiny muted">سعر طلبك بعد المراجعة</div>' +
        '<div style="font-size:28px;font-weight:800;margin:4px 0">' + money(op) + '</div>' +
        '<p class="tiny muted">الورشة حددت السعر ده لطلبك. لازم توافق عليه قبل ما نبدأ التصنيع.</p>' +
        '<div class="row" style="gap:8px;margin-top:10px">' +
        '<button class="btn btn--p" data-offer="yes" data-oc="' + esc(o.code) + '" data-ol4="' + esc(last4 || '') + '">موافق على السعر</button>' +
        '<button class="btn" data-offer="no" data-oc="' + esc(o.code) + '" data-ol4="' + esc(last4 || '') + '">مش موافق</button>' +
        '</div><div class="tiny" data-offermsg style="margin-top:8px;color:var(--ink2)"></div></div>';
    } else if (stt === 'accepted' && op > 0) {
      offer = '<div class="notice" style="margin-top:12px">وافقت على السعر: <b>' + money(op) + '</b>' +
        (o.offer_answered_at ? ' · ' + esc(dayLabel(o.offer_answered_at)) : '') + '</div>';
    } else if (stt === 'rejected' && op > 0) {
      offer = '<div class="errbox" style="margin-top:12px">مش موافق على السعر (' + money(op) + '). الورشة هتتواصل معاك بسعر تاني.</div>';
    }
    var pays = o.payments || [], paidTotal = Number(o.paid_total || 0);
    var tot = Number(o.total || 0);
    if (Number(o.offer_price || 0) > 0 && (o.offer_status === 'accepted' || o.offer_status === 'pending')) tot = Number(o.offer_price);
    var left = Math.max(tot - paidTotal, 0), payHtml = '';
    if (tot > 0) {
      payHtml = '<div class="card pad" style="margin-top:12px"><div class="between"><b>الحساب</b>' +
        (left <= 0 ? '<span class="chip chip--done">مدفوع بالكامل</span>' : '<span class="chip chip--prep">متبقي ' + money(left) + '</span>') + '</div>' +
        '<div class="sumline" style="margin-top:8px"><span>الإجمالي</span><b>' + money0(tot) + '</b></div>' +
        '<div class="sumline"><span>المدفوع</span><b>' + money0(paidTotal) + '</b></div>' +
        '<div class="sumline"><span>المتبقي</span><b>' + (left > 0 ? money0(left) : 'مدفوع بالكامل') + '</b></div>' +
        (pays.length ? '<div style="margin-top:10px">' + pays.map(function (p) {
          return '<div class="sumline" style="font-size:13px"><span>' + methodLabel(p.method) + ' · ' + esc(dayLabel(p.paid_at)) +
            (p.note ? ' · ' + esc(p.note) : '') + (p.has_proof ? ' <span class="tiny muted">(الإيصال اللي بعته)</span>' : '') +
            '</span><b>' + money0(p.amount) + '</b></div>';
        }).join('') + '</div>' : '') +
        (o.has_receipt ? '<p class="tiny muted" style="margin-top:8px">الإيصال اللي رفعته مع الطلب محفوظ عند الورشة.</p>' : '') +
        '</div>';
    }
    var showTimeline = (o.status !== 'canceled' && o.status !== 'price_pending' && o.status !== 'price_rejected');
    return '<div class="card pad"><div class="between"><div><div class="tiny muted">رقم الطلب</div><div class="code">' + esc(o.code) + '</div></div>' +
      '<span class="chip ' + st.c + '">' + st.t + '</span></div>' +
      '<div style="margin-top:12px">' + items + '</div>' +
      (stt === 'accepted' && op > 0 ? '<div class="sumline" style="margin-top:8px"><span>الإجمالي المتفق عليه</span><b>' + money(op) + '</b></div>' : '') +
      offer + payHtml +
      (o.status === 'canceled' ? '<div class="errbox" style="margin-top:10px">الطلب ملغي.</div>' : (showTimeline ? '<ul class="timeline" style="margin-top:12px">' + tl + '</ul>' : '')) +
      (o.admin_note ? '<div class="notice" style="margin-top:12px">' + esc(o.admin_note) + '</div>' : '') +
      '</div>';
  }

  /* ---------- البحث ---------- */
  function searchList(q) {
    var term = String(q || '').toLowerCase().trim();
    if (!term) return products();
    return products().filter(function (p) {
      var c = coll(p.collection) || {};
      var hay = [p.id, p.title, p.title_en, p.short, p.short_en, p.desc, p.desc_en, p.size,
        c.name, c.name_en, c.short, c.short_en,
        (p.tags || []).join(' '), (p.options || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(term) >= 0;
    });
  }
  function viewSearch(q) {
    var query = (q && q.q) || '';
    var list = searchList(query);
    return '<div class="wrap"><div class="crumbs"><a href="#/">' + esc(t('الرئيسية')) + '</a><span>/</span><span>' + esc(t('بحث')) + '</span></div>' +
      '<h1 style="font-size:24px;margin:6px 0 10px">' + esc(t('بحث في القطع')) + '</h1>' +
      '<div class="searchbox"><input class="inp" id="searchInput" type="search" autocomplete="off" placeholder="' + esc(t('اكتب اسم القطعة أو نوعها')) + '" value="' + esc(query) + '"></div>' +
      '<div id="searchResults" class="grid">' + list.map(card).join('') + '</div>' +
      '<div id="searchEmpty" ' + (list.length ? 'hidden' : '') + '><div class="empty"><b>' + esc(t('مفيش نتايج للبحث ده. جرّب كلمة تانية.')) + '</b><div style="margin-top:12px"><a class="btn btn--primary" href="#/">' + esc(t('شوف كل القطع')) + '</a></div></div></div>' +
      '</div>';
  }
  function bindSearch() {
    var si = $('#searchInput'), host = $('#searchResults'), empty = $('#searchEmpty');
    if (!si || !host) return;
    var paint = function () {
      var list = searchList(si.value);
      host.innerHTML = list.map(card).join('');
      if (empty) empty.hidden = list.length > 0;
      trDom(host);
    };
    si.addEventListener('input', paint);
    si.focus();
  }

  /* ---------- الموافقة على السعر ---------- */
  function refreshTrack(code, l4) {
    var s = sb(); if (!s) return;
    fetch(s.url + '/rest/v1/rpc/track_order', { method: 'POST', headers: sbHeaders(), body: JSON.stringify({ p_code: code, p_last4: l4 }) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        var o = res && (res.order || (Array.isArray(res) ? res[0] : res));
        var out = document.getElementById('trackOut');
        if (o && o.code && out) { out.innerHTML = trackCard(o, l4); } else { render(); }
      })
      .catch(function () { render(); });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-offer]') : null;
    if (!b) return;
    e.preventDefault();
    var card = b.closest('.card');
    var msg = card ? card.querySelector('[data-offermsg]') : null;
    var code = b.getAttribute('data-oc'), l4 = b.getAttribute('data-ol4');
    var yes = b.getAttribute('data-offer') === 'yes';
    var s = sb();
    if (!s) { if (msg) msg.textContent = 'مش متاح دلوقتي. كلّم الورشة على ' + D.brand.phone + '.'; return; }
    if (!l4) { if (msg) msg.textContent = 'افتح الطلب من «طلباتي» عشان تسجل موافقتك.'; return; }
    if (msg) msg.textContent = 'بيبعت…';
    b.disabled = true;
    fetch(s.url + '/rest/v1/rpc/answer_offer', { method: 'POST', headers: sbHeaders(), body: JSON.stringify({ p_code: code, p_last4: l4, p_accept: yes }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok) {
          if (msg) msg.textContent = yes ? 'اتسجلت موافقتك ✓' : 'اتسجل ردك. الورشة هتتواصل معاك.';
          setTimeout(function () { refreshTrack(code, l4); }, 800);
        } else {
          if (msg) msg.textContent = (j && j.error === 'no_pending_offer') ? 'السعر ده اتسجل قبل كده.' : 'مقدرناش نسجل ردك. جرّب تاني أو كلّم الورشة.';
          b.disabled = false;
        }
      })
      .catch(function () { if (msg) msg.textContent = 'مشكلة في الاتصال. جرّب تاني.'; b.disabled = false; });
  });

  /* ---------- start ---------- */
  /* كاش بيانات المتجر على جهاز الزائر.
     كل فتح للصفحة كان بيسأل قاعدة البيانات عن site_data (طلب كامل من غير
     أي كاش)، وده معناه طلب داتابيز لكل زائر. دلوقتي الزيارة الأولى بس هي
     اللي بتسأل، وبعد كده الصفحة بتفتح من الكاش فورًا من غير أي طلب
     لحد ما الـ٥ دقايق تخلص. لو الشبكة وقعت أو الداتابيز ردّت بخطأ،
     الصفحة بتفتح من الكاش بدل ما تقع على data.json القديم. */
  var SITE_CACHE_KEY = 'sharabasy.site.cache.v1';
  var SITE_TTL = 5 * 60 * 1000;

  function readSiteCache() {
    try {
      var raw = localStorage.getItem(SITE_CACHE_KEY);
      if (!raw) return null;
      var box = JSON.parse(raw);
      if (!box || !box.at || !box.data || !box.data.products) return null;
      return box;
    } catch (e) { return null; }
  }

  function saveSiteCache(d) {
    try { localStorage.setItem(SITE_CACHE_KEY, JSON.stringify({ at: Date.now(), data: d })); } catch (e) {}
  }

  // بيانات الشحن وصفحات السياسات لسه في data.json لحد ما تتعدل من لوحة الإدارة
  function mergeLocal(d, local) {
    if (!(d && d.products && d.products.length)) return null;
    /* صورة الهيرو: بانر مؤقت لحد ما تيجي صورة حقيقية من الورشة — أول صورة يرفعها عماد تغلبه */
    if (d.home) {
      var hi = d.home.heroImage || '';
      if (!hi || /steel-(plate|band)/.test(hi)) d.home.heroImage = 'img/hero-banner-1600.webp';
    }
    /* صور المنتجات: لو الداتا لسه على بلاطة الاستانلس القديمة، استخدم رسمة المنتج */
    d.products.forEach(function (p) {
      var im = (p.images || [])[0] || '';
      if (!im || /steel-(plate|band)/.test(im)) {
        p.images = ['img/p-' + p.id + '-800.webp', 'img/p-' + p.id + '-400.webp'];
      }
    });
    /* نفس القاعدة على كروت المجموعات */
    (d.collections || []).forEach(function (c) {
      if (!c || !c.id) return;
      if (!c.image || /steel-(plate|band)/.test(c.image)) c.image = 'img/g-' + c.id + '-800.webp';
    });
    if (!d.shipping && local.shipping) d.shipping = local.shipping;
    if (local.pages) {
      d.pages = d.pages || {};
      ['shipping', 'returns'].forEach(function (k) {
        if (!d.pages[k] && local.pages[k]) d.pages[k] = local.pages[k];
      });
    }
    return d;
  }

  function remoteData(local) {
    var s = local.settings || {};
    if (!s.supabaseUrl || !s.supabaseAnon) return Promise.resolve(local);
    var cached = readSiteCache();

    function fetchRemote() {
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 4500);
      var url = s.supabaseUrl.replace(/\/$/, '') + '/rest/v1/site_data?id=eq.1&select=data';
      return fetch(url, {
        headers: { 'apikey': s.supabaseAnon, 'Authorization': 'Bearer ' + s.supabaseAnon },
        cache: 'no-store',
        signal: ctl ? ctl.signal : undefined
      }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (rows) {
          clearTimeout(timer);
          var d = rows && rows[0] && rows[0].data;
          var merged = mergeLocal(d, local);
          if (merged) saveSiteCache(merged);
          return merged;
        })
        .catch(function () { clearTimeout(timer); return null; });
    }

    if (cached && (Date.now() - cached.at) < SITE_TTL) {
      /* الكاش طازة: افتح بيه على طول، من غير أي طلب داتابيز */
      return Promise.resolve(mergeLocal(cached.data, local) || local);
    }

    return fetchRemote().then(function (d) {
      if (d) return d;
      return mergeLocal(cached && cached.data, local) || local;
    });
  }

  function boot() {
    applyTheme();
    applyLang();
    if (window.matchMedia) {
      try {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
          var saved = '';
          try { saved = localStorage.getItem(THEME_KEY) || ''; } catch (e) {}
          if (!saved) { applyTheme(); if (RAW) render(); }
        });
      } catch (e) {}
    }
    fetch('data.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('data ' + r.status); return r.json(); })
      .then(remoteData)
      .then(function (data) {
        RAW = applyPricePolicy(data);
        D = dataForLang();
        window.SH_DATA = D;
        render();
        window.addEventListener('hashchange', render);
      })
      .catch(function () {
        root.innerHTML = '<div style="max-width:520px;margin:60px auto;padding:22px;border:1px solid #e4dccd;border-radius:16px;background:var(--white);text-align:center;font:15px/1.8 Cairo,Tahoma,sans-serif">' +
          'مش قادر أحمّل بيانات الموقع دلوقتي.<br>جرّب تحديث الصفحة، ولو المشكلة كملت كلّمنا.</div>';
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
