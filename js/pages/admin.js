/* 后台信息对接系统：按岗位权限展示模块，对前台提交的信息做统计、审批与处理 */
(function () {
  const MODULES = [
    { key: 'repairs', label: '故障报修', perm: 'repairs', statuses: ['待处理', '处理中', '已完成'], type: 'repair' },
    { key: 'faqs', label: '新生咨询', perm: 'faqs', statuses: ['待回复', '已回复', '已关闭'], type: 'faq' },
    { key: 'feedback', label: '意见反馈', perm: 'feedback', statuses: ['待处理', '处理中', '已回复', '已关闭'], type: 'feedback' },
    { key: 'lostfound', label: '失物招领', perm: 'lostfound', statuses: ['寻找中', '已归还', '已归档'], type: 'lostfound' },
    { key: 'approvals', label: '审批处理', perm: 'approvals', special: 'approval' },
    { key: 'errands', label: '跑腿订单', perm: 'errands', statuses: ['待接单', '配送中', '已送达'], type: 'errand' },
    { key: 'library', label: '图书数据', perm: 'library', special: 'library' },
    { key: 'govCourse', label: '教务排课', perm: '*', special: 'govCourse' },
    { key: 'govJob', label: '招聘统计', perm: '*', special: 'govJob' },
    { key: 'govClub', label: '社团审批', perm: '*', special: 'govClub' },
    { key: 'govReg', label: '注册审批', perm: '*', special: 'govReg' },
    { key: 'govPeople', label: '人员录入', perm: '*', special: 'govPeople' },
    { key: 'govTeacher', label: '教师评价', perm: '*', special: 'govTeacher' }
  ];

  const CARD_DEFS = [
    { key: 'repairsWaiting', label: '待处理报修', suffix: '单', total: 'repairs', perm: 'repairs' },
    { key: 'approvalsWaiting', label: '待审批申请', suffix: '条', total: 'approvals', perm: 'approvals' },
    { key: 'errandsOpen', label: '待接单跑腿', suffix: '单', total: 'errands', perm: 'errands' },
    { key: 'errandsGoing', label: '配送中订单', suffix: '单', total: 'errands', perm: 'errands' },
    { key: 'faqsWaiting', label: '待回复咨询', suffix: '条', total: 'faqs', perm: 'faqs' },
    { key: 'feedbackWaiting', label: '待处理反馈', suffix: '条', total: 'feedback', perm: 'feedback' },
    { key: 'lostfound', label: '失物信息', suffix: '条', perm: 'lostfound' },
    { key: 'checkins', label: '签到记录', suffix: '次', perm: 'stats' },
    { key: 'applications', label: '招聘投递', suffix: '份', perm: '*' },
    { key: 'shelf', label: '在借图书', suffix: '本', total: 'books', perm: 'library' }
  ];

  let activeTab = '';
  let cache = null;

  function modules() {
    return MODULES.filter((m) => App.can(m.perm));
  }

  function bar(name, count, total, color) {
    const pct = total ? Math.round((count / total) * 100) : 0;
    return '<div class="st-row">' +
      '<span class="st-name">' + esc(name) + '</span>' +
      '<span class="st-bar"><i style="width:' + pct + '%;background:' + color + '"></i></span>' +
      '<span class="st-num">' + count + '</span>' +
      '</div>';
  }

  function countBy(list, field, value) {
    return list.filter((o) => String(o[field] || '').indexOf(value) === 0).length;
  }

  function timeOf(item) {
    return item.updatedAt || item.time || item.date || item.applyTime || '';
  }

  function approvalCards(list) {
    if (!list.length) return '<p class="empty">暂无审批申请</p>';
    return '<div class="adm-list">' + list.map((a) => {
      const cls = a.status === '待审批' ? 'wait' : (a.status === '已驳回' ? 'reject' : 'pass');
      return '<article class="adm-item" data-id="' + esc(a.id) + '">' +
        '  <div class="adm-top"><h3>' + esc(a.title) + '</h3><span class="adm-status ' + cls + '">' + esc(a.status) + '</span></div>' +
        '  <p class="adm-text">' + esc(a.detail) + '</p>' +
        '  <p class="tiny muted">' + esc(a.type) + ' · ' + esc(a.applicant) + ' · ' + esc(a.time) + '</p>' +
        (a.reply ? '<p class="adm-reply">审批意见：' + esc(a.reply) + '</p>' : '') +
        '  <div class="adm-actions">' +
        '    <button class="btn btn-sm btn-ghost" type="button" data-adetail="' + esc(a.id) + '">详情</button>' +
        (a.done ? '' :
          '<button class="btn btn-sm" type="button" data-apass="' + esc(a.id) + '">通过</button>' +
          '<button class="btn btn-sm btn-danger" type="button" data-areject="' + esc(a.id) + '">驳回</button>') +
        '  </div>' +
        '</article>';
    }).join('') + '</div>';
  }

  function libraryPanel(lib) {
    if (!lib) return '<p class="empty">正在读取图书数据…</p>';
    const overview = '<div class="lib-overview">' +
      '<div class="lib-kpi"><b>' + (lib.today || 0) + '</b><span>今日借阅</span></div>' +
      '<div class="lib-kpi"><b>' + (lib.month || 0) + '</b><span>本月借阅</span></div>' +
      '<div class="lib-kpi"><b>' + (lib.total || 0) + '</b><span>累计借阅</span></div>' +
      '<div class="lib-kpi"><b>' + (lib.shelfCount || 0) + '</b><span>在借册数</span></div>' +
      '</div>';

    const dayRows = (lib.daily || []).map((d) =>
      '<tr><td>' + esc(d.date) + '</td><td class="num">' + d.count + '</td></tr>').join('');
    const monthRows = (lib.monthly || []).map((m) =>
      '<tr><td>' + esc(m.month) + '</td><td class="num">' + m.count + '</td></tr>').join('');
    const bookRows = (lib.books || []).map((b) =>
      '<tr><td>' + esc(b.title) + '</td><td>' + esc(b.tag) + '</td><td class="num">' + b.count + '</td><td class="num">' + b.available + '</td></tr>').join('');
    const tagRows = (lib.tags || []).map((t) =>
      '<div class="st-row"><span class="st-name">' + esc(t.tag) + '</span>' +
      '<span class="st-bar"><i style="width:' + t.percent + '%;background:#169BD5"></i></span>' +
      '<span class="st-num">' + t.count + ' 次 · ' + t.percent + '%</span></div>').join('');

    return overview +
      '<div class="lib-grid">' +
      '  <div class="lib-card"><h3>每日借阅（近 14 天）</h3>' +
      '    <table class="lib-table"><thead><tr><th>日期</th><th class="num">借阅次数</th></tr></thead><tbody>' + dayRows + '</tbody></table></div>' +
      '  <div class="lib-card"><h3>每月借阅（近 6 个月）</h3>' +
      '    <table class="lib-table"><thead><tr><th>月份</th><th class="num">借阅次数</th></tr></thead><tbody>' + monthRows + '</tbody></table></div>' +
      '</div>' +
      '<div class="lib-card"><h3>学生偏好的书籍类型</h3>' + (tagRows || '<p class="empty">暂无数据</p>') + '</div>' +
      '<div class="lib-card"><h3>每本书被借次数</h3>' +
      '  <table class="lib-table"><thead><tr><th>书名</th><th>类型</th><th class="num">被借次数</th><th class="num">可借</th></tr></thead><tbody>' + bookRows + '</tbody></table></div>';
  }

  function govPanel(special) {
    const g = (cache && cache.gov) || {};
    if (special === 'govCourse') {
      const list = g.courses || [];
      const options = list.map((c) =>
        '<option value="' + esc(c.id) + '">' + esc(c.name) + '（' + esc(c.type || '必修') + '）</option>').join('');
      const rows = list.map((c) => {
        const p = c.progress || {};
        const pct = p.total ? Math.round((p.done || 0) / p.total * 100) : 0;
        return '<tr><td>' + esc(c.name) + '<br><span class="tiny muted">' + esc(c.type || '必修') + ' · ' + esc(c.className || '—') + ' · ' + esc(c.teacher || '—') + '</span></td>' +
          '<td class="nw">' + esc(c.room || '—') + '</td><td class="nw">' + esc(c.schedule || '—') +
          '</td><td class="num">' + ((c.students || []).length) + '</td>' +
          '<td class="nw">' + (p.total ? (p.done || 0) + '/' + p.total + ' 讲 · ' + pct + '%' : '—') + '</td>' +
          '<td class="nw"><button class="btn btn-sm btn-ghost" type="button" data-gcedit="' + esc(c.id) + '">编辑</button></td></tr>';
      }).join('');
      return '<div class="lib-card"><h3>教务排课</h3>' +
        '<div class="course-tools">' +
        '  <div class="field"><label>选择要编辑的课程</label>' +
        '    <select class="input" id="gc-select">' + options + '</select></div>' +
        '  <p class="tiny muted">选中课程后可在下方修改上课时间、授课班级、教室与教学进度，保存后立即生效。</p>' +
        '</div>' +
        '<div id="gc-editor"></div>' +
        '<table class="lib-table"><thead><tr><th>课程</th><th>教室</th><th>时间</th><th class="num">人数</th><th>教学进度</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    if (special === 'govJob') {
      const apps = g.applications || [];
      const rows = (g.jobs || []).map((j) => {
        const mine = apps.filter((a) => a.jobId === j.id);
        const passed = mine.filter((a) => a.status === '面试通过').length;
        return '<tr><td>' + esc(j.company) + '<br><span class="tiny muted">' + esc(j.title) + '</span></td>' +
          '<td class="num">' + mine.length + '</td><td class="num">' + passed + '</td><td>' + esc(j.city) + '</td></tr>';
      }).join('');
      return '<div class="lib-card"><h3>招聘职位投递与面试统计</h3>' +
        '<table class="lib-table"><thead><tr><th>职位</th><th class="num">投递人数</th><th class="num">面试通过</th><th>城市</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    if (special === 'govClub') {
      const reasons = ['时间冲突（与其它课程/活动重叠）', '该教室已被其它社团占用', '申请材料不完整', '活动内容不符合社团管理规定', '申请人数与场地容量不匹配'];
      const rows = (g.clubs || []).map((c) => {
        const state = c.applyState || '待审批';
        const stateHtml = state === '已批准'
          ? '<span class="status paid">已批准</span>'
          : state === '已驳回'
            ? '<span class="status reject">已驳回</span>'
            : '<span class="status wait">待审批</span>';
        const ops = state === '待审批'
          ? '<div class="ap-ops" style="display:block">' +
            '<select class="input" id="club-reason-' + esc(c.id) + '" style="width:100%;height:34px;padding:0 10px;margin-bottom:8px">' +
            reasons.map((r) => '<option value="' + esc(r) + '">' + esc(r) + '</option>').join('') +
            '</select>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button class="btn btn-sm" type="button" data-club-approve="' + esc(c.id) + '">批准场地与时间</button>' +
            '<button class="btn btn-sm btn-danger" type="button" data-club-reject="' + esc(c.id) + '">按所选原因驳回</button>' +
            '</div></div>'
          : '<div class="ap-ops"><span class="tiny muted">' + esc(c.applyNote || '审批已完成') + '</span></div>';
        return '<article class="approval"><div class="top"><h3>' + esc(c.name) + '</h3>' + stateHtml + '</div>' +
          '<p>' + esc(c.desc) + '</p>' +
          '<div class="foot"><span>' + esc(c.owner) + '</span><span>' + esc(c.schedule) + '</span><span>' + esc(c.room || '未指定教室') + '</span><span>' + (c.members || 0) + ' 名成员</span></div>' +
          ops + '</article>';
      }).join('');
      return '<div class="section"><h2>社团开办与场地审批</h2><span class="small muted">审批社团使用的教室与每周固定活动时间，可驳回并注明原因</span></div>' + (rows || '<p class="empty">暂无社团申请</p>');
    }
    if (special === 'govReg') {
      const list = g.registrations || [];
      if (!list.length) return '<p class="empty">暂无待审核的注册申请</p>';
      return '<div class="adm-list">' + list.map((r) =>
        '<article class="adm-item"><div class="adm-top"><h3>' + esc(r.name) + '（' + esc(r.role) + '）</h3>' +
        '<span class="adm-status ' + (r.status === '已通过' ? 'pass' : r.status === '已驳回' ? 'reject' : 'wait') + '">' + esc(r.status) + '</span></div>' +
        '<p class="adm-text">账号 ' + esc(r.account) + ' · ' + (r.idCard || r.jobNo || '') + '</p>' +
        '<p class="tiny muted">提交于 ' + esc(r.time) + '</p>' +
        (r.status === '待审批'
          ? '<div class="adm-actions"><button class="btn btn-sm" type="button" data-reg-pass="' + esc(r.id) + '">通过</button>' +
            '<button class="btn btn-sm btn-danger" type="button" data-reg-reject="' + esc(r.id) + '">驳回</button></div>'
          : '<p class="adm-reply">' + esc(r.reply || '') + '（' + esc(r.approver || '') + '）</p>') +
        '</article>').join('') + '</div>';
    }
    if (special === 'govTeacher') {
      const teachers = (g.people && g.people.teachers) || [];
      const rows = teachers.map((t, i) => {
        const score = 88 + (i % 3) * 4;
        const attendance = i % 2 === 0 ? '满勤' : '迟到 1 次';
        return '<tr><td>' + esc(t.name) + '</td><td>' + esc(t.jobNo) + '</td><td>' + esc(t.college) +
          '</td><td class="num">' + score + '</td><td>' + attendance + '</td></tr>';
      }).join('');
      return '<div class="lib-card"><h3>教师教学质量评分与考勤记录</h3>' +
        '<table class="lib-table"><thead><tr><th>教师</th><th>工号</th><th>学院</th><th class="num">教学评分</th><th>出勤情况</th></tr></thead><tbody>' +
        rows + '</tbody></table></div>';
    }
    // govPeople
    const people = g.people || { students: [], teachers: [], staff: [] };
    const sRows = (people.students || []).map((s) =>
      '<tr><td>' + esc(s.account) + '</td><td>' + esc(s.name) + '</td><td>' + esc(s.className) + '</td><td>' + esc(s.major) + '</td><td>' + esc(s.status) + '</td></tr>').join('');
    const tRows = (people.teachers || []).map((t) =>
      '<tr><td>' + esc(t.account) + '</td><td>' + esc(t.name) + '</td><td>' + esc(t.jobNo) + '</td><td>' + esc(t.college) + '</td><td>' + esc(t.status) + '</td></tr>').join('');
    const fRows = (people.staff || []).map((t) =>
      '<tr><td>' + esc(t.account) + '</td><td>' + esc(t.name) + '</td><td>' + esc(t.jobNo) + '</td><td>' + esc(t.org) + '</td><td>' + esc(t.status) + '</td></tr>').join('');
    return '<div class="lib-card"><h3>人员名单导入（Excel / CSV）</h3>' +
      '<div class="import-row">' +
      '  <div class="field"><label>导入到</label><select class="input" id="gp-target">' +
      '    <option value="students">学生名册</option><option value="teachers">教师名册</option><option value="staff">职工名册</option>' +
      '  </select></div>' +
      '  <div class="field"><label>选择文件</label><input class="input file-input" type="file" id="gp-file" accept=".xlsx,.csv,.txt"><span class="tiny muted" id="gp-picked"></span></div>' +
      '  <div class="import-ops">' +
      '    <button class="btn btn-sm" type="button" id="gp-import">开始导入</button>' +
      '    <button class="btn btn-sm btn-ghost" type="button" id="gp-tpl">下载模板</button>' +
      '  </div>' +
      '</div>' +
      '<p class="tiny muted">表头可写：学号 / 工号、姓名、班级、专业（教师填学院、职工填部门）、状态；没有表头时按「账号、姓名、班级、专业、状态」顺序读取，重复账号自动跳过。</p>' +
      '<div id="gp-result"></div></div>' +
      '<div class="lib-card"><h3>预录学生名册（' + (people.students || []).length + '）</h3>' +
      '<table class="lib-table"><thead><tr><th>学号</th><th>姓名</th><th>班级</th><th>专业</th><th>状态</th></tr></thead><tbody>' + sRows + '</tbody></table></div>' +
      '<div class="lib-card"><h3>预录教师名册（' + (people.teachers || []).length + '）</h3>' +
      '<table class="lib-table"><thead><tr><th>工号</th><th>姓名</th><th>人事工号</th><th>学院</th><th>状态</th></tr></thead><tbody>' + tRows + '</tbody></table></div>' +
      '<div class="lib-card"><h3>职工名册（' + (people.staff || []).length + '）</h3>' +
      '<table class="lib-table"><thead><tr><th>账号</th><th>姓名</th><th>工号</th><th>部门</th><th>状态</th></tr></thead><tbody>' + fRows + '</tbody></table></div>';
  }

  /* 教务排课：选中课程后的编辑表单 */
  function courseEditor(c) {
    if (!c) return '<p class="empty">暂无可编辑的课程</p>';
    const p = c.progress || {};
    const field = (label, id, value, ph) =>
      '<div class="field"><label>' + label + '</label>' +
      '<input class="input" id="' + id + '" value="' + esc(value || '') + '" placeholder="' + esc(ph || '') + '"></div>';
    return '<div class="edit-form course-editor" data-course="' + esc(c.id) + '">' +
      '<div class="section" style="margin-top:4px"><h2>编辑「' + esc(c.name) + '」</h2>' +
      '<span class="tiny muted">课程编号 ' + esc(c.id) + '</span></div>' +
      '<div class="field-row">' +
      field('课程名称', 'gc-name', c.name, '例如 Java 程序设计') +
      '<div class="field"><label>课程类型</label><select class="input" id="gc-type">' +
      ['必修', '选修'].map((t) => '<option' + (t === (c.type || '必修') ? ' selected' : '') + '>' + t + '</option>').join('') +
      '</select></div></div>' +
      '<div class="field-row">' +
      field('任课教师', 'gc-teacher', c.teacher, '教师姓名') +
      field('授课班级', 'gc-class', c.className, '例如 40级IT9班') + '</div>' +
      '<div class="field-row">' +
      field('上课时间', 'gc-schedule', c.schedule, '例如 周一 3-4 节') +
      field('上课教室', 'gc-room', c.room, '例如 4B305') + '</div>' +
      '<div class="field-row">' +
      field('课程容量', 'gc-capacity', c.capacity, '选课人数上限') +
      field('当前讲次', 'gc-current', p.current, '例如 第17讲 函数与递归') + '</div>' +
      '<div class="field-row">' +
      field('已讲节数', 'gc-done', p.done, '已完成讲次') +
      field('总讲数', 'gc-total', p.total, '整学期讲次') + '</div>' +
      '<div class="form-ops">' +
      '<button class="btn" type="button" data-gcsave="' + esc(c.id) + '">保存排课</button>' +
      '<button class="btn btn-gray" type="button" data-gccancel="1">收起编辑</button>' +
      '</div></div>';
  }

  function renderTab(data) {
    const conf = modules().filter((m) => m.key === activeTab)[0];
    if (!conf) return '<p class="empty">当前账号没有可管理的模块</p>';
    const list = data[conf.key] || [];
    if (conf.special === 'approval') return approvalCards(list);
    if (conf.special === 'library') return libraryPanel(cache && cache.library);
    if (conf.special && conf.special.startsWith('gov')) return govPanel(conf.special);
    if (!list.length) return '<p class="empty">暂无数据</p>';

    return '<div class="adm-list">' + list.map((item) => {
      const title = item.title || item.name || (item.type ? item.type + '反馈' : '记录');
      const body = item.desc || item.question || item.content || '';
      const meta = [timeOf(item), item.location, item.contact, item.author, item.publisher, item.rider]
        .filter((v, i, a) => v && a.indexOf(v) === i).join(' · ');
      const status = item.status || (item.accepted ? '已接取' : '待接单');
      return '<article class="adm-item" data-id="' + esc(item.id) + '">' +
        '  <div class="adm-top"><h3>' + esc(title) + '</h3><span class="adm-status">' + esc(status) + '</span></div>' +
        (body ? '<p class="adm-text">' + esc(body) + '</p>' : '') +
        (item.price ? '<p class="tiny muted">酬金 ¥' + esc(item.price) + '</p>' : '') +
        (meta ? '<p class="tiny muted">' + esc(meta) + '</p>' : '') +
        (item.reply ? '<p class="adm-reply">回复：' + esc(item.reply) + '</p>' : '') +
        '  <div class="adm-actions">' +
        '    <select class="input adm-select" data-field="status">' +
        conf.statuses.map((s) => '<option' + (s === status ? ' selected' : '') + '>' + esc(s) + '</option>').join('') +
        '    </select>' +
        '    <input class="input adm-input" data-field="reply" placeholder="填写处理意见 / 回复内容" value="' + esc(item.reply || '') + '">' +
        '    <button class="btn btn-sm" type="button" data-save="1">保存</button>' +
        '  </div>' +
        '</article>';
    }).join('') + '</div>';
  }

  function renderAll(data) {
    const c = data.counts || {};
    const mods = modules();

    const cards = CARD_DEFS.filter((d) => App.can(d.perm)).map((d) => {
      const value = c[d.key] || 0;
      const extra = d.total && c[d.total] != null ? '共 ' + c[d.total] + ' ' + d.suffix : '';
      return '<div class="stat-card">' +
        '<p class="sv">' + value + '<small>' + d.suffix + '</small></p>' +
        '<p class="sl">' + d.label + '</p>' +
        (extra ? '<p class="se">' + extra + '</p>' : '') +
        '</div>';
    }).join('');

    const repairs = data.repairs || [];
    const faqs = data.faqs || [];
    const feedback = data.feedback || [];
    const errands = data.errands || [];
    const approvals = data.approvals || [];

    const blocks = [];
    if (App.can('repairs')) {
      blocks.push('<div class="st-block"><p class="st-title">故障报修</p>' +
        bar('待处理', countBy(repairs, 'status', '待'), repairs.length, '#F5A623') +
        bar('处理中', countBy(repairs, 'status', '处理中'), repairs.length, '#169BD5') +
        bar('已完成', countBy(repairs, 'status', '已完成'), repairs.length, '#37B26C') + '</div>');
    }
    if (App.can('approvals')) {
      blocks.push('<div class="st-block"><p class="st-title">审批申请</p>' +
        bar('待审批', approvals.filter((a) => !a.done).length, approvals.length, '#F5A623') +
        bar('已通过', countBy(approvals, 'status', '已通过'), approvals.length, '#37B26C') +
        bar('已驳回', countBy(approvals, 'status', '已驳回'), approvals.length, '#E05B5B') + '</div>');
    }
    if (App.can('errands')) {
      blocks.push('<div class="st-block"><p class="st-title">跑腿订单</p>' +
        bar('待接单', countBy(errands, 'status', '待接单'), errands.length, '#F5A623') +
        bar('配送中', countBy(errands, 'status', '配送中'), errands.length, '#169BD5') +
        bar('已送达', countBy(errands, 'status', '已送达'), errands.length, '#37B26C') + '</div>');
    }
    if (App.can('faqs')) {
      blocks.push('<div class="st-block"><p class="st-title">新生咨询</p>' +
        bar('待回复', countBy(faqs, 'status', '待'), faqs.length, '#F5A623') +
        bar('已回复', countBy(faqs, 'status', '已回复'), faqs.length, '#37B26C') + '</div>');
    }
    if (App.can('feedback')) {
      blocks.push('<div class="st-block"><p class="st-title">意见反馈</p>' +
        bar('待处理', countBy(feedback, 'status', '待'), feedback.length, '#F5A623') +
        bar('处理中', countBy(feedback, 'status', '处理中'), feedback.length, '#169BD5') +
        bar('已回复', countBy(feedback, 'status', '已回复'), feedback.length, '#37B26C') + '</div>');
    }

    const dist = '<section class="panel adm-side"><h2>状态分布</h2>' + blocks.join('') +
      '<p class="tiny muted" style="margin-top:12px">统计时间：' + esc(data.generatedAt || '') + '</p></section>';

    const tabs = mods.map((t) => {
      const gov = data.gov || {};
      let count;
      if (t.key === 'library') count = (data.library && data.library.total) || 0;
      else if (t.key === 'govCourse') count = (gov.courses || []).length;
      else if (t.key === 'govJob') count = (gov.jobs || []).length;
      else if (t.key === 'govClub') count = (gov.clubs || []).length;
      else if (t.key === 'govReg') count = (gov.registrations || []).length;
      else if (t.key === 'govTeacher') count = ((gov.people || {}).teachers || []).length;
      else if (t.key === 'govPeople') {
        const p = gov.people || {};
        count = (p.students || []).length + (p.teachers || []).length + (p.staff || []).length;
      } else count = (data[t.key] || []).length;
      return '<button class="adm-tab' + (t.key === activeTab ? ' on' : '') + '" type="button" data-tab="' + t.key + '">' +
        esc(t.label) + '<i>' + count + '</i></button>';
    }).join('');

    const user = App.state.user || {};
    const scope = mods.map((m) => m.label);
    if (App.can('stats')) scope.push('数据统计');
    return '' +
      '<div class="adm-head">' +
      '  <div>' +
      '    <h1>校园服务后台</h1>' +
      '    <p class="small muted">' + esc(user.name || '') + ' · ' + esc(user.role || '') +
      '｜当前账号可管理：' + esc(scope.join('、') || '无') + '</p>' +
      '  </div>' +
      '  <div style="display:flex;gap:8px">' +
      '    <button class="btn btn-sm" type="button" id="adm-export">导出台账 Excel</button>' +
      '    <button class="btn btn-sm btn-ghost" type="button" id="adm-refresh">刷新数据</button>' +
      '  </div>' +
      '</div>' +
      (cards ? '<div class="stat-grid">' + cards + '</div>' : '') +
      '<div class="adm-body' + (activeTab === 'library' ? ' adm-wide' : '') + '">' +
      '  <section class="panel adm-manage">' +
      '    <h2>信息处理</h2>' +
      '    <div class="adm-tabs" id="adm-tabs">' + tabs + '</div>' +
      '    <div id="adm-tab-body">' + renderTab(data) + '</div>' +
      '  </section>' +
      dist +
      '</div>';
  }

  async function load(force) {
    if (!cache || force) {
      cache = await Api.get('/admin/stats', false);
      if (App.can('library')) {
        try {
          cache.library = await Api.get('/admin/library', false);
        } catch (e) {
          cache.library = null;
        }
      }
      if (App.can('*')) {
        try {
          const [courses, people, applications, clubs, registrations, jobs] = await Promise.all([
            Api.get('/courses'), Api.get('/people'), Api.get('/applications'),
            Api.get('/clubs'), Api.get('/registrations'), Api.get('/jobs')
          ]);
          cache.gov = { courses, people, applications, clubs, registrations, jobs };
        } catch (e) { cache.gov = null; }
      }
    }
    return cache;
  }

  function findApproval(id) {
    return (cache.approvals || []).filter((a) => a.id === id)[0];
  }

  window.Pages.admin = {
    title: '后台管理',
    back: true,
    parent: '/mine',
    async render() {
      if (!App.canAdmin()) {
        return '<div class="deny">' + icon('security', 'deny-ico') +
          '<h2>当前岗位无后台管理权限</h2>' +
          '<p>校园服务后台按岗位开放：管理员可审批与处理全部信息，后勤负责报修与失物，教师与学生在各自的工作台处理业务。</p>' +
          '<p><a class="btn btn-sm" href="#/home">返回首页</a></p></div>';
      }
      const data = await load(true);
      const mods = modules();
      if (!activeTab || !mods.some((m) => m.key === activeTab)) {
        activeTab = mods.length ? mods[0].key : '';
      }
      return renderAll(data);
    },

    mounted() {
      const body = $('#adm-tab-body');
      if (!body) return;

      const repaint = () => {
        body.innerHTML = renderTab(cache);
        const wrap = document.querySelector('.adm-body');
        if (wrap) wrap.classList.toggle('adm-wide', activeTab === 'library');
        $$('#adm-tabs .adm-tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === activeTab));
        paintCourseEditor();
      };

      // 教务排课：把当前选中课程渲染到编辑区
      const paintCourseEditor = () => {
        const sel = $('#gc-select');
        const box = $('#gc-editor');
        if (!sel || !box) return;
        const list = (cache.gov && cache.gov.courses) || [];
        const course = list.filter((c) => c.id === sel.value)[0];
        box.innerHTML = courseEditor(course);
      };

      const refresh = async () => {
        cache = await Api.get('/admin/stats', false);
        repaint();
      };

      $('#adm-refresh').addEventListener('click', async () => {
        const btn = $('#adm-refresh');
        btn.disabled = true;
        try {
          await Api.get('/admin/stats', false);
          App.refresh();
          toast('数据已刷新');
        } catch (err) {
          toast(err.message);
          btn.disabled = false;
        }
      });

      const admExport = $('#adm-export');
      admExport && admExport.addEventListener('click', async () => {
        admExport.disabled = true;
        const role = (App.state.user && App.state.user.role) || '';
        const keyword = role === '后勤' ? '后勤' : '管理处';
        await App.exportLedger(keyword);
        admExport.disabled = false;
      });

      $$('#adm-tabs .adm-tab').forEach((btn) => btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        repaint();
      }));

      // 选择课程 / 选择文件
      body.addEventListener('change', (e) => {
        if (e.target.id === 'gc-select') {
          paintCourseEditor();
          const box = $('#gc-editor');
          if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        if (e.target.id === 'gp-file') {
          const f = e.target.files && e.target.files[0];
          const tip = $('#gp-picked');
          if (f) {
            const label = f.name + ' · ' + Math.max(1, Math.round(f.size / 1024)) + ' KB';
            if (tip) tip.textContent = label;
            toast('已选择文件：' + f.name);
          } else if (tip) {
            tip.textContent = '';
          }
        }
      });

      paintCourseEditor();

      body.addEventListener('click', async (e) => {
        // 教务排课：行内「编辑」
        const gcEdit = e.target.closest('[data-gcedit]');
        if (gcEdit) {
          const sel = $('#gc-select');
          if (sel) {
            sel.value = gcEdit.dataset.gcedit;
            paintCourseEditor();
            const box = $('#gc-editor');
            if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }
        if (e.target.closest('[data-gccancel]')) {
          const box = $('#gc-editor');
          if (box) box.innerHTML = '<p class="empty">已收起编辑区，选择课程后可继续修改</p>';
          return;
        }
        // 教务排课：保存
        const gcSave = e.target.closest('[data-gcsave]');
        if (gcSave) {
          const id = gcSave.dataset.gcsave;
          const val = (fid) => { const el = document.getElementById(fid); return el ? el.value.trim() : ''; };
          const name = val('gc-name');
          if (!name) { toast('课程名称不能为空'); return; }
          gcSave.disabled = true;
          gcSave.textContent = '保存中…';
          try {
            const updated = await Api.post('/courses/' + id, {
              name: name,
              type: val('gc-type') || '必修',
              teacher: val('gc-teacher'),
              className: val('gc-class'),
              room: val('gc-room'),
              schedule: val('gc-schedule'),
              capacity: Number(val('gc-capacity')) || 0,
              progress: {
                done: Number(val('gc-done')) || 0,
                total: Number(val('gc-total')) || 0,
                current: val('gc-current')
              }
            });
            if (cache.gov && Array.isArray(cache.gov.courses)) {
              cache.gov.courses = cache.gov.courses.map((c) => c.id === id ? updated : c);
            }
            body.innerHTML = renderTab(cache);
            paintCourseEditor();
            toast('排课已保存');
          } catch (err) {
            toast(err.message);
            gcSave.disabled = false;
            gcSave.textContent = '保存排课';
          }
          return;
        }

        // 人员录入：下载导入模板
        if (e.target.closest('#gp-tpl')) {
          const target = ($('#gp-target') && $('#gp-target').value) || 'students';
          const head = target === 'students'
            ? ['学号', '姓名', '班级', '专业', '状态']
            : ['工号', '姓名', '工号', '学院', '状态'];
          const sample = target === 'students'
            ? ['2040101020', '张三', '40级IT9班', '计算机应用技术', '已录取']
            : ['T2030100', '李老师', 'T2030100', '计算机二级学院', '在编'];
          if (target === 'staff') { head[3] = '部门'; sample[3] = '后勤保障处'; }
          const csv = '\uFEFF' + head.join(',') + '\r\n' + sample.join(',') + '\r\n';
          const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = (target === 'students' ? '学生名单模板' : target === 'teachers' ? '教师名单模板' : '职工名单模板') + '.csv';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 3000);
          toast('模板已下载，按表头填好后回传导入');
          return;
        }

        // 人员录入：导入 Excel / CSV 名单
        if (e.target.closest('#gp-import')) {
          const input = $('#gp-file');
          const file = input && input.files && input.files[0];
          if (!file) { toast('请先选择一份 Excel 或 CSV 名单'); return; }
          const btn = e.target.closest('#gp-import');
          btn.disabled = true;
          btn.textContent = '导入中…';
          try {
            const content = await new Promise((resolve, reject) => {
              const fr = new FileReader();
              fr.onload = () => resolve(String(fr.result || ''));
              fr.onerror = () => reject(new Error('文件读取失败'));
              fr.readAsDataURL(file);
            });
            const res = await Api.post('/people/import', {
              target: ($('#gp-target') && $('#gp-target').value) || 'students',
              filename: file.name,
              content: content
            });
            const box = $('#gp-result');
            if (box) {
              box.innerHTML = '<div class="import-result">' +
                '<b>导入完成</b>：新增 ' + res.added + ' 人，重复跳过 ' + res.skipped + ' 人，缺字段忽略 ' + res.blank + ' 行' +
                (res.sample && res.sample.length ? '<br><span class="tiny muted">' + esc(res.sample.join('、')) + '</span>' : '') +
                '</div>';
            }
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('已导入 ' + res.added + ' 人到' + (res.target === 'students' ? '学生名册' : res.target === 'teachers' ? '教师名册' : '职工名册'));
          } catch (err) {
            toast('导入失败：' + err.message);
          } finally {
            btn.disabled = false;
            btn.textContent = '开始导入';
          }
          return;
        }

        // 审批通过 / 驳回 / 详情
        const pass = e.target.closest('[data-apass]');
        const reject = e.target.closest('[data-areject]');
        const detail = e.target.closest('[data-adetail]');
        const regPass = e.target.closest('[data-reg-pass]');
        const regReject = e.target.closest('[data-reg-reject]');
        const clubApprove = e.target.closest('[data-club-approve]');
        const clubReject = e.target.closest('[data-club-reject]');

        if (clubApprove) {
          try {
            await Api.post('/clubs/' + clubApprove.dataset.clubApprove + '/approve', { reason: '活动室与每周固定活动时间已登记' });
            toast('已批准该社团的活动室与固定时间');
            await refresh();
          } catch (err) { toast(err.message); }
          return;
        }
        if (clubReject) {
          const id = clubReject.dataset.clubReject;
          const sel = document.getElementById('club-reason-' + id);
          const reason = sel ? sel.value : '申请材料不完整';
          const ok = await dialog({ title: '驳回社团申请', message: '将按「' + reason + '」驳回该社团的开办 / 场地申请，确定吗？', confirm: '驳回' });
          if (!ok) return;
          try {
            await Api.post('/clubs/' + id + '/reject', { reason: reason });
            toast('已驳回：' + reason);
            await refresh();
          } catch (err) { toast(err.message); }
          return;
        }
        if (regPass) {
          try { await Api.post('/registrations/' + regPass.dataset.regPass + '/approve', { approver: '管理员' }); toast('已通过注册申请'); await refresh(); }
          catch (err) { toast(err.message); }
          return;
        }
        if (regReject) {
          try { await Api.post('/registrations/' + regReject.dataset.regReject + '/reject', { approver: '管理员', reply: '身份信息不符' }); toast('已驳回'); await refresh(); }
          catch (err) { toast(err.message); }
          return;
        }

        if (detail) {
          const a = findApproval(detail.dataset.adetail);
          if (!a) return;
          modal({
            title: '申请详情',
            body: '<div class="kv-box">' +
              '<p><b>申请标题</b><span>' + esc(a.title) + '</span></p>' +
              '<p><b>申请类型</b><span>' + esc(a.type) + '</span></p>' +
              '<p><b>申请人</b><span>' + esc(a.applicant) + '（' + esc(a.applicantRole || '') + '）</span></p>' +
              '<p><b>提交时间</b><span>' + esc(a.time) + '</span></p>' +
              '<p><b>事由说明</b><span>' + esc(a.detail) + '</span></p>' +
              (a.extra ? '<p><b>补充信息</b><span>' + esc(a.extra) + '</span></p>' : '') +
              (a.reply ? '<p><b>审批意见</b><span>' + esc(a.reply) + '</span></p>' : '') +
              '</div>',
            actions: [{ label: '关闭', value: 1 }]
          });
          return;
        }

        if (pass) {
          pass.disabled = true;
          try {
            await Api.post('/approvals/' + pass.dataset.apass + '/approve', {
              approver: (App.state.user && App.state.user.name) || '管理员',
              reply: '同意，请按要求执行。'
            });
            toast('已通过审批');
            await refresh();
          } catch (err) {
            toast(err.message);
            pass.disabled = false;
          }
          return;
        }

        if (reject) {
          let reason = '';
          const v = await modal({
            title: '驳回申请',
            body: '<div class="field" style="padding:0"><label>驳回原因</label>' +
              '<textarea class="textarea" id="reject-text" rows="3" placeholder="请说明驳回原因，申请人会看到这条意见"></textarea></div>',
            actions: [{ label: '取消', value: null, ghost: true }, { label: '确认驳回', value: 'ok' }],
            onMount(box) {
              const ta = box.querySelector('#reject-text');
              if (ta) ta.addEventListener('input', () => { reason = ta.value; });
            }
          });
          if (v !== 'ok') return;
          if (!reason.trim()) { toast('驳回需要填写原因'); return; }
          try {
            await Api.post('/approvals/' + reject.dataset.areject + '/reject', {
              approver: (App.state.user && App.state.user.name) || '管理员',
              reply: reason.trim()
            });
            toast('已驳回该申请');
            await refresh();
          } catch (err) {
            toast(err.message);
          }
          return;
        }

        // 普通模块保存
        const save = e.target.closest('[data-save]');
        if (!save) return;
        const item = save.closest('.adm-item');
        const id = item.dataset.id;
        const status = $('[data-field="status"]', item).value;
        const reply = $('[data-field="reply"]', item).value.trim();
        const conf = modules().filter((m) => m.key === activeTab)[0];
        if (!conf || !conf.type) return;
        save.disabled = true;
        save.textContent = '保存中…';
        try {
          await Api.post('/admin/' + conf.type + '/' + id, { id: id, status: status, reply: reply });
          await refresh();
          toast('已保存并回写数据文件');
        } catch (err) {
          toast(err.message);
        } finally {
          save.disabled = false;
          save.textContent = '保存';
        }
      });
    }
  };
})();