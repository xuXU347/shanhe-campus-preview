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

  const filter = { city: '全部', salary: '全部', industry: '全部', scale: '全部' };
  const SORTS = ['推荐', '最新发布', '薪资最高'];
  let keyword = '';
  let sortBy = '推荐';
  let onlyFav = false;

  /* 与企业 HR 的沟通：写入私信系统，企业端可在后台「企业沟通」里看到并回复 */
  async function openJobChat(job) {
    const peer = 'job:' + job.id;
    const thread = await Api.get('/chats/thread?peer=' + encodeURIComponent(peer), false);
    const msgs = (thread.messages || []).map((m) => {
      const mine = m.from === ((App.state.user || {}).account || '');
      return '<div class="qq-b ' + (mine ? 'me' : 'them') + '">' +
        '<div class="qq-b-main">' +
        (mine ? '' : '<div class="qq-b-who">' + esc(m.fromName || '') + '</div>') +
        '<div class="qq-bubble">' + esc(m.text) + '</div>' +
        '<div class="qq-b-time">' + esc(m.at || '') + '</div></div></div>';
    }).join('');
    const view = await modal({
      title: (job.company || '企业') + ' · ' + (job.hrTitle || job.hr || 'HR'),
      body: '<p class="small muted" style="margin:0 0 8px">应聘岗位：' + esc(job.title) + ' · ' + esc(job.salary) + ' · ' +
        esc(job.city) + (job.district ? esc(job.district) : '') + '</p>' +
        '<div class="qq-chat-list" id="job-chat-list" style="max-height:260px">' +
        (msgs || '<p class="empty">还没有沟通记录，发第一条消息给 HR</p>') + '</div>' +
        '<div class="chat-quick">' +
        ['你好，我想了解这个岗位', '请问接受应届生吗？', '可以安排面试吗？']
          .map((q) => '<button type="button" class="chip" data-say="' + esc(q) + '">' + esc(q) + '</button>').join('') +
        '</div>' +
        '<div class="inline" style="margin-top:10px"><input class="input" id="job-chat-input" placeholder="输入消息，回车发送…">' +
        '<button class="btn btn-sm" type="button" id="job-chat-send">发送</button></div>' +
        '<p class="tiny muted" style="margin-top:8px">消息会进入企业端后台「招聘 → 企业沟通」，HR 回复后这里也能看到。</p>',
      actions: [{ label: '关闭', value: null, ghost: true }],
      onMount(box) {
        const inputEl = $('#job-chat-input', box);
        const push = async (text) => {
          if (!text) return;
          try {
            await Api.post('/chats/send', { to: peer, text: text, jobId: job.id });
            const listEl = $('#job-chat-list', box);
            const div = document.createElement('div');
            div.className = 'qq-b me';
            div.innerHTML = '<div class="qq-b-main"><div class="qq-bubble">' + esc(text) + '</div></div>';
            if (listEl) {
              const empty = listEl.querySelector('.empty');
              if (empty) empty.remove();
              listEl.appendChild(div);
              listEl.scrollTop = listEl.scrollHeight;
            }
            toast('消息已发送，可在「我的私信」继续沟通');
          } catch (e) {
            toast(e.message);
          }
        };
        $('#job-chat-send', box).addEventListener('click', () => {
          const v = inputEl.value.trim();
          inputEl.value = '';
          push(v);
        });
        inputEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            const v = inputEl.value.trim();
            inputEl.value = '';
            push(v);
          }
        });
        $$('[data-say]', box).forEach((b) => b.addEventListener('click', () => push(b.dataset.say)));
      }
    });
    return view;
  }

  function salaryHit(job) {
    if (filter.salary === '全部') return true;
    const r = SALARY_RANGE[filter.salary];
    if (!r) return true;
    const min = Number(job.salaryMin || 0);
    const max = Number(job.salaryMax || min);
    return max >= r[0] && min <= r[1];
  }

  // 匹配度：按简历技能与岗位描述 / 标签的重合度 + 城市一致度折算，仅用于排序参考
  function matchScore(job, resume) {
    const text = (String(job.title || '') + ' ' + String(job.desc || '') + ' ' +
      (job.tags || []).join(' ') + ' ' + String(job.requirements || '')).toLowerCase();
    const skills = String((resume && resume.skills) || '').toLowerCase().split(/[、,，;；\s\/]+/).filter((s) => s.length > 1);
    let hit = 0;
    skills.forEach((s) => { if (text.indexOf(s) >= 0) hit++; });
    let score = 62 + Math.min(26, hit * 8);
    const rc = String((resume && resume.city) || '');
    const jc = String(job.city || '');
    if (rc && jc && (jc.indexOf(rc) >= 0 || rc.indexOf(jc) >= 0)) score += 8;
    return Math.min(98, score);
  }

  function timeValue(t) {
    return String(t || '').replace(/[^0-9]/g, '');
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
      const [jobs, apps, favs, resume] = await Promise.all([
        Api.get('/jobs'), Api.get('/applications'), Api.get('/jobFavorites'), Api.get('/resume')
      ]);
      const favIds = favs.map((f) => f.id);
      const industries = ['全部'].concat(jobs.map((j) => j.industry).filter((v, i, a) => v && a.indexOf(v) === i));
      const cities = ['全部'].concat(jobs.map((j) => j.city).filter((v, i, a) => v && a.indexOf(v) === i));
      const scales = ['全部'].concat(jobs.map((j) => j.scale).filter((v, i, a) => v && a.indexOf(v) === i));

      const matched = jobs.filter((j) => {
        if (filter.city !== '全部' && j.city !== filter.city) return false;
        if (filter.industry !== '全部' && j.industry !== filter.industry) return false;
        if (filter.scale !== '全部' && j.scale !== filter.scale) return false;
        if (onlyFav && favIds.indexOf(j.id) < 0) return false;
        if (!salaryHit(j)) return false;
        const kw = keyword.trim();
        if (kw && (j.company + j.title + j.desc + j.city + (j.tags || []).join('')).indexOf(kw) < 0) return false;
        return true;
      });
      matched.forEach((j) => { j.__match = matchScore(j, resume); });
      if (sortBy === '最新发布') {
        matched.sort((a, b) => timeValue(b.createdAt).localeCompare(timeValue(a.createdAt)));
      } else if (sortBy === '薪资最高') {
        matched.sort((a, b) => Number(b.salaryMax || 0) - Number(a.salaryMax || 0));
      } else {
        matched.sort((a, b) => b.__match - a.__match);
      }

      const entries = [
        { name: '我的申请', icon: 'job', path: '#/applications', note: apps.length + ' 条' },
        { name: '我的简历', icon: 'profile', path: '#/resume', note: '可编辑' },
        { name: '我的收藏', icon: 'book', path: 'javascript:;', note: favIds.length + ' 个', act: 'fav' },
        { name: '企业沟通', icon: 'help', path: '#/chat', note: '沟通记录' }
      ].map((e) => '<a href="' + e.path + '" data-entry="' + esc(e.name) + '"' +
        (e.act ? ' data-act="' + esc(e.act) + '"' : '') + '>' + icon(e.icon) +
        '<span>' + esc(e.name) + '</span><span class="tiny muted">' + esc(e.note) + '</span></a>').join('');

      const list = matched.map((j) => {
        const fav = favIds.indexOf(j.id) >= 0;
        const applied = apps.some((a) => a.jobId === j.id);
        return '<article class="job-item">' +
          '  <span class="job-logo" style="background:' + esc(j.color) + '">' + esc(j.short) + '</span>' +
          '  <div class="job-main">' +
          '    <h3><a href="#/job/' + esc(j.id) + '">' + esc(j.title) + '</a>' +
          '      <span class="salary">' + esc(j.salary) + '</span>' +
          '      <button class="job-fav' + (fav ? ' on' : '') + '" type="button" data-fav="' + esc(j.id) + '" aria-label="收藏">' +
          (fav ? '★' : '☆') + '</button></h3>' +
          '    <p class="job-sub"><a href="#/jobCompany/' + encodeURIComponent(j.company) + '">' + esc(j.company) + '</a> · ' +
          esc(j.city) + esc(j.district ? ' ' + j.district : '') + (j.scale ? ' · ' + esc(j.scale) : '') +
          (j.industry ? ' · ' + esc(j.industry) : '') + '</p>' +
          '    <p class="job-sub clamp2">' + esc(j.desc || '岗位职责与任职要求详见职位详情') + '</p>' +
          '    <div class="job-tags">' + (j.tags || []).slice(0, 4).map((t) => '<span>' + esc(t) + '</span>').join('') +
          '      <span class="job-match">匹配 ' + j.__match + '%</span>' +
          (applied ? '      <span class="job-applied">已投递</span>' : '') + '</div>' +
          '    <div class="job-ops">' +
          '      <button class="btn btn-sm" type="button" data-chat="' + esc(j.id) + '">立即沟通</button>' +
          '      <a class="btn btn-sm btn-ghost" href="#/job/' + esc(j.id) + '">查看职位</a>' +
          '    </div>' +
          '  </div>' +
          '</article>';
      }).join('');

      const filterBar = [
        { key: 'city', label: '地区', options: cities },
        { key: 'salary', label: '薪资', options: ['全部'].concat(SALARY_CHIPS) },
        { key: 'industry', label: '行业', options: industries },
        { key: 'scale', label: '规模', options: scales }
      ].map((f) => '<button type="button" class="chip' + (filter[f.key] !== '全部' ? ' on' : '') +
        '" data-filter="' + f.key + '">' + esc(filter[f.key] === '全部' ? f.label : filter[f.key]) + ' ▾</button>').join('');

      const sortBar = SORTS.map((s) =>
        '<button type="button" class="chip' + (sortBy === s ? ' on' : '') + '" data-sort="' + esc(s) + '">' + esc(s) + '</button>').join('');

      return '' +
        '<div class="search-bar">' +
        '  <input class="search-input" id="job-kw" placeholder="搜索公司、职位、标签" value="' + esc(keyword) + '">' +
        '  <button class="search-btn" type="button" id="job-kw-btn">搜索</button>' +
        '</div>' +
        '<section class="job-hero"><img src="assets/banners/banner-9.jpg" alt="校园招聘"></section>' +
        '<div class="job-entries">' + entries + '</div>' +
        '<div class="filters" id="job-filters">' + filterBar + '</div>' +
        '<div class="filters job-sorts" id="job-sorts">' + sortBar +
        (onlyFav ? '<button type="button" class="chip on" data-favonly="1">只看收藏 ×</button>' : '') + '</div>' +
        '<p class="tiny muted" style="padding:0 14px 6px">共 ' + matched.length + ' 个在招职位 · 按' + esc(sortBy) + '排序 · 匹配度依简历技能计算</p>' +
        '<div class="job-list">' + (list || '<p class="empty">没有符合筛选条件的职位</p>') + '</div>';
    },

    mounted() {
      const input = $('#job-kw');
      const doSearch = () => { keyword = input.value; App.refresh(); };
      $('#job-kw-btn').addEventListener('click', doSearch);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });

      $$('[data-entry]').forEach((a) => a.addEventListener('click', (e) => {
        if (a.dataset.act === 'fav') {
          e.preventDefault();
          onlyFav = !onlyFav;
          App.refresh();
        } else if (a.getAttribute('href') === 'javascript:;') {
          toast(a.dataset.entry + '：线下招聘会 12 月 18 日在体育馆举行（演示）');
        }
      }));

      $$('[data-sort]').forEach((chip) => chip.addEventListener('click', () => {
        sortBy = chip.dataset.sort;
        App.refresh();
      }));

      const favOnly = $('[data-favonly]');
      if (favOnly) {
        favOnly.addEventListener('click', () => { onlyFav = false; App.refresh(); });
      }

      $$('[data-fav]').forEach((btn) => btn.addEventListener('click', async (e) => {
        e.preventDefault();
        btn.disabled = true;
        try {
          const r = await Api.post('/jobFavorites', { jobId: btn.dataset.fav });
          toast(r.favorited ? '已收藏该职位' : '已取消收藏');
          App.refresh();
        } catch (err) {
          btn.disabled = false;
          toast(err.message);
        }
      }));

      $$('#job-filters .chip').forEach((chip) => chip.addEventListener('click', async () => {
        const key = chip.dataset.filter;
        const jobs = await Api.get('/jobs');
        let options;
        let label;
        if (key === 'salary') {
          options = ['全部'].concat(SALARY_CHIPS);
          label = '选择薪资范围';
        } else if (key === 'city') {
          options = ['全部'].concat(jobs.map((j) => j.city).filter((v, i, a) => a.indexOf(v) === i));
          label = '选择地区';
        } else if (key === 'scale') {
          options = ['全部'].concat(jobs.map((j) => j.scale).filter((v, i, a) => a.indexOf(v) === i));
          label = '选择公司规模';
        } else {
          options = ['全部'].concat(jobs.map((j) => j.industry).filter((v, i, a) => a.indexOf(v) === i));
          label = '选择行业';
        }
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
        openJobChat(job);
      }));
    }
  };

  /* ------------------------------------------------------------------ 企业主页 */
  window.Pages.jobCompany = {
    title: '企业主页',
    back: true,
    parent: '/job',
    async render(params) {
      const name = decodeURIComponent(params.name || '');
      const jobs = await Api.get('/jobs');
      const mine = jobs.filter((j) => j.company === name);
      if (!mine.length) return '<p class="empty">该企业暂无在招职位</p>';
      const head = mine[0];
      const rows = mine.map((j) =>
        '<a class="job-mini" href="#/job/' + esc(j.id) + '"><b>' + esc(j.title) + '</b>' +
        '<span>' + esc(j.salary) + '</span></a>').join('');
      return '' +
        '<div class="jd-head" style="padding:16px 14px 6px">' +
        '  <span class="job-logo" style="background:' + esc(head.color) + '">' + esc(head.short) + '</span>' +
        '  <div><h1>' + esc(name) + '</h1>' +
        '    <p class="small muted">' + esc(head.industry || '综合') + ' · ' + esc(head.scale || '规模未公开') + ' · ' + esc(head.city) + '</p>' +
        '  </div></div>' +
        '<section class="panel"><h2>企业简介</h2><p class="jd-text">' + esc(head.intro || '企业暂未填写简介，可在职位详情页查看岗位信息。') + '</p>' +
        '<div class="jd-rows" style="margin-top:10px">' +
        '<div><b>在招职位</b><span>' + mine.length + ' 个</span></div>' +
        '<div><b>工作城市</b><span>' + esc(head.city) + esc(head.district ? ' ' + head.district : '') + '</span></div>' +
        '<div><b>招聘联系人</b><span>' + esc(head.hr || '—') + '</span></div>' +
        '<div><b>联系电话</b><span>' + esc(head.hrPhone || '—') + '</span></div>' +
        '</div></section>' +
        '<section class="panel"><h2>在招职位</h2><div class="job-list">' + rows + '</div></section>';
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
        '    <button class="btn btn-ghost" type="button" id="jd-fav">☆ 收藏</button>' +
        '  </div>' +
        '  <p class="tiny muted" style="padding:0 2px 6px"><a href="#/jobCompany/' + encodeURIComponent(job.company) + '">查看 ' + esc(job.company) + ' 企业主页 ›</a></p>' +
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
      const jdFav = $('#jd-fav');
      if (jdFav) {
        const jobId = (location.hash || '').split('/')[2];
        Api.get('/jobFavorites').then((list) => {
          if (list.some((f) => f.id === jobId)) {
            jdFav.textContent = '★ 已收藏';
            jdFav.classList.add('on');
          }
        }).catch(() => {});
        jdFav.addEventListener('click', async () => {
          jdFav.disabled = true;
          try {
            const r = await Api.post('/jobFavorites', { jobId: jobId });
            jdFav.textContent = r.favorited ? '★ 已收藏' : '☆ 收藏';
            jdFav.classList.toggle('on', !!r.favorited);
            toast(r.favorited ? '已收藏该职位' : '已取消收藏');
          } catch (e) {
            toast(e.message);
          } finally {
            jdFav.disabled = false;
          }
        });
      }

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
        const id = currentJobId();
        const jobs = Api.get('/jobs');
        jobs.then((list) => {
          const job = list.filter((j) => j.id === id)[0];
          if (job) openJobChat(job);
        });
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
        const stage = a.status === '待面试' ? 2
          : (a.status === '待面试结果' ? 3 : (a.status === '已录用' || a.status === '未通过' ? 4 : 1));
        const flow = ['已投递', '简历通过', '面试', '结果'].map((label, i) => {
          const state = i + 1 < stage ? 'done' : (i + 1 === stage ? 'on' : 'wait');
          return '<li class="' + state + '"><span class="dot"></span>' + esc(label) + '</li>';
        }).join('');
        return '<article class="app-card">' +
          '  <div class="ac-top"><h3>' + esc(a.company) + '</h3><span class="ac-status ' + cls + '">' + esc(a.status) + '</span></div>' +
          '  <p class="small">' + esc(a.title) + ' · ' + esc(a.salary) + ' · ' + esc(a.city) + '</p>' +
          '  <ol class="app-flow">' + flow + '</ol>' +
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