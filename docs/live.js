const chunk = 32 * 1024, limit = 8 * 1024 * 1024;
const photos = new Map([['jpg','image/jpeg'],['jpeg','image/jpeg'],['png','image/png'],['webp','image/webp']]);
const extensions = [...photos.keys(),'pdf','txt','docx','pptx','xlsx','hwpx'];
const encoder = new TextEncoder();
const decode = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
function encode(bytes) {
  let str = '';
  for (let i=0; i<bytes.length; i+=8192)
    str += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(str);
}

function fileType(name,size) {
  if (typeof name !== 'string' || name.length > 160 ||
      !/^[^\\/:*?"<>|\x00-\x1f\u202a-\u202e\u2066-\u2069]+\.[a-z0-9]+$/i.test(name) ||
      !Number.isInteger(size) || size<1 || size>limit) return;
  const ext = name.split('.').pop().toLowerCase();
  if (extensions.includes(ext)) return photos.get(ext) || 'application/octet-stream';
}

export function mountLive(host,{student,teacher,call,toast,project,publishable}) {
  const root = document.createElement('div');
  root.className = 'oc-live';
  root.innerHTML = `
    <div class="lc-head">
      <div><strong></strong><span role="status">보안 연결 중…</span></div>
      <button type="button" class="lc-end">대화 종료</button>
    </div>
    <div class="lc-log" role="log" aria-label="실시간 대화" tabindex="0"></div>
    <div class="lc-progress" role="status"></div>
    <div class="lc-write">
      <input type="file" hidden>
      <button type="button" class="lc-add" disabled>첨부</button>
      <textarea rows="1" maxlength="2000" autocomplete="off" spellcheck="false"
        aria-label="메시지" placeholder="메시지 입력 · Shift+Enter 줄바꿈" disabled></textarea>
      <button type="button" class="primary" disabled>전송</button>
    </div>
    <div class="lc-note">사진(JPG·PNG·WebP), PDF, TXT, DOCX, PPTX, XLSX, HWPX · 최대 8MB<br>
      나가면 양쪽의 대화와 첨부가 사라집니다. 다운로드한 파일은 기기에 남습니다.</div>`;
  host.replaceChildren(root);
  const $ = selector => root.querySelector(selector);
  const status = $('.lc-head span'), log = $('.lc-log'), progress = $('.lc-progress');
  const input = $('textarea'), picker = $('input'), attach = $('.lc-add'), send = $('.primary');
  const other = teacher ? `${student.name} 학생` : '선생님';
  $('strong').textContent = `${other}과의 1:1 대화`;
  picker.accept = extensions.map(x=>'.'+x).join(',');
  const urls = new Map();
  let closed = false, socket, key, topic, id, peer, goodbye, joined = false;
  let retry, failures = 0, ref = 0, heartbeat, lastBeat, seen = 0;
  let outgoing, incoming, sent = 0, received = 0, online = false;

  function update() {
    status.textContent = !joined ? '다시 연결 중…' : online ? '온라인' : '상대방 입장 대기 중';
    root.classList.toggle('lc-online',online);
    input.disabled = !online;
    send.disabled = attach.disabled = !online || !!outgoing;
    const info = [];
    if (outgoing) info.push(outgoing.file ? `보내는 중 ${Math.floor(outgoing.offset/outgoing.file.size*100)}%` : '전송 확인 중…');
    if (incoming) info.push(`받는 중 ${Math.floor(incoming.offset/incoming.size*100)}%`);
    progress.textContent = info.join(' · ');
  }

  function display(mine,text,file) {
    const item = document.createElement('div');
    item.className = mine ? 'lc-item lc-mine' : 'lc-item';
    const label = document.createElement('small');
    label.textContent = `${mine?'나':other} · ${new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})}`;
    const body = document.createElement('div');
    if (file) {
      const url = URL.createObjectURL(file.blob);
      urls.set(item,url);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      if (file.blob.type.startsWith('image/')) {
        const img = document.createElement('img');
        img.alt = '사진 미리보기';
        img.onload = () => { log.scrollTop = log.scrollHeight; };
        img.onerror = () => { if (!closed) toast('사진을 미리 볼 수 없습니다.'); };
        img.src = url;
        link.append(img);
      }
      link.append(`${file.name} · ${Math.ceil(file.blob.size/1024)}KB ↓ 다운로드`);
      body.append(link);
    } else body.textContent = text;
    item.append(label,body);
    log.append(item);
    while (log.childElementCount>200 || urls.size>10) {
      const first = log.firstElementChild;
      if (urls.has(first)) URL.revokeObjectURL(urls.get(first));
      urls.delete(first);
      first.remove();
    }
    log.scrollTop = log.scrollHeight;
  }

  function frame(event,payload,room=topic) {
    if (socket?.readyState !== WebSocket.OPEN) return;
    const token = String(++ref);
    socket.send(JSON.stringify({topic:room,event,payload,ref:token}));
    return token;
  }

  async function seal(message) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = encoder.encode(JSON.stringify({...message,from:id,teacher}));
    const cipher = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,data);
    return {iv:encode(iv),data:encode(new Uint8Array(cipher))};
  }

  function broadcast(packet) {
    if (joined) frame('broadcast',{type:'broadcast',event:'live',payload:packet});
  }

  async function control(kind,to,n) {
    const packet = await seal({kind,to,n});
    if (!closed) broadcast(packet);
  }

  // Pre-seal the exit notice so synchronous unmount can queue it before close().
  function finish(reason,notify=true) {
    if (closed) return;
    closed = true;
    clearInterval(clock);
    clearTimeout(retry);
    window.removeEventListener('pagehide',cleanup);
    if (notify && goodbye) broadcast(goodbye);
    socket?.close();
    socket = key = outgoing = incoming = goodbye = null;
    input.value = picker.value = '';
    log.replaceChildren();
    urls.forEach(url=>URL.revokeObjectURL(url));
    urls.clear();
    root.replaceChildren();
    if (reason) {
      root.className = 'oc-live lc-ended';
      root.textContent = reason;
      root.setAttribute('role','status');
    }
  }
  function cleanup() { finish(); root.remove(); }
  function fail() {
    if (!closed) {
      finish('전송을 확인할 수 없어 대화를 종료했습니다. 다시 입장해 주세요.');
      toast('실시간 대화 전송 오류');
    }
  }

  // One outstanding sequence per direction. A lost ACK repeats the same
  // sealed packet, never the append; counters survive socket reconnects.
  async function prepare(job) {
    const {file,text,offset} = job;
    const data = {kind:'data',to:peer,n:++sent,text};
    if (file) {
      const bytes = await file.slice(offset,offset+chunk).arrayBuffer();
      if (closed) return;
      Object.assign(data,{name:file.name,size:file.size,offset,part:encode(new Uint8Array(bytes))});
    }
    const packet = await seal(data);
    if (closed) return;
    job.packet = packet;
    job.tries = 0;
    transmit();
  }
  function transmit() {
    if (!online || !outgoing?.packet) return;
    if (++outgoing.tries>6) return fail();
    outgoing.at = Date.now();
    broadcast(outgoing.packet);
  }
  function start(text,file) {
    if (!online || outgoing) return;
    outgoing = {text,file,offset:0};
    update();
    prepare(outgoing).catch(fail);
  }
  function acknowledge(n) {
    if (!outgoing?.packet || n!==sent) return;
    const {file,text} = outgoing;
    outgoing.packet = null;
    outgoing.offset += chunk;
    if (file && outgoing.offset<file.size) {
      prepare(outgoing).catch(fail);
    } else {
      display(true,text,file && {name:file.name,blob:file.slice(0,file.size,fileType(file.name,file.size))});
      outgoing = null;
    }
    update();
  }
  function receive(m) {
    if (m.n===received+1) {
      if (typeof m.text==='string' && m.text.trim() && m.text.length<=2000 && !incoming) {
        display(false,m.text);
      } else {
        const type = fileType(m.name,m.size);
        if (!type || typeof m.part!=='string') return fail();
        const bytes = decode(m.part);
        if (!incoming) incoming = {name:m.name,size:m.size,offset:0,parts:[]};
        if (incoming.name!==m.name || incoming.size!==m.size || incoming.offset!==m.offset ||
            bytes.length!==Math.min(chunk,m.size-m.offset)) return fail();
        incoming.parts.push(bytes);
        incoming.offset += bytes.length;
        if (incoming.offset===m.size) {
          display(false,null,{name:m.name,blob:new Blob(incoming.parts,{type})});
          incoming = null;
        }
      }
      received++;
      update();
    }
    if (m.n===received) control('ack',peer,received).catch(fail);
  }

  async function accept(packet,ws) {
    let m;
    try {
      const clear = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(packet.iv)},key,decode(packet.data));
      m = JSON.parse(new TextDecoder().decode(clear));
    } catch { return; } // Public broadcasts are untrusted.
    if (closed || socket!==ws || m?.teacher!==!teacher || typeof m.from!=='string' ||
        (peer && peer!==m.from)) return;
    if (m.kind==='hello') return control('here',m.from);
    if (m.to!==id) return;
    if (m.kind==='end') return finish('상대방이 대화를 종료했습니다.',false);
    if (!peer) {
      if (m.kind!=='here') return;
      const exit = await seal({kind:'end',to:m.from});
      if (closed || socket!==ws) return;
      goodbye = exit;
      peer = m.from;
      seen = Date.now();
      await control('here',peer);
      if (closed || socket!==ws) return;
    }
    seen = Date.now();
    if (!online) {
      online = true;
      update();
      transmit();
    }
    if (m.kind==='data') receive(m);
    if (m.kind==='ack') acknowledge(m.n);
  }

  function reconnect() {
    if (closed) return;
    const old = socket;
    socket = null;
    old?.close();
    joined = online = false;
    update();
    if (!failures) toast('연결이 끊겨 다시 시도합니다.');
    retry = setTimeout(connect,Math.min(15000,1000*2**failures++));
  }
  function connect() {
    if (closed) return;
    let ws;
    try {
      ws = new WebSocket(`wss://${project}.supabase.co/realtime/v1/websocket?apikey=${encodeURIComponent(publishable)}&vsn=1.0.0`);
    } catch { return reconnect(); }
    socket = ws;
    lastBeat = Date.now();
    let joinRef, queue = Promise.resolve();
    ws.onopen = () => {
      if (ws!==socket) return;
      joinRef = frame('phx_join',{config:{broadcast:{self:false,ack:false},presence:{enabled:false},postgres_changes:[],private:false}});
    };
    ws.onclose = ws.onerror = () => { if (ws===socket) reconnect(); };
    ws.onmessage = ({data}) => {
      if (ws!==socket || typeof data!=='string' || data.length>80000) return;
      let msg;
      try { msg = JSON.parse(data); } catch { return; }
      if (msg?.topic==='phoenix' && msg.ref===heartbeat && msg.event==='phx_reply') {
        heartbeat = null;
        return;
      }
      if (msg?.topic!==topic) return;
      const {event,payload} = msg;
      if (event==='phx_error' || event==='phx_close' || payload?.status==='error') return reconnect();
      if (event==='phx_reply' && msg.ref===joinRef && payload?.status==='ok') {
        joined = true;
        failures = 0;
        heartbeat = null;
        lastBeat = Date.now();
        update();
        control('hello').catch(fail);
      } else if (joined && event==='broadcast' && payload?.event==='live') {
        queue = queue.then(()=>accept(payload.payload,ws)).catch(fail);
      }
    };
  }

  let ping = 0;
  const clock = setInterval(()=>{
    const now = Date.now();
    if (peer && now-seen>45000) return finish('상대방과 연결이 끊겨 대화를 지웠습니다.');
    if (!socket) return;
    if (now-lastBeat>15000) {
      if (!joined || heartbeat) return reconnect();
      heartbeat = frame('heartbeat',{},'phoenix');
      lastBeat = now;
    }
    if (!joined) return;
    if (online && now-seen>15000) { online = false; update(); }
    if (now-ping>=5000) { ping = now; control('hello').catch(fail); }
    if (outgoing?.packet && now-outgoing.at>2500) transmit();
  },1000);

  $('.lc-end').onclick = () => finish('대화를 종료하고 내용을 지웠습니다.');
  attach.onclick = () => picker.click();
  picker.onchange = () => {
    const file = picker.files[0];
    picker.value = '';
    if (!file) return;
    if (!fileType(file.name,file.size)) return toast('지원하는 형식의 8MB 이하 파일을 선택해 주세요. 빈 파일은 보낼 수 없습니다.');
    start(undefined,file);
  };
  send.onclick = () => {
    const text = input.value.trim();
    if (!text || outgoing || !online) return;
    start(text);
    input.value = '';
    input.focus();
  };
  input.onkeydown = e => {
    if (e.key==='Enter' && !e.shiftKey && !e.isComposing && e.keyCode!==229) {
      e.preventDefault();
      send.click();
    }
  };
  window.addEventListener('pagehide',cleanup);
  async function init() {
    const {channel} = await call('room',{student:student.id});
    if (closed) return;
    if (typeof channel!=='string' || !channel || !/^[a-z0-9-]+$/i.test(project) || !publishable) throw Error();
    id = crypto.randomUUID();
    const hash = label => crypto.subtle.digest('SHA-256',encoder.encode(`onclass.live.v1:${label}:${channel}`));
    const [route,secret] = await Promise.all([hash('topic'),hash('key')]);
    const imported = await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt','decrypt']);
    if (closed) return;
    key = imported;
    topic = 'realtime:live-'+Array.from(new Uint8Array(route),b=>b.toString(16).padStart(2,'0')).join('');
    connect();
  }
  init().catch(()=>{
    if (!closed) {
      finish('보안 연결에 실패했습니다. 로그인 상태와 HTTPS 연결을 확인해 주세요.');
      toast('대화방에 입장할 수 없습니다.');
    }
  });
  return cleanup;
}
