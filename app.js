(() => {
  'use strict';
  const { chapters, questions } = window.BANK;
  const { byId, types, marked, pool, shuffle, ordered, draw, round, answered, result, submit } = window.Practice;
  const sync = window.PracticeSync;
  const $ = selector => document.querySelector(selector);
  const app = $('#app'), modal = $('#modal');
  const esc = str => String(str ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const paths = {
    home:'M3 10 12 3l9 7v10H15v-6H9v6H3Z',
    edit:'M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M18 2l4 4-11 11-5 1 1-5Z',
    bookmark:'M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-5-7 5Z',
    history:'M3 11a9 9 0 1 1 2 7M3 4v7h6m3-4v6l3 2',
    user:'M20 21a8 7 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    mail:'M5 5h14q3 0 3 3v9q0 2-3 2H5q-3 0-3-2V8q0-3 3-3ZM2 7l10 7L22 7',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    file:'M5 3h10l5 5v13H5ZM14 3v6h6M9 13h7m-7 4h5',
    library:'M4 4v16M8 4v16m5-16v16m3-15 5 14',
    grid:'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
    shuffle:'M3 6h2q3 0 5 4l4 6q1 2 4 2h3m-3-3 3 3-3 3M3 18h2q3 0 5-4m4-5q2-3 4-3h3m-3-3 3 3-3 3',
    settings:'M3 6h3m5 0h10M3 12h10m5 0h3M3 18h4m5 0h9M11 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M12 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    list:'M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2',
    layers:'m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
    cube:'m12 2 9 5v10l-9 5-9-5V7Zm0 10 9-5m-9 5L3 7m9 5v10',
    monitor:'M4 3h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V5q0-2 2-2ZM12 17v4m-4 0h8',
    brackets:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
    arrow:'M3 12h17m-7-7 7 7-7 7',back:'M21 12H4m7-7-7 7 7 7',
    out:'M6 18 18 6M7 6h11v11',check:'m4 12 5 5L20 6',x:'M6 6l12 12M18 6 6 18',
    down:'m6 9 6 6 6-6', repeat:'M20 9A8.5 8.5 0 1 0 21 15M20 3v6h-6',
    bulb:'M9 17c0-4-4-3-4-9a7 7 0 0 1 14 0c0 6-4 5-4 9ZM10 21h4',
    info:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 11v5m0-9v.3',
    lock:'M5 11h14v10H5Zm3 0V7a4 4 0 0 1 8 0v4m-4 4v2',
    flag:'M5 22V4q4-3 8 0t7 0v10q-3 3-7 0t-8 0',
    chevron:'m9 5 7 7-7 7',plus:'M12 4v16M4 12h16',minus:'M4 12h16',
    terminal:'M4 4h16v16H4ZM8 9l3 3-3 3m5 0h3',
  };
  const icon = (name, size=18) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  const chapterName = c => c.title.replace('（作业补充）', '');
  const labels = { master:'掌握', unsure:'不熟', wrong:'做错' };
  const action = (cmd, label, cls='', attrs='') => `<button type="button" data-action="${cmd}" class="${cls}" ${attrs}>${label}</button>`;
  const opt = (cmd, label, on, attrs='') => action(cmd,label,on?'selected':'',`aria-pressed="${on}" ${attrs}`);
  const notesLink = (id, label='知识点') => `<a class="note-link" data-notes href="#notes/${id}" target="_blank" aria-label="第${id}章知识点，独立窗口">${icon('book',16)}${label}${icon('out',14)}</a>`;
  const defaults = mode => ({ mode, chapter:1, type:types[0], unit:0, count:mode === 'random'?10:0, mixed:mode === 'random', mark:'' });
  let config = defaults('chapter'), filter='all', currentId='', state, status, localChange=false, toastTimer;
  let custom=false, loginEmail='', retryAt=0, loginTimer;
  const latest = () => Object.values(state.rounds).sort((a,b)=>b.updatedAt-a.updatedAt);
  const active = () => state.rounds[currentId];
  const reviewIds = () => questions.filter(q=>marked(state.marks,q.id)).map(q=>q.id);
  const save = (r, marks=state.marks) => {
    localChange=true;
    try { state = sync.saveState({ ...state, rounds:{...state.rounds,[r.id]:r}, marks }); }
    finally { localChange=false; }
  };
  function toast(message) {
    const box=$('#notice');
    box.textContent=message;
    box.classList.add('open');
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>box.classList.remove('open'),2700);
  }
  function showDialog(title, contents, mode='') {
    modal.dataset.mode=mode;
    modal.innerHTML=`<div class="dialog-head"><h2 id="modal-title">${title}</h2>${mode==='import'||mode==='connecting'?'':action('close',icon('x',22),'icon-button','aria-label="关闭"')}</div>${contents}<div class="error" role="alert"></div>`;
    if(!modal.open) modal.showModal();
  }
  const routeName=()=>location.hash.slice(1).split('/')[0]||'home';
  function navigation() {
    const page=routeName(), count=reviewIds().length;
    $('nav').innerHTML=[['home','home','练习首页'],['review','bookmark','待复习'],['history','history','练习记录']].map(([id,img,label])=>
      `<a href="#${id}" ${page===id||page==='round'&&id==='home'?'aria-current="page"':''}>${icon(img)}${label}${id==='review'?`<span class="badge">${count}</span>`:''}</a>`).join('');
  }
  function accountHeader() {
    const logged=status.mode==='account';
    const text = {synced:'已同步',syncing:'同步中',idle:'等待同步',offline:'离线保存',error:'同步异常',loading:'连接中'};
    $('#account').innerHTML=`<span class="account-status">${logged?text[status.sync]:'游客模式'}</span>${action('account',icon(logged?'user':'mail',17)+(logged?'我的账号':'邮箱登录'),'dark small')}`;
    $('#warning').textContent=status.storageProblem?'浏览器无法保存，请检查存储权限和剩余空间。':logged&&status.message?status.message:'';
  }
  function hero() {
    const done = new Set(latest().filter(r=>r.submittedAt).flatMap(r=>r.ids.filter(id=>answered(r,id)))).size;
    return `<section class="banner">
      <div class="course">
        <div class="kicker"><i></i> SOFTWARE TESTING</div>
        <h1>软件测试技术</h1>
        <div class="meta"><span>${icon('book')}${chapters.length} 个章节</span><b></b><span>${icon('grid',17)}${types.length} 种题型</span><b></b><span>${icon('file')}${questions.length} 道题</span></div>
        ${done?`<div class="done">已练 ${done} / ${questions.length} 题<progress value="${done}" max="${questions.length}"></progress></div>`:''}
      </div><img src="study.svg" alt="" class="study">
    </section>`;
  }
  function row(key, title, count, selected, img, n, chapter) {
    return `<div class="choice-row ${selected?'picked':''}">
      <button class="scope" data-action="pick:${key}" aria-pressed="${selected}">
        <span class="tile t${n}">${icon(img,22)}</span>
        <span class="scope-name">${chapter?`<span class="ordinal">第 ${n} 章</span>`:''}${title}</span>
        <span class="qty">${count} 题</span>
      </button>
      ${chapter?notesLink(n):''}
      <span class="radio" aria-hidden="true">${selected?icon('check',14):''}</span>
    </div>`;
  }
  function choices() {
    const bars=[['chapter','book','按专项练'],['type','grid','按题型练'],['random','shuffle','随机抽题']];
    const tabs=bars.map(([tag,img,name])=>opt('mode:'+tag, icon(img,19)+name,config.mode===tag)).join('');
    let list='';
    if(config.mode==='chapter') list=chapters.map(c=>row(c.id,chapterName(c),pool({mode:'chapter',chapter:c.id}).length,config.chapter===c.id,['','book','layers','cube','cube','monitor','brackets'][c.id],c.id,true)).join('');
    if(config.mode==='type') list=types.map((t,i)=>row(i,t,pool({mode:'type',type:t}).length,config.type===t,['list','check','edit','grid','layers'][i],i+1)).join('');
    if(config.mode==='random') list=`<div class="random-copy"><span class="tile t1">${icon('shuffle',25)}</span><h2>全题库随机抽题</h2><p>从 6 个章节中随机抽取，同一轮内题目不重复。</p></div><div class="type-summary">${types.map(t=>`<div>${t}<strong>${pool({mode:'type',type:t}).length} 题</strong></div>`).join('')}</div>`;
    return `<section class="paper choices"><div class="tabs">${tabs}</div><div class="scopes">${list}</div></section>`;
  }
  function nameOf(o) {
    const c=chapters[o.chapter-1];
    if(o.mode==='chapter') return o.unit ? c.units[o.unit-1].name : `第 ${c.id} 章 · ${chapterName(c)}`;
    if(o.mode==='type') return o.type;
    if(o.mode==='random') return '全题库随机抽题';
    return o.mark ? labels[o.mark]+'的题' : '待复习';
  }
  function settings() {
    const c=chapters[config.chapter-1], total=pool(config,state.marks).length;
    const n=config.count||total;
    const picks=total>20?[10,20]:total>10?[5,10]:total>5?[3,5]:[1,2];
    const sub= config.mode==='chapter'
      ? `<div class="select-wrap"><select aria-label="专项范围" id="unit"><option value="0">第 ${c.id} 章 · ${chapterName(c)}（全部）</option>${c.units.map((u,i)=>`<option value="${i+1}" ${config.unit===i+1?'selected':''}>${u.name}（${u.numbers.length} 题）</option>`).join('')}</select>${icon('down')}</div>`
      : `<div class="scope-text">${nameOf(config)}<span>${total} 题</span></div>`;
    return `<aside class="paper settings">
      <h2>${icon('settings',21)}练习设置</h2>
      <div class="setting"><div class="line">${config.mode==='chapter'?'专项范围':'练习范围'}${config.mode==='chapter'?'':notesLink(1,'章节知识点')}</div>${sub}</div>
      <div class="setting"><div class="line">练习题数<span class="muted">共 ${total} 题</span></div>
        <div class="options">${opt('count:0','全部',!custom&&!config.count)}${picks.filter(v=>v<total).map(v=>opt('count:'+v,v+' 题',!custom&&config.count===v)).join('')}${opt('custom','自定义',custom)}</div>
        ${custom?`<input id="quantity" type="number" inputmode="numeric" aria-label="自定义题数" min="1" max="${total}" required value="${n}" placeholder="1 至 ${total}"><div class="error" id="quantity-error"></div>`:''}
      </div>
      <div class="setting"><div class="line">出题顺序</div><div class="options order">${opt('order:0',icon('list')+'原顺序',!config.mixed)}${opt('order:1',icon('shuffle')+'打乱顺序',config.mixed)}</div></div>
      <div class="start-area"><div class="start-buttons">${action('settings',icon('settings',17)+'练习设置','mobile-settings')}${action('start',`开始练习 <span id="start-number">${n} 题</span>${icon('arrow',21)}`,'primary wide',total?'':'disabled')}</div>
        <div class="hint">${icon('lock',15)}整组交卷后查看答案和解析</div></div></aside>`;
  }
  function home() {
    const draft=latest().find(r=>!r.submittedAt);
    app.innerHTML=hero()+(draft?`<a class="continue" href="#round/${draft.id}">${icon('edit')}<strong>继续练习</strong><span>${esc(draft.title)} · 已答 ${draft.ids.filter(id=>answered(draft,id)).length}/${draft.ids.length} 题</span>${icon('arrow')}</a>`:'')+
      `<div class="columns" id="setup">${choices()}${settings()}</div>`;
  }

  function review() {
    const ids=reviewIds();
    if(config.mode!=='review') config=defaults('review');
    if(!pool(config,state.marks).length) config.mark='';
    const scope=pool(config,state.marks);
    if(config.count>scope.length) config.count=0;
    const tabs=['','wrong','unsure'].map(t=>opt('review:'+t,(t?labels[t]:'全部')+' '+pool({mode:'review',mark:t},state.marks).length,config.mark===t,
      t&&!ids.some(id=>state.marks[id].value===t)?'disabled':'')).join('');
    app.innerHTML=`<h1 class="page-title">待复习</h1>`+(ids.length?
      `<div class="columns"><section class="paper"><div class="tabs">${tabs}</div><div class="review-list">${scope.map(q=>
      `<div class="record"><div><span class="tag ${state.marks[q.id].value}">${labels[state.marks[q.id].value]}</span>${esc(q.source)} · ${q.type}
      <div class="excerpt">${q.stem.split('</p>')[0].replace('<p>','')}</div></div>${action('master:'+q.id,'已掌握','minor')}</div>`).join('')}</div></section>${settings()}</div>`:
      empty('暂时没有待复习的题','交卷后，做错的客观题会自动收录。你也可以把任意题标为不熟或做错。'));
  }
  function empty(title,subtitle) {
    return `<div class="empty paper">${icon('book',36)}<h2>${title}</h2><p>${subtitle}</p><a class="dark" href="#home">去练习${icon('arrow')}</a></div>`;
  }
  function historyPage() {
    app.innerHTML=`<h1 class="page-title">练习记录</h1>`+(latest().length?
      `<section class="paper history">${latest().map(r=>`<div class="record"><a href="#round/${r.id}">
        <div><strong>${esc(r.title)}</strong><p>${new Date(r.updatedAt).toLocaleString('zh-CN',{hour12:false})} · 已答 ${r.ids.filter(id=>answered(r,id)).length} / ${r.ids.length} 题</p></div>
        <span class="minor">${r.submittedAt?'查看解析':'继续练习'}${icon('chevron',15)}</span></a>${action('remove:'+r.id,icon('x',17),'icon-button','aria-label="删除此轮记录"')}</div>`).join('')}</section>`:
      empty('还没有练习记录','开练后会自动保存，随时可以回来接着做。'));
  }
  let readingScale=100;
  function scaleNotes(value) {
    const page=$('.notes-body');
    const top=$('.notes-head').getBoundingClientRect().bottom;
    const anchor=[...page.children].find(el=>el.getBoundingClientRect().bottom>top);
    const offset=anchor?.getBoundingClientRect().top;
    readingScale=Math.min(200,Math.max(70,value));
    page.style.zoom=readingScale+'%';
    const [minus,reset,plus]=document.querySelectorAll('.notes-zoom button');
    minus.disabled=readingScale===70;
    plus.disabled=readingScale===200;
    reset.textContent=readingScale+'%';
    if(anchor) window.scrollBy(0,anchor.getBoundingClientRect().top-offset);
  }
  function notes(id) {
    const c=chapters[id-1]||chapters[0];
    document.title=chapterName(c)+' · 章节知识点';
    app.innerHTML=`<div class="notes-head"><span>${icon('book',22)}章节知识点</span><div class="select-wrap"><select aria-label="切换知识点章节" id="chapter-switch">${chapters.map(v=>`<option value="${v.id}" ${v===c?'selected':''}>第 ${v.id} 章 · ${chapterName(v)}</option>`).join('')}</select>${icon('down')}</div>
      <div class="notes-zoom" role="group" aria-label="知识点缩放">
        ${action('scale:-10',icon('minus'),'','aria-label="缩小" title="缩小"')}
        ${action('scale:0','100%','','aria-label="还原为 100%" title="还原为 100%"')}
        ${action('scale:10',icon('plus'),'','aria-label="放大" title="放大"')}
      </div></div>
      <article class="paper notes-body rich"><h1>第 ${c.id} 章　${c.title}</h1>
      <div class="toc">${c.units.map((u,i)=>action('unit:'+i,u.name)).join('')}</div>${c.knowledge}</article>`;
    scaleNotes(readingScale);
  }
  function openNotes(link) {
    const win=window.open(link.href,'software-testing-notes','popup,width=830,height=860,resizable=yes,scrollbars=yes');
    if(win) win.focus();
    else showDialog('章节知识点',`<iframe title="章节知识点" src="${esc(link.href)}"></iframe>`,'notes');
  }

  const markButtons = id => `<div class="mark-row" data-mark="${id}"><strong>掌握情况</strong>${Object.entries(labels).map(([v,name])=>opt('mark:'+id+':'+v,icon({master:'check',wrong:'x',unsure:'bookmark'}[v],16)+name,state.marks[id]?.value===v,`data-value="${v}"`)).join('')}</div>`;
  function card(q, r, i) {
    const done=!!r.submittedAt, value=r.answers[q.id]||'', tag=result(r,q.id);
    const input=q.options.length?`<div class="answers ${q.type==='判断题'?'judge':''}">${q.options.map(o=>{
      const picked=o.key===value;
      const style=done&&q.correct===o.key?'right':done&&picked?'bad':picked?'chosen':'';
      return action('answer:'+q.id+':'+o.key,
        `<span class="key">${o.key}</span><span>${o.html}</span>${picked?icon(done&&style==='bad'?'x':'check',19):''}`,
        style,`aria-pressed="${picked}" ${done?'disabled':''}`);
    }).join('')}</div>`:done?`<div class="yours"><b>你的作答</b><div>${answered(r,q.id)?esc(value):'未作答'}</div></div>`:
      `<textarea aria-label="第 ${i+1} 题作答区" data-id="${q.id}" rows="${q.type==='简答题'?4:7}" placeholder="${q.type==='简答题'?'在这里写下你的答案…':'写下解题过程和结果，可分行输入…'}">${esc(value)}</textarea>`;
    return `<article class="paper q-card" id="q-${q.id}" tabindex="-1">
      <div class="q-head"><strong>${String(i+1).padStart(2,'0')}</strong><span class="tag">${q.type}</span><span class="q-source">${esc(q.source)}</span>${notesLink(q.chapter)}</div>
      <div class="rich stem">${q.stem}</div>${input}
      ${done?`<section class="solution"><div class="solution-top"><h3>参考答案</h3><span class="tag ${tag==='正确'?'master':tag==='错误'?'wrong':'unsure'}">${tag}</span></div>
        <div class="rich model">${q.answer}</div>
        <h3>详细解析</h3><div class="rich">${q.explanation}</div>
        <div class="focus mistake"><h3>易错点</h3><div class="rich">${q.mistake}</div></div>
        <div class="focus keypoint"><h3>重点与难点</h3><div class="rich">${q.point}</div></div>
        <p class="source">${esc(q.title)}</p>${markButtons(q.id)}</section>`:''}
    </article>`;
  }
  function visibleIds(r) {
    return r.ids.filter(id=>filter==='all'||(filter==='blank'?!answered(r,id):marked(state.marks,id)));
  }
  function sheet(r) {
    const blank=r.ids.filter(id=>!answered(r,id)), done=!!r.submittedAt;
    const count=r.ids.length, pending=r.ids.filter(id=>marked(state.marks,id));
    const total=r.ids.filter(id=>byId.get(id).correct).length;
    const right=r.ids.filter(id=>result(r,id)==='正确').length;
    const visible=new Set(visibleIds(r));
    const grid=r.ids.map((id,i)=>{
      const tag=result(r,id);
      const mark=done && state.marks[id]?.value;
      const color=({master:'right',unsure:'unsure',wrong:'bad'})[mark] ||
        (tag==='正确'?'right':tag==='错误'?'bad':tag==='未作答'?'blank':'filled');
      const label=`第 ${i+1} 题，${tag}${mark?'，'+labels[mark]:''}`;
      return action('jump:'+id,i+1,`num ${color}`,`aria-label="${label}" title="${label}" ${visible.has(id)?'':'hidden'}`);
    }).join('');
    return `<div class="sheet-summary"><div class="line"><h2>${done?'交卷结果':'答题卡'}</h2>
      <span>已答 <strong>${count-blank.length}</strong> / ${count}</span></div>
      <progress value="${count-blank.length}" max="${count}"></progress>
      ${done?`<p>${total?'客观题答对 '+right+' / '+total+' 题':''}${total&&count!==total?'　':''}${count!==total?'主观题 '+(count-total)+' 题自评':''}</p>`:
      action('blank',blank.length?'还有 '+blank.length+' 题未答 · 跳至未答题 '+icon('arrow',16):'已全部作答 '+icon('check',16),'jump-blank',blank.length?'':'disabled')}</div>
      ${done?`<div class="filters">${opt('filter:all','全部 '+count,filter==='all')}${opt('filter:blank','未作答 '+blank.length,filter==='blank')}${opt('filter:review','待复习 '+pending.length,filter==='review')}</div>`:''}
      <details class="answer-nav" ${window.matchMedia('(min-width: 881px)').matches?'open':''}><summary>按题号跳转 ${icon('down',16)}</summary>
      <div class="numbers">${grid}</div></details>
      <div class="sheet-actions">${done?action('retry',icon('repeat')+'再练一次','primary wide')+
        (r.options.mode!=='review'&&r.ids.length<pool(r.options,state.marks).length?action('redraw',icon('shuffle')+'重新抽题','secondary wide'):'')+
        (pending.length?action('pending','只练待复习（'+pending.length+'）','minor wide'):''):
        action('submit','整组交卷'+icon('arrow'),'primary wide')} </div>`;
  }
  function renderRound(r) {
    const shown=new Set(visibleIds(r));
    app.innerHTML=`<div class="round-head"><a href="#home" class="minor">${icon('back',17)}返回首页</a><h1>${esc(r.title)}</h1><span>${r.ids.length} 题</span></div>
      <div class="columns quiz"><aside class="paper sheet">${sheet(r)}</aside>
      <div class="questions">${shown.size?r.ids.map((id,i)=>shown.has(id)?card(byId.get(id),r,i):'').join(''):`<div class="paper empty">当前筛选下没有题目。${action('filter:all','查看全部','secondary')}</div>`}
      <div class="bottom">${action('top','回到顶部','secondary')}${r.submittedAt?action('retry','再练一次','primary'):action('submit','整组交卷','primary')}</div></div></div>`;
  }
  function scrollToId(id) {
    const el=$('#q-'+id);
    if(!el) return;
    if(window.matchMedia('(max-width: 880px)').matches) $('.answer-nav').open=false;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'start'});
    el.classList.remove('flash');
    requestAnimationFrame(()=>el.classList.add('flash'));
  }
  function answer(id, value) {
    const r=active();
    if(!r||r.submittedAt) return;
    const a={...r.answers,[id]:value};
    if(value==='') delete a[id];
    save({...r,answers:a,updatedAt:Date.now()});
    const next=active();
    if(!next||next.submittedAt) return render();
    const wasOpen=$('.answer-nav').open, scroll=$('.numbers').scrollTop;
    $('.sheet').innerHTML=sheet(next);
    $('.answer-nav').open=wasOpen;
    $('.numbers').scrollTop=scroll;
  }
  function begin(ids,title,options) {
    const next=round(ids,title,options);
    save(next);
    modal.close();
    location.hash='round/'+next.id;
  }
  function askSubmit(r) {
    const blank=r.ids.filter(id=>!answered(r,id)).length;
    showDialog('确认整组交卷？',`<p>共 ${r.ids.length} 题，已答 ${r.ids.length-blank} 题。${blank?`还有 <strong>${blank} 题未作答</strong>，可以留空交卷。`:''}</p><p>交卷后可查看全部答案和解析，本轮作答将锁定。</p>
      <div class="dialog-actions">${action(blank?'firstBlank':'close',blank?'检查未答题':'继续作答','secondary')}${action('confirm','确认交卷','primary')}</div>`,'submit');
  }
  function redo(pendingOnly) {
    showDialog(pendingOnly?'只练本组待复习题':'再练一次',`<p>新一轮将清空作答、隐藏答案，原记录仍可查看。</p>
      ${action('again:original',icon('list')+'按原顺序重练','primary wide')}${action('again:mixed',icon('shuffle')+'打乱顺序重练','secondary wide')}`,pendingOnly?'pending':'retry');
  }

  function accountDialog() {
    if(status.mode==='guest') {
      if(!status.configured) {
        showDialog('邮箱登录',`<p>当前是本地版，游客进度保存在这个浏览器中。请在在线版登录并同步。</p>
          <a class="primary" href="https://bitong198789-crypto.github.io/software-testing-practice/" target="_blank" rel="noopener">打开在线版${icon('out')}</a>`);
        return;
      }
      showDialog('邮箱登录',`<p>登录后可以在手机和电脑上继续练习。游客进度由你选择是否导入。</p>
        <form id="login">
          <label>邮箱地址<input required name="email" type="email" autocomplete="email" maxlength="254" placeholder="输入邮箱地址" value="${esc(loginEmail)}"></label>
          <label>验证码<span class="otp"><input required name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="6 位验证码">${action('code','获取验证码','secondary')}</span></label>
          <p id="sent" role="status"></p><button class="primary wide">登录并同步</button>
        </form>`,'login');
      if(retryAt>Date.now()) countdown();
      return;
    }
    const account=`<p class="mail-address">${esc(status.email)}</p>`;
    if(status.mode==='import'){
      showDialog('导入游客进度？',account+`<p>本机有 ${status.guestRecords} 条游客记录。${status.accountRecords?`账号中已有 ${status.accountRecords} 条记录。合并会保留两边的练习轮次，同题标记以最近一次修改为准。`:'账号暂无练习记录。'}游客记录仍会保存在本机。</p>
        ${action('import:merge',status.accountRecords?'合并两边记录':'导入游客进度','primary wide')}
        ${action('import:accountOnly','只使用账号记录','secondary wide')}${action('logout','返回游客模式','minor wide')}`,'import');
      return;
    }
    showDialog(status.mode==='connecting'?'正在读取账号进度':'我的账号',account+`<p>${esc(status.message||({synced:'练习记录已同步。',syncing:'正在同步…',loading:'正在连接…',idle:'正在等待同步…'}[status.sync]||''))}</p>
      ${action('sync','重新同步','secondary wide')}${action('logout','退出登录','minor wide')}
      <p class="hint">同一浏览器上使用该账号服务的课程会一同退出。</p>`,status.mode);
  }
  function countdown() {
    clearInterval(loginTimer);
    const tick=()=>{
      const b=$('[data-action="code"]');
      if(!b) return clearInterval(loginTimer);
      const left=Math.ceil((retryAt-Date.now())/1000);
      b.disabled=left>0;
      b.textContent=left>0?left+' 秒后重发':'重新发送';
      if(left<=0) clearInterval(loginTimer);
    };
    tick();
    loginTimer=setInterval(tick,1000);
  }
  async function runAccount(cmd, arg, button) {
    const form=$('#login');
    const err=$('#modal .error');
    err.textContent='';
    button.disabled=true;
    try {
      if(cmd==='code'){
        const email=form.elements.email;
        if(!email.reportValidity()) return;
        loginEmail=email.value.trim();
        await sync.sendCode(loginEmail);
        if($('#login')===form) $('#sent').textContent='验证码已发送，请查看邮箱。';
        retryAt=Date.now()+60000;
        countdown();
      }else if(cmd==='login'){
        await sync.verifyCode(form.elements.email.value, form.elements.code.value);
        loginEmail='';
        retryAt=0;
      }else if(cmd==='logout') await sync.signOut();
      else if(cmd==='sync') { await sync.retry(); if(modal.open) accountDialog(); }
      else if(cmd==='import') await sync.importGuest(arg);
    } catch(e) { err.textContent=e.message; }
    finally {if(cmd!=='code'||retryAt<=Date.now()) button.disabled=false;}
  }
  function render() {
    const page=routeName(), id=location.hash.split('/')[1];
    document.body.classList.toggle('reading', page==='notes');
    document.title='软件测试技术 · 期末练习站';
    if(page==='notes') return notes(Number(id));
    navigation();
    currentId=page==='round'&&Object.hasOwn(state.rounds,id)?id:'';
    if(page==='round'){
      if(active()) return renderRound(active());
      app.innerHTML=empty('当前没有这轮练习','请在练习记录中选择已有的轮次。');
    } else if(page==='history') historyPage();
    else if(page==='review') review();
    else {
      if(config.mode==='review') config=defaults('chapter');
      home();
    }
  }
  function route() {
    if(modal.open&&!['import','connecting'].includes(modal.dataset.mode)) modal.close();
    if((routeName()==='review') !== (config.mode==='review')) custom=false;
    if(routeName()!=='review' && config.mode==='review') config=defaults('chapter');
    filter='all';
    render();
    window.scrollTo(0,0);
  }
  function validateCount() {
    const input=$('#quantity');
    if(!input) return true;
    const valid=input.validity.valid&&Number.isInteger(input.valueAsNumber);
    $('#quantity-error').textContent=valid?'':`请输入 1 至 ${input.max} 之间的整数。`;
    $('[data-action="start"]').disabled=!valid;
    $('#start-number').textContent=valid?input.valueAsNumber+' 题':'';
    if(valid) config.count=input.valueAsNumber;
    return valid;
  }
  function mark(id,value) {
    const marks={...state.marks,[id]:{value,updatedAt:Date.now()}};
    localChange=true;
    try { state=sync.saveState({...state,marks}); } finally { localChange=false; }
    navigation();
    if(routeName()==='review') return review();
    const r=active();
    if(filter==='review'&&!marked(marks,id)){
      const i=r.ids.indexOf(id);
      const ids=visibleIds(r);
      renderRound(r);
      if(ids.length) scrollToId(ids.find(o=>r.ids.indexOf(o)>i)||ids.at(-1));
      else window.scrollTo(0,0);
    }else {
      $('[data-mark="'+id+'"]').outerHTML=markButtons(id);
      const open=$('.answer-nav').open, pos=$('.numbers').scrollTop;
      $('.sheet').innerHTML=sheet(r);
      $('.answer-nav').open=open;
      $('.numbers').scrollTop=pos;
    }
  }
  function click(button) {
    const [cmd,arg,detail]=button.dataset.action.split(':');
    if(cmd==='scale') return scaleNotes(Number(arg)?readingScale+Number(arg):100);
    if(cmd==='unit') return window.scrollBy(0,document.querySelectorAll('.notes-body h3')[Number(arg)].getBoundingClientRect().top-$('.notes-head').offsetHeight-10);
    const r=active();
    switch(cmd) {
      case 'mode': config=defaults(arg); custom=false; return home();
      case 'pick':
        if(config.mode==='chapter') { config.chapter=Number(arg); config.unit=0; }
        else config.type=types[Number(arg)];
        config.count=0; custom=false; return home();
      case 'order':
        if(!validateCount()) return;
        config.mixed=arg==='1'; break;
      case 'count': config.count=Number(arg); custom=false; break;
      case 'custom':
        custom=true;
        config.count=config.count||pool(config,state.marks).length;
        $('.settings').outerHTML=settings();
        $('#quantity').focus();
        $('#quantity').select();
        return;
      case 'settings': return $('.settings').scrollIntoView({block:'start'});
      case 'start':
        if(validateCount()) begin(draw(config,state.marks),nameOf(config),config);
        return;
      case 'answer': {
        if(!r||r.submittedAt) return;
        const value=r.answers[arg]===detail?'':detail;
        answer(arg,value);
        if(active()&&!active().submittedAt){
          for(const o of button.parentNode.querySelectorAll('button')){
            const on=!!value&&o===button;
            o.classList.toggle('chosen',on);
            o.setAttribute('aria-pressed',String(on));
            o.querySelector(':scope > svg')?.remove();
            if(on) o.insertAdjacentHTML('beforeend',icon('check',19));
          }
        }
        return;
      }
      case 'jump': return scrollToId(arg);
      case 'firstBlank': case 'blank': {
        const blanks=r.ids.filter(id=>!answered(r,id));
        modal.close();
        if(blanks.length) scrollToId(cmd==='firstBlank'?blanks[0]:blanks.find(id=>$('#q-'+id).getBoundingClientRect().top>180)||blanks[0]);
        return;
      }
      case 'submit': if(!r.submittedAt) askSubmit(r); return;
      case 'confirm': {
        if(!r||r.submittedAt) return;
        const out=submit(r,state.marks);
        save(out.round,out.marks);
        modal.close(); filter='all'; render(); window.scrollTo(0,0); return;
      }
      case 'filter': filter=arg; renderRound(r); window.scrollTo(0,0); return;
      case 'retry': case 'pending': return redo(cmd==='pending');
      case 'again': {
        const subset=modal.dataset.mode==='pending';
        const ids=subset?r.ids.filter(id=>marked(state.marks,id)):r.ids;
        if(!ids.length) {modal.close();render();return;}
        const mixed=arg==='mixed';
        return begin(mixed?shuffle(ids):ordered(ids),subset?'本组待复习':r.title,{...(subset?defaults('review'):r.options),mixed});
      }
      case 'redraw': return begin(draw(r.options,state.marks,r.ids),r.title,r.options);
      case 'review': config=defaults('review'); config.mark=arg||''; custom=false; return review();
      case 'master': return mark(arg,'master');
      case 'mark': return mark(arg,detail);
      case 'remove': return showDialog('删除这轮练习？',`<p>将删除这一轮的作答和交卷记录，保留各题的复习标记。</p><div class="dialog-actions">${action('close','取消','secondary')}${action('removeYes:'+arg,'确认删除','dark')}</div>`);
      case 'removeYes': sync.deleteRound(arg); modal.close(); render(); return;
      case 'account': return accountDialog();
      case 'logout': case 'import': case 'sync': case 'code': return runAccount(cmd,arg,button);
      case 'top': return window.scrollTo(0,0);
      case 'close': return modal.close();
      default:return;
    }
    $('.settings').outerHTML=settings();
  }
  document.addEventListener('click',event=>{
    const link=event.target.closest('[data-notes]');
    if(link) { event.preventDefault(); openNotes(link); return; }
    const button=event.target.closest('button[data-action]');
    if(button&&!button.disabled) click(button);
    if(event.target.matches('.rich figure img')){
      showDialog('放大查看',`<div class="zoom">${event.target.outerHTML}</div>`,'zoom');
    }
  });
  document.addEventListener('change',event=>{
    if(event.target.id==='unit'){
      config.unit=Number(event.target.value);
      config.count=0; custom=false;
      $('.settings').outerHTML=settings();
    }
    if(event.target.id==='chapter-switch') location.hash='notes/'+event.target.value;
  });
  document.addEventListener('input',event=>{
    const el=event.target;
    if(el.matches('textarea[data-id]')) answer(el.dataset.id,el.value);
    if(el.id==='quantity') validateCount();
  });
  document.addEventListener('submit',event=>{
    event.preventDefault();
    if(event.target.id==='login') runAccount('login','',event.submitter||$('#login button:last-child'));
  });
  modal.addEventListener('cancel',e=>{if(['import','connecting'].includes(modal.dataset.mode)) e.preventDefault();});
  window.addEventListener('hashchange',route);
  if(routeName()==='notes'){
    render();
    return;
  }
  sync.subscribe((updated, next)=>{
    const changed=state!==updated;
    const switched=status&&status.mode!==next.mode;
    state=updated;status=next;
    accountHeader();
    if(['connecting','import'].includes(status.mode)){
      accountDialog();return;
    }
    if(switched){
      modal.close();
      if(currentId&&!active()) history.replaceState(null,'','#home');
      filter='all'; render();
      toast(status.mode==='account'?'已切换到账号进度':'已切换到游客模式');
    }else if(changed&&!localChange){
      if(modal.open&&['submit','pending','retry'].includes(modal.dataset.mode)) modal.close();
      if(currentId&&active()&&!active().submittedAt&&document.activeElement.matches('textarea')){
        const el=document.activeElement, id=el.dataset.id, pos=el.selectionStart;
        render();
        const nextEl=$('textarea[data-id="'+id+'"]');
        nextEl?.focus({preventScroll:true});
        nextEl?.setSelectionRange(pos,pos);
      }else render();
    }
  });
  sync.initialize();
})();
