/*
  M2K — المفضلة (Favorites)
  القلب اللي على كل كارت منتج + قايمة المفضلة اللي بتتفتح من القلب اللي في الهيدر.
  الحفظ في المتصفح نفسه (localStorage) — من غير حساب ومن غير أي سيرفر، فمفيش أي لمسة على الطلبات.

  عايز تغيّر مكان القلب؟ الأماكن اللي بيرسمها app.js فيها data-fav="<id المنتج>"،
  وده اللي الملف ده بيقراه وبيحدّثه.
*/
(function () {
  'use strict';

  var KEY = 'm2k_favs_v1';
  var root = document.documentElement;

  /* ---------------- الكلام بالعربي والإنجليزي ---------------- */
  var T = {
    ar: {
      favs: 'المفضلة',
      open: 'افتح المفضلة',
      close: 'اقفل المفضلة',
      add: 'أضف للمفضلة',
      remove: 'شيل من المفضلة',
      addToCart: 'أضف للسلة',
      empty: 'لسه مفيش منتجات في المفضلة',
      emptySub: 'دوس على القلب اللي على أي منتج عشان تحفظه هنا وترجعله بسهولة.',
      browse: 'اتفرج على المنتجات',
      saved: 'اتحفظ في المفضلة',
      removed: 'شيلناه من المفضلة',
      note: 'المفضلة محفوظة على الجهاز ده، وبتفضل موجودة لو رجعت للموقع تاني.',
      count: function (n) { return n === 1 ? 'منتج واحد' : n + ' منتجات'; },
      notAvailable: 'المنتج ده مش متاح دلوقتي'
    },
    en: {
      favs: 'Favorites',
      open: 'Open favorites',
      close: 'Close favorites',
      add: 'Add to favorites',
      remove: 'Remove from favorites',
      addToCart: 'Add to cart',
      empty: 'No favorites yet',
      emptySub: 'Tap the heart on any product to save it here and find it again easily.',
      browse: 'Browse the products',
      saved: 'Saved to favorites',
      removed: 'Removed from favorites',
      note: 'Favorites are saved on this device and stay here when you come back.',
      count: function (n) { return n === 1 ? '1 item' : n + ' items'; },
      notAvailable: 'This product is not available right now'
    }
  };

  function lang() { return root.getAttribute('data-lang') === 'en' ? 'en' : 'ar'; }
  function t(k) { return T[lang()][k]; }
  function isEn() { return lang() === 'en'; }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function money(n) {
    if (window.M2K_HELP && window.M2K_HELP.money) return window.M2K_HELP.money(Number(n) || 0);
    return (Number(n) || 0) + (isEn() ? ' EGP' : ' جنيه');
  }

  function toast(msg) {
    if (window.M2K_HELP && window.M2K_HELP.toast) { window.M2K_HELP.toast(msg); return; }
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    setTimeout(function () { el.classList.remove('is-visible'); }, 2200);
  }

  /* ---------------- الحفظ في المتصفح ---------------- */
  function read() {
    var out = [];
    try {
      var raw = localStorage.getItem(KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) {
        arr.forEach(function (v) { if (typeof v === 'string' && v && out.indexOf(v) < 0) out.push(v); });
      }
    } catch (e) {}
    return out;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch (e) {}
  }

  var ids = read();

  function has(id) { return ids.indexOf(id) > -1; }

  function findProduct(id) {
    var list = Array.isArray(window.M2K_CATALOG) ? window.M2K_CATALOG : [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
    var map = window.M2K_PRODUCTS || {};
    return map[id] || null;
  }

  /* ---------------- القلب اللي في الهيدر + القايمة ---------------- */
  var HEART_PATH = 'M12 20.4 4.8 13.2a4.7 4.7 0 0 1 6.6-6.6l.6.6.6-.6a4.7 4.7 0 0 1 6.6 6.6Z';

  function heartSvg(cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + HEART_PATH + '"/></svg>';
  }

  function buildHeaderBtn() {
    var tools = document.querySelector('.header-tools');
    if (!tools || document.getElementById('favs-open')) return;
    var btn = document.createElement('button');
    btn.className = 'cart-btn favs-btn';
    btn.id = 'favs-open';
    btn.type = 'button';
    btn.setAttribute('aria-controls', 'favs');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = heartSvg() + '<span class="cart-count" id="favs-count" hidden>0</span>';
    var cart = document.getElementById('cart-open');
    if (cart && cart.parentNode === tools) tools.insertBefore(btn, cart);
    else tools.appendChild(btn);
  }

  function buildPanel() {
    if (document.getElementById('favs')) return;
    var ov = document.createElement('div');
    ov.className = 'favs-overlay';
    ov.id = 'favs-overlay';
    ov.hidden = true;

    var panel = document.createElement('aside');
    panel.className = 'favs';
    panel.id = 'favs';
    panel.setAttribute('aria-hidden', 'true');
    panel.setAttribute('data-noi18n', '');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.tabIndex = -1;
    panel.innerHTML =
      '<div class="favs-head">' +
        '<h2 id="favs-title"></h2>' +
        '<span class="favs-head-count" id="favs-head-count"></span>' +
        '<button class="favs-close" id="favs-close" type="button">&times;</button>' +
      '</div>' +
      '<div class="favs-body" id="favs-body"></div>';

    document.body.appendChild(ov);
    document.body.appendChild(panel);
  }

  function headEls() {
    var btn = document.getElementById('favs-open');
    var cnt = document.getElementById('favs-count');
    var title = document.getElementById('favs-title');
    var headCount = document.getElementById('favs-head-count');
    var close = document.getElementById('favs-close');
    return { btn: btn, cnt: cnt, title: title, headCount: headCount, close: close };
  }

  /* ---------------- رسم القايمة ---------------- */
  function itemsHtml() {
    var out = '';
    ids.forEach(function (id) {
      var p = findProduct(id);
      if (!p) return;
      var photo = (p.photos || []).filter(Boolean)[0] || p.image || '';
      var price = typeof p.price === 'number' ? money(p.price) : (isEn() ? 'Price soon' : 'السعر قريب');
      out += '<li class="favs-item" data-fav-item="' + esc(id) + '">' +
        '<a class="favs-thumb" href="#/p/' + esc(id) + '" tabindex="-1" aria-hidden="true">' +
          (photo ? '<img src="' + esc(photo) + '" alt="" loading="lazy" decoding="async">' : '<span class="favs-ph"></span>') +
        '</a>' +
        '<div class="favs-meta">' +
          '<a class="favs-name" href="#/p/' + esc(id) + '">' + esc(p.name) + '</a>' +
          '<p class="favs-price">' + price + '</p>' +
          '<button class="btn btn-red btn-sm favs-add" type="button" data-fav-add="' + esc(id) + '">' + esc(t('addToCart')) + '</button>' +
        '</div>' +
        '<button class="favs-heart" type="button" data-fav-remove="' + esc(id) + '" aria-label="' + esc(t('remove')) + '" title="' + esc(t('remove')) + '">' +
          heartSvg() +
        '</button>' +
      '</li>';
    });
    return out;
  }

  function emptyHtml() {
    return '<div class="favs-empty">' +
      '<span class="favs-empty-ico">' + heartSvg() + '</span>' +
      '<p class="favs-empty-title">' + esc(t('empty')) + '</p>' +
      '<p class="favs-empty-sub">' + esc(t('emptySub')) + '</p>' +
      '<button class="btn btn-red" type="button" data-fav-browse>' + esc(t('browse')) + '</button>' +
    '</div>';
  }

  function renderPanel() {
    var e = headEls();
    if (e.title) e.title.textContent = t('favs');
    if (e.close) { e.close.setAttribute('aria-label', t('close')); e.close.setAttribute('title', t('close')); }
    if (e.headCount) e.headCount.textContent = ids.length ? t('count')(ids.length) : '';

    var body = document.getElementById('favs-body');
    if (!body) return;

    /* بنشيل أي منتج اتشال من الشيت، بس لما تكون المنتجات محمّلة فعلًا */
    var known = ids.filter(function (id) { return !!findProduct(id); });
    if (known.length !== ids.length && (Array.isArray(window.M2K_CATALOG) ? window.M2K_CATALOG.length : 0)) {
      ids = known;
      save();
      updateHeader();
    }

    if (!ids.length) {
      body.innerHTML = emptyHtml();
      body.classList.add('is-empty');
      return;
    }
    body.classList.remove('is-empty');
    body.innerHTML = '<ul class="favs-list">' + itemsHtml() + '</ul>' +
      '<p class="favs-note">' + esc(t('note')) + '</p>';
  }

  function updateHeader() {
    var e = headEls();
    if (!e.btn) return;
    var label = t('open') + (ids.length ? ' (' + ids.length + ')' : '');
    e.btn.setAttribute('aria-label', label);
    e.btn.setAttribute('title', label);
    e.btn.classList.toggle('has-favs', ids.length > 0);
    if (e.cnt) {
      e.cnt.textContent = ids.length > 9 ? '9+' : String(ids.length);
      e.cnt.hidden = ids.length === 0;
    }
  }

  /* كل قلوب المنتجات في الصفحة بتاخد الحالة من القايمة */
  function syncHearts() {
    var nodes = document.querySelectorAll('[data-fav]');
    Array.prototype.forEach.call(nodes, function (b) {
      var id = b.getAttribute('data-fav');
      var on = has(id);
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var label = on ? t('remove') : t('add');
      b.setAttribute('aria-label', label);
      b.setAttribute('title', label);
    });
  }

  function syncAll() {
    updateHeader();
    syncHearts();
  }

  /* ---------------- فتح وقفل القايمة ---------------- */
  var isOpen = false;
  var lastFocus = null;

  function openPanel() {
    if (isOpen) return;
    renderPanel();
    var panel = document.getElementById('favs');
    var ov = document.getElementById('favs-overlay');
    if (!panel || !ov) return;
    lastFocus = document.activeElement;
    isOpen = true;
    ov.hidden = false;
    /* frame واحد عشان الانتقال يشتغل */
    requestAnimationFrame(function () {
      ov.classList.add('is-open');
      panel.classList.add('is-open');
    });
    panel.setAttribute('aria-hidden', 'false');
    document.body.classList.add('favs-open');
    var b = document.getElementById('favs-open');
    if (b) b.setAttribute('aria-expanded', 'true');
    var close = document.getElementById('favs-close');
    if (close) close.focus();
  }

  function closePanel() {
    if (!isOpen) return;
    isOpen = false;
    var panel = document.getElementById('favs');
    var ov = document.getElementById('favs-overlay');
    if (panel) { panel.classList.remove('is-open'); panel.setAttribute('aria-hidden', 'true'); }
    if (ov) {
      ov.classList.remove('is-open');
      setTimeout(function () { if (!isOpen) ov.hidden = true; }, 220);
    }
    document.body.classList.remove('favs-open');
    var b = document.getElementById('favs-open');
    if (b) {
      b.setAttribute('aria-expanded', 'false');
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
      else { try { b.focus(); } catch (e) {} }
    }
  }

  /* ---------------- الإضافة والشيل ---------------- */
  function toggle(id) {
    if (!id) return;
    var i = ids.indexOf(id);
    if (i > -1) {
      ids.splice(i, 1);
      save();
      syncAll();
      if (isOpen) renderPanel();
      toast(t('removed'));
      return false;
    }
    ids.push(id);
    save();
    syncAll();
    if (isOpen) renderPanel();
    toast(t('saved'));
    return true;
  }

  function addToCart(id) {
    var p = findProduct(id);
    if (!p) return;
    if (p.inStock === false || typeof p.price !== 'number') { toast(t('notAvailable')); return; }
    closePanel();
    if (typeof window.M2K_QUICK_ADD === 'function') {
      window.M2K_QUICK_ADD(p, null, null);
    } else {
      location.hash = '#/p/' + encodeURIComponent(id);
    }
  }

  /* ---------------- التشغيل ---------------- */
  function boot() {
    buildHeaderBtn();
    buildPanel();
    syncAll();

    /* أي قلب في الصفحة (في الكروت أو في القايمة) */
    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-fav], [data-fav-remove]') : null;
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      var id = el.getAttribute('data-fav') || el.getAttribute('data-fav-remove');
      toggle(id);
    }, true);

    document.addEventListener('click', function (e) {
      var tgt = e.target;
      if (!tgt || !tgt.closest) return;
      if (tgt.closest('#favs-open')) {
        e.preventDefault();
        if (isOpen) closePanel(); else openPanel();
        return;
      }
      if (tgt.closest('#favs-close') || tgt.closest('#favs-overlay')) {
        e.preventDefault();
        closePanel();
        return;
      }
      var add = tgt.closest('[data-fav-add]');
      if (add) {
        e.preventDefault();
        addToCart(add.getAttribute('data-fav-add'));
        return;
      }
      if (tgt.closest('[data-fav-browse]')) {
        e.preventDefault();
        closePanel();
        location.hash = '#categories';
        return;
      }
      /* الضغط على اسم المنتج أو صورته بيقفل القايمة عشان الصفحة تبان */
      if (isOpen && tgt.closest('.favs-item a')) closePanel();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) closePanel();
    });

    window.addEventListener('hashchange', function () {
      if (isOpen) closePanel();
      syncHearts();
    });

    /* أي كارت جديد بيترسم (تغيير قسم، تحديث منتجات، رجوع من صفحة منتج) بياخد حالته فورًا */
    if (window.MutationObserver) {
      var pending = false;
      var mo = new MutationObserver(function () {
        if (pending) return;
        pending = true;
        setTimeout(function () { pending = false; syncHearts(); }, 30);
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }

    /* اللغة والمنتجات بتتغير من غير ما الصفحة تترجع: بنعيد الرسم */
    document.addEventListener('m2k:lang', function () {
      syncAll();
      if (isOpen) renderPanel();
    });
    document.addEventListener('m2k:products', function () {
      syncAll();
      if (isOpen) renderPanel();
    });

    /* تاب تاني غيّر المفضلة */
    window.addEventListener('storage', function (e) {
      if (!e || e.key !== KEY) return;
      ids = read();
      syncAll();
      if (isOpen) renderPanel();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* للمعرفة بس: عدد المفضلة الحالي */
  window.M2K_FAVORITES = {
    list: function () { return ids.slice(); },
    has: has,
    toggle: toggle,
    count: function () { return ids.length; }
  };
})();
