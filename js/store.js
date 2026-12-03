// Lớp dữ liệu: tài khoản, giao dịch, hồ sơ tài chính, khoản trả góp, hũ tích lũy, hàng chờ 48 giờ, đọc ảnh bằng AI.
// Mọi hàm đều trả về Promise để đổi sang Backend thật (FG.config.USE_MOCK = false) mà không phải sửa các trang.
//
// Hợp đồng API cho Backend (đường dẫn tính từ API_BASE_URL):
//   POST /auth/register | /auth/login | /auth/demo        -> { token, user }
//   Tài khoản khách không có API: luôn lưu trên trình duyệt đã tạo ra nó (xem FG.auth.loginGuest).
//   GET  /transactions, POST /transactions, PUT|DELETE /transactions/:id
//   GET  /categories, POST /categories { type, name, icon, color }, PUT|DELETE /categories/:id
//        -> danh mục tự tạo; DELETE chỉ ẩn (hidden: true) để giao dịch cũ vẫn giữ tên danh mục
//   GET  /me/profile, PUT /me/profile                      -> hồ sơ tài chính (thu nhập, chi cố định, mức tối thiểu)
//   GET  /debts, POST /debts, PUT|DELETE /debts/:id, POST /debts/:id/pay { account } -> { debt, transaction }
//   GET  /goals, POST /goals, PUT|DELETE /goals/:id, POST /goals/:id/deposit { amount }
//   GET  /cooldowns, POST /cooldowns, PUT /cooldowns/:id { status } | { status: "waiting", until } (hoãn tiếp, chạy lại 48h)
//   POST /ai/bnpl | /ai/debts | /ai/receipt  (multipart: image, type) -> JSON nháp, xem mock/extract-*.json
//   GET  /forecast?days=30                                 -> dự báo số dư (Cashflow Engine), cùng dạng FG.cashflow.forecast
//   POST /checks { item, days: 60 }                        -> kết quả kiểm tra giỏ trả góp, xem FG.risk.check:
//        { item, status, start, buffer, daily, payday, income, focus, base, buy, causes, dues, plan, signals, nudge: { text, source } }
//
// Luồng theo kiến trúc:
//   - Mọi request đi qua API Router với JWT của Supabase Auth (FG.api gắn header Authorization).
//   - Gemini chỉ đọc ảnh và trả JSON nháp; giao diện luôn cho người dùng duyệt/sửa rồi mới lưu hoặc kiểm tra.
//   - Kết luận an toàn / cần chú ý / nguy cơ do engine tính; Gemini Nudge chỉ viết lời nhắc, lỗi thì dùng câu mặc định.
//   - /checks không lưu gì. Lựa chọn của người dùng mới được lưu: hoãn 48h -> /cooldowns, hũ -> /goals, chốt đơn -> /debts.
//   - Số dư = số dư đầu kỳ + tổng giao dịch theo ví (tiền mặt, ngân hàng, ví điện tử); không lưu cột số dư riêng.
window.FG = window.FG || {};
(function (FG) {
  const K = {
    users: 'fg_users',
    session: 'fg_session',
    tx: (uid) => 'fg_tx_' + uid,
    profile: (uid) => 'fg_profile_' + uid,
    debts: (uid) => 'fg_debts_' + uid,
    goals: (uid) => 'fg_goals_' + uid,
    cool: (uid) => 'fg_cool_' + uid,
    check: (uid) => 'fg_check_' + uid,
    cats: (uid) => 'fg_cats_' + uid,
    demoVersion: 'fg_demo_v',
    guest: 'fg_guest',
  };
  const DEMO_VERSION = '2';
  const read = (k, d) => {
    try {
      const v = JSON.parse(localStorage.getItem(k));
      return v == null ? d : v;
    } catch (e) {
      return d;
    }
  };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  // Tài khoản khách luôn đọc/ghi trên máy này, kể cả khi đã nối Backend thật
  const mock = () => FG.config.USE_MOCK || !!(FG.auth && (FG.auth.currentUser() || {}).guest);
  const uid = () => {
    const u = FG.auth.currentUser();
    if (!u) throw new Error('Bạn chưa đăng nhập.');
    return u.id;
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function hash(text) {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    return 'plain:' + text;
  }

  const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, opening: u.opening || {}, onboarded: u.onboarded !== false, guest: !!u.guest });
  const setSessionUser = (patch) => {
    const s = read(K.session, null);
    if (!s) return;
    s.user = Object.assign({}, s.user, patch);
    write(K.session, s);
  };

  // ---------- Tài khoản ----------
  const DEMO_EMAIL = 'demo@finguard.vn';

  FG.auth = {
    currentUser() {
      const s = read(K.session, null);
      return s && s.user ? s.user : null;
    },

    async register({ name, email, password, opening }) {
      email = email.trim().toLowerCase();
      if (!mock()) {
        const data = await FG.api.post('/auth/register', { name, email, password, opening });
        write(K.session, { token: data.token, user: Object.assign({ onboarded: false }, data.user) });
        return data.user;
      }
      const users = read(K.users, []);
      if (users.some((u) => u.email === email)) {
        throw new Error('Email này đã có tài khoản. Hãy đăng nhập.');
      }
      const user = {
        id: newId(),
        name: name.trim(),
        email,
        passHash: await hash(password),
        opening: opening || {},
        onboarded: false,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      write(K.users, users);
      write(K.session, { token: 'mock-' + newId(), user: publicUser(user) });
      return publicUser(user);
    },

    async login({ email, password }) {
      email = email.trim().toLowerCase();
      if (!mock()) {
        const data = await FG.api.post('/auth/login', { email, password });
        write(K.session, { token: data.token, user: data.user });
        return data.user;
      }
      const users = read(K.users, []);
      const user = users.find((u) => u.email === email);
      if (!user || user.passHash !== (await hash(password))) {
        throw new Error('Email hoặc mật khẩu chưa đúng.');
      }
      write(K.session, { token: 'mock-' + newId(), user: publicUser(user) });
      if (user.id === 'demo') FG.seed.ensureDemo();
      return FG.auth.currentUser();
    },

    async loginDemo() {
      if (!mock()) {
        const data = await FG.api.post('/auth/demo');
        write(K.session, { token: data.token, user: data.user });
        return data.user;
      }
      const users = read(K.users, []);
      let user = users.find((u) => u.email === DEMO_EMAIL);
      if (!user) {
        user = { id: 'demo', name: 'Nguyễn Văn An', email: DEMO_EMAIL, passHash: await hash('demo1234'), opening: {}, createdAt: new Date().toISOString() };
        users.push(user);
        write(K.users, users);
        localStorage.removeItem(K.demoVersion);
      }
      write(K.session, { token: 'mock-demo', user: publicUser(user) });
      FG.seed.ensureDemo();
      return FG.auth.currentUser();
    },

    // Tài khoản khách: không cần email, mật khẩu. Mỗi trình duyệt có một tài khoản khách riêng;
    // đăng xuất rồi bấm lại vẫn mở đúng dữ liệu cũ, nhưng sang máy khác hoặc xóa dữ liệu trình duyệt là không còn.
    guestOnDevice() {
      const id = localStorage.getItem(K.guest);
      return !!id && read(K.users, []).some((u) => u.id === id);
    },

    async loginGuest() {
      const users = read(K.users, []);
      const id = localStorage.getItem(K.guest);
      let user = id && users.find((u) => u.id === id);
      if (!user) {
        user = { id: 'guest-' + newId(), name: 'Khách', email: '', guest: true, opening: {}, onboarded: false, createdAt: new Date().toISOString() };
        users.push(user);
        write(K.users, users);
        localStorage.setItem(K.guest, user.id);
      }
      write(K.session, { token: 'local-guest', user: publicUser(user) });
      return publicUser(user);
    },

    logout() {
      localStorage.removeItem(K.session);
      location.replace('auth.html');
    },
  };

  // ---------- Giao dịch ----------
  const sortTx = (a, b) => (a.date === b.date ? (b.createdAt || '').localeCompare(a.createdAt || '') : b.date.localeCompare(a.date));
  const clean = (t) => ({
    type: t.type === 'income' ? 'income' : 'expense',
    amount: Math.round(Number(t.amount) || 0),
    category: t.category,
    account: t.account || 'cash',
    date: t.date,
    note: (t.note || '').trim().slice(0, 80),
  });

  FG.tx = {
    async list() {
      if (!mock()) return (await FG.api.get('/transactions')).sort(sortTx);
      return read(K.tx(uid()), []).sort(sortTx);
    },
    async get(id) {
      if (!mock()) return FG.api.get('/transactions/' + id);
      return read(K.tx(uid()), []).find((t) => t.id === id) || null;
    },
    async add(data) {
      if (!mock()) return FG.api.post('/transactions', clean(data));
      const all = read(K.tx(uid()), []);
      const t = { id: newId(), ...clean(data), createdAt: new Date().toISOString() };
      all.push(t);
      write(K.tx(uid()), all);
      return t;
    },
    async update(id, data) {
      if (!mock()) return FG.api.put('/transactions/' + id, clean(data));
      const all = read(K.tx(uid()), []);
      const i = all.findIndex((t) => t.id === id);
      if (i < 0) throw new Error('Không tìm thấy giao dịch này. Có thể nó đã bị xóa.');
      all[i] = { ...all[i], ...clean(data) };
      write(K.tx(uid()), all);
      return all[i];
    },
    async remove(id) {
      if (!mock()) return FG.api.del('/transactions/' + id);
      const all = read(K.tx(uid()), []);
      const t = all.find((x) => x.id === id);
      write(K.tx(uid()), all.filter((x) => x.id !== id));
      return t;
    },
    // Dùng cho nút "Hoàn tác" sau khi xóa
    async restore(t) {
      if (!mock()) return FG.api.post('/transactions', clean(t));
      const all = read(K.tx(uid()), []);
      all.push(t);
      write(K.tx(uid()), all);
      return t;
    },
  };

  // ---------- Hồ sơ tài chính (nhập ở trang Thiết lập) ----------
  const cleanProfile = (p) => ({
    onboarded: true,
    income: Math.round(Number(p.income) || 0),
    incomeLabel: (p.incomeLabel || '').trim().slice(0, 60) || 'Thu nhập hàng tháng',
    payday: Math.min(31, Math.max(1, Number(p.payday) || 1)),
    livingMonthly: Math.round(Number(p.livingMonthly) || 0),
    buffer: Math.round(Number(p.buffer) || 0),
    fixed: (p.fixed || [])
      .filter((f) => f.name && Number(f.amount) > 0)
      .map((f) => ({ id: f.id || newId(), name: String(f.name).trim().slice(0, 40), amount: Math.round(Number(f.amount)), day: Math.min(31, Math.max(1, Number(f.day) || 1)) })),
    // Kế hoạch bù đắp dòng tiền (khi vẫn mua dù có cảnh báo): bớt perDay đồng chi sinh hoạt mỗi ngày đến ngày until
    plan: p.plan && p.plan.perDay > 0 && p.plan.until >= FG.date.today() ? { perDay: Math.round(p.plan.perDay), until: p.plan.until, item: p.plan.item || '', cuts: p.plan.cuts || [] } : null,
  });

  // ---------- Danh mục tự tạo ----------
  const HEX = /^#[0-9a-f]{6}$/i;
  function cleanCat(d, selfId) {
    const type = d.type === 'income' ? 'income' : 'expense';
    const name = String(d.name || '').replace(/\s+/g, ' ').trim();
    if (!name) throw new Error('Nhập tên danh mục.');
    if (name.length > 24) throw new Error('Tên danh mục tối đa 24 ký tự.');
    const fold = (x) => x.normalize('NFC').toLocaleLowerCase('vi');
    const dup = FG.CATEGORIES[type].find((c) => c.id !== selfId && fold(c.name) === fold(name));
    if (dup) throw new Error(`Đã có danh mục "${dup.name}" trong ${type === 'income' ? 'khoản thu' : 'khoản chi'}.`);
    return {
      type,
      name,
      icon: FG.CAT_ICONS.includes(d.icon) ? d.icon : 'other',
      color: HEX.test(d.color || '') ? d.color.toUpperCase() : FG.CAT_COLORS[0],
    };
  }
  FG.categories = {
    async list() {
      const all = mock() ? read(K.cats(uid()), []) : await FG.api.get('/categories');
      FG.setCustomCategories(all);
      return all;
    },
    async add(d) {
      const data = cleanCat(d);
      let c;
      if (!mock()) c = await FG.api.post('/categories', data);
      else {
        const all = read(K.cats(uid()), []);
        c = { id: 'c-' + newId(), ...data, custom: true, createdAt: new Date().toISOString() };
        all.push(c);
        write(K.cats(uid()), all);
      }
      FG.setCustomCategories([...FG.customCategories, c]);
      return c;
    },
    async update(id, d) {
      const old = FG.customCategories.find((x) => x.id === id);
      const data = cleanCat({ ...d, type: old ? old.type : d.type }, id);
      let c;
      if (!mock()) c = await FG.api.put('/categories/' + id, data);
      else {
        const all = read(K.cats(uid()), []);
        const i = all.findIndex((x) => x.id === id);
        if (i < 0) throw new Error('Không tìm thấy danh mục này.');
        all[i] = c = { ...all[i], ...data };
        write(K.cats(uid()), all);
      }
      FG.setCustomCategories(FG.customCategories.map((x) => (x.id === id ? c : x)));
      return c;
    },
    // Xóa = ẩn khỏi danh sách chọn; giao dịch cũ vẫn hiện đúng tên, biểu tượng, màu
    async remove(id) {
      if (!mock()) await FG.api.del('/categories/' + id);
      else write(K.cats(uid()), read(K.cats(uid()), []).map((x) => (x.id === id ? { ...x, hidden: true } : x)));
      FG.setCustomCategories(FG.customCategories.map((x) => (x.id === id ? { ...x, hidden: true } : x)));
    },
  };
  // Nạp sẵn danh mục tự tạo: bản mock đọc đồng bộ nên mọi trang có ngay; Backend thật thì trang chờ FG.categories.ready
  FG.categories.ready = (() => {
    try {
      if (!FG.auth.currentUser()) return Promise.resolve([]);
      if (mock()) {
        const all = read(K.cats(uid()), []);
        FG.setCustomCategories(all);
        return Promise.resolve(all);
      }
      return FG.categories.list().catch(() => []);
    } catch (e) {
      return Promise.resolve([]);
    }
  })();

  FG.profile = {
    async get() {
      if (!mock()) return FG.api.get('/me/profile');
      return read(K.profile(uid()), { onboarded: false, income: 0, payday: 1, fixed: [], livingMonthly: 0, buffer: 0 });
    },
    async save(p) {
      const data = cleanProfile(p);
      if (!mock()) {
        const saved = await FG.api.put('/me/profile', data);
        setSessionUser({ onboarded: true });
        return saved;
      }
      write(K.profile(uid()), data);
      const users = read(K.users, []);
      const u = users.find((x) => x.id === uid());
      if (u) {
        u.onboarded = true;
        write(K.users, users);
      }
      setSessionUser({ onboarded: true });
      return data;
    },
    async setPlan(plan) {
      const p = await FG.profile.get();
      return FG.profile.save(Object.assign({}, p, { plan }));
    },
  };

  // ---------- Khoản trả góp / mua trước trả sau ----------
  const cleanDebt = (d) => ({
    platform: String(d.platform || 'Khác').trim().slice(0, 30),
    item: String(d.item || '').trim().slice(0, 60),
    amount: Math.round(Number(d.amount) || 0),
    count: Math.min(36, Math.max(1, Number(d.count) || 1)),
    firstDue: d.firstDue,
    paid: Math.max(0, Number(d.paid) || 0),
    source: d.source || 'manual',
  });

  FG.debts = {
    async list() {
      if (!mock()) return FG.api.get('/debts');
      return read(K.debts(uid()), []);
    },
    async add(d) {
      if (!mock()) return FG.api.post('/debts', cleanDebt(d));
      const all = read(K.debts(uid()), []);
      const debt = { id: newId(), ...cleanDebt(d), createdAt: new Date().toISOString() };
      all.push(debt);
      write(K.debts(uid()), all);
      return debt;
    },
    async update(id, d) {
      if (!mock()) return FG.api.put('/debts/' + id, cleanDebt(d));
      const all = read(K.debts(uid()), []);
      const i = all.findIndex((x) => x.id === id);
      if (i < 0) throw new Error('Không tìm thấy khoản trả góp này.');
      all[i] = { ...all[i], ...cleanDebt({ ...all[i], ...d }) };
      write(K.debts(uid()), all);
      return all[i];
    },
    async remove(id) {
      if (!mock()) return FG.api.del('/debts/' + id);
      const all = read(K.debts(uid()), []);
      write(K.debts(uid()), all.filter((x) => x.id !== id));
    },
    // Trả kỳ tiếp theo: tăng số kỳ đã trả + ghi một khoản chi "Trả góp"
    async pay(id, account) {
      if (!mock()) return FG.api.post('/debts/' + id + '/pay', { account });
      const all = read(K.debts(uid()), []);
      const d = all.find((x) => x.id === id);
      if (!d) throw new Error('Không tìm thấy khoản trả góp này.');
      const due = FG.cashflow.nextDue(d);
      if (!due) throw new Error('Khoản này đã trả hết.');
      d.paid = (d.paid || 0) + 1;
      write(K.debts(uid()), all);
      const transaction = await FG.tx.add({
        type: 'expense',
        category: 'installment',
        account: account || 'ewallet',
        amount: due.amount,
        date: FG.date.today(),
        note: `${d.platform}, ${d.item} (kỳ ${due.index}/${due.total})`,
      });
      return { debt: d, transaction };
    },
    // Hoàn tác "Đã trả"
    async unpay(id, txId) {
      if (!mock()) return FG.api.post('/debts/' + id + '/unpay', { transactionId: txId });
      const all = read(K.debts(uid()), []);
      const d = all.find((x) => x.id === id);
      if (d && d.paid > 0) d.paid -= 1;
      write(K.debts(uid()), all);
      if (txId) await FG.tx.remove(txId);
    },
  };

  // ---------- Hũ tích lũy (tiền để riêng, không tính vào số dư khả dụng) ----------
  FG.goals = {
    async list() {
      if (!mock()) return FG.api.get('/goals');
      return read(K.goals(uid()), []);
    },
    async add(g) {
      const data = {
        name: String(g.name || '').trim().slice(0, 60),
        target: Math.round(Number(g.target) || 0),
        saved: Math.round(Number(g.saved) || 0),
        days: Math.max(1, Number(g.days) || 30),
        perDay: Math.round(Number(g.perDay) || 0),
        source: g.source || 'manual',
        link: g.link || null,
        status: 'saving',
      };
      if (!data.perDay) data.perDay = Math.ceil((data.target - data.saved) / data.days / 1000) * 1000;
      if (!mock()) return FG.api.post('/goals', data);
      const all = read(K.goals(uid()), []);
      const goal = { id: newId(), ...data, createdAt: new Date().toISOString() };
      all.push(goal);
      write(K.goals(uid()), all);
      return goal;
    },
    async deposit(id, amount) {
      if (!mock()) return FG.api.post('/goals/' + id + '/deposit', { amount });
      const all = read(K.goals(uid()), []);
      const g = all.find((x) => x.id === id);
      if (!g) throw new Error('Không tìm thấy hũ này.');
      g.saved = Math.max(0, g.saved + Math.round(amount));
      if (g.saved >= g.target && g.status === 'saving') g.status = 'ready';
      if (g.saved < g.target && g.status === 'ready') g.status = 'saving';
      write(K.goals(uid()), all);
      return g;
    },
    async update(id, patch) {
      if (!mock()) return FG.api.put('/goals/' + id, patch);
      const all = read(K.goals(uid()), []);
      const g = all.find((x) => x.id === id);
      if (!g) throw new Error('Không tìm thấy hũ này.');
      Object.assign(g, patch);
      write(K.goals(uid()), all);
      return g;
    },
    async remove(id) {
      if (!mock()) return FG.api.del('/goals/' + id);
      write(K.goals(uid()), read(K.goals(uid()), []).filter((x) => x.id !== id));
    },
  };

  // ---------- Hàng chờ 48 giờ ----------
  const COOL_MS = 48 * 3600 * 1000;
  FG.cooldowns = {
    HOURS: 48,
    async list() {
      if (!mock()) return FG.api.get('/cooldowns');
      return read(K.cool(uid()), []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async add(item) {
      const now = Date.now();
      const data = {
        item: item.name,
        platform: item.platform,
        total: item.total,
        count: item.count,
        amount: item.amount,
        dueDay: item.dueDay,
        status: 'waiting',
        until: new Date(now + COOL_MS).toISOString(),
      };
      if (!mock()) return FG.api.post('/cooldowns', data);
      const all = read(K.cool(uid()), []);
      const c = { id: newId(), ...data, createdAt: new Date(now).toISOString() };
      all.push(c);
      write(K.cool(uid()), all);
      return c;
    },
    async setStatus(id, status) {
      if (!mock()) return FG.api.put('/cooldowns/' + id, { status });
      const all = read(K.cool(uid()), []);
      const c = all.find((x) => x.id === id);
      if (!c) throw new Error('Không tìm thấy món này trong hàng chờ.');
      c.status = status;
      c.decidedAt = new Date().toISOString();
      write(K.cool(uid()), all);
      return c;
    },
    // Hết 48 giờ, kiểm tra lại rồi chọn hoãn tiếp: chạy lại đồng hồ trên chính món đó,
    // không tạo món mới và không tính là "đã tránh mua"
    async restart(id) {
      const until = new Date(Date.now() + COOL_MS).toISOString();
      if (!mock()) return FG.api.put('/cooldowns/' + id, { status: 'waiting', until });
      const all = read(K.cool(uid()), []);
      const c = all.find((x) => x.id === id);
      if (!c) throw new Error('Không tìm thấy món này trong hàng chờ.');
      c.status = 'waiting';
      c.until = until;
      c.restarts = (c.restarts || 0) + 1;
      delete c.decidedAt;
      write(K.cool(uid()), all);
      return c;
    },
  };

  // ---------- Lần kiểm tra giỏ hàng gần nhất (trang Kiểm tra -> trang Kết quả) ----------
  FG.check = {
    get: () => read(K.check(uid()), null),
    set: (c) => write(K.check(uid()), Object.assign({ at: new Date().toISOString() }, c)),
    clear: () => localStorage.removeItem(K.check(uid())),
  };

  // ---------- Đọc ảnh bằng AI ----------
  // kind: 'bnpl' (giỏ hàng trả góp), 'debts' (danh sách khoản đang trả), 'receipt' (hóa đơn / biến động số dư)
  FG.ai = {
    async extract(kind, blob, fields) {
      if (!mock()) return FG.api.upload('/ai/' + kind, blob, fields);
      const [res] = await Promise.all([fetch('mock/extract-' + kind + '.json', { cache: 'no-store' }), wait(1500)]);
      if (!res.ok) throw new Error('Chưa đọc được ảnh. Thử lại hoặc nhập tay.');
      const data = await res.json();
      if (kind === 'receipt') return data[(fields && fields.type) || 'expense'];
      return data;
    },
  };

  // ---------- Kiểm tra rủi ro: Cashflow Engine + Anomaly Engine -> Hợp nhất rủi ro -> Gemini Nudge ----------
  // Kết luận (status) luôn do engine tính theo công thức cố định. Gemini chỉ viết lời nhắc;
  // Backend lỗi hoặc không trả lời nhắc thì giao diện dùng câu mặc định (fallbackNudge).
  const RISK_DAYS = 60;
  const FLEX = [
    { id: 'food', label: 'Ăn uống, trà sữa, cà phê' },
    { id: 'entertainment', label: 'Giải trí, đi chơi' },
    { id: 'shopping', label: 'Mua sắm lặt vặt' },
    { id: 'transport', label: 'Xe ôm công nghệ' },
  ];
  const short = (d) => FG.date.short(d);
  const vnd = (v) => (v < 0 ? '−' : '') + FG.fmt.num(Math.abs(v)) + ' đ';

  // Dữ liệu đầu vào cho engine (Backend đọc từ Supabase: profiles, transactions, debts, goals)
  async function engineInput() {
    const [txs, goals, profile, debts] = await Promise.all([FG.tx.list(), FG.goals.list(), FG.profile.get(), FG.debts.list()]);
    return { txs, goals, profile, debts, start: FG.calc.available(FG.auth.currentUser(), txs, goals) };
  }

  // Kế hoạch bù đắp: bớt bao nhiêu chi sinh hoạt mỗi ngày, đến ngày nào, để số dư không xuống dưới mức tối thiểu
  function compensation(fc, buffer, txs) {
    let perDay = 0;
    let until = null;
    fc.series.forEach((s, i) => {
      if (i === 0 || s.balance >= buffer) return;
      perDay = Math.max(perDay, (buffer - s.balance) / i);
      until = s.date;
    });
    if (!until) return null;
    perDay = Math.ceil(perDay / 1000) * 1000;
    // chia cho các nhóm chi linh hoạt theo mức chi 30 ngày qua (mỗi nhóm bớt tối đa một nửa)
    const from = FG.date.addDays(FG.date.today(), -30);
    const avg = FLEX.map((v) => ({
      ...v,
      daily: txs.filter((t) => t.type === 'expense' && t.category === v.id && t.date > from).reduce((a, t) => a + t.amount, 0) / 30,
    })).filter((v) => v.daily >= 1000);
    const pool = avg.reduce((a, v) => a + v.daily, 0);
    let left = perDay;
    const cuts = avg
      .sort((a, b) => b.daily - a.daily)
      .map((v) => {
        const c = Math.min(Math.ceil((perDay * v.daily) / (pool || 1) / 1000) * 1000, Math.floor(v.daily / 2 / 1000) * 1000, left);
        left -= c;
        return { id: v.id, label: v.label, now: Math.round(v.daily / 1000) * 1000, cut: c };
      })
      .filter((c) => c.cut > 0);
    if (left > 0 && cuts.length) cuts[0].cut += left;
    return { perDay, until, cuts, hard: !!pool && perDay > pool / 2 };
  }

  // Anomaly Engine (giai đoạn 2, bản mock): tín hiệu chi tiêu bất thường, chỉ dùng để viết lời nhắc
  function signals(txs, debts) {
    const out = [];
    const today = FG.date.today();
    const flex = (from, to) => txs.filter((t) => t.type === 'expense' && FLEX.some((f) => f.id === t.category) && t.date > from && t.date <= to).reduce((a, t) => a + t.amount, 0);
    const last7 = flex(FG.date.addDays(today, -7), today) / 7;
    const prev = flex(FG.date.addDays(today, -37), FG.date.addDays(today, -7)) / 30;
    if (prev > 0 && last7 >= prev * 1.5) out.push({ kind: 'spending-spike', ratio: Math.round((last7 / prev) * 10) / 10 });
    const running = debts.filter((d) => FG.cashflow.nextDue(d)).length;
    if (running >= 2) out.push({ kind: 'stacking', count: running + 1 });
    return out;
  }

  function signalText(s) {
    if (s.kind === 'spending-spike') return `7 ngày qua bạn chi sinh hoạt gấp ${String(s.ratio).replace('.', ',')} lần mức thường ngày.`;
    if (s.kind === 'stacking') return `Nếu mua, bạn sẽ trả cùng lúc ${s.count} khoản trả góp.`;
    return '';
  }

  // Lời nhắc mặc định, dùng khi Gemini lỗi hoặc chậm (và làm bản mock cho Gemini Nudge)
  function fallbackNudge(r) {
    const name = r.item && r.item.name ? r.item.name : 'món này';
    const extra = (r.signals || []).map(signalText).filter(Boolean)[0];
    let text;
    if (r.status === 'danger') text = `Khoan chốt ${name}. Ngày ${short(r.focus.date)} các khoản dồn vào cùng lúc, chờ 48 giờ hoặc gom tiền vào hũ sẽ an toàn hơn.`;
    else if (r.status === 'warning') text = `Mua ${name} vẫn được, nhưng quanh ngày ${short(r.focus.date)} bạn gần như không còn tiền dự phòng. Thử chờ 48 giờ rồi quyết.`;
    else text = `Dòng tiền đủ cho ${name}. FinGuard sẽ nhắc trước mỗi kỳ trả để bạn không trễ hạn.`;
    return { text: extra ? text + ' ' + extra : text, source: 'fallback' };
  }

  FG.risk = {
    DAYS: RISK_DAYS,
    fallbackNudge,
    signalText,

    // Dự báo số dư N ngày tới với dữ liệu đã lưu (Tổng quan, trang Kiểm tra)
    async forecast(days) {
      if (!mock()) return FG.api.get('/forecast?days=' + (days || 30));
      const d = await engineInput();
      return Object.assign({ start: d.start }, FG.cashflow.forecast({ start: d.start, profile: d.profile, debts: d.debts, days: days || 30, txs: d.txs }));
    },

    // Kiểm tra một giỏ trả góp đã được người dùng duyệt. Chưa lưu gì; lưu khi người dùng chọn hành động.
    async check(item) {
      const body = { item: { name: item.name, platform: item.platform, merchant: item.merchant || '', amount: item.amount, count: item.count, firstDue: item.firstDue, total: item.total }, days: RISK_DAYS };
      let r;
      if (!mock()) r = await FG.api.post('/checks', body);
      else {
        const d = await engineInput();
        const extra = { item: item.name, platform: item.platform, amount: item.amount, count: item.count, firstDue: item.firstDue };
        const base = FG.cashflow.forecast({ start: d.start, profile: d.profile, debts: d.debts, days: RISK_DAYS, txs: d.txs });
        const buy = FG.cashflow.forecast({ start: d.start, profile: d.profile, debts: d.debts, days: RISK_DAYS, txs: d.txs, extra });
        const status = buy.status;
        const focus = status === 'danger' ? buy.firstNegative : status === 'warning' ? buy.firstBelow : buy.min;
        const buffer = d.profile.buffer || 0;
        let plan = status === 'safe' ? null : compensation(buy, buffer, d.txs);
        if (plan) {
          const after = FG.cashflow.forecast({ start: d.start, profile: { ...d.profile, plan: { perDay: plan.perDay, until: plan.until } }, debts: d.debts, days: RISK_DAYS, txs: d.txs, extra });
          plan = { ...plan, after: { min: after.min } };
        }
        r = {
          item: body.item,
          status,
          start: d.start,
          buffer,
          daily: buy.daily,
          payday: d.profile.payday,
          income: d.profile.income || 0,
          focus: { date: focus.date, balance: focus.balance },
          base: { status: base.status, series: base.series, firstNegative: base.firstNegative },
          buy: { status: buy.status, series: buy.series, min: buy.min },
          causes: status === 'safe' ? [] : FG.cashflow.causes(buy, focus.date, 3),
          dues: FG.cashflow.dues({ ...extra, paid: 0 }).map((x) => ({ index: x.index, total: x.total, date: x.date, amount: x.amount })),
          plan,
          signals: signals(d.txs, d.debts),
        };
        await wait(500); // Gemini Nudge
        r.nudge = fallbackNudge(r);
        r.nudge.source = 'gemini';
      }
      if (!r.nudge || !r.nudge.text) r.nudge = fallbackNudge(r);
      return r;
    },
  };

  // ---------- Tính toán ----------
  FG.calc = {
    balances(user, txs) {
      const o = (user && user.opening) || {};
      const acc = { cash: o.cash || 0, bank: o.bank || 0, ewallet: o.ewallet || 0 };
      txs.forEach((t) => {
        acc[t.account] = (acc[t.account] || 0) + (t.type === 'income' ? t.amount : -t.amount);
      });
      return { ...acc, total: Object.values(acc).reduce((a, b) => a + b, 0) };
    },
    // Tiền đã để vào hũ: vẫn nằm trong tài khoản nhưng không được tiêu
    reserved: (goals) => (goals || []).filter((g) => g.status !== 'done').reduce((a, g) => a + (g.saved || 0), 0),
    available(user, txs, goals) {
      return FG.calc.balances(user, txs).total - FG.calc.reserved(goals);
    },
    totals(txs) {
      let income = 0;
      let expense = 0;
      txs.forEach((t) => (t.type === 'income' ? (income += t.amount) : (expense += t.amount)));
      return { income, expense, net: income - expense, count: txs.length };
    },
    inMonth: (txs, ym) => txs.filter((t) => t.date.startsWith(ym)),
    byCategory(txs, type) {
      const map = {};
      let sum = 0;
      txs.filter((t) => t.type === type).forEach((t) => {
        map[t.category] = (map[t.category] || 0) + t.amount;
        sum += t.amount;
      });
      return Object.entries(map)
        .map(([id, amount]) => ({ cat: FG.cat(id), amount, share: sum ? amount / sum : 0 }))
        .sort((a, b) => b.amount - a.amount);
    },
    // Chuỗi theo ngày cho biểu đồ: số dư cuối ngày, tổng thu, tổng chi
    daily(user, txs, days) {
      const end = FG.date.today();
      const start = FG.date.addDays(end, -(days - 1));
      const o = (user && user.opening) || {};
      let bal = (o.cash || 0) + (o.bank || 0) + (o.ewallet || 0);
      const byDay = {};
      txs.forEach((t) => {
        const v = t.type === 'income' ? t.amount : -t.amount;
        if (t.date < start) bal += v;
        else (byDay[t.date] = byDay[t.date] || []).push(t);
      });
      const out = [];
      for (let i = 0; i < days; i++) {
        const d = FG.date.addDays(start, i);
        let inc = 0;
        let exp = 0;
        (byDay[d] || []).forEach((t) => (t.type === 'income' ? (inc += t.amount) : (exp += t.amount)));
        bal += inc - exp;
        out.push({ date: d, income: inc, expense: exp, balance: bal });
      }
      return out;
    },
  };

  // ---------- Dữ liệu demo (kịch bản thuyết trình, xem FG.seed.DEMO) ----------
  const firstDueFromDay = (dueDay, paid) => FG.cashflow.firstDueFromDay(dueDay, paid);

  FG.seed = {
    firstDueFromDay,
    demoTransactions(debts) {
      let s = 20261203;
      const rnd = () => {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const between = (a, b) => Math.round((a + rnd() * (b - a)) / 1000) * 1000;
      const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
      const out = [];
      const add = (date, type, category, account, amount, note) =>
        out.push({ id: newId() + out.length, type, category, account, amount, date, note, createdAt: date + 'T' + String(7 + (out.length % 14)).padStart(2, '0') + ':00:00' });

      const today = FG.date.today();
      const start = FG.date.addDays(today, -89);
      for (let i = 89; i >= 0; i--) {
        const d = FG.date.addDays(today, -i);
        const dt = FG.date.parse(d);
        const day = dt.getDate();
        const dow = dt.getDay();
        const m = dt.getMonth() + 1;

        if (day === 16) {
          add(d, 'income', 'gift', 'bank', 2500000, 'Bố mẹ gửi tiền tháng ' + m);
          add(d, 'income', 'freelance', 'ewallet', 1500000, 'Lương part-time quán cà phê');
        }
        if (day === 15) add(d, 'expense', 'housing', 'bank', 1200000, 'Tiền phòng trọ tháng ' + m);
        if (day === 12) add(d, 'expense', 'bills', 'ewallet', 90000, 'Gói cước 4G');
        if (day === 25) add(d, 'expense', 'bills', 'bank', between(220000, 280000), 'Điện nước');

        if (rnd() < 0.7) add(d, 'expense', 'food', 'cash', between(15000, 35000), pick(['Bánh mì', 'Xôi', 'Cơm tấm', 'Bún riêu', '']));
        if (rnd() < 0.6) add(d, 'expense', 'food', 'ewallet', between(25000, 55000), pick(['Cơm trưa căng tin', 'Trà sữa', 'Cà phê', 'Cơm tối']));
        if (dow === 1) add(d, 'expense', 'transport', 'cash', 50000, 'Đổ xăng');
        if (rnd() < 0.12) add(d, 'expense', 'transport', 'ewallet', between(15000, 40000), 'Xe ôm công nghệ');
        if (rnd() < 0.06) add(d, 'expense', 'shopping', 'ewallet', between(80000, 350000), pick(['Shopee', 'Đồ dùng phòng trọ', 'Áo phông']));
        if ((dow === 0 || dow === 6) && rnd() < 0.35) add(d, 'expense', 'entertainment', 'ewallet', between(50000, 180000), pick(['Xem phim', 'Đi chơi với bạn', 'Karaoke']));
        if (rnd() < 0.04) add(d, 'expense', 'education', 'cash', between(30000, 150000), pick(['Photo tài liệu', 'Sách giáo trình']));
        if (rnd() < 0.03) add(d, 'expense', 'health', 'cash', between(40000, 160000), 'Thuốc');
      }
      // các kỳ trả góp đã trả trong 90 ngày qua
      (debts || []).forEach((dbt) =>
        FG.cashflow
          .dues(dbt)
          .filter((x) => x.paid && x.date >= start && x.date <= today)
          .forEach((x) => add(x.date, 'expense', 'installment', 'ewallet', x.amount, `${dbt.platform}, ${dbt.item} (kỳ ${x.index}/${x.total})`))
      );
      return out;
    },

    // Ghi toàn bộ dữ liệu demo theo FG.seed.DEMO (nhúng trong code để chạy được cả khi mở file trực tiếp)
    applyDemo() {
      const D = FG.seed.DEMO;
      const debts = D.debts.map((d, i) => ({ id: 'demo-d' + i, platform: d.platform, item: d.item, amount: d.amount, count: d.count, paid: d.paid, firstDue: firstDueFromDay(d.dueDay, d.paid), source: 'ai' }));
      const txs = FG.seed.demoTransactions(debts);
      // số dư đầu kỳ được chọn sao cho số dư cuối cùng khớp D.balances
      const opening = {};
      FG.ACCOUNTS.forEach((a) => {
        const net = txs.filter((t) => t.account === a.id).reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
        opening[a.id] = D.balances[a.id] - net;
      });
      const now = Date.now();
      const goals = D.goals.map((g, i) => ({ id: 'demo-g' + i, name: g.name, target: g.target, saved: g.saved, perDay: g.perDay, days: g.days, source: 'manual', status: 'saving', createdAt: new Date(now - 10 * 864e5).toISOString() }));
      const cool = D.cooldowns.map((c, i) => ({
        id: 'demo-c' + i,
        item: c.name,
        platform: c.platform,
        total: c.total,
        count: c.count,
        amount: c.amount,
        dueDay: c.dueDay,
        status: c.status,
        createdAt: new Date(now - c.hoursAgo * 3600e3).toISOString(),
        until: new Date(now - c.hoursAgo * 3600e3 + COOL_MS).toISOString(),
        decidedAt: new Date(now - (c.hoursAgo - 49) * 3600e3).toISOString(),
      }));

      const users = read(K.users, []);
      const u = users.find((x) => x.id === 'demo');
      if (u) {
        u.opening = opening;
        u.onboarded = true;
        write(K.users, users);
      }
      write(K.tx('demo'), txs);
      write(K.profile('demo'), cleanProfile(D.profile));
      write(K.debts('demo'), debts);
      write(K.goals('demo'), goals);
      write(K.cool('demo'), cool);
      localStorage.removeItem(K.cats('demo'));
      localStorage.removeItem(K.check('demo'));
      localStorage.setItem(K.demoVersion, DEMO_VERSION);
      const cur = FG.auth.currentUser();
      if (cur && cur.id === 'demo') setSessionUser({ opening, onboarded: true });
    },
    // Tài khoản demo cũ (bản 1) được làm mới sang kịch bản sinh viên
    ensureDemo() {
      if (!mock()) return;
      const cur = FG.auth.currentUser();
      if (cur && cur.id === 'demo' && localStorage.getItem(K.demoVersion) !== DEMO_VERSION) FG.seed.applyDemo();
    },
    resetDemo() {
      localStorage.removeItem(K.demoVersion);
      FG.seed.ensureDemo();
    },

    // Ngày tính tương đối so với hôm nay: dueDay = ngày đến hạn hàng tháng, paid = số kỳ đã trả,
    // hoursAgo = tạo cách đây bao nhiêu giờ. balances = số dư cuối cùng của từng tài khoản
    // (giao dịch 90 ngày qua được sinh tự động cho khớp).
    DEMO: {
      profile: {
        income: 4000000,
        payday: 16,
        incomeLabel: 'Bố mẹ gửi + lương part-time',
        livingMonthly: 2250000,
        buffer: 300000,
        fixed: [
          { name: 'Tiền phòng trọ', amount: 1200000, day: 15 },
          { name: 'Gói cước 4G', amount: 90000, day: 12 },
          { name: 'Điện nước', amount: 250000, day: 25 },
        ],
      },
      balances: { cash: 350000, bank: 3300000, ewallet: 450000 },
      debts: [
        { platform: 'SPayLater', item: 'Tai nghe Bluetooth', amount: 350000, count: 3, paid: 1, dueDay: 10 },
        { platform: 'MoMo Trả sau', item: 'Áo khoác gió', amount: 200000, count: 3, paid: 0, dueDay: 15 },
      ],
      goals: [{ name: 'Quỹ dự phòng', target: 2000000, saved: 500000, perDay: 25000, days: 60 }],
      cooldowns: [{ name: 'Tai nghe gaming', platform: 'Kredivo', total: 890000, count: 3, amount: 297000, dueDay: 5, status: 'dropped', hoursAgo: 70 }],
    },
  };
})(window.FG);
