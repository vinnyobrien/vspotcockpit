import React, {useEffect, useState} from 'react';
import {Big, Card, Mono, Pill} from '../lib/ui.jsx';

const views = [
  ['guests','Guest applications'],
  ['prospects','Client prospects'],
  ['contacts','Contacts'],
  ['sponsors','Sponsorship enquiries'],
];

export default function BackstageApplications() {
  const [rows,setRows] = useState(null);
  const [view,setView] = useState('guests');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState('');
  const [issued,setIssued] = useState({});

  async function load() {
    try {
      const response = await fetch('/api/backstage-applications',{credentials:'same-origin'});
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.items)) throw new Error(data.error || 'Could not load Backstage Pass applications.');
      setRows(data.items);
      setError('');
    } catch (issue) {setError(issue.message);}
  }
  useEffect(()=>{load();},[]);

  async function issuePass(application) {
    setBusy(application.id);
    try {
      const response = await fetch('/api/guest-pass-admin',{method:'POST',credentials:'same-origin',
        headers:{'content-type':'application/json'},body:JSON.stringify({applicationId:application.id})});
      const data = await response.json();
      if (!response.ok || !data.pass) throw new Error(data.error || 'Could not issue the backstage pass.');
      setIssued(current=>({...current,[application.id]:data.pass}));
      setError('');
    } catch (issue) {setError(issue.message);}
    finally {setBusy('');}
  }

  const contacts = [...new Set((rows || []).map(row=>row.email))].map(email=>{
    const submissions = rows.filter(row=>row.email===email);
    return {...submissions[0], reasons:submissions.map(row=>row.kind==='guest'?row.show:'Sponsorship')};
  });
  const visible = view==='contacts' ? contacts : (rows || []).filter(row=>{
    if (view==='sponsors') return row.kind==='sponsor';
    if (view==='prospects') return row.clientFollowup;
    return row.kind==='guest';
  });
  return <Card style={{marginBottom:18}}>
    <Big s={22}>Backstage Pass applications</Big>
    <div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'10px 0'}}>
      {views.map(([key,label])=><Pill key={key} sm tone={view===key?'solid':'ghost'} onClick={()=>setView(key)}>{label}</Pill>)}
      <Pill sm tone="ghost" onClick={load}>Refresh</Pill>
    </div>
    {error && <p role="alert">{error}</p>}
    {!rows && !error && <p>Loading applications…</p>}
    {rows && !visible.length && <p>No applications in this view yet.</p>}
    {visible.map(row=><article key={row.id} style={{padding:'12px 0',borderTop:'1px solid #d5cfbf'}}>
      <strong>{row.name}</strong>{row.company && ` · ${row.company}`}
      <div><a href={`mailto:${row.email}`}>{row.email}</a>
        {row.linkedin && <> · <a href={row.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></>}
      </div>
      <Mono>{row.reasons ? [...new Set(row.reasons)].join(' · ') : `${row.show || 'Sponsorship'} · ${row.receivedAt.slice(0,10)}`}</Mono>
      {view!=='contacts' && <>
        <p style={{whiteSpace:'pre-wrap'}}>{row.reason}</p>
        {row.bio && <details><summary>Bio</summary><p style={{whiteSpace:'pre-wrap'}}>{row.bio}</p></details>}
        {row.hasPhoto && <p><a href={`/api/backstage-applications?photo=${row.id}`}>Download application photo</a></p>}
        {view==='guests' && <Pill sm disabled={Boolean(busy)} onClick={()=>issuePass(row)}>{busy===row.id?'Creating pass…':'Create or open guest pass'}</Pill>}
        {issued[row.id] && <p role="status"><a href={issued[row.id].passUrl} target="_blank" rel="noreferrer">Open private pass</a> · Guest password <code>{issued[row.id].guestPassword}</code></p>}
      </>}
    </article>)}
  </Card>;
}
