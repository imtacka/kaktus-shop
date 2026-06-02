/**
 * db.js — Kaktus Shop client-side database (localStorage)
 * Simulates a real DB with users, products, orders, sessions.
 * In production this would be replaced with a real backend API.
 */

const DB = (() => {

  /* ─── Helpers ─── */
  const get = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const set = (key, val) => localStorage.setItem(key, JSON.stringify(val));

  /* ─── Sanitise strings to prevent XSS ─── */
  const sanitize = (str) => {
    if (typeof str !== 'string') return '';
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  };

  /* ─── Hash passwords (simple SHA-256 via SubtleCrypto) ─── */
  const hashPass = async (pass) => {
    const enc = new TextEncoder().encode(pass);
    const buf = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  };

  /* ─── Init default data ─── */
  const init = async () => {
    if (!get('kk_users')) {
      // Create default admin
      const adminHash = await hashPass('Admin@1234!');
      set('kk_users', [{
        id: 'usr_admin',
        name: 'Admin',
        email: 'admin@kaktus.shop',
        passwordHash: adminHash,
        role: 'admin',
        createdAt: new Date().toISOString()
      }]);
    }
    if (!get('kk_products')) set('kk_products', defaultProducts);
    if (!get('kk_orders')) set('kk_orders', []);
    if (!get('kk_cart')) set('kk_cart', []);
  };

  /* ─── Session ─── */
  const getSession = () => get('kk_session');
  const setSession = (user) => {
    const { passwordHash, ...safe } = user; // never expose hash
    set('kk_session', safe);
  };
  const clearSession = () => localStorage.removeItem('kk_session');

  /* ─── Users ─── */
  const getUsers = () => get('kk_users') || [];
  const saveUsers = (users) => set('kk_users', users);

  const register = async ({ name, email, password }) => {
    // Validation
    if (!name || name.trim().length < 2) return { error: "Ім'я занадто коротке" };
    if (!email || !/^[^@]+@[^@]+\.[^@]+$/.test(email)) return { error: 'Невірний email' };
    if (!password || password.length < 8) return { error: 'Пароль мінімум 8 символів' };
    // Check if email is not XSS
    const safeEmail = sanitize(email.toLowerCase().trim());
    const safeName = sanitize(name.trim());

    const users = getUsers();
    if (users.find(u => u.email === safeEmail)) return { error: 'Email вже зареєстровано' };

    const hash = await hashPass(password);
    const newUser = {
      id: 'usr_' + Date.now(),
      name: safeName,
      email: safeEmail,
      passwordHash: hash,
      role: 'user',
      createdAt: new Date().toISOString()
    };
    users.push(newUser);
    saveUsers(users);
    setSession(newUser);
    return { user: newUser };
  };

  const login = async ({ email, password }) => {
    if (!email || !password) return { error: 'Заповніть всі поля' };
    const safeEmail = email.toLowerCase().trim();
    const users = getUsers();
    const user = users.find(u => u.email === safeEmail);
    if (!user) return { error: 'Користувача не знайдено' };

    const hash = await hashPass(password);
    if (hash !== user.passwordHash) return { error: 'Невірний пароль' };

    setSession(user);
    return { user };
  };

  const logout = () => clearSession();

  const deleteUser = (id) => {
    const session = getSession();
    if (!session || session.role !== 'admin') return false;
    const users = getUsers().filter(u => u.id !== id && u.id !== 'usr_admin');
    saveUsers(users);
    return true;
  };

  const promoteUser = (id) => {
    const users = getUsers();
    const idx = users.findIndex(u => u.id === id);
    if (idx === -1) return false;
    users[idx].role = users[idx].role === 'admin' ? 'user' : 'admin';
    saveUsers(users);
    return true;
  };

  /* ─── Products ─── */
  const getProducts = () => get('kk_products') || defaultProducts;
  const saveProducts = (products) => set('kk_products', products);

  const addProduct = (product) => {
    const session = getSession();
    if (!session || session.role !== 'admin') return { error: 'Доступ заборонено' };

    const products = getProducts();
    const newProduct = {
      id: 'prd_' + Date.now(),
      name: sanitize(product.name),
      brand: sanitize(product.brand),
      price: Math.abs(parseFloat(product.price)) || 0,
      oldPrice: product.oldPrice ? Math.abs(parseFloat(product.oldPrice)) : null,
      tag: ['new', 'sale', 'hit'].includes(product.tag) ? product.tag : 'new',
      img: product.img || 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80',
      createdAt: new Date().toISOString()
    };
    products.unshift(newProduct);
    saveProducts(products);
    return { product: newProduct };
  };

  const deleteProduct = (id) => {
    const session = getSession();
    if (!session || session.role !== 'admin') return false;
    saveProducts(getProducts().filter(p => p.id !== id));
    return true;
  };

  /* ─── Cart ─── */
  const getCart = () => get('kk_cart') || [];
  const saveCart = (cart) => set('kk_cart', cart);

  const addToCart = (productId) => {
    const products = getProducts();
    const product = products.find(p => p.id === productId);
    if (!product) return false;

    const cart = getCart();
    const existing = cart.find(i => i.productId === productId);
    if (existing) { existing.qty += 1; }
    else { cart.push({ productId, qty: 1, snapshot: product }); }
    saveCart(cart);
    return true;
  };

  const removeFromCart = (productId) => {
    saveCart(getCart().filter(i => i.productId !== productId));
  };

  const clearCart = () => set('kk_cart', []);

  const cartTotal = () =>
    getCart().reduce((sum, i) => sum + i.snapshot.price * i.qty, 0);

  /* ─── Orders ─── */
  const getOrders = () => get('kk_orders') || [];

  const placeOrder = () => {
    const session = getSession();
    const cart = getCart();
    if (!cart.length) return { error: 'Кошик порожній' };

    const order = {
      id: 'ord_' + Date.now(),
      userId: session ? session.id : 'guest',
      userName: session ? session.name : 'Гість',
      items: cart,
      total: cartTotal(),
      status: 'Прийнято',
      createdAt: new Date().toISOString()
    };
    const orders = getOrders();
    orders.unshift(order);
    set('kk_orders', orders);
    clearCart();
    return { order };
  };

  /* ─── Search ─── */
  const search = (query) => {
    if (!query || query.trim().length < 2) return [];
    const q = query.toLowerCase().trim();
    // Sanitise query before using in DOM
    const safeQ = sanitize(q);
    return getProducts()
      .filter(p =>
        p.name.toLowerCase().includes(safeQ) ||
        p.brand.toLowerCase().includes(safeQ)
      )
      .slice(0, 6);
  };

  return {
    init,
    getSession, setSession, clearSession,
    getUsers, register, login, logout, deleteUser, promoteUser,
    getProducts, addProduct, deleteProduct,
    getCart, addToCart, removeFromCart, clearCart, cartTotal,
    getOrders, placeOrder,
    search, sanitize
  };

})();

/* ─── Default product catalogue ─── */
const defaultProducts = [
  { id:'prd_001', brand:'Adidas', name:'Ultraboost 24', price:4299, tag:'new', img:'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80', createdAt:new Date().toISOString() },
  { id:'prd_002', brand:'Nike', name:'Air Max 270', price:3799, oldPrice:4500, tag:'sale', img:'https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?w=600&q=80', createdAt:new Date().toISOString() },
  { id:'prd_003', brand:'Jordan', name:'Air Jordan 1 Retro', price:5499, tag:'hit', img:'https://images.unsplash.com/photo-1556906781-9a412961d28e?w=600&q=80', createdAt:new Date().toISOString() },
  { id:'prd_004', brand:'Hugo Boss', name:'Premium Polo', price:2899, tag:'new', img:'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&q=80', createdAt:new Date().toISOString() },
  { id:'prd_005', brand:'Converse', name:'Chuck Taylor All Star', price:1899, oldPrice:2200, tag:'sale', img:'https://images.unsplash.com/photo-1539185441755-769473a23570?w=600&q=80', createdAt:new Date().toISOString() },
  { id:'prd_006', brand:'Nike', name:'Dri-FIT Hoodie', price:2199, tag:'new', img:'https://images.unsplash.com/photo-1556821840-3a63f15732ce?w=600&q=80', createdAt:new Date().toISOString() },
  { id:'prd_007', brand:'Adidas', name:'Originals Треки', price:3199, tag:'hit', img:'https://images.unsplash.com/photo-1571945153237-4929e783af4a?w=600&q=80', createdAt:new Date().toISOString() },
  { id:'prd_008', brand:'Hugo Boss', name:'Slim Fit Jacket', price:6799, tag:'new', img:'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=600&q=80', createdAt:new Date().toISOString() },
];
