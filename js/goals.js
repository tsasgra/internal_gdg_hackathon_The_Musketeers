// Trang Mục tiêu: hũ tích lũy (để riêng mỗi ngày, mua thẳng) + hàng chờ 48 giờ (đếm ngược, quyết định lại)
(function (FG) {
  const user = FG.requireAuth();
  if (!user) return;
  FG.mountShell('goals', user);

  const $ = (id) => document.getElementById(id);
  const num = FG.fmt.num;
  let goals = [];
  let cools = [];
  let txs = [];
  let tick = null;

  $('newJarBtn').innerHTML = FG.icon('plus', 18) + 'Tạo hũ mới';

  // ---------- Tổng quan ----------
  function renderSum() {
    const saved = FG.calc.reserved(goals);
    const avoided = cools.filter((c) => c.status === 'dropped').reduce((a, c) => a + (c.total || 0), 0);
    const waiting = cools.filter((c) => c.status === 'waiting').length;
    const avail = FG.calc.available(user, txs, goals);
    $('glSum').innerHTML = `
      <div><dt>Đã tránh mua bốc đồng</dt><dd class="num is-income">${num(avoided)}<small>đ</small></dd></div>
      <div><dt>Đang để trong hũ</dt><dd class="num">${num(saved)}<small>đ</small></dd></div>
      <div><dt>Số dư khả dụng</dt><dd class="num${avail < 0 ? ' is-negative' : ''}">${avail < 0 ? '−' : ''}${num(Math.abs(avail))}<small>đ</small></dd></div>
      <div class="count"><dt>Đang chờ</dt><dd class="num">${waiting} món</dd></div>`;
  }

  // ---------- Hũ ----------
  function jarCard(g) {
    const pct = Math.min(100, Math.round((g.saved / g.target) * 100)) || 0;
    const left = Math.max(0, g.target - g.saved);
    const daysLeft = g.perDay ? Math.ceil(left / g.perDay) : null;
    const ready = g.saved >= g.target;
    const chips = [g.perDay, 50000, 100000].filter((v, i, a) => v > 0 && a.indexOf(v) === i);
    return `<article class="jar${ready ? ' is-ready' : ''}" data-id="${FG.esc(g.id)}">
      <div class="jar-h">
        <span class="jar-ic">${FG.icon(g.source === 'bnpl' ? 'cart' : 'jar', 19)}</span>
        <div><h3>${FG.esc(g.name)}</h3><p>${g.source === 'bnpl' ? 'Mua thẳng thay vì trả góp' : 'Tích lũy'}${g.link && g.link.platform ? ', thay cho ' + FG.esc(g.link.platform) : ''}</p></div>
        <button class="icon-btn danger" type="button" data-rm aria-label="Bỏ hũ ${FG.esc(g.name)}">${FG.icon('trash', 16)}</button>
      </div>
      <p class="jar-amt num"><b>${num(g.saved)}</b><span>/ ${num(g.target)} đ</span></p>
      <div class="jar-bar" role="progressbar" aria-label="Đã để ${pct}%" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <p class="jar-meta">${ready ? `${FG.icon('check', 15)}Đủ tiền rồi. Mua thẳng, không cần trả góp.` : `Mỗi ngày <b class="num">${num(g.perDay)} đ</b>, còn ${daysLeft} ngày nữa đủ.`}</p>
      ${
        ready
          ? `<div class="jar-act"><button class="btn btn-primary" type="button" data-buy>Đã mua bằng tiền trong hũ</button></div>`
          : `<div class="jar-act">${chips.map((v) => `<button class="chip-btn solid" type="button" data-dep="${v}">+${num(v)}</button>`).join('')}<button class="chip-btn" type="button" data-other>Số khác</button></div>
             <form class="jar-other" data-otherform hidden><input class="txt num" inputmode="numeric" placeholder="Số tiền" aria-label="Số tiền để vào hũ ${FG.esc(g.name)}"><button class="btn btn-primary" type="submit">Để vào hũ</button></form>`
      }
    </article>`;
  }
  function renderJars() {
    const active = goals.filter((g) => g.status !== 'done');
    const perDay = active.filter((g) => g.saved < g.target).reduce((a, g) => a + (g.perDay || 0), 0);
    $('jarsNote').textContent = perDay ? `Mỗi ngày để riêng ${num(perDay)} đ` : '';
    $('jarList').innerHTML =
      active.map(jarCard).join('') +
      `<button class="jar jar-new" type="button" data-new>${FG.icon('plus', 22)}<b>Tạo hũ mới</b><span>Để dành mua thẳng món bạn thích, thay vì trả góp.</span></button>`;
    $('jarList').querySelectorAll('[data-otherform] input').forEach((i) => FG.money.bind(i));
  }

  async function deposit(id, amount) {
    const g = await FG.goals.deposit(id, amount);
    await reload();
    FG.toast(`Đã để ${num(amount)} đ vào hũ ${g.name}`, {
      label: 'Hoàn tác',
      fn: async () => {
        await FG.goals.deposit(id, -amount);
        await reload();
      },
    });
  }

  $('jarList').addEventListener('click', async (e) => {
    if (e.target.closest('[data-new]')) return openJar();
    const card = e.target.closest('.jar[data-id]');
    if (!card) return;
    const g = goals.find((x) => x.id === card.dataset.id);
    const dep = e.target.closest('[data-dep]');
    if (dep) return deposit(g.id, Number(dep.dataset.dep));
    if (e.target.closest('[data-other]')) {
      const f = card.querySelector('[data-otherform]');
      f.hidden = !f.hidden;
      if (!f.hidden) f.querySelector('input').focus();
      return;
    }
    if (e.target.closest('[data-rm]')) {
      const yes = await FG.confirm({
        title: `Bỏ hũ "${g.name}"?`,
        body: g.saved ? `<b>${num(g.saved)} đ</b> trong hũ sẽ quay lại số dư khả dụng.` : 'Hũ này chưa có tiền.',
        ok: 'Bỏ hũ',
        danger: true,
      });
      if (!yes) return;
      await FG.goals.remove(g.id);
      await reload();
      FG.toast('Đã bỏ hũ ' + g.name);
      return;
    }
    if (e.target.closest('[data-buy]')) {
      const yes = await FG.confirm({
        title: `Mua ${g.name}?`,
        body: `FinGuard ghi một khoản chi <b>${num(g.saved)} đ</b> (Mua sắm, ví điện tử) và đóng hũ này.`,
        ok: 'Ghi khoản chi',
      });
      if (!yes) return;
      await FG.tx.add({ type: 'expense', category: 'shopping', account: 'ewallet', amount: g.saved, date: FG.date.today(), note: g.name + ' (mua thẳng từ hũ)' });
      await FG.goals.update(g.id, { status: 'done', saved: 0, doneAt: new Date().toISOString() });
      await reload();
      FG.toast('Đã ghi khoản chi và đóng hũ ' + g.name);
    }
  });
  $('jarList').addEventListener('submit', (e) => {
    e.preventDefault();
    const card = e.target.closest('.jar[data-id]');
    const v = FG.money.parse(e.target.querySelector('input').value);
    if (v > 0) deposit(card.dataset.id, v);
  });

  // ---------- Tạo hũ ----------
  const dlg = $('jarDialog');
  FG.money.bind($('jTarget'), perPreview);
  $('jDays').addEventListener('change', perPreview);
  function perPreview() {
    const t = FG.money.parse($('jTarget').value);
    const d = Number($('jDays').value);
    $('jPer').innerHTML = t ? `Mỗi ngày để riêng <b class="num">${num(Math.ceil(t / d / 1000) * 1000)} đ</b>.` : '';
  }
  function openJar() {
    $('jarForm').reset();
    $('jPer').textContent = '';
    $('jErr').textContent = '';
    dlg.showModal();
    $('jName').focus();
  }
  $('newJarBtn').addEventListener('click', openJar);
  $('jCancel').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => e.target === dlg && dlg.close());
  $('jarForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('jName').value.trim();
    const target = FG.money.parse($('jTarget').value);
    if (!name) return ($('jErr').textContent = 'Đặt tên cho hũ, ví dụ "Laptop mới".'), $('jName').focus();
    if (!target) return ($('jErr').textContent = 'Nhập số tiền cần để dành.'), $('jTarget').focus();
    const days = Number($('jDays').value);
    await FG.goals.add({ name, target, days });
    dlg.close();
    await reload();
    FG.toast('Đã tạo hũ ' + name);
  });

  // ---------- Hàng chờ 48 giờ ----------
  const H48 = FG.cooldowns.HOURS * 3600e3;
  const pad = (n) => String(n).padStart(2, '0');
  function remain(c) {
    const ms = new Date(c.until) - Date.now();
    if (ms <= 0) return null;
    const s = Math.floor(ms / 1000);
    return { text: `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`, pct: 100 - (ms / H48) * 100 };
  }
  function coolCard(c) {
    const r = remain(c);
    return `<li class="cool${r ? '' : ' is-done'}" data-id="${FG.esc(c.id)}">
      <div class="cool-ring" style="--p:${r ? r.pct.toFixed(1) : 100}">${FG.icon(r ? 'clock' : 'check', 20)}</div>
      <div class="cool-main">
        <h3>${FG.esc(c.item)}</h3>
        <p>${FG.esc(c.platform)}, ${c.count} × ${num(c.amount)} đ. Tổng <b class="num">${num(c.total)} đ</b></p>
      </div>
      <div class="cool-time">${r ? `<span>Còn</span><b class="num" data-cd>${r.text}</b>` : '<span>Đã đủ</span><b>48 giờ</b>'}</div>
      <div class="cool-act">
        ${r ? '' : `<button class="btn btn-primary" type="button" data-again>Vẫn muốn mua, kiểm tra lại</button>`}
        <button class="btn btn-ghost" type="button" data-drop>Không mua nữa</button>
      </div>
    </li>`;
  }
  const STATUS_TEXT = { dropped: 'Không mua, giữ lại', bought: 'Đã mua trả góp', jar: 'Chuyển sang hũ tích lũy' };
  function renderCools() {
    const waiting = cools.filter((c) => c.status === 'waiting');
    $('coolList').innerHTML = waiting.length
      ? waiting.map(coolCard).join('')
      : `<li class="empty cool-empty"><strong>Không có món nào đang chờ</strong>Khi kết quả kiểm tra báo nguy cơ, chọn "Trì hoãn mua 48 giờ" để món đó vào đây.</li>`;
    const done = cools.filter((c) => c.status !== 'waiting');
    $('history').hidden = !done.length;
    $('histList').innerHTML = done
      .map(
        (c) =>
          `<li><span>${FG.esc(c.item)}<small>${FG.esc(c.platform)}, ${FG.date.label(FG.date.iso(new Date(c.decidedAt || c.createdAt)))}</small></span><span class="h-st h-${c.status}">${STATUS_TEXT[c.status] || ''}${c.status === 'dropped' ? ` <b class="num">${num(c.total)} đ</b>` : ''}</span></li>`
      )
      .join('');
    clearInterval(tick);
    if (waiting.length)
      tick = setInterval(() => {
        let expired = false;
        $('coolList').querySelectorAll('.cool[data-id]').forEach((li) => {
          const c = cools.find((x) => x.id === li.dataset.id);
          const r = remain(c);
          const el = li.querySelector('[data-cd]');
          if (!r) {
            if (el) expired = true;
            return;
          }
          if (el) el.textContent = r.text;
          li.querySelector('.cool-ring').style.setProperty('--p', r.pct.toFixed(1));
        });
        if (expired) renderCools();
      }, 1000);
  }
  $('coolList').addEventListener('click', async (e) => {
    const li = e.target.closest('.cool[data-id]');
    if (!li) return;
    const c = cools.find((x) => x.id === li.dataset.id);
    if (e.target.closest('[data-again]')) {
      FG.check.set({
        item: { name: c.item, platform: c.platform, total: c.total, count: c.count, amount: c.amount, dueDay: c.dueDay, firstDue: FG.cashflow.firstDueFor(c.dueDay || 15) },
        source: 'cooldown',
        cooldownId: c.id,
      });
      location.href = 'result.html';
      return;
    }
    if (e.target.closest('[data-drop]')) {
      await FG.cooldowns.setStatus(c.id, 'dropped');
      await reload();
      FG.toast(`Bạn vừa giữ lại ${num(c.total)} đ`, {
        label: 'Hoàn tác',
        fn: async () => {
          await FG.cooldowns.setStatus(c.id, 'waiting');
          await reload();
        },
      });
    }
  });

  // ---------- Khởi động ----------
  async function reload() {
    [goals, cools, txs] = await Promise.all([FG.goals.list(), FG.cooldowns.list(), FG.tx.list()]);
    renderSum();
    renderJars();
    renderCools();
  }
  reload().then(() => {
    const flash = sessionStorage.getItem('fg_flash');
    if (flash) {
      sessionStorage.removeItem('fg_flash');
      FG.toast(flash);
    }
    if (location.hash) {
      const el = document.querySelector(location.hash);
      if (el) el.scrollIntoView({ block: 'start' });
    }
  });
})(window.FG);
