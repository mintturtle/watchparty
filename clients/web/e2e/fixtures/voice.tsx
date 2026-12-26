import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PartyScreen } from '../../src/screens/PartyScreen';
import type { VoiceState } from '../../src/data/voice';
import '../../src/styles.css';

const query = new URLSearchParams(location.search);
const theme = query.get('theme') === 'dark' ? 'dark' : 'light';
document.documentElement.dataset.theme = theme;
document.documentElement.dir = query.get('dir') || 'ltr';
if (query.get('large')) document.documentElement.style.fontSize = '24px';
const noop = async () => {};
// The microphone test drives HTMLMediaElement events, so select native MP4 playback.
const player = query.has('player') ? {
  local: true, active: true, url: 'https://media.example.test/movie.mp4',
  file: new File([], 'movie.mp4'), fileName: 'movie.mp4', name: 'movie.mp4',
  busy: false, choose: noop, replaceFile: noop, replace: noop, state: noop,
} : undefined;

function VoiceFixture() {
  const [voice, setVoice] = useState<VoiceState>({
    status: (query.get('status') || 'degraded') as VoiceState['status'],
    muted: true,
    microphoneMissing: query.has('missingMic'),
    members: query.get('status') && !query.has('unavailable') ? {} : {
      self: { muted: true, speaking: false, connection: 'connected' },
      mira: { muted: false, speaking: false, connection: 'reconnecting' },
      jo: { muted: true, speaking: false, connection: 'unavailable' },
    },
    error: query.get('error') || undefined,
  });
  return <PartyScreen mediaSource={player}
    party={{ id: 'VOICE-31', title: 'Friday night screening', role: 'owner', ownerName: 'Nika', ownerPresent: true,
      participants: [
        { id: 'self', name: 'Nika', avatarId: 'mint', isSelf: true, isOwner: true, isMuted: voice.muted },
        { id: 'mira', name: 'Mira', avatarId: 'sunny', isMuted: false },
        { id: 'jo', name: 'Jo', avatarId: 'berry', isMuted: true },
      ], streamUrl: player?.url ?? '',
    }}
    streamStatus={query.has('player') ? 'playing' : 'empty'} theme={theme} aborting={false}
    onToggleTheme={() => {}} onStartStream={() => {}} onSetStreamStatus={() => {}}
    onAbort={noop} onLeave={() => {}} onNotify={() => {}}
    live={{ connected: !query.has('offline'), leaving: false, voice,
      onToggleVoice: async () => {
        if (voice.status === 'off' || voice.status === 'error') {
          document.documentElement.dataset.joined = 'true';
          setVoice({ status: 'connected', muted: true, members: {} });
        } else setVoice(current => ({ ...current, muted: !current.muted, microphoneMissing: false }));
      },
      onResumeVoice: () => { document.documentElement.dataset.resumed = 'true'; },
      onSync: noop, syncing: false, onReport: () => {},
    }}
  />;
}
createRoot(document.getElementById('root')!).render(<VoiceFixture />);
