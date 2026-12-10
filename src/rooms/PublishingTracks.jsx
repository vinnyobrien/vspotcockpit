import React, {useEffect, useState} from 'react';
import {Card, Pill, Field, Big, Mono} from '../lib/ui.jsx';
import {getPublishingTracks, savePublishingTrack} from '../lib/api.js';
import {newTrack, releaseStates, trackDestinations, trackProblem, videoChannels, websiteEntry} from '../lib/publishing-tracks.js';

const emptyOutcome = {state: 'Planned', url: '', note: ''};

export default function PublishingTracks({onAskDot}) {
  const [desk, setDesk] = useState(null);
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [showExport, setShowExport] = useState(false);

  async function load() {
    setBusy(true);
    try {
      const current = await getPublishingTracks();
      setDesk(current);
      setItem(previous => current.items.find(row => row.id === previous?.id) || previous || current.items[0] || null);
      setError('');
    } catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }
  useEffect(() => { load(); }, []);

  function change(key, value) {
    setItem(previous => ({...previous, [key]: value}));
    setNotice('');
  }
  function changeOutcome(channel, key, value) {
    setItem(previous => ({...previous, outcomes: {
      ...previous.outcomes, [channel]: {...emptyOutcome, ...previous.outcomes[channel], [key]: value},
    }}));
    setNotice('');
  }
  function toggleChannel(channel) {
    const next = new Set(item.videoChannels);
    if (next.has(channel)) next.delete(channel);
    else next.add(channel);
    const outcomes = Object.fromEntries(Object.entries(item.outcomes).filter(([destination, record]) =>
      destination !== channel || next.has(channel) || record.state !== 'Planned'));
    setItem({...item, videoChannels: [...next], outcomes});
  }
  async function save() {
    const issue = trackProblem(item);
    if (issue) { setError(issue); return; }
    setBusy(true);
    try {
      setDesk(await savePublishingTrack(item, desk.revision));
      setError('');
      setNotice('Publishing track saved.');
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <Card style={{marginBottom:18}}>
    <Big s={23}>Publishing tracks</Big>
    <p>Essays go from LinkedIn to Substack to V-Spot News. Shorts go to your selected video channels and V-Spot News, then back out through Substack and LinkedIn.</p>
    {error && <p role="alert">{error} <button type="button" disabled={busy} onClick={load}>Reload saved records</button></p>}
    {!desk && !error && <p>Loading publishing tracks…</p>}
    {desk && <>
      <div style={{display:'flex',gap:10,flexWrap:'wrap',marginBottom:14}}>
        <Pill sm disabled={busy} onClick={() => {setItem(newTrack('essay'));setNotice('');setShowExport(false);}}>New essay track</Pill>
        <Pill sm disabled={busy} onClick={() => {setItem(newTrack('short'));setNotice('');setShowExport(false);}}>New short track</Pill>
        <select aria-label="Saved publishing track" disabled={busy} value={desk.items.some(row=>row.id===item?.id)?item.id:''} onChange={event => {
          setItem(desk.items.find(row=>row.id===event.target.value)||null);setNotice('');setShowExport(false);
        }}>
          <option value="">Select a saved track</option>
          {desk.items.map(row=><option key={row.id} value={row.id}>{row.title} · {row.track}</option>)}
        </select>
      </div>
      {item && <fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
        <legend><strong>{item.track === 'essay' ? 'Essay' : 'Short'}</strong></legend>
        {[['title','Title'],['slug','Website slug'],['source','Original article or clip source'],['byline','Website byline'],['date','Publication date'],['summary','Website summary'],['body',item.track === 'essay' ? 'Website article' : 'Clip context or transcript with publication rights']].map(([key,label]) =>
          <label key={key} style={{display:'block',marginTop:8}}>{label}
            {key==='slug' && desk.items.some(row=>row.id===item.id) ? <p>{item.slug}</p> :
              key==='date' ? <input type="date" value={item.date} onChange={event=>change(key,event.target.value)}/> :
              <Field value={item[key]} rows={key==='body'?5:undefined} onChange={value=>change(key,value)}/>}
          </label>
        )}
        {item.track === 'short' && <>
          <label>Public YouTube video or MP4 URL<Field value={item.playback} onChange={value=>change('playback',value)}/></label>
          <p>Video destinations</p>
          <div style={{display:'flex',gap:12,flexWrap:'wrap'}}>
            {videoChannels.map(channel=><label key={channel}><input type="checkbox" checked={item.videoChannels.includes(channel)}
              disabled={Boolean(item.outcomes[channel] && item.outcomes[channel].state !== 'Planned')}
              onChange={()=>toggleChannel(channel)}/> {channel}</label>)}
          </div>
        </>}
        {trackDestinations(item).map(channel=>{
          const record = item.outcomes[channel] || emptyOutcome;
          return <div key={channel} style={{borderTop:'1px solid currentColor',marginTop:12,paddingTop:8}}>
            <strong>{channel}</strong>
            <div style={{display:'flex',gap:12,flexWrap:'wrap'}}>
              <label>Status <select value={record.state} onChange={event=>changeOutcome(channel,'state',event.target.value)}>
                {releaseStates.map(state=><option key={state}>{state}</option>)}
              </select></label>
              <label>Verified URL<Field value={record.url} onChange={value=>changeOutcome(channel,'url',value)}/></label>
              <label>Schedule reference, blocker or next action<Field value={record.note} onChange={value=>changeOutcome(channel,'note',value)}/></label>
            </div>
          </div>;
        })}
        <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:14}}>
          <Pill disabled={busy} onClick={save}>{busy?'Saving…':'Save publishing track'}</Pill>
          <Pill tone="ghost" onClick={()=>setShowExport(value=>!value)}>Website draft</Pill>
          <Pill tone="ghost" onClick={()=>onAskDot(item)}>Send track to Ask Dot</Pill>
        </div>
        {showExport && <label style={{display:'block',marginTop:10}}>Copy the website entry for <code>src/data/publishing/{item.track}-{item.slug || 'slug'}.json</code>
          <textarea readOnly rows={8} style={{display:'block',width:'100%'}} value={JSON.stringify(websiteEntry(item),null,2)}/>
        </label>}
        {notice && <p role="status"><Mono>{notice}</Mono></p>}
      </fieldset>}
    </>}
  </Card>;
}
