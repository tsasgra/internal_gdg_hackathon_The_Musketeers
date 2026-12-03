// Server giả lập để thử frontend FinGuard qua HTTP thật, trong lúc chờ Backend chính thức.
// Chỉ dùng thư viện có sẵn của Node (không cần npm install). Chạy: node mock-server/server.mjs
//
// - Phục vụ luôn frontend: mở http://localhost:3000 là trang tự gọi API ở http://localhost:3000/api (xem js/config.js).
// - Đúng các đường dẫn trong "Hợp đồng API" ở đầu js/store.js, nên Backend thật thay vào là chạy.
// - Phần tính toán (dự báo số dư, kiểm tra giỏ trả góp, dữ liệu demo) chạy lại chính code của frontend
//   (js/common.js, js/cashflow.js, js/store.js) trong một sandbox, nên kết quả khớp bản giả lập trên trình duyệt.
// - Không gọi Gemini: đọc ảnh trả về mock/extract-*.json, lời nhắc dùng câu mặc định.
// - Dữ liệu lưu ở mock-server/data.json (không đưa lên git). Xóa sạch: node mock-server/server.mjs --reset
import http from 'node:http';
import vm from 'node:vm';
import { readFileSync, writeFileSync, existsSync, rmSync, statSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const DATA = join(HERE, 'data.json');
const PORT = Number(process.env.PORT) || 3000;
const AI_DELAY = 1500; // giả độ trễ khi AI đọc ảnh

// ---------- Lưu trữ ----------
// kv giữ nguyên cấu trúc khóa như localStorage của bản giả lập trên trình duyệt (fg_users, fg_tx_<id>, ...)
if (process.argv.includes('--reset') && existsSync(DATA)) rmSync(DATA);
const db = existsSync(DATA) ? JSON.parse(readFileSync(DATA, 'utf8')) : { kv: {}, tokens: {} };
let saveTimer = null;
const save = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => writeFileSync(DATA, JSON.stringify(db)), 200);
};

// ---------- Chạy code frontend trong sandbox ----------
const SCRIPTS = ['js/common.js', 'js/cashflow.js', 'js/store.js'].map(
  (f) => new vm.Script(readFileSync(join(ROOT, f), 'utf8'), { filename: f })
);

// Tạo một bản FG riêng cho mỗi request, đọc/ghi thẳng vào db.kv; phiên đăng nhập chỉ sống trong request đó
function frontend(sessionUser) {
  let session = sessionUser ? { token: 'server', user: sessionUser } : null;
  const localStorage = {
    getItem: (k) => (k === 'fg_session' ? (session ? JSON.stringify(session) : null) : k in db.kv ? db.kv[k] : null),
    setItem: (k, v) => {
      if (k === 'fg_session') session = JSON.parse(v);
      else db.kv[k] = String(v);
      save();
    },
    removeItem: (k) => {
      if (k === 'fg_session') session = null;
      else delete db.kv[k];
      save();
    },
  };
  // matchMedia: common.js đọc prefers-reduced-motion lúc nạp; trên server luôn là không khớp
  const matchMedia = () => ({ matches: false });
  const ctx = vm.createContext({ localStorage, matchMedia, crypto: globalThis.crypto, TextEncoder, setTimeout, clearTimeout, console });
  ctx.window = ctx;
  vm.runInContext("window.FG = { config: { USE_MOCK: true, API_BASE_URL: '' } };", ctx);
  SCRIPTS.forEach((s) => s.runInContext(ctx));
  return { FG: ctx.FG, session: () => session };
}

const users = () => JSON.parse(db.kv.fg_users || '[]');
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, opening: u.opening || {}, onboarded: u.onboarded !== false, guest: false });
const issueToken = (user) => {
  const token = 'mock-' + randomBytes(18).toString('base64url');
  db.tokens[token] = user.id;
  save();
  return token;
};

// ---------- Lỗi ----------
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const notFound = (what) => {
  throw new HttpError(404, `Không tìm thấy ${what}.`);
};

// ---------- Các API (đường dẫn tính từ /api) ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const routes = [];
const on = (method, pattern, handler, { auth = true } = {}) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$');
  routes.push({ method, re, keys, handler, auth });
};

// Tài khoản
async function signIn(run) {
  const f = frontend(null);
  const user = await run(f.FG);
  const pub = publicUser(users().find((u) => u.id === user.id) || user);
  return { token: issueToken(pub), user: pub };
}
on('POST', '/auth/register', ({ body }) => signIn((FG) => FG.auth.register(body)), { auth: false });
on('POST', '/auth/login', ({ body }) => signIn((FG) => FG.auth.login(body)), { auth: false });
on('POST', '/auth/demo', () => signIn((FG) => FG.auth.loginDemo()), { auth: false });
on('GET', '/me', ({ user }) => user);

// Giao dịch
on('GET', '/transactions', ({ FG }) => FG.tx.list());
on('GET', '/transactions/:id', async ({ FG, p }) => (await FG.tx.get(p.id)) || notFound('giao dịch này'));
on('POST', '/transactions', ({ FG, body }) => FG.tx.add(body));
on('PUT', '/transactions/:id', ({ FG, p, body }) => FG.tx.update(p.id, body));
on('DELETE', '/transactions/:id', async ({ FG, p }) => (await FG.tx.remove(p.id)) || notFound('giao dịch này'));

// Danh mục tự tạo (DELETE chỉ ẩn)
on('GET', '/categories', ({ FG }) => FG.categories.list());
on('POST', '/categories', ({ FG, body }) => FG.categories.add(body));
on('PUT', '/categories/:id', ({ FG, p, body }) => FG.categories.update(p.id, body));
on('DELETE', '/categories/:id', async ({ FG, p }) => (await FG.categories.remove(p.id), { ok: true }));

// Hồ sơ tài chính
on('GET', '/me/profile', ({ FG }) => FG.profile.get());
on('PUT', '/me/profile', ({ FG, body }) => FG.profile.save(body));

// Khoản trả góp
on('GET', '/debts', ({ FG }) => FG.debts.list());
on('POST', '/debts', ({ FG, body }) => FG.debts.add(body));
on('PUT', '/debts/:id', ({ FG, p, body }) => FG.debts.update(p.id, body));
on('DELETE', '/debts/:id', async ({ FG, p }) => (await FG.debts.remove(p.id), { ok: true }));
on('POST', '/debts/:id/pay', ({ FG, p, body }) => FG.debts.pay(p.id, body.account));
on('POST', '/debts/:id/unpay', async ({ FG, p, body }) => (await FG.debts.unpay(p.id, body.transactionId), { ok: true }));

// Hũ tích lũy
on('GET', '/goals', ({ FG }) => FG.goals.list());
on('POST', '/goals', ({ FG, body }) => FG.goals.add(body));
on('PUT', '/goals/:id', ({ FG, p, body }) => FG.goals.update(p.id, body));
on('DELETE', '/goals/:id', async ({ FG, p }) => (await FG.goals.remove(p.id), { ok: true }));
on('POST', '/goals/:id/deposit', ({ FG, p, body }) => FG.goals.deposit(p.id, Number(body.amount) || 0));

// Hàng chờ 48 giờ. Frontend gửi sẵn bản ghi đầy đủ (item, platform, total, count, amount, dueDay, status, until)
on('GET', '/cooldowns', ({ FG }) => FG.cooldowns.list());
on('POST', '/cooldowns', ({ user, body }) => {
  const key = 'fg_cool_' + user.id;
  const all = JSON.parse(db.kv[key] || '[]');
  const c = { id: Date.now().toString(36) + randomBytes(3).toString('hex'), ...body, status: 'waiting', createdAt: new Date().toISOString() };
  all.push(c);
  db.kv[key] = JSON.stringify(all);
  save();
  return c;
});
// { status } để chốt quyết định; { status: "waiting", until } để hoãn tiếp (đồng hồ 48 giờ chạy lại)
on('PUT', '/cooldowns/:id', ({ FG, p, body }) => (body.status === 'waiting' ? FG.cooldowns.restart(p.id) : FG.cooldowns.setStatus(p.id, body.status)));

// Đọc ảnh bằng AI: không đọc ảnh thật, trả JSON mẫu trong mock/
on('POST', '/ai/:kind', async ({ p, raw }) => {
  if (!['bnpl', 'debts', 'receipt'].includes(p.kind)) notFound('loại ảnh này');
  await sleep(AI_DELAY);
  const data = JSON.parse(readFileSync(join(ROOT, 'mock', `extract-${p.kind}.json`), 'utf8'));
  if (p.kind !== 'receipt') return data;
  const type = (raw.toString('latin1').match(/name="type"\r\n\r\n(\w+)/) || [])[1];
  return data[type === 'income' ? 'income' : 'expense'];
});

// Dự báo số dư và kiểm tra giỏ trả góp (Cashflow Engine của frontend)
on('GET', '/forecast', ({ FG, query }) => FG.risk.forecast(Math.min(120, Math.max(1, Number(query.get('days')) || 30))));
on('POST', '/checks', async ({ FG, body }) => {
  if (!body.item || !(Number(body.item.amount) > 0)) throw new HttpError(400, 'Thiếu thông tin món hàng hoặc số tiền mỗi kỳ.');
  const r = await FG.risk.check(body.item);
  r.nudge = FG.risk.fallbackNudge(r); // chưa có Gemini: dùng câu mặc định
  return r;
});

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data === undefined ? null : data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 12 * 1024 * 1024) reject(new HttpError(413, 'Ảnh quá lớn, tối đa 12 MB.'));
      else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function api(req, res, url) {
  const path = url.pathname.slice(4) || '/';
  const match = routes.map((r) => ({ r, m: r.method === req.method && path.match(r.re) })).find((x) => x.m);
  if (!match) return send(res, 404, { message: 'Không có API ' + req.method + ' ' + path });
  const { r, m } = match;

  let user = null;
  if (r.auth) {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const u = db.tokens[token] && users().find((x) => x.id === db.tokens[token]);
    if (!u) return send(res, 401, { message: 'Phiên đăng nhập đã hết hạn. Đăng nhập lại nhé.' });
    user = publicUser(u);
  }

  const raw = await readBody(req);
  let body = {};
  if (raw.length && (req.headers['content-type'] || '').includes('application/json')) {
    try {
      body = JSON.parse(raw.toString('utf8'));
    } catch (e) {
      throw new HttpError(400, 'Dữ liệu gửi lên không phải JSON hợp lệ.');
    }
  }
  const p = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
  const FG = user ? frontend(user).FG : null;
  const out = await r.handler({ FG, user, body, raw, p, query: url.searchParams });
  // 201 khi tạo bản ghi mới; các thao tác khác (trả kỳ, nạp hũ, kiểm tra, đọc ảnh) trả 200
  const created = req.method === 'POST' && /^\/(transactions|debts|categories|goals|cooldowns)$/.test(path);
  send(res, created ? 201 : 200, out);
}

// Phục vụ frontend; chặn thư mục ẩn (.git, .claude, ...) và chính thư mục mock-server
function staticFile(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = normalize(join(ROOT, rel));
  const parts = rel.split('/').filter(Boolean);
  const blocked = !file.startsWith(ROOT + sep) || parts.some((x) => x.startsWith('.')) || parts[0] === 'mock-server';
  if (blocked || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Không tìm thấy ' + rel);
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(readFileSync(file));
}

http
  .createServer(async (req, res) => {
    const t0 = Date.now();
    const url = new URL(req.url, 'http://localhost');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
      } else if (url.pathname === '/api' || url.pathname.startsWith('/api/')) await api(req, res, url);
      else staticFile(req, res, url);
    } catch (e) {
      // Lỗi kiểm tra dữ liệu từ code frontend (vd. "Nhập tên danh mục.") trả 400 kèm đúng câu báo lỗi
      // (lỗi lập trình như TypeError thì trả 500 và in ra để sửa)
      const status = e.status || (e.name !== 'Error' ? 500 : /^Không tìm thấy/.test(e.message) ? 404 : 400);
      if (status === 500) console.error(e);
      if (!res.headersSent) send(res, status, { message: status === 500 ? 'Lỗi máy chủ giả lập: ' + e.message : e.message });
    }
    if (url.pathname.startsWith('/api')) console.log(`${req.method} ${url.pathname}${url.search} -> ${res.statusCode} (${Date.now() - t0}ms)`);
  })
  .listen(PORT, () => {
    console.log(`FinGuard mock server: http://localhost:${PORT}  (API: http://localhost:${PORT}/api)`);
    console.log('Tài khoản demo: bấm qua POST /api/auth/demo, hoặc email demo@finguard.vn / mật khẩu demo1234 sau lần đầu.');
  });
