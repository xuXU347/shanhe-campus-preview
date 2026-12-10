/* 首页服务：缴费 / 签到 / 课程 / 校历 / 校园卡 / 图书 */
(function () {
  window.Pages = window.Pages || {};

  /* ------------------------------------------------------------------ 缴费 */
  let feeType = '学费';

  function feePayBody(rec) {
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

  window.Pages.fee = {
    title: '缴费',
    back: true,
    async render() {
      const role = (App.state.user && App.state.user.role) || App.state.profile.role || '学生';
      const allTypes = ['学费', '学杂费', '上网费', '水电费'];
      const types = role === '学生' ? allTypes : ['上网费', '水电费'];
      if (types.indexOf(feeType) < 0) feeType = types[0];
      const data = await Api.get('/fees?type=' + encodeURIComponent(feeType));
      const tabs = types.map((t) =>
        '<button type="button" class="' + (t === feeType ? 'on' : '') + '" data-type="' + t + '">' + t + '</button>').join('');

      const records = (data.records || []).map((r) =>
        '<article class="fee-card">' +
        '  <div class="top">' +
        '    <span class="amount">¥ ' + esc(Number(r.amount).toFixed(2)) + '</span>' +
        '    <span class="status ' + (r.status === '已缴清' ? 'paid' : 'unpaid') + '">' + esc(r.status) + '</span>' +
        '  </div>' +
        '  <div class="small" style="margin-top:4px">' + esc(r.item) + '</div>' +
        '  <div class="sub">' +
        '    <span>应缴日期 ' + esc(r.deadline) + '</span>' +
        (r.paidAt ? '<span>缴费时间 ' + esc(r.paidAt) + '</span><span>' + esc(r.channel) + '</span>' : '') +
        '  </div>' +
        (r.status === '已缴清'
          ? '<div class="fee-ops"><span class="tiny muted">已缴费，可在财务处开具电子票据</span></div>'
          : '<div class="fee-ops"><button class="btn btn-sm" type="button" data-pay="' + esc(r.id) + '">去缴费</button></div>') +
        '</article>').join('');

      return '' +
        '<div class="split">' +
        '  <div class="side-tabs">' + tabs + '</div>' +
        '  <div class="split-main">' +
        '    <h2>缴' + esc(feeType) + '</h2>' +
        '    <div class="inline" style="margin-bottom:10px">' +
        '      <input class="input" id="idcard" placeholder="请输入身份证号" value="4402**********0018">' +
        '    </div>' +
        '    <div style="display:flex;justify-content:center;margin-bottom:14px">' +
        '      <button class="btn btn-sm" id="query-btn" style="min-width:120px">点击查询</button>' +
        '    </div>' +
        '    <p class="small" style="margin-bottom:10px">查询缴费情况如下，未缴清的项目可直接在线缴费</p>' +
        (records || '<p class="empty">暂无该类型缴费记录</p>') +
        '  </div>' +
        '</div>';
    },

    mounted() {
      $$('.side-tabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          feeType = btn.dataset.type;
          App.refresh();
        });
      });
      const q = $('#query-btn');
      q && q.addEventListener('click', async () => {
        const id = $('#idcard').value.trim();
        if (!id) { toast('请输入身份证号'); return; }
        q.disabled = true;
        await new Promise((r) => setTimeout(r, 260));
        q.disabled = false;
        toast('查询完成，共 ' + $$('.fee-card').length + ' 条记录');
      });

      $$('[data-pay]').forEach((btn) => btn.addEventListener('click', async () => {
        const data = await Api.get('/fees?type=' + encodeURIComponent(feeType));
        const rec = (data.records || []).filter((r) => r.id === btn.dataset.pay)[0];
        if (!rec) return;
        let channel = '校园卡';
        const channels = ['校园卡', '对公转账', '微信支付', '支付宝'];
        const channelBox = '<div class="amt-grid" id="pay-channel">' + channels.map((c, i) =>
          '<button type="button" class="amt-btn' + (i === 0 ? ' on' : '') + '" data-ch="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div>';
        const ok = await modal({
          title: '缴费',
          body: channelBox + feePayBody(rec),
          actions: [
            { label: '稍后缴费', value: null, ghost: true },
            { label: '已完成缴费', value: 'done' }
          ],
          onMount(box) {
            const grid = box.querySelector('#pay-channel');
            $$('[data-ch]', grid).forEach((b) => b.addEventListener('click', () => {
              channel = b.dataset.ch;
              $$('[data-ch]', grid).forEach((x) => x.classList.toggle('on', x === b));
            }));
          }
        });
        if (ok !== 'done') return;
        try {
          await Api.post('/fees/' + rec.id + '/pay', { channel });
          toast('缴费成功，已同步至财务系统');
          App.refresh();
        } catch (e) {
          toast(e.message);
        }
      }));
    }
  };

  /* ------------------------------------------------------------------ 签到 */
  let checkinMode = '手势打卡';

  window.Pages.checkin = {
    title: '签到',
    back: true,
    async render() {
      const data = await Api.get('/checkin');
      const records = (data.records || []).map((r) =>
        '<div class="record"><span>' + esc(r.classroom) + '</span>' +
        '<span class="t right">' + esc(r.time) + ' · ' + esc(r.type) + '</span></div>').join('');
      const todayCount = Number(data.todayCount || 0);

      return '' +
        '<div class="checkin-wrap">' +
        '  <div class="checkin-circle' + (todayCount ? ' done' : '') + '" id="checkin-circle" role="button" tabindex="0">' +
        (todayCount ? '已签到' : '签到') + '</div>' +
        '  <p class="checkin-time" id="clock">' + formatClock() + '</p>' +
        '  <div class="checkin-meta">' +
        '    <div>' +
        '      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 6 4 9l2.5 3L8 11v8h8v-8l1.5 1L20 9l-4-3"/><path d="M12 3v4"/></svg>' +
        '      <span>x号楼层教室</span>' +
        '    </div>' +
        '    <div>' +
        '      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.4"/></svg>' +
        '      <span>教学楼x号</span>' +
        '    </div>' +
        '  </div>' +
        '  <div class="checkin-modes">' +
        '    <button class="mode" type="button" data-mode="手势打卡"><span class="ring"></span>手势打卡</button>' +
        '    <button class="mode" type="button" data-mode="拍照打卡"><span class="ring"></span>拍照打卡</button>' +
        '  </div>' +
        '</div>' +
        '<div class="section"><h2>签到记录</h2><span class="small muted">今日 ' + esc(data.today || '') + ' · 共 ' + todayCount + ' 次</span></div>' +
        '<div class="checkin-records">' + (records || '<p class="empty">今日还没有签到记录</p>') + '</div>';
    },

    mounted() {
      const clock = $('#clock');
      const tick = setInterval(() => { if (clock) clock.textContent = formatClock(); }, 1000);
      App.onLeave(() => clearInterval(tick));

      const circle = $('#checkin-circle');
      const doCheckin = async () => {
        if (circle.classList.contains('done')) { toast('今天已经签到过了'); return; }
        circle.classList.add('done');
        circle.textContent = '签到中…';
        try {
          await Api.post('/checkin', { type: checkinMode, classroom: '6#308 大学英语1' });
          toast('签到成功 · ' + checkinMode + ' · ' + formatClock());
          App.refresh();
        } catch (e) {
          circle.classList.remove('done');
          circle.textContent = '签到';
          toast(e.message);
        }
      };
      circle.addEventListener('click', doCheckin);
      circle.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') doCheckin(); });

      const modes = $$('.mode');
      modes.forEach((m) => {
        m.classList.toggle('on', m.dataset.mode === checkinMode);
        m.addEventListener('click', () => {
          checkinMode = m.dataset.mode;
          modes.forEach((x) => x.classList.toggle('on', x === m));
        });
      });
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
        const all = await Api.get('/courses?type=' + encodeURIComponent('必修'));
        const mine = all.filter((c) => (c.teacherAccount && c.teacherAccount === myAcc) || c.teacher === myName);
        const rows = mine.map((c) => {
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
        return '<div class="section"><h2>我安排的必修课</h2>' +
          '<span class="small muted">按班级标注上课时间与教学进度</span></div>' +
          (mine.length
            ? '<table class="lib-table"><thead><tr><th>课程</th><th>授课班级</th><th>上课时间 / 教室</th><th class="num">学生</th><th>课程进度</th></tr></thead><tbody>' + rows + '</tbody></table>'
            : '<p class="empty">本学期暂无排课</p>') +
          '<div class="section" style="margin-top:16px"><a class="btn btn-sm" href="#/teaching">去教学工作台录入成绩</a></div>';
      }

      const data = await Api.get('/timetable');
      const short = [
        { name: '选修', icon: 'course' },
        { name: '网课', icon: 'book' },
        { name: '考证', icon: 'job' },
        { name: '查询成绩', icon: 'profile' }
      ];
      const quick = short.map((s) =>
        '<a href="javascript:;" data-quick="' + s.name + '"><span class="sq">' + icon(s.icon) + '</span><span>' + s.name + '</span></a>').join('');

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
        toast(a.dataset.quick + '功能建设中，敬请期待');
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

      const today = new Date();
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
      const books = await Api.get('/books');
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
              borrower: (App.state.user && App.state.user.name) || '徐先龙',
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

  /* ------------------------------------------------------------------ 我的成绩（只读） */
  window.Pages.score = {
    title: '我的成绩',
    back: true,
    async render() {
      const myId = (App.state.profile && App.state.profile.account) || (App.state.user && App.state.user.account) || '';
      const list = await Api.get('/scores?account=' + encodeURIComponent(myId));
      if (!list.length) {
        return '<p class="empty">暂无成绩记录，成绩由教师端录入后在此显示，不可修改</p>';
      }
      const rows = list.map((s) =>
        '<tr><td>' + esc(s.name) + '<br><span class="tiny muted">' + esc(s.teacher || '') + '</span></td>' +
        '<td class="num">' + (s.usual || 0) + '</td><td class="num">' + (s.final || 0) + '</td>' +
        '<td class="num"><b>' + (s.total || 0) + '</b></td></tr>').join('');
      return '<div class="section"><h2>学期成绩</h2><span class="small muted">总评 = 平时 40% + 期末 60%，只读不可修改</span></div>' +
        '<table class="lib-table"><thead><tr><th>课程</th><th class="num">平时</th><th class="num">期末</th><th class="num">总评</th></tr></thead><tbody>' +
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