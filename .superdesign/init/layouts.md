# Layouts
App shell: .app grid (248px dark sidebar + main). Sidebar (brand + 3 nav links + user footer w/ logout) and mobile bottom tabbar are rendered by FG.mountShell in js/common.js. Below 760px sidebar hidden, floating dark tabbar with center lime '+' button.

### `index.html`
```html
<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Tổng quan · FinGuard</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/style.css">
  <link rel="stylesheet" href="css/responsive.css">
</head>
<body data-page="dashboard">
  <div class="app">
    <aside class="sidebar" id="sidebar"></aside>

    <main class="main">
      <header class="page-head">
        <div>
          <h1 id="greeting">Xin chào</h1>
          <p class="sub" id="today"></p>
        </div>
        <div class="head-actions">
          <a class="btn btn-primary btn-new" href="record.html" id="newBtn"></a>
        </div>
      </header>

      <div class="dash">
        <section class="panel balance" aria-labelledby="balLbl">
          <p class="lbl" id="balLbl">Số dư hiện có</p>
          <p class="big" id="balTotal">0 <small>đ</small></p>
          <div class="accts" id="accts"></div>
        </section>

        <section class="panel month" aria-labelledby="monthTitle">
          <div class="panel-head">
            <h2 id="monthTitle">Trong tháng</h2>
            <div class="month-nav">
              <button class="icon-btn" id="prevMonth" aria-label="Tháng trước"></button>
              <span class="label" id="monthLabel" aria-live="polite"></span>
              <button class="icon-btn" id="nextMonth" aria-label="Tháng sau"></button>
            </div>
          </div>
          <div class="month-stats">
            <div class="stat"><span class="lbl"><i class="dot in"></i>Đã thu</span><span class="val" id="mIncome">0 đ</span><span class="cmp" id="mIncomeCmp"></span></div>
            <div class="stat"><span class="lbl"><i class="dot out"></i>Đã chi</span><span class="val" id="mExpense">0 đ</span><span class="cmp" id="mExpenseCmp"></span></div>
            <div class="stat"><span class="lbl">Còn lại</span><span class="val" id="mNet">0 đ</span><span class="cmp" id="mCount"></span></div>
          </div>
          <div class="spend-meter" id="meter">
            <div class="track"><div class="fill" id="meterFill" style="width:0"></div></div>
            <p id="meterText"></p>
          </div>
        </section>

        <section class="panel flow" aria-labelledby="flowTitle">
          <div class="panel-head">
            <div>
              <h2 id="flowTitle">30 ngày gần nhất</h2>
              <p class="note" id="flowNote"></p>
            </div>
            <div class="seg" role="group" aria-label="Kiểu biểu đồ">
              <button type="button" data-mode="balance" aria-pressed="true">Số dư</button>
              <button type="button" data-mode="expense" aria-pressed="false">Chi mỗi ngày</button>
            </div>
          </div>
          <div class="chart" id="chart"></div>
        </section>

        <section class="panel cats" aria-labelledby="catsTitle">
          <div class="panel-head">
            <h2 id="catsTitle">Chi vào đâu</h2>
            <span class="note" id="catsMonth"></span>
          </div>
          <ul class="cat-bars" id="catBars"></ul>
        </section>

        <section class="panel recent" aria-labelledby="recentTitle">
          <div class="panel-head">
            <h2 id="recentTitle">Giao dịch gần đây</h2>
            <a class="link" href="transactions.html">Mở sổ giao dịch</a>
          </div>
          <ul class="tx-list" id="recentList"></ul>
        </section>
      </div>
    </main>
  </div>
  <nav class="tabbar" id="tabbar" aria-label="Điều hướng"></nav>

  <script src="js/config.js"></script>
  <script src="js/api.js"></script>
  <script src="js/common.js"></script>
  <script src="js/store.js"></script>
  <script src="js/charts.js"></script>
  <script src="js/dashboard.js"></script>
</body>
</html>
```

### `js/common.js`
```js
    const nav = [
      { id: 'dashboard', href: 'index.html', label: 'Tổng quan', icon: 'home' },
      { id: 'record', href: 'record.html', label: 'Ghi thu chi', icon: 'plus' },
      { id: 'transactions', href: 'transactions.html', label: 'Sổ giao dịch', icon: 'list' },
    ];
    const cur = (id) => (id === active ? ' aria-current="page"' : '');
    const side = document.getElementById('sidebar');
    side.innerHTML = `
      <a class="brand" href="index.html"><span class="brand-mark">${FG.icon('shield', 18)}</span>FinGuard</a>
      <nav class="side-nav" aria-label="Điều hướng chính">
        ${nav.map((n) => `<a href="${n.href}"${cur(n.id)}>${FG.icon(n.icon)}<span>${n.label}</span></a>`).join('')}
      </nav>
      <div class="side-foot">
        <span class="avatar">${FG.esc(initials(user.name))}</span>
        <span class="me"><b>${FG.esc(user.name)}</b><small>${FG.esc(user.email)}</small></span>
        <button class="icon-btn on-dark" id="logoutBtn" aria-label="Đăng xuất" title="Đăng xuất">${FG.icon('logout', 18)}</button>
      </div>`;
    side.querySelector('#logoutBtn').addEventListener('click', FG.auth.logout);

    const tab = document.getElementById('tabbar');
    tab.innerHTML = `
      <a href="index.html"${cur('dashboard')}>${FG.icon('home')}<span>Tổng quan</span></a>
      <a href="record.html" class="tab-add"${cur('record')} aria-label="Ghi thu chi">${FG.icon('plus', 26)}</a>
      <a href="transactions.html"${cur('transactions')}>${FG.icon('list')}<span>Sổ giao dịch</span></a>`;

    // Phím tắt N: mở trang ghi khoản mới
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'n' && e.key !== 'N') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = document.activeElement;
      if (el && (el.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(el.tagName))) return;
      if (active !== 'record') location.href = 'record.html';
    });
  };

  // ---------- Toast ----------
  let toastTimer;
  FG.toast = (msg, action) => {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.innerHTML = `<span>${FG.esc(msg)}</span>` + (action ? `<button type="button">${FG.esc(action.label)}</button>` : '');
    if (action) {
```

### `css/style.css`
```css
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--lime);
  color: var(--ink);
}
.side-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.side-nav a {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 12px;
  border-radius: 12px;
  color: var(--on-ink-muted);
  font-weight: 500;
}
.side-nav a:hover {
  color: var(--on-ink);
  background: var(--ink-2);
}
.side-nav a[aria-current='page'] {
  background: var(--lime);
  color: var(--ink);
  font-weight: 600;
}
.side-foot {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 8px 0;
  border-top: 1px solid var(--ink-3);
}
.avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #e6d3bd;
  color: var(--ink);
  font-size: 13px;
  font-weight: 700;
}
.me {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
  line-height: 1.3;
}
.me b {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.me small {
  color: var(--on-ink-muted);
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tabbar {
  display: none;
}

.main {
  padding: 32px 40px 56px;
  max-width: 1280px;
  width: 100%;
}
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}
.page-head h1 {
  font-size: 30px;
  line-height: 1.15;
  font-weight: 700;
  letter-spacing: -0.02em;
}
.page-head .sub {
  margin-top: 6px;
  color: var(--muted);
}
.head-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

/* ---------- Nút ---------- */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 42px;
  padding: 0 18px;
  border-radius: 12px;
  border: 1px solid transparent;
  font-weight: 600;
  font-size: 14px;
  white-space: nowrap;
  transition: background-color 0.15s, border-color 0.15s, transform 0.1s;
}
.btn:active {
  transform: translateY(1px);
}
.btn-primary {
  background: var(--ink);
  color: #fff;
}
.btn-primary:hover {
  background: var(--ink-3);
}
.btn-lime {
  background: var(--lime);
  color: var(--ink);
}
.btn-lime:hover {
  background: #b5d755;
}
.btn-ghost {
  background: var(--surface);
  border-color: var(--line);
}
.btn-ghost:hover {
  border-color: var(--line-strong);
  background: var(--surface-2);
```
