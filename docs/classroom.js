import {topics,problem} from './problems.js';
import {figure} from './figures.js?v=scene2';

// Recommended placement in this bank; overlapping topics can be reviewed in several grades.
const grades={
  '초1':[13,14,15,16,17,19],
  '초2':[13,14,15,16,17,18,19,21,26,30],
  '초3':[1,2,3,21,22,23,24,25,26,27,28,29,30],
  '초4':[1,2,3,20,22,23,24,25,31,37,39],
  '초5':[4,32,33,34,35,36,37,38,39,40,41,42,43],
  '초6':[4,36,38,41,42,43,44,45,46,47,48],
  '중1':[5,6,49,50,51,52,53,54],
  '중2':[7,8,55,56,57,58,59,60],
  '중3':[8,61,62,63,64,65,66],
  '고1':[9,11,67,68,69,70,71,72,89],
  '고2':[10,12,73,74,75,76,77,78,79,80,83,84,85,86,90],
  '고3':[10,11,12,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90]
};
const nameOf=k=>topics.find(t=>t.kind===k)?.title||'수학';
export function mountMix(host,{student,teacher,readOnly,call,refresh,toast,esc,tasks=[]}){
  const canAssign=student&&teacher&&!readOnly;
  const all=topics.map(t=>t.kind);
  const groups={'전체':all,...Object.fromEntries(['초등','중등','고등','모의고사','수능'].map(group=>[
    group,topics.filter(t=>t.level===group||t.style===group).map(t=>t.kind)
  ])),...grades};
  const chosen=new Set(all);
  let seed=Math.floor(Math.random()*1000);
  const previous=tasks.find(t=>!t.custom&&t.kinds?.length===all.length);
  if(previous&&previous.seed%1000===seed)seed=(seed+1)%1000;
  host.innerHTML=`<section class="mix"><h2>전체 · 선택 유형 과제</h2>
    <p>유형마다 한 문항씩 출제합니다. 필터를 바꿔도 선택은 유지됩니다. 모의고사형과 수능형도 전체에 포함됩니다.</p>
    <label>학교급 · 출제 유형 · 권장 학년<select id="mix-grade">${Object.entries(groups).map(([name,ids])=>`<option value="${name}">${name} · ${ids.length}유형</option>`).join('')}</select></label>
    <div class="actions"><button id="select-all">전체 ${all.length}유형 선택</button><button id="only-group">현재 범위만 선택</button><button id="add-group">현재 범위 추가</button><button id="select-none">모두 해제</button></div>
    <div class="mix-list"></div><strong aria-live="polite"></strong>
    <div class="actions"><button id="remix">전체 유형 변형하기</button>
    ${canAssign?`<button class="primary" id="mix-send">${esc(student.name)} 학생에게 배정</button>`:'<small>배정은 학생을 선택한 관리자만 할 수 있습니다.</small>'}</div>
    <details><summary>출제 문항 미리보기</summary><ol class="mix-preview"></ol></details></section>`;
  const find=s=>host.querySelector(s), select=find('#mix-grade'), send=find('#mix-send');
  const selected=()=>all.filter(k=>chosen.has(k));
  function preview(){
    if(!find('details').open)return;
    find('ol').innerHTML=selected().map((k,i)=>`<li><small>${esc(nameOf(k))}</small>${esc(problem(k,seed+i))}${figure(k,seed+i)}</li>`).join('');
  }
  function update(){
    find('strong').textContent=`선택 ${chosen.size}유형 · 총 ${chosen.size}문항 · 변형 번호 ${seed+1}`;
    if(send)send.disabled=!chosen.size;
    preview();
  }
  function list(){
    find('.mix-list').innerHTML=groups[select.value].map(k=>`<label><input type="checkbox" value="${k}" ${chosen.has(k)?'checked':''}>${esc(nameOf(k))}</label>`).join('');
    update();
  }
  select.onchange=list;
  find('details').ontoggle=preview;
  find('.mix-list').onchange=({target})=>{
    if(target.checked)chosen.add(+target.value);else chosen.delete(+target.value);
    update();
  };
  find('#select-none').onclick=()=>{chosen.clear();list();};
  find('#select-all').onclick=()=>{all.forEach(k=>chosen.add(k));select.value='전체';list();};
  find('#add-group').onclick=()=>{groups[select.value].forEach(k=>chosen.add(k));list();};
  find('#only-group').onclick=()=>{chosen.clear();find('#add-group').click();};
  find('#remix').onclick=()=>{
    seed=(seed+1+Math.floor(Math.random()*999))%1000;
    find('details').open=true;
    update();
  };
  if(send)send.onclick=async()=>{
    const kinds=selected(),total=kinds.length;
    const scope=Object.keys(groups).find(g=>groups[g].length===total&&groups[g].every(k=>chosen.has(k)));
    const title=`${scope||'선택'} · ${total}유형`;
    if(!confirm(`${student.name} · ${title} · ${total}문항을 배정할까요?`))return;
    host.inert=true;
    try{
      await call('assign',{student:student.id,kinds,kind:kinds[0],total,title,seed});
      toast('혼합 과제를 배정했습니다.');
      await refresh();
    }catch(error){toast(error.message);}finally{host.inert=false;}
  };
  list();
}

export function mountOutcomes(host,{tasks,readOnly,student,call,refresh,toast,esc}){
  const records=new Map();
  for(const t of tasks){
    if(t.custom||t.done!==t.total)continue;
    const kinds=t.kinds||[t.kind];
    const wrong=t.wrong_kinds||(t.wrong?[t.kind]:[]);
    const right=t.right_kinds||(kinds.length===1&&t.correct?[t.kind]:kinds.filter(k=>!wrong.includes(k)));
    for(const k of kinds){
      const r=records.get(k)||{kind:k,hit:false,miss:false};
      r.hit||=right.includes(k);
      r.miss||=wrong.includes(k);
      records.set(k,r);
    }
  }
  if(!records.size)return;
  host.innerHTML=`<h3>유형별 기록</h3><div class="actions">
    <button data-scope="wrong">오답 유형만</button><button data-scope="all">전체 유형</button>
    <button data-scope="right">한 번 이상 정답</button></div>
    <small>선택 기간의 문제은행 문항 기준입니다. 정답과 오답이 모두 있으면 두 표시가 함께 나옵니다.</small>
    <div class="outcome-list"></div>`;
  const rows=host.querySelector('.outcome-list');
  function show(scope){
    for(const b of host.querySelectorAll('[data-scope]'))b.classList.toggle('soft',b.dataset.scope===scope);
    rows.innerHTML=Array.from(records.values()).filter(r=>scope==='all'||(scope==='wrong'?r.miss:r.hit))
      .map(r=>`<article><div class="grow">${esc(nameOf(r.kind))} ${r.hit?'<span class="hit">○ 정답</span>':''} ${r.miss?'<span class="miss">× 오답</span>':''}</div>
        ${r.miss&&!readOnly?[10,30,100].map(n=>`<button data-retry="${r.kind}" data-size="${n}">${n}문제 배정</button>`).join(''):''}</article>`).join('')||'<p>해당 기록이 없습니다.</p>';
  }
  host.onclick=async e=>{
    const {scope,retry,size}=e.target.dataset;
    if(scope)return show(scope);
    if(!retry||readOnly||host.inert)return;
    const title=`오답 연습 · ${nameOf(+retry)}`;
    if(!confirm(`${student.name} · ${title} ${size}문항을 배정할까요?`))return;
    host.inert=true;
    try{
      await call('assign',{student:student.id,kind:+retry,total:+size,title});
      toast(`${size}문항을 배정했습니다.`);
      await refresh();
    }catch(error){toast(error.message);}finally{host.inert=false;}
  };
  show('wrong');
}

const kst={timeZone:'Asia/Seoul'};
export const dayOf=time=>new Date(time).toLocaleDateString('sv-SE',kst);
export const examDay=t=>t.exam_date||(t.graded_at?dayOf(t.graded_at):'');
const clock=time=>new Date(time).toLocaleTimeString('ko-KR',{...kst,hour12:false});
const iso=d=>d.toISOString().slice(0,10);
export async function mountCalendar(host,{student,teacher,call,toast,esc}){
  let day=dayOf(Date.now()),data,logPage=1;
  const month=()=>day.slice(0,7);
  async function load(){
    host.inert=true;
    try{
      data=await call('calendar',{student:student.id,month:month()});
      logPage=1;
      draw();
    }catch(error){
      host.innerHTML=`<section>${esc(error.message)} <button data-cal="reload">다시 불러오기</button></section>`;
    }finally{host.inert=false;}
  }
  function draw(){
    const first=new Date(month()+'-01T00:00:00Z');
    const count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    const attended=data.attendance.some(a=>a.date===data.today&&a.status==='출석');
    const events=[
      ...data.logins.map(t=>({date:dayOf(t),time:t,text:'로그인'})),
      ...data.attendance.map(a=>({date:a.date,time:a.checked_at,text:a.status})),
      ...data.work.map(w=>({date:dayOf(w.at_time),time:w.at_time,text:
        `${w.title||nameOf(w.kind)} · ${w.filled}/${w.total}문항 ${w.correct==null?'입력':'완료 · 정답 '+w.correct+'개'}`}))
    ].sort((a,b)=>b.date.localeCompare(a.date)||Date.parse(b.time||b.date)-Date.parse(a.time||a.date));
    const entries=rows=>rows.map(e=>`<article><small>${e.date} ${e.time?clock(e.time):''}</small><span>${esc(e.text)}</span></article>`).join('')||'<p>기록이 없습니다.</p>';
    const cells=Array.from({length:count},(_,i)=>{
      const date=month()+'-'+String(i+1).padStart(2,'0');
      const marks=[data.logins.some(t=>dayOf(t)===date)?'접속':'',data.attendance.find(a=>a.date===date)?.status||'',data.work.some(w=>dayOf(w.at_time)===date)?'학습':''].filter(Boolean);
      return `<button data-cal="${date}" aria-pressed="${day===date}" class="${day===date?'soft':''}">${i+1}<small>${esc(marks.join(' '))}</small></button>`;
    }).join('');
    host.innerHTML=`<div class="split calendar"><section>
      <h2>${esc(student.name)} · 출결</h2>
      <p>한국 시간 기준 · 로그인만으로는 출석되지 않습니다.</p>
      ${teacher?'':`<button class="primary" data-cal="checkin" ${attended?'disabled':''}>${attended?'오늘 출석 완료':'오늘 출석하기'} · ${data.today}</button>`}
      <div class="row"><button data-cal="prev">이전 달</button><strong>${month()}</strong><button data-cal="next">다음 달</button><button data-cal="today">오늘</button></div>
      <div class="days">${[...'일월화수목금토'].map(d=>`<b>${d}</b>`).join('')}${'<span></span>'.repeat(first.getUTCDay())}${cells}</div>
      </section><div><section><h2>${day} · 상세</h2>${entries(events.filter(e=>e.date===day))}</section>
      <section><h2>월별 활동 로그</h2>${entries(events.slice((logPage-1)*10,logPage*10))}
      <div class="actions"><button data-cal="back" ${logPage===1?'disabled':''}>이전</button>${logPage} / ${Math.max(1,Math.ceil(events.length/10))}<button data-cal="more" ${logPage*10>=events.length?'disabled':''}>다음</button></div></section></div></div>`;
  }
  host.onclick=async e=>{
    const command=e.target.closest('[data-cal]')?.dataset.cal;
    if(!command||host.inert)return;
    if(command==='checkin'){
      host.inert=true;
      try{
        const result=await call('checkin',{});
        day=result.day;
        toast('오늘 출석이 기록되었습니다.');
      }catch(error){toast(error.message);return;}finally{host.inert=false;}
    }else if(command==='prev'||command==='next'){
      const first=new Date(month()+'-01T00:00:00Z');
      first.setUTCMonth(first.getUTCMonth()+(command==='next'?1:-1));
      day=iso(first);
    }else if(command==='today')day=dayOf(Date.now());
    else if(command!=='reload'){
      if(command==='back'||command==='more')logPage+=command==='more'?1:-1;
      else day=command;
      draw();return;
    }
    await load();
  };
  await load();
}
