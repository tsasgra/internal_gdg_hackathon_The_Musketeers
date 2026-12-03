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
        formErr(f, err.message + ' Kiểm tra lại, hoặc dùng tài khoản demo bên dưới.');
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

  const demoBtn = $('demoBtn');
  demoBtn.addEventListener('click', () =>
    busy(demoBtn, 'Đang mở tài khoản demo…', async () => {
      await FG.auth.loginDemo();
      location.replace('index.html');
    })
  );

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
