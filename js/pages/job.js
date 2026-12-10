/* 招聘模块：职位列表 / 企业详情 / 我的简历 / 简历编辑 / 我的申请 */
(function () {
  window.Pages = window.Pages || {};

  const SALARY_CHIPS = ['3K以下', '3-5K', '5-8K', '8-10K', '10-15K', '15K以上'];
  const SALARY_RANGE = {
    '3K以下': [0, 3000],
    '3-5K': [3000, 5000],
    '5-8K': [5000, 8000],
    '8-10K': [8000, 10000],
    '10-15K': [10000, 15000],
    '15K以上': [15000, 99999]
  };

  const filter = { city: '全部', salary: '全部', industry: '全部' };
  let keyword = '';

  function salaryHit(job) {
    if (filter.salary === '全部') return true;
    const r = SALARY_RANGE[filter.salary];
    if (!r) return true;
    const min = Number(job.salaryMin || 0);
    const max = Number(job.salaryMax || min);
    return max >= r[0] && min <= r[1];
  }

  function optionModal(title, options, current) {
    const body = '<div class="opt-list">' + options.map((o) =>
      '<button type="button" class="opt' + (o === current ? ' on' : '') + '" data-opt="' + esc(o) + '">' + esc(o) + '</button>').join('') + '</div>';
    return modal({
      title: title,
      body: body,
      actions: [{ label: '取消', value: null, ghost: true }],
      onMount(box, close) {
        // 点选项直接选中并关闭，之前没有这段绑定，导致弹层里怎么点都选不中
        $$('[data-opt]', box).forEach((btn) => {
          btn.addEventListener('click', () => {
            $$('[data-opt]', box).forEach((b) => b.classList.remove('on'));
            btn.classList.add('on');
            close(btn.dataset.opt);
          });
        });
      }
    });
  }

  /* ------------------------------------------------------------------ 职位列表 */
  window.Pages.job = {
    title: '招聘',
    back: true,
    async render() {
      const [jobs, apps] = await Promise.all([Api.get('/jobs'), Api.get('/applications')]);
      const industries = ['全部'].concat(jobs.map((j) => j.industry).filter((v, i, a) => v && a.indexOf(v) === i));
      const cities = ['全部'].concat(jobs.map((j) => j.city).filter((v, i, a) => v && a.indexOf(v) === i));

      const matched = jobs.filter((j) => {
        if (filter.city !== '全部' && j.city !== filter.city) return false;
        if (filter.industry !== '全部' && j.industry !== filter.industry) return false;
        if (!salaryHit(j)) return false;
        const kw = keyword.trim();
        if (kw && (j.company + j.title + j.desc + j.city).indexOf(kw) < 0) return false;
        return true;
      });

      const entries = [
        { name: '我的申请', icon: 'job', path: '#/applications', note: apps.length + ' 条' },
        { name: '我的简历', icon: 'profile', path: '#/resume', note: '可编辑' },
        { name: '线下招聘', icon: 'activity', path: 'javascript:;', note: '12·18 体育馆' },
        { name: '企业沟通', icon: 'help', path: 'javascript:;', note: '在线答疑' }
      ].map((e) => '<a href="' + e.path + '" data-entry="' + esc(e.name) + '">' + icon(e.icon) +
        '<span>' + esc(e.name) + '</span><span class="tiny muted">' + esc(e.note) + '</span></a>').join('');

      const list = matched.map((j) =>
        '<article class="job-item">' +
        '  <span class="job-logo" style="background:' + esc(j.color) + '">' + esc(j.short) + '</span>' +
        '  <div class="job-main">' +
        '    <h3><a href="#/job/' + esc(j.id) + '">' + esc(j.title) + '</a>' +
        '      <span class="salary">' + esc(j.salary) + '</span></h3>' +
        '    <p class="job-sub">' + esc(j.company) + ' · ' + esc(j.city) + esc(j.district ? ' ' + j.district : '') +
        (j.scale ? ' · ' + esc(j.scale) : '') + '</p>' +
        '    <p class="job-sub clamp2">' + esc(j.desc) + '</p>' +
        '    <div class="job-tags">' + (j.tags || []).map((t) => '<span>' + esc(t) + '</span>').join('') + '</div>' +
        '    <div class="job-ops">' +
        '      <button class="btn btn-sm" type="button" data-chat="' + esc(j.id) + '">立即沟通</button>' +
        '      <a class="btn btn-sm btn-ghost" href="#/job/' + esc(j.id) + '">企业详情</a>' +
        '    </div>' +
        '  </div>' +
        '</article>').join('');

      const filterBar = [
        { key: 'city', label: '地区', options: cities },
        { key: 'salary', label: '薪资', options: ['全部'].concat(SALARY_CHIPS) },
        { key: 'industry', label: '行业', options: industries }
      ].map((f) => '<button type="button" class="chip' + (filter[f.key] !== '全部' ? ' on' : '') +
        '" data-filter="' + f.key + '">' + esc(filter[f.key] === '全部' ? f.label : filter[f.key]) + ' ▾</button>').join('');

      return '' +
        '<div class="search-bar">' +
        '  <input class="search-input" id="job-kw" placeholder="搜索公司、职位、城市" value="' + esc(keyword) + '">' +
        '  <button class="search-btn" type="button" id="job-kw-btn">搜索</button>' +
        '</div>' +
        '<section class="job-hero"><img src="assets/banners/banner-9.jpg" alt="校园招聘"></section>' +
        '<div class="job-entries">' + entries + '</div>' +
        '<div class="filters" id="job-filters">' + filterBar + '</div>' +
        '<p class="tiny muted" style="padding:0 14px 6px">共 ' + matched.length + ' 个在招职位，全部岗位均可在详情页投递简历</p>' +
        '<div class="job-list">' + (list || '<p class="empty">没有符合筛选条件的职位</p>') + '</div>';
    },

    mounted() {
      const input = $('#job-kw');
      const doSearch = () => { keyword = input.value; App.refresh(); };
      $('#job-kw-btn').addEventListener('click', doSearch);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });

      $$('[data-entry]').forEach((a) => a.addEventListener('click', () => {
        if (a.getAttribute('href') === 'javascript:;') toast(a.dataset.entry + '：线下招聘会 12 月 18 日在体育馆举行（演示）');
      }));

      $$('#job-filters .chip').forEach((chip) => chip.addEventListener('click', async () => {
        const key = chip.dataset.filter;
        const jobs = await Api.get('/jobs');
        let options;
        if (key === 'salary') {
          options = ['全部'].concat(SALARY_CHIPS);
        } else if (key === 'city') {
          options = ['全部'].concat(jobs.map((j) => j.city).filter((v, i, a) => a.indexOf(v) === i));
        } else {
          options = ['全部'].concat(jobs.map((j) => j.industry).filter((v, i, a) => a.indexOf(v) === i));
        }
        const label = key === 'city' ? '选择地区' : key === 'salary' ? '选择薪资范围' : '选择行业';
        const picked = await optionModal(label, options, filter[key]);
        if (picked) {
          filter[key] = picked;
          App.refresh();
        }
      }));

      $$('[data-chat]').forEach((btn) => btn.addEventListener('click', async () => {
        const jobs = await Api.get('/jobs');
        const job = jobs.filter((j) => j.id === btn.dataset.chat)[0];
        if (!job) return;
        modal({
          title: '与 ' + job.hr + ' 沟通',
          body: '<p class="small muted">' + esc(job.company) + ' · ' + esc(job.hrTitle || 'HR') + ' · ' + esc(job.hrPhone || '') + '</p>' +
            '<div class="chat-box" id="chat-box">' +
            '  <p class="chat-tip">' + esc(job.hr) + '：你好，对这个岗位感兴趣可以先发简历，工作地点在' + esc(job.city) + '。</p>' +
            '</div>' +
            '<div class="chat-quick">' +
            ['你好，我想了解这个岗位', '请问接受应届生吗？', '薪资范围可以再谈谈吗？']
              .map((q) => '<button type="button" class="chip" data-say="' + esc(q) + '">' + esc(q) + '</button>').join('') +
            '</div>' +
            '<div class="inline" style="margin-top:10px"><input class="input" id="chat-input" placeholder="输入消息…"></div>' +
            '<p class="tiny muted" style="margin-top:8px">演示环境：消息仅本地展示，不会真正发送给企业。</p>',
          actions: [
            { label: '关闭', value: null, ghost: true },
            { label: '发送', value: 'send' }
          ],
          onMount(box) {
            const boxEl = $('#chat-box', box);
            const say = (text) => {
              const p = document.createElement('p');
              p.className = 'chat-me';
              p.textContent = '我：' + text;
              boxEl.appendChild(p);
              boxEl.scrollTop = boxEl.scrollHeight;
            };
            $$('[data-say]', box).forEach((b) => b.addEventListener('click', () => say(b.dataset.say)));
            const inputEl = $('#chat-input', box);
            inputEl.addEventListener('keydown', (e) => {
              if (e.key === 'Enter' && inputEl.value.trim()) {
                say(inputEl.value.trim());
                inputEl.value = '';
              }
            });
          }
        }).then((v) => {
          if (v === 'send') toast('消息已发送，HR 通常 1 个工作日内回复');
        });
      }));
    }
  };

  /* ------------------------------------------------------------------ 企业 / 职位详情 */
  window.Pages.jobDetail = {
    title: '企业详情',
    back: true,
    parent: '/job',
    async render(params) {
      let job;
      try {
        job = await Api.get('/jobs/' + params.id);
      } catch (e) {
        return '<p class="empty">该职位已下线</p>';
      }
      const all = await Api.get('/jobs');
      const more = all.filter((j) => j.company === job.company && j.id !== job.id);
      const others = all.filter((j) => j.id !== job.id).slice(0, 3);
      const listOf = (arr) => arr.map((v) => '<li>' + esc(v) + '</li>').join('');

      return '' +
        '<div class="job-detail">' +
        '  <div class="jd-head">' +
        '    <span class="job-logo" style="background:' + esc(job.color) + '">' + esc(job.short) + '</span>' +
        '    <div>' +
        '      <h1>' + esc(job.title) + '</h1>' +
        '      <p class="jd-salary">' + esc(job.salary) + '</p>' +
        '      <p class="small muted">' + esc(job.city) + esc(job.district ? ' · ' + job.district : '') + esc(job.town ? ' · ' + job.town : '') + '</p>' +
        '    </div>' +
        '  </div>' +
        '  <div class="jd-tags">' + (job.tags || []).map((t) => '<span>' + esc(t) + '</span>').join('') + '</div>' +
        '  <div class="jd-actions">' +
        '    <button class="btn" type="button" id="jd-apply">投递简历</button>' +
        '    <button class="btn btn-ghost" type="button" id="jd-chat">立即沟通</button>' +
        '  </div>' +
        '  <section class="panel">' +
        '    <h2>职位描述</h2>' +
        '    <p class="jd-text">' + esc(job.desc) + '</p>' +
        '    <h2 style="margin-top:14px">任职要求</h2>' +
        '    <ul class="jd-ul">' + listOf(job.requirements || []) + '</ul>' +
        '    <h2 style="margin-top:14px">福利待遇</h2>' +
        '    <div class="jd-tags">' + (job.benefits || []).map((t) => '<span>' + esc(t) + '</span>').join('') + '</div>' +
        '  </section>' +
        '  <section class="panel">' +
        '    <h2>企业信息</h2>' +
        '    <div class="jd-rows">' +
        '      <div><b>公司名称</b><span>' + esc(job.company) + '</span></div>' +
        '      <div><b>所属行业</b><span>' + esc(job.industry || '—') + '</span></div>' +
        '      <div><b>公司规模</b><span>' + esc(job.scale || '—') + '</span></div>' +
        '      <div><b>公司地址</b><span>' + esc(job.address || '—') + '</span></div>' +
        '      <div><b>招聘联系人</b><span>' + esc(job.hr || '—') + ' · ' + esc(job.hrTitle || '') + '</span></div>' +
        '      <div><b>联系电话</b><span>' + esc(job.hrPhone || '—') + '</span></div>' +
        '    </div>' +
        '    <p class="jd-text" style="margin-top:10px">' + esc(job.intro || '') + '</p>' +
        '  </section>' +
        (more.length ? '<section class="panel"><h2>该公司其它职位</h2><div class="job-list">' +
          more.map((j) => '<a class="job-mini" href="#/job/' + esc(j.id) + '"><b>' + esc(j.title) + '</b><span>' + esc(j.salary) + '</span></a>').join('') +
          '</div></section>' : '') +
        '<section class="panel"><h2>猜你喜欢</h2><div class="job-list">' +
        others.map((j) => '<a class="job-mini" href="#/job/' + esc(j.id) + '"><b>' + esc(j.company) + ' · ' + esc(j.title) + '</b><span>' + esc(j.salary) + '</span></a>').join('') +
        '</div></section>' +
        '</div>';
    },

    mounted() {
      $('#jd-apply').addEventListener('click', async () => {
        const id = (location.hash || '').split('/')[2];
        const btn = $('#jd-apply');
        btn.disabled = true;
        try {
          const app0 = await Api.post('/applications', { jobId: id });
          const iv = app0.interview || {};
          await modal({
            title: '投递成功',
            body: '<p>简历已投递至 <b>' + esc(app0.company) + '</b>，当前状态：<b>' + esc(app0.status) + '</b>。</p>' +
              '<div class="kv-box">' +
              '<p><b>面试时间</b><span>' + esc(iv.time || '待企业安排') + '</span></p>' +
              '<p><b>面试地点</b><span>' + esc(iv.place || '待通知') + '</span></p>' +
              '<p><b>面试形式</b><span>' + esc(iv.form || '待通知') + '</span></p>' +
              '<p><b>预计出结果</b><span>' + esc(iv.resultAt || '面试后 3 个工作日') + '</span></p>' +
              '</div>',
            actions: [
              { label: '继续看职位', value: 'back', ghost: true },
              { label: '查看我的申请', value: 'apps' }
            ]
          }).then((v) => {
            if (v === 'apps') App.go('#/applications');
            else App.back();
          });
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      });

      $('#jd-chat').addEventListener('click', () => {
        App.go('#/job');
        toast('回到职位列表可与企业在线沟通');
      });
    }
  };

  /* ------------------------------------------------------------------ 我的申请 */
  window.Pages.applications = {
    title: '我的申请',
    back: true,
    parent: '/job',
    async render() {
      const list = await Api.get('/applications');
      if (!list.length) {
        return '<p class="empty">还没有投递记录<br><a class="btn btn-sm" style="margin-top:12px;display:inline-block" href="#/job">去找职位</a></p>';
      }
      const cards = list.map((a) => {
        const iv = a.interview || {};
        const cls = a.status === '待面试' ? 'wait' : (a.status === '待面试结果' ? 'doing' : (a.status === '已录用' ? 'pass' : 'done'));
        const act = a.status === '待面试'
          ? '<button class="btn btn-sm" type="button" data-interview="' + esc(a.id) + '">企业面试</button>'
          : (a.status === '待面试结果'
            ? '<button class="btn btn-sm btn-ghost" type="button" data-result="' + esc(a.id) + '">查看面试结果</button>'
            : '');
        return '<article class="app-card">' +
          '  <div class="ac-top"><h3>' + esc(a.company) + '</h3><span class="ac-status ' + cls + '">' + esc(a.status) + '</span></div>' +
          '  <p class="small">' + esc(a.title) + ' · ' + esc(a.salary) + ' · ' + esc(a.city) + '</p>' +
          '  <div class="ac-kv">' +
          '    <p><b>投递时间</b><span>' + esc(a.applyTime) + '</span></p>' +
          '    <p><b>面试时间</b><span>' + esc(iv.time || '待安排') + '</span></p>' +
          '    <p><b>面试地点</b><span>' + esc(iv.place || '待通知') + '</span></p>' +
          '    <p><b>面试形式</b><span>' + esc(iv.form || '待通知') + '</span></p>' +
          '    <p><b>预计出结果</b><span>' + esc(iv.resultAt || '—') + '</span></p>' +
          '  </div>' +
          (a.note ? '<p class="tiny muted" style="margin-top:6px">' + esc(a.note) + '</p>' : '') +
          (act ? '<div class="ac-ops">' + act + '</div>' : '') +
          '</article>';
      }).join('');

      return '<div class="app-list">' + cards + '</div>';
    },

    mounted() {
      $$('[data-interview]').forEach((btn) => btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const item = await Api.post('/applications/' + btn.dataset.interview + '/interview', {});
          const iv = item.interview || {};
          toast('已进入面试环节');
          await modal({
            title: '面试安排',
            body: '<p>当前状态：<b>' + esc(item.status) + '</b></p>' +
              '<div class="kv-box">' +
              '<p><b>面试时间</b><span>' + esc(iv.time || '') + '</span></p>' +
              '<p><b>面试地点</b><span>' + esc(iv.place || '') + '</span></p>' +
              '<p><b>面试形式</b><span>' + esc(iv.form || '') + '</span></p>' +
              '<p><b>联系 HR</b><span>' + esc(iv.hr || '') + '</span></p>' +
              '<p><b>预计出结果</b><span>' + esc(iv.resultAt || '') + '</span></p>' +
              '</div>' +
              '<p class="tiny muted" style="margin-top:8px">面试结束后状态将变为「待面试结果」，可在本页查看结果。</p>',
            actions: [{ label: '知道了', value: 1 }]
          });
          App.refresh();
        } catch (e) {
          toast(e.message);
          btn.disabled = false;
        }
      }));

      $$('[data-result]').forEach((btn) => btn.addEventListener('click', () => {
        modal({
          title: '面试结果',
          body: '<p>企业正在汇总面试评价，预计在约定时间内反馈。</p>' +
            '<p class="small muted">当前状态：待面试结果。结果出来后本页会显示「已录用 / 未通过」。</p>',
          actions: [
            { label: '关闭', value: null, ghost: true },
            { label: '模拟收到结果', value: 'ok' }
          ]
        }).then(async (v) => {
          if (v !== 'ok') return;
          try {
            await Api.post('/applications/' + btn.dataset.result + '/result', { status: '已录用' });
            toast('结果已更新：已录用');
            App.refresh();
          } catch (e) {
            toast(e.message);
          }
        });
      }));
    }
  };

  /* ------------------------------------------------------------------ 我的简历 */
  window.Pages.resume = {
    title: '我的简历',
    back: true,
    parent: '/job',
    async render() {
      const r = await Api.get('/resume');
      const exp = (r.experiences || []).map((e) =>
        '<div class="rs-item">' +
        '<div class="rs-h"><b>' + esc(e.company) + '</b><span>' + esc(e.period) + '</span></div>' +
        '<p class="rs-sub">' + esc(e.role) + '</p>' +
        '<p class="rs-desc">' + esc(e.desc) + '</p>' +
        '</div>').join('');
      const edu = (r.educations || []).map((e) =>
        '<div class="rs-item">' +
        '<div class="rs-h"><b>' + esc(e.school) + '</b><span>' + esc(e.period) + '</span></div>' +
        '<p class="rs-sub">' + esc(e.major) + ' · ' + esc(e.degree) + '</p>' +
        '</div>').join('');

      return '' +
        '<div class="rs-wrap">' +
        '  <div class="rs-head">' +
        '    <div>' +
        '      <h1>' + esc(r.name) + '</h1>' +
        '      <p class="small muted">' + esc(r.gender) + ' · ' + esc(r.birthday) + ' · ' + esc(r.degree) + '</p>' +
        '      <p class="small muted">' + esc(r.phone) + ' · ' + esc(r.email) + '</p>' +
        '    </div>' +
        '    <div class="rs-ops">' +
        '      <a class="btn btn-sm" href="#/resumeEdit">编辑简历</a>' +
        '      <button class="btn btn-sm btn-ghost" type="button" id="rs-export">导出预览</button>' +
        '    </div>' +
        '  </div>' +
        '  <section class="panel rs-panel">' +
        '    <h2>求职意向</h2>' +
        '    <div class="rs-kv">' +
        '      <span>' + esc(r.intent) + '</span>' +
        '      <span>期望薪资 ' + esc(r.expectSalary ? r.expectSalary + ' 元' : r.salary) + '</span>' +
        '      <span>' + esc(r.city) + ' ' + esc(r.district || '') + ' ' + esc(r.town || '') + '</span>' +
        '    </div>' +
        '  </section>' +
        '  <section class="panel rs-panel"><h2>教育背景</h2>' + (edu || '<p class="empty">待补充</p>') + '</section>' +
        '  <section class="panel rs-panel"><h2>实习 / 项目经历</h2>' + (exp || '<p class="empty">待补充</p>') + '</section>' +
        '  <section class="panel rs-panel"><h2>专业技能</h2><p class="rs-desc">' + esc(r.skills) + '</p></section>' +
        '  <section class="panel rs-panel"><h2>自我评价</h2><p class="rs-desc">' + esc(r.evaluation) + '</p></section>' +
        '  <p class="tiny muted" style="padding:0 16px 20px">最近更新：' + esc(r.updatedAt || '—') + '，投递职位时将使用这份简历。</p>' +
        '</div>';
    },

    mounted() {
      const btn = $('#rs-export');
      btn && btn.addEventListener('click', () => {
        modal({
          title: '简历预览',
          body: '<p>浏览器打印面板可直接保存为 PDF，用于投递或面试携带。</p>',
          actions: [
            { label: '关闭', value: null, ghost: true },
            { label: '打印 / 存为 PDF', value: 'print' }
          ]
        }).then((v) => { if (v === 'print') window.print(); });
      });
    }
  };

  /* ------------------------------------------------------------------ 简历编辑 */
  window.Pages.resumeEdit = {
    title: '编辑简历',
    back: true,
    parent: '/resume',
    async render() {
      const [r, regions] = await Promise.all([Api.get('/resume'), Api.get('/regions')]);
      const city = regions.filter((x) => x.name === r.city)[0] || regions[0];
      const districts = (city && city.districts) || [];
      const district = districts.filter((d) => d.name === r.district)[0] || districts[0] || { towns: [] };
      const towns = district.towns || [];

      const field = (label, key, opts) => {
        const o = opts || {};
        return '<div class="field">' +
          '<label for="rs-' + key + '">' + esc(label) + '</label>' +
          (o.textarea
            ? '<textarea class="textarea" id="rs-' + key + '" rows="' + (o.rows || 3) + '">' + esc(r[key] || '') + '</textarea>'
            : '<input class="input" id="rs-' + key + '" value="' + esc(r[key] || '') + '"' +
              (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + '>') +
          '</div>';
      };

      const expRows = (r.experiences || []).map((e, i) =>
        '<div class="exp-row" data-row="' + i + '">' +
        '  <div class="field-row">' +
        '    <div class="field"><label>公司 / 项目</label><input class="input" data-f="company" value="' + esc(e.company) + '"></div>' +
        '    <div class="field"><label>职位</label><input class="input" data-f="role" value="' + esc(e.role) + '"></div>' +
        '  </div>' +
        '  <div class="field"><label>时间段</label><input class="input" data-f="period" value="' + esc(e.period) + '" placeholder="2042.07 - 2042.12"></div>' +
        '  <div class="field"><label>工作内容</label><textarea class="textarea" data-f="desc" rows="2">' + esc(e.desc) + '</textarea></div>' +
        '  <div class="exp-del"><button class="btn btn-sm btn-gray" type="button" data-del="' + i + '">删除这段经历</button></div>' +
        '</div>').join('');

      const salaryChips = SALARY_CHIPS.map((s) =>
        '<button type="button" class="chip" data-salary="' + esc(s) + '">' + esc(s) + '</button>').join('');

      return '' +
        '<form class="edit-form" id="resume-form" autocomplete="off">' +
        '  <div class="section" style="padding-left:16px"><h2>基本信息</h2><span class="small muted">投递时使用</span></div>' +
        field('姓名', 'name', { placeholder: '请输入真实姓名' }) +
        '  <div class="field-row">' +
        field('性别', 'gender', { placeholder: '男 / 女' }) +
        field('出生年月', 'birthday', { placeholder: '2040-05-18' }) +
        '  </div>' +
        '  <div class="field-row">' +
        field('手机号', 'phone', { placeholder: '11 位手机号' }) +
        field('邮箱', 'email', { placeholder: 'name@shanhe.edu.cn' }) +
        '  </div>' +
        '  <div class="field-row">' +
        field('学校', 'school', {}) +
        field('学历', 'degree', { placeholder: '专科 / 本科' }) +
        '  </div>' +
        '  <div class="field-row">' +
        field('学院', 'college', {}) +
        field('专业', 'major', {}) +
        '  </div>' +
        field('毕业时间', 'graduateDate', { placeholder: '2043-06-30' }) +

        '  <div class="section" style="padding-left:16px"><h2>求职意向</h2></div>' +
        field('期望职位', 'intent', { placeholder: '例如 Java 开发工程师' }) +
        '  <div class="field">' +
        '    <label>期望薪资（元/月）</label>' +
        '    <div class="chips" id="rs-salary-chips">' + salaryChips + '</div>' +
        '    <input class="input" id="rs-expectSalary" inputmode="numeric" placeholder="也可手动输入期望月薪，例如 9000" value="' + esc(r.expectSalary || '') + '">' +
        '  </div>' +
        '  <div class="field">' +
        '    <label>期望工作地区（仅广东省）</label>' +
        '    <div class="field-row three">' +
        '      <select class="input" id="rs-city">' + regions.map((x) =>
        '<option' + (x.name === city.name ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select>' +
        '      <select class="input" id="rs-district">' + districts.map((d) =>
        '<option' + (d.name === district.name ? ' selected' : '') + '>' + esc(d.name) + '</option>').join('') + '</select>' +
        '      <select class="input" id="rs-town">' +
        (towns.length ? towns.map((t) => '<option' + (t === r.town ? ' selected' : '') + '>' + esc(t) + '</option>').join('')
          : '<option value="">（该区为镇街一级）</option>') +
        '      </select>' +
        '    </div>' +
        '    <p class="tiny muted">广东省内 21 个地级市，可按市 / 区县 / 镇街三级选择。</p>' +
        '  </div>' +

        '  <div class="section" style="padding-left:16px"><h2>技能与评价</h2></div>' +
        field('专业技能', 'skills', { textarea: true, rows: 2, placeholder: '例如 Java / Spring Boot / MySQL' }) +
        field('自我评价', 'evaluation', { textarea: true, rows: 4 }) +

        '  <div class="section" style="padding-left:16px"><h2>实习 / 项目经历</h2></div>' +
        '<div id="exp-list">' + expRows + '</div>' +
        '  <div style="padding:0 16px 8px"><button class="btn btn-sm btn-ghost" type="button" id="exp-add">+ 添加一段经历</button></div>' +

        '  <div class="form-actions">' +
        '    <button class="btn btn-gray" type="button" id="rs-cancel">取消</button>' +
        '    <button class="btn" type="submit">保存简历</button>' +
        '  </div>' +
        '</form>';
    },

    mounted() {
      // 地区三级联动
      Api.get('/regions').then((regions) => {
        const citySel = $('#rs-city');
        const districtSel = $('#rs-district');
        const townSel = $('#rs-town');

        const fillDistricts = (cityName, keep) => {
          const c = regions.filter((x) => x.name === cityName)[0];
          const list = (c && c.districts) || [];
          districtSel.innerHTML = list.map((d) => '<option>' + esc(d.name) + '</option>').join('');
          if (keep && list.some((d) => d.name === keep)) districtSel.value = keep;
          fillTowns();
        };
        const fillTowns = () => {
          const c = regions.filter((x) => x.name === citySel.value)[0];
          const d = ((c && c.districts) || []).filter((x) => x.name === districtSel.value)[0];
          const list = (d && d.towns) || [];
          townSel.innerHTML = list.length
            ? list.map((t) => '<option>' + esc(t) + '</option>').join('')
            : '<option value="">（该区为镇街一级）</option>';
        };

        citySel.addEventListener('change', () => fillDistricts(citySel.value));
        districtSel.addEventListener('change', fillTowns);
      });

      // 薪资 chips 与手填联动
      const salaryInput = $('#rs-expectSalary');
      const chips = $$('#rs-salary-chips .chip');
      const paintChips = () => {
        const v = Number(salaryInput.value || 0);
        chips.forEach((c) => {
          const r = SALARY_RANGE[c.dataset.salary];
          c.classList.toggle('on', !!r && v >= r[0] && v <= r[1]);
        });
      };
      chips.forEach((c) => c.addEventListener('click', () => {
        const r = SALARY_RANGE[c.dataset.salary];
        salaryInput.value = String(Math.round((r[0] + Math.min(r[1], r[0] + 3000)) / 2));
        paintChips();
      }));
      salaryInput.addEventListener('input', paintChips);
      if (salaryInput.value) paintChips();

      // 经历增删
      let expCount = $$('.exp-row').length;
      $('#exp-add').addEventListener('click', () => {
        const row = document.createElement('div');
        row.className = 'exp-row';
        row.dataset.row = String(expCount++);
        row.innerHTML =
          '<div class="field-row">' +
          '<div class="field"><label>公司 / 项目</label><input class="input" data-f="company" placeholder="公司名称"></div>' +
          '<div class="field"><label>职位</label><input class="input" data-f="role" placeholder="实习岗位"></div>' +
          '</div>' +
          '<div class="field"><label>时间段</label><input class="input" data-f="period" placeholder="2042.07 - 2042.12"></div>' +
          '<div class="field"><label>工作内容</label><textarea class="textarea" data-f="desc" rows="2" placeholder="做了什么、产出了什么"></textarea></div>' +
          '<div class="exp-del"><button class="btn btn-sm btn-gray" type="button" data-del="new">删除这段经历</button></div>';
        $('#exp-list').appendChild(row);
        row.querySelector('[data-del]').addEventListener('click', () => row.remove());
      });
      $$('#exp-list [data-del]').forEach((b) => b.addEventListener('click', () => {
        const row = b.closest('.exp-row');
        if (row) row.remove();
      }));

      $('#rs-cancel').addEventListener('click', () => App.back());

      const form = $('#resume-form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const body = {};
        ['name', 'gender', 'birthday', 'phone', 'email', 'school', 'degree', 'college', 'major',
          'graduateDate', 'intent', 'skills', 'evaluation'].forEach((k) => {
          const el = $('#rs-' + k);
          if (el) body[k] = el.value.trim();
        });
        body.expectSalary = ($('#rs-expectSalary').value || '').replace(/[^\d]/g, '');
        body.salary = body.expectSalary ? body.expectSalary + ' 元/月' : '';
        body.city = $('#rs-city').value;
        body.district = $('#rs-district').value;
        body.town = $('#rs-town').value;
        if (!body.name) { toast('请填写姓名'); return; }
        if (body.phone && !/^1\d{10}$/.test(body.phone)) { toast('手机号格式不正确'); return; }

        body.experiences = $$('#exp-list .exp-row').map((row) => ({
          company: (row.querySelector('[data-f="company"]').value || '').trim(),
          role: (row.querySelector('[data-f="role"]').value || '').trim(),
          period: (row.querySelector('[data-f="period"]').value || '').trim(),
          desc: (row.querySelector('[data-f="desc"]').value || '').trim()
        })).filter((x) => x.company);

        const btn = form.querySelector('button[type="submit"]');
        btn.disabled = true;
        btn.textContent = '保存中…';
        try {
          await Api.post('/resume', body);
          toast('简历已保存');
          App.go('#/resume');
        } catch (err) {
          toast(err.message);
        } finally {
          btn.disabled = false;
          btn.textContent = '保存简历';
        }
      });
    }
  };
})();