const project='ucpdpwgprxtrnkkmstoj';
const publishable='sb_publishable_rfMIt9kP-Gja4Jaj3JYMYg_ZEydKjrx';
export {project,publishable};
export async function rpc(action,payload={},ticket=null){
  if(!project || !publishable.startsWith('sb_publishable_'))
    throw new Error('Supabase 연결을 설정한 후 로그인해 주세요.');
  const res=await fetch(`https://${project}.supabase.co/rest/v1/rpc/classroom`,{
    method:'POST',headers:{apikey:publishable,'Content-Type':'application/json'},
    body:JSON.stringify({action,payload,ticket}),cache:'no-store',credentials:'omit'
  });
  const data=await res.json();
  if(!res.ok || data?.message){
    if(data?.message==='다시 로그인하세요.') throw new Error('세션이 만료되었습니다. 다시 로그인하세요.');
    throw new Error(data?.message || '요청을 처리하지 못했습니다.');
  }
  return data;
}
