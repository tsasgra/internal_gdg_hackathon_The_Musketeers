// Trang Ghi thu chi (thêm mới, hoặc sửa khi có ?id=)
(function (FG) {
  const user = FG.requireAuth();
  if (!user) return;
  FG.mountShell('record', user);

  const $ = (id) => document.getElementById(id);
  const num = FG.fmt.num;
  const form = $('entryForm');
  const amountInput = $('amount');
  const editId = new URLSearchParams(location.search).get('id');
  const QUICK = {
    expense: [20000, 50000, 100000, 200000, 500000, 1000000],
    income: [500000, 1000000, 2000000, 5000000, 10000000],
  };
  const LAST_KEY = 'fg_last_choice';

  const state = {
    type: 'expense',
    category: { expense: 'food', income: 'salary' },
    account: 'cash',
  };
  try {
    const l = JSON.parse(localStorage.getItem(LAST_KEY)) || {};
    if (l.type === 'income' || l.type === 'expense') state.type = l.type;
    if (l.category) Object.assign(state.category, l.category);
    if (FG.ACCOUNTS.some((a) => a.id === l.account)) state.account = l.account;
  } catch (e) {}

  let txs = [];
  let editing = null;
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const amountValue = () => Number(digits(amountInput.value)) || 0;

  // ----- Tài khoản (kèm số dư hiện tại) -----
  function renderAccounts() {
    const b = FG.calc.balances(user, txs);
    $('accRow').innerHTML = FG.ACCOUNTS.map(
      (a) => `<label class="tile"><input type="radio" name="account" value="${a.id}"${a.id === state.account ? ' checked' : ''}>
        <span><span class="a-name">${FG.icon(a.icon, 16)}${a.name}</span><span class="a-bal num${b[a.id] < 0 ? ' is-negative' : ''}">Còn ${b[a.id] < 0 ? '−' : ''}${num(Math.abs(b[a.id]))} đ</span></span></label>`
    ).join('');
  }

  // ----- Danh mục -----
  function renderCategories() {
    let cats = FG.CATEGORIES[state.type];
    // Đang sửa giao dịch thuộc "Khác" hoặc danh mục tự tạo đã xóa: vẫn hiện danh mục đó để không bị đổi ngầm
    if (editing && editing.type === state.type && !cats.some((c) => c.id === editing.category))
      cats = [...cats, FG.cat(editing.category)];
    if (!cats.some((c) => c.id === state.category[state.type])) state.category[state.type] = cats[0].id;
    $('catGrid').innerHTML =
      cats
        .map((c) => {
          const tile = `<label class="tile"><input type="radio" name="category" value="${FG.esc(c.id)}"${c.id === state.category[state.type] ? ' checked' : ''}>
          <span><i style="background:color-mix(in srgb,${c.color} 24%,transparent);color:${c.color}">${FG.icon(c.icon, 17)}</i><span class="t-name">${FG.esc(c.name)}</span></span></label>`;
          // Danh mục tự tạo: thêm nút sửa nằm cạnh ô chọn
          return c.custom && !c.hidden
            ?`<div class="tile-wrap">${tile}<button class="tile-edit" type="button" data-edit="${FG.esc(c.id)}" aria-label="Sửa danh mục ${FG.esc(c.name)}">${FG.icon('edit', 15)}</button></div>`
            : tile;
        })
        .join('') +
      `<button class="tile-add" type="button" id="catAdd">${FG.icon('plus', 17)}<span>Thêm danh mục</span></button>`;
  }

  // ----- Tạo / sửa danh mục -----
  const cm = { editing: null, icon: 'cart', color: FG.CAT_COLORS[0] };
  const modal = $('catModal');
  $('catClose').innerHTML = FG.icon('x', 18);
  $('cmIcons').innerHTML = FG.CAT_ICONS.map(
    (ic) => `<label class="cm-ic"><input type="radio" name="cmIcon" value="${ic}"><span>${FG.icon(ic, 20)}</span></label>`
  ).join('');
  $('cmColors').innerHTML =
    FG.CAT_COLORS.map(
      (col) => `<label class="cm-sw"><input type="radio" name="cmColor" value="${col}" aria-label="Màu ${col}"><span style="background:${col}"></span></label>`
    ).join('') +
    `<label class="cm-sw cm-custom" title="Chọn màu khác"><input type="color" id="cmCustom" aria-label="Chọn màu khác"><span>${FG.icon('plus', 16)}</span></label>`;
  const iconLabels = {
    cart: 'Giỏ hàng', food: 'Ăn uống', coffee: 'Cà phê', milktea: 'Trà sữa', burger: 'Đồ ăn nhanh', cake: 'Bánh ngọt', shopping: 'Túi mua sắm',
    shirt: 'Quần áo', lipstick: 'Mỹ phẩm', car: 'Ô tô', bike: 'Xe máy, xe đạp', transport: 'Xe buýt', parking: 'Gửi xe', plane: 'Máy bay',
    suitcase: 'Du lịch', housing: 'Nhà', bills: 'Điện', wifi: 'Mạng', ewallet: 'Điện thoại', wrench: 'Sửa chữa', education: 'Học tập',
    book: 'Sách', health: 'Sức khỏe', dumbbell: 'Thể thao', entertainment: 'Trò chơi', film: 'Phim', music: 'Âm nhạc', people: 'Bạn bè',
    gift: 'Quà', paw: 'Thú cưng', plant: 'Cây cảnh', bonus: 'Ngôi sao', salary: 'Tiền lương', freelance: 'Làm thêm', interest: 'Lãi', bank: 'Ngân hàng',
  };
  $('cmIcons').querySelectorAll('input').forEach((i) => i.setAttribute('aria-label', iconLabels[i.value] || i.value));

  function paintModal() {
    const name = $('catName').value.trim();
    $('cmPrevIc').innerHTML = FG.icon(cm.icon, 20);
    $('cmPrevIc').style.cssText = `background:color-mix(in srgb,${cm.color} 24%,transparent);color:${cm.color}`;
    $('cmPrevName').textContent = name || 'Tên danh mục';
    $('cmPrevName').classList.toggle('is-empty', !name);
    $('catForm').style.setProperty('--cm', cm.color);
    $('cmIcons').querySelectorAll('input').forEach((i) => (i.checked = i.value === cm.icon));
    const preset = FG.CAT_COLORS.includes(cm.color);
    $('cmColors').querySelectorAll('input[type=radio]').forEach((i) => (i.checked = i.value === cm.color));
    const custom = $('cmColors').querySelector('.cm-custom');
    custom.classList.toggle('is-on', !preset);
    custom.querySelector('span').style.background = preset ? '' : cm.color;
  }

  function openCatModal(c) {
    cm.editing = c || null;
    const used = FG.CATEGORIES[state.type].map((x) => x.color);
    cm.icon = c ? c.icon : 'cart';
    cm.color = c ? c.color : FG.CAT_COLORS.find((col) => !used.includes(col)) || FG.CAT_COLORS[0];
    const word = state.type === 'income' ? 'thu' : 'chi';
    $('catModalTitle').textContent = c ? 'Sửa danh mục' : `Danh mục ${word} mới`;
    $('catName').value = c ? c.name : '';
    $('catNameErr').textContent = '';
    $('catName').removeAttribute('aria-invalid');
    $('catDelete').hidden = !c;
    $('catSave').textContent = c ? 'Lưu thay đổi' : 'Lưu danh mục';
    $('cmCustom').value = cm.color.toLowerCase();
    paintModal();
    modal.showModal();
    $('catName').focus();
  }
  const closeCatModal = () => modal.close();

  $('catGrid').addEventListener('click', (e) => {
    if (e.target.closest('#catAdd')) return openCatModal();
    const ed = e.target.closest('[data-edit]');
    if (ed) openCatModal(FG.customCategories.find((c) => c.id === ed.dataset.edit));
  });
  $('catName').addEventListener('input', () => {
    $('catNameErr').textContent = '';
    $('catName').removeAttribute('aria-invalid');
    paintModal();
  });
  $('cmIcons').addEventListener('change', (e) => {
    cm.icon = e.target.value;
    paintModal();
  });
  $('cmColors').addEventListener('change', (e) => {
    if (e.target.name === 'cmColor') cm.color = e.target.value;
    paintModal();
  });
  $('cmCustom').addEventListener('input', (e) => {
    cm.color = e.target.value.toUpperCase();
    paintModal();
  });
  $('catClose').addEventListener('click', closeCatModal);
  $('catCancel').addEventListener('click', closeCatModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeCatModal(); // bấm ra nền tối
  });
  modal.addEventListener('close', () => {
    const btn = cm.editing ? $('catGrid').querySelector(`[data-edit="${CSS.escape(cm.editing.id)}"]`) : $('catGrid').querySelector('input:checked');
    (btn || $('catAdd')).focus();
  });

  $('catForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = { type: state.type, name: $('catName').value, icon: cm.icon, color: cm.color };
    const btn = $('catSave');
    btn.disabled = true;
    try {
      const c = cm.editing ? await FG.categories.update(cm.editing.id, data) : await FG.categories.add(data);
      if (!cm.editing) state.category[state.type] = c.id;
      renderCategories();
      renderToday();
      const was = cm.editing;
      cm.editing = null;
      closeCatModal();
      $('catField').classList.remove('need-pick');
      FG.toast(was ? `Đã lưu danh mục "${c.name}"` : `Đã thêm danh mục "${c.name}" và chọn sẵn cho khoản này`);
    } catch (err) {
      $('catNameErr').textContent = err.message;
      $('catName').setAttribute('aria-invalid', 'true');
      $('catName').focus();
    } finally {
      btn.disabled = false;
    }
  });

  $('catDelete').addEventListener('click', async () => {
    const c = cm.editing;
    if (!c) return;
    const yes = await FG.confirm({
      title: `Xóa danh mục "${c.name}"?`,
      body: 'Danh mục sẽ không còn trong danh sách khi ghi khoản mới. Các giao dịch đã ghi vẫn giữ nguyên tên và màu của danh mục này.',
      ok: 'Xóa danh mục',
      danger: true,
    });
    if (!yes) return;
    await FG.categories.remove(c.id);
    cm.editing = null;
    closeCatModal();
    renderCategories();
    FG.toast(`Đã xóa danh mục "${c.name}"`);
  });

  function renderQuick() {
    $('quick').innerHTML = QUICK[state.type].map((v) => `<button type="button" class="num" data-v="${v}">${num(v)}</button>`).join('');
  }

  function setType(type) {
    state.type = type;
    form.dataset.type = type;
    form.querySelectorAll('[role=radio]').forEach((b) => {
      const on = b.dataset.type === type;
      b.setAttribute('aria-checked', on);
      b.tabIndex = on ? 0 : -1;
    });
    const inc = type === 'income';
    $('amountSign').textContent = inc ? '+' : '−';
    $('amountLabel').textContent = inc ? 'Số tiền thu' : 'Số tiền chi';
    $('accLegend').textContent = inc ? 'Nhận vào' : 'Trả từ';
    $('saveBtn').textContent = editing ? 'Lưu thay đổi' : inc ? 'Lưu khoản thu' : 'Lưu khoản chi';
    renderCategories();
    renderQuick();
    showError('');
  }

  // ----- Số tiền: tự thu nhỏ cỡ chữ khi số dài -----
  const meas = document.createElement('canvas').getContext('2d');
  function fitAmount() {
    amountInput.style.fontSize = '';
    const cs = getComputedStyle(amountInput);
    const base = parseFloat(cs.fontSize);
    const row = amountInput.parentElement;
    const avail = row.clientWidth - $('amountSign').offsetWidth - row.querySelector('.e-cur').offsetWidth - 20;
    meas.font = `${cs.fontWeight} ${base}px ${cs.fontFamily}`;
    let w = meas.measureText(amountInput.value || amountInput.placeholder).width;
    if (avail > 0 && w > avail) {
      const size = Math.max(30, (base * avail) / w);
      amountInput.style.fontSize = size + 'px';
      w = (w * size) / base;
    }
    amountInput.style.width = Math.ceil(w + 6) + 'px';
  }
  function setAmount(n) {
    amountInput.value = n ? num(n) : '';
    fitAmount();
    showError('');
  }
  function showError(msg) {
    $('amountErr').textContent = msg;
    if (msg) amountInput.setAttribute('aria-invalid', 'true');
    else amountInput.removeAttribute('aria-invalid');
  }

  // ----- Ngày -----
  function renderDateLabel() {
    const d = $('date').value || FG.date.today();
    const dt = FG.date.parse(d);
    const dd = String(dt.getDate()).padStart(2, '0') + '/' + String(dt.getMonth() + 1).padStart(2, '0') + '/' + dt.getFullYear();
    const lab = FG.date.label(d);
    $('eDate').textContent = (lab.includes(',') ? lab.split(',')[0] : lab) + ', ' + dd;
  }

  // ----- Sự kiện -----
  form.querySelectorAll('[role=radio]').forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));
  form.querySelector('[role=radiogroup]').addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const next = state.type === 'expense' ? 'income' : 'expense';
    setType(next);
    form.querySelector(`[role=radio][data-type=${next}]`).focus();
  });
  amountInput.addEventListener('input', () => {
    const d = digits(amountInput.value).replace(/^0+/, '').slice(0, 12);
    setAmount(Number(d));
  });
  $('quick').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    setAmount(Number(b.dataset.v));
    amountInput.focus();
  });
  $('catGrid').addEventListener('change', (e) => {
    state.category[state.type] = e.target.value;
    $('catGrid').querySelectorAll('.is-ai').forEach((t) => t.classList.remove('is-ai'));
    $('catField').classList.remove('need-pick');
  });

  // ----- Quét ảnh hóa đơn / biến động số dư bằng AI -----
  $('scanIc').innerHTML = FG.icon('scan', 22);
  let scanning = false;
  FG.dropzone(
    $('scanStrip'),
    async (file, err) => {
      $('scanErr').textContent = '';
      if (err) return ($('scanErr').textContent = err.message);
      if (scanning) return;
      scanning = true;
      const strip = $('scanStrip');
      strip.classList.add('is-busy');
      $('scanTitle').textContent = 'AI đang đọc ảnh…';
      $('scanIc').innerHTML = '<i class="spin" aria-hidden="true"></i>';
      try {
        const img = await FG.image.compress(file);
        const r = await FG.ai.extract('receipt', img.blob, { type: state.type });
        if (!r || !r.amount) throw new Error('Không thấy số tiền trong ảnh này. Thử ảnh rõ hơn hoặc nhập tay.');
        setAmount(r.amount);
        if (r.note) $('note').value = r.note.slice(0, 80);
        const ok = FG.CATEGORIES[state.type].some((c) => c.id === r.category);
        if (ok) {
          state.category[state.type] = r.category;
          renderCategories();
          const tile = $('catGrid').querySelector(`input[value="${r.category}"]`).closest('.tile');
          tile.classList.add('is-ai');
          FG.toast('AI đã điền sẵn. Kiểm tra lại rồi lưu.');
        } else {
          $('catField').classList.add('need-pick');
          FG.toast('AI đã điền số tiền. Chọn giúp danh mục phù hợp.');
          $('catGrid').querySelector('input').focus();
        }
      } catch (e) {
        $('scanErr').textContent = e.message;
      } finally {
        scanning = false;
        strip.classList.remove('is-busy');
        $('scanTitle').textContent = 'Quét ảnh hóa đơn hoặc biến động số dư';
        $('scanIc').innerHTML = FG.icon('scan', 22);
      }
    },
    { enabled: () => !document.querySelector('dialog[open]') }
  );
  $('accRow').addEventListener('change', (e) => (state.account = e.target.value));
  $('date').addEventListener('change', renderDateLabel);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      form.requestSubmit();
    }
    if (e.key === 'Escape' && editing && !document.querySelector('dialog[open]')) location.href = $('cancelBtn').href;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const amount = amountValue();
    if (!amount) {
      showError('Nhập số tiền lớn hơn 0 đ.');
      amountInput.focus();
      return;
    }
    const date = $('date').value || FG.date.today();
    const data = {
      type: state.type,
      amount,
      category: state.category[state.type],
      account: state.account,
      date,
      note: $('note').value.trim(),
    };
    const btn = $('saveBtn');
    btn.disabled = true;
    try {
      if (editing) {
        await FG.tx.update(editing.id, data);
        sessionStorage.setItem('fg_flash', 'Đã lưu thay đổi');
        location.href = 'transactions.html?month=' + date.slice(0, 7);
        return;
      }
      const t = await FG.tx.add(data);
      localStorage.setItem(LAST_KEY, JSON.stringify({ type: state.type, category: state.category, account: state.account }));
      // Giữ loại, danh mục, tài khoản, ngày để ghi tiếp khoản sau cho nhanh
      setAmount(0);
      $('note').value = '';
      amountInput.focus();
      const kind = state.type === 'income' ? 'khoản thu' : 'khoản chi';
      FG.toast(`Đã lưu ${kind} ${num(amount)} đ${date === FG.date.today() ? '' : ' vào ngày ' + FG.date.short(date)}`, {
        label: 'Hoàn tác',
        fn: async () => {
          await FG.tx.remove(t.id);
          await refresh();
          FG.toast('Đã bỏ giao dịch vừa ghi');
        },
      });
      await refresh(t.id);
    } catch (err) {
      showError(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  // ----- Đã ghi hôm nay -----
  function renderToday(flashId) {
    const today = FG.date.today();
    const list = txs.filter((t) => t.date === today);
    const tot = FG.calc.totals(list);
    $('todayIn').textContent = (tot.income ? '+' : '') + num(tot.income) + ' đ';
    $('todayOut').textContent = (tot.expense ? '−' : '') + num(tot.expense) + ' đ';
    $('todayList').innerHTML = list.length
      ? list.map((t) => FG.txRow(t, { actions: true, isNew: t.id === flashId, editing: editing && t.id === editing.id })).join('')
      : '<li class="empty"><strong>Hôm nay chưa ghi khoản nào</strong>Khoản bạn lưu ở phiếu bên cạnh sẽ hiện ở đây.</li>';
  }
  $('todayList').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (!del) return;
    const id = del.dataset.del;
    FG.deleteTx(id, () => {
      if (editing && editing.id === id) {
        sessionStorage.setItem('fg_flash', 'Đã xóa giao dịch');
        location.href = 'record.html';
        return;
      }
      refresh();
    });
  });

  async function refresh(flashId) {
    txs = await FG.tx.list();
    renderAccounts();
    renderToday(flashId);
  }

  // ----- Khởi tạo -----
  async function init() {
    $('date').value = FG.date.today();
    $('date').max = FG.date.addDays(FG.date.today(), 365);
    await FG.categories.ready;
    txs = await FG.tx.list();
    // record.html?type=income|expense (nút "Nạp / Nhận tiền", "Ghi khoản chi" ở Tổng quan)
    const qType = new URLSearchParams(location.search).get('type');
    if (!editId && (qType === 'income' || qType === 'expense')) state.type = qType;

    if (editId) {
      const t = txs.find((x) => String(x.id) === editId);
      if (!t) {
        history.replaceState(null, '', 'record.html');
        FG.toast('Không tìm thấy giao dịch này. Có thể nó đã bị xóa.');
      } else {
        editing = t;
        document.title = 'Sửa giao dịch · FinGuard';
        $('pageTitle').textContent = 'Sửa giao dịch';
        $('pageSub').textContent = `${t.note || FG.cat(t.category).name}, ${num(t.amount)} đ, ngày ${FG.date.short(t.date)}. Số dư sẽ được tính lại khi bạn lưu.`;
        $('deleteBtn').hidden = false;
        $('cancelBtn').hidden = false;
        $('cancelBtn').href = 'transactions.html?month=' + t.date.slice(0, 7);
        state.category[t.type] = t.category;
        state.account = t.account;
        state.type = t.type;
        $('date').value = t.date;
        $('note').value = t.note || '';
        $('deleteBtn').addEventListener('click', () =>
          FG.deleteTx(t.id, () => {
            sessionStorage.setItem('fg_flash', 'Đã xóa giao dịch');
            location.href = 'transactions.html?month=' + t.date.slice(0, 7);
          })
        );
      }
    }
    setType(state.type);
    renderAccounts();
    renderToday();
    renderDateLabel();
    if (editing) setAmount(editing.amount);
    else setAmount(0);

    const flash = sessionStorage.getItem('fg_flash');
    if (flash) {
      sessionStorage.removeItem('fg_flash');
      FG.toast(flash);
    }
    if (matchMedia('(min-width: 761px)').matches || editing) amountInput.focus();
  }

  FG.onLayout(() => {
    const svg = $('noteArt');
    const small = svg.clientWidth < 520;
    FG.guilloche(svg, {
      cx: (w) => (small ? w - 30 : w - 120),
      cy: (w, h) => (small ? 60 : h * 0.36),
      scale: innerWidth < 760 ? 0.55 : 0.8,
      waveY: (w, h) => h * 0.5,
      waves: 12,
    });
    fitAmount();
  });
  init();
})(window.FG);
