// Trang Kết quả kiểm tra: gửi giỏ hàng đã duyệt lên POST /checks (Cashflow + Anomaly Engine -> Hợp nhất rủi ro -> Gemini Nudge),
// hiển thị kết luận, biểu đồ 60 ngày nếu mua / nếu không mua, lời nhắc và 3 hướng xử lý.
// Trang này không tự tính kết luận; chỉ lưu khi người dùng chọn: hoãn 48h, lập hũ, hoặc chốt đơn.
(function (FG) {
  const user = FG.requireAuth();
  if (!user) return;
  FG.mountShell('guard', user);

  const $ = (id) => document.getElementById(id);
  const num = FG.fmt.num;
  const money = (v) => (v < 0 ? '−' : '') + num(Math.abs(v)) + ' đ';
  $('backLink').innerHTML = FG.icon('chevL', 16) + 'Kiểm tra món khác';
  $('emptyBtn').innerHTML = FG.icon('shield', 18) + 'Kiểm tra giỏ hàng';

  const chk = FG.check.get();
  if (!chk || !chk.item) {
    $('empty').hidden = false;
    return;
  }
  const it = chk.item;
  let r = null;

  function render() {
    const st = r.status;
    const focus = r.focus;
    const buffer = r.buffer || 0;
    const S = FG.STATUS[st];
    $('verdict').className = 'verdict ' + S.cls;

    // Kết luận (do engine tính)
    $('vdTop').innerHTML = `${FG.statusPill(st)}<span>${FG.esc(it.name)}, ${FG.esc(it.platform)} ${it.count} × ${num(it.amount)} đ</span>`;
    const d = FG.date.short(focus.date);
    if (st === 'danger') {
      $('vdTitle').innerHTML = `Nếu chốt đơn này, ngày ${d} bạn sẽ bị âm`;
      $('vdNum').innerHTML = `−${num(-focus.balance)}<span>đ</span>`;
      const same = r.base.series.find((s) => s.date === focus.date);
      $('vdSub').textContent =
        r.base.status === 'danger' && r.base.firstNegative
          ? `Kể cả không mua, ngày ${FG.date.short(r.base.firstNegative.date)} bạn đã có nguy cơ âm tiền. Món này làm tình hình nặng hơn.`
          : `Nếu không mua, ngày đó bạn vẫn còn ${money(same ? same.balance : 0)}.`;
    } else if (st === 'warning') {
      $('vdTitle').innerHTML = `Nếu chốt đơn này, ngày ${d} số dư chỉ còn`;
      $('vdNum').innerHTML = `${num(focus.balance)}<span>đ</span>`;
      $('vdSub').textContent = `Thấp hơn mức tối thiểu ${money(buffer)} bạn muốn giữ lại. Chưa âm tiền, nhưng không còn khoảng đệm cho việc bất ngờ.`;
    } else {
      $('vdTitle').innerHTML = `Mua được. Số dư thấp nhất 60 ngày tới vẫn còn`;
      $('vdNum').innerHTML = `${num(focus.balance)}<span>đ</span>`;
      $('vdSub').textContent = `Vào ngày ${d}, vẫn trên mức tối thiểu ${money(buffer)} bạn muốn giữ lại.`;
    }
    const causes = r.causes || [];
    $('vdCauses').hidden = !causes.length;
    $('vdCauses').innerHTML = causes.length
      ? `<span class="vd-c-h">${FG.icon('calendar', 16)}Trùng lịch quanh ngày ${d}</span><ul>${causes
          .map((c) => `<li class="${c.kind === 'new' ? 'is-new' : ''}"><span>${FG.esc(c.label)}${c.index ? ` <small>kỳ ${c.index}/${c.total}</small>` : ''}${c.kind === 'new' ? ' <em>món đang xét</em>' : ''}</span><b class="num">−${num(-c.amount)}</b><small>${FG.date.short(c.date)}</small></li>`)
          .join('')}</ul>`
      : '';

    // Lời nhắc (Gemini Nudge, hoặc câu mặc định nếu Gemini lỗi)
    $('vdNudge').hidden = false;
    $('vdNudge').innerHTML = `${FG.icon('spark', 16)}<span>${FG.esc(r.nudge.text)}</span>`;
    $('vdNudge').title = r.nudge.source === 'fallback' ? 'Lời nhắc mặc định' : 'Lời nhắc do Gemini viết';

    // Biểu đồ
    const cls = st === 'danger' ? 'is-danger' : st === 'warning' ? 'is-warn' : 'is-safe';
    $('legend').innerHTML = `<li class="${cls}"><i></i>Nếu mua</li><li class="is-base"><i></i>Nếu không mua</li>${buffer ? '<li class="is-buf"><i></i>Dưới mức tối thiểu</li>' : ''}`;
    $('chartSub').textContent = `Tính từ số dư khả dụng hôm nay ${money(r.start)}, ${r.income ? `cộng thu nhập ngày ${r.payday} hàng tháng, ` : 'chưa có thu nhập đều đặn, '}trừ chi cố định, trả góp và khoảng ${num(r.daily)} đ chi sinh hoạt mỗi ngày.`;
    $('chart').classList.remove('is-danger', 'is-warn', 'is-safe');
    $('chart').classList.add(cls);
    chart.draw({
      lines: [
        { series: r.buy.series, cls: 'fc-main', label: 'Nếu mua' },
        { series: r.base.series, cls: 'fc-base', label: 'Nếu không mua' },
      ],
      buffer,
      mark: st === 'safe' ? null : { date: focus.date, label: `${d}: ${focus.balance < 0 ? '−' : ''}${FG.fmt.short(Math.abs(focus.balance))}` },
    });

    // Thẻ món hàng + lịch trả
    $('itemCard').innerHTML = `
      ${chk.image ? `<img src="${chk.image}" alt="Ảnh giỏ hàng">` : `<span class="ic-ph">${FG.icon('cart', 26)}</span>`}
      <div class="ic-main">
        <b>${FG.esc(it.name)}</b>
        <span>${FG.esc(it.platform)}${it.merchant ? ', ' + FG.esc(it.merchant) : ''}. Giá ${num(it.total)} đ, trả ${it.count} kỳ.</span>
        <ol class="ic-dues">${r.dues.map((x) => `<li><span>Kỳ ${x.index}</span><b class="num">${num(x.amount)} đ</b><small>${FG.date.short(x.date)}</small></li>`).join('')}</ol>
      </div>
      <a class="link" href="guard.html" id="editItem">Sửa</a>`;
    $('editItem').addEventListener('click', (e) => {
      e.preventDefault();
      sessionStorage.setItem('fg_guard_edit', '1');
      location.href = 'guard.html';
    });

    // Các hướng xử lý
    const plan = r.plan;
    const jarDays = 30;
    const perDayJar = Math.ceil(it.total / jarDays / 1000) * 1000;
    const acts = [
      {
        id: 'wait',
        icon: 'clock',
        title: 'Trì hoãn mua 48 giờ',
        body: 'Đưa món này vào hàng chờ. Hết 48 giờ, nếu vẫn muốn, FinGuard kiểm tra lại với số dư lúc đó.',
        primary: st !== 'safe',
      },
      {
        id: 'jar',
        icon: 'jar',
        title: 'Lập hũ tích lũy, mua thẳng',
        body: `Để riêng <b class="num">${num(perDayJar)} đ</b> mỗi ngày, sau ${jarDays} ngày đủ <b class="num">${num(it.total)} đ</b> mua đứt, không lo lịch trả góp.`,
      },
      st === 'safe'
        ? { id: 'buy', icon: 'check', title: 'Mua và thêm vào lịch trả góp', body: `FinGuard nhắc bạn trước mỗi kỳ, kỳ đầu ngày ${FG.date.short(it.firstDue)}.`, primary: true }
        : { id: 'buy', icon: 'alert', title: 'Vẫn mua (bỏ qua cảnh báo)', body: plan ? `Kèm kế hoạch bù đắp: bớt <b class="num">${num(plan.perDay)} đ</b> chi sinh hoạt mỗi ngày đến ${FG.date.short(plan.until)}.` : 'Thêm vào lịch trả góp.', warn: true },
    ];
    $('acts').innerHTML = acts
      .map(
        (a) => `<button type="button" class="act${a.primary ? ' is-primary' : ''}${a.warn ? ' is-warn' : ''}" data-act="${a.id}">
          <span class="act-ic">${FG.icon(a.icon, 20)}</span><span class="act-t"><b>${a.title}</b><span>${a.body}</span></span>${FG.icon('chevR', 18)}</button>`
      )
      .join('');
    if (chk.cooldownId) $('acts').insertAdjacentHTML('afterbegin', `<p class="act-note">${FG.icon('clock', 15)}Món này vừa hết 48 giờ chờ. Quyết định của bạn sẽ được ghi lại.</p>`);
  }

  // ---------- Hành động: chỉ lúc này mới lưu ----------
  const done = (msg, href) => {
    FG.check.clear();
    sessionStorage.setItem('fg_flash', msg);
    location.href = href;
  };
  const markCool = (status) => (chk.cooldownId ? FG.cooldowns.setStatus(chk.cooldownId, status) : Promise.resolve());

  $('acts').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'wait') {
      b.disabled = true;
      // Món vừa hết 48 giờ: chạy lại đồng hồ cho chính món đó (không đánh dấu "không mua", không tạo bản sao)
      if (chk.cooldownId) await FG.cooldowns.restart(chk.cooldownId);
      else await FG.cooldowns.add(it);
      return done(`Đã đưa ${it.name} vào hàng chờ 48 giờ`, 'goals.html#cool');
    }
    if (act === 'jar') {
      b.disabled = true;
      await FG.goals.add({ name: it.name, target: it.total, days: 30, perDay: Math.ceil(it.total / 30 / 1000) * 1000, source: 'bnpl', link: { platform: it.platform } });
      await markCool('jar');
      return done(`Đã lập hũ "${it.name}". Mỗi ngày để riêng một ít, đủ tiền thì mua thẳng.`, 'goals.html#jars');
    }
    if (act === 'buy') {
      if (r.status === 'safe' || !r.plan) return buy(null);
      openPlan();
    }
  });

  async function buy(plan) {
    await FG.debts.add({ platform: it.platform, item: it.name, amount: it.amount, count: it.count, firstDue: it.firstDue, paid: 0, source: 'bnpl-check' });
    if (plan) await FG.profile.setPlan({ perDay: plan.perDay, until: plan.until, item: it.name, cuts: plan.cuts });
    await markCool('bought');
    done(plan ? `Đã thêm ${it.name} vào lịch trả góp và bật kế hoạch bù đắp` : `Đã thêm ${it.name} vào lịch trả góp`, 'index.html');
  }

  function openPlan() {
    const p = r.plan;
    const box = $('plan');
    box.hidden = false;
    box.innerHTML = `
      <h3 id="planTitle">Kế hoạch bù đắp dòng tiền</h3>
      <p>Để số dư không xuống dưới ${money(r.buffer || 0)}, từ mai đến <b>${FG.date.short(p.until)}</b> bạn cần bớt khoảng <b class="num">${num(p.perDay)} đ</b> mỗi ngày:</p>
      <ul class="cuts">${p.cuts.map((c) => `<li><span>${c.label}<small>Đang chi khoảng ${num(c.now)} đ/ngày</small></span><b class="num">−${num(c.cut)} đ/ngày</b></li>`).join('')}</ul>
      ${p.hard ? `<p class="plan-warn">${FG.icon('alert', 16)}Mức cắt này hơn một nửa chi sinh hoạt hằng ngày của bạn, khó giữ trong thời gian dài.</p>` : ''}
      ${p.after ? `<p class="plan-after">Nếu giữ đúng kế hoạch, số dư thấp nhất là <b class="num">${money(p.after.min.balance)}</b> vào ngày ${FG.date.short(p.after.min.date)}.</p>` : ''}
      <div class="plan-foot">
        <button class="btn btn-ghost" type="button" id="planCancel">Để tôi nghĩ thêm</button>
        <button class="btn btn-primary" type="button" id="planOk">Vẫn mua và áp dụng kế hoạch</button>
      </div>`;
    box.focus({ preventScroll: true });
    box.scrollIntoView({ behavior: FG.reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    $('planCancel').onclick = () => {
      box.hidden = true;
      $('acts').querySelector('[data-act=buy]').focus();
    };
    $('planOk').onclick = (e) => {
      e.target.disabled = true;
      buy(p);
    };
  }

  // ---------- Khởi động: gọi engine ----------
  const chart = FG.charts.forecast($('chart'), $('tip'));
  async function run() {
    $('loading').hidden = false;
    $('loadErr').hidden = true;
    try {
      r = await FG.risk.check(it);
    } catch (err) {
      $('loading').hidden = true;
      $('loadErr').hidden = false;
      $('loadErrMsg').textContent = err.message || 'Chưa kiểm tra được. Thử lại sau ít phút.';
      return;
    }
    $('loading').hidden = true;
    $('res').hidden = false;
    document.title = it.name + ' · Kết quả kiểm tra · FinGuard';
    render();
  }
  $('retry').addEventListener('click', run);
  run();
})(window.FG);
