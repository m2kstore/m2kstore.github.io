/*
  M2K product data.
  المنتجات والأقسام بقوا بيتقروا من تاب Products وتاب "الأقسام" في الشيت (عن طريق السكربت).
  لو الرابط مش شغال لأي سبب، الكارت القديم ده هو اللي بيفضل ظاهر — عشان الصفحة متبوظش أبدًا.

  بعد أول تحميل، الصفحة بتسأل السكربت كل شوية لو في منتج جديد أو اتغير، عشان العميل اللي
  سايب الصفحة مفتوحة يشوف الجديد من غير ما يعمل ريفريش.
*/
window.M2K_PRODUCTS = {
  jeans: {
    id: 'jeans',
    name: 'بنطالون جينس وايد ليج',
    price: 400,
    oldPrice: 800,
    colours: ['فستقي', 'دنيم أزرق'],
    sizes: ['31', '32', '33', '34', '35', '36'],
    style: 'وايد ليج',
    photos: ['jeans-pistachio-2.jpg', 'jeans-pistachio-1.jpg', 'jeans-blue.jpg'],
    image: 'jeans-pistachio-2.jpg',
    inStock: true,
    note: 'موديل حقيقي'
  }
};

(function () {
  'use strict';
  var endpoint = String(window.M2K_PRODUCTS_ENDPOINT || window.M2K_ORDER_ENDPOINT || '').trim();
  if (!endpoint) return;

  var POLL_MS = 60000;        /* أول ربع ساعة من الزيارة: بنسأل كل دقيقة */
  var POLL_SLOW_MS = 300000;  /* بعد كده: كل 5 دقايق، عشان حصة السكربت ماتخلصش */
  var FRESH_MS = 15 * 60 * 1000;
  var MIN_GAP_MS = 5000;      /* أقل مسافة بين طلبين */
  var RETRY_MS = 6000;        /* لو أول تحميل فشل: محاولة تانية */

  var startedAt = Date.now();
  var lastAt = 0;
  var lastSig = '';
  var busy = false;
  var timer = null;

  /* بنزود رقم عشوائي في آخر الرابط عشان مفيش كاش في المتصفح يرجّع نسخة قديمة */
  function url() {
    return endpoint + (endpoint.indexOf('?') >= 0 ? '&' : '?') + 'action=products&_=' + Date.now();
  }

  function ready(count) {
    try {
      document.dispatchEvent(new CustomEvent('m2k:products', { detail: { count: count } }));
    } catch (e) {}
  }

  function build(data) {
    var map = {};
    var list = [];
    data.products.forEach(function (p) {
      if (!p || !p.id) return;
      var photos = Array.isArray(p.photos) ? p.photos.filter(Boolean) : [];
      var item = {
        id: p.id,
        name: p.name || p.id,
        category: p.category || '',
        price: typeof p.price === 'number' ? p.price : null,
        oldPrice: typeof p.oldPrice === 'number' ? p.oldPrice : null,
        colours: Array.isArray(p.colours) ? p.colours : [],
        sizes: Array.isArray(p.sizes) ? p.sizes : [],
        photos: photos,
        image: photos[0] || '',
        inStock: p.inStock !== false,
        note: p.note || ''
      };
      map[item.id] = item;
      list.push(item);
    });
    var cats = [];
    if (Array.isArray(data.categories)) {
      data.categories.forEach(function (c) {
        if (!c || !c.id || !c.name) return;
        cats.push({
          id: String(c.id),
          name: String(c.name),
          image: c.image || '',
          sort: typeof c.sort === 'number' ? c.sort : 0,
          visible: c.visible !== false
        });
      });
    }
    var shipping = (data.shipping && Array.isArray(data.shipping.governorates) && data.shipping.governorates.length) ? data.shipping : null;
    return { map: map, list: list, cats: cats, shipping: shipping, features: (data && data.features) || null };
  }

  /* بصمة الكتالوج: لو اتغيرت يبقى في حاجة جديدة تستاهل إن الشاشة تتحدّث */
  function sigOf(c) {
    var parts = [];
    c.list.forEach(function (p) {
      parts.push([p.id, p.name, p.category, p.price, p.oldPrice, p.inStock ? 1 : 0, p.note,
        (p.photos || []).join('|'), (p.colours || []).join('|'), (p.sizes || []).join('|')].join('~'));
    });
    c.cats.forEach(function (x) {
      parts.push('C~' + [x.id, x.name, x.image, x.sort, x.visible ? 1 : 0].join('~'));
    });
    parts.push('S~' + JSON.stringify(c.shipping || null));
    return parts.join('\n');
  }

  function apply(c) {
    window.M2K_PRODUCTS = c.map;
    window.M2K_CATALOG = c.list;
    if (c.cats.length) window.M2K_CATEGORIES = c.cats;
    if (c.shipping) window.M2K_SHIPPING = c.shipping;
    /* capabilities اللي السيرفر بيقول إنها شغالة (زي أكواد الخصم) */
    if (c.features) window.M2K_FEATURES = c.features;
  }

  function retryFirst() {
    if (lastSig) return; /* في كتالوج على الشاشة بالفعل: نستنى الدورة الجاية */
    setTimeout(function () {
      if (document.visibilityState !== 'hidden') load();
    }, RETRY_MS);
  }

  function load() {
    if (busy) return false;
    var now = Date.now();
    if (lastAt && now - lastAt < MIN_GAP_MS) return false;
    lastAt = now;
    busy = true;

    var xhr = new XMLHttpRequest();
    xhr.open('GET', url(), true);
    xhr.timeout = 8000;
    xhr.onload = function () {
      busy = false;
      if (xhr.status < 200 || xhr.status >= 300) { retryFirst(); return; }
      var data;
      try { data = JSON.parse(xhr.responseText); } catch (e) { retryFirst(); return; }
      if (!data || !data.ok || !Array.isArray(data.products)) { retryFirst(); return; }

      var c = build(data);
      var sig = sigOf(c);
      if (sig === lastSig) return; /* مفيش جديد: منلمسش الشاشة */
      lastSig = sig;
      apply(c);
      ready(c.list.length);
    };
    xhr.onerror = function () { busy = false; retryFirst(); };
    xhr.ontimeout = function () { busy = false; retryFirst(); };
    xhr.send();
    return true;
  }

  function schedule() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      if (document.visibilityState !== 'hidden') load();
      schedule();
    }, (Date.now() - startedAt < FRESH_MS) ? POLL_MS : POLL_SLOW_MS);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden') { load(); schedule(); }
  });
  window.addEventListener('focus', function () { load(); });
  window.addEventListener('online', function () { load(); });
  window.addEventListener('pageshow', function (e) { if (e && e.persisted) load(); });

  load();
  schedule();

  /* تحديث فوري لو احتجناه (للتجربة أو من أي جزء في الموقع) */
  window.M2K_REFRESH_PRODUCTS = function () { lastAt = 0; return load(); };
})();
