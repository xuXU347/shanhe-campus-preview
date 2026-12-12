/* 师生评价：管理员发起，学生评教师 / 教师评学生 */
(function () {
  window.Pages = window.Pages || {};

  function roleTarget(role) {
    if (role === '学生') return '教师';
    if (role === '教师') return '学生';
    return '';
  }

  function evProgress(done, total) {
    const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
    return '<div class="ev-bar"><span style="width:' + pct + '%"></span></div>' +
      '<p class="tiny muted">已评价 ' + done + ' / ' + total + ' 人</p>';
  }

  window.Pages.evaluation = {
    title: '师生评价',
    back: true,
    async render() {
      const role = (App.state.user || {}).role || '学生';
      const want = roleTarget(role);
      const all = await Api.get('/evaluations');
      const list = want ? all.filter((t) => t.target === want) : all;
      if (!list.length) {
        return '<p class="empty">当前没有需要你参与的评价</p>' +
          (role === '管理员' ? '<p class="tiny muted" style="text-align:center">可在「后台管理 · 师生评价」发起新的评价任务</p>' : '');
      }
      const cards = list.map((t) => {
        const done = Number(t.myCount || 0);
        const total = Number(t.targetCount || 0);
        const finished = done >= total && total > 0;
        return '<section class="panel ev-card">' +
          '<h2>' + esc(t.title) + ' <span class="ck-badge ' + (t.status === '进行中' ? 'info' : '') + '">' + esc(t.status) + '</span></h2>' +
          '<p class="tiny muted">' + esc(t.term || '') + ' · 截止 ' + esc(t.deadline || '') + ' · 发起人 ' + esc(t.createdBy || '管理处') + '</p>' +
          (t.note ? '<p class="small" style="margin-top:6px">' + esc(t.note) + '</p>' : '') +
          '<div class="ev-dims">' + (t.dims || []).map((d) => '<span>' + esc(d) + '</span>').join('') + '</div>' +
          evProgress(done, total) +
          '<div class="form-actions" style="padding:8px 0 0">' +
          '<a class="btn' + (finished ? ' btn-ghost' : '') + '" href="#/evaluate/' + esc(t.id) + '">' +
          (finished ? '查看我的评价' : (done ? '继续评价' : '开始评价')) + '</a></div>' +
          '</section>';
      }).join('');
      return '<div style="padding:0 14px">' + cards + '</div>';
    }
  };

  window.Pages.evaluate = {
    title: '填写评价',
    back: true,
    parent: '/evaluation',
    async render(params) {
      let d;
      try {
        d = await Api.get('/evaluations/' + params.id);
      } catch (e) {
        return '<p class="empty">评价任务不存在或已结束</p>';
      }
      const t = d.task || {};
      const rows = d.rows || [];
      const mine = d.myTargets || [];
      const dims = t.dims || [];
      return '' +
        '<div class="ck-hero"><div><p class="tiny">' + esc(t.term || '') + ' · 截止 ' + esc(t.deadline || '') + '</p>' +
        '<h2>' + esc(t.title) + '</h2>' +
        '<p class="tiny">评价对象：' + esc(t.target) + ' · 全校均分 ' + esc(String(d.avg || 0)) + '</p></div>' +
        '<div class="ck-num"><b>' + Number(d.mineCount || 0) + '</b><span>我已评价</span></div></div>' +
        '<div class="ck-sec"><h3>选择评价对象</h3>' +
        '<div class="ev-picks" id="ev-picks">' +
        rows.map((r) => {
          const done = mine.indexOf(r.account) >= 0;
          return '<button type="button" class="ev-pick' + (done ? ' done' : '') + '" data-acc="' + esc(r.account) + '" data-name="' + esc(r.name) + '">' +
            '<b>' + esc(r.name) + '</b><span>' + esc(r.dept || '') + '</span>' +
            '<em>' + (done ? '已评价 · ' : '') + (r.count ? r.avg + ' 分 · ' + r.count + ' 人' : '暂无评价') + '</em></button>';
        }).join('') +
        '</div></div>' +
        '<div class="ck-sec"><h3 id="ev-title">评分</h3>' +
        '<div class="ck-form" id="ev-form">' +
        '<p class="tiny muted" id="ev-tip">请先选择要评价的对象</p>' +
        dims.map((dim) =>
          '<div class="ev-dim" data-dim="' + esc(dim) + '"><label>' + esc(dim) + '</label>' +
          '<div class="star-row">' + [1, 2, 3, 4, 5].map((n) =>
            '<button type="button" class="star" data-v="' + n + '">' + n + '</button>').join('') +
          '</div></div>').join('') +
        '<div class="field" style="padding:0;margin-top:8px"><label>评价意见（选填）</label>' +
        '<textarea class="input textarea" id="ev-comment" rows="3" placeholder="例如：讲解细致、作业反馈及时"></textarea></div>' +
        '<div class="form-actions" style="padding:10px 0 0">' +
        '<button class="btn" type="button" id="ev-submit" disabled>提交评价</button></div>' +
        '</div></div>' +
        '<div class="ck-sec"><h3>评价结果汇总</h3>' +
        rows.map((r) =>
          '<div class="ck-row"><div class="who"><b>' + esc(r.name) + '</b><span>' + esc(r.dept || '') + ' · ' + (r.count || 0) + ' 人评价</span></div>' +
          '<b style="color:#1666a8">' + (r.count ? r.avg : '—') + '</b></div>' +
          (r.comments && r.comments.length
            ? '<p class="tiny muted" style="padding:0 0 8px 2px">“' + esc(r.comments[r.comments.length - 1].comment) + '” — ' + esc(r.comments[r.comments.length - 1].from) + '</p>'
            : '')).join('') +
        '</div>';
    },

    mounted() {
      const id = (location.hash || '').split('/')[2];
      const picks = [].slice.call(document.querySelectorAll('.ev-pick'));
      const dims = [].slice.call(document.querySelectorAll('.ev-dim'));
      const submit = document.getElementById('ev-submit');
      const tip = document.getElementById('ev-tip');
      const title = document.getElementById('ev-title');
      const scores = {};
      let target = '';

      picks.forEach((p) => {
        p.addEventListener('click', () => {
          target = p.dataset.acc;
          picks.forEach((x) => x.classList.toggle('on', x === p));
          tip.textContent = '正在评价：' + p.dataset.name;
          submit.disabled = false;
          title.textContent = '给 ' + p.dataset.name + ' 打分';
        });
      });

      dims.forEach((box) => {
        const dim = box.dataset.dim;
        [].slice.call(box.querySelectorAll('.star')).forEach((s) => {
          s.addEventListener('click', () => {
            scores[dim] = Number(s.dataset.v);
            [].slice.call(box.querySelectorAll('.star')).forEach((x) => {
              x.classList.toggle('on', Number(x.dataset.v) <= Number(s.dataset.v));
            });
          });
        });
      });

      if (submit) {
        submit.addEventListener('click', async () => {
          if (!target) { toast('请选择评价对象'); return; }
          if (!Object.keys(scores).length) { toast('请至少给一项打分'); return; }
          submit.disabled = true;
          try {
            await Api.post('/evaluations/' + id + '/submit', {
              targetAccount: target,
              scores: scores,
              comment: (document.getElementById('ev-comment') || {}).value || ''
            });
            toast('评价已提交，感谢参与');
            App.refresh();
          } catch (e) {
            submit.disabled = false;
            toast(e.message);
          }
        });
      }
    }
  };
})();