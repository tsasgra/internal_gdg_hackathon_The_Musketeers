// Trang Đăng nhập / Tạo tài khoản. Hàm FG.auth (đăng nhập, đăng ký, đăng xuất, lưu token) nằm trong store.js.
(function (FG) {
  if (FG.auth.currentUser()) {
    location.replace('index.html');
    return;
  }
  const $ = (id) => document.getElementById(id);
  $('brandMark').innerHTML = FG.icon('shield', 17);

  // ---------- Hiện / ẩn mật khẩu ----------
  document.querySelectorAll('[data-eye]').forEach((b) => {
    b.innerHTML = FG.icon('eye', 18);
    b.addEventListener('click', () => {
      const inp = b.previousElementSibling;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      b.innerHTML = FG.icon(show ? 'eyeOff' : 'eye', 18);
      b.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    });
  });

  // ---------- Thẻ Đăng nhập / Tạo tài khoản ----------
  const tabs = [$('tab-login'), $('tab-register')];
  const forms = [$('loginForm'), $('registerForm')];
  function select(i, focusTab) {
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', i === j);
      t.tabIndex = i === j ? 0 : -1;
      forms[j].hidden = i !== j;
    });
    document.title = (i === 0 ? 'Đăng nhập' : 'Tạo tài khoản') + ' · FinGuard';
    history.replaceState(null, '', i === 1 ? '#register' : location.pathname);
    if (focusTab) tabs[i].focus();
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        select(1 - i, true);
      }
    });
  });
  if (location.hash === '#register') select(1);

  // ---------- Ô tiền 1.000.000 ----------
  const digits = (s) => String(s || '').replace(/\D/g, '');
  document.querySelectorAll('input.money').forEach((inp) =>
    inp.addEventListener('input', () => {
      const d = digits(inp.value).replace(/^0+/, '').slice(0, 12);
      inp.value = d ? FG.fmt.num(Number(d)) : '';
    })
  );

  // ---------- Kiểm tra từng ô ----------
  const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
  function fieldErr(inp, msg) {
    const lab = inp.closest('.f');
    let e = lab.querySelector('.f-err');
    if (!msg) {
      inp.removeAttribute('aria-invalid');
      if (e) {
        e.remove();
        inp.setAttribute('aria-describedby', inp.dataset.desc || '');
        if (!inp.dataset.desc) inp.removeAttribute('aria-describedby');
      }
      return true;
    }
    inp.setAttribute('aria-invalid', 'true');
    if (!e) {
      e = document.createElement('span');
      e.className = 'f-err';
      e.id = 'err-' + inp.form.id + '-' + inp.name;
      lab.appendChild(e);
      inp.dataset.desc = inp.getAttribute('aria-describedby') || '';
      inp.setAttribute('aria-describedby', (inp.dataset.desc + ' ' + e.id).trim());
    }
    e.textContent = msg;
    return false;
  }
  function check(form) {
    const register = form.id === 'registerForm';
    const rules = {
      name: (v) => (v.trim().length >= 2 ? '' : 'Nhập họ và tên để FinGuard biết cách gọi bạn'),
      email: (v) => (!v.trim() ? 'Nhập email bạn dùng để đăng nhập' : validEmail(v) ? '' : 'Email chưa đúng dạng, ví dụ ban@email.com'),
      password: (v) =>
        !v ? 'Nhập mật khẩu' : register && v.length < 6 ? `Mật khẩu cần ít nhất 6 ký tự, bạn mới nhập ${v.length}` : '',
    };
    let first = null;
    ['name', 'email', 'password'].forEach((k) => {
      const inp = form.elements[k];
      if (!inp) return;
      if (!fieldErr(inp, rules[k](inp.value)) && !first) first = inp;
    });
    if (first) first.focus();
    return !first;
  }
  function formErr(form, msg) {
    const p = form.querySelector('.form-err');
    p.textContent = msg || '';
    p.hidden = !msg;
  }
  forms.forEach((form) =>
    form.addEventListener('input', (e) => {
      if (e.target.getAttribute('aria-invalid')) fieldErr(e.target, '');
    })
  );

  async function busy(btn, label, fn) {
    const old = btn.textContent;
    btn.disabled = true;
    btn.textContent = label;
    try {
      await fn();
    } finally {
      btn.disabled = false;
      btn.textContent = old;
    }
  }

  forms[0].addEventListener('submit', (e) => {
    e.preventDefault();
    const f = forms[0];
    formErr(f, '');
    if (!check(f)) return;
    busy(f.querySelector('[type=submit]'), 'Đang đăng nhập…', async () => {
      try {
        await FG.auth.login({ email: f.elements.email.value.trim(), password: f.elements.password.value });
        location.replace('index.html');
      } catch (err) {
        formErr(f, err.message + ' Kiểm tra lại, hoặc dùng tài khoản khách bên dưới.');
        f.elements.password.focus();
        f.elements.password.select();
      }
    });
  });

  forms[1].addEventListener('submit', (e) => {
    e.preventDefault();
    const f = forms[1];
    formErr(f, '');
    if (!check(f)) return;
    const opening = {
      cash: Number(digits(f.elements.cash.value)) || 0,
      bank: Number(digits(f.elements.bank.value)) || 0,
      ewallet: Number(digits(f.elements.ewallet.value)) || 0,
    };
    busy(f.querySelector('[type=submit]'), 'Đang tạo tài khoản…', async () => {
      try {
        await FG.auth.register({ name: f.elements.name.value.trim(), email: f.elements.email.value.trim(), password: f.elements.password.value, opening });
        location.replace('onboarding.html');
      } catch (err) {
        formErr(f, err.message);
        f.elements.email.focus();
      }
    });
  });

  const guestBtn = $('guestBtn');
  if (FG.auth.guestOnDevice()) {
    guestBtn.textContent = 'Mở lại tài khoản khách';
    $('guestNote').textContent = 'Trình duyệt này đã có tài khoản khách, dữ liệu vẫn còn nguyên. Dữ liệu chỉ lưu ở đây: đổi máy hoặc xóa dữ liệu trình duyệt là mất.';
  }
  guestBtn.addEventListener('click', () =>
    busy(guestBtn, 'Đang mở tài khoản khách…', async () => {
      const user = await FG.auth.loginGuest();
      // Lần đầu: vào Thiết lập tài chính; đã dùng trên máy này rồi: vào thẳng Tổng quan
      location.replace(user.onboarded ? 'index.html' : 'onboarding.html');
    })
  );

  // ---------- Ví dụ số dư 30 ngày tới (khớp kịch bản tài khoản demo) ----------
  (function forecastDemo() {
    const START = 3600000, DAILY = 75000, DAYS = 30, VMAX = 5000000;
    const EVENTS = { 7: -350000, 9: -90000, 12: -1400000, 13: 4000000, 22: -250000 };
    const LOW = 12, PAY = 13;
    const pts = [[0, START]];
    const after = [START];
    let v = START;
    for (let d = 1; d <= DAYS; d++) {
      v -= DAILY;
      pts.push([d, v]);
      if (EVENTS[d]) { v += EVENTS[d]; pts.push([d, v]); }
      after[d] = v;
    }
    const px = (d) => (d / DAYS) * 100;
    // Đáy ở khoảng giữa khung để còn chỗ ghi chú ngay dưới điểm thấp nhất
    const py = (val) => 6 + (1 - val / VMAX) * 58;
    const line = pts.map(([d, val], i) => (i ? 'L' : 'M') + (px(d) * 3).toFixed(1) + ' ' + py(val).toFixed(2)).join(' ');
    $('fcLine').setAttribute('d', line);
    $('fcArea').setAttribute('d', line + ' L300 100 L0 100 Z');
    const place = (el, d, val) => { el.style.left = px(d) + '%'; el.style.top = py(val) + '%'; };
    place($('fcDot'), LOW, after[LOW]);
    const now = document.querySelector('.fc-now'), low = document.querySelector('.fc-low'), pay = document.querySelector('.fc-pay');
    place(now, 0, START);
    place(low, LOW, after[LOW]);
    place(pay, PAY, after[PAY]);
    // Ngày tính từ hôm nay để ví dụ luôn hợp lý
    const day = (n) => { const t = new Date(); t.setDate(t.getDate() + n); return t.getDate() + '/' + (t.getMonth() + 1); };
    const money = (n) => FG.fmt.num(n);
    low.firstChild.textContent = day(LOW) + ' còn';
    low.querySelector('b').textContent = money(after[LOW]) + ' đ';
    now.querySelector('b').textContent = money(START);
    pay.textContent = day(PAY) + ' có lương';
    document.querySelectorAll('.fc-axis span').forEach((s, i) => (s.textContent = day(i * 15)));
    $('fcDemo').setAttribute('aria-label', `Ví dụ số dư 30 ngày tới: hôm nay ${money(START)} đồng, xuống thấp nhất ${money(after[LOW])} đồng ngày ${day(LOW)} khi tiền phòng và MoMo Trả sau cùng đến hạn, rồi tăng lại khi có lương ngày ${day(PAY)}.`);
  })();

  // ---------- Hoa văn tờ tiền ----------
  FG.onLayout(() => {
    const svg = $('noteArt');
    const small = svg.clientWidth < 600;
    FG.guilloche(svg, {
      cx: (w) => (small ? w - 40 : w * 0.66),
      cy: (w, h) => (small ? 70 : h * 0.34),
      scale: small ? 0.62 : 1.35,
      waveY: (w, h) => h * 0.5,
      waves: 18,
    });
  });
})(window.FG);
