export function addressFields(value='',esc){
  const [,zip='',base='',detail='']=/^(?:\[(\d{5})\] )?([^\n]*)(?:\n([\s\S]*))?$/.exec(value||'');
  return `<div style="grid-column:1/-1">
    <div class="actions"><label>우편번호<input name="zip" value="${zip}" inputmode="numeric" maxlength="5" pattern="[0-9]{5}" placeholder="선택"></label>
    <button type="button" data-do="postcode" class="soft">주소 검색</button></div>
    <small>카카오 주소 검색에서 도로명이나 지번을 입력하세요. 직접 입력도 가능합니다.</small>
    <label>기본주소<input name="address" maxlength="500" value="${esc(base)}" placeholder="도로명 또는 지번 주소"></label>
    <label>상세주소<input name="detail" maxlength="500" value="${esc(detail)}" placeholder="동·호수 등"></label>
  </div>`;
}

export function packAddress(data){
  const base=data.address.trim(), detail=data.detail.trim();
  if(!base && (data.zip || detail)) throw new Error('기본주소를 입력하세요.');
  data.address=(data.zip?`[${data.zip}] `:'')+base+(detail?`\n${detail}`:'');
  if(data.address.length>500) throw new Error('주소는 우편번호를 포함해 500자 이내로 입력하세요.');
  delete data.zip;
  delete data.detail;
}

export function searchAddress(form,toast){
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-label','도로명·지번 주소 검색');
  dialog.style.cssText='width:min(96vw,560px);padding:12px;border:1px solid var(--cp-border);background:var(--cp-surface);color:var(--cp-text);border-radius:16px';
  dialog.innerHTML=`<div class="row"><strong>주소 검색</strong><button type="button">닫기</button></div>
    <div id="picker" style="width:100%;height:68svh"></div>`;
  const close=()=>dialog.close();
  dialog.querySelector('button').onclick=close;
  function receive({zonecode:zip,address:base}){
    if(!/^\d{5}$/.test(zip) || typeof base!=='string'||!base.trim()||base.length>450)return;
    const fields=form.elements;
    if(fields.address.value!==base)fields.detail.value='';
    fields.zip.value=zip;
    fields.address.value=base;
    close();
    fields.detail.focus();
  }
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  const fail=()=>{close();toast('검색을 불러오지 못했습니다. 주소를 직접 입력하세요.');};
  function show(){
    if(!dialog.open)return;
    const Postcode=window.kakao?.Postcode||window.daum?.Postcode;
    if(!Postcode)return fail();
    new Postcode({width:'100%',height:'100%',oncomplete:receive}).embed(dialog.querySelector('#picker'));
  }
  if(window.kakao?.Postcode||window.daum?.Postcode)return show();
  const script=document.createElement('script');
  script.src='https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
  script.referrerPolicy='no-referrer';
  script.onload=show;
  script.onerror=fail;
  document.head.append(script);
}
