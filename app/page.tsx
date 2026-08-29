'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, Bell, CalendarDays, Check, ChevronDown, ClipboardList, FileImage, FileText, Filter, HelpCircle, Home, Maximize2, MoreHorizontal, RefreshCw, Search, Settings, SlidersHorizontal, Upload, UserRound, X, ZoomIn, ZoomOut } from 'lucide-react';

type FindingData = { label: string; description: string; confidence: number };
type ActivityEvent = { id: number; message: string; patient_name: string; created_at: string };
type Study = { id: number | string; name: string; patient_id?: string; type: string; age: string; time: string; status: string; initials: string; model_confidence?: number; primary_assessment?: string; findings?: FindingData[]; priority?: string; assigned_to?: string; clinical_notes?: string; draft_report?: string; image_url?: string | null };
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';
const toStudy = (study: { id: number; patient_name: string; patient_id: string; modality: string; age: number; status: string; model_confidence: number; primary_assessment: string; findings: FindingData[]; priority?: string; assigned_to?: string; clinical_notes?: string; draft_report?: string; image_url?: string | null; created_at: string }): Study => ({ id: study.id, name: study.patient_name, patient_id: study.patient_id, type: study.modality, age: `${study.age} yrs`, time: new Date(study.created_at).toLocaleString(), status: study.status === 'reviewed' ? 'Reviewed' : study.status === 'escalated' ? 'Escalated' : study.status === 'analyzed' ? 'Needs review' : study.status, initials: study.patient_name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(), model_confidence: study.model_confidence, primary_assessment: study.primary_assessment, findings: study.findings, priority: study.priority, assigned_to: study.assigned_to, clinical_notes: study.clinical_notes, draft_report: study.draft_report, image_url: study.image_url });

export default function HomePage() {
  const [studies, setStudies] = useState<Study[]>([]);
  const [selected, setSelected] = useState<Study | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [activeNav, setActiveNav] = useState('Overview');
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [notes, setNotes] = useState('');
  const [report, setReport] = useState('');
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [patientName, setPatientName] = useState('');
  const [patientId, setPatientId] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [uploadPriority, setUploadPriority] = useState('routine');

  useEffect(() => {
    fetch(`${API_URL}/studies/`, {credentials:'include'}).then(async (response) => {
      if (response.status === 401) { window.location.href = '/login'; throw new Error('Authentication required'); }
      if (!response.ok) throw new Error('Unable to load studies');
      const data = await response.json();
      const loadedStudies = data.studies.map(toStudy);
      setStudies(loadedStudies);
      setSelected(loadedStudies[0] || null);
      setNotes(loadedStudies[0]?.clinical_notes || '');
      setReport(loadedStudies[0]?.draft_report || '');
      fetch(`${API_URL}/activity/`).then((activityResponse) => activityResponse.json()).then((data) => setEvents(data.events || [])).catch(() => undefined);
    }).catch(() => setError('The imaging API is unavailable. Start Django or check the Render API URL.')).finally(() => setLoading(false));
  }, []);

  async function uploadStudy(file: File, metadata: { patientName: string; patientId: string; age: string; priority: string }) {
    setFileName(file.name);
    setError('');
    const formData = new FormData();
    formData.append('image', file);
    formData.append('patient_name', metadata.patientName || 'Uploaded patient');
    if (metadata.patientId) formData.append('patient_id', metadata.patientId);
    formData.append('age', metadata.age || '0');
    formData.append('priority', metadata.priority);
    try {
      const response = await fetch(`${API_URL}/studies/`, { method: 'POST', credentials:'include', body: formData });
      if (!response.ok) throw new Error('Upload failed');
      const created = toStudy(await response.json());
      setStudies((currentStudies) => [created, ...currentStudies]);
      setSelected(created);
      setReviewed(false);
      setNotes('');
      setReport('');
      const activityResponse = await fetch(`${API_URL}/activity/`);
      if (activityResponse.ok) setEvents((await activityResponse.json()).events || []);
    } catch { setError('Study upload failed. Confirm the Django API is running and try again.'); }
  }

  async function updateStatus(status: 'reviewed' | 'escalated') {
    if (!selected) return;
    setError('');
    try {
      const response = await fetch(`${API_URL}/studies/${selected.id}/`, { method: 'PATCH', credentials:'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
      if (!response.ok) throw new Error('Update failed');
      const updated = toStudy(await response.json());
      setSelected(updated);
      setStudies((currentStudies) => currentStudies.map((study) => study.id === updated.id ? updated : study));
      setReviewed(status === 'reviewed');
    } catch { setError('The review decision could not be saved.'); }
  }

  const activeStudy = selected || { id: '-', name: 'No studies yet', type: 'Upload a study to begin', age: '-', time: '-', status: 'Needs review', initials: '-' };
  const findings = activeStudy.findings || [];
  const visibleStudies = studies.filter((study) => `${study.name} ${study.id} ${study.type}`.toLowerCase().includes(query.toLowerCase()));
  const filteredStudies = visibleStudies.filter((study) => statusFilter === 'all' || study.status.toLowerCase().includes(statusFilter));
  const reviewedCount = studies.filter((study) => study.status === 'Reviewed').length;
  const pendingCount = studies.filter((study) => study.status === 'Needs review' || study.status === 'analyzing').length;
  const averageConfidence = studies.length ? Math.round(studies.reduce((total, study) => total + (study.model_confidence || 0), 0) / studies.length) : 0;
  const refreshStudies = () => { setLoading(true); setError(''); fetch(`${API_URL}/studies/`).then(async (response) => { if (!response.ok) throw new Error(); const data = await response.json(); const loadedStudies = data.studies.map(toStudy); setStudies(loadedStudies); const next = loadedStudies.find((study: Study) => study.id === selected?.id) || loadedStudies[0] || null; setSelected(next); setNotes(next?.clinical_notes || ''); setReport(next?.draft_report || ''); }).catch(() => setError('The imaging API is unavailable. Start Django or check the Render API URL.')).finally(() => setLoading(false)); };
  const saveStudyDetails = async (details: { priority?: string; assigned_to?: string; clinical_notes?: string; draft_report?: string }) => { if (!selected) return; const response = await fetch(`${API_URL}/studies/${selected.id}/`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify(details) }); if (!response.ok) { setError('Study details could not be saved.'); return; } const updated = toStudy(await response.json()); setSelected(updated); setStudies((current) => current.map((study) => study.id === updated.id ? updated : study)); };
  const exportReport = () => { if (!selected) return; const content = `DockAI draft report\nPatient: ${selected.name} (${selected.patient_id || selected.id})\nAssessment: ${selected.primary_assessment || 'Pending'}\n\n${report || 'No report drafted.'}\n\nClinical notes:\n${notes || 'None'}`; const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([content], {type:'text/plain'})); link.download = `${selected.patient_id || selected.id}-report.txt`; link.click(); URL.revokeObjectURL(link.href); };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">+</div><span>dockai</span></div>
      <nav>
        <p className="nav-label">Workspace</p>
        <NavItem icon={<Home size={16}/>} label="Overview" href="/" active={activeNav === 'Overview'} onClick={() => setActiveNav('Overview')} />
        <NavItem icon={<FileImage size={16}/>} label="Studies" href="/studies" active={activeNav === 'Studies'} onClick={() => setActiveNav('Studies')} />
        <NavItem icon={<ClipboardList size={16}/>} label="Worklist" href="/worklist" active={activeNav === 'Worklist'} onClick={() => setActiveNav('Worklist')} />
        <NavItem icon={<FileText size={16}/>} label="Reports" href="/reports" active={activeNav === 'Reports'} onClick={() => setActiveNav('Reports')} />
        <p className="nav-label" style={{marginTop:34}}>Manage</p>
        <NavItem icon={<Settings size={16}/>} label="Settings" href="/settings" active={activeNav === 'Settings'} onClick={() => setActiveNav('Settings')} />
        <NavItem icon={<HelpCircle size={16}/>} label="Support" href="/support" active={activeNav === 'Support'} onClick={() => setActiveNav('Support')} />
      </nav>
      <div className="sidebar-bottom"><div className="user-row"><div className="avatar">JC</div><div><strong>Dr. Jordan Chen</strong><br/><span style={{color:'#87a79d',fontSize:10}}>Radiology · Online</span></div></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">Thursday, August 27, 2026</div><h1>Good morning, Jordan.</h1><p className="subtle">Here is your imaging workspace for today.</p></div><div className="top-actions">{searchOpen && <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search studies" style={{height:40,border:'1px solid var(--line)',borderRadius:7,padding:'0 12px',width:170,fontSize:12}} />}<button className="icon-button" aria-label="Search" onClick={() => { setSearchOpen(!searchOpen); if (searchOpen) setQuery(''); }}><Search size={16}/></button><button className="icon-button" aria-label="Refresh studies" onClick={refreshStudies}><RefreshCw size={16}/></button><label className="primary-button"><Upload size={15}/><span>{fileName || 'Upload study'}</span><input type="file" accept=".dcm,.png,.jpg,.jpeg" onChange={(event) => { const file = event.target.files?.[0]; if (file) { setPendingFile(file); setPatientName(''); setPatientId(''); setPatientAge(''); setUploadPriority('routine'); } }} style={{display:'none'}} /></label></div></header>
      {error && <p role="alert" style={{background:'#fff1e9',border:'1px solid #f0d1c2',color:'#945d43',borderRadius:6,padding:'10px 13px',fontSize:11,margin:'-13px 0 20px'}}>{error}</p>}
      <section className="stats"><Stat label="Studies loaded" value={`${studies.length}`} trend={loading ? 'syncing' : 'live'} icon={<CalendarDays size={15}/>} /><Stat label="Awaiting review" value={`${pendingCount}`} trend={`${reviewedCount} reviewed`} icon={<ClipboardList size={15}/>} /><Stat label="Avg. confidence" value={`${averageConfidence}%`} trend="from loaded studies" icon={<Activity size={15}/>} /><Stat label="Review completion" value={`${studies.length ? Math.round((reviewedCount / studies.length) * 100) : 0}%`} trend="current worklist" icon={<Check size={15}/>} /></section>
      <div className="content-grid">
        <section className="panel"><div className="panel-header"><div><h2 className="panel-title">Current study</h2><span className="panel-meta">AI-assisted review · configured provider</span></div><button className="icon-button" aria-label="More options"><MoreHorizontal size={16}/></button></div><div className="viewer"><div className="xray-stage" style={{transform:`scale(${zoom / 100})`, transformOrigin:'center'}}>{activeStudy.image_url ? <img src={`${API_URL.replace(/\/api\/?$/, '')}${activeStudy.image_url}`} alt={`X-ray study for ${activeStudy.name}`} style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'contain',zIndex:1}} /> : <><span className="scan-label">{activeStudy.type} · {activeStudy.id}</span><div className="lung left"/><div className="lung right"/></>}<span className="scan-id">Study / {activeStudy.time}</span></div><div className="viewer-controls"><button aria-label="Zoom out" onClick={() => setZoom(Math.max(70, zoom - 10))}><ZoomOut size={14}/></button><button aria-label="Zoom in" onClick={() => setZoom(Math.min(140, zoom + 10))}><ZoomIn size={14}/></button><button aria-label="Fullscreen" onClick={() => document.querySelector('.xray-stage')?.requestFullscreen()}><Maximize2 size={14}/></button><span className="zoom">{zoom}%</span><button aria-label="Image settings"><SlidersHorizontal size={14}/></button></div></div><div className="panel-header" style={{borderTop:'1px solid var(--line)'}}><h2 className="panel-title">AI findings</h2><span className="panel-meta">{findings.length} observations</span></div><div className="findings">{findings.length ? findings.map((finding, index) => <Finding key={`${finding.label}-${index}`} color={finding.confidence > 70 ? 'orange' : 'yellow'} title={finding.label} copy={finding.description} confidence={`${finding.confidence}%`} green={finding.confidence === 0} />) : <p className="subtle" style={{padding:'16px 0'}}>No model findings returned.</p>}</div></section>
        <aside><section className="panel review-panel"><div className="panel-header"><div><h2 className="panel-title">Review decision</h2><span className="panel-meta">Requires clinician confirmation</span></div><Filter size={15} color="#71817e" /></div><div className="review-body"><div className="patient"><div className="patient-avatar">{activeStudy.initials}</div><div><p className="patient-name">{activeStudy.name}</p><p className="patient-detail">{activeStudy.id} · {activeStudy.age} · Female</p></div><span className="status">{reviewed ? 'Reviewed' : activeStudy.status}</span></div><div className="score-wrap"><div className="score"><strong>{activeStudy.model_confidence || 0}%</strong></div><div className="score-copy"><h3>Model confidence</h3><p>Moderate confidence.<br/>Clinical context recommended.</p></div></div><div className="assessment"><span className="assessment-label">Primary assessment</span><strong>{activeStudy.primary_assessment || 'Review recommended'}</strong><p>Findings require clinical correlation. Compare prior studies and assess symptoms.</p><small style={{display:'block',marginTop:10,color:'var(--mint-dark)',fontSize:10,fontWeight:700}}>Decision support only · clinician judgment required</small></div><div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:16}}><label style={{fontSize:10,color:'var(--muted)'}}>Priority<select value={activeStudy.priority || 'routine'} onChange={(event) => saveStudyDetails({priority:event.target.value})} style={{display:'block',width:'100%',marginTop:5,padding:7,border:'1px solid var(--line)',borderRadius:5,fontSize:11}}><option value="routine">Routine</option><option value="urgent">Urgent</option><option value="stat">STAT</option></select></label><label style={{fontSize:10,color:'var(--muted)'}}>Assigned to<input value={activeStudy.assigned_to || ''} onChange={(event) => setSelected({...activeStudy,assigned_to:event.target.value})} onBlur={(event) => saveStudyDetails({assigned_to:event.target.value})} style={{display:'block',width:'100%',marginTop:5,padding:7,border:'1px solid var(--line)',borderRadius:5,fontSize:11}} /></label></div><div className="actions"><button className="approve" onClick={() => updateStatus('reviewed')} disabled={!selected}><Check size={14} style={{verticalAlign:'middle',marginRight:5}}/> Confirm review</button><button className="flag" onClick={() => updateStatus('escalated')} disabled={!selected}><MoreHorizontal size={14} style={{verticalAlign:'middle',marginRight:5}}/> Escalate</button></div></div></section>
          <section className="panel activity"><div className="panel-header"><h2 className="panel-title">Clinical notes</h2><span className="panel-meta">Autosave on blur</span></div><div style={{padding:20}}><textarea value={notes} onChange={(event) => setNotes(event.target.value)} onBlur={() => saveStudyDetails({clinical_notes:notes})} placeholder="Add symptoms, history, or comparison notes..." style={{width:'100%',minHeight:86,resize:'vertical',border:'1px solid var(--line)',borderRadius:6,padding:10,fontSize:11,lineHeight:1.5}}/><h2 className="panel-title" style={{margin:'20px 0 8px'}}>Draft report</h2><textarea value={report} onChange={(event) => setReport(event.target.value)} onBlur={() => saveStudyDetails({draft_report:report})} placeholder="Write a draft report for clinician review..." style={{width:'100%',minHeight:110,resize:'vertical',border:'1px solid var(--line)',borderRadius:6,padding:10,fontSize:11,lineHeight:1.5}}/><button className="primary-button" onClick={exportReport} disabled={!selected} style={{marginTop:10,width:'100%',justifyContent:'center'}}><FileText size={14}/> Export draft report</button></div></section>
        </aside>
      </div>
      <section className="panel" style={{marginTop:22}}><div className="panel-header"><div><h2 className="panel-title">Today&apos;s worklist</h2><span className="panel-meta">{loading ? 'Loading studies...' : `${filteredStudies.length} of ${studies.length} studies`}</span></div><div style={{display:'flex',gap:8,alignItems:'center'}}><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter status" style={{height:32,border:'1px solid var(--line)',borderRadius:5,fontSize:10,padding:'0 6px'}}><option value="all">All statuses</option><option value="needs">Needs review</option><option value="reviewed">Reviewed</option><option value="escalated">Escalated</option></select><button className="icon-button" aria-label="Filter worklist" onClick={() => setSearchOpen(true)}><Filter size={15}/></button></div></div>{filteredStudies.map(study => <button key={study.id} onClick={() => {setSelected(study); setReviewed(study.status === 'Reviewed'); setNotes(study.clinical_notes || ''); setReport(study.draft_report || '');}} style={{display:'grid',gridTemplateColumns:'38px 1fr 1fr 90px 100px',alignItems:'center',gap:14,width:'100%',padding:'13px 20px',background:selected?.id===study.id?'#f4faf5':'white',border:0,borderBottom:'1px solid #edf1ee',textAlign:'left'}}><div className="patient-avatar" style={{width:32,height:32,fontSize:10}}>{study.initials}</div><div><strong style={{fontSize:12}}>{study.name}</strong><span style={{display:'block',fontSize:10,color:'var(--muted)',marginTop:3}}>{study.id} · {study.type}</span></div><span style={{fontSize:11,color:'var(--muted)'}}>{study.time}</span><span style={{fontSize:10,fontWeight:700,color:study.priority==='stat'?'#ba6741':study.priority==='urgent'?'#b28736':'var(--muted)'}}>{(study.priority || 'routine').toUpperCase()}</span><span className={study.status==='Reviewed'?'green-text':''} style={{fontSize:10,fontWeight:700}}>{study.status}</span><ChevronDown size={14} color="#90a09a" style={{justifySelf:'end'}} /></button>)}</section>
      {pendingFile && <div role="dialog" aria-modal="true" style={{position:'fixed',inset:0,zIndex:20,background:'rgba(15,35,33,.55)',display:'grid',placeItems:'center',padding:20}}><div className="panel" style={{width:'min(480px,100%)',boxShadow:'0 24px 80px rgba(15,35,33,.3)'}}><div className="panel-header"><div><h2 className="panel-title">Add study details</h2><span className="panel-meta">{pendingFile.name}</span></div><button className="icon-button" aria-label="Close upload dialog" onClick={() => setPendingFile(null)}><X size={15}/></button></div><div style={{padding:20,display:'grid',gap:13}}><label style={{fontSize:11}}>Patient name<input value={patientName} onChange={(event) => setPatientName(event.target.value)} placeholder="Full name" style={fieldStyle}/></label><div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}><label style={{fontSize:11}}>Patient ID<input value={patientId} onChange={(event) => setPatientId(event.target.value)} placeholder="Optional" style={fieldStyle}/></label><label style={{fontSize:11}}>Age<input type="number" min="0" max="130" value={patientAge} onChange={(event) => setPatientAge(event.target.value)} placeholder="Years" style={fieldStyle}/></label></div><label style={{fontSize:11}}>Priority<select value={uploadPriority} onChange={(event) => setUploadPriority(event.target.value)} style={fieldStyle}><option value="routine">Routine</option><option value="urgent">Urgent</option><option value="stat">STAT</option></select></label><div style={{display:'flex',justifyContent:'flex-end',gap:8,marginTop:5}}><button className="icon-button" style={{width:'auto',padding:'0 12px'}} onClick={() => setPendingFile(null)}>Cancel</button><button className="primary-button" onClick={async () => { const file = pendingFile; setPendingFile(null); if (file) await uploadStudy(file, {patientName,patientId,age:patientAge,priority:uploadPriority}); }}>Analyze study <Upload size={14}/></button></div></div></div></div>}
    </main>
  </div>
}
function NavItem({icon,label,href,active,onClick}:{icon:React.ReactNode,label:string,href:string,active:boolean,onClick:()=>void}) { return <Link className={`nav-link ${active?'active':''}`} href={href} onClick={onClick}>{icon}<span>{label}</span></Link> }
function Stat({label,value,trend,icon}:{label:string,value:string,trend:string,icon:React.ReactNode}) { return <div className="stat"><div className="stat-head"><span>{label}</span>{icon}</div><div className="stat-value">{value} <span className="stat-trend">{trend}</span></div></div> }
function Finding({color,title,copy,confidence,green=false}:{color:string,title:string,copy:string,confidence:string,green?:boolean}) { return <div className="finding"><div className={`dot ${green?'green':color==='yellow'?'yellow':''}`}/><div><h3>{title}</h3><p>{copy}</p></div><span className={`confidence ${green?'green-text':''}`}>{confidence}</span></div> }
function ActivityItem({icon,copy,time}:{icon:React.ReactNode,copy:string,time:string}) { return <div className="activity-item"><div className="activity-icon">{icon}</div><div className="activity-copy">{copy}<span>{time}</span></div></div> }
const fieldStyle = {display:'block',width:'100%',marginTop:6,padding:9,border:'1px solid var(--line)',borderRadius:5,fontSize:11};
