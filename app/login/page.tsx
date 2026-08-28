'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ShieldCheck } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    const response = await fetch(`${API_URL}/auth/`, {method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:mode, username, password})});
    const data = await response.json();
    if (response.ok) window.location.href = '/'; else setMessage(data.error || 'Authentication failed.');
    setBusy(false);
  }
  return <main style={{minHeight:'100vh',display:'grid',placeItems:'center',padding:20,background:'radial-gradient(circle at top right,#d9efe4 0,#f7f9f5 42%)'}}><section className="panel" style={{width:'min(430px,100%)',padding:32}}><div className="brand" style={{padding:'0 0 26px',color:'var(--ink)'}}><div className="brand-mark" style={{background:'#163735'}}>+</div><span>dockai</span></div><div className="eyebrow">Clinician access</div><h1 style={{fontSize:26,marginTop:8}}>{mode === 'login' ? 'Welcome back.' : 'Create your account.'}</h1><p className="subtle">Access your imaging review workspace securely.</p><form onSubmit={submit} style={{display:'grid',gap:14,marginTop:24}}><label style={{fontSize:11}}>Username<input required value={username} onChange={(event) => setUsername(event.target.value)} style={fieldStyle}/></label><label style={{fontSize:11}}>Password<input required minLength={8} type="password" value={password} onChange={(event) => setPassword(event.target.value)} style={fieldStyle}/></label>{message && <p role="alert" style={{color:'#a45f43',fontSize:11,margin:0}}>{message}</p>}<button className="primary-button" disabled={busy} style={{justifyContent:'center'}}>{busy ? 'Connecting...' : mode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={14}/></button></form><button onClick={() => {setMode(mode === 'login' ? 'register' : 'login');setMessage('');}} style={{border:0,background:'transparent',color:'var(--mint-dark)',fontSize:11,fontWeight:700,marginTop:18}}>{mode === 'login' ? 'Create a clinician account' : 'Back to sign in'}</button><div style={{display:'flex',gap:8,alignItems:'center',marginTop:26,paddingTop:17,borderTop:'1px solid var(--line)',color:'var(--muted)',fontSize:10}}><ShieldCheck size={15} color="var(--mint-dark)"/> Sessions are managed by Django authentication.</div><Link href="/" style={{display:'block',marginTop:16,color:'var(--muted)',fontSize:10}}>Return to workspace</Link></section></main>;
}
const fieldStyle = {display:'block',width:'100%',marginTop:6,padding:10,border:'1px solid var(--line)',borderRadius:5,fontSize:12};