/* 后台信息对接系统：按岗位权限展示模块，对前台提交的信息做统计、审批与处理 */
(function () {
  const MODULES = [
    { key: 'repairs', label: '故障报修', perm: 'repairs', statuses: ['待处理', '处理中', '已完成'], type: 'repair' },
    { key: 'faqs', label: '新生咨询', perm: 'faqs', statuses: ['待回复', '已回复', '已关闭'], type: 'faq' },
    { key: 'feedback', label: '意见反馈', perm: 'feedback', statuses: ['待处理', '处理中', '已回复', '已关闭'], type: 'feedback' },
    { key: 'lostfound', label: '失物招领', perm: 'lostfound', statuses: ['寻找中', '已归还', '已归档'], type: 'lostfound' },
    { key: 'approvals', label: '审批处理', perm: 'approvals', special: 'approval' },
    { key: 'govNotice', label: '通知发布', perm: '*', special: 'govNotice' },
    { key: 'errands', label: '跑腿订单', perm: 'errands', statuses: ['待接单', '配送中', '已送达'], type: 'errand' },
    { key: 'library', label: '图书数据', perm: 'library', special: 'library' },
    { key: 'govCourse', label: '教务排课', perm: '*', special: 'govCourse' },
    { key: 'govJob', label: '招聘统计', perm: '*', special: 'govJob' },
    { key: 'govJobForm', label: '招聘录入', perm: '*', special: 'govJobForm' },
    { key: 'govClub', label: '社团审批', perm: '*', special: 'govClub' },
    { key: 'govReg', label: '注册审批', perm: '*', special: 'govReg' },
    { key: 'govPeople', label: '人员录入', perm: '*', special: 'govPeople' },
    { key: 'govFee', label: '缴费项目', perm: '*', special: 'govFee' },
    { key: 'govAttendance', label: '考勤统计', perm: '*', special: 'govAttendance' },
    { key: 'govDevice', label: '设备管理', perm: '*', special: 'govDevice' },
    { key: 'govSite', label: '站点信息', perm: '*', special: 'govSite' },
    { key: 'govPayroll', label: '薪资核算', perm: '*', special: 'govPayroll' },
    { key: 'govEval', label: '师生评价', perm: '*', special: 'govEval' },
    { key: 'govGpa', label: '绩点学分', perm: '*', special: 'govGpa' },
    { key: 'govOnline', label: '网课管理', perm: '*', special: 'govOnline' },
    { key: 'govCert', label: '考证管理', perm: '*', special: 'govCert' },
    { key: 'govChat', label: '私聊记录', perm: '*', special: 'govChat' }
  ];

  const CARD_DEFS = [
    { key: 'repairsWaiting', label: '待处理报修', suffix: '单', total: 'repairs', perm: 'repairs' },
    { key: 'approvalsAdmin', label: '待我终审', suffix: '条', total: 'approvals', perm: 'approvals' },
    { key: 'errandsOpen', label: '待接单跑腿', suffix: '单', total: 'errands', perm: 'errands' },
    { key: 'errandsGoing', label: '配送中订单', suffix: '单', total: 'errands', perm: 'errands' },
    { key: 'faqsWaiting', label: '待回复咨询', suffix: '条', total: 'faqs', perm: 'faqs' },
    { key: 'feedbackWaiting', label: '待处理反馈', suffix: '条', total: 'feedback', perm: 'feedback' },
    { key: 'lostfound', label: '失物信息', suffix: '条', perm: 'lostfound' },
    { key: 'checkins', label: '签到记录', suffix: '次', perm: 'stats' },
    { key: 'applications', label: '招聘投递', suffix: '份', perm: '*' },
    { key: 'registrationsWaiting', label: '待审注册', suffix: '条', perm: '*' },
    { key: 'shelf', label: '在借图书', suffix: '本', total: 'books', perm: 'library' }
  ];

  let activeTab = '';
  let cache = null;
  let regFilter = '待审批';
  let chatKw = '';
  let chatRole = '全部';
  let adminMonth = '';
  let adminFeeYear = '';   // '' = 全部学年
  let adminStamp = '';      // 最近一次拉取后台数据的时间

  function curMonth() {
    const d = demoNow();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function maskId(v) {
    const s = String(v || '');
    if (s.length <= 8) return s || '—';
    return s.slice(0, 4) + '**********' + s.slice(-4);
  }

  const WIDE_TABS = ['library', 'govAttendance', 'govPayroll', 'govEval', 'govGpa', 'govFee', 'govPeople', 'govChat', 'govCourse', 'govJob', 'govOnline', 'govCert', 'govDevice', 'govSite'];
  function wideTab(key) { return WIDE_TABS.indexOf(key) >= 0; }

  function feeUrl() {
    return '/feeBills?scope=all' + (adminFeeYear ? '&year=' + encodeURIComponent(adminFeeYear) : '');
  }

  function stampNow() {
    const d = new Date();
    adminStamp = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') +
      ':' + String(d.getSeconds()).padStart(2, '0');
  }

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

  function todayStr() {
    const d = demoNow();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  let apFilter = '待我终审';

  function approvalCards(list) {
    const all = list.slice().sort((x, y) => String(y.time).localeCompare(String(x.time)));
    const groups = {
      '待我终审': all.filter((a) => !a.done && a.stage === '管理处审批'),
      '教师审批中': all.filter((a) => !a.done && a.stage === '教师审批'),
      '已通过': all.filter((a) => a.done && a.status !== '已驳回'),
      '已驳回': all.filter((a) => a.status === '已驳回'),
      '全部': all
    };
    const names = Object.keys(groups);
    const cur = groups[apFilter] ? apFilter : '待我终审';
    const chips = names.map((k) =>
      '<button type="button" class="adm-tab' + (k === cur ? ' on' : '') + '" data-apfilter="' + esc(k) + '">' +
      esc(k) + '<i>' + groups[k].length + '</i></button>').join('');

    const cards = groups[cur].map((a) => {
      const cls = a.done ? (a.status === '已驳回' ? 'reject' : 'pass') : 'wait';
      const badge = a.done ? a.status : (a.stage === '管理处审批' ? '待终审' : '待教师审批');
      const canPass = !a.done && a.stage === '管理处审批';
      return '<article class="adm-item" data-id="' + esc(a.id) + '">' +
        '  <div class="adm-top"><h3>' + esc(a.title) + '</h3><span class="adm-status ' + cls + '">' + esc(badge) + '</span></div>' +
        '  <p class="adm-text">' + esc(a.detail) + '</p>' +
        '  <p class="tiny muted">' + esc(a.type) + ' · ' + esc(a.applicant) + '（' + esc(a.applicantRole || '') + '） · ' + esc(a.time) + '</p>' +
        '  <div class="adm-actions">' +
        '    <button class="btn btn-sm btn-ghost" type="button" data-adetail="' + esc(a.id) + '">详情与进度</button>' +
        (canPass
          ? '<button class="btn btn-sm" type="button" data-apass="' + esc(a.id) + '">终审通过</button>' +
            '<button class="btn btn-sm btn-danger" type="button" data-areject="' + esc(a.id) + '">驳回</button>'
          : (!a.done && a.stage === '教师审批'
            ? '<span class="tiny muted">教师一阶段审批完成后进入管理处终审</span>' : '')) +
        '  </div>' +
        '</article>';
    }).join('');

    return '<div class="adm-tabs" id="ap-tabs">' + chips + '</div>' +
      (cards ? '<div class="adm-list">' + cards + '</div>' : '<p class="empty">该分类下暂无审批单</p>');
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
    const bookRows = (lib.books || []).map((b) => {
      const off = (b.shelfStatus || '已上架') === '已下架';
      return '<tr><td>' + esc(b.title) + '<br><span class="tiny muted">' + esc(b.collect || '') + '</span></td>' +
        '<td>' + esc(b.tag) + '</td><td class="num">' + b.count + '</td><td class="num">' + b.available + '</td>' +
        '<td class="nw">' + (off ? '<span class="status unpaid">已下架</span>' : '<span class="status paid">已上架</span>') + '</td>' +
        '<td class="nw">' + (off
          ? '<button class="btn btn-sm" type="button" data-bk-on="' + esc(b.id) + '">恢复上架</button>'
          : '<button class="btn btn-sm btn-danger" type="button" data-bk-off="' + esc(b.id) + '">下架</button>') +
        ' <button class="btn btn-sm btn-ghost" type="button" data-bk-del="' + esc(b.id) + '">彻底删除</button></td></tr>';
    }).join('');
    const tagRows = (lib.tags || []).map((t) =>
      '<div class="st-row"><span class="st-name">' + esc(t.tag) + '</span>' +
      '<span class="st-bar"><i style="width:' + t.percent + '%;background:#169BD5"></i></span>' +
      '<span class="st-num">' + t.count + ' 次 · ' + t.percent + '%</span></div>').join('');
    const covers = ['solitude.webp', 'santi.webp', 'alive.jpg', 'fortress.webp', 'influence.jpg', 'moon.webp',
      'ningen.jpg', 'ordinary.jpeg', 'prince.webp', 'weakness.webp'];
    const createCard = '<div class="lib-card"><h3>上架新书</h3>' +
      '<div class="edit-form">' +
      '  <div class="field-row">' +
      '    <div class="field"><label>书名</label><input class="input" id="bk-title" placeholder="例如：平凡的世界"></div>' +
      '    <div class="field"><label>作者</label><input class="input" id="bk-author" placeholder="例如：路遥"></div>' +
      '  </div>' +
      '  <div class="field-row">' +
      '    <div class="field"><label>书籍类型</label><input class="input" id="bk-tag" placeholder="例如：长篇小说"></div>' +
      '    <div class="field"><label>馆藏位置</label><input class="input" id="bk-collect" placeholder="例如：文学借阅室 A-06"></div>' +
      '  </div>' +
      '  <div class="field-row">' +
      '    <div class="field"><label>可借复本（册）</label><input class="input" id="bk-available" type="number" min="0" value="3"></div>' +
      '    <div class="field"><label>封面</label><select class="input" id="bk-cover">' +
      covers.map((c) => '<option value="assets/books/' + c + '">' + c.replace(/\.\w+$/, '') + ' 封面</option>').join('') +
      '    </select></div>' +
      '  </div>' +
      '  <div class="field"><label>内容简介</label><textarea class="textarea" id="bk-intro" rows="3" placeholder="书籍简介，会展示在图书详情页"></textarea></div>' +
      '  <div class="form-ops"><button class="btn" type="button" id="bk-create">上架图书</button>' +
      '  <span class="tiny muted">上架后立即出现在「图书」列表，学生可直接借阅</span></div>' +
      '</div></div>';

    return createCard + overview +
      '<div class="lib-grid">' +
      '  <div class="lib-card"><h3>每日借阅（近 14 天）</h3>' +
      '    <table class="lib-table"><thead><tr><th>日期</th><th class="num">借阅次数</th></tr></thead><tbody>' + dayRows + '</tbody></table></div>' +
      '  <div class="lib-card"><h3>每月借阅（近 6 个月）</h3>' +
      '    <table class="lib-table"><thead><tr><th>月份</th><th class="num">借阅次数</th></tr></thead><tbody>' + monthRows + '</tbody></table></div>' +
      '</div>' +
      '<div class="lib-card"><h3>学生偏好的书籍类型</h3>' + (tagRows || '<p class="empty">暂无数据</p>') + '</div>' +
      '<div class="lib-card"><h3>每本书被借次数</h3>' +
      '  <div class="tbl-wrap"><table class="lib-table"><thead><tr><th>书名</th><th>类型</th><th class="num">被借次数</th><th class="num">可借</th><th>状态</th><th>操作</th></tr></thead><tbody>' + (bookRows || '<tr><td colspan="6">暂无图书</td></tr>') + '</tbody></table></div></div>';
  }

  /* 签到率图表：近 N 天学生 / 教职工出席率柱状图 + 各学院签到率横条 */
  function attRateChart(rate) {
    if (!rate || !rate.days || !rate.days.length) {
      return '<div class="chart-card"><h3>签到率图表</h3><p class="roster-empty">暂无足够的签到数据，签到几条后这里会自动出图</p></div>';
    }
    const days = rate.days;
    const w = Math.max(days.length * 68, 330);
    const h = 176;
    const padL = 34;
    const padR = 12;
    const top = 14;
    const base = h - 34;
    const step = (w - padL - padR) / days.length;
    const bw = Math.min(18, Math.max(9, step / 4));
    const y = (v) => base - (Math.max(0, Math.min(100, v)) / 100) * (base - top);
    const grid = [0, 25, 50, 75, 100].map((v) =>
      '<line x1="' + padL + '" y1="' + y(v) + '" x2="' + (w - padR) + '" y2="' + y(v) + '" stroke="#EDF4F6" stroke-width="1"/>' +
      '<text x="' + (padL - 6) + '" y="' + (y(v) + 3.5) + '" font-size="9" fill="#9bb0b6" text-anchor="end">' + v + '</text>').join('');
    const bars = days.map((d, i) => {
      const x0 = padL + i * step;
      const rest = Number(d.studentRate) === 0 && Number(d.staffRate) === 0;
      const sH = base - y(d.studentRate);
      const tH = base - y(d.staffRate);
      const cx = x0 + step / 2;
      return (rest
        ? '<text x="' + cx + '" y="' + (base - 6) + '" font-size="9" fill="#b9c9cd" text-anchor="middle">休息</text>'
        : '<rect x="' + (cx - bw - 2) + '" y="' + y(d.studentRate) + '" width="' + bw + '" height="' + sH + '" rx="3" fill="#169BD5"/>' +
          '<rect x="' + (cx + 2) + '" y="' + y(d.staffRate) + '" width="' + bw + '" height="' + tH + '" rx="3" fill="#4FC3B8"/>') +
        '<text x="' + cx + '" y="' + (base + 13) + '" font-size="9" fill="#8ba0a5" text-anchor="middle">' + esc(d.label || d.date) + '</text>' +
        '<text x="' + cx + '" y="' + (base + 25) + '" font-size="9" fill="#b0c2c7" text-anchor="middle">' + esc(d.week || '') + '</text>';
    }).join('');
    const colleges = (rate.colleges || []).map((c) =>
      '<div class="college-bar"><span>' + esc(c.name) + '</span>' +
      '<span class="track"><i style="width:' + Math.max(2, Math.min(100, Number(c.rate) || 0)) + '%"></i></span>' +
      '<b>' + (Number(c.rate) || 0) + '%</b></div>').join('');
    const sm = rate.summary || {};
    return '<div class="chart-card">' +
      '<div class="chart-head"><h3>近 ' + days.length + ' 天签到率</h3>' +
      '<em>统计基准日 ' + esc(rate.refDate || '') + '</em></div>' +
      '<div class="chart-legend"><span><i style="background:#169BD5"></i>学生上课签到 ' + (sm.todayStudentRate || 0) + '%</span>' +
      '<span><i style="background:#4FC3B8"></i>教职工上下班 ' + (sm.todayStaffRate || 0) + '%</span>' +
      '<span>平均到课率 ' + (sm.avgStudentRate || 0) + '% · 平均出勤率 ' + (sm.avgStaffRate || 0) + '%</span></div>' +
      '<div class="chart-scroll"><svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="近几日签到率柱状图">' +
      grid + bars + '</svg></div></div>' +
      '<div class="chart-card"><div class="chart-head"><h3>各二级学院签到率</h3><em>去重人次 / 应到人数</em></div>' +
      '<div class="college-bars">' + (colleges || '<p class="roster-empty">暂无学院维度数据</p>') + '</div></div>';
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
      const classes = [];
      list.forEach((c) => { if (c.className && classes.indexOf(c.className) < 0) classes.push(c.className); });
      const classOpts = classes.map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
      const pushes = (g.schedulePushes || []).slice(0, 20).map((p) =>
        '<tr><td class="nw">' + esc(p.className) + '</td>' +
        '<td>' + esc((p.courseNames || []).join('、') || '—') + '</td>' +
        '<td class="nw">' + esc(p.teachers || '—') + '</td>' +
        '<td class="num">' + esc(p.students || 0) + '</td>' +
        '<td class="nw">' + esc(p.at || '') + '<br><span class="tiny muted">' + esc(p.by || '') + '</span></td></tr>').join('');
      return '<div class="lib-card"><h3>课程表推送</h3>' +
        '<div class="edit-form">' +
        '  <div class="field-row">' +
        '    <div class="field"><label>推送班级</label><select class="input" id="gs-class">' + (classOpts || '<option value="">暂无可推送班级</option>') + '</select></div>' +
        '    <div class="field"><label>推送说明（可选）</label><input class="input" id="gs-note" placeholder="例如：第 14 周起按新课表执行"></div>' +
        '  </div>' +
        '  <div class="form-ops"><button class="btn" type="button" id="gs-push">推送到本班学生与授课教师</button>' +
        '  <span class="tiny muted">排课保存后点这里，该班全部学生的「课程表」与授课教师的「待授课表」会立即出现这条推送</span></div>' +
        '</div></div>' +
        '<div class="lib-card"><h3>教务排课</h3>' +
        '<div class="course-tools">' +
        '  <div class="field"><label>选择要编辑的课程</label>' +
        '    <select class="input" id="gc-select">' + options + '</select></div>' +
        '  <p class="tiny muted">选中课程后可在下方修改上课时间、授课班级、教室与教学进度，保存后立即生效。</p>' +
        '</div>' +
        '<div id="gc-editor"></div>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>课程</th><th>教室</th><th>时间</th><th class="num">人数</th><th>教学进度</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
        '<div class="lib-card"><h3>课表推送记录（' + (g.schedulePushes || []).length + '）</h3>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>班级</th><th>推送课程</th><th>授课教师</th><th class="num">学生数</th><th>推送时间</th></tr></thead><tbody>' +
        (pushes || '<tr><td colspan="5">还没有推送过课表</td></tr>') + '</tbody></table></div></div>';
    }
    if (special === 'govJob') {
      const apps = g.applications || [];
      const rows = (g.jobs || []).map((j) => {
        const mine = apps.filter((a) => a.jobId === j.id);
        const passed = mine.filter((a) => a.status === '面试通过').length;
        return '<tr><td>' + esc(j.company) + '<br><span class="tiny muted">' + esc(j.title) + '</span></td>' +
          '<td class="num">' + mine.length + '</td><td class="num">' + passed + '</td><td>' + esc(j.city) + '</td></tr>';
      }).join('');

      // 企业沟通：学生点「立即沟通」后的真实会话，企业端在这里回复
      const convs = ((g.chatsOverview && g.chatsOverview.conversations) || []).filter((c) => c.jobId);
      const jobChats = convs.map((c) => {
        const job = (g.jobs || []).filter((j) => j.id === c.jobId)[0] || {};
        const student = String(c.from).indexOf('job:') === 0
          ? { account: c.to, name: c.toName, role: c.toRole }
          : { account: c.from, name: c.fromName, role: c.fromRole };
        const msgs = (c.messages || []).map((m) => {
          const fromHR = String(m.from).indexOf('job:') === 0;
          return '<p class="jobchat-line ' + (fromHR ? 'hr' : 'stu') + '"><b>' +
            (fromHR ? '企业' : esc(m.fromName || '学生')) + '：</b>' + esc(m.text) +
            '<i>' + esc(String(m.at || '').slice(5)) + '</i></p>';
        }).join('');
        return '<article class="jobchat-card" data-job="' + esc(c.jobId) + '" data-stu="' + esc(student.account) + '">' +
          '<div class="jc-head"><div><b>' + esc(student.name || student.account) + '</b>' +
          '<span class="tiny muted">' + esc(student.role || '') + ' · 应聘 ' + esc(job.title || c.jobId) + '</span></div>' +
          '<span class="tiny muted">' + (c.count || 0) + ' 条 · 最近 ' + esc(String(c.lastAt || '').slice(5)) + '</span></div>' +
          '<div class="jc-body">' + (msgs || '<p class="tiny muted">还没有消息</p>') + '</div>' +
          '<div class="jc-reply"><input class="input" placeholder="以企业 HR 身份回复…" data-reply-input>' +
          '<button class="btn btn-sm" type="button" data-reply="' + esc(c.jobId) + '|' + esc(student.account) + '">回复</button></div>' +
          '</article>';
      }).join('');

      return '<div class="lib-card"><h3>招聘职位投递与面试统计</h3>' +
        '<table class="lib-table"><thead><tr><th>职位</th><th class="num">投递人数</th><th class="num">面试通过</th><th>城市</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="lib-card"><h3>企业沟通（' + convs.length + '）</h3>' +
        '<p class="tiny muted" style="margin:-6px 0 10px">学生点「立即沟通」后写入这里的会话；回复会直接出现在学生的「我的私信」中。</p>' +
        (jobChats || '<p class="empty">还没有学生发起企业沟通</p>') + '</div>';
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
      const counts = {
        '待审批': list.filter((r) => r.status === '待审批').length,
        '已通过': list.filter((r) => r.status === '已通过').length,
        '已驳回': list.filter((r) => r.status === '已驳回').length
      };
      const shown = regFilter === '全部' ? list : list.filter((r) => r.status === regFilter);
      const chip = (k) =>
        '<button type="button" class="reg-chip' + (regFilter === k ? ' on' : '') + '" data-reg-filter="' + esc(k) + '">' +
        esc(k) + (k === '全部' ? ' ' + list.length : ' ' + (counts[k] || 0)) + '</button>';
      const head = '<div class="section sec-reg"><h2>注册审批</h2>' +
        '<span class="small muted">接收前台提交的注册申请，核对姓名、院系班级与身份证 / 工号后开通账号，审核意见会同步给申请人查询</span></div>' +
        '<div class="reg-filters">' + chip('待审批') + chip('已通过') + chip('已驳回') + chip('全部') + '</div>';
      const rows = shown.map((r) => {
        const isStudent = r.role === '学生';
        const km = (k, v) => (v ? '<p><b>' + k + '</b><span>' + esc(v) + '</span></p>' : '');
        const orgLine = isStudent
          ? [r.college, r.major, r.className].filter(Boolean).join(' · ')
          : [r.college || r.dept || r.org].filter(Boolean).join(' · ');
        // 与预录名册逐项核对：姓名、学院班级、身份证号码
        const roster = ((g.people && g.people.students) || []).filter((s) => s.account === r.account)[0];
        const idOf = (v) => String(v || '').replace(/[^0-9Xx]/g, '').toUpperCase();
        let check = '';
        let cls = 'wait';
        if (!isStudent) {
          check = '教师 / 职工按工号核对，工号 ' + (r.jobNo || '未填写');
        } else if (!roster) {
          check = '名册中查不到该学号，建议先补录名册再审核';
          cls = 'reject';
        } else if (!idOf(r.idCard)) {
          check = '申请未填写身份证号，无法核对';
          cls = 'reject';
        } else {
          const stored = idOf(roster.idCard);
          const same = stored.length >= 18 ? stored === idOf(r.idCard) : stored.slice(-4) === idOf(r.idCard).slice(-4);
          const nameOk = !roster.name || roster.name === r.name;
          if (!same) {
            check = '身份证号与名册不一致，请驳回核实';
            cls = 'reject';
          } else if (stored.length >= 18) {
            check = nameOk ? '姓名与身份证号均与名册一致' : '身份证一致，但姓名与名册（' + roster.name + '）不同';
            cls = nameOk ? 'pass' : 'wait';
          } else {
            check = '名册只登记了身份证后四位，已按后四位通过，建议人工核验证件';
            cls = 'wait';
          }
        }
        const rosterLine = isStudent
          ? (roster
            ? '名册登记：' + [roster.name, roster.college, roster.major, roster.className].filter(Boolean).join(' · ') +
              '（身份证 ' + (idOf(roster.idCard) || '未登记') + '）'
            : '名册登记：无此学号')
          : '';
        return '<article class="adm-item">' +
          '<div class="adm-top"><h3>' + esc(r.name || r.account) + '（' + esc(r.role || '') + '）</h3>' +
          '<span class="adm-status ' + (r.status === '已通过' ? 'pass' : r.status === '已驳回' ? 'reject' : 'wait') + '">' + esc(r.status) + '</span></div>' +
          '<div class="kv-box">' +
          km('登录账号', r.account) +
          km('姓名', r.name) +
          (isStudent
            ? km('身份证号', idOf(r.idCard) || '未填写')
            : km('工号', r.jobNo)) +
          km('院系班级', orgLine) +
          km('手机号', r.phone) +
          km('邮箱', r.email) +
          km('申请说明', r.note) +
          km('提交时间', r.time) +
          '</div>' +
          (isStudent
            ? '<div class="reg-check"><p class="tiny muted">' + esc(rosterLine) + '</p>' +
              '<span class="adm-status ' + cls + '">名册核对：' + esc(check) + '</span></div>'
            : '') +
          (r.status === '待审批'
            ? '<div class="adm-actions">' +
              '<button class="btn btn-sm" type="button" data-reg-pass="' + esc(r.id) + '">通过并开通账号</button>' +
              '<button class="btn btn-sm btn-danger" type="button" data-reg-reject="' + esc(r.id) + '">驳回</button></div>'
            : '<p class="adm-reply">' + esc(r.reply || '审批已完成') + (r.approver ? '（' + esc(r.approver) + '）' : '') + '</p>') +
          '</article>';
      }).join('');
      return head + (rows ? '<div class="adm-list">' + rows + '</div>' : '<p class="empty">' + (regFilter === '待审批' ? '暂无待审批的注册申请' : '该状态下暂无记录') + '</p>');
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
    if (special === 'govAttendance') {
      const att = g.attendance || { month: '', records: [], staff: [] };
      const staff = att.staff || [];
      const records = att.records || [];
      const month = att.month || '';
      const workdays = staff.length ? staff[0].workdays : 0;
      const sum = (k) => staff.reduce((n, s) => n + Number(s[k] || 0), 0);
      const avgRate = staff.length
        ? Math.round(staff.reduce((n, s) => n + Number(s.rate || 0), 0) / staff.length * 10) / 10
        : 0;
      const rows = staff.map((s) =>
        '<tr><td>' + esc(s.name) + '<br><span class="tiny muted">' + esc(s.account) + '</span></td>' +
        '<td class="nw">' + esc(s.role || '') + '</td><td class="nw">' + esc(s.dept || '—') + '</td>' +
        '<td class="num">' + esc(s.days) + '</td><td class="num">' + esc(s.late) + '</td>' +
        '<td class="num">' + esc(s.early) + '</td><td class="num">' + esc(s.absent) + '</td>' +
        '<td class="num">' + esc(s.rate) + '%</td></tr>').join('');
      const staffRecords = records.filter((r) => String(r.type || '').indexOf('上课') < 0);
      const recRows = staffRecords.slice(0, 40).map((r) =>
        '<tr><td class="nw">' + esc(r.date) + '</td><td class="nw">' + esc(r.time) + '</td>' +
        '<td>' + esc(r.name) + '<br><span class="tiny muted">' + esc(r.account) + '</span></td>' +
        '<td class="nw">' + esc(r.type) + '</td><td class="nw">' + esc(r.status) + '</td>' +
        '<td class="nw">' + esc(r.source || '') + '</td></tr>').join('');
      const sa = g.studentAtt || { month: '', students: [] };
      const saList = sa.students || [];
      const saSum = (k) => saList.reduce((n, s) => n + Number(s[k] || 0), 0);
      const saRate = saList.length
        ? Math.round(saList.reduce((n, s) => n + Number(s.rate || 0), 0) / saList.length * 10) / 10
        : 0;
      const saRows = saList.map((s) => {
        const rate = Number(s.rate || 0);
        return '<tr><td>' + esc(s.name) + '<br><span class="tiny muted">' + esc(s.account) + '</span></td>' +
          '<td class="nw">' + esc(s.className || '—') + '</td>' +
          '<td class="num">' + esc(s.tasks || 0) + '</td><td class="num">' + esc(s.signed || 0) + '</td>' +
          '<td class="num">' + esc(s.late || 0) + '</td><td class="num">' + esc(s.absent || 0) + '</td>' +
          '<td class="num"><span class="status ' + (rate >= 90 ? 'paid' : rate >= 70 ? 'wait' : 'unpaid') + '">' + rate + '%</span></td></tr>';
      }).join('');
      const stuAttCard = '<div class="lib-card"><h3>学生上课签到统计（' + esc(sa.month || month) + '）</h3>' +
        '<div class="gov-kpi">' +
        '<div class="cell"><b>' + saList.length + '</b><span>在册学生</span></div>' +
        '<div class="cell"><b>' + saSum('tasks') + '</b><span>本月签到任务</span></div>' +
        '<div class="cell"><b>' + saSum('signed') + '</b><span>已签到人次</span></div>' +
        '<div class="cell"><b>' + saSum('late') + '</b><span>迟到人次</span></div>' +
        '<div class="cell"><b>' + saSum('absent') + '</b><span>缺勤人次</span></div>' +
        '<div class="cell"><b>' + saRate + '%</b><span>平均到课率</span></div>' +
        '</div>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>学生</th><th>班级</th>' +
        '<th class="num">签到任务</th><th class="num">已签到</th><th class="num">迟到</th><th class="num">缺勤</th><th class="num">到课率</th>' +
        '</tr></thead><tbody>' + (saRows || '<tr><td colspan="7">本月暂无学生签到数据</td></tr>') + '</tbody></table></div>' +
        '<p class="gov-note">学生统计只看课堂签到（由任课教师发起），与下方教职工上下班打卡分开统计，不混在同一个列表里。</p></div>';
      return attRateChart(g.attendanceRate) +
        '<div class="lib-card"><h3>教职工上下班考勤统计（' + esc(month) + '）</h3>' +
        '<div class="gov-form">' +
        '  <div class="field"><label>统计月份</label><input class="input" type="month" id="ga-month" value="' + esc(month) + '"></div>' +
        '  <div class="field"><label>下载台账</label>' +
        '    <a class="btn btn-sm btn-ghost" style="display:flex;align-items:center;justify-content:center;height:38px" href="/api/exports/' + encodeURIComponent('教职工考勤') + '.xlsx" download>教职工考勤.xlsx</a></div>' +
        '</div>' +
        '<div class="gov-kpi">' +
        '<div class="cell"><b>' + staff.length + '</b><span>在册教职工</span></div>' +
        '<div class="cell"><b>' + workdays + '</b><span>本月应出勤天数</span></div>' +
        '<div class="cell"><b>' + avgRate + '%</b><span>平均出勤率</span></div>' +
        '<div class="cell"><b>' + sum('late') + '</b><span>迟到合计</span></div>' +
        '<div class="cell"><b>' + sum('early') + '</b><span>早退合计</span></div>' +
        '<div class="cell"><b>' + sum('absent') + '</b><span>缺勤合计</span></div>' +
        '</div>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>姓名</th><th>岗位</th><th>部门</th>' +
        '<th class="num">出勤</th><th class="num">迟到</th><th class="num">早退</th><th class="num">缺勤</th><th class="num">出勤率</th>' +
        '</tr></thead><tbody>' + (rows || '<tr><td colspan="8">本月暂无教职工考勤数据</td></tr>') + '</tbody></table></div>' +
        '<p class="gov-note">出勤天数按当日有「上班打卡」统计；缺勤 = 应出勤天数 − 出勤天数。台账文件包含考勤汇总、打卡明细与薪资方案三个工作表。</p>' +
        '</div>' +
        '<div class="lib-card"><h3>教职工打卡明细（最近 40 条）</h3>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>日期</th><th>时间</th><th>人员</th><th>类型</th><th>状态</th><th>来源</th></tr></thead><tbody>' +
        (recRows || '<tr><td colspan="6">本月暂无教职工打卡记录</td></tr>') + '</tbody></table></div>' +
        '<p class="gov-note">这里只列教职工的上下班打卡，学生上课签到已在上方学生统计里单独汇总。</p></div>' +
        '<div class="lib-card"><h3>补录考勤（漏打卡补录）</h3>' +
        '<div class="gov-form">' +
        '  <div class="field"><label>工号 / 账号</label><input class="input" id="ga-acc" placeholder="例如 T2030001"></div>' +
        '  <div class="field"><label>日期</label><input class="input" type="date" id="ga-date" value="' + todayStr() + '"></div>' +
        '  <div class="field"><label>类型</label><select class="input" id="ga-type"><option>上班</option><option>下班</option></select></div>' +
        '  <div class="field"><label>时间</label><input class="input" id="ga-time" value="08:00"></div>' +
        '  <div class="field"><label>状态</label><select class="input" id="ga-status"><option>正常</option><option>迟到</option><option>早退</option></select></div>' +
        '  <div class="field"><label>&nbsp;</label><button class="btn" type="button" id="ga-save">补录</button></div>' +
        '</div><p class="gov-note">补录记录来源标记为「后台补录」，会一并计入考勤统计与工资单。</p></div>' +
        stuAttCard;
    }
    if (special === 'govPayroll') {
      const pay = g.payroll || { month: '', items: [], plan: {} };
      const plan = pay.plan || {};
      const items = pay.items || [];
      const housing = pay.housing || [];
      const sum = (k) => items.reduce((n, s) => n + Number(s[k] || 0), 0);
      const rows = items.map((p) =>
        '<tr><td>' + esc(p.name) + '<br><span class="tiny muted">' + esc(p.account) + '</span></td>' +
        '<td class="nw">' + esc(p.role) + '</td><td class="num">' + Number(p.base).toFixed(0) + '</td>' +
        '<td class="num">' + Number(p.post).toFixed(0) + '</td><td class="num">' + esc(p.classHours) + '</td>' +
        '<td class="num">' + Number(p.courseFee).toFixed(0) + '</td><td class="num">' + esc(p.days) + '</td>' +
        '<td class="num">' + esc(p.late) + '</td><td class="num">' + esc(p.absent) + '</td>' +
        '<td class="num">' + Number(p.gross).toFixed(0) + '</td><td class="num">' + Number(p.deduct).toFixed(0) + '</td>' +
        '<td class="num">' + Number(p.insurance).toFixed(2) + '</td>' +
        '<td class="num">' + (Number(p.housing || 0) > 0 ? '<b style="color:#b45309">-' + Number(p.housing).toFixed(2) + '</b>' : '—') + '</td>' +
        '<td class="num"><b>¥ ' + Number(p.net).toFixed(2) + '</b></td></tr>').join('');
      const housingRows = housing.map((h) =>
        '<tr data-hd-row="' + esc(h.account) + '">' +
        '<td class="nw"><input type="checkbox" data-hd-check' + (h.enabled ? ' checked' : '') + '></td>' +
        '<td>' + esc(h.name) + '<br><span class="tiny muted">' + esc(h.account) + '</span></td>' +
        '<td class="nw">' + esc(h.role) + '</td><td class="nw">' + esc(h.dept || '—') + '</td>' +
        '<td class="num">' + (h.hasBill ? '¥ ' + Number(h.unpaidHousing).toFixed(2) : '<span class="tiny muted">无待缴</span>') + '</td>' +
        '<td class="num"><input class="input" type="number" min="0" step="0.01" data-hd-amt value="' + (Number(h.amount) || 0) + '" style="width:110px;text-align:right"></td>' +
        '<td class="nw">' + (h.enabled ? '<span class="status paid">工资代扣</span>' : '<span class="status wait">推送账单</span>') + '</td>' +
        '</tr>').join('');
      const f = (label, id, v, step, ph) =>
        '<div class="field"><label>' + label + '</label><input class="input" id="' + id + '" value="' + esc(v) + '"' +
        ' placeholder="' + esc(ph || '请手动输入') + '"' +
        (step ? ' type="number" step="' + step + '"' : ' type="number"') + '></div>';
      return '<div class="lib-card"><h3>薪资方案（管理处在后台维护，工资单按此自动核算）</h3>' +
        '<div class="gov-form">' +
        f('基本工资（元/月）', 'gp-base', plan.base || 6000, '', '6000') +
        f('岗位津贴（元/月）', 'gp-post', '', '', '如 1200') +
        f('课时费（元/节）', 'gp-classfee', '', '', '如 80') +
        f('全勤奖（元/月）', 'gp-bonus', '', '', '如 300') +
        f('迟到扣款（元/次）', 'gp-late', '', '', '如 50') +
        f('缺勤扣款（元/天）', 'gp-absent', '', '', '如 200') +
        f('社保公积金比例', 'gp-rate', '', '0.01', '如 0.08') +
        '<div class="field"><label>&nbsp;</label><button class="btn" type="button" id="gp-save">保存方案</button></div>' +
        '</div><p class="gov-note">除基本工资外其余项目默认留空，请按学校实际方案手动填写；已保存过方案的月份会按上次数值回填。' +
        '最后更新：' + esc(plan.updatedAt || '—') + '（' + esc(plan.updatedBy || '管理处') + '）</p></div>' +
        '<div class="lib-card"><h3>住宿费 / 生活类费用工资代扣（' + housing.filter((h) => h.enabled).length + '/' + housing.length + ' 人已勾选）</h3>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>从工资扣除</th><th>教职工</th><th>岗位</th><th>部门</th>' +
        '<th class="num">待缴住宿费</th><th class="num">扣除金额（元）</th><th>当前方式</th></tr></thead><tbody>' +
        (housingRows || '<tr><td colspan="7">暂无教职工可设置</td></tr>') +
        '</tbody></table></div>' +
        '<div class="gov-form" style="margin-top:8px">' +
        '  <div class="field"><label>&nbsp;</label><button class="btn" type="button" id="gp-hd-save">保存代扣设置</button></div>' +
        '</div>' +
        '<p class="gov-note">勾选并从工资扣除：重新核算工资时按填写金额从本人工资扣减，同时把住宿费账单核销为「已缴 · 工资代扣」；' +
        '不勾选：不扣工资，财务处照旧把住宿费账单推送给本人缴纳。生活类（住宿费 / 网费 / 水电费）都可走这条通道。</p></div>' +
        '<div class="lib-card"><h3>工资单（' + esc(pay.month) + '）</h3>' +
        '<div class="gov-form">' +
        '  <div class="field"><label>核算月份</label><input class="input" type="month" id="gp-month" value="' + esc(pay.month) + '"></div>' +
        '  <div class="field"><label>&nbsp;</label><button class="btn" type="button" id="gp-gen">重新核算本月工资</button></div>' +
        '  <div class="field"><label>&nbsp;</label><button class="btn" type="button" id="gp-push">推送待发工资至财务处</button></div>' +
        '  <div class="field"><label>下载台账</label>' +
        '    <a class="btn btn-sm btn-ghost" style="display:flex;align-items:center;justify-content:center;height:38px" href="/api/exports/' + encodeURIComponent('薪酬工资单') + '.xlsx" download>薪酬工资单.xlsx</a></div>' +
        '</div>' +
        '<div class="gov-kpi">' +
        '<div class="cell"><b>' + items.length + '</b><span>本月工资单</span></div>' +
        '<div class="cell"><b>¥ ' + sum('gross').toFixed(0) + '</b><span>应发合计</span></div>' +
        '<div class="cell"><b>¥ ' + sum('deduct').toFixed(0) + '</b><span>考勤扣款</span></div>' +
        '<div class="cell"><b>¥ ' + sum('housing').toFixed(2) + '</b><span>住宿费代扣</span></div>' +
        '<div class="cell"><b>¥ ' + sum('net').toFixed(2) + '</b><span>实发合计</span></div>' +
        '</div>' +
        '<div class="tbl-wrap"><table class="lib-table gov-pay-table"><thead><tr><th>姓名</th><th>岗位</th><th class="num">基本</th>' +
        '<th class="num">津贴</th><th class="num">课时</th><th class="num">课时费</th><th class="num">出勤</th><th class="num">迟到</th>' +
        '<th class="num">缺勤</th><th class="num">应发</th><th class="num">扣款</th><th class="num">社保</th><th class="num">住宿代扣</th><th class="num">实发</th>' +
        '</tr></thead><tbody>' + (rows || '<tr><td colspan="14">本月还没有工资单，点击「重新核算本月工资」生成</td></tr>') + '</tbody></table></div>' +
        '<p class="gov-note">核算规则：应发 = 基本工资 + 岗位津贴 + 课时费（已讲节数 × 课时费）；全勤奖在无迟到、无缺勤时发放；' +
        '扣款 = （迟到 + 早退）× 迟到扣款 + 缺勤 × 缺勤扣款；社保公积金 = （应发 + 全勤奖）× 比例。</p></div>' +
        '<div class="lib-card"><h3>工资推送与财务审批（' + ((g.payrollRequests || []).length) + '）</h3>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>月份</th><th class="num">人数</th><th class="num">实发合计</th>' +
        '<th>状态</th><th>推送时间</th><th>处理人</th></tr></thead><tbody>' +
        ((g.payrollRequests || []).map((r) =>
          '<tr><td class="nw">' + esc(r.month) + '</td><td class="num">' + esc(r.count) + '</td>' +
          '<td class="num">¥ ' + Number(r.total || 0).toFixed(2) + '</td>' +
          '<td class="nw"><span class="status ' + (r.status === '已发放' ? 'paid' : r.status === '已驳回' ? 'reject' : 'wait') + '">' + esc(r.status) + '</span></td>' +
          '<td class="nw">' + esc(r.pushedAt || '') + '</td><td class="nw">' + esc(r.handledBy || '待财务处理') + '</td></tr>').join('')
          || '<tr><td colspan="6">还没有推送过工资单，点上方「推送待发工资至财务处」</td></tr>') +
        '</tbody></table></div>' +
        '<p class="gov-note">推送后财务处在「财务处后台 → 工资发放审批」逐条核对并批准发放，批准后自动计入学校账户支出与总余额。</p></div>';
    }
    if (special === 'govEval') {
      const evals = g.evaluations || [];
      const rows = evals.map((e) => {
        const pct = e.targetCount ? Math.round(Number(e.recordCount || 0) / Number(e.targetCount) * 100) : 0;
        return '<tr><td>' + esc(e.title) + '<br><span class="tiny muted">' + esc(e.term || '') + ' · 截止 ' + esc(e.deadline || '') + '</span></td>' +
          '<td class="nw">' + esc(e.target) + '</td>' +
          '<td class="num">' + (e.recordCount || 0) + '/' + (e.targetCount || 0) + ' · ' + pct + '%</td>' +
          '<td class="nw">' + (e.status === '进行中' ? '<span class="status wait">进行中</span>' : '<span class="status paid">已结束</span>') + '</td>' +
          '<td class="nw"><button class="btn btn-sm btn-ghost" type="button" data-ge-sum="' + esc(e.id) + '">汇总</button>' +
          (e.status === '进行中' ? ' <button class="btn btn-sm btn-danger" type="button" data-ge-close="' + esc(e.id) + '">结束</button>' : '') +
          '</td></tr>';
      }).join('');
      const teachers = ((g.people && g.people.teachers) || []).length;
      const students = ((g.people && g.people.students) || []).length;
      return '<div class="lib-card"><h3>发起师生评价</h3>' +
        '<div class="edit-form">' +
        '  <div class="field-row">' +
        '    <div class="field"><label>评价任务名称</label><input class="input" id="ge-title" placeholder="例如：2039-2040学年第一学期教师教学评价"></div>' +
        '    <div class="field"><label>评价对象</label><select class="input" id="ge-target">' +
        '      <option value="教师">教师（学生评教师，' + teachers + ' 人）</option>' +
        '      <option value="学生">学生（教师评学生，' + students + ' 人）</option>' +
        '    </select></div>' +
        '  </div>' +
        '  <div class="field-row">' +
        '    <div class="field"><label>学期</label><input class="input" id="ge-term" value="2039-2040学年第一学期"></div>' +
        '    <div class="field"><label>截止日期</label><input class="input" type="date" id="ge-deadline" value="' + todayStr() + '"></div>' +
        '  </div>' +
        '  <div class="field"><label>说明</label><input class="input" id="ge-note" placeholder="例如：请全体学生于本学期结束前完成评价"></div>' +
        '  <div class="form-ops"><button class="btn" type="button" id="ge-create">发布评价任务</button>' +
        '  <span class="tiny muted">发布后学生 / 教师端「师生评价」立即出现待评价任务，评分维度按对象自动匹配</span></div>' +
        '</div></div>' +
        '<div class="lib-card"><h3>评价任务（' + evals.length + '）</h3>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>任务</th><th>对象</th><th class="num">已提交 / 应参与</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="5">还没有发起评价任务</td></tr>') + '</tbody></table></div></div>';
    }
    if (special === 'govGpa') {
      const gpaAll = g.gpaAll || { rules: {}, students: [] };
      const r = gpaAll.rules || {};
      const list = (gpaAll.students || []).slice().sort((a, b) => Number(b.gpa || 0) - Number(a.gpa || 0));
      const avg = list.length ? list.reduce((s, x) => s + Number(x.gpa || 0), 0) / list.length : 0;
      const rows = list.map((s, i) =>
        '<tr><td class="num">' + (i + 1) + '</td>' +
        '<td class="nw">' + esc(s.name) + '<br><span class="tiny muted">' + esc(s.account) + '</span></td>' +
        '<td class="nw">' + esc(s.className || '—') + '</td>' +
        '<td class="num"><b>' + Number(s.gpa || 0).toFixed(2) + '</b></td>' +
        '<td class="num">' + Number(s.earnedCredits || 0) + '/' + Number(s.credits || 0) + '</td>' +
        '<td class="num">' + (s.passCount || 0) + '</td>' +
        '<td class="num">' + (s.failCount || 0) + '</td>' +
        '<td class="nw">' + esc(s.status || '在籍') + '</td></tr>').join('');
      const fld = (label, id, v, step, note) =>
        '<div class="field"><label>' + label + '</label><input class="input" id="' + id + '" type="number" step="' + step + '" value="' + esc(v) + '">' +
        (note ? '<span class="tiny muted">' + note + '</span>' : '') + '</div>';
      return '<div class="lib-card"><h3>绩点与学分规则（管理员设定）</h3>' +
        '<div class="gov-form">' +
        fld('每门课学分', 'gg-credit', r.creditPerCourse == null ? 3 : r.creditPerCourse, '0.5', '默认 3 学分') +
        fld('绩点上限', 'gg-max', r.maxPoint == null ? 4 : r.maxPoint, '0.1', '默认 4.0') +
        fld('及格线（总评）', 'gg-pass', r.passScore == null ? 60 : r.passScore, '1', '默认 60 分，低于此分绩点为 0') +
        fld('平时成绩权重', 'gg-usual', r.usualWeight == null ? 0.4 : r.usualWeight, '0.05', '默认 0.4') +
        fld('期末成绩权重', 'gg-final', r.finalWeight == null ? 0.6 : r.finalWeight, '0.05', '默认 0.6') +
        '<div class="field"><label>&nbsp;</label><button class="btn" type="button" id="gg-save">保存规则并重算</button></div>' +
        '</div>' +
        '<p class="gov-note">换算规则：总评 = 平时 × 权重 + 期末 × 权重；及格以上绩点 = 1.0 + （总评 − 及格线）÷ 10，封顶到绩点上限；' +
        '平均绩点 = Σ（课程绩点 × 学分）÷ 总学分。最后更新：' + esc(r.updatedAt || '未设置，当前为默认值') + '</p></div>' +
        '<div class="lib-card"><h3>全校绩点排名（' + list.length + ' 人）</h3>' +
        '<div class="gov-kpi">' +
        '<div class="cell"><b>' + list.length + '</b><span>参与计算学生</span></div>' +
        '<div class="cell"><b>' + avg.toFixed(2) + '</b><span>全校平均绩点</span></div>' +
        '<div class="cell"><b>' + (list[0] ? list[0].name : '—') + '</b><span>绩点最高</span></div>' +
        '<div class="cell"><b>' + list.reduce((n, x) => n + Number(x.failCount || 0), 0) + '</b><span>不及格门次</span></div>' +
        '</div>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th class="num">排名</th><th>学生</th><th>班级</th>' +
        '<th class="num">平均绩点</th><th class="num">已获/修读学分</th><th class="num">通过门数</th><th class="num">不及格</th><th>学籍</th>' +
        '</tr></thead><tbody>' + (rows || '<tr><td colspan="8">暂无学生数据</td></tr>') + '</tbody></table></div></div>';
    }
    if (special === 'govOnline') {
      const list = ((g.onlineCourses && g.onlineCourses.list) || []);
      const learners = list.reduce((n, c) => n + Number(c.learners || 0), 0);
      const finished = list.reduce((n, c) => n + Number(c.finishedCount || 0), 0);
      const rows = list.map((c) => {
        const total = c.chapterTotal || (c.chapters || []).length;
        return '<tr><td class="nw"><b>' + esc(c.name) + '</b><br><span class="tiny muted">' + esc(c.platform || '') +
          ' · ' + esc(c.college || '') + '</span></td>' +
          '<td class="nw">' + esc(c.teacher || '—') + '</td>' +
          '<td class="num">' + total + ' 讲<br><span class="tiny muted">' + esc(c.hours || 0) + ' 学时 · ' + Number(c.credits || 0) + ' 学分</span></td>' +
          '<td class="num">' + (c.learners || 0) + '</td>' +
          '<td class="num">' + (c.finishedCount || 0) + '</td>' +
          '<td class="num">' + (c.avgProgress || 0) + '%</td>' +
          '<td class="nw"><button class="btn btn-sm btn-ghost" type="button" data-go-learners="' + esc(c.id) + '">学习名单</button> ' +
          '<button class="btn btn-sm btn-ghost" type="button" data-go-del="' + esc(c.id) + '">删除</button></td></tr>';
      }).join('');
      return '<div class="lib-card"><h3>发布网课</h3>' +
        '<div class="gov-form">' +
        '<div class="field"><label>课程名称</label><input class="input" id="go-name" placeholder="例如：Python 数据分析入门"></div>' +
        '<div class="field"><label>开课平台</label><input class="input" id="go-platform" value="智慧职教"></div>' +
        '<div class="field"><label>授课教师</label><input class="input" id="go-teacher" placeholder="选填，默认教务处"></div>' +
        '<div class="field"><label>开课学院</label><input class="input" id="go-college" value="计算机二级学院"></div>' +
        '<div class="field"><label>学时</label><input class="input" id="go-hours" type="number" value="24"></div>' +
        '<div class="field"><label>学分</label><input class="input" id="go-credits" type="number" step="0.5" value="1"></div>' +
        '<div class="field"><label>讲数（自动生成章节）</label><input class="input" id="go-count" type="number" value="6"></div>' +
        '<div class="field"><label>课程简介</label><input class="input" id="go-desc" placeholder="选填，学生端可见"></div>' +
        '<div class="field"><label>&nbsp;</label><button class="btn" type="button" id="go-create">发布网课</button></div>' +
        '</div>' +
        '<p class="gov-note">发布后学生端「课程 → 网课」立即可学，学生每学一讲写入 data/onlineLearn.json；学完全部讲次即结课，学分同步到绩点学分的结课统计。</p></div>' +
        '<div class="lib-card"><h3>网课列表（' + list.length + '）</h3>' +
        '<div class="gov-kpi">' +
        '<div class="cell"><b>' + list.length + '</b><span>网课总数</span></div>' +
        '<div class="cell"><b>' + learners + '</b><span>学习人次</span></div>' +
        '<div class="cell"><b>' + finished + '</b><span>结课人次</span></div>' +
        '<div class="cell"><b>' + (list.length ? Math.round(list.reduce((n, c) => n + Number(c.avgProgress || 0), 0) / list.length) : 0) + '%</b><span>平均进度</span></div>' +
        '</div>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>课程</th><th>授课教师</th><th class="num">章节 / 学分</th>' +
        '<th class="num">学习人数</th><th class="num">结课人数</th><th class="num">平均进度</th><th>操作</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="7">还没有发布网课</td></tr>') + '</tbody></table></div></div>';
    }
    if (special === 'govCert') {
      const list = ((g.certificates && g.certificates.list) || []);
      const allSignups = list.reduce((n, c) => n + ((c.signups || []).length), 0);
      const paidCount = list.reduce((n, c) => n + ((c.signups || []).filter((s) => s.paid).length), 0);
      const feeSum = list.reduce((n, c) => n + (c.signups || []).filter((s) => s.paid).reduce((m, s) => m + Number(s.fee || 0), 0), 0);
      const rows = list.map((c) => {
        const signups = c.signups || [];
        const quota = Number(c.quota || 0);
        const pct = quota ? Math.min(100, Math.round(signups.length * 100 / quota)) : 0;
        return '<tr><td class="nw"><b>' + esc(c.name) + '</b><br><span class="tiny muted">' + esc(c.org || '') + ' · ' + esc(c.level || '') + '</span></td>' +
          '<td class="num">¥ ' + Number(c.fee || 0).toFixed(2) + '</td>' +
          '<td class="nw">' + esc(c.examDate || '—') + '<br><span class="tiny muted">截止 ' + esc(c.deadline || '—') + '</span></td>' +
          '<td class="num">' + signups.length + (quota ? ' / ' + quota : '') + '<div class="prog"><i style="width:' + pct + '%"></i></div></td>' +
          '<td class="num">' + signups.filter((s) => s.paid).length + '</td>' +
          '<td class="nw"><button class="btn btn-sm btn-ghost" type="button" data-gct-signups="' + esc(c.id) + '">报名名单</button> ' +
          '<button class="btn btn-sm btn-ghost" type="button" data-gct-del="' + esc(c.id) + '">删除</button></td></tr>';
      }).join('');
      return '<div class="lib-card"><h3>发布考证项目</h3>' +
        '<div class="gov-form">' +
        '<div class="field"><label>证书名称</label><input class="input" id="gct-name" placeholder="例如：全国计算机等级考试（二级）"></div>' +
        '<div class="field"><label>发证机构</label><input class="input" id="gct-org" value="教育部教育考试院"></div>' +
        '<div class="field"><label>类型</label><select class="input" id="gct-level"><option>国家级</option><option>省级</option><option>职业技能</option><option>社会证书</option></select></div>' +
        '<div class="field"><label>报名费（元）</label><input class="input" id="gct-fee" type="number" value="120"></div>' +
        '<div class="field"><label>考试日期</label><input class="input" id="gct-exam" type="date"></div>' +
        '<div class="field"><label>报名截止</label><input class="input" id="gct-deadline" type="date"></div>' +
        '<div class="field"><label>名额</label><input class="input" id="gct-quota" type="number" value="100"></div>' +
        '<div class="field"><label>考点</label><input class="input" id="gct-place" value="韶关校区"></div>' +
        '<div class="field"><label>说明</label><input class="input" id="gct-desc" placeholder="选填，学生端可见"></div>' +
        '<div class="field"><label>&nbsp;</label><button class="btn" type="button" id="gct-create">发布证书项目</button></div>' +
        '</div>' +
        '<p class="gov-note">学生报名时可选「校园卡支付」（实时扣款并写校园卡流水）或「到校缴费」；取消报名时已缴费用原路退回校园卡。报名名单、缴费状态在本页实时汇总。</p></div>' +
        '<div class="lib-card"><h3>证书项目（' + list.length + '）</h3>' +
        '<div class="gov-kpi">' +
        '<div class="cell"><b>' + list.length + '</b><span>证书项目</span></div>' +
        '<div class="cell"><b>' + allSignups + '</b><span>累计报名</span></div>' +
        '<div class="cell"><b>' + paidCount + '/' + allSignups + '</b><span>已缴费</span></div>' +
        '<div class="cell"><b>¥ ' + feeSum.toFixed(2) + '</b><span>报名费收入</span></div>' +
        '</div>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>项目</th><th class="num">报名费</th><th>考试 / 截止</th>' +
        '<th class="num">已报 / 名额</th><th class="num">已缴费</th><th>操作</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="6">还没有发布考证项目</td></tr>') + '</tbody></table></div></div>';
    }
    if (special === 'govChat') {
      const all = (g.chatsAll || []).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
      const ov = g.chatsOverview || { conversations: [], total: 0, messages: 0, people: 0 };
      const convs = (ov.conversations || []).slice().sort((a, b) => String(b.lastAt || '').localeCompare(String(a.lastAt || '')));
      const kw = (chatKw || '').trim();
      const role = chatRole || '全部';
      const hit = all.filter((m) => {
        if (role !== '全部' && m.fromRole !== role && m.toRole !== role) return false;
        if (!kw) return true;
        return [m.fromName, m.toName, m.from, m.to, m.text].join(' ').indexOf(kw) >= 0;
      });
      const roleOpts = ['全部', '学生', '教师', '管理员', '后勤', '财务处', '职工', '企业HR']
        .map((r) => '<option' + (r === role ? ' selected' : '') + '>' + esc(r) + '</option>').join('');
      const convRows = convs.filter((c) => !kw ||
        [c.fromName, c.toName, c.from, c.to, c.last].join(' ').indexOf(kw) >= 0).map((c) =>
        '<article class="adm-conv">' +
        '<div class="ac-head"><b>' + esc(c.fromName || c.from) + '</b><span class="ac-role">' + esc(c.fromRole || '') + '</span>' +
        '<i class="ac-arrow">→</i><b>' + esc(c.toName || c.to) + '</b><span class="ac-role">' + esc(c.toRole || '') + '</span>' +
        '<span class="ac-side">' + (c.count || 0) + ' 条 · ' + esc(String(c.lastAt || '').slice(5)) + '</span></div>' +
        '<p class="ac-last">' + esc(c.last || '') + '</p>' +
        '<p class="tiny muted">发起人：' + esc(c.initiatorName || c.initiator || '') +
        (c.jobId ? '　·　来源：招聘企业沟通（' + esc(c.company || c.jobId) + '）' : '') + '</p>' +
        '</article>').join('');
      const rows = hit.slice(0, 200).map((m) =>
        '<tr><td class="nw">' + esc(m.fromName || m.from) + '<br><span class="tiny muted">' + esc(m.fromRole || '') + ' · ' + esc(m.from) + '</span></td>' +
        '<td class="nw">' + esc(m.toName || m.to) + '<br><span class="tiny muted">' + esc(m.toRole || '') + ' · ' + esc(m.to) + '</span></td>' +
        '<td class="chat-msg">' + esc(m.text) + '</td>' +
        '<td class="nw">' + esc(m.at || '') + '<br><span class="tiny muted">' + (m.read ? '已读' : '未读') + '</span></td></tr>').join('');
      return '<div class="lib-card"><h3>私聊会话（全部角色互通）</h3>' +
        '<div class="gov-kpi">' +
        '<div class="cell"><b>' + (ov.messages || all.length) + '</b><span>累计消息</span></div>' +
        '<div class="cell"><b>' + (ov.total || convs.length) + '</b><span>会话数</span></div>' +
        '<div class="cell"><b>' + (ov.people || 0) + '</b><span>参与人数</span></div>' +
        '<div class="cell"><b>' + (g.chatsOverview ? convs.filter((c) => c.jobId).length : 0) + '</b><span>来自招聘沟通</span></div>' +
        '</div>' +
        '<div class="gov-form">' +
        '  <div class="field"><label>关键词（姓名 / 账号 / 内容）</label><input class="input" id="gchat-kw" value="' + esc(kw) + '" placeholder="输入后按回车筛选"></div>' +
        '  <div class="field"><label>角色</label><select class="input" id="gchat-role">' + roleOpts + '</select></div>' +
        '  <div class="field"><label>&nbsp;</label><button class="btn btn-sm btn-ghost" type="button" id="gchat-reset">重置筛选</button></div>' +
        '</div>' +
        '<div class="adm-convs">' + (convRows || '<p class="empty">暂无会话</p>') + '</div>' +
        '<h3 style="margin-top:16px">全部消息明细</h3>' +
        '<div class="tbl-wrap"><table class="lib-table gov-chat-table"><thead><tr><th>发起人</th><th>接收人</th><th>内容</th><th>时间</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="4">暂无聊天记录</td></tr>') + '</tbody></table></div></div>';
    }
    if (special === 'govNotice') {
      const covers = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', 'n10'];
      const list = (g.notices || []).slice().sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));
      const rows = list.slice(0, 14).map((n) =>
        '<tr><td>' + esc(n.title) + (n.summary ? '<br><span class="tiny muted">' + esc(n.summary) + '</span>' : '') + '</td>' +
        '<td class="nw">' + esc(n.type) + '</td><td class="nw">' + esc(n.college || '全校') + '</td><td class="nw">' + esc(n.date) + '</td>' +
        '<td class="nw"><button class="btn btn-sm btn-danger" type="button" data-gn-del="' + esc(n.id) + '">删除</button></td></tr>').join('');
      return '<div class="lib-card"><h3>发布通知 / 公告</h3>' +
        '<div class="edit-form">' +
        '  <div class="field-row">' +
        '    <div class="field"><label>栏目类型</label><select class="input" id="gn-type">' +
        ['学院公告', '通知公告', '活动通知', '教务通知', '后勤通知'].map((t) => '<option>' + t + '</option>').join('') +
        '    </select></div>' +
        '    <div class="field"><label>发布日期</label><input class="input" id="gn-date" type="date" value="' + todayStr() + '"></div>' +
        '  </div>' +
        '  <div class="field"><label>归属二级学院（可选，用于学院主页聚合）</label><select class="input" id="gn-college">' +
        '<option value="">全校 / 不属于二级学院</option>' +
        ['计算机二级学院', '机电工程学院', '经济管理学院', '马克思主义学院', '教育学院']
          .map((c) => '<option value="' + c + '">' + c + '</option>').join('') +
        '  </select></div>' +
        '  <div class="field"><label>标题</label><input class="input" id="gn-title" placeholder="例如：关于开展 2039 年春季学期学费缴纳工作的通知"></div>' +
        '  <div class="field-row">' +
        '    <div class="field"><label>封面图</label><select class="input" id="gn-cover">' +
        covers.map((c) => '<option value="assets/notices/' + c + '.jpg">校园风景封面 ' + c.slice(1) + '</option>').join('') +
        '    </select></div>' +
        '    <div class="field"><label>摘要（留空自动截取正文）</label><input class="input" id="gn-summary" placeholder="一句话说明"></div>' +
        '  </div>' +
        '  <div class="field"><label>正文（每行一段）</label><textarea class="textarea" id="gn-content" rows="6" placeholder="第一段正文&#10;第二段正文"></textarea></div>' +
        '  <div class="form-ops"><button class="btn" type="button" id="gn-create">发布通知</button>' +
        '  <span class="tiny muted">发布后立即出现在学生 / 教师首页的「通知」列表与详情页</span></div>' +
        '</div></div>' +
        '<div class="lib-card"><h3>最近发布（' + list.length + '）</h3>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>标题</th><th>类型</th><th>学院</th><th>日期</th><th>操作</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="5">暂无通知</td></tr>') + '</tbody></table></div></div>';
    }
    if (special === 'govJobForm') {
      const jobs = g.jobs || [];
      const apps = g.applications || [];
      const rows = jobs.map((j) => {
        const mine = apps.filter((a) => a.jobId === j.id).length;
        return '<tr><td>' + esc(j.company) + '<br><span class="tiny muted">' + esc(j.title) + ' · ' + esc(j.salary || '面议') + '</span></td>' +
          '<td class="nw">' + esc(j.city || '—') + '</td><td class="num">' + mine + '</td>' +
          '<td class="nw"><button class="btn btn-sm btn-danger" type="button" data-gj-del="' + esc(j.id) + '">下架</button></td></tr>';
      }).join('');
      const f = (label, id, ph, type) =>
        '<div class="field"><label>' + label + '</label><input class="input" id="' + id + '"' +
        (type ? ' type="' + type + '"' : '') + ' placeholder="' + ph + '"></div>';
      return '<div class="lib-card"><h3>录入企业招聘信息</h3>' +
        '<div class="edit-form">' +
        '  <div class="field-row">' + f('企业名称', 'gj-company', '例如：韶关市云启科技有限公司') + f('企业简称', 'gj-short', '留空取企业名前两字') + '</div>' +
        '  <div class="field-row">' + f('招聘职位', 'gj-title', '例如：Java 开发工程师') + f('薪资范围', 'gj-salary', '例如：6-9K') + '</div>' +
        '  <div class="field-row">' + f('最低月薪（元）', 'gj-min', '例如 6000', 'number') + f('最高月薪（元）', 'gj-max', '例如 9000', 'number') + '</div>' +
        '  <div class="field-row">' + f('城市', 'gj-city', '韶关市') + f('区 / 县', 'gj-district', '武江区') + '</div>' +
        '  <div class="field-row">' + f('街道', 'gj-town', '新华街道') + f('详细地址', 'gj-address', '办公地址') + '</div>' +
        '  <div class="field-row">' + f('所属行业', 'gj-industry', '例如：信息技术') + f('企业规模', 'gj-scale', '例如：50-150 人') + '</div>' +
        '  <div class="field-row">' + f('招聘负责人', 'gj-hr', '例如：李经理') + f('负责人职位', 'gj-hrtitle', '例如：HR 主管') + '</div>' +
        '  <div class="field-row">' + f('联系电话', 'gj-phone', '例如：0751-8888888') + f('岗位标签', 'gj-tags', '五险一金、双休、带薪年假') + '</div>' +
        '  <div class="field"><label>岗位职责与要求</label><textarea class="textarea" id="gj-desc" rows="3" placeholder="工作内容、任职要求等"></textarea></div>' +
        '  <div class="field"><label>企业简介</label><textarea class="textarea" id="gj-intro" rows="3" placeholder="企业主营业务、发展情况"></textarea></div>' +
        '  <div class="field"><label>任职要求（顿号或换行分隔，用于详情页逐条展示）</label><textarea class="textarea" id="gj-req" rows="2" placeholder="本科及以上学历、熟悉 Java"></textarea></div>' +
        '  <div class="form-ops"><button class="btn" type="button" id="gj-create">发布职位</button>' +
        '  <span class="tiny muted">发布后立即出现在「招聘」模块，学生可直接投递简历</span></div>' +
        '</div></div>' +
        '<div class="lib-card"><h3>已发布职位（' + jobs.length + '）</h3>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>企业与职位</th><th>城市</th><th class="num">投递</th><th>操作</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="4">暂无职位</td></tr>') + '</tbody></table></div></div>';
    }
if (special === 'govFee') {
      const fb = g.feeBills || {};
      const bills = fb.bills || [];
      const students = fb.students || [];
      const sum = fb.summary || {};
      const year = fb.year || '';
      const years = (fb.years || []).length ? fb.years : [year];
      const allYears = !!fb.yearAll;
      const activeYear = allYears ? '全部学年' : year;
      const peopleStudents = (g.people && g.people.students) || [];
      const classes = [];
      peopleStudents.forEach((s) => { if (s.className && classes.indexOf(s.className) < 0) classes.push(s.className); });
      const yearOpts = years.map((y) => '<option value="' + esc(y) + '"' + (y === year ? ' selected' : '') + '>' + esc(y) + '</option>').join('');
      const filterOpts = '<option value=""' + (allYears ? ' selected' : '') + '>全部学年</option>' +
        years.map((y) => '<option value="' + esc(y) + '"' + (!allYears && y === year ? ' selected' : '') + '>' + esc(y) + ' 学年</option>').join('');
      const classOpts = classes.map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
      const studentChecks = peopleStudents.map((s) =>
        '<label class="fee-check"><input type="checkbox" data-fee-stu value="' + esc(s.account) + '">' +
        '<span>' + esc(s.name) + '<i>' + esc(s.account) + '</i></span></label>').join('');
      const unpaidStudents = students.filter((s) => s.status !== '已缴清').sort((a, b) => b.unpaid - a.unpaid);
      const yearCells = (fb.yearSummary || []).map((y) =>
        '<div class="fy-cell"><b>' + esc(y.year) + '</b><span>应缴 ¥' + esc(Number(y.total || 0).toFixed(0)) +
        '</span><span>已收 ¥' + esc(Number(y.paid || 0).toFixed(0)) +
        '</span><span class="warn">待收 ¥' + esc(Number(y.unpaid || 0).toFixed(0)) + '</span></div>').join('');
      const kpi = '<div class="gov-kpi">' +
        '<div class="cell"><b>¥ ' + esc(Number(sum.total || 0).toFixed(0)) + '</b><span>' + esc(activeYear) + '应缴</span></div>' +
        '<div class="cell"><b>¥ ' + esc(Number(sum.paid || 0).toFixed(0)) + '</b><span>已收金额</span></div>' +
        '<div class="cell"><b>¥ ' + esc(Number(sum.unpaid || 0).toFixed(0)) + '</b><span>待收金额</span></div>' +
        '<div class="cell"><b>' + esc(unpaidStudents.length) + '</b><span>未缴清人数</span></div>' +
        '<div class="cell"><b>' + (sum.paidCount || 0) + '/' + ((sum.paidCount || 0) + (sum.unpaidCount || 0)) + '</b><span>已缴笔数</span></div>' +
        (sum.refundCount ? '<div class="cell"><b>¥ ' + esc(Number(sum.refunded || 0).toFixed(0)) + '</b><span>已退费 ' + esc(sum.refundCount) + ' 笔</span></div>' : '') +
        '</div>' +
        (yearCells ? '<div class="fy-strip">' + yearCells + '</div>' : '');

      const billRows = bills.slice(0, 200).map((r) =>
        '<tr><td>' + esc(r.name) + '<br><span class="tiny muted">' + esc(r.account) + ' · ' + esc(r.className || '—') + '</span></td>' +
        '<td class="nw">' + esc(r.role || '学生') + '</td>' +
        '<td class="nw">' + esc(r.item) + '<br><span class="tiny muted">' + esc(r.type) + ' · ' + esc(r.year) + '</span></td>' +
        '<td class="num">¥ ' + esc(Number(r.amount || 0).toFixed(2)) + '</td>' +
        '<td class="nw">' + esc(r.deadline || '') + '</td>' +
        '<td class="nw">' + (r.status === '已缴'
          ? '<span class="status paid">已缴</span><br><span class="tiny muted">' + esc(String(r.paidAt || '').slice(5)) + (r.channel ? ' · ' + esc(r.channel) : '') + '</span>'
          : r.status === '已退费'
            ? '<span class="status wait">已退费</span><br><span class="tiny muted">' + esc(String(r.refundAt || '').slice(5)) + '</span>'
            : '<span class="status unpaid">待缴</span>') +
        '<br><span class="tiny muted">' + esc(r.source || '') + (r.paidBy && r.paidBy !== r.account ? ' · 代收 ' + esc(r.paidBy) : '') + '</span></td>' +
        '<td class="nw">' + (r.status === '已缴'
          ? ''
          : '<button class="btn btn-sm" type="button" data-fb-urge="' + esc(r.account || '') + '" data-fb-name="' + esc(r.name || '') + '">催缴</button> ') +
        (r.status === '已缴'
          ? '<button class="btn btn-sm btn-ghost" type="button" data-fb-refund="' + esc(r.id) + '">退费</button>'
          : (r.status === '已退费' ? '<span class="tiny muted">已冲减收入</span>'
            : '<button class="btn btn-sm btn-danger" type="button" data-fb-del="' + esc(r.id) + '">删除</button>')) + '</td></tr>').join('');

      const stuRows = unpaidStudents.map((s) =>
        '<tr><td>' + esc(s.name) + '<br><span class="tiny muted">' + esc(s.account) + '</span></td>' +
        '<td>' + esc(s.className || '—') + '</td>' +
        '<td class="num">¥ ' + esc(Number(s.total || 0).toFixed(2)) + '</td>' +
        '<td class="num">¥ ' + esc(Number(s.paid || 0).toFixed(2)) + '</td>' +
        '<td class="num">¥ ' + esc(Number(s.unpaid || 0).toFixed(2)) + '</td>' +
        '<td class="nw"><span class="status ' + (s.status === '部分已缴' ? 'wait' : 'unpaid') + '">' + esc(s.status) + '</span></td></tr>').join('');

      return '<div class="gf-bar">' +
        '<div class="gf-filter"><label>学年口径</label><select class="input" id="gf-year-filter">' + filterOpts + '</select></div>' +
        '<span class="tiny muted">按学年核对已缴 / 未缴；选「全部学年」可看历年欠费</span></div>' +
        kpi +
        '<div class="lib-card"><h3>发起待缴费项目</h3>' +
        '<div class="edit-form">' +
        '  <div class="field-row">' +
        '    <div class="field"><label>缴费类型</label><select class="input" id="gf-type">' +
        '  <optgroup label="教育类（仅学生）">' +
        ['学费', '学杂费', '教材费', '实验费', '实习费', '补考费'].map((t) => '<option>' + t + '</option>').join('') +
        '  </optgroup><optgroup label="生活类（学生 / 教职工）">' +
        ['住宿费', '上网费', '水电费', '空调费', '热水费', '体检费'].map((t) => '<option>' + t + '</option>').join('') +
        '  </optgroup></select></div>' +
        '    <div class="field"><label>项目名称</label><input class="input" id="gf-item" placeholder="例如：2039-2040学年第一学期学费"></div>' +
        '  </div>' +
        '  <div class="field-row">' +
        '    <div class="field"><label>金额（元）</label><input class="input" id="gf-amount" placeholder="例如：5800"></div>' +
        '    <div class="field"><label>学年</label><select class="input" id="gf-year">' + yearOpts + '</select></div>' +
        '  </div>' +
        '  <div class="field-row">' +
        '    <div class="field"><label>应缴截止日期</label><input class="input" id="gf-deadline" type="date" value="' + todayStr() + '"></div>' +
        '    <div class="field"><label>推送范围</label><select class="input" id="gf-target">' +
        '      <option value="class">指定班级全体学生</option>' +
        '      <option value="accounts">指定学生（勾选下方名单）</option>' +
        '      <option value="new">全部新生（已录取）</option>' +
        '      <option value="old">全部老生（在读）</option>' +
        '      <option value="all">全校学生</option>' +
        '      <option value="allStaff">全体教职工（生活类缴费）</option>' +
        '      <option value="teachers">仅教师（生活类缴费）</option>' +
        '      <option value="staff">仅职工 / 后勤 / 财务（生活类缴费）</option>' +
        '    </select></div>' +
        '  </div>' +
        '  <div class="field"><label>班级（推送范围为整班时生效）</label><select class="input" id="gf-class">' + classOpts + '</select></div>' +
        '  <div class="field"><label>指定学生（可多选）</label><div class="fee-checks">' + (studentChecks || '<span class="tiny muted">名册暂无学生</span>') + '</div></div>' +
        '  <div class="form-ops"><button class="btn" type="button" id="gf-create-bill">发起并推送账单</button>' +
        '  <span class="tiny muted">按人员名单生成待缴账单，学生登录缴费模块即可看到；学费等教育类只发学生，教职工只收生活类缴费</span></div>' +
        '</div></div>' +
        '<div class="lib-card"><h3>按学年自动推送</h3>' +
        '<p class="small muted">对全部在册学生按当前学年生成「学费 + 学杂费」，新生另加住宿费；同一学生同一学年同一项目不会重复生成。新预入学生在录入名册时也会自动推送。</p>' +
        '<div class="import-ops"><button class="btn btn-sm" type="button" id="gf-autopush">推送当前学年学费 / 学杂费</button>' +
        '<span class="tiny muted">当前学年：' + esc(year) + '</span></div></div>' +
        '<div class="lib-card"><h3>批量导入账单（Excel / CSV）</h3>' +
        '<div class="import-row">' +
        '  <div class="field"><label>选择文件</label><input class="input file-input" type="file" id="gf-file" accept=".xlsx,.csv,.txt"><span class="tiny muted" id="gf-picked"></span></div>' +
        '  <div class="import-ops">' +
        '    <button class="btn btn-sm" type="button" id="gf-import-bill">开始导入</button>' +
        '    <button class="btn btn-sm btn-ghost" type="button" id="gf-tpl-bill">下载模板</button>' +
        '  </div>' +
        '</div>' +
        '<p class="tiny muted">表头可写：学号、身份证号、姓名、类型、项目、金额、截止日期、学年；按学号或身份证号匹配预录名册，匹配不到的行会列在结果里。</p>' +
        '<div id="gf-result"></div></div>' +
        '<div class="lib-card"><h3>未缴清名单（' + unpaidStudents.length + '）</h3>' +
        '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th>缴费人</th><th>班级 / 部门</th><th class="num">应缴</th><th class="num">已缴</th><th class="num">待缴</th><th>状态</th></tr></thead><tbody>' +
        (stuRows || '<tr><td colspan="6">全部缴清</td></tr>') + '</tbody></table></div></div>' +
        '<div class="lib-card"><h3>账单清单（' + bills.length + '）</h3>' +
        '<div class="tbl-wrap"><table class="lib-table gov-pay-table"><thead><tr><th>缴费人</th><th>角色</th><th>项目</th><th class="num">金额</th><th>截止</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
        (billRows || '<tr><td colspan="7">暂无账单</td></tr>') + '</tbody></table></div>' +
        '<p class="tiny muted" style="margin-top:6px">已缴账单不退库删除，「退费」会登记退费时间与原因，并同步冲减财务处已收金额与学校总余额；待缴账单可直接删除。</p></div>';
    }
// govPeople
    const people = g.people || { students: [], teachers: [], staff: [] };
    const resigns = (g.resignations || []).filter((r) => r.status === '待审批');
    const delBtn = (kind, p) => (p.created
      ? '<button class="btn btn-sm btn-danger" type="button" data-gp-del="' + esc(p.account) + '" data-gp-kind="' + kind + '">删除</button>'
      : '<span class="tiny muted">原始名册</span>');
    const statusSel = (kind, p, options) =>
      '<select class="input gp-status" data-gp-status="' + esc(p.account) + '" data-gp-kind="' + kind + '">' +
      options.map((o) => '<option' + (o === (p.status || '') ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
    // 分类维度：学院 / 专业 / 班级 / 职位 / 工种，全部从现有名册里聚合，避免手写维护
    const uniq = (arr) => {
      const seen = {};
      const out = [];
      arr.forEach((v) => {
        const k = String(v || '').trim();
        if (k && k !== '—' && !seen[k]) { seen[k] = 1; out.push(k); }
      });
      return out.sort((a, b) => a.localeCompare(b, 'zh'));
    };
    const collegeOpts = uniq([].concat(
      (people.students || []).map((x) => x.college),
      (people.teachers || []).map((x) => x.college),
      (people.staff || []).map((x) => x.college || x.org)
    ));
    const majorOpts = uniq((people.students || []).map((x) => x.major));
    const classOpts = uniq((people.students || []).map((x) => x.className));
    const titleOpts = uniq([].concat(
      (people.teachers || []).map((x) => x.title),
      (people.staff || []).map((x) => x.title),
      (people.staff || []).map((x) => x.position)
    ));
    const statusOpts = uniq([].concat(
      (people.students || []).map((x) => x.status),
      (people.teachers || []).map((x) => x.status),
      (people.staff || []).map((x) => x.status)
    ));
    const opt = (list) => list.map((v) => '<option value="' + esc(v) + '">' + esc(v) + '</option>').join('');
    const adjustBtn = (kind, p2) =>
      '<button class="btn btn-sm btn-ghost" type="button" data-gp-adjust="' + esc(p2.account) + '" data-gp-kind="' + kind + '">调整归属</button> ';
    const rowAttr = (kind, p2) =>
      ' data-gp-row="1" data-kind="' + kind + '" data-college="' + esc(p2.college || p2.org || '') + '"' +
      ' data-major="' + esc(p2.major || '') + '" data-class="' + esc(p2.className || '') + '"' +
      ' data-title="' + esc(p2.title || p2.position || '') + '" data-status="' + esc(p2.status || '') + '"' +
      ' data-key="' + esc([p2.name, p2.account, p2.idCard, p2.phone, p2.major, p2.className, p2.college, p2.org].filter(Boolean).join(' ')) + '"';
    const sRows = (people.students || []).map((s) =>
      '<tr' + rowAttr('students', s) + '><td class="nw">' + esc(s.account) + '</td>' +
      '<td class="nw">' + esc(s.name) + '</td>' +
      '<td class="nw">' + esc(s.gender || '—') + '</td>' +
      '<td class="nw">' + esc(String(s.idCard || '').replace(/[^0-9Xx]/g, '').toUpperCase() || '未登记') + '</td>' +
      '<td>' + esc(s.college || '—') + '</td>' +
      '<td>' + esc(s.major || '—') + '</td>' +
      '<td class="nw">' + esc(s.className || '—') + '</td>' +
      '<td class="nw">' + esc(s.grade || '—') + '</td>' +
      '<td class="nw">' + esc(s.phone || '—') + '</td>' +
      '<td class="nw">' + esc(s.dorm || '—') + '</td>' +
      '<td class="nw">' + esc(s.origin || '—') + '</td>' +
      '<td class="nw">' + statusSel('students', s, ['已录取', '在籍', '休学', '毕业']) + '</td>' +
      '<td class="nw">' + adjustBtn('students', s) + delBtn('students', s) + '</td></tr>').join('');
    const tRows = (people.teachers || []).map((t) =>
      '<tr' + rowAttr('teachers', t) + '><td class="nw">' + esc(t.account) + '</td><td class="nw">' + esc(t.name) + '</td>' +
      '<td class="nw">' + esc(t.gender || '—') + '</td>' +
      '<td class="nw">' + esc(String(t.idCard || '').replace(/[^0-9Xx]/g, '').toUpperCase() || '未登记') + '</td>' +
      '<td class="nw">' + esc(t.phone || '—') + '</td>' +
      '<td>' + esc(t.college || '—') + '</td><td>' + esc(t.title || '—') + '</td>' +
      '<td class="nw">' + esc(t.onboardDate || '—') + '</td>' +
      '<td class="nw">' + statusSel('teachers', t, ['在编', '已离职']) + '</td>' +
      '<td class="nw">' + adjustBtn('teachers', t) + delBtn('teachers', t) + '</td></tr>').join('');
    const fRows = (people.staff || []).map((t) =>
      '<tr' + rowAttr('staff', t) + '><td class="nw">' + esc(t.account) + '</td><td class="nw">' + esc(t.name) + '</td>' +
      '<td class="nw">' + esc(t.gender || '—') + '</td>' +
      '<td class="nw">' + esc(String(t.idCard || '').replace(/[^0-9Xx]/g, '').toUpperCase() || '未登记') + '</td>' +
      '<td class="nw">' + esc(t.phone || '—') + '</td>' +
      '<td>' + esc(t.org || '—') + '</td><td>' + esc(t.title || '—') + '</td>' +
      '<td class="nw">' + esc(t.onboardDate || '—') + '</td>' +
      '<td class="nw">' + statusSel('staff', t, ['在职', '已离职']) + '</td>' +
      '<td class="nw">' + adjustBtn('staff', t) + delBtn('staff', t) + '</td></tr>').join('');
    const resignRows = resigns.map((r) =>
      '<div class="ck-row"><div class="who"><b>' + esc(r.name || r.account) + ' · ' + esc(r.role || '') + '</b>' +
      '<span>' + esc(r.org || '') + ' · ' + esc(r.reason || '') + ' · ' + esc(r.at || '') + '</span></div>' +
      '<button class="btn btn-sm" type="button" data-rs-approve="' + esc(r.id) + '">同意离职</button>' +
      '<button class="btn btn-sm btn-ghost" type="button" data-rs-reject="' + esc(r.id) + '">驳回</button></div>').join('');
    return '<div class="lib-card"><h3>离职申请审批（' + resigns.length + '）</h3>' +
      (resignRowSafe(resignRows) || '<p class="tiny muted" style="padding:6px 0">暂无待审批的离职申请</p>') + '</div>' +
      '<div class="lib-card"><h3>手动录入学号 / 工号</h3>' +
      '<div class="edit-form" data-gp-form="1">' +
      '  <div class="field-row">' +
      '    <div class="field"><label>录入到</label><select class="input" id="gp-new-target">' +
      '      <option value="students">学生名册（学号）</option><option value="teachers">教师名册（工号）</option><option value="staff">职工名册（工号）</option>' +
      '    </select></div>' +
      '    <div class="field"><label>学号 / 工号</label><div class="prog-row">' +
      '      <input class="input" id="gp-new-account" placeholder="如 2040101015">' +
      '      <button class="btn btn-sm btn-ghost" type="button" id="gp-gen">自动生成</button></div></div>' +
      '  </div>' +
      '  <div class="field-row">' +
      '    <div class="field"><label>姓名</label><input class="input" id="gp-new-name" placeholder="请填写真实姓名"></div>' +
      '    <div class="field"><label>性别</label><select class="input" id="gp-new-gender"><option value="">未填写</option><option>男</option><option>女</option></select></div>' +
      '  </div>' +
      '  <div class="field-row">' +
      '    <div class="field"><label>身份证号（学生必填）</label><input class="input" id="gp-new-idcard" maxlength="18" placeholder="18 位身份证号"></div>' +
      '    <div class="field"><label>联系电话</label><input class="input" id="gp-new-phone" placeholder="如 13800000000"></div>' +
      '  </div>' +
      '  <div class="field-row">' +
      '    <div class="field"><label>班级（学生）</label><input class="input" id="gp-new-class" placeholder="如 40级IT9班"></div>' +
      '    <div class="field"><label>年级（学生）</label><input class="input" id="gp-new-grade" placeholder="如 2037级"></div>' +
      '  </div>' +
      '  <div class="field-row">' +
      '    <div class="field"><label>专业（学生）</label><input class="input" id="gp-new-major" placeholder="如 计算机应用技术"></div>' +
      '    <div class="field"><label>学院 / 部门</label><input class="input" id="gp-new-org" placeholder="学生教师填学院，职工填部门"></div>' +
      '  </div>' +
      '  <div class="field-row">' +
      '    <div class="field"><label>宿舍（学生）</label><input class="input" id="gp-new-dorm" placeholder="如 6#308"></div>' +
      '    <div class="field"><label>生源地（学生）</label><input class="input" id="gp-new-origin" placeholder="如 广东韶关"></div>' +
      '  </div>' +
      '  <div class="form-ops"><button class="btn" type="button" id="gp-create">录入名册</button>' +
      '  <span class="tiny muted">学生须填完整的 18 位身份证号；录入后自动推送本学年学费、学杂费待缴账单</span></div>' +
      '</div><div id="gp-create-result"></div></div>' +
      '<div class="lib-card"><h3>人员名单导入（Excel / CSV）</h3>' +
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
      '<p class="tiny muted">表头可写：学号 / 工号、姓名、身份证号、性别、班级、年级、专业、学院、部门、电话、宿舍、生源地、状态；学生必须带 18 位身份证号，缺号或位数不对的行不会录入。</p>' +
      '<div id="gp-result"></div></div>' +
      '<div class="lib-card"><h3>人员检索与分类</h3>' +
      '<div class="roster-filters">' +
      '  <select class="input" id="gp-f-kind"><option value="">全部类别</option><option value="students">学生</option><option value="teachers">教师</option><option value="staff">职工</option></select>' +
      '  <select class="input" id="gp-f-college"><option value="">全部学院 / 部门</option>' + opt(collegeOpts) + '</select>' +
      '  <select class="input" id="gp-f-major"><option value="">全部专业</option>' + opt(majorOpts) + '</select>' +
      '  <select class="input" id="gp-f-class"><option value="">全部班级</option>' + opt(classOpts) + '</select>' +
      '  <select class="input" id="gp-f-title"><option value="">全部职位 / 工种</option>' + opt(titleOpts) + '</select>' +
      '  <select class="input" id="gp-f-status"><option value="">全部状态</option>' + opt(statusOpts) + '</select>' +
      '  <input class="input" id="gp-f-key" placeholder="搜索姓名 / 学号 / 工号 / 身份证 / 电话">' +
      '</div>' +
      '<div class="roster-count" id="gp-f-count">共 ' + ((people.students || []).length + (people.teachers || []).length + (people.staff || []).length) + ' 人（学生 ' + (people.students || []).length + ' · 教师 ' + (people.teachers || []).length + ' · 职工 ' + (people.staff || []).length + '）</div>' +
      '<div id="gp-adjust"></div></div>' +
      '<div class="lib-card"><h3>预录学生名册（' + (people.students || []).length + '）</h3>' +
      '<div class="tbl-wrap"><table class="lib-table gov-people-table"><thead><tr><th>学号</th><th>姓名</th><th>性别</th><th>身份证号</th><th>学院</th><th>专业</th><th>班级</th><th>年级</th><th>电话</th><th>宿舍</th><th>生源</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
      (sRows || '<tr><td colspan="13">暂无学生</td></tr>') + '</tbody></table></div></div>' +
      '<div class="lib-card"><h3>教师名册（' + (people.teachers || []).length + '）</h3>' +
      '<div class="tbl-wrap"><table class="lib-table gov-people-table"><thead><tr><th>工号</th><th>姓名</th><th>性别</th><th>身份证号</th><th>电话</th><th>学院</th><th>职称</th><th>入职时间</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
      (tRows || '<tr><td colspan="10">暂无教师</td></tr>') + '</tbody></table></div></div>' +
      '<div class="lib-card"><h3>职工名册（' + (people.staff || []).length + '）</h3>' +
      '<div class="tbl-wrap"><table class="lib-table gov-people-table"><thead><tr><th>账号</th><th>姓名</th><th>性别</th><th>身份证号</th><th>电话</th><th>部门</th><th>职称 / 岗位</th><th>入职时间</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
      (fRows || '<tr><td colspan="10">暂无职工</td></tr>') + '</tbody></table></div></div>';
  }

  function resignRowSafe(html) {
    return html || '';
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

  /* ------------------------------------------------------------------ 校园设备台账 */
  const DEV_TYPE_ICON = { 洗衣机: '🧺', 吹风机: '💨', 热水机: '🚿', 饮水机: '💧' };

  function devMoney(v) { return Number(v || 0).toFixed(2); }

  function devStatusChip(d) {
    const cls = d.status === '使用中' ? 'busy' : d.status === '维修中' ? 'repair' : (d.status === '离线' ? 'offline' : 'idle');
    return '<span class="dev-status ' + cls + '">' + esc(d.status || '空闲') + '</span>';
  }

  function devWeekChart(week) {
    const list = week || [];
    if (!list.length) return '';
    const W = Math.max(320, list.length * 54);
    const H = 118;
    const padB = 18;
    const top = 10;
    const max = Math.max(1, Math.max.apply(null, list.map((d) => Number(d.revenue) || 0)));
    const gap = W / list.length;
    let bars = '';
    list.forEach((d, i) => {
      const h = Math.round(((Number(d.revenue) || 0) / max) * (H - padB - top));
      const x = Math.round(i * gap + gap * 0.26);
      const w = Math.round(gap * 0.48);
      bars += '<rect x="' + x + '" y="' + (H - padB - h) + '" width="' + w + '" height="' + Math.max(h, 2) + '" rx="4" fill="#169BD5"/>' +
        '<text x="' + (x + w / 2) + '" y="' + (H - 5) + '" text-anchor="middle" font-size="9" fill="#8ba3a9">' + esc(d.label || '') + '</text>';
    });
    return '<div class="chart-scroll"><svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" class="chart-svg">' +
      '<line x1="0" y1="' + (H - padB) + '" x2="' + W + '" y2="' + (H - padB) + '" stroke="#E7F1F3"/>' + bars + '</svg></div>';
  }

  function deviceAdminPanel(gov) {
    const g = gov || {};
    const wrap = g.devices || {};
    const st = g.devStats || {};
    const list = wrap.devices || [];
    if (!list.length) {
      return '<p class="empty">暂无设备台账，点下方「新增设备」开始录入</p>' +
        '<div class="form-ops"><button class="btn" type="button" id="dev-add">新增设备</button></div>';
    }
    const rows = list.map((dev) =>
      '<tr>' +
      '<td data-label="设备"><b>' + (DEV_TYPE_ICON[dev.type] || '🔌') + ' ' + esc(dev.name) + '</b><br>' +
      '<span class="tiny muted">' + esc(dev.code) + ' · ' + esc(dev.btId || '') + '</span></td>' +
      '<td data-label="类型">' + esc(dev.type) + '</td>' +
      '<td data-label="位置">' + esc(dev.place) + '</td>' +
      '<td data-label="计价">' + esc(dev.priceLabel || '') + '</td>' +
      '<td data-label="状态">' + devStatusChip(dev) + '</td>' +
      '<td data-label="使用">' + (dev.totalUses || 0) + '</td>' +
      '<td data-label="流水">¥ ' + devMoney(dev.revenue) + '</td>' +
      '<td class="dev-ops" data-label="操作">' +
      '<button type="button" class="btn btn-sm btn-ghost" data-dev-qr="' + esc(dev.id) + '">二维码</button>' +
      '<button type="button" class="btn btn-sm btn-gray" data-dev-edit="' + esc(dev.id) + '">编辑</button>' +
      '<button type="button" class="btn btn-sm" data-dev-maint="' + esc(dev.id) + '" data-act="' +
      (dev.status === '维修中' || dev.status === '离线' ? '恢复' : '维修') + '">' +
      (dev.status === '维修中' || dev.status === '离线' ? '恢复' : '报修') + '</button>' +
      '<button type="button" class="btn btn-sm btn-ghost dev-del" data-dev-del="' + esc(dev.id) + '">删除</button>' +
      '</td></tr>').join('');

    const typeRows = (st.byType || []).map((t) => {
      const maxUses = Math.max(1, Math.max.apply(null, (st.byType || []).map((x) => Number(x.uses) || 0)));
      const pct = Math.round(((Number(t.uses) || 0) / maxUses) * 100);
      return '<div class="st-row"><span class="st-name">' + (DEV_TYPE_ICON[t.type] || '') + ' ' + esc(t.type) + '</span>' +
        '<span class="st-bar"><i style="width:' + pct + '%;background:#169BD5"></i></span>' +
        '<span class="st-num">' + t.uses + ' 次 · ¥' + devMoney(t.revenue) + '</span></div>';
    }).join('');

    const recent = (st.recent || []).map((o) =>
      '<tr><td data-label="设备">' + esc(o.deviceName) + '<br><span class="tiny muted">' + esc(o.place || '') + '</span></td>' +
      '<td data-label="使用人">' + esc(o.userName || o.account) + '</td>' +
      '<td data-label="方式">' + esc(o.modeText || '') + '</td>' +
      '<td data-label="时长">' + (o.minutes || 0) + ' 分钟</td>' +
      '<td data-label="金额">¥ ' + devMoney(o.amount) + '</td>' +
      '<td data-label="时间">' + esc(o.endText || o.startText || '') + '</td>' +
      '<td data-label="状态">' + esc(o.status || '') + '</td></tr>').join('');

    return '' +
      '<div class="stat-grid dev-stat-grid">' +
      '<div class="stat-card"><p class="sv">' + (st.total || list.length) + '<small>台</small></p><p class="sl">设备总数</p><p class="se">空闲 ' + (st.idle || 0) + ' · 使用中 ' + (st.using || 0) + '</p></div>' +
      '<div class="stat-card"><p class="sv">' + (st.repair || 0) + '<small>台</small></p><p class="sl">维修 / 离线</p><p class="se">离线 ' + (st.offline || 0) + ' 台</p></div>' +
      '<div class="stat-card"><p class="sv">' + (st.todayOrders || 0) + '<small>单</small></p><p class="sl">今日使用</p><p class="se">收入 ¥' + devMoney(st.todayRevenue) + '</p></div>' +
      '<div class="stat-card"><p class="sv">' + devMoney((st.byType || []).reduce((s, t) => s + Number(t.revenue || 0), 0)) + '<small>元</small></p><p class="sl">累计流水</p><p class="se">近 7 天按天统计见下方</p></div>' +
      '</div>' +
      '<div class="lib-card"><h3>近 7 天设备收入（元）</h3>' + devWeekChart(st.week) + '</div>' +
      '<div class="lib-card"><h3>各类型使用情况</h3>' + (typeRows || '<p class="empty">暂无使用数据</p>') + '</div>' +
      '<div class="lib-card"><div class="dev-lib-head"><h3>设备台账（' + list.length + '）</h3>' +
      '<button class="btn btn-sm" type="button" id="dev-add">新增设备</button></div>' +
      '<div class="tbl-wrap"><table class="lib-table gov-device-table"><thead><tr>' +
      '<th>设备</th><th>类型</th><th>位置</th><th>计价</th><th>状态</th><th>使用</th><th>流水</th><th>操作</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="tiny muted" style="margin-top:8px">二维码为设备专属码（shanhe://device/设备编号），可打印张贴在机身；学生与教职工在「校园设备」页扫码或在蓝牙列表里连接后启动。</p>' +
      '</div>' +
      '<div class="lib-card"><h3>最近使用记录</h3>' +
      '<div class="tbl-wrap"><table class="lib-table gov-device-table"><thead><tr><th>设备</th><th>使用人</th><th>方式</th><th>时长</th><th>金额</th><th>时间</th><th>状态</th></tr></thead>' +
      '<tbody>' + (recent || '<tr><td colspan="7">暂无使用记录</td></tr>') + '</tbody></table></div></div>';
  }

  /* 新增 / 编辑设备：弹层表单，保存后由调用方刷新面板 */
  async function deviceEditor(dev) {
    const price = (dev && dev.price) || {};
    const draft = {
      id: dev ? dev.id : '',
      name: dev ? dev.name : '',
      type: dev ? dev.type : '洗衣机',
      place: dev ? dev.place : '',
      mode: price.mode || 'count',
      amount: price.amount != null ? price.amount : 4,
      minutes: price.minutes != null ? price.minutes : 45,
      rate: price.rate != null ? price.rate : 0.4,
      min: price.min != null ? price.min : 0.8,
      cap: price.cap != null ? price.cap : 5
    };
    const field = (label, html) => '<div class="field"><label>' + label + '</label>' + html + '</div>';
    const body = '<div class="dev-form">' +
      field('设备名称', '<input class="input" id="dev-f-name" value="' + esc(draft.name) + '" placeholder="例如 5栋1层 01号洗衣机">') +
      '<div class="field-row">' +
      '<div class="field"><label>类型</label><select class="input" id="dev-f-type">' +
      ['洗衣机', '吹风机', '热水机', '饮水机'].map((t) => '<option' + (t === draft.type ? ' selected' : '') + '>' + t + '</option>').join('') +
      '</select></div>' +
      field('安装位置', '<input class="input" id="dev-f-place" value="' + esc(draft.place) + '" placeholder="例如 5栋1层洗衣房">') +
      '</div>' +
      '<div class="field"><label>计价方式</label><select class="input" id="dev-f-mode">' +
      '<option value="count"' + (draft.mode === 'count' ? ' selected' : '') + '>按次计费</option>' +
      '<option value="time"' + (draft.mode === 'time' ? ' selected' : '') + '>按时长计费（元/分钟）</option>' +
      '</select></div>' +
      '<div id="dev-f-count-box"' + (draft.mode === 'count' ? '' : ' hidden') + '><div class="field-row">' +
      field('每次价格（元）', '<input class="input" id="dev-f-amount" type="number" step="0.1" min="0.1" value="' + draft.amount + '">') +
      field('含时长（分钟）', '<input class="input" id="dev-f-minutes" type="number" step="1" min="0" value="' + draft.minutes + '">') +
      '</div></div>' +
      '<div id="dev-f-time-box"' + (draft.mode === 'time' ? '' : ' hidden') + '>' +
      '<div class="field-row three">' +
      field('每分钟（元）', '<input class="input" id="dev-f-rate" type="number" step="0.1" min="0.1" value="' + draft.rate + '">') +
      field('最低消费（元）', '<input class="input" id="dev-f-min" type="number" step="0.1" min="0" value="' + draft.min + '">') +
      field('单次封顶（元）', '<input class="input" id="dev-f-cap" type="number" step="0.1" min="0" value="' + draft.cap + '">') +
      '</div></div>' +
      '<p class="tiny muted">设备编号与蓝牙编号由系统生成；价格调整只影响之后的使用，历史订单金额不变。</p>' +
      '</div>';
    const ok = await modal({
      title: dev ? '编辑设备' : '新增设备',
      body: body,
      actions: [{ label: '取消', value: null, ghost: true }, { label: '保存', value: 'save' }],
      onMount(box) {
        const bind = (id, key, cast) => {
          const el = box.querySelector('#' + id);
          if (!el) return;
          el.addEventListener('input', () => { draft[key] = cast ? cast(el.value) : el.value; });
          el.addEventListener('change', () => { draft[key] = cast ? cast(el.value) : el.value; });
        };
        bind('dev-f-name', 'name');
        bind('dev-f-place', 'place');
        bind('dev-f-amount', 'amount', Number);
        bind('dev-f-minutes', 'minutes', Number);
        bind('dev-f-rate', 'rate', Number);
        bind('dev-f-min', 'min', Number);
        bind('dev-f-cap', 'cap', Number);
        const typeSel = box.querySelector('#dev-f-type');
        if (typeSel) typeSel.addEventListener('change', () => { draft.type = typeSel.value; });
        const modeSel = box.querySelector('#dev-f-mode');
        if (modeSel) {
          const toggle = () => {
            draft.mode = modeSel.value;
            box.querySelector('#dev-f-count-box').hidden = modeSel.value === 'time';
            box.querySelector('#dev-f-time-box').hidden = modeSel.value !== 'time';
          };
          modeSel.addEventListener('change', toggle);
        }
      }
    });
    if (ok !== 'save') return false;
    const payload = {
      id: draft.id,
      name: draft.name,
      type: draft.type,
      place: draft.place,
      mode: draft.mode,
      amount: Number(draft.amount),
      minutes: Number(draft.minutes),
      rate: Number(draft.rate),
      min: Number(draft.min),
      cap: Number(draft.cap)
    };
    try {
      const res = await Api.post('/devices/save', payload);
      return res;
    } catch (e) {
      toast(e.message, 2800);
      return false;
    }
  }

  /* ------------------------------------------------------------------ 站点信息（页脚地址 / 电话 / 邮箱 / 备案） */
  let siteDraft = null;

  function siteDraftOf(site) {
    const s = site || {};
    return {
      name: s.name || '山河大学',
      enName: s.enName || '',
      badge: s.badge || '山河',
      slogan: s.slogan || '',
      phone: s.phone || '',
      fax: s.fax || '',
      admission: s.admission || '',
      email: s.email || '',
      copyright: s.copyright || '',
      icp: s.icp || '',
      police: s.police || '',
      campuses: (s.campuses || []).map((c) => ({ name: c.name || '', address: c.address || '', zip: c.zip || '' })),
      groups: (s.groups || []).map((g) => ({
        title: g.title || '',
        raw: (g.links || []).map((l) => (l.name || '') + '|' + (l.path || '')).join('\n')
      }))
    };
  }

  function sitePanel() {
    if (!siteDraft) siteDraft = siteDraftOf(cache && cache.gov && cache.gov.site);
    const d = siteDraft;
    const field = (label, id, val, ph) =>
      '<div class="field"><label>' + label + '</label>' +
      '<input class="input" id="' + id + '" value="' + esc(val || '') + '" placeholder="' + esc(ph || '') + '"></div>';
    const campuses = d.campuses.map((c, i) =>
      '<div class="site-row" data-ci="' + i + '">' +
      '<input class="input" data-cf="name" value="' + esc(c.name) + '" placeholder="校区名称">' +
      '<input class="input" data-cf="address" value="' + esc(c.address) + '" placeholder="地址">' +
      '<input class="input sf-zip-in" data-cf="zip" value="' + esc(c.zip) + '" placeholder="邮编">' +
      '<button class="btn btn-sm btn-ghost dev-del" type="button" data-cdel="' + i + '">删除</button>' +
      '</div>').join('');
    const groups = d.groups.map((g, i) =>
      '<div class="site-group" data-gi="' + i + '">' +
      '<div class="field-row">' +
      '<div class="field"><label>栏目名称</label><input class="input" data-gf="title" value="' + esc(g.title) + '" placeholder="例如 学生"></div>' +
      '<div class="field"><label>栏目链接（每行一条：名称|地址）</label>' +
      '<textarea class="input site-links" data-gf="raw" rows="4" placeholder="通知公告|#/notice">' + esc(g.raw) + '</textarea></div>' +
      '</div>' +
      '<button class="btn btn-sm btn-ghost dev-del" type="button" data-gdel="' + i + '">删除该栏目</button>' +
      '</div>').join('');
    return '<div class="lib-card">' +
      '<div class="dev-lib-head"><h3>站点信息</h3><div class="site-actions">' +
      '<button class="btn btn-sm btn-ghost" type="button" id="site-reset">还原</button>' +
      '<button class="btn btn-sm" type="button" id="site-save">保存并发布</button></div></div>' +
      '<div class="dev-form site-form">' +
      '<div class="field-row three">' + field('学校名称', 'site-name', d.name, '山河大学') +
      field('英文名称', 'site-en', d.enName, 'SHANHE UNIVERSITY') + field('校徽字', 'site-badge', d.badge, '山河') + '</div>' +
      field('校训 / 标语', 'site-slogan', d.slogan, '修身 明德 博学 致远') +
      '<div class="field-row">' + field('建校时间（年）', 'site-founded', d.founded || '2023', '2023') +
      '<div class="field"><span class="tiny muted">展示在首页页脚「建校于 XXXX 年」，只填年份</span></div></div>' +
      '<h4 class="site-h">校区地址</h4><div class="site-rows">' + (campuses || '<p class="tiny muted">暂无校区，点下方新增</p>') + '</div>' +
      '<button class="btn btn-sm btn-ghost" type="button" id="site-add-campus">+ 新增校区</button>' +
      '<h4 class="site-h">联系方式</h4>' +
      '<div class="field-row">' + field('电话', 'site-phone', d.phone, '0751-8880000') + field('传真', 'site-fax', d.fax, '0751-8880001') + '</div>' +
      '<div class="field-row">' + field('招生热线', 'site-admission', d.admission, '0751-8880002 / 0751-8880003') + field('邮箱', 'site-email', d.email, 'office@shanhe.edu.cn') + '</div>' +
      '<h4 class="site-h">版权与备案</h4>' +
      field('版权信息', 'site-copyright', d.copyright, '版权所有 © 山河大学') +
      '<div class="field-row">' + field('ICP 备案号', 'site-icp', d.icp, '粤ICP备2026000000号') + field('公安备案号', 'site-police', d.police, '粤公网安备 44020302000000号') + '</div>' +
      '<h4 class="site-h">页脚栏目</h4>' + (groups || '<p class="tiny muted">暂无栏目，点下方新增</p>') +
      '<button class="btn btn-sm btn-ghost" type="button" id="site-add-group">+ 新增栏目</button>' +
      '<p class="tiny muted" style="margin-top:10px">保存后首页底部页脚立即按这里的内容展示，游客也能看到。</p>' +
      '</div></div>';
  }

  function renderTab(data) {
    const conf = modules().filter((m) => m.key === activeTab)[0];
    if (!conf) return '<p class="empty">当前账号没有可管理的模块</p>';
    const list = data[conf.key] || [];
    if (conf.special === 'approval') return approvalCards(list);
    if (conf.special === 'library') return libraryPanel(cache && cache.library);
    if (conf.special === 'govDevice') return deviceAdminPanel(cache && cache.gov);
    if (conf.special === 'govSite') return sitePanel();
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
      blocks.push('<div class="st-block"><p class="st-title">审批申请（两阶段）</p>' +
        bar('待我终审', approvals.filter((a) => !a.done && a.stage === '管理处审批').length, approvals.length, '#F5A623') +
        bar('教师待批', approvals.filter((a) => !a.done && a.stage === '教师审批').length, approvals.length, '#169BD5') +
        bar('已通过', approvals.filter((a) => a.done && a.status !== '已驳回').length, approvals.length, '#37B26C') +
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
      else if (t.key === 'govNotice') count = ((cache && cache.gov && cache.gov.notices) || []).length;
      else if (t.key === 'govJobForm') count = ((cache && cache.gov && cache.gov.jobs) || []).length;
      else if (t.key === 'govFee') count = ((cache && cache.gov && cache.gov.feeBills && cache.gov.feeBills.bills) || []).length;
      else if (t.key === 'govChat') count = ((cache && cache.gov && cache.gov.chatsAll) || []).length;
      else if (t.key === 'govGpa') count = ((cache && cache.gov && cache.gov.gpaAll && cache.gov.gpaAll.students) || []).length;
      else if (t.key === 'govOnline') count = ((cache && cache.gov && cache.gov.onlineCourses && cache.gov.onlineCourses.list) || []).length;
      else if (t.key === 'govCert') count = ((cache && cache.gov && cache.gov.certificates && cache.gov.certificates.list) || []).length;
      else if (t.key === 'govDevice') count = ((cache && cache.gov && cache.gov.devices && cache.gov.devices.devices) || []).length;
      else if (t.key === 'govSite') count = ((cache && cache.gov && cache.gov.site && cache.gov.site.campuses) || []).length;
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
      '<div class="adm-body' + (wideTab(activeTab) ? ' adm-wide' : '') + '">' +
      '  <section class="panel adm-manage">' +
      '    <h2>信息处理</h2>' +
      '    <div class="adm-tabs" id="adm-tabs">' + tabs + '</div>' +
      '    <div class="adm-stamp" id="adm-stamp">数据更新于 ' + esc(adminStamp || '—') + '　·　切换标签会自动拉取最新数据</div>' +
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
          const [courses, people, applications, clubs, registrations, jobs, notices, books, feeAll, attendance, payroll, evaluations, feeBills, studentAtt, chatsAll, resignations, schedulePushes, chatsOverview, payrollRequests, gpaAll, onlineCourses, certificates, attendanceRate] = await Promise.all([
            Api.get('/courses'), Api.get('/people'), Api.get('/applications'),
            Api.get('/clubs'), Api.get('/registrations?scope=all'), Api.get('/jobs'),
            Api.get('/notices'), Api.get('/books'), Api.get('/fees?type=' + encodeURIComponent('全部')),
            Api.get('/attendance?scope=all&month=' + (adminMonth || curMonth()), false),
            Api.get('/payroll?month=' + (adminMonth || curMonth()), false),
            Api.get('/evaluations', false),
            Api.get(feeUrl(), false),
            Api.get('/attendance/students?month=' + (adminMonth || curMonth()), false),
            Api.get('/chats/all', false),
            Api.get('/resignations?scope=all', false),
            Api.get('/schedule/pushes', false),
            Api.get('/chats/overview', false),
            Api.get('/payroll/requests', false),
            Api.get('/gpa/all', false),
            Api.get('/onlineCourses?stats=1', false),
            Api.get('/certificates?scope=all', false),
            Api.get('/attendance/rate?days=7', false).catch(() => null)
          ]);
          cache.gov = { courses, people, applications, clubs, registrations, jobs, notices, books, fees: (feeAll && feeAll.records) || [], attendance, payroll, evaluations, feeBills, studentAtt, chatsAll, resignations, schedulePushes, chatsOverview, payrollRequests, gpaAll, onlineCourses, certificates, attendanceRate };
          try { cache.gov.devices = await Api.get('/devices', false); } catch (e) { cache.gov.devices = null; }
          try { cache.gov.devStats = await Api.get('/devices/stats', false); } catch (e) { cache.gov.devStats = null; }
          try { cache.gov.site = await Api.get('/site', false); } catch (e) { cache.gov.site = null; }
          stampNow();
        } catch (e) { cache.gov = null; }
      }
    }
    return cache;
  }

  // 切换标签时只重拉该面板相关数据：学生刚缴完费，后台不用手动点刷新也能看到「已缴」
  const TAB_LOADERS = {
    govFee: async () => {
      cache.gov = cache.gov || {};
      cache.gov.feeBills = await Api.get(feeUrl(), false);
      try { cache.gov.people = await Api.get('/people', false); } catch (e) {}
    },
    govPayroll: async () => {
      cache.gov = cache.gov || {};
      const [payroll, requests] = await Promise.all([
        Api.get('/payroll?month=' + (adminMonth || curMonth()), false),
        Api.get('/payroll/requests', false)
      ]);
      cache.gov.payroll = payroll;
      cache.gov.payrollRequests = requests;
    },
    govAttendance: async () => {
      cache.gov = cache.gov || {};
      const [attendance, studentAtt, rate] = await Promise.all([
        Api.get('/attendance?scope=all&month=' + (adminMonth || curMonth()), false),
        Api.get('/attendance/students?month=' + (adminMonth || curMonth()), false),
        Api.get('/attendance/rate?days=7', false).catch(() => null)
      ]);
      cache.gov.attendance = attendance;
      cache.gov.studentAtt = studentAtt;
      cache.gov.attendanceRate = rate;
    },
    govChat: async () => {
      cache.gov = cache.gov || {};
      const [all, overview] = await Promise.all([Api.get('/chats/all', false), Api.get('/chats/overview', false)]);
      cache.gov.chatsAll = all;
      cache.gov.chatsOverview = overview;
    },
    govPeople: async () => {
      cache.gov = cache.gov || {};
      const [people, resignations] = await Promise.all([Api.get('/people', false), Api.get('/resignations?scope=all', false)]);
      cache.gov.people = people;
      cache.gov.resignations = resignations;
    },
    govDevice: async () => {
      cache.gov = cache.gov || {};
      const [devices, stats] = await Promise.all([
        Api.get('/devices', false),
        Api.get('/devices/stats', false).catch(() => null)
      ]);
      cache.gov.devices = devices;
      cache.gov.devStats = stats;
    },
    govSite: async () => {
      cache.gov = cache.gov || {};
      cache.gov.site = await Api.get('/site', false);
      siteDraft = null;
    },
    govGpa: async () => {
      cache.gov = cache.gov || {};
      cache.gov.gpaAll = await Api.get('/gpa/all', false);
    },
    govOnline: async () => {
      cache.gov = cache.gov || {};
      cache.gov.onlineCourses = await Api.get('/onlineCourses?stats=1', false);
    },
    govCert: async () => {
      cache.gov = cache.gov || {};
      cache.gov.certificates = await Api.get('/certificates?scope=all', false);
    },
    govEval: async () => {
      cache.gov = cache.gov || {};
      cache.gov.evaluations = await Api.get('/evaluations', false);
    },
    govJob: async () => {
      cache.gov = cache.gov || {};
      cache.gov.jobs = await Api.get('/jobs', false);
    },
    govCourse: async () => {
      cache.gov = cache.gov || {};
      cache.gov.courses = await Api.get('/courses', false);
    },
    library: async () => {
      try { cache.library = await Api.get('/admin/library', false); } catch (e) {}
    }
  };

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
      const wanted = sessionStorage.getItem('adminTab');
      if (wanted) sessionStorage.removeItem('adminTab');
      if (wanted && mods.some((m) => m.key === wanted)) activeTab = wanted;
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
        if (wrap) wrap.classList.toggle('adm-wide', wideTab(activeTab));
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

      // 设备台账：二维码 / 编辑 / 报修恢复 / 删除 / 新增（台账重绘后仍可用，走事件委托）
      const devRefresh = async () => {
        try {
          const [devices, stats] = await Promise.all([
            Api.get('/devices', false),
            Api.get('/devices/stats', false).catch(() => null)
          ]);
          cache.gov = cache.gov || {};
          cache.gov.devices = devices;
          cache.gov.devStats = stats;
          const badge = document.querySelector('#adm-tabs [data-tab="govDevice"] i');
          if (badge) badge.textContent = String((devices && devices.devices ? devices.devices.length : 0));
          stampNow();
          repaint();
        } catch (err) {
          toast(err.message);
        }
      };
      const devFind = (id) => {
        const list = (cache && cache.gov && cache.gov.devices && cache.gov.devices.devices) || [];
        return list.filter((x) => x.id === id)[0] || null;
      };
      body.addEventListener('click', async (e) => {
        const hit = (attr) => e.target.closest && e.target.closest('[' + attr + ']');
        if (hit('data-dev-qr')) {
          const dev = devFind(hit('data-dev-qr').dataset.devQr);
          if (!dev) return;
          const qr = window.realQr ? window.realQr(dev.qrPayload || ('shanhe://device/' + dev.code), 190) : qrSvg(dev.code, 190);
          await modal({
            title: '设备二维码',
            body: '<div class="dev-qr-modal"><h4>' + esc(dev.name) + '</h4>' +
              '<p class="tiny muted">' + esc(dev.place) + ' · ' + esc(dev.priceLabel || '') + '</p>' +
              '<div class="dev-qr-modal-box">' + qr + '</div>' +
              '<p class="dev-qr-code">' + esc(dev.code) + '</p>' +
              '<p class="tiny muted">打印后贴在机身上，学生用「校园设备 → 扫码使用」即可启动；<br>蓝牙编号 ' + esc(dev.btId || '') + ' 供近场连接使用。</p></div>',
            actions: [{ label: '关闭', value: null, ghost: true }]
          });
          return;
        }
        if (hit('data-dev-edit')) {
          const dev = devFind(hit('data-dev-edit').dataset.devEdit);
          if (!dev) return;
          const res = await deviceEditor(dev);
          if (res) { toast('设备已更新', 2400); await devRefresh(); }
          return;
        }
        if (hit('data-dev-maint')) {
          const btn = hit('data-dev-maint');
          const act = btn.dataset.act;
          try {
            await Api.post('/devices/maintain', { id: btn.dataset.devMaint, action: act });
            toast(act === '维修' ? '已标记维修，学生端将不可用' : '设备已恢复使用', 2400);
            await devRefresh();
          } catch (err) {
            toast(err.message);
          }
          return;
        }
        if (hit('data-dev-del')) {
          const dev = devFind(hit('data-dev-del').dataset.devDel);
          if (!dev) return;
          const ok = await dialog({
            title: '删除设备',
            message: '确认从台账删除「' + dev.name + '」？历史使用记录会保留，但该设备二维码将失效。',
            confirm: '删除'
          });
          if (!ok) return;
          try {
            await Api.post('/devices/remove', { id: dev.id });
            toast('已删除', 2000);
            await devRefresh();
          } catch (err) {
            toast(err.message);
          }
          return;
        }
        if (e.target.closest && e.target.closest('#dev-add')) {
          const res = await deviceEditor(null);
          if (res) { toast('已新增设备', 2400); await devRefresh(); }
        }
      });

      // 站点信息：字段双向绑定到草稿，保存后首页页脚即时生效
      const SITE_FIELDS = {
        'site-name': 'name', 'site-en': 'enName', 'site-badge': 'badge', 'site-slogan': 'slogan',
        'site-founded': 'founded',
        'site-phone': 'phone', 'site-fax': 'fax', 'site-admission': 'admission', 'site-email': 'email',
        'site-copyright': 'copyright', 'site-icp': 'icp', 'site-police': 'police'
      };
      body.addEventListener('input', (e) => {
        if (!siteDraft) return;
        const el = e.target;
        if (SITE_FIELDS[el.id]) { siteDraft[SITE_FIELDS[el.id]] = el.value; return; }
        if (el.dataset && el.dataset.cf) {
          const row = el.closest('[data-ci]');
          const item = row ? siteDraft.campuses[Number(row.dataset.ci)] : null;
          if (item) item[el.dataset.cf] = el.value;
          return;
        }
        if (el.dataset && el.dataset.gf) {
          const row = el.closest('[data-gi]');
          const item = row ? siteDraft.groups[Number(row.dataset.gi)] : null;
          if (item) item[el.dataset.gf] = el.value;
        }
      });

      body.addEventListener('click', async (e) => {
        const t = e.target;
        if (t.closest('#site-save')) {
          if (!siteDraft) return;
          const groups = siteDraft.groups.map((g) => ({
            title: g.title,
            links: String(g.raw || '').split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
              const cut = line.indexOf('|');
              return cut > 0
                ? { name: line.slice(0, cut).trim(), path: line.slice(cut + 1).trim() || '#/home' }
                : { name: line, path: '#/home' };
            })
          }));
          const payload = Object.assign({}, siteDraft, { groups });
          try {
            const res = await Api.post('/site', payload);
            cache.gov = cache.gov || {};
            cache.gov.site = res;
            siteDraft = null;
            toast('站点信息已保存，首页页脚已更新', 2600);
            repaint();
          } catch (err) { toast(err.message, 2800); }
          return;
        }
        if (t.closest('#site-reset')) { siteDraft = null; repaint(); return; }
        if (t.closest('#site-add-campus')) {
          if (siteDraft) { siteDraft.campuses.push({ name: '', address: '', zip: '' }); repaint(); }
          return;
        }
        if (t.closest('#site-add-group')) {
          if (siteDraft) { siteDraft.groups.push({ title: '', raw: '' }); repaint(); }
          return;
        }
        if (t.dataset && t.dataset.cdel != null && siteDraft) {
          siteDraft.campuses.splice(Number(t.dataset.cdel), 1); repaint(); return;
        }
        if (t.dataset && t.dataset.gdel != null && siteDraft) {
          siteDraft.groups.splice(Number(t.dataset.gdel), 1); repaint();
        }
      });

      const refresh = async () => {
        cache = await Api.get('/admin/stats', false);
        if (App.can('*')) {
          try {
            const [courses, people, applications, clubs, registrations, jobs, notices, books, feeAll, attendance, payroll, evaluations, feeBills, studentAtt, chatsAll, resignations, schedulePushes, chatsOverview, payrollRequests, gpaAll, onlineCourses, certificates, attendanceRate] = await Promise.all([
              Api.get('/courses'), Api.get('/people'), Api.get('/applications'),
              Api.get('/clubs'), Api.get('/registrations?scope=all'), Api.get('/jobs'),
              Api.get('/notices'), Api.get('/books'), Api.get('/fees?type=' + encodeURIComponent('全部')),
              Api.get('/attendance?scope=all&month=' + (adminMonth || curMonth()), false),
              Api.get('/payroll?month=' + (adminMonth || curMonth()), false),
              Api.get('/evaluations', false),
              Api.get(feeUrl(), false),
              Api.get('/attendance/students?month=' + (adminMonth || curMonth()), false),
              Api.get('/chats/all', false),
              Api.get('/resignations?scope=all', false),
              Api.get('/schedule/pushes', false),
              Api.get('/chats/overview', false),
              Api.get('/payroll/requests', false),
              Api.get('/gpa/all', false),
              Api.get('/onlineCourses?stats=1', false),
              Api.get('/certificates?scope=all', false),
              Api.get('/attendance/rate?days=7', false).catch(() => null)
            ]);
            cache.gov = { courses, people, applications, clubs, registrations, jobs, notices, books, fees: (feeAll && feeAll.records) || [], attendance, payroll, evaluations, feeBills, studentAtt, chatsAll, resignations, schedulePushes, chatsOverview, payrollRequests, gpaAll, onlineCourses, certificates, attendanceRate };
          try { cache.gov.devices = await Api.get('/devices', false); } catch (e) { cache.gov.devices = null; }
          try { cache.gov.devStats = await Api.get('/devices/stats', false); } catch (e) { cache.gov.devStats = null; }
          try { cache.gov.site = await Api.get('/site', false); } catch (e) { cache.gov.site = null; }
          } catch (e) { cache.gov = cache.gov || null; }
        }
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

      $$('#adm-tabs .adm-tab').forEach((btn) => btn.addEventListener('click', async () => {
        activeTab = btn.dataset.tab;
        repaint();
        // 手机上标签在顶部、面板在下方，点完自动把面板滚到视口顶部，省得手动找
        if (window.innerWidth <= 640) {
          const panel = $('.adm-manage');
          if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        const loader = TAB_LOADERS[activeTab];
        if (loader) {
          const stamp = $('#adm-stamp');
          if (stamp) stamp.textContent = '正在拉取最新数据…';
          try {
            await loader();
            stampNow();
            repaint();
            const s2 = $('#adm-stamp');
            if (s2) s2.textContent = '数据更新于 ' + adminStamp + '　·　切换标签会自动拉取最新数据';
          } catch (e) {
            const s3 = $('#adm-stamp');
            if (s3) s3.textContent = '数据更新失败：' + e.message + '（可点右上角「刷新数据」重试）';
          }
        }
      }));

      // 名册筛选：学院 / 专业 / 班级 / 职位 / 工种 / 状态 + 关键字，纯前端过滤，改了立刻生效
      const applyRosterFilter = () => {
        const val = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
        const f = {
          kind: val('gp-f-kind'), college: val('gp-f-college'), major: val('gp-f-major'),
          cls: val('gp-f-class'), title: val('gp-f-title'), status: val('gp-f-status'),
          key: val('gp-f-key').toLowerCase()
        };
        let shown = 0;
        const kindShown = { students: 0, teachers: 0, staff: 0 };
        $$('[data-gp-row]').forEach((tr) => {
          const d = tr.dataset;
          // 教师名册只有学院/职称，职工名册用部门，筛选条件对不上的整行隐藏
          const ok = (!f.kind || d.kind === f.kind) &&
            (!f.college || d.college === f.college) &&
            (!f.major || d.major === f.major) &&
            (!f.cls || d.class === f.cls) &&
            (!f.title || d.title === f.title) &&
            (!f.status || d.status === f.status) &&
            (!f.key || String(d.key || '').toLowerCase().indexOf(f.key) >= 0);
          tr.style.display = ok ? '' : 'none';
          if (ok) { shown++; kindShown[d.kind] = (kindShown[d.kind] || 0) + 1; }
        });
        const box = $('#gp-f-count');
        if (box) {
          const total = $$('[data-gp-row]').length;
          box.textContent = '共 ' + total + ' 人，当前筛选出 ' + shown + ' 人（学生 ' + (kindShown.students || 0) +
            ' · 教师 ' + (kindShown.teachers || 0) + ' · 职工 ' + (kindShown.staff || 0) + '）';
        }
      };
      body.addEventListener('input', (e) => {
        if (e.target.id === 'gp-f-key') applyRosterFilter();
      });

      // 选择课程 / 选择文件
      body.addEventListener('change', async (e) => {
        if (/^gp-f-(kind|college|major|class|title|status)$/.test(e.target.id)) {
          applyRosterFilter();
          return;
        }
        if (e.target.id === 'ga-month' || e.target.id === 'gp-month') {
          if (e.target.value) {
            adminMonth = e.target.value;
            await refresh();
          }
          return;
        }
        if (e.target.id === 'gc-select') {
          paintCourseEditor();
          const box = $('#gc-editor');
          if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        if (e.target.id === 'gf-year-filter') {
          adminFeeYear = e.target.value;
          try {
            cache.gov = cache.gov || {};
            cache.gov.feeBills = await Api.get(feeUrl(), false);
            stampNow();
            repaint();
          } catch (err) {
            toast(err.message);
          }
          return;
        }
        if (e.target.id === 'gf-file') {
          const f = e.target.files && e.target.files[0];
          const tip = $('#gf-picked');
          if (f) {
            const label = f.name + ' · ' + Math.max(1, Math.round(f.size / 1024)) + ' KB';
            if (tip) tip.textContent = label;
            toast('已选择文件：' + f.name);
          } else if (tip) {
            tip.textContent = '';
          }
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
        // 名册：切换在籍 / 毕业 / 在职 / 离职
        if (e.target.dataset && e.target.dataset.gpStatus) {
          const acc = e.target.dataset.gpStatus;
          const kind = e.target.dataset.gpKind || 'students';
          try {
            await Api.post('/peopleStatus', { account: acc, target: kind, status: e.target.value });
            toast(acc + ' 状态已改为「' + e.target.value + '」', 2400);
            await load(true);
            body.innerHTML = renderTab(cache);
          } catch (err) {
            toast(err.message);
            await load(true);
            body.innerHTML = renderTab(cache);
          }
          return;
        }
        // 私聊：角色筛选
        if (e.target.id === 'gchat-role') {
          chatRole = e.target.value;
          body.innerHTML = renderTab(cache);
          return;
        }
        // 私聊：关键词筛选（回车 / 失焦生效）
        if (e.target.id === 'gchat-kw') {
          chatKw = e.target.value;
          body.innerHTML = renderTab(cache);
          const el = document.getElementById('gchat-kw');
          if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
          return;
        }
      });

      paintCourseEditor();

      body.addEventListener('click', async (e) => {
        // ---- 网课：发布 / 删除 / 学习名单
        if (e.target.closest('#go-create')) {
          const btn = e.target.closest('#go-create');
          const v = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          if (!v('go-name')) { toast('请填写网课名称'); return; }
          btn.disabled = true;
          btn.textContent = '发布中…';
          try {
            const res = await Api.post('/onlineCourses', {
              name: v('go-name'), platform: v('go-platform'), teacher: v('go-teacher') || '教务处',
              college: v('go-college'), hours: Number(v('go-hours')) || 0, credits: Number(v('go-credits')) || 0,
              chapterCount: Number(v('go-count')) || 6, desc: v('go-desc'),
              operator: (App.state.user && App.state.user.name) || '管理员'
            });
            await load(true);
            body.innerHTML = renderTab(cache);
            toast(res.message || '网课已发布', 2800);
          } catch (err) {
            toast(err.message);
            btn.disabled = false;
            btn.textContent = '发布网课';
          }
          return;
        }
        if (e.target.closest('[data-go-del]')) {
          const btn = e.target.closest('[data-go-del]');
          const ok = await dialog({ title: '删除网课', message: '删除后学生端立即下线，已产生的学习记录保留。确定删除吗？', confirm: '确定删除' });
          if (!ok) return;
          try {
            await Api.post('/onlineCourses/' + btn.dataset.goDel + '/remove', {});
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('网课已删除');
          } catch (err) { toast(err.message); }
          return;
        }
        if (e.target.closest('[data-go-learners]')) {
          const id = e.target.closest('[data-go-learners]').dataset.goLearners;
          const c = (((cache.gov || {}).onlineCourses || {}).list || []).filter((x) => x.id === id)[0];
          if (!c) { toast('网课不存在'); return; }
          const rows = (c.learnList || []).map((r, i) =>
            '<tr><td class="num">' + (i + 1) + '</td><td class="nw">' + esc(r.name || r.account) +
            '<br><span class="tiny muted">' + esc(r.account) + '</span></td>' +
            '<td class="nw">' + esc(r.className || '—') + '</td>' +
            '<td class="num">' + r.done + '/' + r.total + ' · ' + r.progress + '%</td>' +
            '<td class="nw">' + (r.finished ? '已结课' : '学习中') + '</td>' +
            '<td class="nw">' + esc(r.lastAt || '—') + '</td></tr>').join('');
          await modal({
            title: c.name + ' · 学习名单',
            body: (c.learnList || []).length
              ? '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th class="num">#</th><th>学生</th><th>班级</th>' +
                '<th class="num">进度</th><th>状态</th><th>最近学习</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
              : '<p class="empty">还没有学生学习这门网课</p>',
            actions: [{ label: '关闭', value: 1 }]
          });
          return;
        }
        // ---- 考证：发布 / 删除 / 报名名单
        if (e.target.closest('#gct-create')) {
          const btn = e.target.closest('#gct-create');
          const v = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          if (!v('gct-name')) { toast('请填写证书名称'); return; }
          btn.disabled = true;
          btn.textContent = '发布中…';
          try {
            const res = await Api.post('/certificates', {
              name: v('gct-name'), org: v('gct-org'), level: v('gct-level'), fee: Number(v('gct-fee')) || 0,
              examDate: v('gct-exam'), deadline: v('gct-deadline') || '', quota: Number(v('gct-quota')) || 100,
              place: v('gct-place'), desc: v('gct-desc'),
              operator: (App.state.user && App.state.user.name) || '管理员'
            });
            await load(true);
            body.innerHTML = renderTab(cache);
            toast(res.message || '证书项目已发布', 2800);
          } catch (err) {
            toast(err.message);
            btn.disabled = false;
            btn.textContent = '发布证书项目';
          }
          return;
        }
        if (e.target.closest('[data-gct-del]')) {
          const btn = e.target.closest('[data-gct-del]');
          const ok = await dialog({ title: '删除证书项目', message: '删除后学生端不再展示，已报名记录一并清除且不再退费。确定删除吗？', confirm: '确定删除' });
          if (!ok) return;
          try {
            await Api.post('/certificates/' + btn.dataset.gctDel + '/remove', {});
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('证书项目已删除');
          } catch (err) { toast(err.message); }
          return;
        }
        if (e.target.closest('[data-gct-signups]')) {
          const id = e.target.closest('[data-gct-signups]').dataset.gctSignups;
          const c = (((cache.gov || {}).certificates || {}).list || []).filter((x) => x.id === id)[0];
          if (!c) { toast('项目不存在'); return; }
          const rows = (c.signups || []).map((s, i) =>
            '<tr><td class="num">' + (i + 1) + '</td><td class="nw">' + esc(s.name || s.account) +
            '<br><span class="tiny muted">' + esc(s.account) + '</span></td>' +
            '<td class="nw">' + esc(s.className || '—') + '</td>' +
            '<td class="num">¥ ' + Number(s.fee || 0).toFixed(2) + '</td>' +
            '<td class="nw">' + (s.paid ? '<span class="status paid">已缴</span>' : '<span class="status wait">待缴</span>') + '</td>' +
            '<td class="nw">' + esc(s.channel || '') + '</td><td class="nw">' + esc(s.at || '') + '</td></tr>').join('');
          await modal({
            title: c.name + ' · 报名名单',
            body: (c.signups || []).length
              ? '<div class="tbl-wrap"><table class="lib-table"><thead><tr><th class="num">#</th><th>姓名</th><th>班级</th>' +
                '<th class="num">报名费</th><th>缴费</th><th>渠道</th><th>报名时间</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
              : '<p class="empty">还没有人报名该项目</p>',
            actions: [{ label: '关闭', value: 1 }]
          });
          return;
        }

        // ---- 缴费：发起待缴账单
        if (e.target.closest('#gf-create-bill')) {
          const btn = e.target.closest('#gf-create-bill');
          const v = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          const amount = Number(v('gf-amount'));
          if (!v('gf-item')) { toast('请填写项目名称'); return; }
          if (!(amount > 0)) { toast('请填写正确的缴费金额'); return; }
          const target = v('gf-target') || 'class';
          const feeType = v('gf-type');
          const EDU = ['学费', '学杂费', '教材费', '实验费', '实习费', '补考费', '重修费', '考试费', '报名费'];
          const staffTarget = target === 'teachers' || target === 'staff' || target === 'allStaff';
          if (staffTarget && EDU.indexOf(feeType) >= 0) {
            toast('「' + feeType + '」属于教育类，只能推给学生；教职工请选住宿费、上网费、水电费等生活类项目');
            return;
          }
          const accounts = $$('[data-fee-stu]').filter((el) => el.checked).map((el) => el.value);
          if (target === 'accounts' && !accounts.length) { toast('请勾选要推送账单的学生'); return; }
          if (target === 'class' && !v('gf-class')) { toast('请选择推送班级'); return; }
          btn.disabled = true;
          btn.textContent = '推送中…';
          try {
            const res = await Api.post('/feeBills', {
              type: v('gf-type'), item: v('gf-item'), amount: amount, year: v('gf-year'),
              deadline: v('gf-deadline'), target: target, className: v('gf-class'), accounts: accounts,
              operator: (App.state.user && App.state.user.name) || '管理处'
            });
            await load(true);
            body.innerHTML = renderTab(cache);
            toast(res.message || ('已发起 ' + res.created + ' 条待缴账单'), 3000);
          } catch (err) {
            toast(err.message);
            btn.disabled = false;
            btn.textContent = '发起并推送账单';
          }
          return;
        }

        // ---- 缴费：按学年自动推送
        if (e.target.closest('#gf-autopush')) {
          const btn = e.target.closest('#gf-autopush');
          const yEl = document.getElementById('gf-year');
          btn.disabled = true;
          btn.textContent = '推送中…';
          try {
            const res = await Api.post('/feeBills/autoPush', { year: (yEl && yEl.value) || '' });
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('已推送 ' + res.created + ' 条待缴账单，跳过重复 ' + res.skipped + ' 条（' + res.year + '）', 3200);
          } catch (err) {
            btn.disabled = false;
            btn.textContent = '推送当前学年学费 / 学杂费';
            toast(err.message);
          }
          return;
        }

        // ---- 缴费：下载账单导入模板
        if (e.target.closest('#gf-tpl-bill')) {
          const head = ['学号', '身份证号', '姓名', '类型', '项目', '金额', '截止日期', '学年'];
          const sample = ['2040101009', '', '雷玉玲', '学费', '2039-2040学年学费', '5800', todayStr(), '2039-2040'];
          const csv = '\uFEFF' + head.join(',') + '\r\n' + sample.join(',') + '\r\n';
          const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = '待缴账单导入模板.csv';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 3000);
          toast('模板已下载，按表头填好后回传导入');
          return;
        }

        // ---- 缴费：导入账单
        if (e.target.closest('#gf-import-bill')) {
          const btn = e.target.closest('#gf-import-bill');
          const input = $('#gf-file');
          const file = input && input.files && input.files[0];
          if (!file) { toast('请先选择一份 Excel 或 CSV 账单表'); return; }
          btn.disabled = true;
          btn.textContent = '导入中…';
          try {
            const content = await new Promise((resolve, reject) => {
              const fr = new FileReader();
              fr.onload = () => resolve(String(fr.result || ''));
              fr.onerror = () => reject(new Error('文件读取失败'));
              fr.readAsDataURL(file);
            });
            const yEl = document.getElementById('gf-year');
            const res = await Api.post('/feeBills/import', {
              filename: file.name, content: content, year: (yEl && yEl.value) || '',
              operator: (App.state.user && App.state.user.name) || '管理处'
            });
            const box = $('#gf-result');
            if (box) {
              box.innerHTML = '<div class="import-result"><b>导入完成</b>：新增 ' + res.added + ' 条账单，重复跳过 ' + res.skipped +
                ' 条' + (res.unknown ? '，名册匹配不到 ' + res.unknown + ' 条' : '') +
                (res.errors && res.errors.length ? '<br><span class="tiny muted">' + esc(res.errors.slice(0, 5).join('；')) + '</span>' : '') +
                '</div>';
            }
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('已导入 ' + res.added + ' 条待缴账单');
          } catch (err) {
            toast('导入失败：' + err.message);
          } finally {
            btn.disabled = false;
            btn.textContent = '开始导入';
          }
          return;
        }

        // ---- 缴费：一键催缴（写入私信，学生端可见）
        const fbUrge = e.target.closest('[data-fb-urge]');
        if (fbUrge) {
          const to = fbUrge.dataset.fbUrge || '';
          if (!to) { toast('该账单没有绑定账号，无法催缴'); return; }
          const name = fbUrge.dataset.fbName || '';
          fbUrge.disabled = true;
          try {
            await Api.post('/chats/send', {
              account: (App.state.user && App.state.user.account) || 'admin001',
              to: to,
              text: name + ' 同学你好，本学年还有待缴项目未完成，请在学校「校园服务 · 缴费」中尽快缴纳，谢谢配合。'
            });
            toast('催缴消息已发送至 ' + name + ' 的私信');
          } catch (err) { toast(err.message); }
          fbUrge.disabled = false;
          return;
        }

        // ---- 缴费：已缴账单退费（不删记录，冲减财务收入）
        const fbRefund = e.target.closest('[data-fb-refund]');
        if (fbRefund) {
          let reason = '管理员退费处理';
          const okRefund = await modal({
            title: '退费处理',
            body: '<div class="field"><label>退费原因</label><input class="input" id="fb-refund-reason" placeholder="例如：学生退学 / 重复缴费 / 项目调整"></div>' +
              '<p class="small muted">退费后这笔金额会从财务处已收金额与学校总余额中冲减，账单保留为「已退费」可追溯，不会从系统里消失。</p>',
            actions: [
              { label: '取消', value: null, ghost: true },
              { label: '确认退费', value: 'ok' }
            ],
            onMount(box) {
              const input = box.querySelector('#fb-refund-reason');
              if (input) {
                input.value = reason;
                input.addEventListener('input', () => { reason = input.value; });
              }
            }
          });
          if (okRefund !== 'ok') return;
          try {
            await Api.post('/feeBills/' + fbRefund.dataset.fbRefund + '/remove', { refund: true, reason: reason, operator: (App.state.user && App.state.user.name) || '管理处' });
            await load(true);
            stampNow();
            body.innerHTML = renderTab(cache);
            toast('已登记退费，财务处收入与学校余额已同步冲减');
          } catch (err) { toast(err.message); }
          return;
        }

        // ---- 缴费：删除账单
        const fbDel = e.target.closest('[data-fb-del]');
        if (fbDel) {
          const okDel = await dialog({ title: '删除账单', message: '删除后学生缴费页与财务台账都不再显示这条账单，确定删除吗？（已缴账单不能删除，请用退费）', confirm: '删除' });
          if (!okDel) return;
          try {
            await Api.post('/feeBills/' + fbDel.dataset.fbDel + '/remove', {});
            await load(true);
            stampNow();
            body.innerHTML = renderTab(cache);
            toast('账单已删除');
          } catch (err) { toast(err.message); }
          return;
        }

        // ---- 课表推送
        if (e.target.closest('#gs-push')) {
          const btn = e.target.closest('#gs-push');
          const cls = (document.getElementById('gs-class') || {}).value || '';
          if (!cls) { toast('请选择要推送的班级'); return; }
          btn.disabled = true;
          btn.textContent = '推送中…';
          try {
            const res = await Api.post('/schedule/publish', {
              className: cls,
              note: ((document.getElementById('gs-note') || {}).value || '').trim(),
              operator: (App.state.user && App.state.user.name) || '教务处'
            });
            await load(true);
            body.innerHTML = renderTab(cache);
            toast(res.message || '课表已推送', 3200);
          } catch (err) {
            toast(err.message);
            btn.disabled = false;
            btn.textContent = '推送到本班学生与授课教师';
          }
          return;
        }

        // ---- 离职申请审批
        const rsA = e.target.closest('[data-rs-approve]');
        const rsR = e.target.closest('[data-rs-reject]');
        if (rsA || rsR) {
          const id = (rsA || rsR).dataset.rsApprove || (rsA || rsR).dataset.rsReject;
          const pass = !!rsA;
          const okRs = await dialog({
            title: pass ? '同意离职' : '驳回离职',
            message: pass ? '同意后该人员状态会改为「已离职」，并从在职名册中移出统计。' : '驳回后申请人仍在原岗位，可重新提交申请。',
            confirm: pass ? '同意' : '驳回'
          });
          if (!okRs) return;
          try {
            await Api.post('/resignations/' + id + (pass ? '/approve' : '/reject'), {});
            await load(true);
            body.innerHTML = renderTab(cache);
            toast(pass ? '已同意离职' : '已驳回离职申请');
          } catch (err) { toast(err.message); }
          return;
        }

        // ---- 私聊：重置筛选
        if (e.target.closest('#gchat-reset')) {
          chatKw = '';
          chatRole = '全部';
          body.innerHTML = renderTab(cache);
          return;
        }
        // ---- 考勤统计：补录
        if (e.target.closest('#ga-save')) {
          const btn = e.target.closest('#ga-save');
          const v = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          if (!v('ga-acc')) { toast('请填写工号 / 账号'); return; }
          btn.disabled = true;
          try {
            await Api.post('/attendance', {
              account: v('ga-acc'), date: v('ga-date'), type: v('ga-type'),
              time: v('ga-time'), status: v('ga-status')
            });
            adminMonth = v('ga-date').slice(0, 7);
            await refresh();
            toast('考勤已补录');
          } catch (err) {
            btn.disabled = false;
            toast(err.message);
          }
          return;
        }

        // ---- 薪资：保存方案
        if (e.target.closest('#gp-save')) {
          const btn = e.target.closest('#gp-save');
          const v = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          btn.disabled = true;
          try {
            const plan = await Api.post('/salaryPlan', {
              base: v('gp-base'), post: v('gp-post'), classFee: v('gp-classfee'),
              fullBonus: v('gp-bonus'), lateDeduct: v('gp-late'), absentDeduct: v('gp-absent'),
              insuranceRate: v('gp-rate'),
              by: (App.state.user && App.state.user.name) || '管理处'
            });
            cache.gov.payroll = Object.assign({}, cache.gov.payroll, { plan: plan });
            await refresh();
            toast('薪资方案已保存，下次核算生效');
          } catch (err) {
            btn.disabled = false;
            toast(err.message);
          }
          return;
        }

        // ---- 薪资：推送待发工资至财务处
        if (e.target.closest('#gp-push')) {
          const btn = e.target.closest('#gp-push');
          const monthEl = document.getElementById('gp-month');
          const month = (monthEl && monthEl.value) || curMonth();
          btn.disabled = true;
          btn.textContent = '推送中…';
          try {
            const res = await Api.post('/payroll/push', {
              month: month, operator: (App.state.user && App.state.user.name) || '管理处'
            });
            await refresh();
            toast((res && res.message) || '已推送至财务处');
          } catch (err) {
            btn.disabled = false;
            btn.textContent = '推送待发工资至财务处';
            toast(err.message);
          }
          return;
        }

        // ---- 绩点学分：保存规则
        if (e.target.closest('#gg-save')) {
          const btn = e.target.closest('#gg-save');
          const v = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          btn.disabled = true;
          try {
            await Api.post('/gpa/rules', {
              creditPerCourse: v('gg-credit'), maxPoint: v('gg-max'), passScore: v('gg-pass'),
              usualWeight: v('gg-usual'), finalWeight: v('gg-final'),
              operator: (App.state.user && App.state.user.name) || '管理处'
            });
            await refresh();
            toast('绩点学分规则已保存，学生成绩页自动按新规则重算');
          } catch (err) {
            btn.disabled = false;
            toast(err.message);
          }
          return;
        }

        // ---- 招聘：企业 HR 回复学生
        const replyBtn = e.target.closest('[data-reply]');
        if (replyBtn) {
          const card = replyBtn.closest('.jobchat-card');
          const input = card ? card.querySelector('[data-reply-input]') : null;
          const text = input ? input.value.trim() : '';
          if (!text) { toast('请输入回复内容'); return; }
          const parts = String(replyBtn.dataset.reply || '').split('|');
          replyBtn.disabled = true;
          try {
            await Api.post('/chats/send', {
              account: 'job:' + parts[0],
              to: parts[1],
              text: text,
              jobId: parts[0]
            });
            if (input) input.value = '';
            await refresh();
            toast('已回复，学生可在「我的私信」看到');
          } catch (err) {
            replyBtn.disabled = false;
            toast(err.message);
          }
          return;
        }

        // ---- 薪资：保存住宿费代扣设置
        if (e.target.closest('#gp-hd-save')) {
          const btn = e.target.closest('#gp-hd-save');
          const rows = $$('[data-hd-row]');
          if (!rows.length) { toast('暂无可设置的教职工'); return; }
          btn.disabled = true;
          btn.textContent = '保存中…';
          try {
            for (const row of rows) {
              const check = row.querySelector('[data-hd-check]');
              const amt = row.querySelector('[data-hd-amt]');
              await Api.post('/payroll/housing', {
                account: row.dataset.hdRow,
                enabled: !!(check && check.checked),
                amount: amt ? amt.value.trim() : '',
                by: (App.state.user && App.state.user.name) || '管理处'
              });
            }
            await refresh();
            toast('已保存 ' + rows.length + ' 名教职工的代扣设置', 2600);
          } catch (err) {
            btn.disabled = false;
            btn.textContent = '保存代扣设置';
            toast(err.message);
          }
          return;
        }

        // ---- 薪资：重新核算
        if (e.target.closest('#gp-gen')) {
          const btn = e.target.closest('#gp-gen');
          const monthEl = document.getElementById('gp-month');
          const month = (monthEl && monthEl.value) || curMonth();
          btn.disabled = true;
          btn.textContent = '核算中…';
          try {
            const res = await Api.post('/payroll/generate', { month: month });
            adminMonth = month;
            await refresh();
            toast('已生成 ' + (res.items || []).length + ' 份工资单（' + month + '）', 2600);
          } catch (err) {
            btn.disabled = false;
            btn.textContent = '重新核算本月工资';
            toast(err.message);
          }
          return;
        }

        // ---- 师生评价：发布任务
        if (e.target.closest('#ge-create')) {
          const btn = e.target.closest('#ge-create');
          const v = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          if (!v('ge-title')) { toast('请填写评价任务名称'); return; }
          btn.disabled = true;
          btn.textContent = '发布中…';
          try {
            const res = await Api.post('/evaluations', {
              title: v('ge-title'), target: v('ge-target'), term: v('ge-term'),
              deadline: v('ge-deadline'), note: v('ge-note')
            });
            await refresh();
            toast('评价任务已发布：' + (res.title || ''), 2600);
          } catch (err) {
            btn.disabled = false;
            btn.textContent = '发布评价任务';
            toast(err.message);
          }
          return;
        }

        // ---- 师生评价：结束
        const geClose = e.target.closest('[data-ge-close]');
        if (geClose) {
          try {
            await Api.post('/evaluations/' + geClose.dataset.geClose + '/close', {});
            await refresh();
            toast('评价任务已结束');
          } catch (err) { toast(err.message); }
          return;
        }

        // ---- 师生评价：汇总
        const geSum = e.target.closest('[data-ge-sum]');
        if (geSum) {
          try {
            const d = await Api.get('/evaluations/' + geSum.dataset.geSum, false);
            const rows = (d.rows || []).map((r) =>
              '<div class="ck-row"><div class="who"><b>' + esc(r.name) + '</b><span>' + esc(r.dept || '') +
              ' · ' + (r.count || 0) + ' 人评价</span></div><b>' + (r.count ? r.avg : '—') + '</b></div>').join('');
            await modal({
              title: '评价汇总 · ' + ((d.task && d.task.title) || ''),
              body: '<p class="tiny muted">全校均分 ' + (d.avg || 0) + ' · 已提交 ' + (d.recordCount || 0) + ' 份</p>' +
                (rows || '<p class="empty">还没有人提交评价</p>'),
              actions: [{ label: '关闭', value: 1 }]
            });
          } catch (err) { toast(err.message); }
          return;
        }

        // 审批处理：切换阶段筛选
        const apf = e.target.closest('[data-apfilter]');
        if (apf) {
          apFilter = apf.dataset.apfilter;
          body.innerHTML = renderTab(cache);
          return;
        }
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

        // 人员录入：手动录入学号 / 工号
        if (e.target.closest('#gp-gen')) {
          const target = ($('#gp-new-target') && $('#gp-new-target').value) || 'students';
          const people = (cache.gov && cache.gov.people) || {};
          const rows = (target === 'students' ? people.students : target === 'teachers' ? people.teachers : people.staff) || [];
          const pick = (re, prefix, width) => {
            let max = 0;
            rows.forEach((p) => {
              const m = String(p.account || '').match(re);
              if (m) max = Math.max(max, parseInt(m[1], 10) || 0);
            });
            return prefix + String(max + 1).padStart(width, '0');
          };
          const next = target === 'students'
            ? pick(/^2040101(\d{3})$/, '2040101', 3)
            : target === 'teachers'
              ? pick(/^T2030(\d{3})$/, 'T2030', 3)
              : pick(/^GH(\d{4})$/, 'GH', 4);
          const input = $('#gp-new-account');
          if (input) input.value = next;
          return;
        }

        // 人员录入：提交手动录入
        if (e.target.closest('#gp-create')) {
          const btn = e.target.closest('#gp-create');
          const target = ($('#gp-new-target') && $('#gp-new-target').value) || 'students';
          const val = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          const body2 = {
            target: target,
            account: val('gp-new-account'),
            name: val('gp-new-name'),
            className: val('gp-new-class'),
            major: val('gp-new-major'),
            college: val('gp-new-org'),
            org: val('gp-new-org'),
            idCard: val('gp-new-idcard'),
            status: val('gp-new-status'),
            operator: (App.state.user && App.state.user.name) || '管理处'
          };
          if (!body2.account) { toast('请先填学号 / 工号，或点「自动生成」'); return; }
          if (!body2.name) { toast('请填写姓名'); return; }
          if (target === 'students') {
            body2.idCard = (body2.idCard || '').replace(/[^0-9Xx]/g, '').toUpperCase();
            if (!body2.idCard) { toast('学生名册须填写 18 位身份证号'); return; }
            if (body2.idCard.length !== 18) { toast('身份证号需填写完整的 18 位（末位可为 X）'); return; }
          }
          btn.disabled = true;
          btn.textContent = '录入中…';
          try {
            const res = await Api.post('/people/create', body2);
            await load(true);
            body.innerHTML = renderTab(cache);
            toast(res.message || '已录入名册', 2600);
          } catch (err) {
            toast(err.message);
          } finally {
            btn.disabled = false;
            btn.textContent = '录入名册';
          }
          return;
        }

        // 人员录入：调换学院 / 专业 / 班级 / 职位 / 工种
        const gpAdj = e.target.closest('[data-gp-adjust]');
        if (gpAdj) {
          const kind = gpAdj.dataset.gpKind;
          const acc = gpAdj.dataset.gpAdjust;
          const people = (cache.gov && cache.gov.people) || {};
          const list = (kind === 'students' ? people.students : kind === 'teachers' ? people.teachers : people.staff) || [];
          const p2 = list.filter((x) => x.account === acc)[0] || {};
          const collegeNames = $$('#gp-f-college option').map((o) => o.value).filter(Boolean);
          const collegeSel = (cur) => '<select class="input" id="gp-adj-college">' +
            '<option value="">保持不变</option>' +
            collegeNames.map((v) => '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(v) + '</option>').join('') +
            '</select>';
          let fields = '';
          if (kind === 'students') {
            fields =
              '<div class="field"><label>学院</label>' + collegeSel(p2.college || '') + '</div>' +
              '<div class="field"><label>专业</label><input class="input" id="gp-adj-major" value="' + esc(p2.major || '') + '" placeholder="如 计算机应用技术"></div>' +
              '<div class="field"><label>班级</label><input class="input" id="gp-adj-class" value="' + esc(p2.className || '') + '" placeholder="如 40级软件1班"></div>' +
              '<div class="field"><label>年级</label><input class="input" id="gp-adj-grade" value="' + esc(p2.grade || '') + '" placeholder="如 2037级"></div>' +
              '<div class="field"><label>宿舍</label><input class="input" id="gp-adj-dorm" value="' + esc(p2.dorm || '') + '" placeholder="如 6#308"></div>' +
              '<div class="field"><label>学籍状态</label><select class="input" id="gp-adj-status">' +
              ['已录取', '在籍', '休学', '毕业'].map((v) => '<option' + (v === (p2.status || '') ? ' selected' : '') + '>' + v + '</option>').join('') +
              '</select></div>';
          } else {
            fields =
              '<div class="field"><label>' + (kind === 'staff' ? '部门' : '学院') + '</label>' + collegeSel(p2.college || p2.org || '') + '</div>' +
              '<div class="field"><label>' + (kind === 'staff' ? '岗位 / 工种' : '职称') + '</label><input class="input" id="gp-adj-title" value="' + esc(kind === 'staff' ? (p2.position || p2.title || '') : (p2.title || '')) + '" placeholder="' + (kind === 'staff' ? '如 宿舍管理员' : '如 讲师') + '"></div>' +
              '<div class="field"><label>在职状态</label><select class="input" id="gp-adj-status">' +
              (kind === 'teachers' ? ['在编', '已离职'] : ['在职', '已离职']).map((v) => '<option' + (v === (p2.status || '') ? ' selected' : '') + '>' + v + '</option>').join('') +
              '</select></div>';
          }
          const panel = $('#gp-adjust');
          if (panel) {
            panel.innerHTML = '<div class="edit-form" style="margin-top:6px">' +
              '<div class="section" style="margin-top:0"><h2>调整「' + esc(p2.name || acc) + '」的归属</h2>' +
              '<span class="tiny muted">' + esc(acc) + ' · 保存后会同步更新该账号的学院 / 专业 / 班级 / 职务信息</span></div>' +
              '<div class="field-row">' + fields + '</div>' +
              '<div class="form-ops"><button class="btn" type="button" id="gp-adj-save" data-acc="' + esc(acc) + '" data-kind="' + kind + '">保存调整</button>' +
              '<button class="btn btn-sm btn-ghost" type="button" id="gp-adj-cancel">取消</button></div></div>';
            panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }

        if (e.target.closest('#gp-adj-cancel')) {
          const panel2 = $('#gp-adjust');
          if (panel2) panel2.innerHTML = '';
          return;
        }

        const gpSave = e.target.closest('#gp-adj-save');
        if (gpSave) {
          const kind = gpSave.dataset.kind;
          const acc = gpSave.dataset.acc;
          const valOf = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          const statusEl = $('#gp-adj-status');
          const body2 = { target: kind, account: acc, status: statusEl ? statusEl.value : '' };
          if (kind === 'students') {
            const col = valOf('gp-adj-college');
            if (col) body2.college = col;
            body2.major = valOf('gp-adj-major');
            body2.className = valOf('gp-adj-class');
            body2.grade = valOf('gp-adj-grade');
            body2.dorm = valOf('gp-adj-dorm');
          } else {
            const col = valOf('gp-adj-college');
            if (col) { body2.college = col; body2.org = col; }
            body2.title = valOf('gp-adj-title');
            body2.position = valOf('gp-adj-title');
          }
          gpSave.disabled = true;
          gpSave.textContent = '保存中…';
          try {
            const res = await Api.post('/people/update', body2);
            // 名册单独回拉一次，保证即使整体统计接口有波动，名册与筛选也不会空白
            const fresh = await Api.get('/people', false).catch(() => null);
            await load(true).catch(() => {});
            cache.gov = cache.gov || {};
            if (fresh) cache.gov.people = fresh;
            body.innerHTML = renderTab(cache);
            toast(res.message || '归属已更新', 2600);
          } catch (err) {
            toast(err.message);
            gpSave.disabled = false;
            gpSave.textContent = '保存调整';
          }
          return;
        }

        // 人员录入：删除手动录入的记录
        const gpDel = e.target.closest('[data-gp-del]');
        if (gpDel) {
          const account2 = gpDel.dataset.gpDel;
          const kind = gpDel.dataset.gpKind;
          const okDel = await dialog({ title: '删除名录', message: '确定把 ' + account2 + ' 从名册中删除吗？删除后无法用该号注册。', confirm: '删除' });
          if (!okDel) return;
          try {
            await Api.post('/people/remove', { target: kind, account: account2 });
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('已删除 ' + account2);
          } catch (err) {
            toast(err.message);
          }
          return;
        }

        // 人员录入：下载导入模板
        if (e.target.closest('#gp-tpl')) {
          const target = ($('#gp-target') && $('#gp-target').value) || 'students';
          const head = target === 'students'
            ? ['学号', '姓名', '身份证号', '班级', '专业', '状态']
            : ['工号', '姓名', '工号', '学院', '状态'];
          const sample = target === 'students'
            ? ['2040101020', '张三', '', '40级IT9班', '计算机应用技术', '已录取']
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
                (res.noIdCard ? '，身份证号不是 18 位而未录入 ' + res.noIdCard + ' 人' : '') +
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

        // 通知发布：发布新通知
        if (e.target.closest('#gn-create')) {
          const btn = e.target.closest('#gn-create');
          const val = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          const title = val('gn-title');
          const content = val('gn-content');
          if (!title) { toast('请填写通知标题'); return; }
          if (!content) { toast('请填写通知正文'); return; }
          btn.disabled = true;
          btn.textContent = '发布中…';
          try {
            const res = await Api.post('/notices', {
              title: title,
              type: val('gn-type') || '学院公告',
              college: val('gn-college') || '',
              date: val('gn-date'),
              image: val('gn-cover'),
              summary: val('gn-summary'),
              content: content,
              author: (App.state.user && App.state.user.name) || '管理处'
            });
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('通知已发布：' + (res.title || title), 2600);
          } catch (err) {
            toast(err.message);
            btn.disabled = false;
            btn.textContent = '发布通知';
          }
          return;
        }

        // 通知发布：删除通知
        const gnDel = e.target.closest('[data-gn-del]');
        if (gnDel) {
          const id = gnDel.dataset.gnDel;
          const okDel = await dialog({ title: '删除通知', message: '删除后首页「通知」列表与详情页将不再显示，确定删除吗？', confirm: '删除' });
          if (!okDel) return;
          try {
            await Api.post('/notices/' + id + '/remove', {});
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('通知已删除');
          } catch (err) { toast(err.message); }
          return;
        }

        // 招聘录入：发布职位
        if (e.target.closest('#gj-create')) {
          const btn = e.target.closest('#gj-create');
          const val = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          const company = val('gj-company');
          const title = val('gj-title');
          if (!company) { toast('请填写企业名称'); return; }
          if (!title) { toast('请填写招聘职位'); return; }
          btn.disabled = true;
          btn.textContent = '发布中…';
          try {
            const res = await Api.post('/jobs', {
              company: company,
              short: val('gj-short'),
              title: title,
              salary: val('gj-salary'),
              salaryMin: Number(val('gj-min')) || 0,
              salaryMax: Number(val('gj-max')) || 0,
              city: val('gj-city') || '韶关市',
              district: val('gj-district'),
              town: val('gj-town'),
              address: val('gj-address'),
              industry: val('gj-industry'),
              scale: val('gj-scale'),
              desc: val('gj-desc'),
              intro: val('gj-intro'),
              requirements: val('gj-req'),
              tags: val('gj-tags'),
              hr: val('gj-hr'),
              hrTitle: val('gj-hrtitle'),
              hrPhone: val('gj-phone')
            });
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('职位已发布：' + (res.company || company) + ' · ' + (res.title || title), 2600);
          } catch (err) {
            toast(err.message);
            btn.disabled = false;
            btn.textContent = '发布职位';
          }
          return;
        }

        // 招聘录入：下架职位
        const gjDel = e.target.closest('[data-gj-del]');
        if (gjDel) {
          const id = gjDel.dataset.gjDel;
          const okDel = await dialog({ title: '下架职位', message: '下架后「招聘」模块不再展示该职位，已投递记录保留，确定吗？', confirm: '下架' });
          if (!okDel) return;
          try {
            await Api.post('/jobs/' + id + '/remove', {});
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('职位已下架');
          } catch (err) { toast(err.message); }
          return;
        }

        // 缴费项目：发起
        if (e.target.closest('#gf-create')) {
          const btn = e.target.closest('#gf-create');
          const val = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          const item = val('gf-item');
          const amount = val('gf-amount');
          if (!item) { toast('请填写项目名称'); return; }
          if (!amount || Number(amount) <= 0) { toast('请填写大于 0 的金额'); return; }
          btn.disabled = true;
          btn.textContent = '发起中…';
          try {
            const res = await Api.post('/fees/create', {
              type: val('gf-type') || '学费',
              item: item,
              amount: amount,
              deadline: val('gf-deadline'),
              note: val('gf-note'),
              createdBy: (App.state.user && App.state.user.name) || '管理处'
            });
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('已发起缴费项目：' + (res.item || item), 2600);
          } catch (err) {
            toast(err.message);
            btn.disabled = false;
            btn.textContent = '发起缴费项目';
          }
          return;
        }

        // 缴费项目：删除
        const gfDel = e.target.closest('[data-gf-del]');
        if (gfDel) {
          const id = gfDel.dataset.gfDel;
          const okDel = await dialog({ title: '删除缴费项目', message: '删除后学生缴费页不再显示该项目，已缴记录也会一并移除，确定吗？', confirm: '删除' });
          if (!okDel) return;
          try {
            await Api.post('/fees/' + id + '/remove', {});
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('缴费项目已删除');
          } catch (err) { toast(err.message); }
          return;
        }

        // 缴费项目：下载 Excel 导入模板
        if (e.target.closest('#gf-tpl')) {
          const csv = '\uFEFF' + '类型,项目,金额,截止日期\r\n' +
            '学费,2041-2042学年第一学期学费,5800,2040-02-28\r\n' +
            '上网费,2039年12月校园网费,30,2039-12-31\r\n';
          const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = '缴费项目导入模板.csv';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 3000);
          toast('模板已下载，按表头填好后回传导入');
          return;
        }

        // 缴费项目：导入 Excel / CSV
        if (e.target.closest('#gf-import')) {
          const input = $('#gf-file');
          const file = input && input.files && input.files[0];
          if (!file) { toast('请先选择一份 Excel 或 CSV 文件'); return; }
          const btn = e.target.closest('#gf-import');
          btn.disabled = true;
          btn.textContent = '导入中…';
          try {
            const content = await new Promise((resolve, reject) => {
              const fr = new FileReader();
              fr.onload = () => resolve(String(fr.result || ''));
              fr.onerror = () => reject(new Error('文件读取失败'));
              fr.readAsDataURL(file);
            });
            const res = await Api.post('/fees/import', { filename: file.name, content: content });
            const box = $('#gf-result');
            if (box) {
              box.innerHTML = '<div class="import-result"><b>导入完成</b>：新增 ' + res.added + ' 项，重复跳过 ' + res.skipped + ' 项，缺字段忽略 ' + res.blank + ' 行' +
                (res.types && res.types.length ? '<br><span class="tiny muted">涉及类型：' + esc(res.types.join('、')) + '</span>' : '') +
                '</div>';
            }
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('已导入 ' + res.added + ' 个缴费项目');
          } catch (err) {
            toast('导入失败：' + err.message);
          } finally {
            btn.disabled = false;
            btn.textContent = '开始导入';
          }
          return;
        }

        // 图书：上架新书
        if (e.target.closest('#bk-create')) {
          const btn = e.target.closest('#bk-create');
          const val = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
          const title = val('bk-title');
          if (!title) { toast('请填写书名'); return; }
          btn.disabled = true;
          btn.textContent = '上架中…';
          try {
            const res = await Api.post('/books', {
              title: title,
              author: val('bk-author'),
              tag: val('bk-tag') || '综合',
              collect: val('bk-collect'),
              intro: val('bk-intro'),
              cover: val('bk-cover'),
              available: Number(val('bk-available')) || 0
            });
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('已上架《' + (res.title || title) + '》', 2600);
          } catch (err) {
            toast(err.message);
            btn.disabled = false;
            btn.textContent = '上架图书';
          }
          return;
        }

        // 图书：下架
        const bkDel = e.target.closest('[data-bk-del]');
        if (bkDel) {
          const id = bkDel.dataset.bkDel;
          const okDel = await dialog({ title: '彻底删除图书', message: '彻底删除会连同借阅记录一起清除且无法恢复。只想让学生借不到，请用「下架」，下架后可随时恢复上架。', confirm: '仍要删除' });
          if (!okDel) return;
          try {
            await Api.post('/books/' + id + '/remove', {});
            await load(true);
            body.innerHTML = renderTab(cache);
            toast('图书已彻底删除');
          } catch (err) { toast(err.message); }
          return;
        }

        // 图书：下架 / 恢复上架
        const bkOff = e.target.closest('[data-bk-off]');
        const bkOn = e.target.closest('[data-bk-on]');
        if (bkOff || bkOn) {
          const id = (bkOff || bkOn).dataset.bkOff || (bkOff || bkOn).dataset.bkOn;
          const on = !!bkOn;
          try {
            const res = await Api.post('/books/' + id + (on ? '/on' : '/off'), {});
            await load(true);
            body.innerHTML = renderTab(cache);
            toast(res.message || (on ? '已恢复上架' : '已下架，可随时恢复'));
          } catch (err) { toast(err.message); }
          return;
        }

        // 注册审批：状态筛选
        const regFilterBtn = e.target.closest('[data-reg-filter]');
        if (regFilterBtn) {
          regFilter = regFilterBtn.dataset.regFilter;
          repaint();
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
          const id = regPass.dataset.regPass;
          const reg = ((cache.gov && cache.gov.registrations) || []).filter((r) => r.id === id)[0] || {};
          const ok = await modal({
            title: '通过注册申请',
            body: '<div class="kv-box">' +
              '<p><b>申请人</b><span>' + esc(reg.name || '') + '（' + esc(reg.role || '') + '）</span></p>' +
              '<p><b>登录账号</b><span>' + esc(reg.account || '') + '</span></p>' +
              '</div>' +
              '<div class="field" style="margin-top:10px"><label>审核意见（会同步给申请人）</label>' +
              '<input class="input" id="reg-pass-reply" value="身份信息核对无误，账号已开通"></div>' +
              '<p class="tiny muted">通过后系统自动创建账号，所属单位取申请人填写的学院 / 部门。</p>',
            actions: [{ label: '取消', value: null, ghost: true }, { label: '确认通过', value: 'ok' }]
          });
          if (ok !== 'ok') return;
          const reply = ($('#reg-pass-reply') && $('#reg-pass-reply').value.trim()) || '身份信息核对无误，账号已开通';
          try {
            await Api.post('/registrations/' + id + '/approve', {
              approver: (App.state.user && App.state.user.name) || '管理处',
              reply: reply
            });
            toast('已通过并开通账号：' + (reg.account || ''));
            await refresh();
          } catch (err) { toast(err.message); }
          return;
        }
        if (regReject) {
          const id = regReject.dataset.regReject;
          const reg = ((cache.gov && cache.gov.registrations) || []).filter((r) => r.id === id)[0] || {};
          const ok = await modal({
            title: '驳回注册申请',
            body: '<div class="kv-box">' +
              '<p><b>申请人</b><span>' + esc(reg.name || '') + '（' + esc(reg.role || '') + '）</span></p>' +
              '<p><b>登录账号</b><span>' + esc(reg.account || '') + '</span></p>' +
              '</div>' +
              '<div class="field" style="margin-top:10px"><label>驳回原因（会同步给申请人）</label>' +
              '<input class="input" id="reg-reject-reply" value="身份信息与预录名单不符，请核对后重新提交"></div>',
            actions: [{ label: '取消', value: null, ghost: true }, { label: '确认驳回', value: 'ok' }]
          });
          if (ok !== 'ok') return;
          const reply = ($('#reg-reject-reply') && $('#reg-reject-reply').value.trim()) || '身份信息不符';
          try {
            await Api.post('/registrations/' + id + '/reject', {
              approver: (App.state.user && App.state.user.name) || '管理处',
              reply: reply
            });
            toast('已驳回：' + reply);
            await refresh();
          } catch (err) { toast(err.message); }
          return;
        }

        if (detail) {
          const a = findApproval(detail.dataset.adetail);
          if (!a) return;
          modal({
            title: '申请详情与审批进度',
            body: '<div class="kv-box">' +
              '<p><b>申请标题</b><span>' + esc(a.title) + '</span></p>' +
              '<p><b>申请类型</b><span>' + esc(a.type) + '</span></p>' +
              '<p><b>申请人</b><span>' + esc(a.applicant) + '（' + esc(a.applicantRole || '') + '）</span></p>' +
              '<p><b>提交时间</b><span>' + esc(a.time) + '</span></p>' +
              '<p><b>事由说明</b><span>' + esc(a.detail) + '</span></p>' +
              (a.extra ? '<p><b>补充信息</b><span>' + esc(a.extra) + '</span></p>' : '') +
              '</div>' +
              '<div class="flow-title">审批进度（学生 → 教师 → 管理处）</div>' + approvalFlowHtml(a),
            actions: [{ label: '关闭', value: 1 }]
          });
          return;
        }

        if (pass) {
          const item = findApproval(pass.dataset.apass) || {};
          if (item.stage === '教师审批') { toast('该申请正在教师一阶段审批，管理处暂不能处理'); return; }
          pass.disabled = true;
          try {
            await Api.post('/approvals/' + pass.dataset.apass + '/approve', {
              approver: (App.state.user && App.state.user.name) || '管理员',
              role: (App.state.user && App.state.user.role) || '管理员',
              reply: '同意，终审通过。'
            });
            toast('终审通过，学生端已显示「审批通过」');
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
              role: (App.state.user && App.state.user.role) || '管理员',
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

