import {problem,topics} from './problems.js';
import {rpc,project,publishable} from './api.js';
import {mountExam} from './exam.js?v=answers1';
import {mountCalendar,mountMix,mountMistakes,examDay} from './classroom.js?v=mistakes1';
import {mountLive} from './live.js';
import {clearAI,mountAI,scan} from './ai.js';
import {explain} from './solutions.js';
import {figure,hasFigure} from './figures.js?v=scene2';
import {paperHeader,printFields} from './paper.js';
import {addressFields,packAddress,searchAddress} from './address.js';

const root = document.querySelector('#app');
const key = 'onclass.ticket';
let ticket = sessionStorage.getItem(key), state, student, task, detail, cleanup;
let logPage=1, query='', historyPage=1;
let historyFrom='',historyTo='';
function resetDates(){historyFrom=historyTo='';historyPage=1;}
const call=(action,payload)=>rpc(action,payload,ticket);
let page = 'home', kind = 1, busy = false, polling = false, revision = 0, timer;
const today = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
const esc = x => String(x ?? '').replace(/[&<>"']/g,c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const stamp = x => new Date(x).toLocaleString('ko-KR',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Seoul'});
const recent = list => [...list].sort((a,b) => new Date(b.created)-new Date(a.created));
const teacher = () => state.me.role === 'teacher';
const viewer = () => state?.me.read_only===true;
const person = () => teacher() ? state.students.find(s => s.id === student) : state.me;
const mine = list => list.filter(x => x.student === student);
const topic = n => topics.find(t => t.kind === +n);
const active = () => mine(state.tasks).find(t => t.id === task);
const unread = () => state.unread??state.alerts.filter(a => !a.seen).length;
const btn = (action,label,id='',style='') =>
  viewer() && (['edit','reset','attend','read'].includes(action)||action==='go'&&id==='create')?'':
  `<button type="button" data-do="${action}" data-id="${esc(id)}" class="${style}">${label}</button>`;
const go = (p,label,style='') => btn('go',label,p,style);
const submit = text => `<button class="primary" type="submit">${text}</button>`;
const field = (name,label,value='',attrs='required') =>
  `<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const password = (label='새 비밀번호') => field('password',label,'','type="password" autocomplete="new-password" required');
const count = (n=1) => field('total','문제 수 (1~1,000)',n,'type="number" required min="1" max="1000"');
const empty = text => `<p class="empty">${text}</p>`;
const panel = (title,body,action='') => `<section><div class="row"><h2>${title}</h2>${action}</div>${body}</section>`;
const logo = `<div class="logo"><svg viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="11"/><path d="M8 11q5-1 10 3 5-4 10-3v14q-5-1-10 2-5-3-10-2zM18 14v13"/></svg>OnClass</div>`;
const art = `<svg class="art" viewBox="0 0 400 190" aria-hidden="true">
  <g class="gridlines">${Array.from({length:16},(_,i)=>`<path d="M${i*24+20} 4v180 M6 ${i*12+4}h388"/>`).join('')}</g>
  <circle cx="296" cy="81" r="65"/><path d="M32 156 123 32l51 124zM103 155v-18h19v18M123 32v124" class="fine"/>
  <path d="M16 48Q142 315 366 32" stroke-width="5"/><circle cx="296" cy="110" r="7" class="dot"/>
  <text x="173" y="64">x²</text><text x="320" y="161">π</text></svg>`;

function themeButton(){
  const dark=document.documentElement.dataset.theme==='dark';
  const title=dark?'밝은 모드로 전환':'어두운 모드로 전환';
  const icon=dark?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>':
    '<path d="M20.5 14.2A9 9 0 0 1 9.8 3.5a9 9 0 1 0 10.7 10.7Z"/>';
  return `<button class="theme-switch" type="button" data-do="theme" title="${title}" aria-label="${title}"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${icon}</svg></button>`;
}
function auth(change=false) {
  return `<main class="auth"><div class="intro"><div class="row">${logo}${themeButton()}</div><div>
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
function notices(){
  return panel('교실 알림',`<form data-action="alertSearch">
    ${field('search','학생 이름 · 시험명 · 알림 내용','','type="search" maxlength="200"')}
    <div class="fields">${field('from','특정 날짜 또는 시작일','','type="date"')}
    ${field('to','종료일 (하루만 검색할 때는 비워 두세요)','','type="date"')}</div>
    <div class="actions">${submit('검색')}${btn('alertToday','오늘')}${btn('alertReset','초기화')}</div>
    <small>한국 시간 기준 · 종료일 포함 · 한 페이지에 20건</small></form>
    <div id="alerts" aria-live="polite">불러오는 중…</div>`,btn('read','모두 읽음'));
}
async function mountNotices(){
  const form=root.querySelector('[data-action=alertSearch]');
  const list=root.querySelector('#alerts');
  let filters={},cursors=[{}],next;
  async function fetchPage(){
    let batch;
    do{
      batch=await call('alerts',{...filters,...cursors.at(-1)});
      if(batch.rows.length||cursors.length===1)break;
      cursors.pop();
    }while(list.isConnected);
    const last=batch.rows.at(-1);
    next=batch.more&&last?{before_time:last.created,before_id:last.id}:null;
    list.innerHTML=(batch.rows.map(a=>`<article><div class="grow">${esc(a.body)}
      <small>${stamp(a.created)}</small></div>${a.seen?'':'<b>새 알림</b>'}
      ${viewer()?'':btn('deleteAlert','삭제',a.id)}</article>`).join('')||empty('조건에 맞는 알림이 없습니다.'))+
      `<div class="actions">${cursors.length>1?btn('alertPrev','이전'):''}
      <small>${cursors.length}페이지</small>${next?btn('alertNext','다음'):''}${btn('alertRefresh','새로고침')}</div>`;
  }
  function search(){
    const data=Object.fromEntries(new FormData(form));
    if(data.from&&data.to&&data.to<data.from)return toast('종료일은 시작일보다 빠를 수 없습니다.');
    filters=data;cursors=[{}];
    return run(fetchPage);
  }
  form.onsubmit=e=>{e.preventDefault();e.stopPropagation();search();};
  list.closest('section').onclick=e=>{
    const button=e.target.closest('[data-do]');
    if(!button)return;
    e.stopPropagation();
    const {do:action,id}=button.dataset;
    if(action==='alertToday'||action==='alertReset'){
      form.reset();
      if(action==='alertToday')form.elements.from.value=today();
      return search();
    }
    if(action==='deleteAlert'&&!confirm('이 교실의 모든 선생님 알림함에서 삭제합니다. 시험 기록은 유지됩니다. 삭제할까요?'))return;
    run(async()=>{
      if(action==='alertNext'&&next)cursors.push(next);
      if(action==='alertPrev'&&cursors.length>1)cursors.pop();
      if(action==='alertRefresh')cursors=[{}];
      if(action==='deleteAlert'||action==='read'){
        await call(action==='read'?'read':'delete_alert',action==='read'?{}:{id});
        await alertStatus(false);
      }
      await fetchPage();
    });
  };
  await fetchPage();
}
async function alertStatus(notify=true){
  const version=revision;
  const {unread:count,latest}=await call('alert_status',{});
  if(version!==revision||!state)return;
  const previous=state.alerts[0];
  if(notify&&latest&&!latest.seen&&latest.id!==previous?.id&&(!previous||latest.created>previous.created)){
    toast(latest.body);
    const refresh=root.querySelector('[data-do=alertRefresh]');
    if(refresh)refresh.textContent='새 알림 보기';
  }
  state.alerts=latest?[latest]:[];
  state.unread=count;
  const badge=root.querySelector('#badge');
  if(badge)badge.textContent=count||'';
}
const preview = new URLSearchParams(location.search).has('bank');
const schoolExamples={elementary:13,middle:54,high:84};
const previewLevel=new URLSearchParams(location.search).get('level');
if(preview&&Object.hasOwn(schoolExamples,previewLevel))kind=schoolExamples[previewLevel];
let sample=1, group=kind===1?'전체':topic(kind).level, keyword='';
const label=t=>[t.level,t.band,t.difficulty||'기본',t.style&&t.style+'형',hasFigure(t.kind)&&'그림 문제'].filter(Boolean).join(' · ');
const sampleQuestion=()=>esc(problem(kind,sample))+figure(kind,sample);
function matchingTopics(){
  return topics.filter(t=>(group==='전체'||label(t).includes(group)) &&
    `${label(t)} ${t.title} ${problem(t.kind,1)}`.includes(keyword.trim()));
}
function selectKind(next,scroll=false){
  const total=root.querySelector('[name=total]').value;
  const settings=root.querySelector('.print-fields');
  const pos=root.querySelector('.choices').scrollTop;
  kind=next;
  render();
  root.querySelector('.choices').scrollTop=pos;
  root.querySelector('[name=total]').value=total;
  root.querySelector('#paper-settings').replaceChildren(settings);
  if(scroll&&matchMedia('(max-width:700px)').matches)root.querySelector('.bank section:last-child').scrollIntoView();
}
function choices(){
  const found=matchingTopics();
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
  return `${preview?'':go('mix','전체 90유형 · 선택 과제 배정','primary')}<div class="split bank">${panel(`문제은행 · ${topics.length}유형`,`
    <select id="band" aria-label="학교급·권장 학년·난이도">${['전체','그림 문제','초등','1~2학년','3~4학년','5~6학년','중등','고등','기본','발전','심화','수능형','모의고사형'].map(g=>`<option ${group===g?'selected':''}>${g}</option>`).join('')}</select>
    <input id="keyword" type="search" aria-label="문제 검색" placeholder="유형이나 문제 내용 검색" value="${esc(keyword)}">
    <div class="choices">${choices()}</div>`)}
    ${panel(esc(topic(kind).title),`<small>${label(topic(kind))} · 자체 제작 · 예시 문제</small>
    <div class="question">${sampleQuestion()}</div>
    ${btn('sample','다른 변형 보기','','soft')}${controls}`)}</div>`;
}

function printBank(form){
  if(!form.reportValidity())return;
  printPaper(form,form.elements.title.value.trim()||topic(kind).title,
    Array(form.elements.total.valueAsNumber).fill(kind),sample);
}
function printPaper(settings,title,kinds,seed){
  const total=kinds.length;
  if(!total)return toast('인쇄할 문제를 선택하세요.');
  const paper=window.open('','_blank');
  if(!paper)return toast('시험지 창이 차단됐습니다. 팝업을 허용한 뒤 다시 눌러 주세요.');
  paper.opener=null;
  const doc=paper.document;
  doc.documentElement.lang='ko';
  doc.documentElement.dataset.theme='light';
  doc.title=`OnClass · ${title}`;
  doc.head.append(document.querySelector('head style').cloneNode(true));
  const section=doc.createElement('section');
  section.className='exam';
  section.innerHTML=`<div class="exam-paper">
    ${kinds.map((k,i)=>`<div class="exam-item"><div class="exam-prompt">${i+1}. ${esc(problem(k,seed+i))}${figure(k,seed+i)}</div><div class="exam-line">답:</div></div>`).join('')}</div>`;
  section.firstElementChild.prepend(paperHeader(settings,title,total));
  const style=doc.createElement('style');
  style.textContent=`
    body{max-width:180mm;margin:12mm auto;padding:0 5mm;font:16px/1.6 "Segoe UI",sans-serif;overflow-wrap:anywhere;print-color-adjust:exact}
    .paper-brand{font-weight:bold;border-top:3px solid;padding-top:3mm}
    h2{text-align:center}
    .paper-info{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid}
    .paper-info>*{padding:3mm;border:1px solid;font-size:10pt}
    .paper-head{break-after:avoid;break-inside:avoid}
    .exam-item{break-inside:avoid;padding:5mm 0}
    .diagram{display:block;width:min(72mm,100%);margin:2mm auto;font-size:15px}
    .exam-line{margin-top:10mm;border-bottom:1px solid}
    @page{size:A4;margin:15mm;
      @bottom-left{content:"OnClass   /   수학 시험지";font-size:9pt}
      @bottom-right{content:counter(page) " / " counter(pages);font-size:9pt}}
    @media print{body{margin:0;padding:0;max-width:none}button{display:none}}
  `;
  doc.head.append(style);
  const retry=doc.createElement('button');
  retry.textContent='인쇄 / PDF 저장';
  retry.onclick=()=>paper.print();
  doc.body.append(retry,section);
  doc.fonts.ready.then(()=>{if(!paper.closed)paper.print();});
}
function tasks(list) {
  const rounds=new Map(recent(mine(state.tasks)).reverse().map((t,i)=>[t.id,i+1]));
  return list.map(t=>`<article><div class="grow">
    <small>${rounds.get(t.id)}회 · 배정 ${stamp(t.created)} · ${esc(t.difficulty)}</small>
    <strong>${esc(t.title||topic(t.kind).title)}</strong>
    ${t.comment_count?`<b> · 선생님 댓글 ${+t.comment_count}개</b>`:''}
    <progress value="${+t.done}" max="${+t.total}" aria-label="진행률"></progress>
    ${t.done===t.total?`<b>${Math.round(100*t.correct/t.total)}점</b> · 정답 ${t.correct}/${t.total} · 오답 ${t.total-t.correct}<small>${t.graded_at?`${t.exam_date?'시험일':'채점일 기준'} ${esc(examDay(t))} · ${esc(t.source)} · 채점 ${stamp(t.graded_at)}`:'이전 기록 · 시험일 미상'}</small>`:`<small>${t.total}문항 · 미완료</small>`}</div>
    ${btn('solve',t.done===t.total?'시험지 · 답안 보기':viewer()?'시험지 보기':teacher()?'인쇄 · 채점':'시험 보기',t.id,'primary')}
    ${teacher()&&t.done===t.total&&t.correct<t.total?btn('mistakes','오답유형 관리',t.id,'soft'):''}
    ${teacher()&&!viewer()?btn('cancel_task','기록 삭제',t.id,'cancel-record'):''}
    ${!teacher() && t.done===t.total && t.wrong && !t.custom ? btn('retry','오답 연습',t.id):''}</article>`).join('') || empty('과제가 없습니다.');
}
function pager(action,n,total,size){
  const last=Math.max(1,Math.ceil(total/size));
  return `<div class="actions">${n>1?btn(action,'이전',n-1):''}<small>${n} / ${last} 페이지 · 총 ${total}건</small>${n<last?btn(action,'다음',n+1):''}</div>`;
}
function historyTasks(){
  const all=recent(mine(state.tasks));
  return teacher()&&historyFrom?all.filter(t=>t.done===t.total&&examDay(t)>=historyFrom&&examDay(t)<=(historyTo||historyFrom))
    .sort((a,b)=>examDay(b).localeCompare(examDay(a))):all;
}
function historyPanel(){
  const filtered=teacher()&&historyFrom;
  const list=historyTasks();
  historyPage=Math.min(historyPage,Math.max(1,Math.ceil(list.length/10)));
  const graded=list.filter(t=>t.done===t.total);
  const avg=graded.length?Math.round(graded.reduce((sum,t)=>sum+t.correct/t.total*100,0)/graded.length)+'점':'—';
  const filters=teacher()?`<form data-action="historyDates"><div class="fields">
    ${field('from','시험일 또는 시작일',historyFrom,'type="date" required')}
    ${field('to','종료일 (하루만 조회할 때는 비워 두세요)',historyTo,'type="date"')}</div>
    <div class="actions">${submit('조회')}${btn('todayHistory','오늘')}${btn('allHistory','전체 기록')}</div>
    <small>한국 시간 기준 · 종료일 포함 · 시험일이 없는 이전 기록은 채점일 기준</small></form>`:'';
  return panel(`${esc(person().name)} · 시험 기록`,filters+
    `<p>${filtered?historyFrom+(historyTo?' ~ '+historyTo:''):'전체'} · 채점 완료 ${graded.length}회 · 평균 ${avg}</p>`+
    (teacher()&&!viewer()?btn('go','삭제한 시험 기록','archive'):'')+
    (filtered&&!list.length?empty('선택한 날짜에 응시한 시험이 없습니다.'):tasks(list.slice((historyPage-1)*10,historyPage*10))+pager('historypage',historyPage,list.length,10)),teacher()&&!viewer()?go('mix','＋ 과제 배정','primary'):'');
}
const slot=()=>'<div id="module"></div>';
function study() {
  const t = active();
  if(!t) return go('tasks','과제 목록으로');
  const title = esc(t.title||topic(t.kind).title);
  const wrong=t.wrong_kinds?.length?t.wrong_kinds:[t.kind];
  if(page==='retry') return panel(`${title} · 오답 연습`,
    `<p>틀린 유형 ${wrong.length}개만 반복합니다. 최소 ${wrong.length}문항을 선택하세요.</p>
    <p>${wrong.map(k=>esc(topic(k).title)).join(' · ')}</p>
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
    ${viewer()?go('tasks','시험 기록 보기','primary'):teacher()?go(student?'mix':'create',student?'＋ 과제 배정':'＋ 학생 등록','primary'):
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
  attendance:slot,mix:slot,archive:slot,mistakes:slot, messages:inbox, assign, solve:study,retry:study,
  alerts:notices,
  tasks:historyPanel,card,ai:slot,live:slot,logs:()=>panel('활동 기록',`<form data-action="filter">${field('search','이름 또는 아이디',query,'maxlength="200"')}${submit('검색')}</form>${slot()}`)};

async function mount(){
  if(page==='alerts')return mountNotices();
  const host=root.querySelector('#module');
  if(!host)return;
  const back=()=>{if(host.isConnected){page='tasks';render();}};
  const refresh=async()=>{if(host.isConnected){if(page!=='solve')resetDates();page='tasks';await load();}};
  const session=ticket;
  const options={call:(action,data)=>rpc(action,data,session),student:person(),teacher:teacher(),readOnly:viewer(),me:state.me,toast,back,refresh,esc};
  if(page==='archive'){
    host.textContent='삭제한 시험 기록을 불러오는 중입니다…';
    const {rows}=await call('archived_tasks',{student});
    if(!host.isConnected)return;
    host.innerHTML=panel(`${esc(person().name)} · 삭제한 시험 기록`,rows.map(t=>`<article>
      <div class="grow">${esc(t.title||topic(t.kind).title)} · ${t.total}문항
      <small>배정 ${stamp(t.created)} · 삭제 ${stamp(t.cancelled_at)}</small></div>
      ${btn('restore_task','복구',t.id,'primary')}</article>`).join('')||empty('삭제한 기록이 없습니다.'),go('tasks','시험 기록'));
  }
  if(page==='attendance')await mountCalendar(host,options);
  if(page==='mix')mountMix(host,{...options,printPaper,tasks:recent(mine(state.tasks))});
  if(page==='mistakes'&&teacher()){
    const rounds=recent(mine(state.tasks)).reverse();
    await mountMistakes(host,{...options,task:active(),round:rounds.findIndex(t=>t.id===task)+1});
  }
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

// The browser retains only an opaque index. Student data and routes stay in memory.
let trail=[],position=-1,visit='',restoring=false;
function rememberView(){
  const route={page,student,task,historyPage,historyFrom,historyTo,query,logPage,kind,group,keyword,sample};
  if(position<0){
    visit=performance.timeOrigin+'-'+performance.now();
    history.replaceState({visit,position:-1},'');
  }
  const current=trail[position];
  if(restoring||current&&Object.keys(route).every(k=>route[k]===current[k])){
    trail[position]=route;
    return;
  }
  if(current)current.scroll=window.scrollY;
  position++;
  trail.length=position;
  trail.push(route);
  history.pushState({visit,position},'');
}
window.addEventListener('popstate',async event=>{
  if(preview||!state||state.me.must_change||!visit)return;
  const target=event.state;
  if(target?.visit!==visit)return;
  if(target.position===position)return;
  if(!trail[target.position]){
    if(!busy&&confirm('OnClass에서 나가시겠어요?')){
      visit='';
      history.back();
    }else history.go(position+1);
    return;
  }
  if(busy){
    history.go(position-target.position);
    return;
  }
  const route=trail[target.position];
  position=target.position;
  ({page,student,task,historyPage,historyFrom,historyTo,query,logPage,kind,group,keyword,sample}=route);
  if(['solve','retry','mistakes'].includes(page)&&!active())page='tasks';
  if(['edit','card','reset'].includes(page)){
    await run(async()=>{detail=await call('detail',{id:student});});
    if(!state)return;
    if(detail?.id!==student)page='students';
  }
  restoring=true;
  try{render();}finally{restoring=false;}
  window.scrollTo(0,route.scroll||0);
});
function render() {
  cleanup?.();cleanup=null;
  if(preview){
    if(new URLSearchParams(location.search).has('mix')){
      root.innerHTML=`<main class="wrap"><div class="row">${logo}${themeButton()}</div>${slot()}</main>`;
      mountMix(root.querySelector('#module'),{esc,readOnly:true,printPaper});
      return;
    }
    root.innerHTML=`<main class="wrap"><div class="row">${logo}${themeButton()}</div><h1>수학 문제은행 미리 보기</h1>${assign()}</main>`;
    root.querySelector('#paper-settings').append(printFields());
    return;
  }
  if(state&&!state.me.must_change)rememberView();
  if(!state || state.me.must_change || page==='password') {
    root.innerHTML=auth(!!state);
    return;
  }
  const nav = {home:'홈',...(teacher()?{students:'학생 관리',assign:'문제은행',ai:'AI 관리',logs:'활동 기록'}:{}),tasks:'시험 기록',attendance:'출결',messages:'메시지',live:'실시간 채팅'};
  if(viewer()){delete nav.live;delete nav.ai;nav.students='학생 조회';}
  else if(teacher()){nav.mix='과제 배정';nav.staff='교사 관리';}
  const pick = teacher() && ['assign','mix','attendance','tasks','archive','ai','live','messages'].includes(page);
  root.innerHTML=`<header><div class="wrap row">${logo}<nav>${Object.entries(nav).map(([p,text])=>
    go(p,text,page===p?'current':'')).join('')}</nav><div class="tools">
    ${themeButton()}${viewer()?'<b>읽기 전용</b>':''}${teacher()?go('alerts','알림 <b id="badge">'+(unread()||'')+'</b>'):''}
    <details><summary>내 계정</summary><div><strong>${esc(state.me.name)}</strong>${go('password','비밀번호 변경')}${btn('logout','로그아웃')}</div></details>
    </div></div></header><main class="wrap">
    ${position>0?`<div>${btn('previous','← 이전 화면')}</div>`:''}
    ${pick && student?`<label class="picker">학생 선택<select id="student">${state.students.map(s=>
      `<option value="${esc(s.id)}" ${s.id===student?'selected':''}>${esc(s.name)} · ${esc(s.login)}</option>`).join('')}</select></label>`:''}
    ${pick&&!student&&!['assign','mix','ai'].includes(page)?roster():pages[page]()}</main>`;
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
  trail=[];position=-1;visit='';
  history.replaceState(null,'');
  sessionStorage.removeItem(key);
  clearAI();
  ticket=state=student=task=detail=null;
  resetDates();logPage=1;query='';
  page='home';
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
    if(['assign','practice'].includes(action)){page='tasks';resetDates();}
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
  if(action==='historyDates'){
    if(data.to&&data.to<data.from)return toast('종료일은 시작일 이후로 선택하세요.');
    historyFrom=data.from;historyTo=data.to;historyPage=1;
    return render();
  }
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
  if(action==='theme'){
    const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
    document.documentElement.dataset.theme=next;
    button.outerHTML=themeButton();
    root.querySelector('.theme-switch').focus({preventScroll:true});
    try{localStorage.setItem('onclass.theme',next);}
    catch(error){toast('브라우저 저장이 차단되어 현재 화면에만 적용됩니다.');}
    return;
  }
  if(action==='previous')return history.back();
  if(action==='cancel_task'||action==='restore_task'){
    if(!teacher()||viewer())return toast('관리자 권한이 필요합니다.');
    const cancel=action==='cancel_task';
    const title=button.closest('article').querySelector('.grow').innerText;
    if(!confirm(`${person().name} · ${title}\n${cancel?'시험 기록을 삭제할까요? 학생 화면과 통계에서 제외되며 나중에 복구할 수 있습니다.':'기록과 답안, 댓글을 복구할까요?'}`))return;
    return run(async()=>{
      await call(action,{id,student});
      await load();
      toast(cancel?'시험 기록을 삭제했습니다.':'시험 기록을 복구했습니다.');
    });
  }
  if(action==='paper')return printBank(button.form);
  if(action==='postcode')return searchAddress(button.form,toast);
  if(action==='logout') return run(async()=>{try {await rpc('logout',{},ticket);} finally {clear();}});
  if(action==='historypage'){historyPage=+id;return render();}
  if(action==='allHistory'||action==='todayHistory'){
    resetDates();
    if(action==='todayHistory')historyFrom=today();
    return render();
  }
  if(action==='logpage'){logPage=+id;return render();}
  if(['card','edit','reset'].includes(action))return run(async()=>{
    detail=await call('detail',{id});student=id;page=action;render();
  });
  if(action==='preset') {
    root.querySelector('[name=total]').value=id;
    return;
  }
  if(action==='sample'){
    sample=(sample+1)%1000;
    root.querySelector('.question').innerHTML=sampleQuestion();
    return;
  }
  if(action==='kind')return selectKind(+id,true);
  if(['edit','reset','detail'].includes(action)) student=id;
  if(['solve','retry','mistakes'].includes(action)) task=id;
  if(action==='detail'||action==='go')resetDates();
  page=action==='go'?id:action==='detail'?'tasks':action;
  render();
  window.scrollTo(0,0);
});
root.addEventListener('change',({target})=>{
  if(target.id==='band'){
    group=target.value;
    const matches=matchingTopics();
    const preferred=Object.values(schoolExamples).find(id=>topic(id).level===group);
    const next=matches.find(t=>t.kind===preferred)||matches[0];
    const list=root.querySelector('.choices');
    list.innerHTML=choices();
    list.scrollTop=0;
    if(next && next.kind!==kind)selectKind(next.kind);
    root.querySelector('.bank section:last-child').hidden=!next;
    return;
  }
  if(target.id==='student'){student=target.value;historyPage=1;}
  else return;
  render();
});
root.addEventListener('input',({target})=>{
  if(target.id==='keyword'){
    keyword=target.value;
    root.querySelector('.choices').innerHTML=choices();
    const matches=matchingTopics();
    if(matches.length&&!matches.some(t=>t.kind===kind)){
      selectKind(matches[0].kind);
      root.querySelector('#keyword').focus();
    }
    root.querySelector('.bank section:last-child').hidden=!matches.length;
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
    if(page==='alerts')return await alertStatus();
    const next=await rpc('state',{},ticket);
    if(version!==revision || busy) return;
    if(next.me.must_change) {state=next; render(); return;}
    const fresh=recent(next.alerts).find(a=>!a.seen&&!state.alerts.some(old=>old.id===a.id));
    if(fresh) toast(fresh.body);
    const chat=root.querySelector('#chat');
    const changed=chat && JSON.stringify(mine(state.messages))!==JSON.stringify(mine(next.messages));
    const redraw=page==='tasks' && JSON.stringify(mine(state.tasks))!==JSON.stringify(mine(next.tasks));
    state=next;
    if(['solve','retry','mistakes'].includes(page)&&!active()){
      page='tasks';render();toast('취소된 시험입니다.');
    }else if(redraw)render();
    const badge=root.querySelector('#badge');
    if(badge) badge.textContent=unread()||'';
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
