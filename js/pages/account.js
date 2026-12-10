/* 我的子页面：加入的社团 / 班级名单 / 学籍信息 / 账号安全 / 人脸采集 / 设置 */
(function () {
  window.Pages = window.Pages || {};

  /* ------------------------------------------------------------------ 加入的社团 */
  window.Pages.clubs = {
    title: '社团',
    back: true,
    async render() {
      const clubs = await Api.get('/clubs');
      const joined = clubs.filter((c) => c.joined).length;
      let filter = '全部';
      const cats = ['全部'].concat(clubs.map((c) => c.category).filter((v, i, a) => v && a.indexOf(v) === i));

      const chips = cats.map((c) =>
        '<button class="chip' + (c === filter ? ' on' : '') + '" type="button" data-cat="' + esc(c) + '">' + esc(c) + '</button>').join('');

      const items = clubs.map((c) =>
        '<article class="club-item" data-cat="' + esc(c.category || '') + '" data-joined="' + (c.joined ? '1' : '0') + '">' +
        '  <img src="' + esc(c.image) + '" alt="' + esc(c.name) + '" loading="lazy">' +
        '  <div style="min-width:0;flex:1">' +
        '    <div class="head"><h3>' + esc(c.name) + '</h3><span class="schedule">' + esc(c.schedule) + '</span></div>' +
        '    <p>' + esc(c.desc) + '</p>' +
        '    <div class="club-foot">' +
        '      <span class="tiny muted">' + esc(c.owner) + ' · ' + esc(c.category || '综合') + ' · ' + esc(c.members) + ' 名成员</span>' +
        '      <button class="btn btn-sm ' + (c.joined ? 'btn-gray' : '') + '" type="button" ' +
        '        data-club="' + esc(c.id) + '" data-act="' + (c.joined ? 'leave' : 'join') + '">' +
        (c.joined ? '已加入 · 退出' : '加入社团') + '</button>' +
        '    </div>' +
        '  </div>' +
        '</article>').join('');

      return '' +
        '<div class="club-head">' +
        '  <p class="small muted">已加入 <b>' + joined + '</b> 个社团 · 共 ' + clubs.length + ' 个</p>' +
        '  <a class="small" href="#/admin">社团数据统计 ›</a>' +
        '</div>' +
        '<div class="chips" id="club-chips">' + chips + '</div>' +
        '<div class="club-list" id="club-list">' + items + '</div>' +
        '<p class="empty" id="club-empty" hidden>这个分类下还没有社团</p>';
    },

    mounted() {
      const list = $('#club-list');
      const empty = $('#club-empty');
      const apply = (cat) => {
        let shown = 0;
        $$('.club-item', list).forEach((el) => {
          const ok = cat === '全部' || el.dataset.cat === cat;
          el.hidden = !ok;
          if (ok) shown++;
        });
        if (empty) empty.hidden = shown > 0;
      };

      $$('#club-chips .chip').forEach((chip) => chip.addEventListener('click', () => {
        $$('#club-chips .chip').forEach((c) => c.classList.toggle('on', c === chip));
        apply(chip.dataset.cat);
      }));

      $$('[data-club]', list).forEach((btn) => btn.addEventListener('click', async () => {
        const join = btn.dataset.act === 'join';
        btn.disabled = true;
        try {
          await Api.post('/clubs/' + btn.dataset.club + '/' + btn.dataset.act, {});
          toast(join ? '已加入，欢迎参加社团活动' : '已退出该社团');
          App.refresh();
        } catch (err) {
          toast(err.message);
          btn.disabled = false;
        }
      }));
    }
  };

  /* ------------------------------------------------------------------ 班级名单 */
  window.Pages.classmates = {
    title: '所在班级名单',
    back: true,
    async render() {
      const data = await Api.get('/classmates');
      const members = (data.members || []).map((m) =>
        '<div class="mate">' +
        '  <img src="' + esc(m.avatar) + '" alt="">' +
        '  <span class="name">' + esc(m.name) + (m.role ? '<span class="role">' + esc(m.role) + '</span>' : '') + '</span>' +
        '  <button class="btn btn-sm right" type="button" data-chat-id="' + esc(m.id) + '" data-chat-name="' + esc(m.name) + '">私聊</button>' +
        '</div>').join('');

      return '' +
        '<div class="section"><h2>' + esc(data.className) + '</h2>' +
        '<span class="small muted">' + esc(data.college) + ' · 辅导员 ' + esc(data.advisor) + '</span></div>' +
        '<div class="mate-list" style="padding:6px 12px 16px">' + members + '</div>';
    },

    mounted() {
      $$('[data-chat-id]').forEach((b) => b.addEventListener('click', () => {
        App.go('#/chat/' + encodeURIComponent(b.dataset.chatId) + '/' + encodeURIComponent(b.dataset.chatName));
      }));
    }
  };

  /* ------------------------------------------------------------------ 学籍信息 */
  window.Pages.student = {
    title: '学籍基本信息',
    back: true,
    async render() {
      const p = await Api.get('/profile');
      const rows = [
        ['名字', p.name, '性别', p.gender],
        ['出生日期', p.birthday, '民族', p.nation],
        ['证件号', p.idCard, '二级学院', p.college],
        ['层次', p.level, '专业', p.major],
        ['学制', p.period, '班级', p.className],
        ['学号', p.studentNo, '入学日期', p.enrollDate],
        ['预计毕业', p.graduateDate, '校区', p.campus]
      ];
      const table = rows.map((r) =>
        '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td><th>' + esc(r[2]) + '</th><td>' + esc(r[3]) + '</td></tr>').join('');

      return '' +
        '<div class="photo-row">' +
        '  <div class="photo-box"><div class="box">照片未上传</div><p>录取时照片</p></div>' +
        '  <div class="photo-box"><div class="box">照片未上传</div><p>学历照片</p></div>' +
        '</div>' +
        '<table class="info-table">' + table + '</table>';
    }
  };

  /* ------------------------------------------------------------------ 账号安全 */
  window.Pages.security = {
    title: '账号安全',
    back: true,
    async render() {
      const data = await Api.get('/security');
      const rows = data.items.map((i) =>
        '<div class="row">' +
        '  <span class="label">' + esc(i.label) + '</span>' +
        '  <span class="value">' + esc(i.value) + '</span>' +
        '  <a class="small" href="javascript:;" data-sec="' + esc(i.label) + '" style="margin-left:12px;color:#169BD5">' + esc(i.action) + ' ›</a>' +
        '</div>').join('');

      return '<div class="rows" style="padding-top:12px">' + rows + '</div>' +
        '<p class="small muted center" style="padding:18px">账号安全等级：高 · 已开启登录保护</p>';
    },

    mounted() {
      $$('[data-sec]').forEach((a) => a.addEventListener('click', () => toast(a.dataset.sec + '：演示环境不修改真实账号')));
    }
  };

  /* ------------------------------------------------------------------ 人脸采集 */
  window.Pages.face = {
    title: '人脸采集',
    back: true,
    async render() {
      const data = await Api.get('/face');
      const records = (data.records || []).map((r) =>
        '<tr><td>' + esc(r.date) + '</td><td>' + esc(r.out || '') + '</td><td>' + esc(r.in || '') + '</td></tr>').join('');

      const blanks = Array.from({ length: Math.max(0, 7 - (data.records || []).length) })
        .map(() => '<tr><td>&nbsp;</td><td></td><td></td></tr>').join('');

      return '' +
        '<div class="face-wrap">' +
        '  <div class="face-circle" id="face-circle" role="button" tabindex="0">' + icon('face') + '</div>' +
        '  <p class="face-hint">点击上方录入人脸</p>' +
        '</div>' +
        '<div class="section"><h2>出入记录</h2></div>' +
        '<table class="face-table">' +
        '  <thead><tr><th>出入时间</th><th>出去</th><th>进来</th></tr></thead>' +
        '  <tbody>' + records + blanks + '</tbody>' +
        '</table>';
    },

    mounted() {
      const circle = $('#face-circle');
      const enroll = async () => {
        const ok = await dialog({ title: '录入人脸', message: '演示环境将模拟一次人脸采集，并把记录写入出入记录。', confirm: '开始采集' });
        if (!ok) return;
        try {
          await Api.post('/face/enroll');
          toast('人脸录入成功');
          App.refresh();
        } catch (e) {
          toast(e.message);
        }
      };
      circle.addEventListener('click', enroll);
      circle.addEventListener('keydown', (e) => { if (e.key === 'Enter') enroll(); });
    }
  };

  /* ------------------------------------------------------------------ 设置 */
  window.Pages.settings = {
    title: '设置',
    back: true,
    async render() {
      const s = await Api.get('/settings');
      return '' +
        '<div class="rows" style="padding-top:12px">' +
        '  <div class="row"><span class="label">开通订阅</span>' +
        '    <button class="switch' + (s.subscribe ? ' on' : '') + ' right" type="button" data-switch="subscribe" aria-label="开通订阅"></button></div>' +
        '  <div class="row"><span class="label">私聊订阅</span>' +
        '    <button class="switch' + (s.privateSubscribe ? ' on' : '') + ' right" type="button" data-switch="privateSubscribe" aria-label="私聊订阅"></button></div>' +
        '  <a class="row" href="#/feedback"><span class="label">意见反馈</span>' +
        '    <span class="value">去反馈</span><span class="chev">›</span></a>' +
        '  <a class="row" href="#/admin"><span class="label">后台管理</span>' +
        '    <span class="value">数据统计</span><span class="chev">›</span></a>' +
        '  <a class="row" href="javascript:;" id="about"><span class="label">关于我们</span>' +
        '    <span class="value">v' + esc(s.version) + '</span><span class="chev">›</span></a>' +
        '  <a class="row" href="javascript:;" id="logout"><span class="label">退出登录</span><span class="chev">›</span></a>' +
        '</div>' +
        '<p class="small muted center" style="padding-top:26px">' + esc(s.icp) + '</p>' +
        '<p class="tiny muted center" style="padding-top:6px">山河校园 · ' + esc(s.version) + '</p>';
    },

    mounted() {
      $$('.switch').forEach((sw) => sw.addEventListener('click', async () => {
        const key = sw.dataset.switch;
        const next = !sw.classList.contains('on');
        sw.classList.toggle('on', next);
        try {
          await Api.post('/settings', { [key]: next });
          toast(next ? '已开启' : '已关闭');
        } catch (e) {
          sw.classList.toggle('on', !next);
          toast(e.message);
        }
      }));

      $('#about').addEventListener('click', async () => {
        const s = await Api.get('/settings');
        await dialog({ title: '关于山河校园', message: s.about, confirm: '知道了', single: true });
      });

      $('#logout').addEventListener('click', async () => {
        const ok = await dialog({ title: '退出登录', message: '退出后需要重新登录才能查看个人信息。', confirm: '退出' });
        if (ok) {
          App.logout();
        }
      });
    }
  };
/* ------------------------------------------------------------------ 个人资料编辑 */
  window.Pages.profileEdit = {
    title: '编辑资料',
    back: true,
    parent: '/mine',
    async render() {
      const p = await Api.get('/profile');
      const field = (label, key, opts) => {
        const o = opts || {};
        return '<div class="field">' +
          '<label for="pf-' + key + '">' + esc(label) + '</label>' +
          (o.select
            ? '<select class="input" id="pf-' + key + '">' + o.select.map((v) =>
                '<option value="' + esc(v) + '"' + (String(p[key] || '') === v ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select>'
            : '<input class="input" id="pf-' + key + '" value="' + esc(p[key] || '') + '"' +
              (o.readonly ? ' readonly' : '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + '>') +
          '</div>';
      };

      return '' +
        '<form class="edit-form" id="profile-form" autocomplete="off">' +
        '  <div class="avatar-row">' +
        '    <img src="' + esc(p.avatar) + '" alt="">' +
        '    <div><p class="small muted">头像由教务系统同步</p><p class="tiny muted">学号 ' + esc(p.studentNo) + ' · 不可修改</p></div>' +
        '  </div>' +
        field('姓名', 'name', { placeholder: '请输入姓名' }) +
        '<div class="field-row">' +
        field('性别', 'gender', { select: ['男', '女'] }) +
        field('民族', 'nation', { select: ['汉族', '壮族', '回族', '满族', '苗族', '维吾尔族'] }) +
        '</div>' +
        field('手机号', 'phone', { placeholder: '11 位手机号' }) +
        field('邮箱', 'email', { placeholder: 'name@shanhe.edu.cn' }) +
        '<div class="field-row">' +
        field('班级', 'className', {}) +
        field('宿舍', 'dorm', { placeholder: '例如 3栋709' }) +
        '</div>' +
        field('专业', 'major', {}) +
        field('所在学院', 'college', {}) +
        field('个性签名', 'signature', { placeholder: '一句话介绍自己' }) +
        '  <div class="form-actions">' +
        '    <button class="btn btn-gray" type="button" id="pf-cancel">取消</button>' +
        '    <button class="btn" type="submit">保存修改</button>' +
        '  </div>' +
        '  <p class="tiny muted" style="padding:0 16px 20px;line-height:1.7">姓名、班级、专业等改动只保存在本地演示数据（data/profile.json）中，不会回写教务系统。</p>' +
        '</form>';
    },

    mounted() {
      const form = $('#profile-form');
      if (!form) return;
      $('#pf-cancel').addEventListener('click', () => App.back());
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const keys = ['name', 'gender', 'nation', 'phone', 'email', 'className', 'dorm', 'major', 'college', 'signature'];
        const body = {};
        keys.forEach((k) => {
          const el = $('#pf-' + k);
          if (el) body[k] = el.value.trim();
        });
        if (!body.name) { toast('姓名不能为空'); return; }
        if (body.phone && !/^1\d{10}$/.test(body.phone) && !/^\d{3}\*{4}\d{4}$/.test(body.phone)) {
          toast('手机号格式不正确');
          return;
        }
        const btn = form.querySelector('button[type="submit"]');
        btn.disabled = true;
        btn.textContent = '保存中…';
        try {
          const saved = await Api.post('/profile', body);
          App.setProfile(saved);
          toast('资料已保存');
          App.back();
        } catch (err) {
          toast(err.message);
        } finally {
          btn.disabled = false;
          btn.textContent = '保存修改';
        }
      });
    }
  };

  /* ------------------------------------------------------------------ 意见反馈 */
  const FB_TYPES = ['功能建议', '使用问题', '界面体验', '其他'];

  window.Pages.feedback = {
    title: '意见反馈',
    back: true,
    parent: '/mine',
    async render() {
      const list = await Api.get('/feedback');
      const mine = list.slice(0, 6);
      const rows = mine.length
        ? mine.map((f) =>
          '<article class="fb-item">' +
          '  <div class="fb-top"><span class="fb-type">' + esc(f.type) + '</span>' +
          '    <span class="fb-status ' + (String(f.status).indexOf('待') === 0 ? 'wait' : 'done') + '">' + esc(f.status) + '</span></div>' +
          '  <p class="fb-content">' + esc(f.content) + '</p>' +
          '  <p class="tiny muted">' + esc(f.time) + (f.page ? ' · 来自 ' + esc(f.page) : '') + '</p>' +
          (f.reply ? '<div class="fb-reply"><b>回复：</b>' + esc(f.reply) + '</div>' : '') +
          '</article>').join('')
        : '<p class="empty">还没有反馈记录</p>';

      return '' +
        '<form class="fb-form" id="fb-form">' +
        '  <div class="field">' +
        '    <label for="fb-type">反馈类型</label>' +
        '    <select class="input" id="fb-type">' + FB_TYPES.map((t) => '<option>' + t + '</option>').join('') + '</select>' +
        '  </div>' +
        '  <div class="field">' +
        '    <label>使用体验打分</label>' +
        '    <div class="stars" id="fb-stars">' +
        [1, 2, 3, 4, 5].map((i) => '<button type="button" data-star="' + i + '" aria-label="' + i + ' 分">★</button>').join('') +
        '    </div>' +
        '  </div>' +
        '  <div class="field">' +
        '    <label for="fb-content">反馈内容</label>' +
        '    <textarea class="textarea" id="fb-content" placeholder="描述你遇到的问题或希望增加的功能，越具体越好"></textarea>' +
        '  </div>' +
        '  <div class="field">' +
        '    <label for="fb-contact">联系方式（选填）</label>' +
        '    <input class="input" id="fb-contact" placeholder="手机号或邮箱，便于回复" value="">' +
        '  </div>' +
        '  <div class="form-actions">' +
        '    <button class="btn" type="submit">提交反馈</button>' +
        '  </div>' +
        '</form>' +
        '<div class="section"><h2>我的反馈</h2><span class="small muted">共 ' + list.length + ' 条</span></div>' +
        '<div class="fb-list">' + rows + '</div>';
    },

    mounted() {
      let rating = 5;
      const stars = $$('#fb-stars button');
      const paint = () => stars.forEach((s) => s.classList.toggle('on', Number(s.dataset.star) <= rating));
      stars.forEach((s) => s.addEventListener('click', () => { rating = Number(s.dataset.star); paint(); }));
      paint();

      const form = $('#fb-form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const content = $('#fb-content').value.trim();
        if (content.length < 5) { toast('请至少填写 5 个字的反馈内容'); return; }
        const btn = form.querySelector('button[type="submit"]');
        btn.disabled = true;
        try {
          await Api.post('/feedback', {
            type: $('#fb-type').value,
            rating: rating,
            content: content,
            contact: $('#fb-contact').value.trim() || '未留联系方式',
            page: '意见反馈页'
          });
          toast('反馈已提交，后台会尽快处理');
          App.refresh();
        } catch (err) {
          toast(err.message);
        } finally {
          btn.disabled = false;
        }
      });
    }
  };
  /* ------------------------------------------------------------------ 社团详情 */
  window.Pages.clubDetail = {
    title: '社团详情',
    back: true,
    parent: '/clubs',
    async render(params) {
      let c;
      try { c = await Api.get('/clubs/' + params.id); }
      catch (e) { return '<p class="empty">社团不存在或已下线</p>'; }
      const members = c.membersList || [];
      const activities = c.activities || [];
      const memberRows = members.map((m) =>
        '<div class="mate"><img src="assets/icons/mine.png" alt=""><span class="name">' + esc(m.name) +
        '<span class="role">' + esc(m.role) + '</span></span></div>').join('');
      const actRows = activities.map((a) =>
        '<article class="approval"><div class="top"><h3>' + esc(a.title) + '</h3><span class="status wait">' + esc(a.time) + '</span></div>' +
        '<p>' + esc(a.desc) + '</p></article>').join('');
      return '' +
        '<section class="card-visual" style="margin:12px"><p class="brand">' + esc(c.name) + '</p>' +
        '<p class="holder">' + esc(c.schedule) + ' · ' + esc(c.category || '综合') + '</p></section>' +
        '<div class="section"><h2>社团介绍</h2><p class="small" style="line-height:1.85">' + esc(c.desc) + '</p></div>' +
        '<div class="section"><h2>成员名单</h2><span class="small muted">共 ' + (c.members || members.length) + ' 人</span></div>' +
        '<div class="mate-list" style="padding:6px 12px">' + (memberRows || '<p class="empty">暂无成员信息</p>') + '</div>' +
        '<div class="section"><h2>主要活动与每周时间</h2></div>' +
        (actRows || '<p class="empty">暂无活动安排</p>');
    }
  };

  /* ------------------------------------------------------------------ 私聊会话 */
  window.Pages.chat = {
    title: '私聊',
    back: true,
    async render(params) {
      const withId = params.withId;
      const withUser = params.withUser || '同学';
      let thread = null;
      try { thread = await Api.get('/messages/' + encodeURIComponent(withId)); } catch (e) { thread = null; }
      const msgs = (thread && thread.messages) || [];
      const bubbles = msgs.map((m) =>
        '<div class="chat-b ' + (m.from === 'me' ? 'me' : 'them') + '">' +
        '<div class="chat-bubble">' + esc(m.text) + '</div><div class="chat-time">' + esc(m.time || '') + '</div></div>').join('');
      return '' +
        '<div class="chat-wrap" id="chat-wrap" data-with="' + esc(withId) + '" data-user="' + esc(withUser) + '">' +
        '<div class="chat-list" id="chat-list">' + (bubbles || '<p class="empty">还没有聊天记录，发一条消息吧</p>') + '</div>' +
        '<form class="chat-input" id="chat-form" autocomplete="off">' +
        '<input class="input" id="chat-text" placeholder="输入消息…" autocomplete="off">' +
        '<button class="btn" type="submit">发送</button></form></div>';
    },
    mounted(params) {
      const wrap = $('#chat-wrap');
      const list = $('#chat-list');
      const form = $('#chat-form');
      const input = $('#chat-text');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        input.value = '';
        try {
          await Api.post('/messages/' + encodeURIComponent(params.withId), { text, withUser: params.withUser || '' });
          App.refresh();
        } catch (err) { toast(err.message); }
      });
      if (list) list.scrollTop = list.scrollHeight;
    }
  };
})();