'use strict';

(() => {
  const catalog = Array.isArray(window.COURSE_CATALOG) ? window.COURSE_CATALOG : [];
  const get = id => document.getElementById(id);
  const preview = get('preview');
  const filters = {level: '', interest: ''};
  let previewButton = null;
  let playbackToken = 0;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function stopPreview() {
    playbackToken++;
    preview.pause();
    if (previewButton) {
      previewButton.textContent = '试听开头';
      previewButton.setAttribute('aria-pressed', 'false');
      previewButton = null;
    }
  }

  async function playPreview(course, button) {
    const wasPlaying = previewButton === button;
    stopPreview();
    if (wasPlaying) return;
    get('audio-message').textContent = '';
    const token = playbackToken;
    previewButton = button;
    button.textContent = '停止试听';
    button.setAttribute('aria-pressed', 'true');
    preview.src = course.audioUrl;
    try {
      await preview.play();
    } catch {
      if (playbackToken !== token) return;
      stopPreview();
      get('audio-message').textContent = '试听未能播放，请检查网络或音频文件，再点试听。';
    }
  }

  function actionTitle(course) {
    const suffix=course.id==='challenger'?course.fullAudio:course.id;
    try{
      const raw=localStorage.getItem('formal-language-lesson:'+suffix);
      if(!raw)return '开始听写';
      const state=JSON.parse(raw);
      if(state?.phase==='done')return '查看结课记录';
      if(state?.phase==='dictation'&&Number.isInteger(state.index))return '继续第 '+(state.index+1)+' 段';
      if(state?.phase&&state.phase!=='intro')return '继续这篇课';
    }catch{}
    return '开始听写';
  }
  function makeEntry(course) {
    const entry = element('article','course-entry');
    const info = element('div','course-info');
    info.append(element('span','course-level',course.level),element('span','',course.interests.join(' / ')));
    const title = element('h3');
    const target = 'index.html?lesson=' + encodeURIComponent(course.id) + '&start=1';
    const titleLink = element('a','',course.title);
    titleLink.href = target;
    title.append(titleLink);
    const footer = element('div','course-footer');
    const secs = Math.round(course.duration);
    const duration = (Math.floor(secs / 60) ? Math.floor(secs / 60) + ' 分 ' : '') + secs % 60 + ' 秒';
    footer.append(element('span','course-timing',duration + ' · ' + course.segmentCount + ' 段 · 每分钟约 ' + course.wpm + ' 词 · 每段约 ' + course.meanWords + ' 词'));
    const actions = element('div','course-actions');
    if (course.audioUrl) {
      const listen = element('button','preview-button','试听开头');
      listen.type = 'button';
      listen.setAttribute('aria-pressed','false');
      listen.setAttribute('aria-label','试听或停止《' + course.title + '》开头');
      listen.onclick = () => playPreview(course, listen);
      actions.append(listen);
    }
    const action=actionTitle(course);
    const begin = element('a','begin-lesson',action);
    begin.href = target;
    begin.setAttribute('aria-label',action+'《'+course.title+'》');
    actions.append(begin);
    footer.append(actions);
    entry.append(info,title,element('p','course-summary',course.summary),footer);
    entry.addEventListener('click',e=>{
      if(e.defaultPrevented||e.target.closest('a,button,summary,input')||window.getSelection()?.toString()||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      begin.click();
    });
    return entry;
  }

  function render() {
    stopPreview();
    const matches = catalog.filter(c => (!filters.level || c.level === filters.level) &&
      (!filters.interest || c.interests.includes(filters.interest)));
    get('result-count').textContent = catalog.length ? matches.length + ' 篇' : '';
    const list = get('course-list');
    list.replaceChildren(...matches.map(makeEntry));
    get('empty-catalog').hidden = catalog.length > 0;
    if (!matches.length && catalog.length) {
      const empty = element('div','no-results');
      const reset = element('button','','查看全部课程');
      reset.onclick = () => { filters.level = ''; filters.interest = ''; render(); get('levels').querySelector('button').focus(); };
      empty.append(element('p','','这个组合下还没有课程。'),reset);
      list.append(empty);
    }
    for (const button of document.querySelectorAll('[data-filter]')) {
      button.setAttribute('aria-pressed',String(filters[button.dataset.filter] === button.value));
    }
  }

  function makeFilters(id, key, values) {
    const group = get(id);
    for (const value of ['', ...values]) {
      const button = element('button','',value || '全部');
      button.type = 'button';
      button.dataset.filter = key;
      button.value = value;
      button.onclick = () => { filters[key] = value; render(); };
      group.append(button);
    }
  }

  preview.addEventListener('timeupdate', () => { if (preview.currentTime >= 15) stopPreview(); });
  preview.addEventListener('ended',stopPreview);
  window.addEventListener('pagehide',stopPreview);
  const levels = [...new Set(catalog.map(c => c.level))];
  const sequence = window.Room.levels;
  levels.sort((a,b) => sequence.indexOf(a) - sequence.indexOf(b));
  makeFilters('levels','level',levels);
  makeFilters('interests','interest',[...new Set(catalog.flatMap(c => c.interests))]);
  document.querySelectorAll('[data-route]').forEach(b=>b.onclick=()=>{
    filters.interest=b.dataset.route;filters.level='';render();get('course-list').scrollIntoView({block:'start'});
  });
  const originCourse = new URLSearchParams(location.search).get('from');
  get('back-to-lesson').hidden=!catalog.some(c=>c.id===originCourse);
  if (catalog.some(c => c.id === originCourse)) {
    get('back-to-lesson').href = 'index.html?lesson=' + encodeURIComponent(originCourse);
  }
  render();
})();
