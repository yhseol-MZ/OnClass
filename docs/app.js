import {problem,topics} from './problems.js';
import {rpc} from './api.js';

const root = document.querySelector('#app');
const key = 'onclass.ticket';
let ticket = sessionStorage.getItem(key), state, student, task, feedback;
let page = 'home', kind = 1, busy = false, polling = false, revision = 0, timer;
const today = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
let date = today();
const esc = x => String(x ?? '').replace(/[&<>"']/g,c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const stamp = x => new Date(x).toLocaleString('ko-KR',{dateStyle:'short',timeStyle:'short'});
const recent = list => [...list].sort((a,b) => new Date(b.created)-new Date(a.created));
const teacher = () => state.me.role === 'teacher';
const person = () => teacher() ? state.students.find(s => s.id === student) : state.me;
const mine = list => list.filter(x => x.student === student);
const topic = n => topics.find(t => t.kind === +n);
const active = () => mine(state.tasks).find(t => t.id === task);
const unread = () => state.alerts.filter(a => !a.seen).length;
const btn = (action,label,id='',style='') =>
  `<button type="button" data-do="${action}" data-id="${esc(id)}" class="${style}">${label}</button>`;
const go = (p,label,style='') => btn('go',label,p,style);
const submit = text => `<button class="primary" type="submit">${text}</button>`;
const field = (name,label,value='',attrs='required') =>
  `<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const password = (label='새 비밀번호') => field('password',label,'','type="password" autocomplete="new-password" required');
const count = (n=10) => field('total','문제 수 (1~1,000)',n,'type="number" required min="1" max="1000"');
const empty = text => `<p class="empty">${text}</p>`;
const panel = (title,body,action='') => `<section><div class="row"><h2>${title}</h2>${action}</div>${body}</section>`;
const logo = `<div class="logo"><svg viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="11"/><path d="M8 11q5-1 10 3 5-4 10-3v14q-5-1-10 2-5-3-10-2zM18 14v13"/></svg>OnClass</div>`;
const art = `<svg class="art" viewBox="0 0 400 190" aria-hidden="true">
  <g class="gridlines">${Array.from({length:16},(_,i)=>`<path d="M${i*24+20} 4v180 M6 ${i*12+4}h388"/>`).join('')}</g>
  <circle cx="296" cy="81" r="65"/><path d="M32 156 123 32l51 124zM103 155v-18h19v18M123 32v124" class="fine"/>
  <path d="M16 48Q142 315 366 32" stroke-width="5"/><circle cx="296" cy="110" r="7" class="dot"/>
  <text x="173" y="64">x²</text><text x="320" y="161">π</text></svg>`;

function auth(change=false) {
  return `<main class="auth"><div class="intro">${logo}<div>
    <small>ONCLASS &nbsp; / &nbsp; MATH STUDIO</small>
    <h1>한 문제씩,<br>더 단단한 <em>수학.</em></h1>
    <p>오늘의 과제부터 오답 연습까지 한곳에서 만나요.</p></div>${art}</div>
    <section><form data-action="${change?'password':'login'}">
    <h2>${change?'비밀번호 변경':'로그인'}</h2>
    <p>${change?'새 비밀번호를 설정하고 다시 로그인해 주세요.':'선생님과 학생 모두 같은 곳에서 로그인해요.'}</p>
    ${change ? field('old','현재 비밀번호','','type="password" required autocomplete="current-password"')+password()+password('새 비밀번호 확인').replace('name="password"','name="confirm"')
      : field('login','아이디','','required autocomplete="username" placeholder="아이디 입력"')+
        field('password','비밀번호','','required type="password" autocomplete="current-password" placeholder="비밀번호 입력"')}
    ${submit(change?'변경 후 다시 로그인':'로그인 →')}
    ${change ? state.me.must_change ? btn('logout','로그아웃') : go('home','취소') : '<small>비밀번호를 잊었다면 선생님께 문의해 주세요.</small>'}
    </form></section></main>`;
}

function roster() {
  return panel(`학생 명단 · ${state.students.length}`,`<input type="search" aria-label="학생 검색" placeholder="이름 또는 아이디 검색" id="search">
    ${state.students.map(s=>`<article data-person="${esc(s.name+' '+s.login)}">
      <div class="grow"><strong>${esc(s.name)}</strong> · ${esc(s.login)}
      <small>${esc([s.grade,s.status,s.phone].filter(Boolean).join(' · '))}</small></div>
      ${btn('edit','정보 수정',s.id)}${btn('reset','비밀번호 초기화',s.id)}
      ${btn('detail','학습 보기 →',s.id,'soft')}</article>`).join('') || empty('첫 학생을 등록해 주세요.')}`,
    go('create','＋ 학생 등록','primary'));
}

function profile() {
  const s = page==='create' ? {} : person();
  const form = page==='reset' ? `<p>${esc(s.name)} 학생의 임시 비밀번호를 설정합니다. 다음 로그인 시 비밀번호 변경이 필요합니다.</p>${password('임시 비밀번호')}` :
    `<div class="fields">${s.id?'':field('login','아이디','','required autocomplete="off"')+password('임시 비밀번호')}
    ${field('name','이름',s.name)}${field('phone','연락처',s.phone,'type="tel"')}
    ${field('grade','학년',s.grade,'')}${field('age','나이',s.age,'type="number" min="1"')}
    ${field('status','상태',s.status??'재원','required list="statuses"')}<datalist id="statuses"><option>재원</option><option>휴원</option><option>퇴원</option></datalist>
    ${field('address','주소',s.address,'')}</div>
    <label>상담 메모<textarea name="memo">${esc(s.memo)}</textarea></label>`;
  return panel(({create:'학생 등록',edit:`학생 정보 · ${esc(s.login)}`,reset:'비밀번호 초기화'})[page],
    `<form data-action="${page}">${form}<div class="actions">${go('students','취소')}${submit(page==='reset'?'초기화':'저장')}</div></form>`);
}

function attendance() {
  const rows = mine(state.attendance).sort((a,b)=>b.date.localeCompare(a.date));
  const status = rows.find(a=>a.date===date)?.status;
  return `<div class="split">${panel(teacher()?'출결 기록':'오늘의 출결',teacher()?
    `${field('date','날짜',date,'id="date" type="date" required')}<div class="actions">
    ${['출석','지각','결석','조퇴'].map(v=>btn('attend',v,v,status===v?'primary':'')).join('')}</div><p>상태를 누르면 바로 저장됩니다.</p>`:
    `<h1>${esc(rows.find(a=>a.date===today())?.status || '미기록')}</h1><p>${today()}</p>`)}
    ${panel('출결 이력',rows.map(a=>`<article>${esc(a.date)}<b>${esc(a.status)}</b></article>`).join('')||empty('출결 기록이 없습니다.'))}</div>`;
}

function messages() {
  const list = recent(mine(state.messages)).reverse();
  return list.map(m=>`<div class="bubble ${m.role===state.me.role?'own':''}">
    <small>${m.role==='teacher'?'선생님':'학생'} · ${stamp(m.created)}</small>
    <div>${esc(m.body)}</div></div>`).join('') || empty('첫 메시지를 보내 보세요.');
}
function inbox() {
  return panel(teacher()?`${esc(person().name)} 학생과의 대화`:'선생님과의 대화',
    `<div id="chat" aria-live="polite">${messages()}</div><form data-action="send" class="compose">
    <textarea required name="body" aria-label="메시지" placeholder="메시지를 입력하세요" rows="2"></textarea>${submit('전송')}</form>`);
}
function notices() {
  return state.alerts.length ? recent(state.alerts).map(a=>`<article>
    <div>${esc(a.body)}<small>${stamp(a.created)}</small></div>${a.seen?'':'<b>새 알림</b>'}</article>`).join('') : empty('아직 알림이 없습니다.');
}
function assign() {
  return `<div class="split">${panel('문제 유형',`<div class="choices">${topics.map(t=>btn('kind',
    `<small>${esc(t.level)}</small>${esc(t.title)}`,t.kind,t.kind===kind?'soft':'')).join('')}</div>`)}
    ${panel('미리 보기',`<div class="question">${esc(problem(kind,1))}</div>
    <form data-action="assign"><p>${esc(person().name)} · ${esc(topic(kind).title)}</p>${count()}${submit('과제 배정')}</form>`)}</div>`;
}

function tasks(list) {
  return list.map(t=>`<article><div class="grow">
    <small>${esc(topic(t.kind).level)} · ${stamp(t.created)}</small>
    <strong>${esc(topic(t.kind).title)}</strong>
    <progress value="${+t.done}" max="${+t.total}" aria-label="진행률"></progress>
    <small>${+t.done} / ${+t.total}문제　정답 ${+t.correct} · 오답 ${t.done-t.correct}</small></div>
    ${teacher() || t.done>=t.total ? `<b>${t.done>=t.total?'완료':Math.floor(t.done/t.total*100)+'%'}</b>` :
      btn('solve',t.done?'이어 풀기':'시작하기',t.id,'primary')}
    ${!teacher() && t.wrong ? btn('retry','오답 연습',t.id):''}</article>`).join('') || empty('과제가 없습니다.');
}
function study() {
  const t = active();
  if(!t) return go('tasks','과제 목록으로');
  const title = esc(topic(t.kind).title);
  if(page==='retry') return panel(`${title} · 오답 연습`,
    `<p>같은 유형의 새 문제를 원하는 만큼 반복해서 풀어 보세요.</p>
    <form data-action="practice"><div class="actions">${[100,300].map(n=>btn('preset',n+'문제',n)).join('')}</div>
    ${count(100)}${submit('연습 과제 만들기')}</form>`,go('tasks','목록'));
  const i = feedback ? feedback.index : t.done;
  return panel(title,`<small>${i+1} / ${+t.total}문제</small>
    <progress value="${+t.done}" max="${+t.total}" aria-label="진행률"></progress>
    <div class="question">${esc(problem(t.kind,+t.seed+i))}</div>
    ${feedback ? `<div class="feedback ${feedback.correct?'good':''}" role="status">
      ${feedback.correct?'정답이에요!':`아쉬워요. 정답은 ${esc(feedback.answer)}입니다.`}
      <p>내 답 ${esc(feedback.input)} · 누적 정답 ${+t.correct}개</p></div>
      <div class="actions">${t.wrong?btn('retry','오답 연습',t.id):''}
      ${t.done<t.total ? btn('solve','다음 문제 →',t.id,'primary'):go('tasks','완료 · 목록으로','primary')}</div>` :
    `<form data-action="submit">${field('answer','내 답','','type="number" step="any" required placeholder="숫자로 답을 입력하세요"')}${submit('정답 확인')}</form>`}`,
    go('tasks','목록'));
}

function dashboard() {
  const all = teacher()?state.tasks:mine(state.tasks);
  const done = all.reduce((s,t)=>s+(+t.done),0);
  const correct = all.reduce((s,t)=>s+(+t.correct),0);
  const pending = all.filter(t=>t.done<t.total);
  const stats = [teacher()?['전체 학생',state.students.length+'명']:['완료 과제',all.length-pending.length+'개'],
    ['진행 중 과제',pending.length+'개'],['푼 문제',done+'개'],['정답률',done?Math.round(correct/done*100)+'%':'—']];
  return `<div class="hero"><div><small>${today()}　/　${teacher()?'선생님':'학생'}</small>
    <h1>${esc(state.me.name)}님, 반가워요!</h1>
    ${teacher()?go(student?'assign':'create',student?'＋ 과제 배정':'＋ 학생 등록','primary'):
      pending.length?btn('solve','학습 시작 →',pending[0].id,'primary'):go('tasks','과제 보기','primary')}</div>${art}</div>
    <div class="stats">${stats.map(([k,v])=>`<section><small>${k}</small><strong>${v}</strong></section>`).join('')}</div>
    ${teacher()?roster():panel('진행 중인 과제',tasks(pending),go('tasks','전체 보기'))}`;
}
const pages = {home:dashboard,students:roster,create:profile,edit:profile,reset:profile,
  attendance, messages:inbox, assign, solve:study,retry:study,
  alerts:()=>panel('알림','<div id="alerts">'+notices()+'</div>',btn('read','모두 읽음')),
  tasks:()=>panel('과제 및 진도',tasks(recent(mine(state.tasks))),teacher()?go('assign','＋ 과제 배정','primary'):'')};

function render() {
  if(!state || state.me.must_change || page==='password') {
    root.innerHTML=auth(!!state);
    return;
  }
  const nav = {home:'홈',...(teacher()?{students:'학생 관리',assign:'과제 배정'}:{}),tasks:'과제 및 진도',attendance:'출결',messages:'메시지'};
  const pick = teacher() && ['assign','tasks','attendance','messages'].includes(page);
  root.innerHTML=`<header><div class="wrap row">${logo}<nav>${Object.entries(nav).map(([p,text])=>
    go(p,text,page===p?'current':'')).join('')}</nav><div class="tools">
    ${go('alerts','알림 <b id="badge">'+(unread()||'')+'</b>')}
    <details><summary>내 계정</summary><div><strong>${esc(state.me.name)}</strong>${go('password','비밀번호 변경')}${btn('logout','로그아웃')}</div></details>
    </div></div></header><main class="wrap">
    ${pick && student?`<label class="picker">학생 선택<select id="student">${state.students.map(s=>
      `<option value="${esc(s.id)}" ${s.id===student?'selected':''}>${esc(s.name)} · ${esc(s.login)}</option>`).join('')}</select></label>`:''}
    ${pick&&!student?roster():pages[page]()}</main>`;
  const chat = root.querySelector('#chat');
  if(chat) chat.scrollTop=chat.scrollHeight;
  root.querySelector('[name=answer]')?.focus();
}

const notice = document.createElement('div');
notice.setAttribute('role','status');
document.body.append(notice);
function toast(text) {
  clearTimeout(timer);
  notice.textContent=text;
  timer=setTimeout(()=>notice.textContent='',4500);
}
function clear() {
  sessionStorage.removeItem(key);
  ticket=state=student=task=feedback=null;
  page='home';
  date=today();
  render();
}
async function load() {
  state=await rpc('state',{},ticket);
  student=teacher() ? person()?.id ?? state.students[0]?.id : state.me.id;
  render();
}
async function run(fn) {
  if(busy) return;
  busy=true;
  revision++;
  root.inert=true;
  try { await fn(); }
  catch(error) {
    if(!state || /세션.*만료|로그인.*필요/.test(error.message)) clear();
    toast(error.message);
  } finally { root.inert=false; busy=false; root.querySelector('[name=answer]')?.focus(); }
}
async function mutate(action,data) {
  const result=await rpc(action,data,ticket);
  if(action==='login') {
    ticket=result.ticket;
    sessionStorage.setItem(key,ticket);
  } else if(action==='password') {
    clear();
    return toast('비밀번호가 변경되었습니다. 다시 로그인해 주세요.');
  } else if(action==='submit') {
    const t=active();
    feedback={...result,index:data.index,input:data.answer};
    t.done++;
    if(result.correct) t.correct++;
    else t.wrong=true;
    return render();
  } else {
    if(['create','edit','reset'].includes(action)) page='students';
    if(['assign','practice'].includes(action)) page='tasks';
    toast(({send:'메시지를 보냈습니다.',practice:'연습 과제를 만들었습니다.',assign:'과제를 배정했습니다.'})[action]||'저장했습니다.');
  }
  await load();
}
root.addEventListener('submit',e=>{
  e.preventDefault();
  const action=e.target.dataset.action;
  const data=Object.fromEntries(new FormData(e.target));
  if(action==='password') {
    if(data.password!==data.confirm) return toast('새 비밀번호가 일치하지 않습니다.');
    delete data.confirm;
  }
  if('age' in data) data.age=data.age?Number(data.age):null;
  if('total' in data) data.total=Number(data.total);
  if(['edit','reset'].includes(action)) data.id=student;
  if(action==='assign') Object.assign(data,{student,kind});
  if(action==='send') {
    if(!data.body.trim()) return toast('메시지를 입력해 주세요.');
    data.student=student;
  }
  if(action==='practice') data.id=task;
  if(action==='submit') Object.assign(data,{id:task,index:active().done,answer:Number(data.answer)});
  run(()=>mutate(action,data));
});
root.addEventListener('click',e=>{
  const button=e.target.closest('[data-do]');
  if(!button || busy) return;
  const {do:action,id}=button.dataset;
  if(action==='logout') return run(async()=>{try {await rpc('logout',{},ticket);} finally {clear();}});
  if(action==='attend') return date?run(()=>mutate('attend',{student,date,status:id})):toast('날짜를 선택해 주세요.');
  if(action==='read') return run(()=>mutate('read',{}));
  if(action==='preset') {
    root.querySelector('[name=total]').value=id;
    return;
  }
  if(action==='kind') {
    kind=+id;
    const total=root.querySelector('[name=total]').value;
    render();
    root.querySelector('[name=total]').value=total;
    return;
  }
  if(['edit','reset','detail'].includes(action)) student=id;
  if(['solve','retry'].includes(action)) task=id;
  feedback=null;
  page=action==='go'?id:action==='detail'?'tasks':action;
  render();
  window.scrollTo(0,0);
});
root.addEventListener('change',({target})=>{
  if(target.id==='student') student=target.value;
  else if(target.id==='date') date=target.value;
  else return;
  render();
});
root.addEventListener('input',({target})=>{
  if(target.id==='search') root.querySelectorAll('[data-person]').forEach(el=>{
    el.hidden=!el.dataset.person.toLowerCase().includes(target.value.trim().toLowerCase());
  });
});

// Update live regions only; the active problem and form values belong to the current view.
setInterval(async()=>{
  if(!state || state.me.must_change || busy || polling || document.hidden) return;
  polling=true;
  const version=revision;
  try {
    const next=await rpc('state',{},ticket);
    if(version!==revision || busy) return;
    if(next.me.must_change) {state=next; render(); return;}
    const fresh=recent(next.alerts).find(a=>!a.seen&&!state.alerts.some(old=>old.id===a.id));
    if(fresh) toast(fresh.body);
    const chat=root.querySelector('#chat');
    const changed=chat && JSON.stringify(mine(state.messages))!==JSON.stringify(mine(next.messages));
    if(page==='solve' && active()) {
      const index=next.tasks.findIndex(t=>t.id===task);
      if(index>=0) next.tasks[index]=active();
    }
    state=next;
    const badge=root.querySelector('#badge');
    if(badge) badge.textContent=unread()||'';
    const alerts=root.querySelector('#alerts');
    if(alerts) alerts.innerHTML=notices();
    if(changed) {
      const bottom=chat.scrollHeight-chat.scrollTop-chat.clientHeight<40;
      chat.innerHTML=messages();
      if(bottom) chat.scrollTop=chat.scrollHeight;
    }
  } catch(error) {
    if(version===revision && /세션.*만료|로그인.*필요/.test(error.message)) {clear(); toast(error.message);}
  } finally {polling=false;}
},15000);
if(ticket) {
  root.innerHTML=empty('교실을 불러오는 중…');
  run(load);
} else render();
