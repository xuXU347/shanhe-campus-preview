/* 应用外壳：平台识别、路由、导航渲染 */
(function () {
  const state = {
    meta: {},
    profile: {},
    home: {},
    user: null,
    leaveHooks: [],
    routeName: '',
    loginNext: '',
    history: []
  };

  const ROUTES = {
    login: { page: 'login', bare: true },
    home: { page: 'home', tab: 'home' },
    notice: { page: 'notice', tab: 'notice' },
    noticeDetail: { page: 'noticeDetail', tab: 'notice' },
    colleges: { page: 'colleges', tab: 'notice' },
    collegeDetail: { page: 'collegeDetail', tab: 'notice' },
    help: { page: 'help', tab: 'help' },
    mine: { page: 'mine', tab: 'mine' },
    fee: { page: 'fee' },
    checkin: { page: 'checkin' },
    checkinTask: { page: 'checkinTask' },
    evaluation: { page: 'evaluation' },
    evaluate: { page: 'evaluate' },
    course: { page: 'course', roles: ['学生', '教师'] },
    calendar: { page: 'calendar' },
    nfc: { page: 'nfc' },
    device: { page: 'device' },
    book: { page: 'book', perm: 'library' },
    bookDetail: { page: 'bookDetail', perm: 'library' },
    job: { page: 'job' },
    jobDetail: { page: 'jobDetail' },
    jobCompany: { page: 'jobCompany' },
    resume: { page: 'resume' },
    resumeEdit: { page: 'resumeEdit' },
    applications: { page: 'applications' },
    office: { page: 'office' },
    lostfound: { page: 'lostfound' },
    errand: { page: 'errand' },
    errandBoard: { page: 'errandBoard' },
    freshman: { page: 'freshman' },
    activity: { page: 'activity' },
    repair: { page: 'repair' },
    counsel: { page: 'counsel' },
    clubs: { page: 'clubs' },
    classmates: { page: 'classmates' },
    student: { page: 'student' },
    security: { page: 'security' },
    face: { page: 'face' },
    settings: { page: 'settings' },
    profileEdit: { page: 'profileEdit' },
    feedback: { page: 'feedback' },
    affairs: { page: 'affairs' },
    electives: { page: 'electives', roles: ['学生', '教师'] },
    onlineCourse: { page: 'onlineCourse', roles: ['学生', '教师'] },
    onlineCourseWatch: { page: 'onlineCourseWatch', roles: ['学生', '教师'] },
    onlineLive: { page: 'onlineLive', roles: ['学生', '教师'] },
    certificate: { page: 'certificate', roles: ['学生', '教师'] },
    score: { page: 'score', roles: ['学生'] },
    teaching: { page: 'teaching', perm: 'teaching' },
    myOrders: { page: 'myOrders' },
    finance: { page: 'finance', perm: 'finance' },
    clubDetail: { page: 'clubDetail' },
    chat: { page: 'chat' },
    admin: { page: 'admin', perm: 'admin', roles: ['管理员', '后勤'] }
  };

  function currentRole() {
    return (state.user && state.user.role) || (state.profile && state.profile.role) || '学生';
  }

  function perms() {
    const u = state.user || {};
    const list = Array.isArray(u.perms) ? u.perms : (state.profile && state.profile.perms) || [];
    return list;
  }

  function can(perm) {
    const list = perms();
    return list.indexOf('*') >= 0 || list.indexOf(perm) >= 0;
  }

  // 后台管理系统需要「除跑腿之外的模块权限」，学生只有跑腿权限，因此无后台权限
  function canAdmin() {
    const list = perms();
    if (list.indexOf('*') >= 0) return true;
    return list.some((p) => p !== 'errands');
  }

  // 首页/侧栏常用服务：无后台权限时隐藏「后台管理」入口
  const PERM_LABEL = {
    errands: '跑腿订单',
    repairs: '故障报修',
    lostfound: '失物招领',
    faqs: '新生咨询',
    feedback: '意见反馈',
    approvals: '审批处理',
    stats: '数据统计',
    library: '图书数据',
    affairs: '学生事务',
    '*': '全部模块'
  };

  function permText() {
    const list = perms();
    if (!list.length) return '无';
    return list.map((p) => PERM_LABEL[p] || p).join('、');
  }

  // 角色/权限未开放的功能入口直接不渲染（与路由守卫同一套规则）
  function quickAllowed(key) {
    const role = currentRole();
    if (!state.user) return GUEST_QUICK.indexOf(key) >= 0;
    if (key === 'admin') return canAdmin() && (role === '管理员' || role === '后勤');
    if (key === 'affairs') return can('affairs');
    if (key === 'finance') return can('finance');
    if (key === 'teaching') return can('teaching');
    const def = ROUTES[key];
    if (!def) return true;
    if (def.roles && def.roles.indexOf(role) < 0) return false;
    if (def.perm === 'admin') return canAdmin();
    if (def.perm && !can(def.perm)) return false;
    return true;
  }

  // 游客可浏览的门户模块：只读内容，动手操作一律先登录
  const GUEST_QUICK = ['checkin', 'calendar', 'colleges', 'book', 'job'];
  const GUEST_ROUTES = { home: 1, notice: 1, noticeDetail: 1, colleges: 1, collegeDetail: 1, login: 1 };

  function visibleQuicks() {
    const role = currentRole();
    // 未登录：只保留可公开浏览的入口，个人与后台模块直接不渲染
    let list = (state.home.quicks || []);
    if (!state.user) {
      list = list.filter((q) => GUEST_QUICK.indexOf(q.key) >= 0);
    }
    list = list.filter((q) => quickAllowed(q.key));
    // 教师端「我的成绩」改为「教学工作台」，带上路径，避免点开跳回首页
    if (role === '教师') {
      list.unshift({ key: 'teaching', name: '教学工作台', icon: 'assets/icons/setting.png', path: '#/teaching' });
    }
    return list.map((q) => ({ key: q.key, name: q.name, icon: q.icon, path: q.path || '#/' + q.key }));
  }

  function detectPlatform() {
    const ua = navigator.userAgent || '';
    const root = document.documentElement;
    if (/iPhone|iPad|iPod/i.test(ua)) {
      root.classList.add('is-ios');
    } else if (/Android/i.test(ua)) {
      root.classList.add('is-android');
    } else if (/Windows|Macintosh|Linux/i.test(ua)) {
      root.classList.add('is-pc');
    }
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      root.classList.add('is-touch');
    }
  }

  function userLabel(user) {
    return user ? user.name : '未登录';
  }

  /* ------------------------------------------------------------------ 实时定位校区 */
  // 常见城市 + 主城区坐标：浏览器定位换算到最近城市与区县，顶栏显示「城市+区县+校区」
  const CAMPUS_CITIES = [
    ['韶关', 24.81, 113.60, [['武江区', 24.79, 113.57], ['浈江区', 24.80, 113.61], ['曲江区', 24.68, 113.60]]],
    ['广州', 23.13, 113.26, [['越秀区', 23.13, 113.27], ['天河区', 23.12, 113.36], ['海珠区', 23.10, 113.32], ['番禺区', 22.94, 113.38]]],
    ['深圳', 22.54, 114.06, [['福田区', 22.52, 114.05], ['南山区', 22.53, 113.93], ['罗湖区', 22.55, 114.13], ['宝安区', 22.55, 113.88]]],
    ['珠海', 22.27, 113.58, [['香洲区', 22.27, 113.55], ['金湾区', 22.15, 113.36]]],
    ['汕头', 23.35, 116.68, [['金平区', 23.37, 116.70], ['龙湖区', 23.37, 116.72]]],
    ['佛山', 23.02, 113.12, [['禅城区', 23.01, 113.12], ['南海区', 23.03, 113.14], ['顺德区', 22.80, 113.29]]],
    ['东莞', 23.02, 113.75, [['莞城街道', 23.05, 113.75], ['南城街道', 22.99, 113.75]]],
    ['中山', 22.52, 113.39, [['石岐街道', 22.52, 113.38], ['火炬开发区', 22.55, 113.44]]],
    ['惠州', 23.11, 114.42, [['惠城区', 23.11, 114.42], ['惠阳区', 22.79, 114.46]]],
    ['江门', 22.58, 113.08, [['蓬江区', 22.60, 113.08], ['江海区', 22.56, 113.11]]],
    ['湛江', 21.27, 110.36, [['赤坎区', 21.27, 110.37], ['霞山区', 21.19, 110.40]]],
    ['肇庆', 23.05, 112.47, [['端州区', 23.05, 112.48], ['鼎湖区', 23.16, 112.57]]],
    ['清远', 23.68, 113.06, [['清城区', 23.70, 113.05], ['清新区', 23.73, 113.02]]],
    ['梅州', 24.29, 116.12, [['梅江区', 24.31, 116.12], ['梅县区', 24.28, 116.08]]],
    ['河源', 23.74, 114.70, [['源城区', 23.73, 114.70], ['东源县', 23.79, 114.75]]],
    ['潮州', 23.66, 116.62, [['湘桥区', 23.66, 116.62], ['潮安区', 23.46, 116.68]]],
    ['长沙', 28.23, 112.94, [['岳麓区', 28.24, 112.93], ['芙蓉区', 28.19, 113.03], ['天心区', 28.19, 112.98]]],
    ['武汉', 30.59, 114.31, [['武昌区', 30.55, 114.32], ['洪山区', 30.50, 114.34], ['江汉区', 30.60, 114.27]]],
    ['南昌', 28.68, 115.86, [['东湖区', 28.69, 115.90], ['红谷滩区', 28.69, 115.86]]],
    ['南宁', 22.82, 108.32, [['青秀区', 22.79, 108.35], ['兴宁区', 22.85, 108.32]]],
    ['福州', 26.07, 119.30, [['鼓楼区', 26.08, 119.30], ['仓山区', 26.03, 119.32]]],
    ['厦门', 24.48, 118.09, [['思明区', 24.45, 118.08], ['湖里区', 24.51, 118.15]]],
    ['杭州', 30.27, 120.16, [['西湖区', 30.26, 120.13], ['上城区', 30.25, 120.17], ['滨江区', 30.21, 120.21]]],
    ['南京', 32.06, 118.80, [['鼓楼区', 32.07, 118.77], ['玄武区', 32.05, 118.80], ['江宁区', 31.95, 118.84]]],
    ['上海', 31.23, 121.47, [['黄浦区', 31.23, 121.48], ['徐汇区', 31.19, 121.44], ['浦东新区', 31.22, 121.54]]],
    ['合肥', 31.82, 117.23, [['蜀山区', 31.85, 117.26], ['包河区', 31.79, 117.31]]],
    ['郑州', 34.75, 113.63, [['金水区', 34.80, 113.66], ['二七区', 34.72, 113.64]]],
    ['济南', 36.65, 117.12, [['历下区', 36.67, 117.08], ['市中区', 36.65, 117.00]]],
    ['青岛', 36.07, 120.38, [['市南区', 36.07, 120.39], ['崂山区', 36.11, 120.47]]],
    ['北京', 39.90, 116.41, [['海淀区', 39.96, 116.30], ['朝阳区', 39.92, 116.44], ['东城区', 39.93, 116.42]]],
    ['天津', 39.08, 117.20, [['和平区', 39.12, 117.20], ['南开区', 39.14, 117.15]]],
    ['石家庄', 38.04, 114.51, [['长安区', 38.05, 114.53], ['桥西区', 38.03, 114.46]]],
    ['太原', 37.87, 112.55, [['小店区', 37.83, 112.57], ['迎泽区', 37.86, 112.56]]],
    ['西安', 34.34, 108.94, [['雁塔区', 34.22, 108.95], ['碑林区', 34.26, 108.94], ['未央区', 34.30, 108.95]]],
    ['成都', 30.57, 104.07, [['武侯区', 30.64, 104.04], ['锦江区', 30.66, 104.08], ['成华区', 30.66, 104.10]]],
    ['重庆', 29.56, 106.55, [['渝中区', 29.56, 106.57], ['江北区', 29.60, 106.57], ['沙坪坝区', 29.54, 106.46]]],
    ['昆明', 25.04, 102.72, [['五华区', 25.04, 102.71], ['盘龙区', 25.12, 102.73]]],
    ['贵阳', 26.65, 106.63, [['云岩区', 26.60, 106.70], ['南明区', 26.57, 106.71]]],
    ['兰州', 36.06, 103.83, [['城关区', 36.06, 103.83], ['七里河区', 36.07, 103.78]]],
    ['西宁', 36.62, 101.78, [['城中区', 36.62, 101.78], ['城西区', 36.63, 101.76]]],
    ['银川', 38.49, 106.23, [['兴庆区', 38.49, 106.29], ['金凤区', 38.47, 106.24]]],
    ['乌鲁木齐', 43.83, 87.62, [['天山区', 43.79, 87.63], ['沙依巴克区', 43.78, 87.57]]],
    ['拉萨', 29.65, 91.14, [['城关区', 29.65, 91.13], ['堆龙德庆区', 29.65, 91.00]]],
    ['沈阳', 41.81, 123.43, [['和平区', 41.79, 123.42], ['沈河区', 41.80, 123.46]]],
    ['大连', 38.91, 121.61, [['中山区', 38.92, 121.64], ['沙河口区', 38.90, 121.59]]],
    ['长春', 43.82, 125.32, [['朝阳区', 43.83, 125.29], ['南关区', 43.86, 125.35]]],
    ['哈尔滨', 45.80, 126.53, [['南岗区', 45.76, 126.65], ['道里区', 45.77, 126.60]]],
    ['呼和浩特', 40.84, 111.75, [['新城区', 40.86, 111.70], ['回民区', 40.82, 111.62]]],
    ['海口', 20.04, 110.20, [['龙华区', 20.03, 110.30], ['美兰区', 20.03, 110.37]]],
    ['三亚', 18.25, 109.51, [['吉阳区', 18.25, 109.53], ['天涯区', 18.30, 109.45]]],
    ['香港', 22.32, 114.17, [['中西区', 22.28, 114.15], ['九龙城区', 22.33, 114.19]]],
    ['澳门', 22.20, 113.55, [['花地玛堂区', 22.21, 113.55], ['大堂区', 22.19, 113.54]]]
  ];

  function haversine(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  // 先定位到最近城市，再在该城市的区县里选最近的，拼成「城市+区县+校区」
  function campusOf(lat, lng) {
    let best = null;
    let bestD = Infinity;
    CAMPUS_CITIES.forEach((c) => {
      const d = haversine(lat, lng, c[1], c[2]);
      if (d < bestD) { bestD = d; best = c; }
    });
    if (!best) return '';
    const name = best[0];
    const city = /市$/.test(name) ? name
      : (name === '香港' || name === '澳门') ? name + '特别行政区'
      : name + '市';
    let dist = '';
    let distD = Infinity;
    (best[3] || []).forEach((d) => {
      const x = haversine(lat, lng, d[1], d[2]);
      if (x < distD) { distD = x; dist = d[0]; }
    });
    // 离城市太远（>150km）时只显示城市，避免硬凑区县
    if (!dist || distD > 150) dist = '';
    return city + dist + '校区';
  }

  function applyCampus(name) {
    if (!name) return;
    state.meta.campus = name;
    if (state.profile) state.profile.campus = name;
    if (state.user) state.user.campus = name;
    const top = $('#topbar-campus');
    const side = $('#sidebar-campus');
    if (top) top.textContent = name;
    if (side) side.textContent = name;
    document.querySelectorAll('[data-campus]').forEach((el) => { el.textContent = name; });
  }

  // 实时定位：取浏览器定位换算最近城市；被拒绝或超时就保留默认校区
  function locateCampus() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const name = campusOf(pos.coords.latitude, pos.coords.longitude);
      applyCampus(name);
    }, () => { /* 用户拒绝定位时静默保留默认校区 */ }, { timeout: 6000, maximumAge: 600000 });
  }

  // PC 端「按住页面上下拖动」也能滚动：鼠标拖动超过 8px 才算拖动，并吞掉这次误触的点击
  function enableDragScroll() {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;
    let down = false;
    let lastY = 0;
    let moved = 0;
    let blockClick = false;
    const noDrag = (el) => !!(el && el.closest && el.closest('input, textarea, select, [contenteditable="true"], .no-drag'));

    document.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || noDrag(e.target)) return;
      down = true;
      moved = 0;
      lastY = e.clientY;
    });

    document.addEventListener('mousemove', (e) => {
      if (!down) return;
      const dy = e.clientY - lastY;
      lastY = e.clientY;
      moved += Math.abs(dy);
      if (moved <= 8) return;
      window.scrollBy(0, -dy);
      blockClick = true;
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'grabbing';
    });

    document.addEventListener('mouseup', () => {
      if (!down) return;
      down = false;
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      if (blockClick) setTimeout(() => { blockClick = false; }, 120);
    });

    document.addEventListener('click', (e) => {
      if (!blockClick) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);
  }

  function buildChrome() {
    const guest = !state.user;
    // 游客只保留「首页 / 通知」两个公开板块，山大帮与我的属于个人区，登录后才出现
    let tabs = state.meta.tabs || [];
    if (guest) {
      // 山大帮属个人协作区，访客不显示；「我的」保留为登录入口
      tabs = tabs.filter((t) => t.key === 'home' || t.key === 'notice' || t.key === 'mine')
        .map((t) => (t.key === 'mine' ? { key: t.key, name: '登录', icon: t.icon, path: '#/login' } : t));
    }
    const quicks = visibleQuicks();

    const tabbar = $('#tabbar');
    tabbar.innerHTML = tabs.map((t) =>
      '<a class="tab" href="' + t.path + '" data-tab="' + t.key + '">' +
      '<img src="' + t.icon + '" alt="">' +
      '<span>' + esc(t.name) + '</span>' +
      '</a>').join('');

    const sidebarNav = $('#sidebar-nav');
    sidebarNav.innerHTML = tabs.map((t) =>
      '<a href="' + t.path + '" data-tab="' + t.key + '">' +
      '<img src="' + t.icon + '" alt=""><span>' + esc(t.name) + '</span></a>').join('');

    $('#sidebar-services').innerHTML = quicks.map((q) =>
      '<a href="' + q.path + '"><img src="' + q.icon + '" alt=""><span>' + esc(q.name) + '</span></a>').join('');

    const p = state.profile || {};
    const u = state.user || {};
    // 左下角：姓名 + 职务（没有职务时显示部门/班级 + 角色），随登录账号切换而更新
    const sub = u.position || p.position || u.org || p.org || p.className || '';
    const userCard = $('#sidebar-user');
    if (userCard) {
      userCard.classList.toggle('is-guest', !state.user);
      userCard.setAttribute('href', state.user ? '#/mine' : '#/login');
    }
    userCard.innerHTML = !state.user
      ? '<img src="assets/icons/mine.png" alt="">' +
        '<span><span class="n">未登录</span><span class="m">点击登录</span></span>'
      : '<img src="' + esc(p.avatar || 'assets/icons/mine.png') + '" alt="">' +
        '<span><span class="n">' + esc(u.name || p.name || userLabel(state.user)) + '</span>' +
        '<span class="m">' + esc(sub) + '</span></span>';

    $('#topbar-campus').textContent = state.meta.campus || '韶关校区';
    $('#sidebar-campus').textContent = state.meta.campus || '韶关校区';

    // 顶栏不再放重复入口（学生事务 / 后台管理都已在常用服务里），避免同名按钮出现两个
    const topRight = $('#topbar-right');
    if (topRight) topRight.innerHTML = '';
  }

  function setActive(tab) {
    $$('[data-tab]').forEach((el) => {
      const on = !!tab && el.dataset.tab === tab;
      el.classList.toggle('on', on);
      el.classList.toggle('is-active', on);
    });
  }

  function parseHash() {
    const raw = (location.hash || '').replace(/^#/, '');
    const parts = raw.split('/').filter(Boolean);
    let name = parts[0] || 'home';
    let params = {};

    if (name === 'notice' && parts[1]) {
      params.id = parts[1];
      name = 'noticeDetail';
    } else if (name === 'colleges' && parts[1]) {
      params.name = decodeURIComponent(parts[1]);
      name = 'collegeDetail';
    } else if (name === 'book' && parts[1]) {
      params.id = parts[1];
      name = 'bookDetail';
    } else if (name === 'job' && parts[1]) {
      params.id = parts[1];
      name = 'jobDetail';
    } else if (name === 'jobCompany' && parts[1]) {
      params.name = parts[1];
    } else if (name === 'clubs' && parts[1]) {
      params.id = parts[1];
      name = 'clubDetail';
    } else if (name === 'chat' && parts[1]) {
      params.withId = parts[1];
      params.withUser = decodeURIComponent(parts[2] || '');
    } else if (name === 'checkinTask' && parts[1]) {
      params.id = parts[1];
    } else if (name === 'evaluate' && parts[1]) {
      params.id = parts[1];
    } else if (name === 'onlineCourseWatch' && parts[1]) {
      params.id = parts[1];
      if (parts[2] !== undefined) params.ch = Number(parts[2]);
    } else if (name === 'onlineLive' && parts[1]) {
      params.id = parts[1];
    }
    if (!ROUTES[name]) name = 'home';
    return { name: name, params: params };
  }

  async function render() {
    const route = parseHash();
    const def = ROUTES[route.name];
    const page = window.Pages[def.page];

    // PC 后台进入后隐藏主侧栏，退出后台滑回；所有角色生效
    $('#shell').classList.toggle('sidebar-hidden', def.page === 'admin' || def.page === 'finance' || def.page === 'teaching');

    if (!page) {
      $('#view').innerHTML = '<p class="empty">页面加载中…（未注册页面 ' + esc(def.page) + '）</p>';
      return;
    }

    // 未登录：公开门户页（首页/通知/二级学院）可浏览，其他功能页先去登录，登录后自动回到该功能
    if (!state.user && route.name !== 'login' && !GUEST_ROUTES[route.name]) {
      state.loginNext = '#/' + route.name;
      location.replace('#/login');
      return;
    }

    // 权限校验：角色不符或没有对应模块权限时不进入页面
    const role = currentRole();
    const roleBlocked = !!def.roles && def.roles.indexOf(role) < 0;
    const permBlocked = !!def.perm && !can(def.perm) && !(def.perm === 'admin' && canAdmin());
    if (roleBlocked || permBlocked) {
      const shell0 = $('#shell');
      shell0.classList.toggle('has-back', true);
      shell0.classList.toggle('can-back', state.history.length > 1 || !!page.back);
      $('#topbar-title').textContent = page.title || '无访问权限';
      setActive('');
      $('#view').innerHTML = '<div class="deny">' +
        icon('security', 'deny-ico') +
        '<h2>当前账号无权访问</h2>' +
        '<p>「' + esc(page.title || '该页面') + '」只对相应岗位开放。当前账号：' +
        esc((state.user && state.user.name) || '') + ' · ' + esc(role) +
        '，可使用的模块：' + esc(def.roles ? def.roles.join(' / ') : permText()) + '。</p>' +
        '<p><button class="btn btn-sm" type="button" onclick="App.go(\'#/home\')">返回首页</button></p>' +
        '</div>';
      return;
    }

    if (state.user && route.name === 'login') {
      location.replace('#/home');
      return;
    }

    // 记录内部导航栈，供返回箭头使用
    const currentPath = (location.hash || '#/home').replace(/^#/, '');
    if (state.history[state.history.length - 1] !== currentPath) {
      state.history.push(currentPath);
      if (state.history.length > 40) {
        state.history.shift();
      }
    }

    // 执行上一页的清理逻辑
    state.leaveHooks.forEach((fn) => {
      try { fn(); } catch (e) { /* ignore */ }
    });
    state.leaveHooks = [];

    const shell = $('#shell');
    shell.classList.toggle('bare', !!def.bare);
    // 返回箭头：板块首页（底部四个 tab）不显示；其它页面在有上一页或声明父级时显示
    const isTabRoot = !!def.tab && page.back !== true;
    const showBack = !def.bare && !isTabRoot && (state.history.length > 1 || !!page.back);
    shell.classList.toggle('has-back', showBack);
    shell.classList.toggle('can-back', showBack);

    const title = page.title || state.meta.appName || '山河校园';
    // 浏览器标签页固定显示品牌名，不随页面变化
    document.title = state.meta.appName || '山河校园';
    $('#topbar-title').textContent = title;
    setActive(def.tab || '');

    const view = $('#view');
    view.dataset.page = def.page;

    try {
      const html = await page.render(route.params);
      view.innerHTML = html;
      // 轻微进场动效：每次切换页面重新触发
      view.classList.remove('enter');
      void view.offsetWidth;
      view.classList.add('enter');
      window.scrollTo({ top: 0, behavior: 'auto' });
      if (page.mounted) page.mounted(route.params);
    } catch (err) {
      view.innerHTML = '<div class="empty">' +
        '<p>' + esc(err.message || '页面加载失败') + '</p>' +
        '<p style="margin-top:12px"><button class="btn btn-sm" type="button" onclick="App.refresh()">重新加载</button></p>' +
        '</div>';
    }
  }

  const App = {
    state: state,
    can: can,
    canAdmin: canAdmin,
    perms: perms,
    quicks: visibleQuicks,
    onLeave(fn) { state.leaveHooks.push(fn); },
    refresh() { render(); },
    go(path) {
      if (location.hash === path) {
        render();
      } else {
        location.hash = path;
      }
    },
    login(result) {
      // result 既支持 { user, token, csrfToken }，也兼容直接传 user
      const user = result && result.user ? result.user : result;
      const merged = Object.assign({}, user);
      if (result && result.token) merged.token = result.token;
      if (result && result.csrfToken) merged.csrfToken = result.csrfToken;
      state.user = merged;
      sessionStorage.setItem('sh_user', JSON.stringify(merged));
      buildChrome();
      // 游客点功能被拦到登录页的，登录后直接回到刚才那个功能
      const next = state.loginNext;
      state.loginNext = '';
      location.hash = next || '#/home';
    },
    logout() {
      Api.post('/auth/logout', {}).catch(() => {});
      state.user = null;
      state.profile = {};
      sessionStorage.removeItem('sh_user');
      Api.invalidate();
      state.loginNext = '';
      buildChrome();
      location.hash = '#/home';
    },
    // 资料改动后同步姓名等字段到会话用户、侧栏与所有显示姓名的位置
    setProfile(profile) {
      state.profile = profile || {};
      if (state.user) {
        if (state.profile.name) state.user.name = state.profile.name;
        if (state.profile.role) state.user.role = state.profile.role;
        if (state.profile.perms) state.user.perms = state.profile.perms;
        if (state.profile.account) state.user.account = state.profile.account;
        sessionStorage.setItem('sh_user', JSON.stringify(state.user));
      }
      buildChrome();
    },

    /**
     * 生成并下载指定后台系统的 Excel 台账。
     * keyword 用于在该后台系统的文件名中匹配，例如「财务」「跑腿」「管理处」。
     */
    async exportLedger(keyword) {
      try {
        const res = await Api.post('/exports', {});
        const files = (res && res.files) || [];
        const hit = files.filter((f) => f.file.indexOf(keyword) >= 0)[0] || files[0];
        if (!hit) {
          toast('台账生成失败，请稍后重试');
          return null;
        }
        window.open(hit.url, '_blank');
        toast('已生成「' + hit.file + '」，保存后可用 Excel / WPS 打开');
        return hit;
      } catch (e) {
        toast('台账生成失败：' + e.message);
        return null;
      }
    },
    // 返回上一页：优先走内部导航栈，栈空则回到所在板块或首页
    back() {
      const cur = (location.hash || '#/home').replace(/^#/, '');
      while (state.history.length && state.history[state.history.length - 1] === cur) {
        state.history.pop();
      }
      const prev = state.history[state.history.length - 1];
      if (prev && prev !== cur) {
        location.replace('#' + prev);
        return;
      }
      const def = ROUTES[parseHash().name] || {};
      const page = window.Pages[def.page] || {};
      const target = page.parent || (def.tab && def.tab !== 'home' ? '/' + def.tab : '/home');
      if ('#' + target === location.hash) {
        render();
      } else {
        location.replace('#' + target);
      }
    },
    async boot() {
      detectPlatform();

      try {
        // 身份一律以服务端会话为准：刷新后即使本地缓存被清掉，也不会出现「页面显示未登录、接口却带登录态」的错位
        try {
          const session = await Api.get('/auth/session', false);
          // 关键：把本标签页自己的 token / csrf 一起存进 sh_user，
          // 之后所有请求都用 Bearer 令牌，绝不回落到浏览器共享的 Cookie，
          // 避免同一浏览器里教师登录后，学生端一刷新就“变成教师”。
          state.user = session && session.user ? Object.assign({}, session.user, {
            token: session.token || (session.user && session.user.token) || '',
            csrfToken: session.csrfToken || (session.user && session.user.csrfToken) || ''
          }) : null;
          if (state.user) sessionStorage.setItem('sh_user', JSON.stringify(state.user));
          else sessionStorage.removeItem('sh_user');
        } catch (e) {
          state.user = null;
          sessionStorage.removeItem('sh_user');
        }

        const [meta, home] = await Promise.all([Api.get('/meta'), Api.get('/home')]);
        state.meta = meta || {};
        state.home = home || {};
        state.profile = state.user ? (await Api.get('/profile')) : {};

        // 自动登录只允许本机预览使用，外网访问必须走正式登录，避免开放后门。
        const preview = new URLSearchParams(location.search);
        const localHost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
        if (preview.has('switch') && preview.get('account')) {
          sessionStorage.removeItem('sh_user');
          state.user = null;
          state.profile = {};
        }
        if (!state.user && localHost && preview.has('autologin')) {
          const account = preview.get('account') || '2040101009';
          try {
            const result = await Api.post('/auth/login', { account, password: '123456' });
            state.user = Object.assign({}, result.user, { token: result.token, csrfToken: result.csrfToken });
            state.profile = await Api.get('/profile');
            sessionStorage.setItem('sh_user', JSON.stringify(state.user));
          } catch (e) {
            state.user = null;
          }
        }
        if (state.user && !state.user.perms) {
          state.user.perms = state.profile.perms || ['errands'];
          state.user.role = state.user.role || state.profile.role || '学生';
          sessionStorage.setItem('sh_user', JSON.stringify(state.user));
        }

        buildChrome();
        locateCampus();
        enableDragScroll();
        const backBtn = $('#back-btn');
        if (backBtn) {
          backBtn.addEventListener('click', () => App.back());
        }

        // 未登录不再强制跳登录页：先以游客身份浏览首页与通知，点功能时再引导登录
        if (!state.user && !location.hash) location.replace('#/home');

        window.addEventListener('hashchange', render);
        window.addEventListener('resize', debounce(() => {
          document.documentElement.classList.toggle('is-desktop', window.innerWidth >= 960);
        }, 200));

        await render();

        const boot = $('#boot');
        $('#shell').hidden = false;
        boot.classList.add('is-hide');
        setTimeout(() => boot.remove(), 400);
      } catch (err) {
        const boot = $('#boot');
        if (boot) {
          boot.dataset.err = (err && (err.stack || err.message)) || String(err);
        }
        boot.innerHTML = '<div class="boot-logo"><img src="assets/logo.png" alt=""></div>' +
          '<p class="boot-text">无法连接本地服务</p>' +
          '<p class="boot-text" style="max-width:320px;text-align:center;line-height:1.7">' +
          esc(err.message) + '<br>请先运行 run.bat 启动 Java 服务，再访问 http://localhost:8080</p>';
      }
    }
  };

  window.App = App;
  document.addEventListener('DOMContentLoaded', App.boot);
})();
