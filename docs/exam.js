import {problem, topics} from './problems.js';
import {figure} from './figures.js?v=scene2';
import {paperHeader,printFields} from './paper.js';
import {examDay} from './classroom.js';

function node(tag, className = '', text = '') {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

function button(text, action, style = '') {
  const el = node('button', style, text);
  el.type = 'button';
  el.onclick = action;
  return el;
}

function matches(answer, expected) {
  const a = answer.trim(), b = String(expected ?? '').trim();
  const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
  return !!a && (a === b || (decimal.test(a) && decimal.test(b) &&
    Number.isFinite(+a) && +a === +b));
}

function imageReview(root, recognize, toast) {
  const box = node('div', 'exam-images');
  const picker = node('input');
  picker.type = 'file';
  picker.multiple = true;
  picker.accept = 'image/*';
  picker.setAttribute('aria-label', '답안 이미지 선택');
  const previews = node('div', 'exam-previews');
  const files = new Map();
  const run = button('AI로 답안 읽기', () => {
    if (!window.confirm(`이미지 ${files.size}장을 AI 서비스에 전송하는 데 동의하시나요? 개인정보를 지웠는지 확인하세요. 인식한 답은 해당 문항의 입력값과 판정을 덮어씁니다.`)) return;
    return recognize([...files.values()]);
  });
  run.disabled = true;
  box.append(node('strong', '', '종이 답안 검토'),
    node('p', '', '사진·스크린샷·스캔 이미지를 여러 장 선택하거나 붙여넣으세요. AI 없이 아래에 직접 입력해도 됩니다.'),
    picker, previews, run);
  root.append(box);

  function add(list) {
    for (const file of list) {
      if (!file.type.startsWith('image/')) {
        toast('이미지 파일만 추가할 수 있습니다.');
        continue;
      }
      const url = URL.createObjectURL(file);
      files.set(url, file);
      const item = node('div');
      const image = node('img');
      image.src = url;
      image.alt = file.name || '답안 이미지';
      item.append(image, button('삭제', () => {
        URL.revokeObjectURL(url);
        files.delete(url);
        item.remove();
        run.disabled = !files.size;
      }));
      previews.append(item);
      run.disabled = false;
    }
  }
  picker.onchange = () => {
    add(picker.files);
    picker.value = '';
  };
  function paste(event) {
    const list = event.clipboardData?.files;
    if (!list?.length || !root.isConnected || root.inert) return;
    if (event.target !== document.body && !root.contains(event.target)) return;
    event.preventDefault();
    add(list);
  }
  document.addEventListener('paste', paste);
  const observer = new MutationObserver(() => {
    if (box.isConnected) return;
    observer.disconnect();
    document.removeEventListener('paste', paste);
    for (const url of files.keys()) URL.revokeObjectURL(url);
  });
  observer.observe(document.body, {childList:true, subtree:true});
}

export async function mountExam(host, {task, student, teacher, readOnly, me, call, toast, refresh, back, explain, scan}) {
  const {id, kind} = task;
  const kinds=task.kinds?.length?task.kinds:[+kind];
  const total = +task.total;
  const indices = Array.from({length:total}, (_, i) => i);
  const key = `onclass.exam.${teacher ? 'teacher.'+me.id : 'student'}.${student.id}.${id}`;
  const root = node('section', 'exam');
  host.replaceChildren(root);
  let completed = +task.done >= total;
  let busy = false;

  async function locked(action) {
    if (busy) return;
    busy = root.inert = true;
    root.setAttribute('aria-busy', 'true');
    try {
      await action();
    } catch (error) {
      if (root.isConnected) toast(error.message || '처리하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      busy = root.inert = false;
      root.removeAttribute('aria-busy');
    }
  }
  const leave = () => completed ? locked(refresh) : back();
  function clearDraft() {
    try { sessionStorage.removeItem(key); } catch {}
  }
  async function load() {
    root.replaceChildren(node('p', '', '시험지를 불러오는 중입니다…'));
    try {
      const sheet = await call('sheet', {id});
      if (!host.contains(root)) return;
      if (sheet.completed || (!teacher && sheet.expected?.length === total)) completed = true;
      if(sheet.completed){task.done=total;task.correct=sheet.correct;}
      if (completed) clearDraft();
      render(sheet);
    } catch (error) {
      root.replaceChildren(node('p', '', error.message || '시험지를 불러오지 못했습니다.'),
        button('다시 불러오기', load), button('목록으로', leave));
    }
  }

  function render(sheet) {
    const {questions, expected, marks, explanations} = sheet;
    const notes=new Map();
    for(const entry of sheet.comments||[]){
      if(!notes.has(entry.question_no))notes.set(entry.question_no,[]);
      notes.get(entry.question_no).push(entry);
    }
    const title = task.title || topics.find(t => t.kind === +kind)?.title || '시험지';
    const tools = node('div', 'exam-row');
    const settings=printFields(student);
    const testDate=settings.querySelector('[data-print=date]');
    if(completed)testDate.value=examDay(task);
    else if(teacher)testDate.closest('label').firstChild.textContent='실제 시험일 (승인 시 기록)';
    tools.append(button('목록으로', leave), button('빈 시험지 인쇄 / PDF 저장', () => {
      if(settings.querySelector('[data-print=minutes]').reportValidity())window.print();
    }));
    const summary = node('strong', 'exam-summary');
    summary.setAttribute('role', 'status');
    root.replaceChildren(tools, settings, node('h2', '', title),
      node('small', '', [student.name, task.difficulty, `${total}문항`].filter(Boolean).join(' · ')), summary);
    let draft,revision=sheet.revision??0;
    const answerText=value=>value==null?'이전 답안 기록 없음':String(value).trim()||'미입력';
    if (!completed && !readOnly) {
      try {
        const cached=JSON.parse(sessionStorage.getItem(key));
        if((cached?.revision??0)===revision)draft=cached;
      } catch {toast('이 탭의 임시 답안을 읽지 못해 서버 기록을 표시합니다.');}
      if (task.done > 0) root.append(node('p', '',
        `기존 ${task.done}문항은 이전 점수로 유지됩니다. 나머지 문항만 작성하세요.`));
      root.append(node('p', '', teacher
        ? '답과 판정을 검토하세요. 승인하기 전에는 학생에게 결과가 공개되지 않습니다.'
        : '입력한 답은 자동 저장되며 담당 선생님이 볼 수 있습니다. 채점 결과는 최종 제출 후 공개됩니다.'));
      if (teacher) imageReview(root, recognize, toast);
    }
    const inputs = [], selectors = [];
    const overrides = indices.map(i => teacher && typeof draft?.overrides?.[i] === 'boolean'
      ? draft.overrides[i] : null);
    const answer = i => inputs[i].value.trim();
    const correct = i => overrides[i] ?? matches(answer(i), expected?.[i]);
    const score = count => `정답 ${count} / ${total} · ${Math.round(count * 100 / total)}점`;
    const paper = node('div', 'exam-paper');
    paper.append(paperHeader(settings,title,total));
    settings.oninput=()=>paper.firstElementChild.replaceWith(paperHeader(settings,title,total));
    root.append(paper);
    for (const i of indices) {
      const n = +task.seed + i;
      const type=kinds[i%kinds.length];
      const question = questions?.[i] ?? (task.custom ? '' : problem(type, n));
      if (!String(question).trim()) throw new Error(`${i+1}번 문제를 불러오지 못했습니다.`);
      const row = node('div', 'exam-item');
      const detail = node('div', 'exam-detail');
      row.append(node('div', 'exam-prompt', `${i+1}. ${question}`),
        node('div', 'exam-print exam-line', '답:'), detail);
      paper.append(row);
      if(!task.custom)row.querySelector('.exam-prompt').insertAdjacentHTML('beforeend',figure(type,n));
      const saved = sheet.answers?.[i];
      const original=sheet.original?.[i];
      if(teacher&&!completed){
        detail.append(node('strong','student-input',`학생 입력 답안: ${answerText(saved??(i<task.done?null:''))}`));
        if(readOnly)continue;
      }
      const solution = expected?.[i] ?? '기록 없음';
      if (completed) {
        const mark = marks?.[i];
        detail.append(node('strong', mark === true ? 'exam-right' : mark === false ? 'exam-wrong' : '',
          mark == null ? '판정 기록 없음' : mark ? '○ 정답' : '× 오답'),
          node('div', 'student-input', `${original!=null?'학생 입력 답안':'제출한 답'}: ${answerText(original??saved)}`));
        if(original!=null&&original!==saved)detail.append(node('div','','채점에 사용한 답: '+answerText(saved)));
        detail.append(node('div','',`정답: ${solution}`));
        if(kinds.length>1)detail.prepend(node('small','',topics.find(t=>t.kind===type).title));
        const reason = explanations?.[i] || (!task.custom && explain(type, n));
        if (reason) detail.append(node('p', '', `해설: ${reason}`));
        const comments=notes.get(i+1)||[];
        const list=node('div');
        const show=()=>list.replaceChildren(...comments.map(c=>node('p','exam-note',`${c.name} 선생님 · ${c.body}`)));
        show();
        detail.append(list);
        if(teacher&&!readOnly){
          const edit=button('댓글 작성 · 수정',()=>{
            const input=node('textarea');
            input.maxLength=2000;
            input.setAttribute('aria-label',`${i+1}번 댓글`);
            const mine=comments.findIndex(c=>c.author===me.id);
            input.value=comments[mine]?.body||'';
            const form=node('div');
            form.append(input,button('저장',()=>locked(async()=>{
              if(!input.value.trim())return toast('댓글을 입력하세요.');
              const entry=await call('comment',{id,number:i+1,body:input.value.trim()});
              if(mine<0)comments.push(entry);else comments[mine]=entry;
              show();
              toast(`${i+1}번 댓글을 저장했습니다. 학생이 시험지에서 볼 수 있습니다.`);
              form.replaceWith(edit);
            }),'primary'),button('취소',()=>form.replaceWith(edit)));
            edit.replaceWith(form);
            input.focus();
          });
          detail.append(edit);
        }
        continue;
      }
      const controls = node('div', 'exam-row');
      const label = node('label', '', teacher ? '채점에 사용할 답' : '내 답');
      const input = inputs[i] = node('input');
      input.type = 'text';
      input.maxLength=100;
      input.autocomplete = 'off';
      input.setAttribute('aria-label', `${i+1}번 답`);
      input.value = draft?.answers?.[i] ?? saved ?? '';
      if(i<task.done){
        input.disabled=true;
        input.value=saved??'';
        input.placeholder=answerText(saved);
      }
      input.oninput = () => {
        overrides[i] = null;
        update(i);
      };
      label.append(input);
      controls.append(label);
      if (teacher) {
        const select = selectors[i] = node('select');
        select.disabled=i<task.done;
        select.setAttribute('aria-label', `${i+1}번 판정`);
        select.add(new Option('자동', 'auto'));
        select.add(new Option('정답 처리', 'yes'));
        select.add(new Option('오답 처리', 'no'));
        select.onchange = () => {
          overrides[i] = select.value === 'auto' ? null : select.value === 'yes';
          update(i);
        };
        controls.append(node('span', '', `정답: ${solution}`), select);
      }
      detail.append(controls);
    }
    if (completed) {
      const feedback=paper.querySelectorAll('.exam-item:has(.exam-note)');
      if(feedback.length)tools.append(button(`선생님 댓글 ${feedback.length}문항`,()=>{
        const only=paper.classList.toggle('comments-only');
        paper.querySelectorAll('.exam-item').forEach(item=>item.hidden=only&&!item.querySelector('.exam-note'));
        tools.querySelector('.comment-filter').textContent=only?'전체 문항 보기':`선생님 댓글 ${feedback.length}문항`;
      },'comment-filter'));
      const count = indices.every(i => typeof marks?.[i] === 'boolean')
        ? marks.filter(Boolean).length : task.correct;
      summary.textContent = `채점 완료 · ${score(count)}`;
      root.append(button('과제 목록으로', leave, 'primary'));
      return;
    }

    if(readOnly)return;
    const status = node('small');
    let pending,serial=Promise.resolve(),generation=0;
    function saveLocal(){
      try {
        sessionStorage.setItem(key,JSON.stringify({answers:inputs.map(el=>el.value),overrides,revision}));
      } catch {
        status.textContent+=' · 이 탭에서 임시 저장할 수 없습니다.';
      }
    }
    function scheduleSave(){
      clearTimeout(pending);
      const current=++generation;
      const answers=inputs.map(el=>el.value);
      status.textContent+=' · 저장 중';
      pending=setTimeout(()=>{
        serial=serial.then(async()=>{
          if(completed||generation!==current)return;
          const result=await call('progress',{id,answers,revision});
          if(!Number.isInteger(result.revision))throw new Error('서버에서 저장을 확인하지 못했습니다.');
          revision=result.revision;
          if(root.isConnected)saveLocal();
          if(current===generation)status.textContent=summary.textContent+' · 저장됨';
        }).catch(error=>{
          status.textContent='답안 저장 실패 · '+error.message;
          if(root.isConnected)toast(status.textContent);
        });
      },450);
    }
    const submit = button(teacher ? '채점 승인 및 공개' : '최종 제출', finish, 'primary');
    root.append(status, submit);
    update();

    function update(changed) {
      if (teacher) {
        for (const i of changed == null ? indices : [changed]) {
          selectors[i].options[0].text = i<task.done?'이전 채점': '자동 · ' + (!answer(i) ? '미입력' :
            expected?.[i] == null ? '판정 필요' : matches(answer(i), expected[i]) ? '정답' : '오답');
          selectors[i].value = overrides[i] == null ? 'auto' : overrides[i] ? 'yes' : 'no';
        }
      }
      const filled = task.done+indices.slice(task.done).filter(answer).length;
      summary.textContent = `${filled} / ${total} 입력` +
        (teacher ? ` · 임시 ${score(task.correct+indices.slice(task.done).filter(correct).length)}` : '');
      status.textContent = summary.textContent;
      if (changed === undefined) return;
      if(!teacher)scheduleSave();
      saveLocal();
    }

    async function recognize(files) {
      await locked(async () => {
        status.textContent = 'AI가 답안을 읽고 있습니다…';
        try {
          const result = await scan(files, total);
          if (!root.isConnected) return;
          if (!Array.isArray(result)) throw new Error('답을 읽지 못했습니다. 직접 입력해 주세요.');
          for (const i of indices) {
            if (i<task.done) continue;
            inputs[i].value = result[i];
            overrides[i] = null;
          }
          update(null);
          toast('인식한 답과 문항 번호를 확인한 뒤 승인해 주세요.');
        } finally {
          status.textContent = summary.textContent;
        }
      });
    }

    function finish() {
      if (busy || completed) return;
      const answers = indices.map(answer);
      const blank = answers.indexOf('',task.done);
      if (!teacher && blank >= 0) {
        inputs[blank].focus();
        return toast(`${blank+1}번 답을 입력해 주세요.`);
      }
      const payload = {id, answers};
      if (teacher) {
        if(!testDate.value)return toast('실제 시험일을 입력하세요.');
        payload.exam_date=testDate.value;
        const missing = indices.find(i => expected?.[i] == null && overrides[i] == null);
        if (missing != null) {
          selectors[missing].focus();
          return toast(`${missing+1}번을 직접 판정해 주세요.`);
        }
        payload.marks = indices.map(correct);
        if (!window.confirm(`${student.name} · ${score(task.correct+payload.marks.slice(task.done).filter(Boolean).length)}\n미입력 답은 오답으로 처리됩니다. 채점을 승인하고 학생에게 공개하시겠어요?`)) return;
      } else if (!window.confirm('제출 후에는 수정할 수 없습니다. 모든 답을 제출하시겠어요?')) return;
      return locked(async () => {
        clearTimeout(pending);
        await serial;
        payload.revision=revision;
        const result=await call(teacher ? 'approve' : 'exam', payload);
        task.correct=result.correct;
        task.done=total;
        completed = true;
        clearDraft();
        if (!root.isConnected) return;
        if (teacher) {
          root.replaceChildren(node('p', '', '채점을 승인했습니다.'), button('목록으로', leave));
          await refresh();
        } else {
          await load();
          root.scrollIntoView({block:'start'});
        }
      });
    }
  }
  await load();
}
