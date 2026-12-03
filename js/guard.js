// Trang Kiểm tra trước khi mua: thả ảnh giỏ hàng -> AI đọc -> thẻ kiểm tra lại (sửa 1 chạm) -> trang Kết quả
(function (FG) {
  const user = FG.requireAuth();
  if (!user) return;
  FG.mountShell('guard', user);

  const $ = (id) => document.getElementById(id);
  const num = FG.fmt.num;
  let thumb = null; // ảnh nhỏ (data URL) để hiện lại ở trang Kết quả
  let source = 'ai';
  let busy = false;

  $('dropIc').innerHTML = FG.icon('cart', 30);
  $('sampleBtn').innerHTML = FG.icon('image', 17) + 'Dùng ảnh mẫu';
  $('manualBtn').innerHTML = FG.icon('edit', 17) + 'Nhập tay';
  $('fCount').innerHTML = [1, 2, 3, 4, 6, 9, 12].map((n) => `<option value="${n}">${n} kỳ</option>`).join('');
  $('fDay').innerHTML = Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}">Ngày ${i + 1}</option>`).join('');
  $('fPlat').innerHTML = FG.PLATFORMS.map((p) => `<label class="chip"><input type="radio" name="plat" value="${p}"><span>${p}</span></label>`).join('');

  function show(which) {
    $('pickStep').hidden = which !== 'pick';
    $('readStep').hidden = which !== 'read';
    $('review').hidden = which !== 'review';
  }

  // ---------- Đọc ảnh ----------
  const toDataURL = (blob) =>
    new Promise((res) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.readAsDataURL(blob);
    });

  async function handle(file, err) {
    $('err').textContent = '';
    if (err) return ($('err').textContent = err.message);
    if (busy) return;
    busy = true;
    try {
      const img = await FG.image.compress(file);
      const small = await FG.image.compress(file, 420, 0.72);
      thumb = await toDataURL(small.blob);
      $('readImg').innerHTML = `<img src="${img.url}" alt="Ảnh giỏ hàng vừa tải lên"><i aria-hidden="true"></i>`;
      show('read');
      const steps = $('readSteps').children;
      Array.from(steps).forEach((li) => (li.className = ''));
      steps[0].className = 'is-on';
      const t1 = setTimeout(() => ((steps[0].className = 'is-done'), (steps[1].className = 'is-on')), 500);
      const t2 = setTimeout(() => ((steps[1].className = 'is-done'), (steps[2].className = 'is-on')), 1000);
      const res = await FG.ai.extract('bnpl', img.blob);
      clearTimeout(t1);
      clearTimeout(t2);
      source = 'ai';
      fill(res.item || {}, res.confidence);
    } catch (e) {
      show('pick');
      $('err').textContent = e.message || 'Chưa đọc được ảnh. Thử ảnh rõ hơn hoặc nhập tay.';
    } finally {
      busy = false;
    }
  }
  FG.dropzone($('drop'), handle, { enabled: () => !$('pickStep').hidden });

  $('sampleBtn').addEventListener('click', async (e) => {
    e.stopPropagation();
    const blob = await (await fetch('img/sample-cart.svg')).blob();
    handle(new File([blob], 'gio-hang-mau.svg', { type: 'image/svg+xml' }));
  });
  $('manualBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    thumb = null;
    source = 'manual';
    fill({ platform: FG.PLATFORMS[0], count: 3, dueDay: 15 });
    $('fName').focus();
  });
  $('againBtn').addEventListener('click', () => {
    show('pick');
    $('drop').focus();
  });

  // ---------- Thẻ kiểm tra lại ----------
  function fill(it, confidence) {
    $('fName').value = it.name || '';
    const plat = FG.PLATFORMS.includes(it.platform) ? it.platform : it.platform ? 'Khác' : FG.PLATFORMS[0];
    $('fPlat').querySelector(`input[value="${plat}"]`).checked = true;
    const count = it.count || 3;
    if (![...$('fCount').options].some((o) => Number(o.value) === count)) $('fCount').insertAdjacentHTML('beforeend', `<option value="${count}">${count} kỳ</option>`);
    $('fCount').value = count;
    FG.money.set($('fTotal'), it.total || (it.amount || 0) * count);
    FG.money.set($('fAmount'), it.amount || (it.total ? Math.round(it.total / count) : 0));
    $('fDay').value = it.dueDay || 15;
    $('fFirst').value = it.firstDue || FG.cashflow.firstDueFor(it.dueDay || 15);
    $('rvShot').hidden = !thumb;
    $('rvShot').innerHTML = thumb ? `<img src="${thumb}" alt="Ảnh giỏ hàng đã tải lên">` : '';
    $('review').classList.toggle('no-shot', !thumb);
    $('rvSrc').innerHTML =
      source === 'ai'
        ? `${FG.icon('spark', 15)}AI đọc từ ảnh${confidence ? ', chắc chắn ' + Math.round(confidence * 100) + '%' : ''}. Bấm vào ô bất kỳ để sửa.`
        : `${FG.icon('edit', 15)}Nhập tay`;
    $('review').dataset.merchant = it.merchant || '';
    $('review').dataset.category = it.category || 'shopping';
    $('rvErr').textContent = '';
    show('review');
    summary();
    if (source === 'ai') $('rvTitle').focus();
  }
  const val = () => ({
    name: $('fName').value.trim(),
    platform: ($('fPlat').querySelector('input:checked') || {}).value || 'Khác',
    total: FG.money.parse($('fTotal').value),
    count: Number($('fCount').value),
    amount: FG.money.parse($('fAmount').value),
    dueDay: Number($('fDay').value),
    firstDue: $('fFirst').value,
    merchant: $('review').dataset.merchant,
    category: $('review').dataset.category,
  });
  function summary() {
    const v = val();
    if (!v.amount || !v.firstDue) {
      $('rvSum').textContent = 'Nhập tiền mỗi kỳ và ngày kỳ đầu để xem lịch trả.';
      return;
    }
    const last = FG.cashflow.dueDate(v.firstDue, v.count - 1);
    const pay = v.amount * v.count;
    const extra = pay - v.total;
    $('rvSum').innerHTML = `${v.count} kỳ, từ <b>${FG.date.short(v.firstDue)}</b> đến <b>${FG.date.short(last)}</b>. Tổng phải trả <b class="num">${num(pay)} đ</b>${
      extra > 1000 ? `, nhiều hơn giá gốc <b class="num is-negative">${num(extra)} đ</b> (phí, lãi)` : ''
    }.`;
  }
  FG.money.bind($('fTotal'), (v) => {
    FG.money.set($('fAmount'), Math.round(v / Number($('fCount').value)));
    summary();
  });
  FG.money.bind($('fAmount'), summary);
  $('fCount').addEventListener('change', () => {
    const t = FG.money.parse($('fTotal').value);
    if (t) FG.money.set($('fAmount'), Math.round(t / Number($('fCount').value)));
    summary();
  });
  $('fDay').addEventListener('change', () => {
    $('fFirst').value = FG.cashflow.firstDueFor(Number($('fDay').value));
    summary();
  });
  $('fFirst').addEventListener('change', () => {
    if ($('fFirst').value) $('fDay').value = FG.date.parse($('fFirst').value).getDate();
    summary();
  });
  $('fPlat').addEventListener('change', summary);

  $('review').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = val();
    const miss = !v.name ? ['fName', 'Nhập tên món hàng.'] : !v.amount ? ['fAmount', 'Nhập số tiền mỗi kỳ.'] : !v.firstDue ? ['fFirst', 'Chọn ngày trả kỳ đầu tiên.'] : null;
    if (miss) {
      $('rvErr').textContent = miss[1];
      $(miss[0]).focus();
      return;
    }
    if (!v.total) v.total = v.amount * v.count;
    FG.check.set({ item: v, image: thumb, source });
    location.href = 'result.html';
  });

  // ---------- Bối cảnh bên phải ----------
  async function renderContext() {
    const [txs, goals, debts, cools, fc] = await Promise.all([FG.tx.list(), FG.goals.list(), FG.debts.list(), FG.cooldowns.list(), FG.risk.forecast(30)]);
    const reserved = FG.calc.reserved(goals);
    const start = FG.calc.available(user, txs, goals);
    const active = debts.filter((d) => FG.cashflow.nextDue(d));
    const perMonth = active.reduce((a, d) => a + d.amount, 0);
    const waiting = cools.filter((c) => c.status === 'waiting').length;
    $('ctx').innerHTML = `
      <div class="ctx-bal"><span>Số dư khả dụng</span><b class="num${start < 0 ? ' is-negative' : ''}">${start < 0 ? '−' : ''}${num(Math.abs(start))} đ</b>${reserved ? `<small>Đã trừ ${num(reserved)} đ để trong hũ</small>` : ''}</div>
      <div class="ctx-fc"><span>30 ngày tới, chưa tính món mới</span>${FG.statusPill(fc.status)}<p>Thấp nhất <b class="num">${fc.min.balance < 0 ? '−' : ''}${num(Math.abs(fc.min.balance))} đ</b> vào ngày ${FG.date.short(fc.min.date)}.</p></div>
      <h3>Đang trả góp ${active.length ? `<span class="num">${num(perMonth)} đ/tháng</span>` : ''}</h3>
      ${
        active.length
          ? `<ul class="ctx-debts">${active
              .map((d) => {
                const n = FG.cashflow.nextDue(d);
                return `<li><span><b>${FG.esc(d.item || d.platform)}</b>${FG.esc(d.platform)}, kỳ ${n.index}/${n.total}</span><span class="num">${num(n.amount)} đ<small>${FG.date.short(n.date)}</small></span></li>`;
              })
              .join('')}</ul>`
          : '<p class="muted">Chưa có khoản trả góp nào.</p>'
      }
      ${waiting ? `<a class="link ctx-cool" href="goals.html#cool">${FG.icon('clock', 16)}${waiting} món đang chờ 48 giờ</a>` : ''}
      <a class="link" href="onboarding.html">Sửa thu nhập, chi cố định</a>`;
  }

  FG.onLayout(() => {
    const svg = $('noteArt');
    const small = svg.clientWidth < 560;
    FG.guilloche(svg, { cx: (w) => (small ? w - 30 : w - 150), cy: (w, h) => (small ? 60 : h * 0.4), scale: small ? 0.55 : 0.85, waveY: (w, h) => h * 0.55, waves: 12 });
  });
  // Quay lại từ trang Kết quả để sửa thông tin món hàng
  const prev = sessionStorage.getItem('fg_guard_edit') && FG.check.get();
  sessionStorage.removeItem('fg_guard_edit');
  if (prev && prev.item) {
    thumb = prev.image || null;
    source = prev.source || 'manual';
    fill(prev.item);
  } else show('pick');
  renderContext();
})(window.FG);
