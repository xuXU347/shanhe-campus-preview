/* 四个主板块：首页 / 通知 / 山大帮 / 我的 */
(function () {
  window.Pages = window.Pages || {};

  /* 图片版本号：换图后改这里，浏览器会重新拉取，避免旧缓存继续显示老照片 */
  const IMG_V = '20261211c';
  const imgUrl = (u) => esc(u) + (!u || u.indexOf('?') >= 0 ? '' : '?v=' + IMG_V);

  /* ------------------------------------------------------------------ 首页 */
  window.Pages.home = {
    title: '首页',
    tab: 'home',
    async render() {
      const home = await Api.get('/home');
      App.state.home = home;
      const banners = home.banners || [];
      const quicks = App.quicks();
      const activities = home.activities || [];

      const slides = banners.map((b) =>
        '<div class="banner-slide">' +
        '  <a href="' + esc(b.link) + '">' +
        '    <img src="' + imgUrl(b.image) + '" alt="' + esc(b.title) + '">' +
        '    <span class="banner-cap">' + esc(b.title) + '</span>' +
        '  </a>' +
        '</div>').join('');

      const dots = banners.map((_, i) => '<i class="' + (i === 0 ? 'on' : '') + '"></i>').join('');

      const quickHtml = quicks.map((q) =>
        '<a class="quick-item" href="' + esc(q.path) + '">' +
        '  <img src="' + esc(q.icon) + '" alt="' + esc(q.name) + '">' +
        '  <span>' + esc(q.name) + '</span>' +
        '</a>').join('');

      const activityHtml = activities.map((a) =>
        '<a class="activity" href="' + esc(a.path || '#/notice') + '">' +
        '  <img src="' + imgUrl(a.image) + '" alt="' + esc(a.title) + '" loading="lazy">' +
        '  <div class="txt">' +
        '    <h3>' + esc(a.title) + '</h3>' +
        '    <p>' + esc(a.desc) + '</p>' +
        '  </div>' +
        '</a>').join('');

      // 教师首页置顶：教学工作台入口，不用再进个人中心找
      let teachBar = '';
      const myRole = (App.state.user && App.state.user.role) || '学生';
      if (myRole === '教师' && App.can('teaching')) {
        let count = 0;
        try {
          const list = await Api.get('/teaching?account=' + encodeURIComponent((App.state.user && App.state.user.account) || ''));
          count = (list || []).length;
        } catch (e) { /* 取不到课程也不挡入口 */ }
        teachBar = '<a class="home-teach" href="#/teaching">' +
          '<span class="ht-icon">' + icon('course') + '</span>' +
          '<span class="ht-txt"><b>教学工作台</b>' +
          '<em>录入平时成绩与期末成绩' + (count ? '，当前 ' + count + ' 门授课课程' : '') + '</em></span>' +
          '<span class="ht-go">进入 ›</span>' +
          '</a>';
      }

      // 学生事务审批：按当前岗位所在阶段统计「待我处理」，处理完自动收起
      let affairsBar = '';
      if (App.can('affairs') && myRole !== '学生') {
        const myStage = myRole === '管理员' ? '管理处审批' : '教师审批';
        let pending = 0;
        try {
          const list = await Api.get('/approvals?stage=' + encodeURIComponent(myStage) + '&pending=1');
          pending = (list || []).length;
        } catch (e) { /* 忽略统计失败 */ }
        if (pending > 0) {
          affairsBar = '<a class="home-affairs" href="#/affairs">' +
            '<span class="ha-icon">' + icon('class') + '</span>' +
            '<span class="ha-txt"><b>学生事务审批</b>' +
            '<em>' + (myRole === '管理员' ? '二阶段管理处终审' : '一阶段教师审批') + '，待处理 ' + pending + ' 项</em></span>' +
            '<span class="ha-go">立即处理 ›</span>' +
            '</a>';
        }
      }

      return '' + teachBar + affairsBar +
        '<section class="banner" id="banner">' +
        '  <div class="banner-track" id="banner-track">' + slides + '</div>' +
        '  <div class="banner-dots" id="banner-dots">' + dots + '</div>' +
        '</section>' +
        '<nav class="quick-grid">' + quickHtml + '</nav>' +
        '<div class="section"><h2>校园活动</h2><a class="more" href="#/notice">查看全部 ›</a></div>' +
        '<div class="activity-list">' + activityHtml + '</div>';
    },

    mounted() {
      const track = $('#banner-track');
      if (!track) return;
      const total = track.children.length;
      if (total <= 1) return;
      if (track.dataset.inited) return; // 防止重复挂载造成多个计时器互相拉扯
      track.dataset.inited = '1';
      let index = 0;
      const dots = $$('#banner-dots i');
      const viewport = track.parentElement;

      const go = (i) => {
        index = (i + total) % total;
        // 用像素位移，避免百分比换算在小数宽度下留下缝隙
        track.style.transform = 'translateX(' + (-index * viewport.clientWidth) + 'px)';
        dots.forEach((d, k) => d.classList.toggle('on', k === index));
      };

      go(0);
      const onResize = () => go(index);
      window.addEventListener('resize', onResize);
      App.onLeave(() => {
        window.removeEventListener('resize', onResize);
      });

      const timer = setInterval(() => go(index + 1), 4200);
      App.onLeave(() => clearInterval(timer));

      let startX = 0;
      let moved = false;
      track.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        moved = false;
      }, { passive: true });
      track.addEventListener('touchmove', () => { moved = true; }, { passive: true });
      track.addEventListener('touchend', (e) => {
        if (!moved) return;
        const dx = e.changedTouches[0].clientX - startX;
        if (Math.abs(dx) > 36) go(index + (dx < 0 ? 1 : -1));
      });

      dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
    }
  };

  /* ------------------------------------------------------------------ 通知 */
  let noticeFilter = '全部';

  window.Pages.notice = {
    title: '通知',
    tab: 'notice',
    async render() {
      const list = await Api.get('/notices');
      const types = ['全部', '学院公告', '通知公告', '活动通知', '校园新闻'];
      const filtered = noticeFilter === '全部' ? list : list.filter((n) => n.type === noticeFilter);

      const tabs = types.map((t) =>
        '<button type="button" class="chip' + (t === noticeFilter ? ' on' : '') + '" data-type="' + esc(t) + '">' + esc(t) + '</button>').join('');

      const items = filtered.map((n) =>
        '<a class="notice-item" href="#/notice/' + esc(n.id) + '">' +
        '  <img class="thumb" src="' + imgUrl(n.image) + '" alt="" loading="lazy">' +
        '  <div class="body">' +
        '    <h3>' + esc(n.title) + '</h3>' +
        '    <p>' + esc(n.summary) + '</p>' +
        '    <div class="meta"><span class="tag">' + esc(n.type) + '</span><span>' + esc(n.date) + '</span></div>' +
        '  </div>' +
        '</a>').join('');

      return '<div class="notice-tabs">' + tabs + '</div>' +
        '<div class="notice-list">' + (items || '<p class="empty">暂无相关通知</p>') + '</div>';
    },

    mounted() {
      $$('.notice-tabs .chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          noticeFilter = btn.dataset.type;
          App.refresh();
        });
      });
    }
  };

  window.Pages.noticeDetail = {
    title: '通知详情',
    tab: 'notice',
    back: true,
    parent: '/notice',
    async render(params) {
      let item;
      try {
        item = await Api.get('/notices/' + params.id);
      } catch (e) {
        return '<p class="empty">该公告不存在或已下线</p>';
      }
      const paragraphs = (item.content || []).map((p) => '<p>' + esc(p) + '</p>').join('');
      return '' +
        '<article class="detail">' +
        '  <h1>' + esc(item.title) + '</h1>' +
        '  <div class="meta"><span class="tag">' + esc(item.type) + '</span><span>' + esc(item.date) + '</span><span>宣传部</span></div>' +
        '  <img class="cover" src="' + imgUrl(item.image) + '" alt="">' +
        paragraphs +
        '</article>';
    }
  };

  /* ------------------------------------------------------------------ 山大帮 */
  window.Pages.help = {
    title: '山大帮',
    tab: 'help',
    async render() {
      const entries = [
        { name: '失物招领', icon: 'lost', path: '#/lostfound' },
        { name: '山河跑腿', icon: 'errand', path: '#/errand' },
        { name: '新生咨询', icon: 'freshman', path: '#/freshman' },
        { name: '活动报名', icon: 'activity', path: '#/activity' },
        { name: '故障报修', icon: 'repair', path: '#/repair' },
        { name: '心理咨询中心', icon: 'counsel', path: '#/counsel' }
      ];
      const rows = entries.map((e) =>
        '<a class="entry" href="' + e.path + '">' +
        icon(e.icon) +
        '<span>' + esc(e.name) + '</span>' +
        '<span class="arrow">›</span>' +
        '</a>').join('');

      return '' +
        '<section class="help-banner"><img src="assets/banners/banner-7.jpg" alt="山大帮"></section>' +
        '<div class="entry-list">' + rows + '</div>';
    }
  };

  /* ------------------------------------------------------------------ 我的 */
  window.Pages.mine = {
    title: '我的',
    tab: 'mine',
    async render() {
      const p = await Api.get('/profile');
      App.state.profile = p;
      const u = App.state.user || {};
      const role = u.role || p.role || '学生';
      // 服务端默认档案不区分当前登录身份，用登录账号信息补齐姓名/部门/教学信息
      p.name = u.name || p.name;
      p.account = u.account || p.account;
      p.org = u.org || p.org;
      p.campus = u.campus || p.campus;
      p.position = u.position || p.position;
      p.office = u.office || p.office;
      p.onboardDate = u.onboardDate || p.onboardDate;
      p.teaching = u.teaching && u.teaching.courses ? u.teaching : (p.teaching || {});

      const rows = [];
      rows.push({ name: '我的私信', icon: 'notice', path: '#/chat' });
      if (role === '学生') {
        rows.push(
          { name: '我的简历', icon: 'profile', path: '#/resume' },
          { name: '我的申请', icon: 'job', path: '#/applications' },
          { name: '我的订单', icon: 'errand', path: '#/myOrders' },
          { name: '我的成绩', icon: 'book', path: '#/score' },
          { name: '选修课报名', icon: 'course', path: '#/electives' },
          { name: '加入的社团', icon: 'club', path: '#/clubs' },
          { name: '所在班级名单', icon: 'class', path: '#/classmates' },
          { name: '学籍信息', icon: 'profile', path: '#/student' },
          { name: '学生事务申请', icon: 'class', path: '#/affairs' },
          { name: '账号安全', icon: 'security', path: '#/security' },
          { name: '人脸采集', icon: 'face', path: '#/face' },
          { name: '意见反馈', icon: 'notice', path: '#/feedback' },
          { name: '设置', icon: 'setting', path: '#/settings' }
        );
      } else if (role === '教师') {
        rows.push(
          { name: '教学工作台', icon: 'course', path: '#/teaching' },
          { name: '学生事务审批', icon: 'class', path: '#/affairs' },
          { name: '我的订单', icon: 'errand', path: '#/myOrders' },
          { name: '加入的社团', icon: 'club', path: '#/clubs' },
          { name: '账号安全', icon: 'security', path: '#/security' },
          { name: '设置', icon: 'setting', path: '#/settings' }
        );
      } else if (role === '财务处') {
        rows.push(
          { name: '财务处后台', icon: 'fee', path: '#/finance' },
          { name: '账号安全', icon: 'security', path: '#/security' },
          { name: '设置', icon: 'setting', path: '#/settings' }
        );
      } else {
        rows.push(
          { name: '后台管理系统', icon: 'office', path: '#/admin' },
          { name: '账号安全', icon: 'security', path: '#/security' },
          { name: '设置', icon: 'setting', path: '#/settings' }
        );
      }

      const rowHtml = rows.map((r) =>
        '<a class="row" href="' + r.path + '">' + icon(r.icon, 'ico') +
        '<span class="label">' + esc(r.name) + '</span><span class="chev">›</span></a>').join('') +
        (['教师', '职工', '后勤', '财务处'].indexOf(role) >= 0
          ? '<a class="row" href="javascript:;" id="mine-resign">' + icon('notice', 'ico') +
            '<span class="label">离职申请</span><span class="chev">›</span></a>'
          : '');

      let infoMeta = '';
      if (role === '学生') {
        infoMeta = '<p class="meta">学号：' + esc(p.studentNo) + '　班级：' + esc(p.className) + '　学籍：' + esc(p.rosterType === 'students' ? (p.status || '在籍') : '在籍') + '</p>' +
          '<p class="meta">专业：' + esc(p.major) + '　　学院：' + esc(p.college) + '</p>' +
          '<p class="meta">宿舍：' + esc(p.dorm || '未填写') + '　手机：' + esc(p.phone || '未填写') + '</p>' +
          (p.status === '毕业'
            ? '<p class="meta">已毕业：学籍状态由教务处维护，如需办理证明请联系学生工作处</p>'
            : '');
      } else if (role === '教师') {
        const teaching = p.teaching || {};
        const courses = (teaching.courses || []).map((c) => c.name + '（' + c.progress + ' · ' + c.students + ' 人）').join('、');
        infoMeta = '<p class="meta">职位：' + esc(p.position || '教师') + '　学院：' + esc(p.org || p.college || '') +
          '　状态：' + esc(p.rosterType === 'teachers' ? (p.status || '在编') : '在编') + '</p>' +
          '<p class="meta">教学班级：' + esc((teaching.classes || []).join('、') || '—') + '</p>' +
          '<p class="meta">授课课程：' + esc(courses || '—') + '</p>';
      } else if (role === '财务处') {
        infoMeta = '<p class="meta">部门：' + esc(p.org || '计划财务处') + '　岗位：' + esc(p.position || '财务人员') + '</p>';
      } else {
        infoMeta = '<p class="meta">职位：' + esc(p.position || '管理处') + '　办公地点：' + esc(p.office || '—') + '</p>' +
          '<p class="meta">入职时间：' + esc(p.onboardDate || '—') + '</p>';
      }
      const signature = p.signature ? '<p class="sign">' + esc(p.signature) + '</p>' : '';

      return '' +
        '<div class="mine-wrap">' +
        '  <section class="profile-card">' +
        '    <img class="avatar" src="' + esc(p.avatar) + '" alt="">' +
        '    <div class="info">' +
        '      <p class="name">' + esc(p.name) +
        '        <span class="role-chip">' + esc(role) + '</span>' +
        '        <button class="logout-btn" type="button" id="mine-logout">退出登录</button>' +
        (role === '学生' ? '<a class="mini-edit" href="#/profileEdit">编辑</a>' : '') +
        '      </p>' +
        infoMeta + signature +
        '    </div>' +
        '  </section>' +
        '  <div><div class="rows">' + rowHtml + '</div></div>' +
        '</div>';
    },

    mounted() {
      $('#mine-logout') && $('#mine-logout').addEventListener('click', async () => {
        const ok = await dialog({ title: '退出登录', message: '退出后需要重新登录才能查看个人信息。', confirm: '退出' });
        if (ok) App.logout();
      });
      const resign = $('#mine-resign');
      if (resign) {
        resign.addEventListener('click', async () => {
          let reason = '个人原因';
          const ok = await modal({
            title: '离职申请',
            body: '<div class="field"><label>离职原因</label><input class="input" id="rs-reason" placeholder="请填写离职原因"></div>' +
              '<p class="tiny muted">提交后由管理处审批，审批通过后名册状态改为「已离职」。</p>',
            actions: [{ label: '取消', value: null, ghost: true }, { label: '提交申请', value: 'ok' }],
            onMount(box) {
              const el = box.querySelector('#rs-reason');
              el.addEventListener('input', () => { reason = el.value; });
            }
          });
          if (ok !== 'ok') return;
          try {
            const r = await Api.post('/resignations', { reason: reason || '个人原因' });
            toast((r && r.message) || '离职申请已提交');
          } catch (e) { toast(e.message); }
        });
      }
    }
  };
})();