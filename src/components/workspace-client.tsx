"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { NOTICE } from "@/lib/constants";
async function call(url:string,method:string,body?:unknown){
 const response=await fetch(url,{method,headers:{"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json();
 if(!response.ok)throw new Error(data.error?.message??"暫時無法完成，請重試。");
 return data;
}
export function LogoutButton(){
 const [busy,setBusy]=useState(false);const [error,setError]=useState("");const router=useRouter();
 return <div><button className="subtle-button" disabled={busy} onClick={async()=>{setBusy(true);setError("");try{await call("/api/auth/logout","POST");router.replace("/login");router.refresh();}catch(e){setError(e instanceof Error?e.message:"登出失敗");}finally{setBusy(false);}}}>{busy?"登出中…":"登出本站"}</button>{error&&<p role="alert">{error}</p>}</div>;
}
const accounts=[{id:"student-a",name:"學生 A",description:"查看自己的模擬修課與私人資料"},{id:"student-b",name:"學生 B",description:"獨立資料，無法讀取學生 A 的紀錄"},{id:"teacher-a",name:"教師 A",description:"僅查看分配給教師 A 的模擬課程"},{id:"teacher-b",name:"教師 B",description:"僅查看分配給教師 B 的模擬課程"},{id:"admin",name:"管理員",description:"查看本站帳號概覽，不包含私人備註"}];
export function LoginForm({demo}:{demo:boolean}){
 const [busy,setBusy]=useState("");const [error,setError]=useState("");const router=useRouter();
 async function login(url:string,body:unknown,key:string){setBusy(key);setError("");try{await call(url,"POST",body);router.replace("/dashboard");router.refresh();}catch(e){setError(e instanceof Error?e.message:"登入失敗，請重試。");}finally{setBusy("");}}
 return <><p className="form-notice">{NOTICE}。請勿輸入學校帳號、密碼或真實學籍資料。</p>{error&&<p className="form-error" role="alert">{error}</p>}{demo?<><h2>選擇本機示範身分</h2><p>以下全為虛構帳號，無須輸入密碼。切換身分前請先登出。</p><div className="account-grid">{accounts.map(a=><button key={a.id} disabled={!!busy} onClick={()=>login("/api/auth/demo",{accountId:a.id},a.id)}><strong>{a.name}</strong><span>{a.description}</span><small>{busy===a.id?"正在登入…":"使用此身分 →"}</small></button>)}</div></>:<p className="form-notice">示範身分切換已停用。僅能使用管理員建立的獨立本站帳號。</p>}<section className="password-login"><h2>帳號登入</h2><form onSubmit={(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const data=new FormData(event.currentTarget);void login("/api/auth/login",{username:data.get("username"),password:data.get("password")},"password");}}><label>本站帳號<input name="username" autoComplete="username" required maxLength={60} /></label><label>本站密碼<input name="password" type="password" autoComplete="current-password" required maxLength={72} /></label><button className="button" disabled={!!busy}>{busy==="password"?"登入中…":"登入本站"}</button></form><p><Link href="/reset-password">使用管理員提供的重設碼</Link></p></section></>;
}
export function ProfileForm({profile}:{profile:{id:string;displayName:string;privateNote:string;version:number}}){
 const [name,setName]=useState(profile.displayName);const [note,setNote]=useState(profile.privateNote);const [version,setVersion]=useState(profile.version);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [error,setError]=useState("");const router=useRouter();
 async function save(event:FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setMessage("");setError("");try{const data=await call(`/api/profile/${encodeURIComponent(profile.id)}`,"PATCH",{displayName:name,privateNote:note,version});setName(data.profile.displayName);setNote(data.profile.privateNote);setVersion(data.profile.version);setMessage(data.message);router.refresh();}catch(e){setError(e instanceof Error?e.message:"儲存失敗，請重試。");}finally{setBusy(false);}}
 return <form className="profile-form" onSubmit={save}><p className="form-notice">{NOTICE}。只填寫虛構測試內容。</p><label htmlFor="display-name">本站顯示名稱<input id="display-name" value={name} onChange={e=>setName(e.target.value)} required maxLength={40} /></label><label htmlFor="private-note">私人測試備註<textarea id="private-note" value={note} onChange={e=>setNote(e.target.value)} maxLength={500} rows={5} aria-describedby="note-help" /></label><p id="note-help" className="hint">這份備註只供你自己的帳號讀取，最多 500 字；不會送交校方。</p>{error&&<p role="alert" className="form-error">{error}</p>}{message&&<p role="status" className="form-success">{message}</p>}<button className="button" disabled={busy}>{busy?"儲存中…":"儲存本站資料"}</button></form>;
}
