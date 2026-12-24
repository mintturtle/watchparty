import {useState,useRef,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Info,RefreshCw, CircleHelp,X} from 'lucide-react'
import {PartyScreen} from './screens/PartyScreen'
import {makePreviewParty,defaultIdentity} from './previewStates'
import {useThemePalette} from './theme'
import type {StreamStatus} from './types'
import './styles.css'
import './help-preview.css'
function Preview(){
const [mode,M]=useState(Number(location.hash.slice(1))||1),[owner,O]=useState(false),[open,H]=useState(true),[dark,D]=useState(false),[status,S]=useState<StreamStatus>('playing'),[pos,P]=useState(1090)
useThemePalette(dark)
const dialog=useRef<HTMLDialogElement>(null)
useEffect(()=>{if(mode===3)dialog.current?.showModal();else document.querySelector('.study')?.scrollIntoView({block:'center'})},[mode])
const steps=owner?['Open Sync to preview the meeting point while your video keeps playing.','Ask for sync pauses your video and saves that moment. Only viewers who accept pause too.','Once someone accepts, press Start. Ready viewers count down and play together.']:['The room owner is at 18:42. You can be ahead or behind.','Tap Sync to jump to their position and match play or pause. Nobody else moves.','Afterward, you can still pause or skip independently. Sync again whenever you want.']
const title=owner?'Invite the room to sync':'Match the owner’s playback'
const close=<button aria-label="Close help" onClick={()=>{H(false);dialog.current?.close()}}><X size={18}/></button>
const band=<section className="study">
<div className="sync-band"><div><strong>{status==='paused'?'Paused':'Playing'} for you</strong></div>
<button className="action" disabled title="Preview only"><RefreshCw size={18}/> Sync</button>
<button aria-label="How sync works" aria-expanded={open} onClick={()=>{if(mode===3){dialog.current?.showModal();H(true)}else H(!open)}}>{mode===2?<><CircleHelp size={18}/> How?</>:<Info/>}</button></div>
{open&&mode!==3&&<article className={'view'+mode}>{close}<strong>{title}</strong>
{mode===1?<p>{owner?'Ask for sync pauses your video and invites others to that moment. Once someone accepts, press Start to resume together.':'Sync moves you forward or back to match the owner, even if they’re paused. Only your video changes.'}</p>:<>
<section className="times">{owner?'You · 18:10 → Invite → Countdown':'You · 18:10 → Owner · 18:42'}</section>
{owner?steps.slice(1).join(' '):'You’ll skip ahead 32 seconds and match the owner’s play or pause state. If you’re ahead, Sync takes you back. Everyone else keeps watching independently.'}</>}</article>}
<dialog ref={dialog} onClose={()=>H(false)}>{close}<h2>{title}</h2>{steps.map((s,i)=><p key={s}><b>{i+1}</b>{s}</p>)}<button className="action" onClick={()=>dialog.current?.close()}>Got it</button></dialog></section>
return <><nav className="choices">{['Popover','Inline','Guide'].map((s,i)=><button key={s} aria-pressed={mode===i+1} onClick={()=>{location.hash=String(i+1);M(i+1);H(true);if(i===2)dialog.current?.showModal()}}>{s}</button>)}<select aria-label="Role" value={+owner} onChange={e=>O(!!+e.target.value)}><option value="0">Viewer</option><option value="1">Owner</option></select></nav>
<PartyScreen party={makePreviewParty(owner?'owner':'participant',defaultIdentity)} streamStatus={status} theme={dark?'dark':'light'} aborting={false} onToggleTheme={()=>D(!dark)} onStartStream={()=>S('playing')} onSetStreamStatus={S} onAbort={async()=>{}} onLeave={()=>{}} onNotify={()=>{}} syncPreview={{band,locked:false,position:pos,onPositionChange:P}}/></>}
createRoot(document.getElementById('root')!).render(<Preview/>)
