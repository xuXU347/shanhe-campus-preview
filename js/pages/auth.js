/* 登录 / 注册 / 找回：对应高保真「账号登陆」「账号注册」「找回」三张稿 */
(function () {
  window.Pages = window.Pages || {};

  const state = {
    mode: 'login',      // login | register | reset
    channel: 'account', // account | email
    timer: 0
  };

  function tabs(labels, activeIndex) {
    return labels.map((t, i) =>
      '<button type="button" data-channel="' + (i === 0 ? 'account' : 'email') + '"' +
      (i === activeIndex ? ' class="on"' : '') + '>' + t + '</button>').join('');
  }

  function modeText() {
    if (state.mode === 'register') {
      return {
        title: '账号注册',
        submit: '注册',
        second: '登录',
        accountLabel: state.channel === 'email' ? '请输入常用邮箱' : '请输入学号/工号',
        placeholder: state.channel === 'email' ? '邮箱地址' : '学号 / 工号',
        needCode: true
      };
    }
    if (state.mode === 'reset') {
      return {
        title: '账号找回',
        submit: '一键找回',
        second: '',
        accountLabel: state.channel === 'email' ? '请输入绑定邮箱' : '请输入学号/工号',
        placeholder: state.channel === 'email' ? '邮箱地址' : '学号 / 工号',
        needCode: true
      };
    }
    return {
      title: '账号登录',
      submit: '登录',
      second: '重置',
      accountLabel: state.channel === 'email' ? '请输入邮箱' : '请输入学号/工号',
      placeholder: state.channel === 'email' ? '邮箱地址' : '学号 / 工号',
      needCode: true
    };
  }

  window.Pages.login = {
    bare: true,
    title: '登录',
    render() {
      const t = modeText();
      const tabsHtml = state.mode === 'login'
        ? tabs(['账号登录', '邮箱登录'], state.channel === 'account' ? 0 : 1)
        : state.mode === 'register'
          ? tabs(['账号注册', '邮箱注册'], state.channel === 'account' ? 0 : 1)
          : tabs(['账号找回', '邮箱找回'], state.channel === 'account' ? 0 : 1);

      return '' +
        '<div class="auth' + (state.mode === 'register' ? ' auth-reg' : '') + '">' +
        '  <div class="auth-brand">' +
        '    <span class="logo logo-mark">山</span>' +
        '    <span class="brand-lines">' +
        '      <span class="line1"><span class="t1">山河大学</span><span class="t2">智慧校园平台</span></span>' +
        '      <span class="t3">专注智慧校园软硬件系统维护与保障</span>' +
        '    </span>' +
        '  </div>' +
        '  <div class="auth-hero"><span class="halo"><span class="hero-mark">山</span></span></div>' +
        '  <div class="auth-tabs">' + tabsHtml + '</div>' +
        '  <form class="auth-form" id="auth-form" autocomplete="off">' +
        '    <input class="input" name="account" id="account" placeholder="' + esc(t.accountLabel) + '" aria-label="' + esc(t.accountLabel) + '">' +
        (state.mode === 'reset' ? '' : '<input class="input" name="password" id="password" type="password" placeholder="密码" aria-label="密码">') +
        (state.mode === 'register' ? '' : '') +
        (state.mode === 'register'
          ? '<div class="reg-note-top">注册信息将提交至管理处审核，审核通过后自动开通账号</div>' +
            '<div class="field-row"><div class="field"><label>注册角色</label>' +
            '<select class="input" id="reg-role"><option value="学生">学生</option><option value="教师">教师</option><option value="职工">职工</option></select></div>' +
            '<div class="field"><label>姓名</label><input class="input" id="reg-name" placeholder="请填写真实姓名"></div></div>' +
            '<div class="field" id="field-idcard"><label>身份证号（18 位）</label>' +
              '<input class="input" id="reg-idcard" maxlength="18" placeholder="与报考档案一致的 18 位身份证号，末位可为 X">' +
              '<p class="tiny muted" style="margin-top:6px">管理处会拿它与预录名册逐一核对，号码不一致无法提交；不清楚号码请联系所在学院或管理处补录。</p></div>' +
            '<div class="field" id="field-jobno" hidden><label>管理处发放工号</label><input class="input" id="reg-jobno" placeholder="教师 / 职工填写管理处发放的工号"></div>' +
            '<div class="field-row" id="field-college"><div class="field"><label>所在学院</label><input class="input" id="reg-college" placeholder="如：计算机与信息工程学院"></div>' +
            '<div class="field" id="field-major"><label>专业</label><input class="input" id="reg-major" placeholder="如：软件工程"></div></div>' +
            '<div class="field" id="field-class"><label>班级（学生必填）</label><input class="input" id="reg-class" placeholder="如：软件工程2401班"></div>' +
            '<div class="field" id="field-dept" hidden><label>所在部门</label><input class="input" id="reg-dept" placeholder="如：后勤保障处"></div>' +
            '<div class="field-row"><div class="field"><label>手机号</label><input class="input" id="reg-phone" placeholder="审核结果通知用" maxlength="11"></div>' +
            '<div class="field"><label>邮箱</label><input class="input" id="reg-email" placeholder="选填"></div></div>' +
            '<div class="field"><label>申请说明</label><input class="input" id="reg-note" placeholder="选填，如：2026级新生入学，需开通校园账号"></div>'
          : '') +
        '    <div class="code-row">' +
        '      <input class="input" name="code" id="code" placeholder="请输入验证码" aria-label="验证码" maxlength="6">' +
        '      <button class="btn" type="button" id="send-code">发送验证码</button>' +
        '    </div>' +
        (state.mode === 'login'
          ? '    <div class="auth-row"><label class="checkbox"><input type="checkbox" id="remember" checked>7天免登录</label></div>' +
            '    <button class="btn btn-gray auth-wide" type="button" id="quick-btn">快捷登录</button>' +
            '    <div class="auth-two">' +
            '      <button class="btn" type="submit">登录</button>' +
            '      <button class="btn btn-gray" type="button" id="reset-btn">重置</button>' +
            '    </div>'
          : '') +
        (state.mode === 'register'
          ? '    <div class="auth-two">' +
            '      <button class="btn" type="submit">注册</button>' +
            '      <button class="btn btn-gray" type="button" id="to-login">登录</button>' +
            '    </div>'
          : '') +
        (state.mode === 'reset'
          ? '    <button class="btn auth-wide" type="submit" id="submit-btn">一键找回</button>'
          : '') +
        '  </form>' +
        '  <div class="auth-tip">演示账号 2040101009，密码 123456（任意不少于 4 位的密码均可登录）</div>' +
        '<div class="demo-roles" id="demo-roles"></div>' +
        '  <div class="auth-foot">' +
        '    <div class="auth-socials">' +
        '      <button class="social qq" type="button" data-social="QQ" title="QQ登录">QQ</button>' +
        '      <button class="social wx" type="button" data-social="微信" title="微信登录">微信</button>' +
        '      <button class="social wb" type="button" data-social="微博" title="微博登录">微博</button>' +
        '    </div>' +
        '    <div class="links">' +
        (state.mode === 'login'
          ? '<a href="javascript:;" id="to-register">注册</a><a href="javascript:;" id="to-reset">忘记密码</a><a href="javascript:;" id="to-progress">注册进度</a>'
          : '<a href="javascript:;" id="to-login-2">返回登录</a><a href="javascript:;" id="to-progress">注册进度</a>') +
        '    </div>' +
        '  </div>' +
        '</div>';
    },

    mounted() {
      const form = $('#auth-form');
      const account = $('#account');

      $$('.auth-tabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.channel = btn.dataset.channel;
          App.refresh();
        });
      });

      $$('[data-social]').forEach((btn) => {
        btn.addEventListener('click', () => toast(btn.dataset.social + '快捷登录为演示占位，请使用账号登录'));
      });

      const send = $('#send-code');
      send && send.addEventListener('click', () => {
        if (state.timer > 0) return;
        state.timer = 60;
        send.textContent = state.timer + 's 后重发';
        const tick = setInterval(() => {
          state.timer -= 1;
          if (state.timer <= 0) {
            clearInterval(tick);
            send.textContent = '发送验证码';
          } else {
            send.textContent = state.timer + 's 后重发';
          }
        }, 1000);
        App.onLeave(() => clearInterval(tick));
        toast('验证码已发送，演示环境请输入任意 4 位数字');
      });

      const quick = $('#quick-btn');
      quick && quick.addEventListener('click', () => {
        account.value = '2040101009';
        $('#password').value = '123456';
        $('#code').value = '8888';
        toast('已填入演示账号，点击登录即可');
      });

      // 四类演示角色：学生 / 教师 / 管理员 / 后勤，登录后进入各自权限的页面
      const roleBox = $('#demo-roles');
      if (roleBox) {
        Api.get('/auth/demo', false).then((all) => {
          // 每个角色最多展示 2 个演示账号，避免名册扩大后快捷登录区被塞满
          const seen = {};
          const ORDER = ['学生', '教师', '管理员', '后勤', '财务处'];
          const demolist = (all || []).filter((d) => {
            const k = d.role || '';
            seen[k] = (seen[k] || 0) + 1;
            return seen[k] <= 2;
          }).sort((a, b) => {
            const ra = ORDER.indexOf(a.role) < 0 ? 99 : ORDER.indexOf(a.role);
            const rb = ORDER.indexOf(b.role) < 0 ? 99 : ORDER.indexOf(b.role);
            return ra - rb;
          });
          roleBox.innerHTML = '<p class="demo-title">演示角色快捷登录</p>' +
            demolist.map((d) =>
              '<button type="button" class="demo-role" data-acc="' + esc(d.account) + '">' +
              '<b>' + esc(d.role) + '</b><span>' + esc(d.name) + ' · ' + esc(d.org || d.account) + '</span>' +
              '</button>').join('') +
            '<p class="tiny muted">更多名册账号可直接输入学号 / 工号登录，初始密码 123456</p>';
          $$('[data-acc]', roleBox).forEach((btn) => btn.addEventListener('click', async () => {
            btn.disabled = true;
            try {
              const result = await Api.post('/auth/login', { account: btn.dataset.acc, password: '123456' });
              App.login(result.user);
              toast('已以 ' + (result.user.role || '') + ' 身份登录');
            } catch (e) {
              toast(e.message);
              btn.disabled = false;
            }
          }));
        }).catch(() => { roleBox.innerHTML = ''; });
      }

      const reset = $('#reset-btn');
      reset && reset.addEventListener('click', () => {
        form.reset();
        toast('已重置输入内容');
      });

      const toRegister = $('#to-register');
      toRegister && toRegister.addEventListener('click', () => { state.mode = 'register'; App.refresh(); });
      const toReset = $('#to-reset');
      toReset && toReset.addEventListener('click', () => { state.mode = 'reset'; App.refresh(); });
      const toLogin = $('#to-login') || $('#to-login-2');
      const toLogin2 = $('#to-login-2');
      const backLogin = () => { state.mode = 'login'; App.refresh(); };
      if (toLogin) toLogin.addEventListener('click', backLogin);
      if (toLogin2) toLogin2.addEventListener('click', backLogin);

      const regRole = $('#reg-role');
      if (regRole) {
        const syncReg = () => {
          const role = regRole.value;
          const isStudent = role === '学生';
          const isStaff = role === '职工';
          $('#field-idcard').hidden = !isStudent;
          $('#field-jobno').hidden = isStudent;
          $('#field-college').hidden = isStaff;
          $('#field-major').hidden = !isStudent;
          $('#field-class').hidden = !isStudent;
          $('#field-dept').hidden = !isStaff;
          if (isStudent) {
            $('#reg-class').placeholder = '如：软件工程2401班';
          } else {
            $('#reg-class').value = '';
            $('#reg-class').placeholder = '选填';
          }
        };
        regRole.addEventListener('change', syncReg);
        syncReg();
      }

      // 注册时填好学号/工号后，从管理处预录名册自动带出身份信息
      const regNameBox = $('#reg-name');
      if (regNameBox) {
        let lastFilled = '';
        account.addEventListener('blur', async () => {
          if (state.mode !== 'register') return;
          const acc = account.value.trim();
          if (!acc || acc === lastFilled) return;
          try {
            const r = await Api.post('/auth/registerStatus', { account: acc });
            if (r.status !== '已预录') {
              if (r.status === '已开通' || r.status === '已通过') toast('该学号/工号已开通账号，可直接登录');
              lastFilled = acc;
              return;
            }
            lastFilled = acc;
            const fill = (sel, val) => {
              const el = $(sel);
              if (el && !el.value.trim() && val) el.value = val;
            };
            fill('#reg-name', r.name);
            fill('#reg-college', r.college);
            fill('#reg-major', r.major);
            fill('#reg-class', r.className);
            fill('#reg-dept', r.org);
            if (r.jobNo) fill('#reg-jobno', r.jobNo);
            if (r.role && $('#reg-role')) {
              $('#reg-role').value = r.role;
              $('#reg-role').dispatchEvent(new Event('change'));
            }
            toast('已从管理处名册带出「' + (r.name || acc) + '」的信息', 2200);
          } catch (e) { /* 不在名册里就按普通注册流程走 */ }
        });
      }

      const toProgress = $('#to-progress');
      toProgress && toProgress.addEventListener('click', () => {
        modal({
          title: '注册进度查询',
          body:
            '<div class="field" style="padding:0"><label>学号 / 工号</label>' +
            '<div class="prog-row"><input class="input" id="prog-acc" placeholder="提交注册申请时填写的学号 / 工号" value="' + esc(account.value.trim()) + '">' +
            '<button class="btn" type="button" id="prog-go">查询</button></div></div>' +
            '<div id="prog-result" class="prog-result">输入学号 / 工号后点击查询，可查看管理处审核状态与意见。</div>',
          actions: [{ label: '关闭', value: 'close', ghost: true }],
          onMount(box) {
            const btn = box.querySelector('#prog-go');
            btn.addEventListener('click', async () => {
              const acc = (box.querySelector('#prog-acc').value || '').trim();
              const out = box.querySelector('#prog-result');
              if (!acc) { out.textContent = '请先填写学号 / 工号'; return; }
              btn.disabled = true;
              out.textContent = '查询中…';
              try {
                const r = await Api.post('/auth/registerStatus', { account: acc });
                const okState = r.status === '已通过' || r.status === '已开通';
                const cls = okState ? 'ok' : r.status === '已驳回' ? 'bad' : 'wait';
                out.innerHTML =
                  '<div class="prog-line"><b>' + esc(r.name || acc) + '</b> · ' + esc(r.role || '') + '</div>' +
                  '<div class="prog-status ' + cls + '">' + esc(r.status || '待审批') + '</div>' +
                  (r.time ? '<div class="prog-line">' + (r.status === '已预录' ? '录入时间：' : '提交时间：') + esc(r.time) + '</div>' : '') +
                  (r.approver ? '<div class="prog-line">审核人：' + esc(r.approver) + '</div>' : '') +
                  (r.reply ? '<div class="prog-line">审核意见：' + esc(r.reply) + '</div>' : '') +
                  (r.status === '已开通'
                    ? '<div class="prog-tip">账号已开通，请返回登录页使用该学号 / 工号登录</div>'
                    : r.status === '已通过'
                      ? '<div class="prog-tip">账号已开通，请返回登录页使用该学号 / 工号登录</div>'
                      : r.status === '已预录'
                        ? '<div class="prog-tip">管理处已发放该号，回到注册页填写身份信息提交申请即可开通</div>'
                        : r.status === '待审批'
                          ? '<div class="prog-tip">管理处正在审核，通常 1 个工作日内处理完毕</div>'
                          : '<div class="prog-tip">如信息有误，请修改后重新提交注册申请</div>');
              } catch (e) {
                out.innerHTML = '<div class="prog-tip bad">' + esc(e.message) + '</div>';
              } finally {
                btn.disabled = false;
              }
            });
          }
        });
      });

      // 身份证号：只保留数字与 X，固定 18 位
      const idCardInput = $('#reg-idcard');
      if (idCardInput) {
        idCardInput.addEventListener('input', () => {
          const clean = idCardInput.value.replace(/[^0-9Xx]/g, '').toUpperCase().slice(0, 18);
          if (clean !== idCardInput.value) idCardInput.value = clean;
        });
      }

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submit = form.querySelector('button[type="submit"]');
        const original = submit.textContent;
        const data = {
          account: account.value.trim(),
          password: ($('#password') && $('#password').value) || '',
          code: $('#code').value.trim()
        };
        if (!data.account) { toast('请输入学号 / 工号'); account.focus(); return; }
        submit.disabled = true;
        submit.textContent = '处理中…';
        try {
          if (state.mode === 'login') {
            const result = await Api.post('/auth/login', data);
            App.login(result.user);
            toast('登录成功，欢迎回来');
          } else if (state.mode === 'register') {
            const regBody = {
              account: data.account,
              password: data.password,
              role: ($('#reg-role') && $('#reg-role').value) || '学生',
              name: ($('#reg-name') && $('#reg-name').value.trim()) || '',
              idCard: ($('#reg-idcard') && $('#reg-idcard').value.trim()) || '',
              jobNo: ($('#reg-jobno') && $('#reg-jobno').value.trim()) || '',
              college: ($('#reg-college') && $('#reg-college').value.trim()) || '',
              major: ($('#reg-major') && $('#reg-major').value.trim()) || '',
              className: ($('#reg-class') && $('#reg-class').value.trim()) || '',
              dept: ($('#reg-dept') && $('#reg-dept').value.trim()) || '',
              note: ($('#reg-note') && $('#reg-note').value.trim()) || '',
              phone: ($('#reg-phone') && $('#reg-phone').value.trim()) || '',
              email: ($('#reg-email') && $('#reg-email').value.trim()) || ''
            };
            if (!regBody.phone) { toast('请填写手机号，审核结果会通过短信通知'); $('#reg-phone').focus(); return; }
            if (regBody.role === '学生') {
              const idc = (regBody.idCard || '').replace(/[^0-9Xx]/g, '').toUpperCase();
              if (!idc) { toast('请填写 18 位身份证号'); $('#reg-idcard').focus(); return; }
              if (idc.length !== 18) { toast('身份证号需填写完整的 18 位（末位可为 X）'); $('#reg-idcard').focus(); return; }
              regBody.idCard = idc;
            }
            if (regBody.role === '学生' && !regBody.college) { toast('请填写所在学院'); $('#reg-college').focus(); return; }
            if (regBody.role === '学生' && !regBody.className) { toast('请填写班级'); $('#reg-class').focus(); return; }
            const r = await Api.post('/auth/register', regBody);
            toast((r && r.message) || '注册申请已提交，待管理处审核通过后可登录', 2600);
            state.mode = 'login';
            App.refresh();
          } else {
            const result = await Api.post('/auth/reset', data);
            toast(result.message || '已提交找回申请');
            state.mode = 'login';
            App.refresh();
          }
        } catch (err) {
          toast(err.message);
        } finally {
          submit.disabled = false;
          submit.textContent = original;
        }
      });
    }
  };
})();