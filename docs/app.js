import {problem,topics} from './problems.js';
import {rpc,project,publishable} from './api.js';
import {mountExam} from './exam.js';
import {mountLive} from './live.js';
import {clearAI,mountAI,scan} from './ai.js';
import {explain} from './solutions.js';
import {figure,hasFigure} from './figures.js';
import {paperHeader,printFields} from './paper.js';
import {addressFields,packAddress,searchAddress} from './address.js';

const root = document.querySelector('#app');
const key = 'onclass.ticket';
let ticket = sessionStorage.getItem(key), state, student, task, detail, cleanup;
let logPage=1, query='', historyPage=1;
const call=(action,payload)=>rpc(action,payload,ticket);
let page = 'home', kind = 1, busy = false, polling = false, revision = 0, timer;
const today = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
let date = today();
const esc = x => String(x ?? '').replace(/[&<>"']/g,c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const stamp = x => new Date(x).toLocaleString('ko-KR',{dateStyle:'short',timeStyle:'short'});
const recent = list => [...list].sort((a,b) => new Date(b.created)-new Date(a.created));
const teacher = () => state.me.role === 'teacher';
const viewer = () => state?.me.read_only===true;
const person = () => teacher() ? state.students.find(s => s.id === student) : state.me;
const mine = list => list.filter(x => x.student === student);
const topic = n => topics.find(t => t.kind === +n);
const active = () => mine(state.tasks).find(t => t.id === task);
const unread = () => state.alerts.filter(a => !a.seen).length;
const btn = (action,label,id='',style='') =>
  viewer() && (['edit','reset','attend','read'].includes(action)||action==='go'&&id==='create')?'':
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
      <div class="grow">${btn('card',esc(s.name),s.id,'soft')} · ${esc(s.login)} ${s.hidden?'비공개':''}
      <small>${esc([s.grade,s.status,s.phone].filter(Boolean).join(' · '))}</small></div>
      ${btn('edit','정보 수정',s.id)}${btn('reset','비밀번호 초기화',s.id)}
      ${btn('detail','시험 기록 →',s.id,'soft')}</article>`).join('') || empty('첫 학생을 등록해 주세요.')}`,
    go('create','＋ 학생 등록','primary'));
}

function profile() {
  const s = page==='create' ? {} : detail||person();
  const form = page==='reset' ? `<p>${esc(s.name)} 학생의 임시 비밀번호를 설정합니다. 다음 로그인 시 비밀번호 변경이 필요합니다.</p>${password('임시 비밀번호')}` :
    `<div class="fields">${s.id?'':field('login','아이디','','required autocomplete="off"')+password('임시 비밀번호')}
    ${field('name','이름',s.name)}${field('phone','연락처',s.phone,'type="tel"')}
    ${field('grade','학년',s.grade,'')}${field('age','나이',s.age,'type="number" min="1"')}
    ${field('status','상태',s.status??'재원','required list="statuses"')}<datalist id="statuses"><option>재원</option><option>휴원</option><option>퇴원</option></datalist>
    ${field('valid_from','로그인 시작일',s.valid_from,'type="date"')}
    ${field('valid_until','로그인 종료일 (당일 포함)',s.valid_until,'type="date"')}
    <label>개인정보 공개 범위<select name="hidden"><option value="false">담당 교사 명단에 표시</option><option value="true" ${s.hidden?'selected':''}>비공개 · 상세 카드에서만 확인</option></select></label>
    ${addressFields(s.address,esc)}</div>
    <label>상담 메모<textarea name="memo">${esc(s.memo)}</textarea></label>`;
  return panel(({create:'학생 등록',edit:`학생 정보 · ${esc(s.login)}`,reset:'비밀번호 초기화'})[page],
    `<form data-action="${page}">${form}<div class="actions">${go('students','취소')}${submit(page==='reset'?'초기화':'저장')}</div></form>`);
}

function card(){
  const s=detail;
  return panel(`${esc(s.name)} · ${esc(s.login)}`,`<div class="fields">${[
    ['가입일',s.joined||'기존 계정 · 기록 없음'],['로그인 기간',`${s.valid_from||'제한 없음'} ~ ${s.valid_until||'제한 없음'}`],
    ['상태',[s.grade,s.status,s.hidden?'비공개':''].filter(Boolean).join(' · ')],['나이',s.age],['연락처',s.phone],['주소',s.address],['상담 메모',s.memo],
    ['출석 (최근 90일)',mine(state.attendance).filter(d=>d.status==='출석').length+'일']
  ].map(([k,v])=>`<div><small>${k}</small>${esc(v||'—')}</div>`).join('')}</div>
    <div class="actions">${btn('edit','정보 수정',s.id)}${btn('detail','회차별 시험 기록',s.id,'primary')}</div>`,go('students','명단'));
}
function attendance() {
  const rows = mine(state.attendance).sort((a,b)=>b.date.localeCompare(a.date));
  if(teacher())return panel('날짜별 출석부',`${field('date','날짜',date,'id="date" type="date" required')}<div id="roll">불러오는 중…</div>`);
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
  if(viewer())return panel('메시지 · 읽기 전용',`<div id="chat">${messages()}</div>`);
  return panel(teacher()?`${esc(person().name)} 학생과의 대화`:'선생님과의 대화',
    `<div id="chat" aria-live="polite">${messages()}</div><form data-action="send" class="compose">
    <textarea required name="body" aria-label="메시지" placeholder="메시지를 입력하세요" rows="2"></textarea>${submit('전송')}</form>`);
}
function notices() {
  return state.alerts.length ? recent(state.alerts).map(a=>`<article>
    <div>${esc(a.body)}<small>${stamp(a.created)}</small></div>${a.seen?'':'<b>새 알림</b>'}</article>`).join('') : empty('아직 알림이 없습니다.');
}
const preview = new URLSearchParams(location.search).has('bank');
let sample=1, group='전체', keyword='';
const label=t=>[t.level,t.band,t.difficulty||'기본',t.style&&t.style+'형',hasFigure(t.kind)&&'그림 문제'].filter(Boolean).join(' · ');
const sampleQuestion=()=>esc(problem(kind,sample))+figure(kind,sample);
function choices(){
  const found=topics.filter(t=>(group==='전체'||label(t).includes(group)) &&
    `${label(t)} ${t.title} ${problem(t.kind,1)}`.includes(keyword.trim()));
  return found.map(t=>btn('kind',`<small>${label(t)}</small>${esc(t.title)}`,t.kind,t.kind===kind?'soft':'')).join('')||empty('검색 결과가 없습니다.');
}
function assign() {
  const canAssign=!preview&&!viewer()&&student;
  const controls=`<form data-action="${canAssign?'assign':'paper'}">
    ${field('title','시험명',topic(kind).title,'required maxlength="200"')}${count()}
    <div id="paper-settings"></div>
    ${btn('paper','빈 시험지 인쇄 / PDF 저장','','primary')}
    <small>학생 배정 없이 현재 예시부터 출력합니다. 인쇄 대상에서 ‘PDF로 저장’을 선택할 수 있습니다.</small>
    ${canAssign?submit(`${esc(person().name)} 학생에게 별도 과제 배정`):!preview&&!viewer()?go('create','학생 등록 후 배정'):''}</form>`;
  return `<div class="split bank">${panel(`문제은행 · ${topics.length}유형`,`
    <select id="band" aria-label="학교급·권장 학년·난이도">${['전체','그림 문제','초등','1~2학년','3~4학년','5~6학년','중등','고등','기본','발전','심화','수능형','모의고사형'].map(g=>`<option ${group===g?'selected':''}>${g}</option>`).join('')}</select>
    <input id="keyword" type="search" aria-label="문제 검색" placeholder="유형이나 문제 내용 검색" value="${esc(keyword)}">
    <div class="choices">${choices()}</div>`)}
    ${panel(esc(topic(kind).title),`<small>${label(topic(kind))} · 자체 제작 · 예시 문제</small>
    <div class="question">${sampleQuestion()}</div>
    ${btn('sample','다른 변형 보기','','soft')}${controls}`)}</div>`;
}

function printBank(form){
  if(!form.reportValidity())return;
  const total=form.elements.total.valueAsNumber;
  const title=form.elements.title.value.trim()||topic(kind).title;
  const section=document.createElement('section');
  section.className='exam bank-print';
  section.innerHTML=`<div class="exam-paper">
    ${Array.from({length:total},(_,i)=>`<div class="exam-item"><div class="exam-prompt">${i+1}. ${esc(problem(kind,sample+i))}${figure(kind,sample+i)}</div><div class="exam-line">답:</div></div>`).join('')}</div>`;
  section.firstElementChild.prepend(paperHeader(form,title,total));
  document.body.append(section);
  const old=document.title;
  document.title=title;
  window.addEventListener('afterprint',()=>{section.remove();document.title=old;},{once:true});
  window.print();
}
function tasks(list) {
  const rounds=new Map(recent(mine(state.tasks)).reverse().map((t,i)=>[t.id,i+1]));
  return list.map(t=>`<article><div class="grow">
    <small>${rounds.get(t.id)}회 · 배정 ${stamp(t.created)} · ${esc(t.difficulty)}</small>
    <strong>${esc(t.title||topic(t.kind).title)}</strong>
    <progress value="${+t.done}" max="${+t.total}" aria-label="진행률"></progress>
    ${t.done===t.total?`<b>${Math.round(100*t.correct/t.total)}점</b> · 정답 ${t.correct}/${t.total} · 오답 ${t.total-t.correct}<small>${t.graded_at?stamp(t.graded_at)+' · '+esc(t.source):'이전 기록 · 채점일 미상'}</small>`:`<small>${t.total}문항 · 미완료</small>`}</div>
    ${btn('solve',t.done===t.total?'시험지 · 답안 보기':viewer()?'시험지 보기':teacher()?'인쇄 · 채점':'시험 보기',t.id,'primary')}
    ${!teacher() && t.done===t.total && t.wrong && !t.custom ? btn('retry','오답 연습',t.id):''}</article>`).join('') || empty('과제가 없습니다.');
}
function pager(action,n,total,size){
  const last=Math.max(1,Math.ceil(total/size));
  return `<div class="actions">${n>1?btn(action,'이전',n-1):''}<small>${n} / ${last} 페이지 · 총 ${total}건</small>${n<last?btn(action,'다음',n+1):''}</div>`;
}
function historyPanel(){
  const list=recent(mine(state.tasks)),graded=list.filter(t=>t.done===t.total);
  const avg=graded.length?Math.round(graded.reduce((sum,t)=>sum+t.correct/t.total*100,0)/graded.length)+'점':'—';
  return panel(`${esc(person().name)} · 시험 기록`,`<p>배정 순으로 회차 부여 · 채점 완료 ${graded.length}회 · 평균 ${avg}</p>`+
    tasks(list.slice((historyPage-1)*10,historyPage*10))+pager('historypage',historyPage,list.length,10),teacher()&&!viewer()?go('assign','＋ 과제 배정','primary'):'');
}
const slot=()=>'<div id="module"></div>';
function study() {
  const t = active();
  if(!t) return go('tasks','과제 목록으로');
  const title = esc(topic(t.kind).title);
  if(page==='retry') return panel(`${title} · 오답 연습`,
    `<p>같은 유형의 새 문제를 원하는 만큼 반복해서 풀어 보세요.</p>
    <form data-action="practice"><div class="actions">${[100,300].map(n=>btn('preset',n+'문제',n)).join('')}</div>
    ${count(100)}${submit('연습 과제 만들기')}</form>`,go('tasks','목록'));
  return slot();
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
    ${viewer()?go('tasks','시험 기록 보기','primary'):teacher()?go(student?'assign':'create',student?'＋ 과제 배정':'＋ 학생 등록','primary'):
      pending.length?btn('solve','학습 시작 →',pending[0].id,'primary'):go('tasks','과제 보기','primary')}</div>${art}</div>
    <div class="stats">${stats.map(([k,v])=>`<section><small>${k}</small><strong>${v}</strong></section>`).join('')}</div>
    ${teacher()?roster():panel('진행 중인 과제',tasks(pending),go('tasks','전체 보기'))}`;
}
function staff(){
  return `<div class="split">${panel('선생님 등록',`<form data-action="register_teacher">
    ${field('name','이름')}${field('login','아이디','','required autocomplete="off"')}${password('임시 비밀번호 · 8자 이상')}
    <label>관리 사이트 권한<select name="mode"><option value="viewer">읽기 전용</option><option value="admin">관리자</option></select></label>
    <small>읽기 전용은 학습 기록과 출결 등을 조회합니다. 관리자는 이 교실의 학생 개인정보 조회, 계정 등록, 시험 배정과 채점이 가능합니다. 첫 로그인 시 비밀번호를 변경해야 합니다.</small>
    ${submit('선생님 등록')}</form>`)}${panel('등록된 선생님',slot())}</div>`;
}
const pages = {home:dashboard,staff,students:roster,create:profile,edit:profile,reset:profile,
  attendance, messages:inbox, assign, solve:study,retry:study,
  alerts:()=>panel('알림','<div id="alerts">'+notices()+'</div>',btn('read','모두 읽음')),
  tasks:historyPanel,card,ai:slot,live:slot,logs:()=>panel('활동 기록',`<form data-action="filter">${field('search','이름 또는 아이디',query,'maxlength="200"')}${submit('검색')}</form>${slot()}`)};

async function mount(){
  const host=root.querySelector('#module'),roll=root.querySelector('#roll');
  if(roll && date){
    const {rows}=await call('day',{date});
    if(!roll.isConnected)return;
    roll.innerHTML=state.students.map(s=>{
      const status=rows.find(r=>r.student===s.id)?.status;
      return `<article data-sid="${s.id}"><div class="grow">${esc(s.name)} · ${esc(s.login)}<small>${esc(status||'미기록')}</small></div>${['출석','지각','결석','조퇴',''].map(v=>btn('attend',v||'취소',v,status===v?'primary':'')).join('')}</article>`;
    }).join('')||empty('학생을 먼저 등록해 주세요.');
  }
  if(!host)return;
  const back=()=>{if(host.isConnected){page='tasks';render();}};
  const refresh=async()=>{if(host.isConnected){page='tasks';historyPage=1;await load();}};
  const options={call,student:person(),teacher:teacher(),readOnly:viewer(),toast,back,refresh};
  if(page==='staff'){
    const {rows}=await call('teachers',{});
    host.innerHTML=rows.map(s=>`<article><div>${esc(s.name)}<small>${esc(s.login)} · ${esc(s.joined||'기존 계정')}</small></div><b>${s.read_only?'읽기 전용':'관리자'}</b></article>`).join('');
  }
  if(page==='solve')await mountExam(host,{...options,task:active(),scan,explain});
  if(page==='ai')mountAI(host,options);
  if(page==='live')cleanup=mountLive(host,{...options,project,publishable});
  if(page==='logs'){
    const {rows,total}=await call('logs',{search:query,page:logPage});
    host.innerHTML=rows.map(r=>`<article><div>${esc(r.name)} · ${esc(r.login)}<small>${stamp(r.created)}</small></div>${esc(r.body)}</article>`).join('')+pager('logpage',logPage,total,20);
  }
}

function render() {
  cleanup?.();cleanup=null;
  if(preview){
    root.innerHTML=`<main class="wrap">${logo}<h1>수학 문제은행 미리 보기</h1>${assign()}</main>`;
    root.querySelector('#paper-settings').append(printFields());
    return;
  }
  if(!state || state.me.must_change || page==='password') {
    root.innerHTML=auth(!!state);
    return;
  }
  const nav = {home:'홈',...(teacher()?{students:'학생 관리',assign:'문제은행',ai:'AI 관리',logs:'활동 기록'}:{}),tasks:'시험 기록',attendance:'출결',messages:'메시지',live:'실시간 채팅'};
  if(viewer()){delete nav.live;delete nav.ai;nav.students='학생 조회';}
  else if(teacher())nav.staff='교사 관리';
  const pick = teacher() && ['assign','tasks','ai','live','messages'].includes(page);
  root.innerHTML=`<header><div class="wrap row">${logo}<nav>${Object.entries(nav).map(([p,text])=>
    go(p,text,page===p?'current':'')).join('')}</nav><div class="tools">
    ${viewer()?'<b>읽기 전용</b>':''}${go('alerts','알림 <b id="badge">'+(unread()||'')+'</b>')}
    <details><summary>내 계정</summary><div><strong>${esc(state.me.name)}</strong>${go('password','비밀번호 변경')}${btn('logout','로그아웃')}</div></details>
    </div></div></header><main class="wrap">
    ${pick && student?`<label class="picker">학생 선택<select id="student">${state.students.map(s=>
      `<option value="${esc(s.id)}" ${s.id===student?'selected':''}>${esc(s.name)} · ${esc(s.login)}</option>`).join('')}</select></label>`:''}
    ${pick&&!student&&!['assign','ai'].includes(page)?roster():pages[page]()}</main>`;
  if(page==='assign')root.querySelector('#paper-settings').append(printFields(person()));
  mount().catch(error=>toast(error.message));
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
  clearAI();
  ticket=state=student=task=detail=null;
  historyPage=logPage=1;query='';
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
    if(!state || /세션.*만료|로그인.*필요|이용 가능 기간/.test(error.message)) clear();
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
  } else {
    if(['create','edit','reset'].includes(action)) page='students';
    if(['assign','practice'].includes(action)){page='tasks';historyPage=1;}
    toast(({send:'메시지를 보냈습니다.',practice:'연습 과제를 만들었습니다.',assign:'과제를 배정했습니다.'})[action]||'저장했습니다.');
  }
  await load();
}
root.addEventListener('submit',e=>{
  if(!e.target.dataset.action)return;
  e.preventDefault();
  const action=e.target.dataset.action;
  if(action==='paper')return printBank(e.target);
  const data=Object.fromEntries(new FormData(e.target));
  if(action==='filter'){query=data.search;logPage=1;return render();}
  if(action==='register_teacher'&&!confirm(`${data.name} (${data.login}) · ${data.mode==='admin'?'관리자':'읽기 전용'} 권한으로 이 교실에 등록할까요?`))return;
  if(action==='create'||action==='edit'){
    try{packAddress(data);}catch(error){return toast(error.message);}
  }
  if(action==='password') {
    if(data.password!==data.confirm) return toast('새 비밀번호가 일치하지 않습니다.');
    delete data.confirm;
  }
  if('age' in data) data.age=data.age?Number(data.age):null;
  if('total' in data) data.total=Number(data.total);
  if(['edit','reset'].includes(action)) data.id=student;
  if(action==='assign') Object.assign(data,{student,kind,difficulty:topic(kind).difficulty||'기본'});
  if(action==='send') {
    if(!data.body.trim()) return toast('메시지를 입력해 주세요.');
    data.student=student;
  }
  if(action==='practice') data.id=task;
  run(()=>mutate(action,data));
});
root.addEventListener('click',e=>{
  const button=e.target.closest('[data-do]');
  if(!button || busy) return;
  const {do:action,id}=button.dataset;
  if(action==='paper')return printBank(button.form);
  if(action==='postcode')return searchAddress(button.form,toast);
  if(action==='logout') return run(async()=>{try {await rpc('logout',{},ticket);} finally {clear();}});
  if(action==='attend') return date?run(()=>mutate('attend',{student:button.closest('[data-sid]').dataset.sid,date,status:id})):toast('날짜를 선택해 주세요.');
  if(action==='historypage'){historyPage=+id;return render();}
  if(action==='logpage'){logPage=+id;return render();}
  if(['card','edit','reset'].includes(action))return run(async()=>{
    detail=await call('detail',{id});student=id;page=action;render();
  });
  if(action==='read') return run(()=>mutate('read',{}));
  if(action==='preset') {
    root.querySelector('[name=total]').value=id;
    return;
  }
  if(action==='sample'){
    sample=(sample+1)%1000;
    root.querySelector('.question').innerHTML=sampleQuestion();
    return;
  }
  if(action==='kind') {
    kind=+id;
    const total=root.querySelector('[name=total]')?.value;
    const pos=root.querySelector('.choices').scrollTop;
    render();
    root.querySelector('.choices').scrollTop=pos;
    if(total && root.querySelector('[name=total]')) root.querySelector('[name=total]').value=total;
    if(matchMedia('(max-width:700px)').matches) root.querySelector('.bank section:last-child').scrollIntoView();
    return;
  }
  if(['edit','reset','detail'].includes(action)) student=id;
  if(['solve','retry'].includes(action)) task=id;
  if(action==='detail'||action==='go')historyPage=1;
  page=action==='go'?id:action==='detail'?'tasks':action;
  render();
  window.scrollTo(0,0);
});
root.addEventListener('change',({target})=>{
  if(target.id==='band'){
    group=target.value;
    root.querySelector('.choices').innerHTML=choices();
    return;
  }
  if(target.id==='student'){student=target.value;historyPage=1;}
  else if(target.id==='date') date=target.value;
  else return;
  render();
});
root.addEventListener('input',({target})=>{
  if(target.id==='keyword'){
    keyword=target.value;
    root.querySelector('.choices').innerHTML=choices();
  }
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
    const redraw=page==='tasks' && JSON.stringify(mine(state.tasks))!==JSON.stringify(mine(next.tasks));
    state=next;
    if(redraw)render();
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
    if(version===revision && /세션.*만료|로그인.*필요|이용 가능 기간/.test(error.message)) {clear(); toast(error.message);}
  } finally {polling=false;}
},15000);
if(ticket && !preview) {
  root.innerHTML=empty('교실을 불러오는 중…');
  run(load);
} else render();
