/**
 * app.js — Kaktus Shop application logic
 * Handles: hero slider, auth, cart, search, admin panel
 */

/* ════════════════════════════════════════════════
   INIT
   ════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', async () => {
  await DB.init();
  initSlider();
  initSearch();
  initCart();
  initAuth();
  renderNewArrivals();
  syncHeader();
  initAdmin();
  checkAdminShortcut();
});

/* ════════════════════════════════════════════════
   TOAST
   ════════════════════════════════════════════════ */
function showToast(msg, type = '') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 350); }, 3000);
}

/* ════════════════════════════════════════════════
   HERO SLIDER
   ════════════════════════════════════════════════ */
function initSlider() {
  const wrapper = document.getElementById('slides-wrapper');
  const dotsEl = document.getElementById('slide-dots');
  if (!wrapper || !dotsEl) return;

  const slides = wrapper.querySelectorAll('.slide');
  let current = 0;
  let autoTimer;

  // Create dots
  slides.forEach((_, i) => {
    const dot = document.createElement('div');
    dot.className = 'dot' + (i === 0 ? ' active' : '');
    dot.addEventListener('click', () => goTo(i));
    dotsEl.appendChild(dot);
  });

  const updateDots = () => {
    dotsEl.querySelectorAll('.dot').forEach((d, i) => d.classList.toggle('active', i === current));
  };

  const goTo = (idx) => {
    current = (idx + slides.length) % slides.length;
    wrapper.style.transform = `translateX(-${current * 100}%)`;
    updateDots();
    resetAuto();
  };

  document.getElementById('slide-prev')?.addEventListener('click', () => goTo(current - 1));
  document.getElementById('slide-next')?.addEventListener('click', () => goTo(current + 1));

  const resetAuto = () => { clearInterval(autoTimer); autoTimer = setInterval(() => goTo(current + 1), 5000); };
  resetAuto();

  // Touch swipe
  let startX = 0;
  wrapper.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
  wrapper.addEventListener('touchend', e => {
    const dx = startX - e.changedTouches[0].clientX;
    if (Math.abs(dx) > 40) goTo(current + (dx > 0 ? 1 : -1));
  });
}

/* ════════════════════════════════════════════════
   RENDER PRODUCTS
   ════════════════════════════════════════════════ */
function tagLabel(tag) {
  return { new: 'НОВИНКА', sale: 'SALE', hit: 'ХІТ' }[tag] || '';
}

function renderNewArrivals() {
  const grid = document.getElementById('new-arrivals-grid');
  if (!grid) return;

  const products = DB.getProducts().slice(0, 8);
  grid.innerHTML = '';
  products.forEach(p => {
    grid.innerHTML += buildProductCard(p);
  });

  grid.querySelectorAll('.add-to-cart-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      DB.addToCart(id);
      updateCartUI();
      showToast('Товар додано до кошика ✓', 'success');
    });
  });
}

function buildProductCard(p) {
  const old = p.oldPrice ? `<span class="old-price">${p.oldPrice.toLocaleString('uk-UA')} ₴</span>` : '';
  return `
    <div class="product-card">
      <div class="product-img">
        <img src="${DB.sanitize(p.img)}" alt="${DB.sanitize(p.name)}" loading="lazy"
             onerror="this.src='https://via.placeholder.com/300x400/eeeeee/aaaaaa?text=Фото'" />
        ${p.tag ? `<span class="product-tag ${p.tag}">${tagLabel(p.tag)}</span>` : ''}
      </div>
      <div class="product-info">
        <div class="product-brand">${DB.sanitize(p.brand)}</div>
        <div class="product-name">${DB.sanitize(p.name)}</div>
        <div class="product-price">${old}${p.price.toLocaleString('uk-UA')} ₴</div>
        <button class="add-to-cart-btn" data-id="${DB.sanitize(p.id)}">+ ДОДАТИ В КОШИК</button>
      </div>
    </div>`;
}

/* ════════════════════════════════════════════════
   SEARCH
   ════════════════════════════════════════════════ */
function initSearch() {
  const toggle = document.getElementById('search-toggle');
  const bar = document.getElementById('search-bar');
  const input = document.getElementById('search-input');
  const results = document.getElementById('search-results');
  const submit = document.getElementById('search-submit');

  toggle?.addEventListener('click', () => {
    bar.classList.toggle('open');
    if (bar.classList.contains('open')) input.focus();
    else { results.classList.remove('open'); results.innerHTML = ''; }
  });

  const doSearch = () => {
    const q = input.value.trim();
    if (q.length < 2) { results.classList.remove('open'); return; }
    const found = DB.search(q);
    if (!found.length) {
      results.innerHTML = '<div class="search-result-item">Нічого не знайдено</div>';
      results.classList.add('open');
      return;
    }
    results.innerHTML = found.map(p => `
      <div class="search-result-item" data-id="${DB.sanitize(p.id)}">
        <img src="${DB.sanitize(p.img)}" alt="${DB.sanitize(p.name)}"
             onerror="this.src='https://via.placeholder.com/36x36/eee/aaa'" />
        <div>
          <div style="font-weight:600">${DB.sanitize(p.name)}</div>
          <div style="font-size:0.72rem;color:#999">${DB.sanitize(p.brand)} — ${p.price.toLocaleString('uk-UA')} ₴</div>
        </div>
      </div>`).join('');
    results.classList.add('open');

    results.querySelectorAll('.search-result-item').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.dataset.id;
        if (id) { DB.addToCart(id); updateCartUI(); showToast('Товар додано ✓', 'success'); }
        results.classList.remove('open');
        bar.classList.remove('open');
        input.value = '';
      });
    });
  };

  input?.addEventListener('input', doSearch);
  submit?.addEventListener('click', doSearch);
  document.addEventListener('click', e => {
    if (!bar?.contains(e.target) && e.target !== toggle) {
      results?.classList.remove('open');
    }
  });
}

/* ════════════════════════════════════════════════
   CART
   ════════════════════════════════════════════════ */
function initCart() {
  const cartBtn = document.getElementById('cart-toggle');
  const cartSidebar = document.getElementById('cart-sidebar');
  const cartClose = document.getElementById('cart-close');
  const overlay = document.getElementById('overlay');

  cartBtn?.addEventListener('click', () => openCart());
  cartClose?.addEventListener('click', () => closeCart());
  overlay?.addEventListener('click', () => closeCart());

  document.getElementById('checkout-btn')?.addEventListener('click', () => {
    const result = DB.placeOrder();
    if (result.error) { showToast(result.error, 'error'); return; }
    updateCartUI();
    closeCart();
    showToast('Замовлення оформлено! Очікуйте підтвердження 🎉', 'success');
  });

  updateCartUI();
}

function openCart() {
  document.getElementById('cart-sidebar')?.classList.add('open');
  document.getElementById('overlay')?.classList.add('open');
  updateCartUI();
}

function closeCart() {
  document.getElementById('cart-sidebar')?.classList.remove('open');
  document.getElementById('overlay')?.classList.remove('open');
}

function updateCartUI() {
  const cart = DB.getCart();
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const countEl = document.getElementById('cart-count');
  if (countEl) {
    countEl.textContent = count;
    countEl.classList.toggle('visible', count > 0);
  }

  const itemsEl = document.getElementById('cart-items');
  const footerEl = document.getElementById('cart-footer');
  if (!itemsEl) return;

  if (!cart.length) {
    itemsEl.innerHTML = '<p class="cart-empty">Кошик порожній</p>';
    if (footerEl) footerEl.style.display = 'none';
    return;
  }

  itemsEl.innerHTML = cart.map(i => `
    <div class="cart-item">
      <img src="${DB.sanitize(i.snapshot.img)}" alt="${DB.sanitize(i.snapshot.name)}"
           onerror="this.src='https://via.placeholder.com/64x80/eee/aaa'" />
      <div class="cart-item-info">
        <div class="cart-item-brand">${DB.sanitize(i.snapshot.brand)}</div>
        <div class="cart-item-name">${DB.sanitize(i.snapshot.name)}</div>
        <div class="cart-item-price">${(i.snapshot.price * i.qty).toLocaleString('uk-UA')} ₴ × ${i.qty}</div>
      </div>
      <button class="cart-item-remove" data-pid="${DB.sanitize(i.productId)}" title="Видалити">✕</button>
    </div>`).join('');

  itemsEl.querySelectorAll('.cart-item-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      DB.removeFromCart(btn.dataset.pid);
      updateCartUI();
    });
  });

  const total = document.getElementById('cart-total-price');
  if (total) total.textContent = DB.cartTotal().toLocaleString('uk-UA') + ' ₴';
  if (footerEl) footerEl.style.display = 'block';
}

/* ════════════════════════════════════════════════
   AUTH
   ════════════════════════════════════════════════ */
function initAuth() {
  // Tabs
  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(tab.dataset.tab + '-form')?.classList.add('active');
    });
  });

  // Profile button
  document.getElementById('profile-btn')?.addEventListener('click', () => {
    const session = DB.getSession();
    if (session) { openModal('profile-modal'); updateProfileUI(session); }
    else { openModal('auth-modal'); }
  });

  // Login
  document.getElementById('login-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const email = document.getElementById('login-email')?.value || '';
    const password = document.getElementById('login-password')?.value || '';
    const errEl = document.getElementById('login-error');
    const result = await DB.login({ email, password });
    if (result.error) { if(errEl) errEl.textContent = result.error; return; }
    closeModal('auth-modal');
    syncHeader();
    showToast(`Ласкаво просимо, ${result.user.name}!`, 'success');
  });

  // Register
  document.getElementById('register-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const name = document.getElementById('reg-name')?.value || '';
    const email = document.getElementById('reg-email')?.value || '';
    const password = document.getElementById('reg-password')?.value || '';
    const confirm = document.getElementById('reg-confirm')?.value || '';
    const errEl = document.getElementById('reg-error');

    if (password !== confirm) { if(errEl) errEl.textContent = 'Паролі не співпадають'; return; }
    const result = await DB.register({ name, email, password });
    if (result.error) { if(errEl) errEl.textContent = result.error; return; }
    closeModal('auth-modal');
    syncHeader();
    showToast(`Реєстрація успішна! Ласкаво просимо, ${result.user.name}! 🎉`, 'success');
  });

  // Logout
  document.getElementById('logout-btn')?.addEventListener('click', () => {
    DB.logout();
    closeModal('profile-modal');
    syncHeader();
    showToast('Ви вийшли з акаунту');
  });

  // Modal close buttons
  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.modal));
  });

  // Close modal on backdrop click
  document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', e => {
      if (e.target === modal) closeModal(modal.id);
    });
  });
}

function openModal(id) {
  document.getElementById(id)?.classList.add('open');
}
function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
}

function updateProfileUI(session) {
  const nameEl = document.getElementById('profile-name');
  const emailEl = document.getElementById('profile-email');
  const avatarEl = document.getElementById('profile-avatar');
  if (nameEl) nameEl.textContent = DB.sanitize(session.name);
  if (emailEl) emailEl.textContent = DB.sanitize(session.email);
  if (avatarEl) avatarEl.textContent = (session.name || '?')[0].toUpperCase();
}

function syncHeader() {
  const session = DB.getSession();
  const profileBtn = document.getElementById('profile-btn');
  if (!profileBtn) return;
  if (session) {
    profileBtn.style.opacity = '1';
    profileBtn.title = session.name;
  } else {
    profileBtn.style.opacity = '0.6';
    profileBtn.title = 'Профіль';
  }
}

/* ════════════════════════════════════════════════
   ADMIN PANEL
   ════════════════════════════════════════════════ */
function initAdmin() {
  // Admin tab switching
  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
      tab.classList.add('active');
      const section = document.getElementById('atab-' + tab.dataset.atab);
      if (section) { section.classList.add('active'); loadAdminSection(tab.dataset.atab); }
    });
  });

  // Add product button
  document.getElementById('add-product-btn')?.addEventListener('click', () => {
    openModal('add-product-modal');
  });

  // Add product form
  document.getElementById('add-product-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const product = {
      name: document.getElementById('p-name')?.value || '',
      brand: document.getElementById('p-brand')?.value || '',
      price: document.getElementById('p-price')?.value || 0,
      tag: document.getElementById('p-tag')?.value || 'new',
      img: document.getElementById('p-img')?.value || ''
    };
    const result = DB.addProduct(product);
    if (result.error) { showToast(result.error, 'error'); return; }
    closeModal('add-product-modal');
    loadAdminSection('products');
    renderNewArrivals();
    showToast('Товар додано ✓', 'success');
    document.getElementById('add-product-form')?.reset();
  });
}

function openAdminPanel() {
  const session = DB.getSession();
  if (!session || session.role !== 'admin') {
    showToast('Доступ заборонено. Увійдіть як адміністратор.', 'error');
    openModal('auth-modal');
    return;
  }
  openModal('admin-modal');
  loadAdminSection('users');
}

function loadAdminSection(tab) {
  if (tab === 'users') {
    const tbody = document.getElementById('users-tbody');
    if (!tbody) return;
    const users = DB.getUsers();
    tbody.innerHTML = users.map((u, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${DB.sanitize(u.name)}</td>
        <td>${DB.sanitize(u.email)}</td>
        <td><span style="font-weight:600;color:${u.role==='admin'?'#222':'#777'}">${u.role}</span></td>
        <td>${new Date(u.createdAt).toLocaleDateString('uk-UA')}</td>
        <td>
          ${u.id !== 'usr_admin' ? `
            <button class="admin-action-btn promote" data-uid="${DB.sanitize(u.id)}">${u.role==='admin'?'→ user':'→ admin'}</button>
            <button class="admin-action-btn delete" data-uid="${DB.sanitize(u.id)}">Видалити</button>
          ` : '<span style="color:#999;font-size:0.75rem">СУПЕРАДМІН</span>'}
        </td>
      </tr>`).join('');

    tbody.querySelectorAll('.promote').forEach(btn => {
      btn.addEventListener('click', () => { DB.promoteUser(btn.dataset.uid); loadAdminSection('users'); });
    });
    tbody.querySelectorAll('.delete').forEach(btn => {
      btn.addEventListener('click', () => { DB.deleteUser(btn.dataset.uid); loadAdminSection('users'); showToast('Користувача видалено'); });
    });
  }

  if (tab === 'products') {
    const tbody = document.getElementById('products-tbody');
    if (!tbody) return;
    const products = DB.getProducts();
    tbody.innerHTML = products.map((p, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${DB.sanitize(p.name)}</td>
        <td>${DB.sanitize(p.brand)}</td>
        <td>${p.price.toLocaleString('uk-UA')} ₴</td>
        <td>${tagLabel(p.tag)}</td>
        <td><button class="admin-action-btn delete" data-pid="${DB.sanitize(p.id)}">Видалити</button></td>
      </tr>`).join('');

    tbody.querySelectorAll('.delete').forEach(btn => {
      btn.addEventListener('click', () => {
        DB.deleteProduct(btn.dataset.pid);
        loadAdminSection('products');
        renderNewArrivals();
        showToast('Товар видалено');
      });
    });
  }

  if (tab === 'orders') {
    const tbody = document.getElementById('orders-tbody');
    if (!tbody) return;
    const orders = DB.getOrders();
    if (!orders.length) { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#999;padding:20px">Замовлень ще немає</td></tr>'; return; }
    tbody.innerHTML = orders.map((o, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${DB.sanitize(o.userName)}</td>
        <td>${o.total.toLocaleString('uk-UA')} ₴</td>
        <td><span style="color:#27ae60;font-weight:600">${DB.sanitize(o.status)}</span></td>
        <td>${new Date(o.createdAt).toLocaleDateString('uk-UA')}</td>
      </tr>`).join('');
  }
}

/* ════════════════════════════════════════════════
   ADMIN KEYBOARD SHORTCUT: Ctrl+Shift+A
   ════════════════════════════════════════════════ */
function checkAdminShortcut() {
  document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.shiftKey && e.key === 'A') {
      e.preventDefault();
      openAdminPanel();
    }
  });
}
