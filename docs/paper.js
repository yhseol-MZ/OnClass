export function printFields(student={}){
  const fields=document.createElement('div');
  fields.className='fields print-fields';
  for(const [key,label,value] of [
    ['grade','학년',student?.grade],['name','학생 이름',student?.name],
    ['date','시험일',new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})],
    ['minutes','시험 시간 (분)',40]
  ]){
    const wrap=document.createElement('label');
    wrap.textContent=label;
    const input=document.createElement('input');
    input.dataset.print=key;
    if(key==='minutes')Object.assign(input,{type:'number',min:'1',max:'1440',required:true});
    else if(key==='date')input.type='date';
    else Object.assign(input,{maxLength:80,placeholder:'비우면 직접 작성'});
    input.value=value||'';
    wrap.append(input);
    fields.append(wrap);
  }
  return fields;
}

export function paperHeader(container,title,total){
  const read=key=>container.querySelector(`[data-print="${key}"]`).value.trim();
  const head=document.createElement('div');
  head.className='exam-print paper-head';
  head.innerHTML=`<div class="paper-brand">OnClass　/　수학 시험지</div><h2></h2>
    <div class="paper-info"><span></span><span></span><span></span><span></span><span></span><strong>점수　　　 / 100점</strong></div>`;
  head.querySelector('h2').textContent=title;
  const values=[`학년　${read('grade')||'________'}`,`이름　${read('name')||'________'}`,
    `시험일　${read('date')||'____________'}`,`시험 시간　${read('minutes')||'____'}분`,
    `문항 수　${total}문항`];
  head.querySelectorAll('span').forEach((span,i)=>span.textContent=values[i]);
  return head;
}
