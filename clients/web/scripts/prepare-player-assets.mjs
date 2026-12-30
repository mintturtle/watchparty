import { cp, mkdir, readdir, readFile, writeFile, mkdtempDisposable, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { playerAssetHash } from './player-asset-hash.mjs';
import { precedingTrackPosition } from './matroska-cue.mjs';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const scratch = resolve(root, '.local');
const publicAssets = resolve(root, 'public/vendor/avplayer');
await mkdir(scratch, { recursive: true });
await mkdir(publicAssets, { recursive: true });
await using staging = await mkdtempDisposable(resolve(scratch, 'prepare-avplayer-'));
const destination = resolve(staging.path, 'assets');
await mkdir(destination);
const source = resolve(root, 'node_modules/@libmedia/avplayer/dist/umd');
for (const entry of await readdir(source)) {
  if (/^(?:avplayer|\d+\.avplayer)\.js$/.test(entry)) await cp(resolve(source, entry), resolve(destination, entry));
}
// Version-pinned equivalent of vendor-patches/avplayer-seek.patch. Fail closed
// when the upstream method changes, rather than silently shipping an unpatched build.
const filename = resolve(destination, 'avplayer.js');
const original = await readFile(filename, 'utf8');
const start = original.indexOf('async doSeek(');
const end = original.indexOf('async seek(', start);
const method = original.slice(start, end);
const head = 'async doSeek(e,t){';
const reset = 'this.subtitleRender&&(this.subtitleRender.reset(),this.subtitleRender.start())';
if (start < 0 || end < start || method.split(head).length !== 2 || method.split(reset).length !== 2) throw new Error('AVPlayer seek patch no longer matches the pinned upstream build');
const patched = method.replace(head, `${head}this.subtitleRender&&this.subtitleRender.reset();`).replace(reset, 'this.subtitleRender&&this.subtitleRender.start()');
// Expose selected streams' compressed packet horizon for the canvas renderer,
// which has no HTMLMediaElement.buffered. Names and packet offsets below are
// from the pinned DemuxPipeline.croppingAVPacketQueue implementation.
let bundle = original.slice(0, start) + patched + original.slice(end);
function replaceOnce(search, replacement) {
  if (bundle.split(search).length !== 2) throw new Error('AVPlayer packet-buffer patch no longer matches the pinned build');
  bundle = bundle.replace(search, replacement);
}
// Respect the current source’s opt-in even when a previous player populated
// libmedia’s global compiled-module cache.
replaceOnce('if(Ue.Resource.has(s))return Ue.Resource.get(s);const a=this.options.getWasm', 'const a=this.options.getWasm');
replaceOnce('/dist`,e,t);if(a){let e;', '/dist`,e,t);if(a){if(Ue.Resource.has(s))return Ue.Resource.get(s);let e;');
replaceOnce('async croppingAVPacketQueue(e,t){', `async getPacketHorizon(taskId, indexes) {
  const task = this.tasks.get(taskId);
  if (!task || !indexes.length) return 0;
  if (task.demuxEnded && task.watchpartyReachedEnd) return Infinity;
  return Math.min(...indexes.map(index => {
    const packets = task.cacheAVPackets.get(index);
    const packet = packets && packets[packets.length - 1];
    if (!packet || packet <= 0) return 0;
    return Number((0,u.Mr)(o.f[17](packet + 16), packet + 72, g.i0));
  }));
}async croppingAVPacketQueue(e,t){`);
replaceOnce('await this.doDemux(r,i)&&(r.demuxEnded=!0', '(r.watchpartyDemuxResult=await this.doDemux(r,i))&&(r.watchpartyReachedEnd=r.watchpartyDemuxResult===-1048576,r.demuxEnded=!0');
replaceOnce('getStats(){return this.GlobalData.stats}', `getPacketHorizon() {
  const indexes = [this.selectedVideoStream, this.selectedAudioStream].filter(Boolean).map(stream => stream.index);
  return Ue.DemuxerThread.getPacketHorizon(this.taskId, indexes);
}getStats(){return this.GlobalData.stats}`);
// File inputs normally retain only ten packets. Apply the existing duration-
// based preloader to local software playback as well, allowing a 2s reserve.
replaceOnce('let i=10;if(w.Yj(this.source)||this.source instanceof de.A)', 'let i=10;if(w.Yj(this.source)||this.source instanceof de.A||(!this.useMSE&&this.source instanceof File))');
replaceOnce('controlPort:this.controller.getMuxerControlPort(),isLive:', 'controlPort:this.controller.getMuxerControlPort(),remoteVod:typeof this.source==="string"&&!this.isLive_,isLive:');
await writeFile(filename, bundle);

// Version-pinned equivalent of avplayer-matroska-cue.patch.
const matroskaFilename = resolve(destination, '573.avplayer.js');
const matroskaChunk = await readFile(matroskaFilename, 'utf8');
const cueLookup = 'const e=t.privData;for(let t=0;t<this.context.cues.entry.length;t++)if((this.context.cues.entry[t].time||BigInt(0))*BigInt(0|this.context.info.timestampScale)/BigInt(1e3)>n){const a=this.context.cues.entry[Math.max(t-1,0)].pos;if(a.length){const t=a.find((t=>t.track===e.number));if(t){d=t.pos+this.context.segmentStart;break}}}';
if (matroskaChunk.split(cueLookup).length !== 2) throw new Error('AVPlayer Matroska cue patch no longer matches the pinned build');
const trackLookup = `const pos=(${precedingTrackPosition})(this.context.cues.entry,t.privData.number,BigInt(this.context.info.timestampScale),n);if(pos!==undefined)d=pos+this.context.segmentStart;`;
await writeFile(matroskaFilename, matroskaChunk.replace(cueLookup, trackLookup));
await cp(resolve(root, 'vendor-patches/avplayer-matroska-cue.patch'), resolve(destination, 'avplayer-matroska-cue.patch'));

// A queued audio/video mux tick can run after the browser detaches the track.
// Stop that loop before it can read buffered ranges or enqueue another packet.
const mseFilename = resolve(destination, '26.avplayer.js');
const mseChunk = await readFile(mseFilename, 'utf8');
const muxTick = 'createLoop(t,e){t.loop=new z.A((()=>{';
if (mseChunk.split(muxTick).length !== 2) throw new Error('AVPlayer MSE loop patch no longer matches the pinned build');
let mseBundle = mseChunk.replace(muxTick, muxTick +
  'if(Array.prototype.indexOf.call(e.mediaSource.sourceBuffers,t.track.getSourceBuffer())<0)return!1;');
// Compiled equivalents of vendor-patches/avplayer-vod-buffer.patch.
function replaceMse(search, replacement) {
  if (mseBundle.split(search).length !== 2) throw new Error('AVPlayer VOD buffer patch no longer matches the pinned build');
  mseBundle = mseBundle.replace(search, replacement);
}
// A late audio or video updateend can arrive after the other track has
// already ended the MediaSource, or after a source change detached it.
// Guard both track creation paths. Leave an open source's EOF path intact.
for (const task of ['e', 'f']) {
  const end = '(' + task + '.mediaSource.endOfStream(),';
  replaceMse(end, task + '.mediaSource.readyState!=="open"||' + end);
}
// Appending or removing data after early EOF reopens the existing MediaSource.
replaceMse('return async()=>{var i,d;await this.syncToKeyframe(t);', 'let opened=false;return async()=>{var i,d;if(opened)return;opened=true;await this.syncToKeyframe(t);');
replaceMse('cacheDuration:BigInt(Math.floor(500))', 'cacheDuration:BigInt(t.remoteVod ? 3000 : 500)');
replaceMse('createLoop(t,e){t.loop=', 'createLoop(t,e){const buckets=new Map();let bytesAhead=0;t.loop=');
replaceMse('if(i>e.maxBuffer', `let prefetch=false;
if (e.remoteVod) {
  for (const [end, bytes] of buckets) {
    if (end > e.currentTime) continue;
    bytesAhead -= bytes;
    buckets.delete(end);
  }
  const budget = (t.type === 'audio' ? 8 : 48) * 1024 * 1024;
  prefetch = i < 300 && bytesAhead < budget && !t.track.getSourceBuffer().updating && !t.track.isPaused();
}
if(!prefetch&&i>e.maxBuffer`);
replaceMse('<=0||i<e.minBuffer', '<=0||prefetch||i<e.minBuffer');
replaceMse('t.track.addBuffer(t.bufferQueue.flush());const i=t.oformatContext', `(() => {
  const chunk = t.bufferQueue.flush();
  if (e.remoteVod && chunk?.byteLength) {
    const end = 5 * (1 + Math.ceil(t.track.getBufferedEnd() / 5));
    buckets.set(end, (buckets.get(end) || 0) + chunk.byteLength);
    bytesAhead += chunk.byteLength;
  }
  t.track.addBuffer(chunk);
})();const i=t.oformatContext`);
await writeFile(mseFilename, mseBundle);
await cp(resolve(root, 'vendor-patches/avplayer-vod-buffer.patch'), resolve(destination, 'avplayer-vod-buffer.patch'));
await cp(resolve(root, 'vendor-patches/avplayer-mse-detach.patch'), resolve(destination, 'avplayer-mse-detach.patch'));
await cp(resolve(root, 'node_modules/@libmedia/cheap/dist/cheap-polyfill.js'), resolve(destination, 'cheap-polyfill.js'));
await cp(resolve(root, 'vendor-notices/avplayer.txt'), resolve(destination, 'NOTICE.txt'));
await cp(resolve(root, 'vendor-notices/COPYING.LGPLv3'), resolve(destination, 'COPYING.LGPLv3'));
await cp(resolve(root, 'vendor-notices/COPYING.GPLv3'), resolve(destination, 'COPYING.GPLv3'));
await cp(resolve(root, 'vendor-patches/avplayer-seek.patch'), resolve(destination, 'avplayer-seek.patch'));

await cp(resolve(root, 'node_modules/assjs/LICENSE'), resolve(destination, 'ASSJS-LICENSE'));
await cp(resolve(root, 'node_modules/ass-compiler/LICENSE'), resolve(destination, 'ASS-COMPILER-LICENSE'));

await cp(resolve(root, 'vendor-codecs/libmedia-1.3.1'), resolve(destination, 'codecs'), { recursive: true });
await cp(resolve(root, 'vendor-patches/avplayer-local-buffer.patch'), resolve(destination, 'avplayer-local-buffer.patch'));

const hash = await playerAssetHash(destination);
// Publish only complete trees. Concurrent preparations of identical bytes converge.
try {
  await rename(destination, resolve(publicAssets, hash));
} catch (error) {
  if (error.code !== 'ENOTEMPTY' && error.code !== 'EEXIST') throw error;
}
process.stdout.write(hash);
