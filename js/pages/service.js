/* 首页服务：缴费 / 签到 / 课程 / 校历 / 校园卡 / 图书 */
(function () {
  window.Pages = window.Pages || {};

  /* ------------------------------------------------------------------ 缴费 */
  let feeType = '学费';

  function feePayBody(rec, card) {
    if (card) {
      const bal = Number(card.balance || 0);
      const amt = Number(rec.amount || 0);
      return '<div class="pay-box">' +
        '<p class="pay-amount">¥ ' + amt.toFixed(2) + '</p>' +
        '<p class="small muted">' + esc(rec.item) + ' · 应缴日期 ' + esc(rec.deadline) + '</p>' +
        '<div class="kv-box" style="margin-top:10px">' +
        '<p><b>支付方式</b><span>校园卡 ' + esc(card.cardNo || '') + '</span></p>' +
        '<p><b>当前余额</b><span>¥ ' + bal.toFixed(2) + '</span></p>' +
        '<p><b>扣款后余额</b><span>¥ ' + (bal - amt).toFixed(2) + '</span></p>' +
        '<p><b>缴费项目</b><span>' + esc(rec.item) + '</span></p>' +
        '</div>' +
        '<p class="tiny muted" style="margin-top:8px">确认后从本人校园卡实时扣款，并写入校园卡消费流水、同步财务处；卡内余额不足会直接拦截。</p>' +
        '</div>';
    }
    return '<div class="pay-box">' +
      '<p class="pay-amount">¥ ' + Number(rec.amount).toFixed(2) + '</p>' +
      '<p class="small muted">' + esc(rec.item) + ' · 应缴日期 ' + esc(rec.deadline) + '</p>' +
      '<div class="qr-wrap">' + qrSvg('SHANHE-PAY-' + rec.id + '-' + rec.amount, 176) + '</div>' +
      '<p class="tiny muted" style="text-align:center">学校对公收款码 · 扫描后自动带出金额，无需手动输入</p>' +
      '<div class="kv-box" style="margin-top:10px">' +
      '<p><b>收款单位</b><span>山河大学（对公账户）</span></p>' +
      '<p><b>收款银行</b><span>中国工商银行广州分行营业部</span></p>' +
      '<p><b>账号</b><span>3602 0000 1234 5678 901</span></p>' +
      '<p><b>缴费项目</b><span>' + esc(rec.item) + '</span></p>' +
      '</div>' +
      '<p class="tiny muted" style="margin-top:8px">演示环境使用示意二维码，正式环境将替换为银行对公收款码。</p>' +
      '</div>';
  }

/* 账单制缴费：按学年推送；学生可本人缴费，教师职工只能查看本人记录，全校明细仅后台可见 */
  let feeYear = '';
  let feeMode = 'student'; // student=本人缴费 / admin=管理处代收可查全校 / staff=仅本人记录

  function feeBadge(st) {
    const s = st || '待缴';
    const kind = s === '已缴' ? 'paid' : (s === '已退费' ? 'wait' : 'unpaid');
    return '<span class="status ' + kind + '">' + esc(s) + '</span>';
  }

  function feeCard(r) {
    const paid = r.status === '已缴';
    const refunded = r.status === '已退费';
    return '<article class="fee-card">' +
      '<div class="top"><span class="amount">¥ ' + esc(Number(r.amount || 0).toFixed(2)) + '</span>' + feeBadge(r.status) + '</div>' +
      '<div class="small" style="margin-top:4px">' + esc(r.item) + '</div>' +
      '<div class="sub"><span>' + esc(r.type || '') + '</span><span>' + esc(r.year || '') + '</span>' +
      '<span>应缴 ' + esc(r.deadline || '') + '</span>' +
      (r.paidAt ? '<span>缴费 ' + esc(r.paidAt) + '</span><span>' + esc(r.channel || '') + '</span>' : '') + '</div>' +
      '<div class="sub"><span>' + esc(r.name || '') + ' · ' + esc(r.className || '—') + '</span>' +
      '<span class="tiny muted">' + esc(r.source || '') + (r.orderNo ? ' · ' + esc(r.orderNo) : '') + '</span></div>' +
      (paid
        ? '<div class="fee-ops"><span class="tiny muted">已缴费，可在财务处开具电子票据</span></div>'
        : refunded
          ? '<div class="fee-ops"><span class="tiny muted">已退费' + (r.refundAt ? '（' + esc(r.refundAt) + '）' : '') + '，无需再缴</span></div>'
          : feeMode === 'student'
            ? '<div class="fee-ops"><button class="btn btn-sm" type="button" data-pay="' + esc(r.id) + '">去缴费</button></div>'
            : feeMode === 'admin'
              ? '<div class="fee-ops"><button class="btn btn-sm btn-ghost" type="button" data-pay="' + esc(r.id) + '">代收</button></div>'
              : '<div class="fee-ops"><span class="tiny muted">待缴 · 由财务处代收或从工资代扣</span></div>') +
      '</article>';
  }

  function feeSummary(s) {
    s = s || {};
    return '<div class="ck-grid">' +
      '<div class="ck-cell"><b>¥ ' + esc(Number(s.total || 0).toFixed(2)) + '</b><span>应缴合计</span></div>' +
      '<div class="ck-cell"><b>¥ ' + esc(Number(s.paid || 0).toFixed(2)) + '</b><span>已缴金额</span></div>' +
      '<div class="ck-cell"><b>¥ ' + esc(Number(s.unpaid || 0).toFixed(2)) + '</b><span>待缴金额</span></div>' +
      '<div class="ck-cell"><b>' + esc(s.paidCount || 0) + '/' + esc((s.paidCount || 0) + (s.unpaidCount || 0)) + '</b><span>已缴笔数</span></div>' +
      '</div>';
  }

  window.Pages.fee = {
    title: '缴费',
    back: true,
    async render() {
      const role = (App.state.user && App.state.user.role) || App.state.profile.role || '学生';
      const isStudent = role === '学生';
      // 只有管理处 / 财务处 / 后勤能看全校账单与跨人查询，教师职工只保留本人记录
      const isStaff = role === '管理员' || role === '财务处' || role === '后勤';
      feeMode = isStaff ? 'admin' : (isStudent ? 'student' : 'staff');
      const bind = await Api.get('/feeBills/binding', false);
      const scope = isStaff ? 'all' : 'mine';
      const first = await Api.get('/feeBills?scope=' + scope, false);
      const years = first.years || [];
      if (!feeYear || years.indexOf(feeYear) < 0) feeYear = first.year || '';
      // 页面统一按「选定学年」取数，避免汇总写一学年、列表却是全部学年
      const data = await Api.get('/feeBills?scope=' + scope + '&year=' + encodeURIComponent(feeYear || ''), false);
      const bills = data.bills || [];
      const unpaid = bills.filter((b) => b.status !== '已缴' && b.status !== '已退费');
      const paid = bills.filter((b) => b.status === '已缴');
      const refunded = bills.filter((b) => b.status === '已退费');
      const edu = unpaid.filter((b) => (b.category || '教育类') === '教育类');
      const life = unpaid.filter((b) => (b.category || '教育类') === '生活类');
      const yearOpts = years.map((y) => '<option value="' + esc(y) + '"' + (y === feeYear ? ' selected' : '') + '>' + esc(y) + '学年</option>').join('');
      const bindCard = '<div class="fee-bind">' +
        '<span class="fb-avatar">' + esc((bind.account || '?').slice(-2)) + '</span>' +
        '<span class="fb-main"><b>' + esc(bind.name || App.state.profile.name || bind.account) + '<i class="fb-role">' + esc(bind.role || role) + '</i></b>' +
        '<em>身份证：' + esc(bind.idCardMasked || '未绑定') + '　' + esc(bind.className || '') + '</em>' +
        '<em>缴费范围：' + esc(bind.category || '') + '　本学年待缴 ' + esc(bind.yearUnpaid != null ? Number(bind.yearUnpaid).toFixed(2) : Number(bind.unpaid || 0).toFixed(2)) + ' 元' +
        (Math.abs(Number(bind.unpaid || 0) - Number(bind.yearUnpaid != null ? bind.yearUnpaid : bind.unpaid || 0)) > 0.005
          ? '　合计待缴 ' + esc(Number(bind.unpaid || 0).toFixed(2)) + ' 元（含 ' + esc((bind.unpaidYears || []).join('、')) + '）'
          : '　共 ' + esc(bind.unpaidCount || 0) + ' 笔待缴') + '</em></span>' +
        '<span class="fb-side ' + (bind.bound ? 'ok' : 'warn') + '">' + (bind.bound ? '身份已绑定' : '待补全身份证') + '</span>' +
        '</div>';

      return '' +
        '<div class="section" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
        '  <div><h2>' + (isStaff ? '全校缴费账单' : '我的缴费') + '</h2>' +
        '  <span class="small muted">' + (isStaff ? '按学年统计已缴与未缴，可按身份证号核对个人账单' : (isStudent ? '学费、学杂费等按学年自动推送，缴费后同步财务处' : '本人缴费记录仅自己可见；住宿费、网费等生活类费用由财务处推送或从工资代扣')) + '</span></div>' +
        '  <select class="input" id="fee-year" style="max-width:180px">' + yearOpts + '</select>' +
        '</div>' +
        '<div style="padding:0 12px">' + bindCard + '</div>' +
        '<div style="padding:0 12px">' + feeSummary(data.summary) + '</div>' +
        (isStaff
          ? '<div class="fee-query-box">' +
            '<div class="fee-query-head"><h2>身份证号查询</h2>' +
            '<span class="small muted">管理处 / 财务处 / 后勤专用：输入 18 位身份证号核对本人或他人账单</span></div>' +
            '<div class="fee-query-row">' +
            '  <input class="input" id="fee-idcard" maxlength="18" placeholder="请输入 18 位身份证号" value="' + esc(bind.idCard || '') + '">' +
            '  <button class="btn btn-sm" type="button" id="fee-query">查询</button>' +
            '  <button class="btn btn-sm btn-ghost" type="button" id="fee-mine">查我自己的账单</button>' +
            '</div>' +
            '<div id="fee-query-result"></div>' +
            '</div>'
          : '<p class="tiny muted" style="padding:0 12px 4px">' + (isStudent
            ? '仅展示本人账单，其他人的缴费记录不可查看；如需代查请到财务处。'
            : '缴费记录仅本人可见，全校缴费明细只在管理处 / 财务处后台展示。') + '</p>') +
        (edu.length
        ? '<div class="section"><h2>教育类待缴</h2><span class="small muted">' + edu.length + ' 笔 · 学费 / 学杂费 / 教材费等（仅学生）</span></div>' +
            '<div class="fee-list" style="padding:0 12px">' + edu.map(feeCard).join('') + '</div>'
          : '') +
        '<div class="section"><h2>生活类待缴</h2><span class="small muted">' + life.length + ' 笔 · 住宿费 / 网费 / 水费 / 电费等</span></div>' +
        '<div class="fee-list" style="padding:0 12px">' + (life.length ? life.map(feeCard).join('') : '<p class="empty">暂无生活类待缴项目</p>') + '</div>' +
        '<div class="section"><h2>缴费记录</h2><span class="small muted">' + paid.length + ' 笔已缴' + (refunded.length ? ' · ' + refunded.length + ' 笔已退费' : '') + '</span></div>' +
        '<div class="fee-list" style="padding:0 12px 20px">' + ((paid.length || refunded.length) ? paid.concat(refunded).map(feeCard).join('') : '<p class="empty">还没有缴费记录</p>') + '</div>';
    },

    mounted() {
      const yearSel = $('#fee-year');
      if (yearSel) {
        yearSel.addEventListener('change', () => {
          feeYear = yearSel.value;
          App.refresh();
        });
      }
      const q = $('#fee-query');
      const mineBtn = $('#fee-mine');
      if (mineBtn) {
        mineBtn.addEventListener('click', async () => {
          const bind = await Api.get('/feeBills/binding', false);
          if (!bind.idCard) { toast('还没有绑定身份证，请联系管理处补全名册'); return; }
          const input = $('#fee-idcard');
          if (input) input.value = bind.idCard;
          if (q) q.click();
        });
      }
      if (q) {
        q.addEventListener('click', async () => {
          const id = ($('#fee-idcard') || {}).value || '';
          const clean = id.replace(/[^0-9Xx]/g, '').toUpperCase();
          const box = $('#fee-query-result');
          if (clean.length !== 18) {
            toast('请输入完整的 18 位身份证号');
            return;
          }
          q.disabled = true;
          try {
            // 身份证查询跨学年统计：新生入学、往年欠费都能一次看全
            const r = await Api.get('/feeBills?scope=query&idCard=' + encodeURIComponent(clean), false);
            const p = r.person;
            if (!p) {
              box.innerHTML = '<p class="empty">未在预录名册中找到该身份证号，请联系管理处先预入学生信息（预入后自动推送学费、学杂费）</p>';
              return;
            }
            const bills = r.bills || [];
            const s = r.summary || {};
            box.innerHTML = '<div class="ck-card" style="margin-bottom:10px">' +
              '<div class="who"><b>' + esc(p.name) + '</b><span>' + esc(p.account) + ' · ' + esc(p.className || '—') + ' · ' + esc(p.status || '') + '</span></div>' +
              '<span class="ck-badge ' + (s.unpaid > 0 ? 'warn' : 'ok') + '">' + (s.unpaid > 0 ? '待缴 ¥' + Number(s.unpaid).toFixed(2) : '已缴清') + '</span>' +
              '</div>' +
              (bills.length
                ? bills.map((b) => '<article class="fee-card"><div class="top"><span class="amount">¥ ' + esc(Number(b.amount).toFixed(2)) + '</span>' + feeBadge(b.status) + '</div>' +
                  '<div class="small">' + esc(b.item) + '</div><div class="sub"><span>' + esc(b.year) + '</span><span>应缴 ' + esc(b.deadline) + '</span>' +
                  (b.paidAt ? '<span>缴费 ' + esc(b.paidAt) + '</span>' : '') + '</div></article>').join('')
                : '<p class="empty">该生暂无待缴项目（已按全部学年核对）</p>');
          } catch (e) {
            toast(e.message);
          } finally {
            q.disabled = false;
          }
        });
      }

      $$('[data-pay]').forEach((btn) => btn.addEventListener('click', async () => {
        const id = btn.dataset.pay;
        const data = await Api.get('/feeBills?scope=' + (App.state.user && (App.state.user.role === '管理员' || App.state.user.role === '财务处') ? 'all' : 'mine'), false);
        const rec = (data.bills || []).filter((r) => r.id === id)[0];
        if (!rec) { toast('账单不存在或已刷新，请重新进入'); return; }
        const me = (App.state.user && App.state.user.account) || '';
        const isOwner = !!me && me === rec.account;
        const staffSide = ['管理员', '财务处', '后勤'].indexOf((App.state.user || {}).role) >= 0;
        // 校园卡只能给自己刷：先取本人卡余额与状态，余额不足或卡片异常时不允许选卡
        let card = null;
        if (isOwner) {
          try {
            const nfc = await Api.get('/nfc?account=' + encodeURIComponent(me), false);
            card = nfc.card || (nfc.balance != null ? nfc : (nfc.data || null));
          } catch (e) { card = null; }
        }
        const bal = card ? Number(card.balance || 0) : 0;
        const cardOk = !!card && (card.status || '正常') === '正常' && bal >= Number(rec.amount || 0);
        const channels = (isOwner && card ? ['校园卡'] : []).concat(['对公转账', '微信支付', '支付宝']);
        let channel = cardOk ? '校园卡' : channels[0];
        const channelBox = '<div class="amt-grid" id="pay-channel">' + channels.map((c) => {
          const off = c === '校园卡' && !cardOk;
          return '<button type="button" class="amt-btn' + (c === channel && !off ? ' on' : '') + (off ? ' off' : '') +
            '" data-ch="' + esc(c) + '"' + (off ? ' disabled' : '') + '>' + esc(c) + '</button>';
        }).join('') + '</div>' +
          (card
            ? '<p class="tiny muted" style="margin:6px 0 0">校园卡（' + esc(card.cardNo || '') + '）余额 ¥ ' + bal.toFixed(2) +
              (cardOk ? '，可刷本笔 ¥ ' + Number(rec.amount || 0).toFixed(2)
                : (bal < Number(rec.amount || 0) ? '，余额不足以支付本笔 ¥ ' + Number(rec.amount || 0).toFixed(2) + '，请先充值' : '，卡片状态 ' + esc(card.status || ''))) +
              '</p>'
            : (isOwner ? '' : '<p class="tiny muted" style="margin:6px 0 0">不是本人账单，只能由财务处对公转账或线上支付，校园卡不可代刷</p>'));
        const ok = await modal({
          title: '缴费',
          body: channelBox + feePayBody(rec, channel === '校园卡' ? card : null),
          actions: [
            { label: '稍后缴费', value: null, ghost: true },
            { label: '已完成缴费', value: 'done' }
          ],
          onMount(box) {
            const grid = box.querySelector('#pay-channel');
            $$('[data-ch]', grid).forEach((b) => b.addEventListener('click', () => {
              if (b.disabled) return;
              channel = b.dataset.ch;
              $$('[data-ch]', grid).forEach((x) => x.classList.toggle('on', x === b));
              // 选校园卡就展示扣款明细，选转账才展示对公收款码
              const holder = box.querySelector('.pay-box');
              if (holder) holder.innerHTML = feePayBody(rec, channel === '校园卡' ? card : null).replace(/^<div class="pay-box">|<\/div>$/g, '');
            }));
          }
        });
        if (ok !== 'done') return;
        if (channel === '校园卡' && !cardOk) { toast('校园卡余额不足或状态异常，请先充值后再缴'); return; }
        try {
          await Api.post('/feeBills/' + rec.id + '/pay', { channel });
          toast(channel === '校园卡'
            ? '缴费成功，已从校园卡扣除 ¥ ' + Number(rec.amount || 0).toFixed(2) + '，余额 ¥ ' + Math.max(0, bal - Number(rec.amount || 0)).toFixed(2)
            : '缴费成功，已同步财务处');
          App.refresh();
        } catch (e) {
          toast(e.message);
        }
      }));
    }
  };

  /* ------------------------------------------------------------------ 签到 / 考勤 */
  // 学生 = 上课签到（任课教师发起）；教师 / 职工 / 后勤 / 财务 / 管理员 = 上下班打卡
  function ckKind(status) {
    if (status === '正常' || status === '出勤') return 'ok';
    if (status === '迟到' || status === '早退' || status === '请假' || status === '未签到') return 'warn';
    if (status === '缺勤') return 'bad';
    return 'info';
  }

  function ckBadge(text) {
    return '<span class="ck-badge ' + ckKind(text) + '">' + esc(text) + '</span>';
  }

  function ckStatCells(list) {
    return '<div class="ck-grid">' + list.map((c) =>
      '<div class="ck-cell"><b>' + esc(c[1]) + '</b><span>' + esc(c[0]) + '</span></div>').join('') + '</div>';
  }

  function ckPunchHtml(d) {
    const st = d.state || {};
    const inCls = st.in ? ('done' + (st.inStatus === '迟到' ? ' late' : '')) : '';
    const outCls = st.out ? ('done' + (st.outStatus === '早退' ? ' late' : '')) : '';
    return '<div class="ck-punch">' +
      '<button type="button" class="' + inCls + '" data-punch="上班">' +
      (st.in ? '已上班打卡' : '上班打卡') +
      '<small>' + (st.in ? esc(st.in) + ' · ' + esc(st.inStatus) : '08:30 前打卡为正常') + '</small></button>' +
      '<button type="button" class="' + outCls + '" data-punch="下班">' +
      (st.out ? '已下班打卡' : '下班打卡') +
      '<small>' + (st.out ? esc(st.out) + ' · ' + esc(st.outStatus) : '17:30 前打卡记为早退') + '</small></button>' +
      '</div>';
  }

  function ckRecordList(records, isStudent) {
    if (!records.length) return '<p class="ck-empty">本月还没有' + (isStudent ? '签到' : '打卡') + '记录</p>';
    return records.map((r) => {
      const title = isStudent
        ? (r.courseName || '课堂签到')
        : (r.type || '打卡');
      const sub = isStudent
        ? [r.teacher, r.classroom, r.period].filter(Boolean).join(' · ')
        : [r.type, r.source || '手机打卡'].filter(Boolean).join(' · ');
      return '<div class="ck-row"><div class="who"><b>' + esc(title) + '</b>' +
        '<span>' + esc(sub) + '</span></div>' +
        '<span class="small muted">' + esc(r.date ? String(r.date).slice(5) : '') + ' ' + esc(r.time || '') + '</span>' +
        ckBadge(r.status || '正常') + '</div>';
    }).join('');
  }

  window.Pages.checkin = {
    title: '签到',
    back: true,
    async render() {
      const d = await Api.get('/checkin');
      const isStudent = d.role === '学生';
      const isAdmin = d.role === '管理员' || (d.staffToday && Object.keys(d.staffToday).length > 0);
      const stats = d.stats || {};
      const tasks = d.tasks || [];
      const today = (d.day || '').replace(/-/g, '.');
      let html = '';

      if (isStudent) {
        const openTasks = tasks.filter((t) => t.status === '进行中');
        const pastTasks = tasks.filter((t) => t.status !== '进行中').slice(0, 8);
        const taskCards = openTasks.length
          ? openTasks.map((t) => {
            const signed = !!t.signedByMe;
            return '<div class="ck-task"><div class="main"><h4>' + esc(t.courseName) + ' ' +
              ckBadge(signed ? '已签到' : '待签到') + '</h4>' +
              '<p>' + esc(t.teacher || '') + ' · ' + esc(t.classroom || '') + ' · ' + esc(t.period || '') + '</p>' +
              '<p class="tiny muted">签到时段 ' + esc(t.startTime) + '–' + esc(t.endTime) + ' · ' + esc(t.className) + '</p></div>' +
              '<button class="btn" type="button" data-sign="' + esc(t.id) + '"' + (signed ? ' disabled' : '') + '>' +
              (signed ? '已签到' : '立即签到') + '</button></div>';
          }).join('')
          : '<p class="ck-empty">今天任课教师还没有发起课堂签到</p>';

        html += '<div class="ck-hero"><div><p class="tiny">' + esc(today) + ' · ' + esc(d.className || d.org || '') + '</p>' +
          '<h2>上课签到</h2><p class="tiny">任课教师发起后，在本节课内完成签到</p></div>' +
          '<div class="ck-num"><b>' + esc(stats.classSign || 0) + '</b><span>本月签到</span></div></div>';
        html += '<div class="ck-sec"><h3>今日课程签到</h3>' + taskCards + '</div>';
        html += '<div class="ck-sec"><h3>本月出勤</h3>' + ckStatCells([
          ['签到次数', stats.classSign || 0],
          ['迟到', stats.late || 0],
          ['缺签', stats.missing || 0],
          ['出勤天数', stats.monthDays || 0]
        ]) + '</div>';
        if (pastTasks.length) {
          html += '<div class="ck-sec"><h3>近期签到任务</h3>' + pastTasks.map((t) =>
            '<div class="ck-row"><div class="who"><b>' + esc(t.courseName) + '</b>' +
            '<span>' + esc(t.date) + ' · ' + esc(t.period || '') + '</span></div>' +
            ckBadge(t.signedByMe ? '已签到' : '缺勤') + '</div>').join('') + '</div>';
        }
        html += '<div class="ck-sec"><h3>签到记录</h3>' + ckRecordList(d.records || [], true) + '</div>';
        return html;
      }

      // 教师 / 职工 / 管理员：上下班打卡
      const heroCls = d.role === '教师' ? 'staff' : 'admin';
      const heroRight = isAdmin
        ? '<div class="ck-num"><b>' + esc((d.staffToday || {}).onDuty || 0) + '</b><span>今日在岗</span></div>'
        : '<div class="ck-num"><b>' + esc(d.clock || '') + '</b><span>当前时间</span></div>';
      html += '<div class="ck-hero ' + heroCls + '"><div><p class="tiny">' + esc(today) + ' · ' + esc(d.org || '') + '</p>' +
        '<h2>' + (d.role === '教师' ? '教职工考勤' : '上下班打卡') + '</h2>' +
        '<p class="tiny">' + esc(d.name) + ' · ' + esc(d.role) + ' · 上班 08:30 / 下班 17:30</p></div>' + heroRight + '</div>';
      html += ckPunchHtml(d);

      if (d.role === '教师') {
        const courses = await Api.get('/courses');
        const mine = courses.filter((c) => c.teacher === d.name);
        const opts = mine.length
          ? mine.map((c) => '<option value="' + esc(c.name) + '" data-class="' + esc(c.className || '') + '">' +
            esc(c.name) + ' · ' + esc(c.className || '') + '</option>').join('')
          : '<option value="">本学期暂无排课</option>';
        const classOpts = (d.classes || []).map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
        html += '<div class="ck-sec"><h3>发起课堂签到<span class="tiny muted">学生端即时可见</span></h3>' +
          '<div class="ck-form">' +
          '<div class="field"><label>课程</label><select class="input" id="ck-course">' + opts + '</select></div>' +
          '<div class="field"><label>班级</label><select class="input" id="ck-class">' + classOpts + '</select></div>' +
          '<div class="field"><label>教室</label><input class="input" id="ck-room" value="6#308"></div>' +
          '<div class="field"><label>节次</label><select class="input" id="ck-period">' +
          ['第 1-2 节', '第 3-4 节', '第 5-6 节', '第 7-8 节', '第 9-10 节'].map((p) => '<option>' + p + '</option>').join('') +
          '</select></div>' +
          '<div class="field"><label>签到时长</label><select class="input" id="ck-min">' +
          [5, 10, 15, 20, 30].map((m) => '<option value="' + m + '"' + (m === 10 ? ' selected' : '') + '>' + m + ' 分钟</option>').join('') +
          '</select></div>' +
          '<div class="form-actions" style="padding:10px 0 0"><button class="btn" type="button" id="ck-create">发布签到</button></div>' +
          '</div></div>';

        html += '<div class="ck-sec"><h3>我发起的签到<span class="tiny muted">点击查看到课明细</span></h3>';
        if (!tasks.length) {
          html += '<p class="ck-empty">还没有发起过课堂签到</p>';
        } else {
          html += tasks.slice(0, 10).map((t) => {
            const signedCount = t.signedCount || 0;
            return '<a class="ck-task" href="#/checkinTask/' + esc(t.id) + '"><div class="main">' +
              '<h4>' + esc(t.courseName) + ' ' + ckBadge(t.status) + '</h4>' +
              '<p>' + esc(t.date) + ' ' + esc(t.startTime) + '–' + esc(t.endTime) + ' · ' + esc(t.className) + ' · ' + esc(t.period || '') + '</p>' +
              '</div><div style="text-align:right"><b>' + signedCount + '</b><span class="tiny muted"> 人已签</span>' +
              '<div class="tiny muted">查看明细 ›</div></div></a>';
          }).join('');
        }
        html += '</div>';
      }

      if (isAdmin) {
        html += '<div class="ck-sec"><h3>今日人员在岗</h3>' + ckStatCells([
          ['在岗打卡', (d.staffToday || {}).onDuty || 0],
          ['迟到', (d.staffToday || {}).late || 0],
          ['今日缺勤', 0],
          ['本月应出勤', stats.workdays || 0]
        ]) + '<div class="form-actions" style="padding:10px 0 0">' +
          '<button class="btn" type="button" id="ck-goto-att">考勤统计</button>' +
          '<button class="btn btn-ghost" type="button" id="ck-goto-pay">薪资核算</button></div></div>';
      }

      html += '<div class="ck-sec"><h3>本月考勤</h3>' + ckStatCells([
        ['出勤天数', stats.monthDays || 0],
        ['应出勤', stats.workdays || 0],
        ['迟到', stats.late || 0],
        ['早退', stats.early || 0]
      ]) + '</div>';
      html += '<div class="ck-sec"><h3>打卡记录</h3>' + ckRecordList(d.records || [], false) + '</div>';
      return html;
    },

    mounted() {
      $$('[data-punch]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            const r = await Api.post('/checkin', { type: btn.dataset.punch });
            toast(r.message || (btn.dataset.punch + '打卡成功'));
            App.refresh();
          } catch (e) {
            btn.disabled = false;
            toast(e.message);
          }
        });
      });

      $$('[data-sign]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          btn.textContent = '签到中…';
          try {
            await Api.post('/checkin', { taskId: btn.dataset.sign });
            toast('签到成功');
            App.refresh();
          } catch (e) {
            btn.disabled = false;
            btn.textContent = '立即签到';
            toast(e.message);
          }
        });
      });

      const course = $('#ck-course');
      if (course) {
        course.addEventListener('change', () => {
          const opt = course.options[course.selectedIndex];
          const cls = opt && opt.dataset.class;
          const sel = $('#ck-class');
          if (cls && sel) sel.value = cls;
        });
      }
      const create = $('#ck-create');
      if (create) {
        create.addEventListener('click', async () => {
          const courseName = ($('#ck-course') || {}).value || '';
          const className = ($('#ck-class') || {}).value || '';
          if (!courseName || !className) { toast('请选择课程与班级'); return; }
          create.disabled = true;
          try {
            await Api.post('/checkinTasks', {
              courseName: courseName,
              className: className,
              classroom: ($('#ck-room') || {}).value || '',
              period: ($('#ck-period') || {}).value || '',
              minutes: Number(($('#ck-min') || {}).value || 10)
            });
            toast('签到已发布，学生可开始签到');
            App.refresh();
          } catch (e) {
            create.disabled = false;
            toast(e.message);
          }
        });
      }

      const toAtt = $('#ck-goto-att');
      if (toAtt) {
        toAtt.addEventListener('click', () => {
          sessionStorage.setItem('adminTab', 'govAttendance');
          location.hash = '#/admin';
        });
      }
      const toPay = $('#ck-goto-pay');
      if (toPay) {
        toPay.addEventListener('click', () => {
          sessionStorage.setItem('adminTab', 'govPayroll');
          location.hash = '#/admin';
        });
      }
    }
  };

  /* 课堂签到明细：教师查看名册、手动标记、随机点名、结束签到 */
  window.Pages.checkinTask = {
    title: '签到明细',
    back: true,
    parent: '/checkin',
    async render(params) {
      let t;
      try {
        t = await Api.get('/checkinTasks/' + params.id);
      } catch (e) {
        return '<p class="empty">签到任务不存在或已删除</p>';
      }
      const rows = t.rows || [];
      const teacher = t.teacherAccount === (App.state.user || {}).account;
      return '' +
        '<div class="ck-hero"><div><p class="tiny">' + esc(t.date) + ' · ' + esc(t.startTime) + '–' + esc(t.endTime) + '</p>' +
        '<h2>' + esc(t.courseName) + '</h2>' +
        '<p class="tiny">' + esc(t.className) + ' · ' + esc(t.classroom || '') + ' · ' + esc(t.period || '') + '</p></div>' +
        '<div class="ck-num"><b>' + (t.onCount || 0) + '/' + (t.rosterCount || 0) + '</b><span>已到课</span></div></div>' +
        '<div class="ck-total">' +
        '<span>名册 ' + (t.rosterCount || 0) + ' 人</span>' +
        '<span>出勤 ' + (t.onCount || 0) + '</span>' +
        '<span>迟到 ' + (t.lateCount || 0) + '</span>' +
        '<span>请假 ' + (t.leaveCount || 0) + '</span>' +
        '<span>缺勤 ' + (t.absentCount || 0) + '</span>' +
        '<span>' + ckBadge(t.status) + '</span>' +
        '</div>' +
        '<div class="form-actions" style="padding:0 14px 12px">' +
        '<button class="btn" type="button" id="ct-rollcall">随机点名提问</button>' +
        (t.status === '进行中' ? '<button class="btn btn-ghost" type="button" id="ct-close">结束签到</button>' : '') +
        '</div>' +
        '<div class="ck-sec"><h3>学生签到名单</h3>' +
        (rows.length ? rows.map((r) =>
          '<div class="ck-row"><div class="who"><b>' + esc(r.name) + '</b>' +
          '<span>' + esc(r.account) + ' · ' + esc(r.className || '') + '</span></div>' +
          (r.time && r.time !== '教师标记' ? '<span class="tiny muted">' + esc(r.time) + '</span>' : '') +
          ckBadge(r.status) +
          (teacher ? '<select data-mark="' + esc(r.account) + '">' +
            ['出勤', '迟到', '请假', '缺勤'].map((s) => '<option' + (s === r.status ? ' selected' : '') + '>' + s + '</option>').join('') +
            '</select>' : '') +
          '</div>').join('') : '<p class="ck-empty">该班级名册为空，请先在人员录入中补全学生</p>') +
        '</div>';
    },

    mounted() {
      const id = (location.hash || '').split('/')[2];
      const close = $('#ct-close');
      if (close) {
        close.addEventListener('click', async () => {
          close.disabled = true;
          try {
            await Api.post('/checkinTasks/' + id + '/close', {});
            toast('签到已结束，未签到学生记为缺勤');
            App.refresh();
          } catch (e) {
            close.disabled = false;
            toast(e.message);
          }
        });
      }

      $$('[data-mark]').forEach((sel) => {
        sel.addEventListener('change', async () => {
          try {
            await Api.post('/checkinTasks/' + id + '/mark', {
              studentAccount: sel.dataset.mark,
              status: sel.value
            });
            toast('已标记为' + sel.value);
            App.refresh();
          } catch (e) {
            toast(e.message);
          }
        });
      });

      const rc = $('#ct-rollcall');
      if (rc) {
        rc.addEventListener('click', async () => {
          let question = '请回答本节课的核心问题';
          const go = await modal({
            title: '随机点名提问',
            body: '<div class="field" style="padding:0"><label>提问内容</label>' +
              '<input class="input" id="rc-input" value="' + esc(question) + '"></div>' +
              '<p class="tiny muted" style="margin-top:8px">优先从未被点过且已签到的学生中随机抽取</p>',
            actions: [{ label: '取消', value: 0, ghost: true }, { label: '开始点名', value: 1 }],
            onMount(box) {
              const input = box.querySelector('#rc-input');
              input.addEventListener('input', () => { question = input.value; });
            }
          });
          if (!go) return;
          try {
            const r = await Api.post('/checkinTasks/' + id + '/rollcall', { question: question });
            await modal({
              title: '点名结果',
              body: '<p class="tiny muted" style="text-align:center">请以下同学回答问题</p>' +
                '<h2 class="rc-name">' + esc(r.student.name) + '</h2>' +
                '<p class="tiny muted" style="text-align:center">' + esc(r.student.account) + ' · ' + esc(r.student.className || '') + '</p>' +
                '<div class="rc-q">' + esc(question) + '</div>',
              actions: [{ label: '知道了', value: 1 }]
            });
          } catch (e) {
            toast(e.message);
          }
        });
      }
    }
  };

  /* ------------------------------------------------------------------ 课程表 */
  window.Pages.course = {
    title: '课程',
    back: true,
    async render() {
      const me = App.state.user || {};
      const role = me.role || (App.state.profile && App.state.profile.role) || '学生';
      const myAcc = me.account || (App.state.profile && App.state.profile.account) || '';
      const myName = me.name || (App.state.profile && App.state.profile.name) || '';

      if (role === '教师') {
        const all = await Api.get('/courses');
        const mine = all.filter((c) => (c.teacherAccount && c.teacherAccount === myAcc) || c.teacher === myName);
        const required = mine.filter((c) => (c.type || '必修') !== '选修');
        const electives = mine.filter((c) => c.type === '选修');
        const rows = required.map((c) => {
          const p = c.progress || {};
          const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
          return '<tr>' +
            '<td><b>' + esc(c.name) + '</b><br><span class="tiny muted">' + esc(c.code || '') + '</span></td>' +
            '<td>' + esc(c.className || '—') + '</td>' +
            '<td>' + esc(c.schedule || '待定') + '<br><span class="tiny muted">' + esc(c.room || '') + '</span></td>' +
            '<td class="num">' + (c.students || []).length + ' 人</td>' +
            '<td style="min-width:150px">' +
            '  <div class="tiny muted">' + esc(p.current || '尚未开课') + ' · ' + pct + '%</div>' +
            '  <div class="prog"><i style="width:' + pct + '%"></i></div>' +
            '</td>' +
            '</tr>';
        }).join('');
        const evCards = electives.map((c) => {
          const raw = c.students || [];
          const seen = {};
          const list = raw.filter((s) => {
            const key = String(s.name || s.account || s.id || '');
            if (seen[key]) return false;
            seen[key] = 1;
            return true;
          });
          const names = list.map((s, i) => {
            const acc = String(s.account || '');
            const nm = s.name || s.account || '';
            return '<span class="ev-name"><b>' + (i + 1) + '. ' + esc(nm) + '</b>' +
              '<i>' + esc(s.className || s.major || '') + '</i>' +
              (acc ? '<a class="ev-chat" href="#/chat/' + encodeURIComponent(acc) + '/' + encodeURIComponent(nm) + '">私聊</a>' : '') +
              '</span>';
          }).join('');
          return '<div class="ck-card" style="margin-bottom:10px"><div class="who"><b>' + esc(c.name) + '</b>' +
            '<span>' + esc(c.className || '公共选修') + ' · ' + esc(c.schedule || '时间待定') + ' · ' + esc(c.room || '') + '</span></div>' +
            '<span class="ck-badge ok">报名 ' + list.length + ' 人</span></div>' +
            (list.length ? '<div class="ev-list">' + names + '</div>' : '<p class="empty">还没有学生报名</p>');
        }).join('');
        const sched = await Api.get('/schedule');
        const pushes = (sched.pushes || []).slice(0, 3).map((p) =>
          '<div class="ck-row"><div class="who"><b>' + esc(p.className) + ' 课表</b><span>' + esc((p.courseNames || []).join('、')) +
          '</span></div><span class="tiny muted">' + esc(p.at) + '</span>' + ckBadge('已推送') + '</div>').join('');

        // 教师端也必须能进网课/直播：这里直接给出入口、我的网课与正在直播的课堂
        const online = await Api.get('/onlineCourses', false);
        const ocList = online.list || [];
        const liveNow = ocList.filter((c) => c.live && c.live.status === '直播中');
        const mineOc = ocList.filter((c) => c.isMine);
        const liveRows = (mineOc.length ? mineOc : liveNow).map((c) => {
          const on = c.live && c.live.status === '直播中';
          return '<div class="oc-live-row"><div class="who"><b>' + esc(c.name) + '</b>' +
            '<span>' + (on ? '● 直播中 · 在线 ' + (c.live.viewers || 0) + ' 人' : esc((c.live && c.live.status) || '未开播')) +
            ' · 学习 ' + (c.learners || 0) + ' 人</span></div>' +
            '<div class="fee-ops">' +
            '<a class="btn btn-sm' + (on ? '' : ' btn-ghost') + '" href="#/onlineLive/' + esc(c.id) + '">' + (on ? '进入我的直播间' : '直播课堂') + '</a>' +
            (on
              ? '<button class="btn btn-sm btn-ghost" type="button" data-live-end="' + esc(c.id) + '">结束直播</button>'
              : '<button class="btn btn-sm btn-ghost" type="button" data-live-start="' + esc(c.id) + '">开始直播</button>') +
            '</div></div>';
        }).join('');
        const onlineBlock = '<div class="section" style="margin-top:16px"><h2>我的网课与直播</h2>' +
          '<span class="small muted">' + ocList.length + ' 门网课 · 正在直播 ' + liveNow.length + ' 门 · 我讲授 ' + mineOc.length + ' 门</span></div>' +
          '<div class="fee-ops" style="margin-bottom:10px">' +
          '<a class="btn btn-sm" href="#/onlineCourse">进入网课模块</a>' +
          '<a class="btn btn-sm btn-ghost" href="#/onlineCourse">课程视频与学习名单</a></div>' +
          (liveRows || '<p class="empty">暂无我讲授的网课，可由教务处在后台发布后分配</p>');

        return '<div class="section"><h2>我安排的必修课</h2>' +
          '<span class="small muted">按班级标注上课时间与教学进度</span></div>' +
          (required.length
            ? '<table class="lib-table"><thead><tr><th>课程</th><th>授课班级</th><th>上课时间 / 教室</th><th class="num">学生</th><th>课程进度</th></tr></thead><tbody>' + rows + '</tbody></table>'
            : '<p class="empty">本学期暂无排课</p>') +
          '<div class="section" style="margin-top:16px"><h2>我负责的选修课</h2>' +
          '<span class="small muted">学生报名后实时汇总报名人数与名单</span></div>' +
          (electives.length ? evCards : '<p class="empty">本学期没有选修课</p>') +
          onlineBlock +
          '<div class="section" style="margin-top:16px"><h2>待授课表推送</h2>' +
          '<span class="small muted">教务处按班级推送后同步到这里</span></div>' +
          (pushes || '<p class="empty">还没有收到课表推送</p>') +
          '<div class="section" style="margin-top:16px"><a class="btn btn-sm" href="#/teaching">去教学工作台录入成绩</a></div>';
      }

      const data = await Api.get('/timetable');
      const sched = await Api.get('/schedule');
      const pushed = (sched.courses || []).map((c) =>
        '<div class="ck-row"><div class="who"><b>' + esc(c.name) + '</b>' +
        '<span>' + esc(c.teacher || '') + ' · ' + esc(c.schedule || '时间待定') + ' · ' + esc(c.room || '') + '</span></div>' +
        ckBadge('已排课') + '</div>').join('');
      const latest = sched.latest;
      const pushHtml = '<div class="ck-sec"><h3>本班课表推送' +
        '<span class="tiny muted">' + (latest ? '最近推送 ' + esc(latest.at) + ' · ' + esc(latest.by || '教务处') : '等待教务处推送') + '</span></h3>' +
        (pushed || '<p class="ck-empty">教务处还没有推送本班课表</p>') + '</div>';
      const short = [
        { name: '选修', icon: 'course', path: '#/electives' },
        { name: '网课', icon: 'book', path: '#/onlineCourse' },
        { name: '考证', icon: 'job', path: '#/certificate' },
        { name: '查询成绩', icon: 'profile', path: '#/score' }
      ];
      const quick = short.map((s) =>
        '<a href="' + s.path + '"><span class="sq">' + icon(s.icon) + '</span><span>' + s.name + '</span></a>').join('');

      const head = '<tr><th style="width:26px"></th><th style="width:16px"></th>' +
        data.days.map((d) => '<th>' + esc(d) + '</th>').join('') + '</tr>';

      let body = '';
      data.periods.forEach((period) => {
        period.rows.forEach((row, idx) => {
          body += '<tr>';
          if (idx === 0) {
            body += '<td class="period" rowspan="' + period.rows.length + '">' + esc(period.label) + '</td>';
          }
          body += '<td class="idx">' + row.index + '</td>';
          row.cells.forEach((cell) => {
            if (cell) {
              body += '<td class="cell has"><div class="cname">' + esc(cell.name) + '</div><div class="croom">' + esc(cell.room) + '</div></td>';
            } else {
              body += '<td class="cell"></td>';
            }
          });
          body += '</tr>';
        });
      });

      return '' +
        pushHtml +
        '<div class="course-head">' +
        '  <p class="course-subject">' + esc(data.title) + '</p>' +
        '  <div class="course-quick">' + quick + '</div>' +
        '  <p class="term-line">' + esc(data.term) + '</p>' +
        '</div>' +
        '<div style="padding:0 8px 16px;overflow-x:auto">' +
        '  <table class="timetable"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>' +
        '</div>';
    },

    mounted() {
      $$('[data-quick]').forEach((a) => a.addEventListener('click', () => {
        const map = { '选修': '#/electives', '网课': '#/onlineCourse', '考证': '#/certificate', '查询成绩': '#/score' };
        const target = map[a.dataset.quick];
        if (target) location.hash = target;
      }));

      // 教师课程页里的开播 / 下播
      $$('[data-live-start],[data-live-end]').forEach((btn) => btn.addEventListener('click', async () => {
        const id = btn.dataset.liveStart || btn.dataset.liveEnd;
        btn.disabled = true;
        try {
          const all = await Api.get('/onlineCourses', false);
          const c = (all.list || []).filter((x) => x.id === id)[0] || {};
          const r = await Api.post('/onlineCourses/' + id + '/live', {
            action: btn.dataset.liveStart ? 'start' : 'end',
            title: (c.live && c.live.title) || ((c.name || '直播课堂') + ' · 直播答疑')
          });
          toast(r.message || '操作成功');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));
    }
  };

  /* ------------------------------------------------------------------ 校历 */
  window.Pages.calendar = {
    title: '校历',
    back: true,
    async render() {
      const data = await Api.get('/calendar');
      const start = new Date(data.startDate + 'T00:00:00');
      const weeks = data.weeks || 20;
      const holidays = {};
      (data.holidays || []).forEach((h) => { holidays[h.date] = h.name; });

      const today = demoNow();
      const dayKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

      let rows = '';
      const mondays = [];
      for (let w = 0; w < weeks; w++) {
        mondays.push(new Date(start.getTime() + w * 7 * 86400000));
      }

      for (let w = 0; w < weeks; w++) {
        const monday = mondays[w];
        const month = monday.getMonth();
        const showMonth = w === 0 || mondays[w - 1].getMonth() !== month;

        let span = 1;
        if (showMonth) {
          while (w + span < weeks && mondays[w + span].getMonth() === month) span++;
        }

        rows += '<tr>';
        if (showMonth) {
          rows += '<td class="month" rowspan="' + span + '">' +
            '<span class="m-num">' + (month + 1) + '</span>月' +
            '<span class="m-year">' + monday.getFullYear() + '</span></td>';
        }
        rows += '<td class="week"><b>' + (w + 1) + '</b></td>';
        for (let d = 0; d < 7; d++) {
          const date = new Date(monday.getTime() + d * 86400000);
          const key = dayKey(date);
          const cls = ['day'];
          if (date.getMonth() !== month) cls.push('other');
          if (d >= 5) cls.push('weekend');
          if (key === dayKey(today)) cls.push('today');
          if (holidays[key]) cls.push('holiday');
          rows += '<td class="' + cls.join(' ') + '"' + (holidays[key] ? ' title="' + esc(holidays[key]) + '"' : '') + '>' +
            '<span class="d">' + date.getDate() + '</span>' +
            (holidays[key] ? '<span class="h">' + esc(holidays[key].slice(0, 2)) + '</span>' : '') +
            '</td>';
        }
        rows += '</tr>';
      }

      const notes = (data.notes || []).map((n) =>
        '<li class="cal-note"><span class="dot"></span><span>' + esc(n) + '</span></li>').join('');

      return '' +
        '<div class="cal-head">' +
        '  <p class="cal-week">' + esc(data.subtitle) + '</p>' +
        '  <p class="cal-term">' + esc(data.title) + '</p>' +
        '</div>' +
        '<div class="cal-legend">' +
        '  <span><i class="lg-today"></i>当天</span>' +
        '  <span><i class="lg-holiday"></i>节假日</span>' +
        '  <span><i class="lg-weekend"></i>周末</span>' +
        '</div>' +
        '<div class="cal-scroll">' +
        '  <table class="calendar">' +
        '    <thead><tr><th class="m">年 / 月</th><th class="w">周次</th>' +
        '    <th>一</th><th>二</th><th>三</th><th>四</th><th>五</th><th>六</th><th>日</th></tr></thead>' +
        '    <tbody>' + rows + '</tbody>' +
        '  </table>' +
        '</div>' +
        '<div class="section"><h2>教学安排</h2><span class="small muted">' + weeks + ' 个教学周</span></div>' +
        '<ul class="cal-notes">' + notes + '</ul>';
    }
  };

  /* ------------------------------------------------------------------ 校园卡 */
  const RECHARGE_AMOUNTS = [10, 20, 30, 50, 100, 150, 200];

  window.Pages.nfc = {
    title: 'NFC 校园卡',
    back: true,
    async render() {
      const card = await Api.get('/nfc');
      const lost = card.status === '挂失';
      const items = (card.records || []).map((r) =>
        '<div class="item">' +
        '  <span>' + esc(r.title) + '<br><span class="tiny muted">' + esc(r.time) + '</span></span>' +
        '  <span class="amt ' + (r.amount > 0 ? 'plus' : '') + '">' + (r.amount > 0 ? '+' : '') + Number(r.amount).toFixed(2) + '</span>' +
        '</div>').join('');

      return '' +
        '<section class="card-visual' + (lost ? ' is-lost' : '') + '">' +
        '  <p class="brand">SHANHE CAMPUS CARD</p>' +
        '  <p class="no">' + esc(card.cardNo) + '</p>' +
        '  <div class="row2">' +
        '    <span class="balance">¥ ' + Number(card.balance).toFixed(2) + '<small>可用余额</small></span>' +
        '    <span class="holder">' + esc(card.holder) + '</span>' +
        '  </div>' +
        '  <span class="card-status ' + (lost ? 'lost' : 'ok') + '">' + esc(card.status || '正常') + '</span>' +
        '</section>' +
        (lost
          ? '<p class="lost-tip">校园卡已挂失，消费与充值已暂停。如需恢复使用，请先补办新卡（工本费 20 元）。' +
            (card.lostTime ? '<br>挂失时间：' + esc(card.lostTime) : '') + '</p>'
          : '') +
        '<div class="card-actions two">' +
        '  <button type="button" data-act="recharge"' + (lost ? ' disabled' : '') + '>卡片充值</button>' +
        '  <button type="button" data-act="pay"' + (lost ? ' disabled' : '') + '>刷码消费</button>' +
        '</div>' +
        '<div class="card-actions ' + (lost ? 'two' : 'one') + '">' +
        (lost
          ? '<button type="button" data-act="reissue" class="btn-primary">补办新卡</button>' +
            '<button type="button" data-act="unlost">解除挂失</button>'
          : '<button type="button" data-act="lost" class="btn-danger">挂失</button>') +
        '</div>' +
        '<div class="section"><h2>交易明细</h2><span class="small muted">本月支出 ¥' + Number(card.monthCost).toFixed(2) + '</span></div>' +
        '<div class="ledger">' + (items || '<p class="empty">暂无交易记录</p>') + '</div>';
    },

    mounted() {
      $$('.card-actions button').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const act = btn.dataset.act;

          if (act === 'recharge') {
            let amount = 50;
            const body = '<p class="small muted">选择充值金额（10 - 200 元的整十金额）</p>' +
              '<div class="amt-grid" id="amt-grid">' + RECHARGE_AMOUNTS.map((a) =>
                '<button type="button" class="amt-btn' + (a === amount ? ' on' : '') + '" data-amt="' + a + '">' + a + ' 元</button>').join('') +
              '</div>' +
              '<div class="qr-wrap" id="qr-wrap">' + qrSvg('RECHARGE-50', 168) + '</div>' +
              '<p class="tiny muted" style="text-align:center" id="qr-label">扫码支付 50 元，支付成功后余额自动到账</p>';
            const done = await modal({
              title: '卡片充值',
              body: body,
              actions: [
                { label: '取消', value: null, ghost: true },
                { label: '已完成支付', value: 'pay' }
              ],
              onMount(box) {
                const grid = box.querySelector('#amt-grid');
                const wrap = box.querySelector('#qr-wrap');
                const label = box.querySelector('#qr-label');
                $$('[data-amt]', grid).forEach((b) => b.addEventListener('click', () => {
                  amount = Number(b.dataset.amt);
                  $$('[data-amt]', grid).forEach((x) => x.classList.toggle('on', x === b));
                  wrap.innerHTML = qrSvg('RECHARGE-' + amount, 168);
                  label.textContent = '扫码支付 ' + amount + ' 元，支付成功后余额自动到账';
                }));
              }
            });
            if (done !== 'pay') return;
            try {
              const card = await Api.post('/nfc/recharge', { amount: amount });
              toast('充值成功，当前余额 ¥' + Number(card.balance).toFixed(2));
              App.refresh();
            } catch (e) {
              toast(e.message);
            }
            return;
          }

          if (act === 'pay') {
            let amount = 12.5;
            const body = '<p class="small muted">选择消费场景，演示环境将从余额直接扣款</p>' +
              '<div class="amt-grid" id="amt-grid">' +
              [['第一食堂', 12.5], ['超市', 23], ['打印店', 6]].map(([n, a], i) =>
                '<button type="button" class="amt-btn' + (i === 0 ? ' on' : '') + '" data-amt="' + a + '" data-name="' + esc(n) + '">' +
                esc(n) + '<small>' + a + ' 元</small></button>').join('') +
              '</div>' +
              '<div class="qr-wrap">' + qrSvg('SHANHE-CONSUME', 168) + '</div>' +
              '<p class="tiny muted" style="text-align:center">向商家出示此付款码即可完成消费</p>';
            let place = '第一食堂';
            const ok = await modal({
              title: '刷码消费',
              body: body,
              actions: [
                { label: '取消', value: null, ghost: true },
                { label: '确认消费', value: 'pay' }
              ],
              onMount(box) {
                const grid = box.querySelector('#amt-grid');
                $$('[data-amt]', grid).forEach((b) => b.addEventListener('click', () => {
                  amount = Number(b.dataset.amt);
                  place = b.dataset.name;
                  $$('[data-amt]', grid).forEach((x) => x.classList.toggle('on', x === b));
                }));
              }
            });
            if (ok !== 'pay') return;
            try {
              const card = await Api.post('/nfc/pay', { amount: amount, title: place + ' · 消费' });
              toast('消费成功，余额 ¥' + Number(card.balance).toFixed(2));
              App.refresh();
            } catch (e) {
              toast(e.message);
            }
            return;
          }

          if (act === 'lost') {
            const ok = await dialog({
              title: '挂失校园卡',
              message: '挂失后原卡立即停用：不能消费、不能充值，余额将被冻结。补卡需到一卡通中心办理（工本费 20 元）。',
              confirm: '确认挂失'
            });
            if (!ok) return;
            try {
              await Api.post('/nfc/lost', {});
              toast('已挂失，消费与充值已暂停');
              App.refresh();
            } catch (e) {
              toast(e.message);
            }
            return;
          }

          if (act === 'unlost') {
            const ok = await dialog({ title: '解除挂失', message: '如果原卡找回，可以解除挂失并恢复使用。', confirm: '解除挂失' });
            if (!ok) return;
            try {
              await Api.post('/nfc/unlost', {});
              toast('已解除挂失，卡片恢复正常');
              App.refresh();
            } catch (e) {
              toast(e.message);
            }
            return;
          }

          if (act === 'reissue') {
            const ok = await dialog({
              title: '补办新卡',
              message: '将注销原卡并生成新卡号，余额自动转移到新卡，收取工本费 20 元。',
              confirm: '申请补办'
            });
            if (!ok) return;
            try {
              const card = await Api.post('/nfc/reissue', {});
              toast('补办成功，新卡号 ' + card.cardNo);
              App.refresh();
            } catch (e) {
              toast(e.message);
            }
          }
        });
      });
    }
  };

  /* 图书 */
  let bookQuery = '';
  let bookExpanded = false;

  window.Pages.book = {
    title: '图书',
    back: true,
    async render() {
      const books = (await Api.get('/books')).filter((b) => b.shelfStatus !== '已下架');
      const shelf = await Api.get('/bookshelf');
      const myShelf = shelf.filter((s) => s.account === (App.state.profile && App.state.profile.account));
      const borrowing = myShelf.filter((s) => s.status === '借阅中');
      const returned = myShelf.filter((s) => s.status === '已归还');
      const keyword = bookQuery.trim();
      const matched = keyword
        ? books.filter((b) => (b.title + b.author + b.intro).indexOf(keyword) >= 0)
        : books;
      const top3 = matched.slice(0, 3);
      const rest = bookExpanded ? matched : matched.slice(3, 7);

      const rank = top3.map((b, i) =>
        '<a class="rank-item" href="#/book/' + esc(b.id) + '">' +
        '  <span class="idx" style="width:100%">' +
        '    <span class="no">' + (i + 1) + '</span>' +
        '    <img class="cover" src="' + esc(b.cover) + '" alt="' + esc(b.title) + '" loading="lazy">' +
        '  </span>' +
        '  <p>' + esc(b.title) + '</p>' +
        '</a>').join('');

      const list = rest.map((b) =>
        '<a class="book-item" href="#/book/' + esc(b.id) + '">' +
        '  <img src="' + esc(b.cover) + '" alt="' + esc(b.title) + '" loading="lazy">' +
        '  <div>' +
        '    <h3>' + esc(b.title) + '</h3>' +
        '    <p>' + esc(b.intro) + '</p>' +
        '  </div>' +
        '</a>').join('');

      const shelfCards = borrowing.map((s) =>
        '<article class="shelf-card">' +
        '  <a class="sc-cover" href="#/book/' + esc(s.bookId) + '"><img src="' + esc(s.cover) + '" alt=""></a>' +
        '  <div class="sc-body">' +
        '    <h3>' + esc(s.title) + '</h3>' +
        '    <p class="small muted">' + esc(s.author) + '</p>' +
        '    <p class="small sc-time">借于 <span class="nw">' + esc(s.borrowTime) + '</span> · 应还 <span class="nw">' + esc(s.dueTime) + '</span></p>' +
        '  </div>' +
        '  <button class="btn btn-sm btn-ghost" type="button" data-return="' + esc(s.bookId) + '">归还</button>' +
        '</article>').join('');

      return '' +
        '<div class="search-bar">' +
        '  <input class="search-input" id="book-search" placeholder="请输入搜索书籍名，作者" value="' + esc(bookQuery) + '">' +
        '  <button class="search-btn" id="book-search-btn" type="button">搜索</button>' +
        '</div>' +
        '<div class="section"><h2>我的书架</h2><span class="small muted">借阅中 ' + borrowing.length + ' 本 · 已归还 ' + returned.length + ' 本</span></div>' +
        '<div class="shelf-list">' + (shelfCards || '<p class="empty">书架还空着，去阅读榜挑一本，点「立即借阅」就会出现在这里</p>') + '</div>' +
        '<div class="section"><h2>阅读榜</h2>' +
        '  <a class="more" href="javascript:;" id="book-more">' + (bookExpanded ? '收起' : '查看更多') + '</a>' +
        '</div>' +
        '<div class="rank-row">' + (rank || '<p class="empty">没有找到匹配的书籍</p>') + '</div>' +
        '<div>' + list + '</div>';
    },

    mounted() {
      const input = $('#book-search');
      const doSearch = () => {
        bookQuery = input.value;
        App.refresh();
      };
      $('#book-search-btn').addEventListener('click', doSearch);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });
      $('#book-more').addEventListener('click', () => {
        bookExpanded = !bookExpanded;
        App.refresh();
      });
      $$('[data-return]').forEach((btn) => btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          await Api.post('/books/' + btn.dataset.return + '/return', {});
          toast('已归还，感谢爱护图书');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));
    }
  };

  window.Pages.bookDetail = {
    title: '图书详情',
    back: true,
    parent: '/book',
    async render(params) {
      let b;
      let shelf = [];
      try {
        b = await Api.get('/books/' + params.id);
        shelf = await Api.get('/bookshelf');
      } catch (e) {
        return '<p class="empty">未找到该图书</p>';
      }
      const mine = shelf.filter((s) => s.bookId === b.id && s.account === (App.state.profile && App.state.profile.account));
      const borrowing = mine.filter((s) => s.status === '借阅中')[0];
      const action = borrowing
        ? '<button class="btn btn-lg btn-ghost" type="button" id="borrow-return">归还本书</button>'
        : '<button class="btn btn-lg" type="button" id="borrow">立即借阅</button>';
      return '' +
        '<div style="padding:16px 14px">' +
        '  <div style="display:flex;gap:16px">' +
        '    <img src="' + esc(b.cover) + '" alt="" style="width:104px;height:146px;object-fit:cover;border-radius:6px">' +
        '    <div style="flex:1;min-width:0">' +
        '      <h1 style="font-size:19px;font-weight:700">' + esc(b.title) + '</h1>' +
        '      <p class="small muted" style="margin-top:6px">' + esc(b.author) + '</p>' +
        '      <p style="margin-top:10px"><span class="tag">' + esc(b.tag) + '</span></p>' +
        '      <p class="small" style="margin-top:10px;color:#5b6d72">馆藏：' + esc(b.collect) + '<br>可借：' + esc(b.available) + ' 本 · 累计借阅 ' + esc(b.borrowCount || 0) + ' 次</p>' +
        '    </div>' +
        '  </div>' +
        '  <div class="section" style="padding-left:0"><h2>内容简介</h2></div>' +
        '  <p style="font-size:14px;line-height:1.85;color:#3f4f54">' + esc(b.intro) + '</p>' +
        '  <div style="margin-top:22px;display:flex;gap:10px">' +
        action +
        '    <a class="btn btn-lg btn-ghost" href="#/book">我的书架</a>' +
        '  </div>' +
        (borrowing ? '<p class="small muted" style="margin-top:10px">已借阅：' + esc(borrowing.borrowTime) + ' · 应还 ' + esc(borrowing.dueTime) + '</p>' : '') +
        '</div>';
    },

    mounted(params) {
      const borrow = $('#borrow');
      if (borrow) {
        borrow.addEventListener('click', async () => {
          borrow.disabled = true;
          try {
            await Api.post('/books/' + params.id + '/borrow', {
              borrower: (App.state.user && App.state.user.name) || '',
              account: (App.state.profile && App.state.profile.account) || ''
            });
            toast('借阅成功，已加入我的书架，30 天内归还');
            App.refresh();
          } catch (e) {
            toast(e.message);
            borrow.disabled = false;
          }
        });
      }
      const back = $('#borrow-return');
      if (back) {
        back.addEventListener('click', async () => {
          back.disabled = true;
          try {
            await Api.post('/books/' + params.id + '/return', {});
            toast('已归还，感谢爱护图书');
            App.refresh();
          } catch (e) {
            toast(e.message);
            back.disabled = false;
          }
        });
      }
    }
  };

  /* ------------------------------------------------------------------ 选修课报名 */
  window.Pages.electives = {
    title: '选修课',
    back: true,
    async render() {
      const courses = await Api.get('/courses?type=' + encodeURIComponent('选修'));
      const me = App.state.user || {};
      const myId = me.account || (App.state.profile && App.state.profile.account) || '';
      const myName = me.name || (App.state.profile && App.state.profile.name) || '';
      const role = me.role || (App.state.profile && App.state.profile.role) || '学生';

      if (role === '教师') {
        const mine = courses.filter((c) => (c.teacherAccount && c.teacherAccount === myId) || c.teacher === myName);
        if (!mine.length) {
          return '<p class="empty">你本学期暂未开设选修课，可在管理处教务排课中申请开课</p>';
        }
        const rows = mine.map((c) => {
          const p = c.progress || {};
          const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
          return '<article class="fee-card">' +
            '  <div class="top"><span class="amount">' + esc(c.name) + '</span>' +
            '  <span class="status paid">已开课</span></div>' +
            '  <div class="sub" style="margin-top:6px">' +
            '    <span>上课时间：' + esc(c.schedule || '待定') + '</span>' +
            '    <span>教室：' + esc(c.room || '待定') + '</span>' +
            '  </div>' +
            '  <div class="sub"><span>选课人数：' + (c.students || []).length + ' 人' +
            (c.capacity ? ' / 上限 ' + c.capacity : '') + '</span></div>' +
            '  <div class="sub"><span>当前进度：' + esc(p.current || '尚未开课') + '（' + pct + '%）</span></div>' +
            '  <div class="prog"><i style="width:' + pct + '%"></i></div>' +
            '</article>';
        }).join('');
        return '<div class="section"><h2>我开设的选修课</h2>' +
          '<span class="small muted">含上课时间、教室、选课人数与教学进度</span></div>' + rows;
      }

      const cards = courses.map((c) => {
        const students = c.students || [];
        const joined = students.some((s) => s.account === myId || s.id === myId || s.name === myName);
        const cap = c.capacity || 0;
        const full = cap > 0 && students.length >= cap;
        return '<article class="fee-card">' +
          '  <div class="top"><span class="amount">' + esc(c.name) + '</span>' +
          '  <span class="status ' + (joined ? 'paid' : 'unpaid') + '">' + (joined ? '已报名' : (full ? '已满员' : '可报名')) + '</span></div>' +
          '  <div class="small" style="margin-top:4px">' + esc(c.desc || c.code) + '</div>' +
          '  <div class="sub">' +
          '    <span>授课：' + esc(c.teacher || '待定') + '</span>' +
          '    <span>教室：' + esc(c.room || '待定') + '</span>' +
          '    <span>时间：' + esc(c.schedule || '待定') + '</span>' +
          '  </div>' +
          '  <div class="sub"><span>已报 ' + students.length + (cap ? ' / ' + cap : '') + ' 人</span></div>' +
          '  <div class="fee-ops">' +
          (joined
            ? '<span class="tiny muted">已加入该课程</span>'
            : full
              ? '<span class="tiny muted">名额已满</span>'
              : '<button class="btn btn-sm" type="button" data-join="' + esc(c.id) + '">报名选课</button>') +
          '  </div>' +
          '</article>';
      }).join('');

      return '<div class="section"><h2>管理处开设的选修课</h2>' +
        '<span class="small muted">报名后显示在我的成绩中</span></div>' + (cards || '<p class="empty">暂未开设选修课</p>');
    },

    mounted() {
      $$('[data-join]').forEach((btn) => btn.addEventListener('click', async () => {
        const me = App.state.user || {};
        const myId = (App.state.profile && App.state.profile.account) || me.account || '';
        btn.disabled = true;
        try {
          await Api.post('/courses/' + btn.dataset.join + '/join', { studentId: myId, studentName: me.name || '' });
          toast('报名成功，已加入该选修课');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));
    }
  };

  /* ------------------------------------------------------------------ 网课 */
  window.Pages.onlineCourse = {
    title: '网课',
    back: true,
    parent: '/course',
    async render() {
      const me = App.state.user || {};
      const role = me.role || (App.state.profile && App.state.profile.role) || '学生';
      const teacher = role === '教师';
      const data = await Api.get('/onlineCourses' + (teacher ? '?stats=1' : ''), false);
      const list = data.list || [];
      const s = data.summary || {};

      if (!list.length) {
        return '<p class="empty">教务处还没有发布网课，发布后这里可直接学习并记录学时</p>';
      }

      const learners = list.reduce((n, c) => n + Number(c.learners || 0), 0);
      const finished = list.reduce((n, c) => n + Number(c.finishedCount || 0), 0);
      const avg = list.length
        ? Math.round(list.reduce((n, c) => n + Number(c.avgProgress || 0), 0) / list.length)
        : 0;
      const kpi = '<div class="ck-grid">' +
        (teacher
          ? '<div class="ck-cell"><b>' + list.length + '</b><span>网课总数</span></div>' +
            '<div class="ck-cell"><b>' + learners + '</b><span>学习人次</span></div>' +
            '<div class="ck-cell"><b>' + finished + '</b><span>结课人次</span></div>' +
            '<div class="ck-cell"><b>' + avg + '%</b><span>平均进度</span></div>'
          : '<div class="ck-cell"><b>' + (s.myLearning || 0) + '</b><span>在学网课</span></div>' +
            '<div class="ck-cell"><b>' + (s.myFinished || 0) + '</b><span>已结课</span></div>' +
            '<div class="ck-cell"><b>' + Number(s.myHours || 0).toFixed(1) + '</b><span>累计学时</span></div>' +
            '<div class="ck-cell"><b>' + Number(s.myCredits || 0) + '</b><span>已得学分</span></div>') +
        '</div>';

      const cards = list.map((c) => {
        const chapters = c.chapters || [];
        const total = Number(c.chapterTotal || chapters.length);
        const pct = teacher ? Number(c.avgProgress || 0) : Number(c.myProgress || 0);
        const nextIdx = Math.max(0, Math.min(Number(c.myDone || 0), Math.max(0, total - 1)));
        const next = chapters[nextIdx] ? chapters[nextIdx].title : '';
        const badge = teacher
          ? (c.live && c.live.status === '直播中'
              ? '<span class="status bad">● 直播中</span>'
              : '<span class="status ' + (c.learners ? 'wait' : 'unpaid') + '">' + (c.learners || 0) + ' 人在学</span>')
          : c.myFinished
            ? '<span class="status paid">已结课</span>'
            : c.myDone
              ? '<span class="status wait">学习中</span>'
              : '<span class="status unpaid">未开始</span>';
        const chapterRows = chapters.map((ch, i) => {
          const done = i < Number(c.myDone || 0);
          return '<div class="oc-ch' + (done ? ' done' : '') + '">' +
            '<span class="oc-idx">' + (i + 1) + '</span>' +
            '<span class="oc-title">' + esc(ch.title) + '</span>' +
            '<span class="tiny muted">' + esc(ch.minutes || 0) + ' 分钟</span>' +
            '<span class="oc-flag">' + (done ? '已学' : '未学') + '</span></div>';
        }).join('');
        const ops = teacher
          ? '<div class="fee-ops">' +
            '<button class="btn btn-sm' + (c.live && c.live.status === '直播中' ? '' : ' btn-ghost') + '" type="button" data-live-go="' + esc(c.id) + '">' +
              (c.live && c.live.status === '直播中' ? '进入直播（主播）' : '直播课堂') + '</button>' +
            '<button class="btn btn-sm btn-ghost" type="button" data-ow-go="' + esc(c.id) + '/0">播放课程</button>' +
            '<button class="btn btn-sm btn-ghost" type="button" data-oc-learners="' + esc(c.id) + '">学习名单</button>' +
            (c.live && c.live.status === '直播中'
              ? '<button class="btn btn-sm btn-ghost" type="button" data-live-end="' + esc(c.id) + '">结束直播</button>'
              : '<button class="btn btn-sm btn-ghost" type="button" data-live-start="' + esc(c.id) + '">开始直播</button>') +
            '<span class="tiny muted">共 ' + (c.learners || 0) + ' 人 · 结课 ' + (c.finishedCount || 0) + ' 人</span></div>'
          : c.myFinished
            ? '<div class="fee-ops"><span class="tiny muted">已学完全部 ' + total + ' 讲，' + Number(c.credits || 0) + ' 学分已记录</span>' +
              '<button class="btn btn-sm btn-ghost" type="button" data-ow-go="' + esc(c.id) + '/' + Math.max(0, total - 1) + '">回看课程</button></div>'
            : '<div class="fee-ops"><button class="btn btn-sm" type="button" data-ow-go="' + esc(c.id) + '/' + nextIdx + '">' +
              (c.myDone ? '继续学习（第 ' + (Number(c.myDone || 0) + 1) + ' 讲）' : '开始学习') + '</button>' +
              '<button class="btn btn-sm btn-ghost" type="button" data-oc-ch="' + esc(c.id) + '">查看章节</button></div>';
        return '<article class="fee-card oc-card">' +
          '<div class="top"><span class="amount">' + esc(c.name) + '</span>' + badge + '</div>' +
          '<div class="small" style="margin-top:4px">' + esc(c.desc || '') + '</div>' +
          '<div class="sub">' +
          '<span>' + esc(c.platform || '校内平台') + '</span>' +
          '<span>授课：' + esc(c.teacher || '—') + '</span>' +
          '<span>' + esc(c.college || '') + '</span>' +
          '<span>' + esc(c.hours || 0) + ' 学时 · ' + Number(c.credits || 0) + ' 学分</span>' +
          '</div>' +
          '<div class="sub"><span>共 ' + total + ' 讲' + (next ? ' · 下一讲：' + esc(next) : '') + '</span>' +
          '<span>' + (teacher ? '平均进度' : '我的进度') + ' ' + pct + '%</span></div>' +
          '<div class="prog"><i style="width:' + pct + '%"></i></div>' +
          '<div class="oc-chs">' + chapterRows + '</div>' +
          ops +
          '</article>';
      }).join('');

      const liveList = list.filter((c) => c.live && (c.live.status === '直播中' || c.live.status === '预告'));
      const mineList = teacher ? list.filter((c) => c.isMine) : [];
      const mineBlock = mineList.length
        ? '<div class="section"><h2>我的直播课</h2><span class="small muted">我讲授的课程：开播后实时显示直播中状态与在线人数</span></div>' +
          '<div class="lv-cards">' + mineList.map((c) => {
            const st = (c.live && c.live.status) || '未开播';
            const on = st === '直播中';
            const chip = on ? '<span class="status bad">● 直播中</span>'
              : st === '预告' ? '<span class="status wait">预告</span>'
              : st === '已结束' ? '<span class="status unpaid">已结束</span>'
              : '<span class="status unpaid">未开播</span>';
            return '<article class="lv-card' + (on ? ' on' : '') + '">' +
              '<div class="lv-card-t">' + chip + '<b>' + esc(c.name) + '</b></div>' +
              '<div class="sub"><span>' + esc((c.live && c.live.title) || '还没有直播安排') + '</span>' +
              '<span>' + (on ? '在线 ' + ((c.live && c.live.viewers) || 0) + ' 人' : '在线 0 人') + '</span>' +
              (on ? '<span>已播 ' + ((c.live && c.live.minutes) || 0) + ' 分钟</span>' : '') + '</div>' +
              '<div class="fee-ops"><a class="btn btn-sm' + (on ? '' : ' btn-ghost') + '" href="#/onlineLive/' + esc(c.id) + '">' +
              (on ? '进入我的直播间' : '打开直播课堂') + '</a>' +
              (on
                ? '<button class="btn btn-sm btn-ghost" type="button" data-live-end="' + esc(c.id) + '">结束直播</button>'
                : '<button class="btn btn-sm" type="button" data-live-start="' + esc(c.id) + '">' + (st === '预告' ? '开始直播（预告中）' : '开始直播') + '</button>') +
              '<button class="btn btn-sm btn-ghost" type="button" data-oc-learners="' + esc(c.id) + '">学习名单</button>' +
              '</div></article>';
          }).join('') + '</div>'
        : '';
      const liveBlock = liveList.length
        ? '<div class="section"><h2>直播课堂</h2><span class="small muted">教师开播后可直接进入，支持举手提问与课堂签到</span></div>' +
          '<div class="lv-cards">' + liveList.map((c) => {
            const on = c.live.status === '直播中';
            return '<article class="lv-card' + (on ? ' on' : '') + '">' +
              '<div class="lv-card-t"><span class="lv-badge' + (on ? ' on' : '') + '">' + (on ? '● 直播中' : '预告') + '</span>' +
              '<b>' + esc(c.live.title || c.name) + '</b></div>' +
              '<div class="sub"><span>' + esc(c.name) + '</span><span>' + esc(c.live.teacher || c.teacher || '') + '</span>' +
              '<span>' + esc(c.live.startAt || '待定') + '</span>' + (on ? '<span>' + (c.live.viewers || 0) + ' 人在线</span>' : '') + '</div>' +
              '<div class="fee-ops"><a class="btn btn-sm' + (on ? '' : ' btn-ghost') + '" href="#/onlineLive/' + esc(c.id) + '">' +
              (on ? '进入直播课堂' : '查看预告') + '</a>' +
              (teacher ? (on
                ? '<button class="btn btn-sm btn-ghost" type="button" data-live-end="' + esc(c.id) + '">结束直播</button>'
                : '<button class="btn btn-sm" type="button" data-live-start="' + esc(c.id) + '">立即开播</button>') : '') +
              '</div></article>';
          }).join('') + '</div>'
        : '';

      return '<div class="section"><h2>在线课程</h2>' +
        '<span class="small muted">' + (teacher ? '可开播直播课，按课程查看学习人数、结课情况与学习名单' : '点开即看课程视频，逐讲记录学时，学完累计学分') + '</span></div>' +
        liveBlock + mineBlock + kpi + '<div class="oc-list">' + cards + '</div>';
    },

    mounted() {
      $$('[data-ow-go]').forEach((btn) => btn.addEventListener('click', () => {
        const v = (btn.dataset.owGo || '').split('/');
        location.hash = '#/onlineCourseWatch/' + v[0] + '/' + (v[1] || 0);
      }));

      $$('[data-live-go]').forEach((btn) => btn.addEventListener('click', () => {
        location.hash = '#/onlineLive/' + btn.dataset.liveGo;
      }));

      $$('[data-live-start],[data-live-end]').forEach((btn) => btn.addEventListener('click', async () => {
        const id = btn.dataset.liveStart || btn.dataset.liveEnd;
        const action = btn.dataset.liveStart ? 'start' : 'end';
        btn.disabled = true;
        try {
          const course = (await Api.get('/onlineCourses', false)).list.filter((x) => x.id === id)[0] || {};
          const r = await Api.post('/onlineCourses/' + id + '/live', {
            action: action,
            title: course.name ? (course.name + ' · 直播答疑') : '直播答疑'
          });
          toast(r.message || '操作成功');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));
      $$('[data-oc-learn]').forEach((btn) => btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const r = await Api.post('/onlineCourses/' + btn.dataset.ocLearn + '/learn', {});
          toast(r.message || '已记录学习进度');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));

      $$('[data-oc-ch]').forEach((btn) => btn.addEventListener('click', async () => {
        const data = await Api.get('/onlineCourses', false);
        const c = (data.list || []).filter((x) => x.id === btn.dataset.ocCh)[0];
        if (!c) { toast('课程已下线'); return; }
        const rows = (c.chapters || []).map((ch, i) => {
          const done = i < Number(c.myDone || 0);
          return '<div class="oc-ch' + (done ? ' done' : '') + '"><span class="oc-idx">' + (i + 1) + '</span>' +
            '<span class="oc-title">' + esc(ch.title) + '</span>' +
            '<span class="tiny muted">' + esc(ch.minutes || 0) + ' 分钟</span>' +
            '<span class="oc-flag">' + (done ? '已学' : '未学') + '</span></div>';
        }).join('');
        await modal({ title: c.name + ' · 章节目录', body: '<div class="oc-chs">' + rows + '</div>', actions: [{ label: '关闭', value: 1 }] });
      }));

      $$('[data-oc-learners]').forEach((btn) => btn.addEventListener('click', async () => {
        const data = await Api.get('/onlineCourses?stats=1', false);
        const c = (data.list || []).filter((x) => x.id === btn.dataset.ocLearners)[0];
        if (!c) { toast('课程已下线'); return; }
        const rows = (c.learnList || []).map((r, i) =>
          '<tr><td class="num">' + (i + 1) + '</td><td class="nw">' + esc(r.name || r.account) +
          '<br><span class="tiny muted">' + esc(r.account) + '</span></td>' +
          '<td class="nw">' + esc(r.className || '—') + '</td>' +
          '<td class="num">' + r.done + '/' + r.total + '</td>' +
          '<td class="num">' + r.progress + '%</td>' +
          '<td class="nw">' + (r.finished ? '<span class="status paid">已结课</span>' : '<span class="status wait">学习中</span>') + '</td>' +
          '<td class="nw">' + esc(r.lastAt || '—') + '</td></tr>').join('');
        await modal({
          title: c.name + ' · 学习名单',
          body: (c.learnList || []).length
            ? '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th class="num">#</th><th>学生</th><th>班级</th>' +
              '<th class="num">进度</th><th class="num">完成度</th><th>状态</th><th>最近学习</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
            : '<p class="empty">还没有学生学习这门网课</p>',
          actions: [{ label: '关闭', value: 1 }]
        });
      }));
    }
  };

  /* ------------------------------------------------------------------ 考证 */
  window.Pages.certificate = {
    title: '考证',
    back: true,
    parent: '/course',
    async render() {
      const data = await Api.get('/certificates', false);
      const list = data.list || [];
      const mine = data.mine || [];
      const s = data.summary || {};

      const kpi = '<div class="ck-grid">' +
        '<div class="ck-cell"><b>' + (s.total || list.length) + '</b><span>可报项目</span></div>' +
        '<div class="ck-cell"><b>' + (s.signed || 0) + '</b><span>我已报名</span></div>' +
        '<div class="ck-cell"><b>¥ ' + Number(s.fee || 0).toFixed(0) + '</b><span>报名费合计</span></div>' +
        '<div class="ck-cell"><b>' + (s.paid || 0) + '/' + (s.signed || 0) + '</b><span>已缴费</span></div>' +
        '</div>';

      const cards = list.map((c) => {
        const mineRec = c.mine;
        const closed = c.closed;
        const full = Number(c.quota || 0) > 0 && Number(c.signupCount || 0) >= Number(c.quota || 0);
        const state = mineRec
          ? '<span class="status ' + (mineRec.paid ? 'paid' : 'wait') + '">' + esc(mineRec.status || '已报名') + '</span>'
          : closed
            ? '<span class="status unpaid">已截止</span>'
            : full
              ? '<span class="status unpaid">名额已满</span>'
              : '<span class="status unpaid">可报名</span>';
        const ops = mineRec
          ? '<div class="fee-ops"><span class="tiny muted">报名时间 ' + esc(mineRec.at || '') + ' · ' +
            (mineRec.paid ? '已缴费（' + esc(mineRec.channel || '校园卡') + '）' : '待缴费，请到财务处缴纳') + '</span>' +
            '<button class="btn btn-sm btn-ghost" type="button" data-ct-cancel="' + esc(c.id) + '">取消报名</button></div>'
          : closed
            ? '<div class="fee-ops"><span class="tiny muted">报名已于 ' + esc(c.deadline) + ' 截止</span></div>'
            : full
              ? '<div class="fee-ops"><span class="tiny muted">名额已满，可等待补位</span></div>'
              : '<div class="fee-ops"><button class="btn btn-sm" type="button" data-ct-signup="' + esc(c.id) + '">立即报名</button></div>';
        return '<article class="fee-card">' +
          '<div class="top"><span class="amount">' + esc(c.name) + '</span>' + state + '</div>' +
          '<div class="small" style="margin-top:4px">' + esc(c.desc || '') + '</div>' +
          '<div class="sub">' +
          '<span>' + esc(c.org || '') + '</span><span>' + esc(c.level || '') + '</span>' +
          '<span>报名费 ¥ ' + Number(c.fee || 0).toFixed(2) + '</span>' +
          '</div>' +
          '<div class="sub">' +
          '<span>考试日期 ' + esc(c.examDate || '待定') + '</span>' +
          '<span>报名截止 ' + esc(c.deadline || '—') + '</span>' +
          '<span>考点 ' + esc(c.place || '') + '</span>' +
          '</div>' +
          '<div class="sub"><span>已报 ' + (c.signupCount || 0) + (Number(c.quota || 0) ? ' / ' + c.quota : '') +
          ' 人' + (Number(c.quota || 0) ? '，剩余 ' + c.remain + ' 个名额' : '') + '</span></div>' +
          ops +
          '</article>';
      }).join('');

      const mineRows = mine.map((c) =>
        '<tr><td class="nw">' + esc(c.name) + '<br><span class="tiny muted">' + esc(c.org || '') + '</span></td>' +
        '<td class="num">¥ ' + Number(c.fee || 0).toFixed(2) + '</td>' +
        '<td class="nw">' + esc(c.examDate || '—') + '</td>' +
        '<td class="nw">' + esc(c.place || '') + '</td>' +
        '<td class="nw"><span class="status ' + (c.myPaid ? 'paid' : 'wait') + '">' + esc(c.myStatus || '已报名') + '</span></td>' +
        '<td class="nw">' + esc(c.myAt || '') + '</td></tr>').join('');

      return '<div class="section"><h2>职业资格与等级证书</h2>' +
        '<span class="small muted">报名费支持校园卡实时扣款，明细同步财务处与校园卡流水</span></div>' +
        kpi +
        '<div class="oc-list">' + (cards || '<p class="empty">暂无开放报名的证书项目</p>') + '</div>' +
        (mine.length
          ? '<div class="section" style="margin-top:16px"><h2>我的报名（' + mine.length + '）</h2>' +
            '<span class="small muted">缴费状态与考场安排以本表为准</span></div>' +
            '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>项目</th><th class="num">报名费</th>' +
            '<th>考试日期</th><th>考点</th><th>状态</th><th>报名时间</th></tr></thead><tbody>' + mineRows + '</tbody></table></div>'
          : '');
    },

    mounted() {
      $$('[data-ct-signup]').forEach((btn) => btn.addEventListener('click', async () => {
        const data = await Api.get('/certificates', false);
        const c = (data.list || []).filter((x) => x.id === btn.dataset.ctSignup)[0];
        if (!c) { toast('项目已下线'); return; }
        const go = await modal({
          title: '报名确认',
          body: '<p class="small"><b>' + esc(c.name) + '</b></p>' +
            '<div class="kv-box" style="margin-top:8px">' +
            '<p><b>发证机构</b><span>' + esc(c.org || '') + '</span></p>' +
            '<p><b>报名费</b><span>¥ ' + Number(c.fee || 0).toFixed(2) + '</span></p>' +
            '<p><b>考试日期</b><span>' + esc(c.examDate || '待定') + '</span></p>' +
            '<p><b>报名截止</b><span>' + esc(c.deadline || '—') + '</span></p>' +
            '<p><b>考点</b><span>' + esc(c.place || '') + '</span></p>' +
            '</div>' +
            '<p class="tiny muted" style="margin-top:8px">选择「校园卡支付」会立即从本人校园卡扣款并写入消费流水；' +
            '选择「到校缴费」先占名额，报名费由财务处收取后确认。</p>',
          actions: [
            { label: '校园卡支付', value: 'card' },
            { label: '到校缴费', value: 'cash' },
            { label: '取消', value: '', ghost: true }
          ]
        });
        if (!go) return;
        btn.disabled = true;
        try {
          const r = await Api.post('/certificates/' + c.id + '/signup', { channel: go === 'card' ? '校园卡' : '到校缴费' });
          toast(r.message || '报名成功');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));

      $$('[data-ct-cancel]').forEach((btn) => btn.addEventListener('click', async () => {
        const ok = await dialog({ title: '取消报名', message: '取消后名额将释放，已缴报名费原路退回校园卡。确定取消吗？', confirm: '确定取消' });
        if (!ok) return;
        btn.disabled = true;
        try {
          const r = await Api.post('/certificates/' + btn.dataset.ctCancel + '/cancel', {});
          toast(r.message || '已取消报名');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));
    }
  };

  /* ------------------------------------------------------------------ 我的成绩（只读） */
  window.Pages.score = {
    title: '我的成绩',
    back: true,
    async render() {
      const myId = (App.state.profile && App.state.profile.account) || (App.state.user && App.state.user.account) || '';
      const [list, gpa] = await Promise.all([
        Api.get('/scores?account=' + encodeURIComponent(myId), false),
        Api.get('/gpa?account=' + encodeURIComponent(myId), false)
      ]);
      const detail = (gpa && gpa.detail) || {};
      const rules = (gpa && gpa.rules) || {};
      if (!list.length) {
        return '<p class="empty">暂无成绩记录，成绩由教师端录入后在此显示，不可修改</p>';
      }
      const byCourse = {};
      (detail.courses || []).forEach((c) => { byCourse[c.course] = c; });
      const rows = list.map((s) => {
        const c = byCourse[s.name] || {};
        const graded = c.graded !== false && c.total != null;
        const cell = (v) => (graded ? v : '—');
        return '<tr><td>' + esc(s.name) + '<br><span class="tiny muted">' + esc(s.teacher || '') + '</span></td>' +
          '<td class="num">' + cell(s.usual || 0) + '</td><td class="num">' + cell(s.final || 0) + '</td>' +
          '<td class="num"><b>' + cell(s.total || 0) + '</b></td>' +
          '<td class="num">' + (c.credit == null ? '—' : c.credit) + '</td>' +
          '<td class="num">' + (c.point == null ? '—' : Number(c.point).toFixed(1)) + '</td></tr>';
      }).join('');
      return '<div class="section"><h2>学期成绩</h2><span class="small muted">总评 = 平时 ' +
        Math.round(Number(rules.usualWeight || 0.4) * 100) + '% + 期末 ' + Math.round(Number(rules.finalWeight || 0.6) * 100) +
        '%，绩点按管理员设定的规则自动换算，只读不可修改</span></div>' +
        '<div style="padding:0 12px">' + '<div class="ck-grid">' +
        '<div class="ck-cell"><b>' + Number(detail.gpa || 0).toFixed(2) + '</b><span>平均绩点</span></div>' +
        '<div class="ck-cell"><b>' + Number(detail.earnedCredits || 0) + '</b><span>已获学分</span></div>' +
        '<div class="ck-cell"><b>' + Number(detail.credits || 0) + '</b><span>修读学分</span></div>' +
        '<div class="ck-cell"><b>' + (detail.passCount || 0) + '/' + ((detail.passCount || 0) + (detail.failCount || 0)) + '</b><span>通过门数</span></div>' +
        '</div></div>' +
        '<table class="lib-table"><thead><tr><th>课程</th><th class="num">平时</th><th class="num">期末</th>' +
        '<th class="num">总评</th><th class="num">学分</th><th class="num">绩点</th></tr></thead><tbody>' +
        rows + '</tbody></table>';
    }
  };

  /* ------------------------------------------------------------------ 教师授课与成绩录入 */
  window.Pages.teaching = {
    title: '教学工作台',
    back: true,
    async render() {
      const myId = (App.state.user && App.state.user.account) || (App.state.profile && App.state.profile.account) || '';
      const courses = await Api.get('/teaching?account=' + encodeURIComponent(myId));
      if (!courses.length) {
        return '<p class="empty">当前账号暂未分配授课课程</p>';
      }
      const blocks = courses.map((c) => {
        const students = c.students || [];
        const rows = students.map((s) => {
          const sc = (c.scores && c.scores[s.id]) || {};
          const u = sc.usual != null ? Number(sc.usual) : null;
          const f = sc.final != null ? Number(sc.final) : null;
          const total = (u != null && f != null) ? Math.round((u * 0.4 + f * 0.6) * 10) / 10 : (sc.total != null ? sc.total : '—');
          return '<tr>' +
            '<td>' + esc(s.name) + '</td>' +
            '<td><input class="input score-in" type="number" min="0" max="100" data-sid="' + esc(s.id) + '" data-field="usual" value="' + (sc.usual != null ? sc.usual : '') + '"></td>' +
            '<td><input class="input score-in" type="number" min="0" max="100" data-sid="' + esc(s.id) + '" data-field="final" value="' + (sc.final != null ? sc.final : '') + '"></td>' +
            '<td class="num total-cell">' + total + '</td>' +
            '</tr>';
        }).join('');
        return '<div class="lib-card">' +
          '<h3>' + esc(c.name) + ' · ' + esc(c.className) + '（' + students.length + ' 人）</h3>' +
          '<p class="tiny muted">进度：' + esc(c.schedule || '') + '</p>' +
          '<table class="lib-table score-table"><thead><tr><th>学生</th><th>平时成绩</th><th>期末成绩</th><th>总评</th></tr></thead><tbody>' +
          rows + '</tbody></table>' +
          '<button class="btn btn-sm" type="button" data-save-course="' + esc(c.id) + '">保存本课程成绩</button>' +
          '</div>';
      }).join('');
      return '<div class="role-tip">教师工作台：录入平时成绩与期末成绩，系统自动核算总评（平时 40% + 期末 60%）</div>' + blocks;
    },

    mounted() {
      $$('.score-in').forEach((inp) => {
        inp.addEventListener('input', () => {
          const row = inp.closest('tr');
          const u = Number(row.querySelector('[data-field="usual"]').value);
          const f = Number(row.querySelector('[data-field="final"]').value);
          const cell = row.querySelector('.total-cell');
          if (!cell) return;
          if (Number.isNaN(u) || Number.isNaN(f)) { cell.textContent = '—'; return; }
          cell.textContent = Math.round((u * 0.4 + f * 0.6) * 10) / 10;
        });
      });
      $$('[data-save-course]').forEach((btn) => btn.addEventListener('click', async () => {
        const courseId = btn.dataset.saveCourse;
        const course = (await Api.get('/teaching?account=' + encodeURIComponent((App.state.user && App.state.user.account) || ''))).filter((c) => c.id === courseId)[0];
        if (!course) return;
        let ok = true;
        for (const row of $$('tr', btn.closest('.lib-card'))) {
          const sid = row.querySelector('[data-sid]')?.dataset.sid;
          if (!sid) continue;
          const usual = Number(row.querySelector('[data-field="usual"]').value);
          const final = Number(row.querySelector('[data-field="final"]').value);
          if (usual < 0 || usual > 100 || final < 0 || final > 100) { ok = false; break; }
          try {
            await Api.post('/teaching/' + courseId + '/score', { studentId: sid, usual: usual, final: final });
          } catch (e) { toast(e.message); ok = false; break; }
        }
        if (ok) { toast('成绩已保存，总评已自动核算'); App.refresh(); }
      }));
    }
  };
})();


