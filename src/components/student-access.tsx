'use client';
import { useState, type FormEvent } from 'react';

export function StudentAccess() {
  const [disable,setDisable]=useState(false);
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState({message:'',token:''});
  const [error,setError]=useState('');
  function clear() {setResult({message:'',token:''});setError('');}
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form=e.currentTarget;
    const data=new FormData(form);
    const username=String(data.get('username')).trim();
    const displayName=String(data.get('displayName')).trim();
    if(disable&&!confirm('確定停用 '+displayName+'（'+username+'）？所有登入將立即失效，資料會保留。'))return;
    clear();setBusy(true);
    try {
      const r=await fetch('/api/admin/students',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:disable?'disable':'create',username,displayName})});
      const response=await r.json();
      if(!r.ok)throw Error(response.error?.message??'操作失敗');
      setResult({message:username+(disable?' 已停用，登入已撤銷。':' 已建立。請私下交付一次性啟用碼，學生須在 15 分鐘內至「重設密碼」設定密碼。'),token:response.token??''});
      form.reset();
    }catch(err){setError(err instanceof Error?err.message:'請檢查網路連線');}
    finally{setBusy(false);}
  }
  return <section className="workspace-panel">
    <div className="quick-links">{[false,true].map(mode=><button type="button" key={String(mode)}
      aria-pressed={disable===mode} disabled={busy} className={disable===mode?'button':'subtle-button'}
      onClick={()=>{setDisable(mode);clear();}}>{mode?'停用學生':'新增學生'}</button>)}</div>
    <form key={String(disable)} className="student-access" onSubmit={submit}>
      <label>學生帳號<input required autoComplete="off" name="username" pattern="(?:[a-z0-9]|-){3,40}" placeholder="3 至 40 個小寫英數字或連字號"/></label>
      <label>學生顯示名稱<input required name="displayName" maxLength={60} autoComplete="off"/></label>
      <button disabled={busy} className="button">{busy?'處理中…':disable?'確認停用':'建立學生帳號'}</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {result.message&&<p role="status">{result.message}</p>}
    {result.token&&<div className="student-access"><label>一次性啟用碼<input readOnly value={result.token} onFocus={e=>e.currentTarget.select()}/></label>
      <button className="subtle-button" onClick={clear}>已保存，隱藏啟用碼</button></div>}
  </section>;
}
