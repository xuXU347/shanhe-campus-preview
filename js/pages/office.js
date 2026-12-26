/* 办公模块：办公通知 / 我的申请与提交 / 后台审批（通过·驳回·详情）；以及跑腿订单管理 */
(function () {
  window.Pages = window.Pages || {};

  const STATUS_CLS = { '待审批': 'wait', '已通过': 'pass', '已驳回': 'reject', '已完成': 'done' };

  function isApprover() {
    return App.can('*') || App.can('approve');
  }

  function myName() {
    return (App.state.user && App.state.user.name) || (App.state.profile && App.state.profile.name) || '';
  }

  function myAccount() {
    return (App.state.user && App.state.user.account) || '';
  }

  function detailBody(a) {
    return '<div class="kv-box">' +
      '<p><b>申请标题</b><span>' + esc(a.title) + '</span></p>' +
      '<p><b>申请类型</b><span>' + esc(a.type) + '</span></p>' +
      '<p><b>申请人</b><span>' + esc(a.applicant) + '（' + esc(a.applicantRole || '') + '）</span></p>' +
      '<p><b>提交时间</b><span>' + esc(a.time) + '</span></p>' +
      '<p><b>事由说明</b><span>' + esc(a.detail) + '</span></p>' +
      (a.extra ? '<p><b>补充信息</b><span>' + esc(a.extra) + '</span></p>' : '') +
      '</div>' +
      '<div class="flow-title">审批进度</div>' + approvalFlowHtml(a);
  }

  async function askReply(title, placeholder) {
    let ta = null;
    const v = await modal({
      title: title,
      body: '<div class="field" style="padding:0"><label>审批意见</label>' +
        '<textarea class="textarea" id="reply-text" rows="3" placeholder="' + esc(placeholder) + '"></textarea></div>',
      actions: [
        { label: '取消', value: null, ghost: true },
        { label: '提交', value: 'ok' }
      ],
      onMount(box) {
        ta = box.querySelector('#reply-text');
      }
    });
    if (v !== 'ok') return null;
    return (ta ? ta.value : '').trim();
  }

  /* ------------------------------------------------------------------ 办公 */
  window.Pages.office = {
    title: '办公',
    back: true,
    async render() {
      const data = await Api.get('/office');
      const all = data.approvals || [];
      const approver = isApprover();
      const me = myName();
      const acc = myAccount();

      const notices = (data.notices || []).map((n) =>
        '<div class="notice-mini"><span class="dot"></span><span>' + esc(n.title) + '</span><span class="dept">' + esc(n.dept) + '</span></div>').join('');

      const roleTip = '<div class="role-tip">当前身份：<b>' + esc((App.state.user && App.state.user.role) || '学生') + '</b> · ' +
        (approver ? '可审批学生与教师的申请，支持通过、驳回与查看详情' : '可提交申请并查看审批进度，审批由管理员处理') + '</div>';

      /* 审批人视角 */
      if (approver) {
        const wait = all.filter((a) => !a.done);
        const done = all.filter((a) => a.done);
        const card = (a) => {
          const cls = STATUS_CLS[a.status] || 'wait';
          return '<article class="approval">' +
            '  <div class="top"><h3>' + esc(a.title) + '</h3><span class="status ' + cls + '">' + esc(a.status) + '</span></div>' +
            '  <p>' + esc(a.detail) + '</p>' +
            '  <div class="foot"><span>' + esc(a.type) + '</span><span>' + esc(a.applicant) + '</span><span class="right">' + esc(a.time) + '</span></div>' +
            '  <div class="ap-ops">' +
            '    <button class="btn btn-sm btn-ghost" type="button" data-detail="' + esc(a.id) + '">详情</button>' +
            (a.done ? '' :
              '<button class="btn btn-sm" type="button" data-pass="' + esc(a.id) + '">通过</button>' +
              '<button class="btn btn-sm btn-danger" type="button" data-reject="' + esc(a.id) + '">驳回</button>') +
            '  </div>' +
            '</article>';
        };
        return roleTip +
          '<div class="section"><h2>办公通知</h2><span class="small muted">来自 OA 系统</span></div>' +
          '<div style="padding:0 12px 4px">' + notices + '</div>' +
          '<div class="section"><h2>待我审批</h2><span class="small muted">共 ' + wait.length + ' 条待处理</span></div>' +
          (wait.map(card).join('') || '<p class="empty">没有待审批的申请</p>') +
          '<div class="section"><h2>已处理</h2><span class="small muted">共 ' + done.length + ' 条</span></div>' +
          (done.map(card).join('') || '<p class="empty">暂无处理记录</p>');
      }

      /* 学生 / 教师视角 */
      const mine = all.filter((a) => (acc && a.applicantAccount === acc) || (me && String(a.applicant).indexOf(me) >= 0));
      const mineCards = mine.map((a) => {
        const cls = STATUS_CLS[a.status] || 'wait';
        return '<article class="approval">' +
          '  <div class="top"><h3>' + esc(a.title) + '</h3><span class="status ' + cls + '">' + esc(a.status) + '</span></div>' +
          '  <p>' + esc(a.detail) + '</p>' +
          '  <div class="foot"><span>' + esc(a.type) + '</span><span>' + esc(a.time) + '</span></div>' +
          (a.reply ? '<p class="adm-reply">审批意见：' + esc(a.reply) + (a.approver ? '（' + esc(a.approver) + '）' : '') + '</p>' : '') +
          '  <div class="ap-ops"><button class="btn btn-sm btn-ghost" type="button" data-detail="' + esc(a.id) + '">查看详情</button></div>' +
          '</article>';
      }).join('');

      const types = ['教务', '学工', '后勤', '一卡通', '综合'];
      return roleTip +
        '<div class="section"><h2>办公通知</h2><span class="small muted">来自 OA 系统</span></div>' +
        '<div style="padding:0 12px 4px">' + notices + '</div>' +
        '<div class="section"><h2>提交申请</h2><span class="small muted">提交后由管理员审批</span></div>' +
        '<form class="edit-form" id="ap-form" autocomplete="off">' +
        '  <div class="field"><label for="ap-title">申请标题</label><input class="input" id="ap-title" placeholder="例如 教室借用申请"></div>' +
        '  <div class="field-row">' +
        '    <div class="field"><label for="ap-type">申请类型</label><select class="input" id="ap-type">' +
        types.map((t) => '<option>' + esc(t) + '</option>').join('') + '</select></div>' +
        '    <div class="field"><label for="ap-extra">补充信息</label><input class="input" id="ap-extra" placeholder="人数、时间、设备等"></div>' +
        '  </div>' +
        '  <div class="field"><label for="ap-detail">申请事由</label><textarea class="textarea" id="ap-detail" rows="3" placeholder="说明申请原因、用途与时间"></textarea></div>' +
        '  <div class="form-actions"><button class="btn" type="submit">提交申请</button></div>' +
        '</form>' +
        '<div class="section"><h2>我的申请</h2><span class="small muted">共 ' + mine.length + ' 条</span></div>' +
        (mineCards || '<p class="empty">还没有提交过申请</p>');
    },

    mounted() {
      $$('[data-detail]').forEach((btn) => btn.addEventListener('click', async () => {
        try {
          const a = await Api.get('/approvals/' + btn.dataset.detail);
          modal({ title: '申请详情', body: detailBody(a), actions: [{ label: '关闭', value: 1 }] });
        } catch (e) {
          toast(e.message);
        }
      }));

      $$('[data-pass]').forEach((btn) => btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          await Api.post('/approvals/' + btn.dataset.pass + '/approve', {
            approver: myName(),
            reply: '同意，请按要求执行。'
          });
          toast('已通过审批');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));

      $$('[data-reject]').forEach((btn) => btn.addEventListener('click', async () => {
        const reply = await askReply('驳回申请', '请填写驳回原因，申请人会看到这条意见');
        if (reply === null) return;
        if (!reply) { toast('驳回需要填写原因'); return; }
        btn.disabled = true;
        try {
          await Api.post('/approvals/' + btn.dataset.reject + '/reject', { approver: myName(), reply: reply });
          toast('已驳回该申请');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));

      const form = $('#ap-form');
      form && form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = $('#ap-title').value.trim();
        const detail = $('#ap-detail').value.trim();
        if (!title) { toast('请填写申请标题'); return; }
        if (detail.length < 4) { toast('请把申请事由写清楚'); return; }
        const btn = form.querySelector('button[type="submit"]');
        btn.disabled = true;
        btn.textContent = '提交中…';
        try {
          await Api.post('/approvals', {
            title: title,
            type: $('#ap-type').value,
            detail: detail,
            extra: $('#ap-extra').value.trim(),
            applicant: myName(),
            applicantAccount: myAccount(),
            applicantRole: (App.state.user && App.state.user.role) || '学生'
          });
          toast('申请已提交，等待管理员审批');
          App.refresh();
        } catch (err) {
          toast(err.message);
          btn.disabled = false;
          btn.textContent = '提交申请';
        }
      });
    }
  };

  /* ------------------------------------------------------------------ 跑腿下单大厅（学生 / 教师可用） */

  window.Pages.errandBoard = {
    title: '山河跑腿 · 下单大厅',
    back: true,
    parent: '/errand',
    async render() {
      const list = await Api.get('/errands');
      const role = (App.state.user && App.state.user.role) || '学生';
      const myAcc = myAccount();
      // 大厅只展示「待接单」，接取后的订单移入「我的订单 · 待配送」，不再出现在大厅
      const shown = list.filter((e) => (e.status || '待接单') === '待接单');
      const myDelivering = list.filter((e) => (e.status || '') === '配送中' && e.riderAccount && e.riderAccount === myAcc);

      const cards = shown.map((e) => {
        const self = myAcc && myAcc === e.publisherAccount;
        const canTake = (role === '学生' || role === '教师') && !self;
        const ops = canTake
          ? '<button class="btn btn-sm" type="button" data-take="' + esc(e.id) + '">接单</button>'
          : '<span class="tiny muted">' + (self ? '自己发布的订单不可接取' : '仅学生、教师可接单') + '</span>';
        return '<article class="order-card">' +
          '  <div class="oc-top"><h3>' + esc(e.title) + '</h3><span class="price">¥ ' + esc(e.price) + '</span></div>' +
          '  <p class="small">' + esc(e.desc) + '</p>' +
          '  <div class="oc-kv">' +
          '    <p><b>发布人</b><span>' + esc(e.publisher || '同学') + '</span></p>' +
          '    <p><b>发布时间</b><span>' + esc(e.time || '—') + '</span></p>' +
          '  </div>' +
          '  <div class="oc-ops">' + ops +
          '<button class="btn btn-sm btn-ghost" type="button" data-odetail="' + esc(e.id) + '">订单详情</button>' +
          '</div>' +
          '</article>';
      }).join('');

      return '' +
        '<div class="adm-head">' +
        '  <div><h1>山河跑腿 · 下单大厅</h1>' +
        '  <p class="small muted">大厅只显示还没人接的订单；接单后订单会移入「我的订单 · 待配送」，由接单人在那里确认送达</p></div>' +
        '  <div style="display:flex;gap:8px"><button class="btn btn-sm" type="button" id="errand-export">导出台账 Excel</button>' +
        '  <a class="btn btn-sm btn-ghost" href="#/errand">去发布任务</a></div>' +
        '</div>' +
        (myDelivering.length
          ? '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;background:#F2F9FA;border:1px solid #DCEDF0;border-radius:10px;padding:10px 12px;margin:0 0 12px">' +
            '<span class="small">你有 ' + myDelivering.length + ' 单正在配送中，送达请在「我的订单 · 待配送」确认</span>' +
            '<a class="btn btn-sm btn-ghost" href="#/myOrders">去待配送</a></div>'
          : '') +
        '<div class="order-list">' + (cards || '<p class="empty">大厅暂时没有待接单的跑腿任务</p>') + '</div>';
    },

    mounted() {
      const errandExport = $('#errand-export');
      errandExport && errandExport.addEventListener('click', async () => {
        errandExport.disabled = true;
        await App.exportLedger('跑腿');
        errandExport.disabled = false;
      });

      $$('[data-take]').forEach((btn) => btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          await Api.post('/errands/' + btn.dataset.take + '/accept', {
            rider: myName(),
            account: myAccount(),
            role: (App.state.user && App.state.user.role) || '学生'
          });
          toast('接单成功，订单已移入「我的订单 · 待配送」');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));

      $$('[data-odetail]').forEach((btn) => btn.addEventListener('click', async () => {
        const list = await Api.get('/errands');
        const e = list.filter((x) => x.id === btn.dataset.odetail)[0];
        if (!e) return;
        modal({
          title: '订单详情',
          body: '<div class="kv-box">' +
            '<p><b>任务</b><span>' + esc(e.title) + '</span></p>' +
            '<p><b>酬金</b><span>¥ ' + esc(e.price) + '</span></p>' +
            '<p><b>说明</b><span>' + esc(e.desc) + '</span></p>' +
            '<p><b>状态</b><span>' + esc(e.status || '待接单') + '</span></p>' +
            '<p><b>发布人</b><span>' + esc(e.publisher || '同学') + '</span></p>' +
            '<p><b>接单人</b><span>' + esc(e.rider || '—') + '</span></p>' +
            '<p><b>接单时间</b><span>' + esc(e.acceptTime || '—') + '</span></p>' +
            '<p><b>送达时间</b><span>' + esc(e.deliverTime || '—') + '</span></p>' +
            (e.settled ? '<p><b>酬金</b><span>已结算至校园卡</span></p>' : '') +
            '</div>',
          actions: [{ label: '关闭', value: 1 }]
        });
      }));
    }
  };

  /* ------------------------------------------------------------------ 教师工作台：学生请假 / 出入校园 / 宿舍调整 */
  const AFFAIR_TYPES = ['请假', '出入校园', '宿舍调整'];
  let affairFilter = '全部';

  window.Pages.affairs = {
    title: '学生事务',
    back: true,
    parent: '/office',
    async render() {
      const role = (App.state.user && App.state.user.role) || '学生';

      // 非学生又无审批权限的岗位（如财务处、后勤）不进入审批视图
      if (role !== '学生' && !App.can('affairs')) {
        return '<div class="deny">' + icon('security', 'deny-ico') +
          '<h2>该页面只对审批岗位开放</h2>' +
          '<p>学生事务审批由管理员、辅导员与教师处理。当前账号：' + esc(role) + '。</p>' +
          '<p><a class="btn btn-sm" href="#/home">返回首页</a></p></div>';
      }

// 学生视角：提交申请，并看到审批走到哪一步
      if (role === '学生') {
        const all = await Api.get('/approvals');
        const acc = myAccount();
        const mine = all.filter((a) => (acc && a.applicantAccount === acc) ||
          (!a.applicantAccount && String(a.applicant || '').indexOf(myName()) >= 0));
        const mineCards = mine
          .sort((x, y) => String(y.time).localeCompare(String(x.time)))
          .map((a) => {
            const cls = a.done ? (a.status === '已驳回' ? 'reject' : 'pass') : 'wait';
            const badge = a.done ? (a.status === '已驳回' ? '已驳回' : '审批通过')
              : (a.stage === '管理处审批' ? '待管理处终审' : '待教师审批');
            return '<article class="approval">' +
              '  <div class="top"><h3>' + esc(a.title) + '</h3><span class="status ' + cls + '">' + esc(badge) + '</span></div>' +
              '  <p>' + esc(a.detail) + '</p>' +
              '  <div class="foot"><span>' + esc(a.type) + '</span><span>' + esc(a.time) + '</span></div>' +
              approvalFlowHtml(a) +
              '</article>';
          }).join('');
        return '' +
          '<div class="role-tip">学生事务：提交后先由教师一阶段审批，再由管理处终审，两级都通过才算通过</div>' +
          '<form class="edit-form" id="leave-form" autocomplete="off">' +
          '  <div class="field"><label>申请类型</label><select class="input" id="leave-type">' +
          AFFAIR_TYPES.map((t) => '<option>' + esc(t) + '</option>').join('') + '</select></div>' +
          '  <div class="field"><label>事由说明</label><textarea class="textarea" id="leave-detail" rows="3" placeholder="说明请假 / 出入校事由与时间"></textarea></div>' +
          '  <div class="field-row"><div class="field"><label>开始时间</label><input class="input" id="leave-start" placeholder="如 2039.12.12 08:00"></div>' +
          '  <div class="field"><label>结束时间</label><input class="input" id="leave-end" placeholder="如 2039.12.12 18:00"></div></div>' +
          '  <div class="form-actions"><button class="btn" type="submit">提交申请</button></div>' +
          '</form>' +
          '<div class="section"><h2>我的申请</h2><span class="small muted">共 ' + mine.length + ' 条，可据此查看审批进度</span></div>' +
          (mineCards || '<p class="empty">还没有提交过事务申请</p>');
      }

      // 审批视角：教师只看一阶段，管理处只看二阶段
      const myStage = role === '管理员' ? '管理处审批' : '教师审批';
      const all = await Api.get('/approvals');
      const wait = all.filter((a) => !a.done && a.stage === myStage);
      const done = all.filter((a) => (a.history || []).some((h) => h.action !== '提交' && h.actor === myName()));
      const types = AFFAIR_TYPES.slice();
      wait.concat(done).forEach((a) => { if (a.type && types.indexOf(a.type) < 0) types.push(a.type); });
      const countOf = (t) => wait.filter((a) => a.type === t).length;

      const scope = affairFilter === '全部' ? wait : wait.filter((a) => a.type === affairFilter);
      const chips = ['全部'].concat(types).map((t) =>
        '<button type="button" class="adm-tab' + (t === affairFilter ? ' on' : '') + '" data-atab="' + esc(t) + '">' +
        esc(t) + '<i>' + (t === '全部' ? wait.length : countOf(t)) + '</i></button>').join('');

      const card = (a) => {
        const cls = a.done ? (a.status === '已驳回' ? 'reject' : 'pass') : 'wait';
        const badge = a.done ? a.status : (a.stage === '管理处审批' ? '待终审' : '待教师审批');
        const mine2 = !a.done && a.stage === myStage;
        const passLabel = a.stage === '教师审批' ? '通过并转管理处' : '终审通过';
        return '<article class="approval">' +
          '  <div class="top"><h3>' + esc(a.title) + '</h3><span class="status ' + cls + '">' + esc(badge) + '</span></div>' +
          '  <p>' + esc(a.detail) + '</p>' +
          (a.extra ? '<p class="adm-reply">' + esc(a.extra) + '</p>' : '') +
          '  <div class="foot"><span>' + esc(a.type) + '</span><span>' + esc(a.applicant) + '</span><span class="right">' + esc(a.time) + '</span></div>' +
          approvalFlowHtml(a) +
          '  <div class="ap-ops">' +
          '    <button class="btn btn-sm btn-ghost" type="button" data-adetail="' + esc(a.id) + '">详情</button>' +
          (mine2
            ? '<button class="btn btn-sm" type="button" data-apass="' + esc(a.id) + '">' + esc(passLabel) + '</button>' +
              '<button class="btn btn-sm btn-danger" type="button" data-areject="' + esc(a.id) + '">驳回</button>'
            : '') +
          '  </div>' +
          '</article>';
      };

      return '' +
        '<div class="role-tip">' + (role === '管理员'
          ? '管理处二阶段终审 · 教师一阶段的审批意见与时间会显示在进度里'
          : '教师一阶段审批 · 通过后自动转管理处终审，两级通过才对学生显示「审批通过」') + '</div>' +
        '<div class="affair-kpi">' +
        '  <div class="affair-cell"><b>' + wait.length + '</b><span>待我处理</span></div>' +
        '  <div class="affair-cell"><b>' + countOf('请假') + '</b><span>待批请假</span></div>' +
        '  <div class="affair-cell"><b>' + countOf('出入校园') + '</b><span>待批出入校</span></div>' +
        '  <div class="affair-cell"><b>' + done.length + '</b><span>我已处理</span></div>' +
        '</div>' +
        '<div class="adm-tabs" id="affair-tabs">' + chips + '</div>' +
        '<div class="section"><h2>待我处理</h2><span class="small muted">当前阶段：' + esc(myStage) + '，共 ' + scope.length + ' 条</span></div>' +
        (scope.map(card).join('') || '<p class="empty">当前阶段没有待你处理的申请</p>') +
        '<div class="section"><h2>我已处理</h2><span class="small muted">共 ' + done.length + ' 条</span></div>' +
        (done.slice(0, 6).map(card).join('') || '<p class="empty">暂无处理记录</p>');
    },

    mounted() {
      const leaveForm = $('#leave-form');
      if (leaveForm) {
        leaveForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const detail = $('#leave-detail').value.trim();
          if (detail.length < 4) { toast('请把事由和时间写清楚'); return; }
          const btn = leaveForm.querySelector('button[type="submit"]');
          btn.disabled = true; btn.textContent = '提交中…';
          try {
            await Api.post('/approvals', {
              title: $('#leave-type').value + '申请',
              type: $('#leave-type').value,
              detail: detail,
              extra: '时间：' + ($('#leave-start').value || '—') + ' 至 ' + ($('#leave-end').value || '—'),
              applicant: myName(),
              applicantAccount: myAccount(),
              applicantRole: '学生'
            });
            toast('申请已提交，等待审批');
            App.refresh();
          } catch (err) { toast(err.message); btn.disabled = false; btn.textContent = '提交申请'; }
        });
      }

      $$('#affair-tabs .adm-tab').forEach((btn) => btn.addEventListener('click', () => {
        affairFilter = btn.dataset.atab;
        App.refresh();
      }));

      $$('[data-adetail]').forEach((btn) => btn.addEventListener('click', async () => {
        try {
          const a = await Api.get('/approvals/' + btn.dataset.adetail);
          modal({ title: '申请详情', body: detailBody(a), actions: [{ label: '关闭', value: 1 }] });
        } catch (e) {
          toast(e.message);
        }
      }));

      $$('[data-apass]').forEach((btn) => btn.addEventListener('click', async () => {
        const role = (App.state.user && App.state.user.role) || '';
        btn.disabled = true;
        try {
          const r = await Api.post('/approvals/' + btn.dataset.apass + '/approve', {
            approver: myName(),
            role: role,
            reply: role === '管理员' ? '同意，终审通过。' : '同意，已转管理处终审。'
          });
          const passed = r && r.stage === '已通过';
          toast(passed ? '终审通过，学生端已显示「审批通过」' : '已通过，已转管理处终审');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));

      $$('[data-areject]').forEach((btn) => btn.addEventListener('click', async () => {
        const role = (App.state.user && App.state.user.role) || '';
        const reply = await askReply('驳回申请', '请填写驳回原因，学生与管理员都会看到');
        if (reply === null) return;
        if (!reply) { toast('驳回需要填写原因'); return; }
        btn.disabled = true;
        try {
          await Api.post('/approvals/' + btn.dataset.areject + '/reject', { approver: myName(), role: role, reply: reply });
          toast('已驳回，学生端状态同步更新');
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));
    }
  };

  /* ------------------------------------------------------------------ 我的订单（我发布的 / 我接取的待配送 / 已送达） */
  let orderTab = '我发布的';

  window.Pages.myOrders = {
    title: '我的订单',
    back: true,
    async render() {
      const all = await Api.get('/errands');
      const acc = myAccount();
      const mine = all.filter((e) => (e.publisherAccount === acc) || (e.riderAccount === acc));
      const tabs = ['我发布的', '待配送', '已送达'];
      const matchTab = (e, t) => {
        if (t === '我发布的') return e.publisherAccount === acc;
        const st = e.status || '待接单';
        if (t === '待配送') return e.riderAccount === acc && st === '配送中';
        return e.riderAccount === acc && st === '已送达';
      };
      const list = mine.filter((e) => matchTab(e, orderTab));

      const chips = tabs.map((t) =>
        '<button type="button" class="adm-tab' + (t === orderTab ? ' on' : '') + '" data-otab="' + esc(t) + '">' +
        esc(t) + '<i>' + mine.filter((e) => matchTab(e, t)).length + '</i></button>').join('');

      const cards = list.map((e) => {
        const isPublisher = e.publisherAccount === acc;
        const isRider = e.riderAccount === acc;
        const status = e.status || '待接单';
        const ops = [];
        if (isPublisher) {
          if (status === '待接单') {
            ops.push('<button class="btn btn-sm btn-danger" type="button" data-cancel="' + esc(e.id) + '">取消订单</button>');
          } else if (status === '配送中') {
            ops.push('<button class="btn btn-sm" type="button" data-urge="' + esc(e.id) + '">催配送</button>');
          }
          if (status === '待接单' || status === '配送中') {
            ops.push('<button class="btn btn-sm btn-ghost" type="button" data-edit="' + esc(e.id) + '">修改信息</button>');
          }
        }
        // 接单人本人才能确认送达，且只能在「我的订单 · 待配送」操作
        if (isRider && status === '配送中') {
          ops.push('<button class="btn btn-sm" type="button" data-done="' + esc(e.id) + '">确认送达</button>');
        }
        const statusCell = status === '已取消'
          ? '<b style="color:#8A97A0">已取消</b>'
          : esc(status);
        return '<article class="order-card">' +
          '  <div class="oc-top"><h3>' + esc(e.title) + '</h3><span class="price">¥ ' + esc(e.price) + '</span></div>' +
          '  <p class="small">' + esc(e.desc) + '</p>' +
          '  <div class="oc-kv">' +
          '    <p><b>状态</b><span>' + statusCell + '</span></p>' +
          '    <p><b>发布人</b><span>' + esc(e.publisher || '同学') + '</span></p>' +
          '    <p><b>接单人</b><span>' + esc(e.rider || '—') + (isRider ? '（我）' : '') + '</span></p>' +
          (e.acceptTime ? '    <p><b>接单时间</b><span>' + esc(e.acceptTime) + '</span></p>' : '') +
          (e.deliverTime ? '    <p><b>送达时间</b><span>' + esc(e.deliverTime) + '</span></p>' : '') +
          (e.cancelTime ? '    <p><b>取消时间</b><span>' + esc(e.cancelTime) + '</span></p>' : '') +
          '  </div>' +
          '  <div class="oc-ops">' + (ops.length ? ops.join('') : '<span class="tiny muted">该订单已结束，无需操作</span>') +
          '<button class="btn btn-sm btn-ghost" type="button" data-odetail="' + esc(e.id) + '">详情</button></div>' +
          '</article>';
      }).join('');

      return '' +
        '<div class="adm-head"><div><h1>我的订单</h1>' +
        '<p class="small muted">接取的订单在这里的「待配送」确认送达，酬金自动结算到校园卡；发布的订单可催配送、取消或修改信息</p></div></div>' +
        '<div class="adm-tabs" id="order-tabs">' + chips + '</div>' +
        '<div class="order-list">' + (cards || '<p class="empty">' + (orderTab === '待配送' ? '暂无待配送订单，去「山河跑腿 · 下单大厅」接单吧' : '该分类下暂无订单') + '</p>') + '</div>';
    },

    mounted() {
      $$('#order-tabs .adm-tab').forEach((b) => b.addEventListener('click', () => {
        orderTab = b.dataset.otab; App.refresh();
      }));

      $$('[data-done]').forEach((b) => b.addEventListener('click', async () => {
        const ok = await dialog({ title: '确认送达', message: '确认这单已经送到发布人手上？确认后酬金结算到你的校园卡。', confirm: '已送达' });
        if (!ok) return;
        b.disabled = true;
        try {
          await Api.post('/errands/' + b.dataset.done + '/deliver', {});
          toast('订单已送达，酬金已结算到校园卡余额');
          App.refresh();
        } catch (e) {
          toast(e.message);
          b.disabled = false;
        }
      }));

      $$('[data-urge]').forEach((b) => b.addEventListener('click', () => {
        toast('已催促接单人尽快送达，对方会收到提醒');
      }));

      $$('[data-cancel]').forEach((b) => b.addEventListener('click', async () => {
        const ok = await dialog({ title: '取消订单', message: '取消后托管酬金将退回校园卡，确定取消该订单吗？', confirm: '取消订单' });
        if (!ok) return;
        try {
          await Api.post('/errands/' + b.dataset.cancel + '/cancel', {});
          toast('订单已取消，酬金已退回');
          App.refresh();
        } catch (e) { toast(e.message); }
      }));

      $$('[data-edit]').forEach((b) => b.addEventListener('click', async () => {
        const all = await Api.get('/errands');
        const e = all.filter((x) => x.id === b.dataset.edit)[0];
        if (!e) return;
        const body = '<div class="field"><label>订单标题</label><input class="input" id="edit-title" value="' + esc(e.title) + '"></div>' +
          '<div class="field"><label>订单说明</label><textarea class="textarea" id="edit-desc" rows="3">' + esc(e.desc) + '</textarea></div>';
        const v = await modal({ title: '修改订单信息', body, actions: [{ label: '取消', value: null, ghost: true }, { label: '保存', value: 'ok' }] });
        if (v !== 'ok') return;
        try {
          await Api.post('/errands/' + e.id + '/update', {
            title: $('#edit-title').value.trim(),
            desc: $('#edit-desc').value.trim()
          });
          toast('订单信息已更新');
          App.refresh();
        } catch (err) { toast(err.message); }
      }));

      $$('[data-odetail]').forEach((b) => b.addEventListener('click', async () => {
        const list = await Api.get('/errands');
        const e = list.filter((x) => x.id === b.dataset.odetail)[0];
        if (!e) return;
        modal({ title: '订单详情', body: '<div class="kv-box">' +
          '<p><b>任务</b><span>' + esc(e.title) + '</span></p>' +
          '<p><b>酬金</b><span>¥ ' + esc(e.price) + '</span></p>' +
          '<p><b>说明</b><span>' + esc(e.desc) + '</span></p>' +
          '<p><b>状态</b><span>' + esc(e.status || '待接单') + '</span></p>' +
          '<p><b>发布人</b><span>' + esc(e.publisher || '同学') + '</span></p>' +
          '<p><b>接单人</b><span>' + esc(e.rider || '—') + '</span></p></div>',
          actions: [{ label: '关闭', value: 1 }] });
      }));
    }
  };

  /* ------------------------------------------------------------------ 财务处后台 */
  window.Pages.finance = {
    title: '财务处',
    back: true,
    async render() {
      const [data, payReqs] = await Promise.all([
        Api.get('/finance', false),
        Api.get('/payroll/requests', false)
      ]);
      const pendingReqs = (payReqs || []).filter((r) => r.status === '待审批');
      const payrollCards = (payReqs || []).map((r) => {
        const items = r.items || [];
        const top = items.slice(0, 6).map((p) =>
          '<p class="pr-line"><b>' + esc(p.name) + '</b><span>' + esc(p.role || '') + ' · ' + esc(p.dept || '') + '</span>' +
          '<em>¥ ' + Number(p.net || 0).toFixed(2) + '</em></p>').join('');
        return '<article class="approval">' +
          '<div class="top"><h3>' + esc(r.month) + ' 工资明细 · ' + esc(r.count) + ' 人</h3>' +
          '<span class="status ' + (r.status === '已发放' ? 'pass' : r.status === '已驳回' ? 'reject' : 'wait') + '">' + esc(r.status) + '</span></div>' +
          '<p>合计实发 <b>¥ ' + Number(r.total || 0).toFixed(2) + '</b>　推送人 ' + esc(r.pushedBy || '管理处') + ' · ' + esc(r.pushedAt || '') + '</p>' +
          '<div class="pr-list">' + (top || '<p class="tiny muted">无明细</p>') +
          (items.length > 6 ? '<p class="tiny muted">另有 ' + (items.length - 6) + ' 人，批准后一并发放</p>' : '') + '</div>' +
          (r.status === '待审批'
            ? '<div class="ap-ops">' +
              '<button class="btn btn-sm" type="button" data-pw-pass="' + esc(r.id) + '">批准并发放</button>' +
              '<button class="btn btn-sm btn-danger" type="button" data-pw-rej="' + esc(r.id) + '">驳回</button></div>'
            : '<p class="tiny muted">处理：' + esc(r.handledBy || '—') + ' · ' + esc(r.handledAt || '—') + '</p>') +
          '</article>';
      }).join('');

      const salaryRows = (data.salaries || []).map((s) =>
        '<article class="approval">' +
        '  <div class="top"><h3>' + esc(s.name) + ' · ' + esc(s.month) + '</h3>' +
        '<span class="status ' + (s.status === '已发放' ? 'pass' : 'wait') + '">' + esc(s.status) + '</span></div>' +
        '  <p>基本工资 ' + Number(s.base).toFixed(2) + ' + 津贴 ' + Number(s.bonus).toFixed(2) + '，应发 ' + Number(s.total).toFixed(2) + ' 元</p>' +
        '  <div class="foot"><span>账号 ' + esc(s.account) + '</span><span>卡号 ' + esc(s.cardNo) + '</span></div>' +
        (s.status !== '已发放'
          ? '<div class="ap-ops"><button class="btn btn-sm" type="button" data-pay="' + esc(s.id) + '">发放至校园卡</button></div>'
          : '<p class="tiny muted">发放时间 ' + esc(s.paidAt || '—') + ' · ' + esc(s.note || '') + '</p>') +
        '</article>').join('');

      const withdrawRows = (data.withdrawals || []).map((w) =>
        '<article class="approval">' +
        '  <div class="top"><h3>' + esc(w.name) + ' 提现 ' + Number(w.amount).toFixed(2) + ' 元</h3>' +
        '<span class="status ' + (w.status === '已批准' ? 'pass' : w.status === '已驳回' ? 'reject' : 'wait') + '">' + esc(w.status) + '</span></div>' +
        '  <p>' + esc(w.reason) + ' · ' + esc(w.channel) + ' ' + esc(w.accountNo) + '</p>' +
        '  <div class="foot"><span>申请 ' + esc(w.time) + '</span></div>' +
        (w.status === '待审批'
          ? '<div class="ap-ops">' +
            '<button class="btn btn-sm" type="button" data-wapp="' + esc(w.id) + '">批准转出</button>' +
            '<button class="btn btn-sm btn-danger" type="button" data-wrej="' + esc(w.id) + '">驳回</button></div>'
          : (w.reply ? '<p class="adm-reply">意见：' + esc(w.reply) + '（' + esc(w.approver || '') + '）</p>' : '')) +
        '</article>').join('');

      const receiptRows = (data.receipts || []).map((r) =>
        '<tr><td class="nw">' + esc(r.name) + '<br><span class="tiny muted">' + esc(r.account) + ' · ' + esc(r.role || '') + '</span></td>' +
        '<td>' + esc(r.className || '—') + '</td>' +
        '<td>' + esc(r.item) + '<br><span class="tiny muted">' + esc(r.type) + ' · ' + esc(r.year) + '</span></td>' +
        '<td class="num">¥ ' + Number(r.amount || 0).toFixed(2) + '</td>' +
        '<td class="nw">' + esc(r.channel || '') + '<br><span class="tiny muted">' + esc(r.orderNo || '') + '</span></td>' +
        '<td class="nw">' + esc(r.paidAt || '') + (r.paidBy && r.paidBy !== r.account ? '<br><span class="tiny muted">代收 ' + esc(r.paidBy) + '</span>' : '') + '</td></tr>').join('');

      const refundRows = (data.refunds || []).map((r) =>
        '<tr><td class="nw">' + esc(r.name) + '<br><span class="tiny muted">' + esc(r.account) + '</span></td>' +
        '<td>' + esc(r.item) + '<br><span class="tiny muted">' + esc(r.year) + '</span></td>' +
        '<td class="num">− ¥ ' + Number(r.amount || 0).toFixed(2) + '</td>' +
        '<td class="nw">' + esc(r.refundAt || '') + '</td>' +
        '<td>' + esc(r.refundBy || '') + '<br><span class="tiny muted">' + esc(r.refundReason || '') + '</span></td></tr>').join('');

      const feeYearRows = (data.feeYears || []).map((y) =>
        '<tr><td class="nw">' + esc(y.year) + '</td><td class="num">¥ ' + Number(y.total || 0).toFixed(2) + '</td>' +
        '<td class="num">¥ ' + Number(y.paid || 0).toFixed(2) + '</td>' +
        '<td class="num">¥ ' + Number(y.unpaid || 0).toFixed(2) + '</td>' +
        '<td class="num">' + esc(y.unpaidCount || 0) + '</td></tr>').join('');

      const people = data.peopleAccounts || [];
      const peopleRows = people.map((p) =>
        '<tr data-fin-person data-role="' + esc(p.role) + '" data-search="' + esc((p.name || '') + ' ' + (p.account || '') + ' ' + (p.dept || '') + ' ' + (p.className || '')) + '">' +
        '<td class="nw"><b>' + esc(p.name || '未命名') + '</b><br><span class="tiny muted">' + esc(p.account || '—') + ' · ' + esc(p.role || '') + '</span></td>' +
        '<td class="nw">' + esc(p.dept || p.className || '—') + '</td>' +
        '<td class="nw">' + esc(p.cardNo || '未开卡') + '<br><span class="tiny muted">' + esc(p.cardStatus || '—') + '</span></td>' +
        '<td class="num"><b>¥ ' + Number(p.cardBalance || 0).toFixed(2) + '</b></td>' +
        '<td class="num">¥ ' + Number(p.cardIn || 0).toFixed(2) + '</td>' +
        '<td class="num" style="color:#b45309">¥ ' + Number(p.cardSpent || 0).toFixed(2) + '</td>' +
        '<td class="num">¥ ' + Number(p.feePaid || 0).toFixed(2) + '</td>' +
        '<td class="num">' + (Number(p.feeUnpaidCount || 0) > 0
          ? '<span class="status wait">' + esc(p.feeUnpaidCount) + ' 笔 · ¥ ' + Number(p.feeUnpaid || 0).toFixed(2) + '</span>'
          : '<span class="status paid">已结清</span>') + '</td>' +
        '<td class="nw"><button class="btn btn-sm btn-ghost" type="button" data-fin-detail="' + esc(p.account) + '">查看流水</button></td></tr>').join('');

      return '' +
        '<div class="adm-head"><div><h1>财务处后台</h1>' +
        '<p class="small muted">学校总余额 · 缴费收入流水 · 工资批次审批发放 · 余额提现审批</p></div>' +
        '<button class="btn btn-sm" type="button" id="fin-export">导出台账 Excel</button></div>' +
        '<div class="affair-kpi">' +
        '  <div class="affair-cell"><b>¥ ' + Number(data.balance || 0).toFixed(2) + '</b><span>学校总余额（全部学年累计）</span></div>' +
        '  <div class="affair-cell"><b>¥ ' + Number(data.feeIncome || 0).toFixed(0) + '</b><span>已收缴费</span></div>' +
        '  <div class="affair-cell"><b>¥ ' + Number(data.feeUnpaid || 0).toFixed(0) + '</b><span>待收缴费</span></div>' +
        '  <div class="affair-cell"><b>' + (data.feePaidCount || 0) + '/' + ((data.feePaidCount || 0) + (data.feeUnpaidCount || 0)) + '</b><span>已缴笔数</span></div>' +
        '  <div class="affair-cell"><b>¥ ' + Number(data.feeRefund || 0).toFixed(0) + '</b><span>已退费（' + (data.feeRefundCount || 0) + ' 笔）</span></div>' +
        '  <div class="affair-cell"><b>' + data.salaryPending + '</b><span>待发工资单</span></div>' +
        '  <div class="affair-cell"><b>' + pendingReqs.length + '</b><span>待审工资批次</span></div>' +
        '  <div class="affair-cell"><b>' + data.withdrawPending + '</b><span>待批提现</span></div>' +
        '</div>' +
        '<p class="tiny muted" style="margin:-4px 0 12px">余额口径：期初 ¥ ' + Number(data.opening || 0).toFixed(0) + ' + 已收缴费 ¥ ' + Number(data.feeIncome || 0).toFixed(0) +
        '（退费 ¥ ' + Number(data.feeRefund || 0).toFixed(0) + ' 已从已收中剔除）' +
        ' − 已发工资及提现 ¥ ' + Number((Number(data.paidSalary || 0) + Number(data.paidWithdraw || 0))).toFixed(0) + '。</p>' +
        '<div class="section"><h2>个人余额与消费台账</h2><span class="small muted">按人核对校园卡余额、累计消费、缴费与工资，点击「查看流水」可下钻明细</span></div>' +
        '<div class="affair-kpi">' +
        '  <div class="affair-cell"><b>¥ ' + Number(data.cardBalanceTotal || 0).toFixed(2) + '</b><span>全员校园卡余额</span></div>' +
        '  <div class="affair-cell"><b>¥ ' + Number(data.cardInTotal || 0).toFixed(2) + '</b><span>累计入账</span></div>' +
        '  <div class="affair-cell"><b>¥ ' + Number(data.cardSpentTotal || 0).toFixed(2) + '</b><span>累计消费 / 支出</span></div>' +
        '  <div class="affair-cell"><b>' + people.length + '</b><span>台账人数</span></div>' +
        '</div>' +
        '<div class="gov-form" style="margin:10px 0">' +
        '  <div class="field"><label>搜索人员</label><input class="input" id="fin-person-search" placeholder="姓名 / 学号 / 工号 / 部门"></div>' +
        '  <div class="field"><label>角色</label><select class="input" id="fin-person-role"><option value="">全部角色</option><option>学生</option><option>教师</option><option>职工</option><option>管理员</option><option>财务处</option></select></div>' +
        '  <div class="field"><label>&nbsp;</label><button class="btn btn-ghost" type="button" id="fin-person-reset">重置筛选</button></div>' +
        '</div>' +
        '<div class="tbl-wrap"><table class="lib-table fin-person-table" style="min-width:1080px"><thead><tr><th>人员</th><th>班级 / 部门</th><th>校园卡</th>' +
        '<th class="num">剩余余额</th><th class="num">累计入账</th><th class="num">累计消费</th><th class="num">累计缴费</th><th class="num">待缴账单</th><th>操作</th></tr></thead><tbody>' +
        (peopleRows || '<tr><td colspan="9">暂无人员财务台账</td></tr>') + '</tbody></table></div>' +
        (feeYearRows
          ? '<div class="section"><h2>分学年缴费汇总</h2><span class="small muted">与后台缴费面板、学生缴费页同一口径</span></div>' +
            '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>学年</th><th class="num">应缴</th><th class="num">已收</th><th class="num">待收</th><th class="num">未缴笔数</th></tr></thead><tbody>' +
            feeYearRows + '</tbody></table></div>'
          : '') +
        '<div class="section"><h2>缴费收入流水（最近 ' + (data.receipts || []).length + ' 笔）</h2><span class="small muted">缴费成功后实时进入财务处，含代收人与订单号，可按班级与项目核对</span></div>' +
        '<div class="tbl-wrap"><table class="lib-table" style="min-width:820px"><thead><tr><th>缴费人</th><th>班级</th><th>项目</th><th class="num">金额</th><th>渠道 / 订单号</th><th>时间</th></tr></thead><tbody>' +
        (receiptRows || '<tr><td colspan="6">还没有缴费记录</td></tr>') + '</tbody></table></div>' +
        (refundRows
          ? '<div class="section"><h2>退费记录（' + (data.refundCount || 0) + ' 笔）</h2><span class="small muted">退费已冲减学校余额，记录保留可追溯</span></div>' +
            '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>缴费人</th><th>项目</th><th class="num">冲减金额</th><th>退费时间</th><th>经办 / 原因</th></tr></thead><tbody>' +
            refundRows + '</tbody></table></div>'
          : '') +
        '<div class="section"><h2>工资发放审批（管理处推送）</h2><span class="small muted">' +
        pendingReqs.length + ' 批待审批 · 批准后计入学校支出并自动标记工资单已发放</span></div>' +
        (payrollCards || '<p class="empty">管理处还没有推送工资明细</p>') +
        '<div class="section"><h2>NFC 余额提现审批</h2><span class="small muted">审批余额去向：银行卡 / 第三方支付</span></div>' +
        (withdrawRows || '<p class="empty">暂无提现申请</p>');
    },

    mounted() {
      const finExport = $('#fin-export');
      finExport && finExport.addEventListener('click', async () => {
        finExport.disabled = true;
        await App.exportLedger('财务');
        finExport.disabled = false;
      });
      const personSearch = $('#fin-person-search');
      const personRole = $('#fin-person-role');
      const applyPersonFilter = () => {
        const keyword = personSearch ? personSearch.value.trim().toLowerCase() : '';
        const role = personRole ? personRole.value : '';
        $$('[data-fin-person]').forEach((tr) => {
          const hitKeyword = !keyword || (tr.dataset.search || '').toLowerCase().includes(keyword);
          const hitRole = !role || tr.dataset.role === role;
          tr.hidden = !(hitKeyword && hitRole);
        });
      };
      personSearch && personSearch.addEventListener('input', applyPersonFilter);
      personRole && personRole.addEventListener('change', applyPersonFilter);
      $('#fin-person-reset') && $('#fin-person-reset').addEventListener('click', () => {
        if (personSearch) personSearch.value = '';
        if (personRole) personRole.value = '';
        applyPersonFilter();
      });
      $$('[data-fin-detail]').forEach((b) => b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          const d = await Api.get('/finance/account?account=' + encodeURIComponent(b.dataset.finDetail), false);
          const p = d.person || {};
          const recordRows = (d.records || []).slice(0, 40).map((r) =>
            '<tr><td class="nw">' + esc(r.time || '') + '</td><td>' + esc(r.title || '') + '</td>' +
            '<td class="num" style="color:' + (Number(r.amount) < 0 ? '#b45309' : '#15803d') + '">' +
            (Number(r.amount) < 0 ? '− ' : '+ ') + '¥ ' + Math.abs(Number(r.amount || 0)).toFixed(2) + '</td></tr>').join('');
          const billRows = (d.bills || []).slice(0, 40).map((r) =>
            '<tr><td>' + esc(r.item || '') + '<br><span class="tiny muted">' + esc(r.year || '') + ' · ' + esc(r.type || '') + '</span></td>' +
            '<td class="num">¥ ' + Number(r.amount || 0).toFixed(2) + '</td>' +
            '<td class="nw"><span class="status ' + (r.status === '已缴' ? 'paid' : r.status === '已退费' ? 'reject' : 'wait') + '">' + esc(r.status || '') + '</span></td>' +
            '<td class="nw">' + esc(r.channel || '—') + '<br><span class="tiny muted">' + esc(r.paidAt || r.orderNo || '') + '</span></td></tr>').join('');
          const payRows = (d.payroll || []).slice(0, 12).map((r) =>
            '<tr><td class="nw">' + esc(r.month || '') + '</td><td class="num">¥ ' + Number(r.gross || 0).toFixed(2) + '</td>' +
            '<td class="num">¥ ' + Number(r.housing || 0).toFixed(2) + '</td><td class="num"><b>¥ ' + Number(r.net || 0).toFixed(2) + '</b></td>' +
            '<td class="nw">' + esc(r.status || '') + '</td></tr>').join('');
          modal({ title: p.name || '个人财务流水', body:
            '<div class="kv-box">' +
            '<p><b>账号 / 角色</b><span>' + esc(p.account || '—') + ' · ' + esc(p.role || '') + '</span></p>' +
            '<p><b>班级 / 部门</b><span>' + esc(p.dept || p.className || '—') + '</span></p>' +
            '<p><b>校园卡余额</b><span>¥ ' + Number(p.cardBalance || 0).toFixed(2) + '</span></p>' +
            '<p><b>累计入账 / 消费</b><span>¥ ' + Number(p.cardIn || 0).toFixed(2) + ' / ¥ ' + Number(p.cardSpent || 0).toFixed(2) + '</span></p>' +
            '<p><b>累计缴费 / 待缴</b><span>¥ ' + Number(p.feePaid || 0).toFixed(2) + ' / ¥ ' + Number(p.feeUnpaid || 0).toFixed(2) + '</span></p></div>' +
            '<div class="section"><h2>校园卡流水（最近 40 条）</h2></div>' +
            '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>时间</th><th>事项</th><th class="num">金额</th></tr></thead><tbody>' +
            (recordRows || '<tr><td colspan="3">暂无校园卡流水</td></tr>') + '</tbody></table></div>' +
            '<div class="section"><h2>缴费账单</h2></div>' +
            '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>项目</th><th class="num">金额</th><th>状态</th><th>渠道 / 时间</th></tr></thead><tbody>' +
            (billRows || '<tr><td colspan="4">暂无缴费账单</td></tr>') + '</tbody></table></div>' +
            '<div class="section"><h2>工资记录</h2></div>' +
            '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>月份</th><th class="num">应发</th><th class="num">代扣</th><th class="num">实发</th><th>状态</th></tr></thead><tbody>' +
            (payRows || '<tr><td colspan="5">暂无工资记录</td></tr>') + '</tbody></table></div>',
            actions: [{ label: '关闭', value: 1 }] });
        } catch (e) {
          toast(e.message);
        } finally {
          b.disabled = false;
        }
      }));
      $$('[data-pay]').forEach((b) => b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          await Api.post('/salaries/' + b.dataset.pay + '/pay', {});
          toast('工资已发放至本人 NFC 校园卡');
          App.refresh();
        } catch (e) { toast(e.message); b.disabled = false; }
      }));
      $$('[data-wapp]').forEach((b) => b.addEventListener('click', async () => {
        try {
          await Api.post('/withdrawals/' + b.dataset.wapp + '/approve', { approver: myName() });
          toast('已批准转出');
          App.refresh();
        } catch (e) { toast(e.message); }
      }));
      $$('[data-pw-pass]').forEach((b) => b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          await Api.post('/payroll/approve/' + b.dataset.pwPass, { operator: myName() });
          toast('工资已批准发放，支出已计入学校账户');
          App.refresh();
        } catch (e) { toast(e.message); b.disabled = false; }
      }));
      $$('[data-pw-rej]').forEach((b) => b.addEventListener('click', async () => {
        const reply = await askReply('驳回工资发放', '请填写驳回原因');
        if (reply === null) return;
        try {
          await Api.post('/payroll/reject/' + b.dataset.pwRej, { operator: myName(), reply });
          toast('已驳回该批工资');
          App.refresh();
        } catch (e) { toast(e.message); }
      }));
      $$('[data-wrej]').forEach((b) => b.addEventListener('click', async () => {
        const reply = await askReply('驳回提现申请', '请填写驳回原因');
        if (reply === null) return;
        if (!reply) { toast('驳回需填写原因'); return; }
        try {
          await Api.post('/withdrawals/' + b.dataset.wrej + '/reject', { approver: myName(), reply });
          toast('已驳回');
          App.refresh();
        } catch (e) { toast(e.message); }
      }));
    }
  };
})();

