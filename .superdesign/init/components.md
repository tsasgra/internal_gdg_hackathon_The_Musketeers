# Components
Vanilla HTML/CSS/JS (no framework). Shared UI primitives are CSS classes in css/style.css + JS render helpers in js/common.js.
- Button: .btn + .btn-primary (ink bg, white) / .btn-lime / .btn-ghost / .btn-danger / .btn-text-danger / .btn-lg; .icon-btn
- Panel/Card: .panel (white, 1px #dde1d4 border, radius 22px, padding 22px 24px), .panel-head
- Segmented control: .seg > button[aria-pressed|aria-checked]
- Field: .field > span label + input (44px, radius 12px)
- Category icon tile: .cat-ic (40px, radius 12, tinted bg via --c)
- Transaction row: FG.txRow() -> li.tx (icon, title+note, signed amount + sub)
- Choice tile: label.choice > input[radio] + span.box
- Toast (.toast), confirm dialog (dialog.modal)

### `css/style.css`
```css
}
:focus-visible {
  outline: none;
  box-shadow: var(--focus);
}
[hidden] {
  display: none !important;
}
.visually-hidden {
  position: absolute !important;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
.ic {
  flex: none;
  display: block;
}

/* ---------- Khung ứng dụng ---------- */
.app {
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr);
  min-height: 100vh;
}
.sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
  display: flex;
  flex-direction: column;
  gap: 28px;
  padding: 26px 16px 18px;
  background: var(--ink);
  color: var(--on-ink);
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 10px;
  font-weight: 700;
  font-size: 19px;
  letter-spacing: -0.01em;
}
.brand-mark {
  display: grid;
  place-items: center;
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
}
.btn-danger {
  background: var(--rose);
  color: #fff;
}
.btn-danger:hover {
  background: #a83149;
}
.btn-text-danger {
  background: none;
  color: var(--rose);
  padding: 0 10px;
}
.btn-text-danger:hover {
  background: var(--rose-soft);
}
.btn-lg {
  height: 50px;
  padding: 0 26px;
  font-size: 15px;
  border-radius: 14px;
}
.btn[disabled] {
  opacity: 0.55;
  cursor: progress;
}
.icon-btn {
  display: inline-grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 0;
  background: transparent;
  color: var(--muted);
}
.icon-btn:hover {
  background: var(--surface-2);
  color: var(--text);
}
.icon-btn.danger:hover {
  background: var(--rose-soft);
  color: var(--rose);
}
.icon-btn.on-dark {
  color: var(--on-ink-muted);
}
.icon-btn.on-dark:hover {
  background: var(--ink-2);
  color: var(--on-ink);
}

/* ---------- Bảng (panel) ---------- */
.panel {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  padding: 22px 24px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.panel-head h2 {
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.panel-head .note {
  color: var(--muted);
  font-size: 13px;
}
.link {
  font-size: 14px;
  font-weight: 600;
  color: var(--lime-text);
}
.link:hover {
  text-decoration: underline;
}

/* ---------- Điều khiển phân đoạn ---------- */
.seg {
  display: inline-flex;
  padding: 4px;
  gap: 2px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line);
}
.seg button {
  border: 0;
  background: none;
  padding: 6px 14px;
  border-radius: 9px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--muted);
}
.seg button[aria-pressed='true'],
.seg button[aria-checked='true'] {
  background: var(--surface);
  color: var(--text);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(28, 34, 23, 0.12);
}

/* Chuyển tháng */
.month-nav {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.month-nav .label {
  min-width: 118px;
  text-align: center;
  font-weight: 600;
}
.month-nav .icon-btn[disabled] {
  opacity: 0.35;
  cursor: default;
  background: none;
}

/* ---------- Biểu tượng danh mục ---------- */
.cat-ic {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  color: var(--c);
  background: color-mix(in srgb, var(--c) 13%, #fff);
}

/* ---------- Danh sách giao dịch ---------- */
.tx-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.tx {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 0;
  border-top: 1px solid var(--line);
}
.tx:first-child {
  border-top: 0;
}
.tx-main {
  flex: 1;
  min-width: 0;
  display: flex;
```

### `js/common.js`
```js
// Tiện ích dùng chung: icon, danh mục, định dạng tiền/ngày, khung điều hướng, toast, hộp xác nhận.
window.FG = window.FG || {};
(function (FG) {
  // ---------- Icon (nét 24px) ----------
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="2.6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    chevL: '<path d="m15 18-6-6 6-6"/>',
    chevR: '<path d="m9 18 6-6-6-6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    shield: '<path d="M12 3 5 6v5.5c0 4.3 3 8 7 9.5 4-1.5 7-5.2 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    // danh mục
    food: '<path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10M17.5 21V3c-2.2 1-3.5 3.6-3.5 7.5V13h3.5"/>',
    transport: '<rect x="4" y="3.5" width="16" height="13" rx="2.5"/><path d="M4 10.5h16M8 16.5V20M16 16.5V20M8 13.5h.01M16 13.5h.01"/>',
    shopping: '<path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    bills: '<path d="M13 2.5 4.5 14H11l-1 7.5L19.5 10H13z"/>',
    housing: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11h14V9M10 20v-5h4v5"/>',
    entertainment: '<rect x="2.5" y="7" width="19" height="11" rx="4"/><path d="M7.5 10.5v4M5.5 12.5h4M15 11.5h.01M17.5 13.5h.01" />',
    health: '<path d="M20.4 8.6a4.8 4.8 0 0 0-8.4-3.2 4.8 4.8 0 0 0-8.4 3.2C3.6 14 12 20 12 20s8.4-6 8.4-11.4z"/>',
    education: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v5c1.5 1.4 3.4 2 5.5 2s4-.6 5.5-2v-5"/>',
    other: '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
    salary: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.01M18 12h.01"/>',
    bonus: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    freelance: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 20h20"/>',
    gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5M12 8C10.5 4 7 4 7 6s2.5 2 5 2zm0 0c1.5-4 5-4 5-2s-2.5 2-5 2z"/>',
    interest: '<path d="M18.5 5.5 5.5 18.5"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
    // tài khoản
    cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/>',
    bank: '<path d="M3 9.5h18L12 4z"/><path d="M5.5 9.5v8M10 9.5v8M14 9.5v8M18.5 9.5v8M3 20.5h18"/>',
    ewallet: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18h2"/>',
  };
  FG.icon = (name, size) =>
    `<svg class="ic" width="${size || 20}" height="${size || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.other}</svg>`;
```

### `js/common.js`
```js
      <span class="cat-ic" style="--c:${c.color}">${FG.icon(c.icon, 18)}</span>
      <span class="tx-main">
        <span class="tx-title">${FG.esc(c.name)}</span>
        ${t.note ? `<span class="tx-note">${FG.esc(t.note)}</span>` : ''}
      </span>
      <span class="tx-amt">
        <span class="amt ${t.type === 'income' ? 'pos' : 'neg'}">${FG.fmt.signed(t.amount, t.type)}</span>
        <span class="tx-sub">${sub}</span>
      </span>
      ${actions}
    </li>`;
  };

  // ---------- Khung trang: thanh bên + thanh tab di động ----------
  FG.requireAuth = () => {
    const u = FG.auth.currentUser();
    if (!u) location.replace('auth.html');
    return u;
  };

  const initials = (name) => {
    const parts = name.trim().split(/\s+/);
    return ((parts.length > 1 ? parts[parts.length - 1][0] : '') + parts[0][0]).toUpperCase();
  };
  FG.firstName = (name) => name.trim().split(/\s+/).pop();

```
