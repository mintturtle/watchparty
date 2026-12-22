import { expect, test } from '@playwright/test';

test('a local HEVC Main 10 file prepares a fresh frame and audio/video packets at the requested position', async ({ page }) => {
  // Exercise the actual decoder and canvas pipeline even on hosts with HEVC MSE.
  await page.addInitScript(() => {
    const supported = MediaSource.isTypeSupported.bind(MediaSource);
    MediaSource.isTypeSupported = mime => !/hev1|hvc1/i.test(mime) && supported(mime);
    if (window.VideoDecoder) {
      const supportsConfig = VideoDecoder.isConfigSupported.bind(VideoDecoder);
      VideoDecoder.isConfigSupported = config => /hev1|hvc1/i.test(config.codec)
        ? Promise.resolve({ supported: false, config }) : supportsConfig(config);
    }
  });
  await page.route('**/adapter-test.html', r => r.fulfill({ contentType: 'text/html', body: '<div id="host"></div>' }));
  await page.goto('/adapter-test.html');
  const requests: string[] = [];
  page.on('request', r => { if (r.url().endsWith('.wasm')) requests.push(new URL(r.url()).pathname); });
  const opened = await page.evaluate(async () => {
    const { AvMedia } = await import('/src/components/avPlayer.ts');
    const bytes = await (await fetch('/e2e/fixtures/player-mkv/hevc-main10.mkv')).blob();
    const file = new File([bytes], 'main10.mkv');
    const adapter = new AvMedia(document.querySelector('#host'), '', {
      tracks() {}, state() {}, update() {}, error(message: string) { throw Error(message); },
    }, file);
    (window as any).adapter = adapter;
    await adapter.ready;
    return adapter.duration;
  });
  expect(opened).toBeGreaterThan(11);
  expect(requests).toEqual([]);
  for (const target of [0, 4000]) {
    const state = await page.evaluate(async ms => {
      const adapter = (window as any).adapter;
      await adapter.prepareForSync(ms);
      const engine = (window as any).AVPlayer.Instances[0];
      const stats = engine.getStats();
      return { paused: adapter.paused, ready: adapter.readyState, position: Number(stats.videoCurrentTime),
        frames: Number(stats.videoFrameRenderCount), buffered: adapter.buffered.end(0), mse: engine.isMSE() };
    }, target);
    expect(state.paused).toBe(true);
    expect(state.ready).toBeGreaterThanOrEqual(3);
    expect(state.mse).toBe(false);
    expect(state.frames).toBeGreaterThan(0);
    expect(Math.abs(state.position - target)).toBeLessThan(500);
    expect(state.buffered).toBeGreaterThanOrEqual(target / 1000 + 2);
  }
  // A local-file timeout restores the old position while packet readiness
  // is still pending. Recovery must not queue behind the decoder timeout.
  await page.evaluate(async () => {
    const w = window as any;
    const player = w.AVPlayer.Instances[0];
    w.horizon = player.getPacketHorizon.bind(player);
    w.polls = 0;
    player.getPacketHorizon = async () => { w.polls++; return 0; };
    w.pending = w.adapter.prepareForSync(7000).then(() => 'ready', (error: Error) => error.name);
  });
  await expect.poll(() => page.evaluate(() => (window as any).polls), { timeout: 10000 }).toBeGreaterThan(0);
  await page.evaluate(() => { (window as any).adapter.currentTime = 4; });
  await expect.poll(() => page.evaluate(() => {
    const w = window as any;
    return w.adapter.paused && !w.adapter.seeking && w.adapter.buffered.length === 0 &&
      Math.abs(Number(w.AVPlayer.Instances[0].getStats().videoCurrentTime) - 4000) < 500;
  }), { timeout: 8000 }).toBe(true);
  expect(await page.evaluate(() => (window as any).pending)).toBe('AbortError');
  await page.evaluate(async () => {
    const w = window as any;
    w.AVPlayer.Instances[0].getPacketHorizon = w.horizon;
    await w.adapter.prepareForSync(4000);
  });
  await page.evaluate(() => (window as any).adapter.play());
  await expect.poll(() => page.evaluate(() => {
    const stats = (window as any).AVPlayer.Instances[0].getStats();
    return Math.min(Number(stats.videoCurrentTime), Number(stats.audioCurrentTime));
  })).toBeGreaterThan(4500);
  const captions = await page.evaluate(async () => {
    const adapter = (window as any).adapter;
    await adapter.importSubtitle('WEBVTT\n\n00:00:00.000 --> 00:00:11.000\nLocal captions\n', 'captions.vtt');
    await adapter.selectSubtitle('off');
    await adapter.selectSubtitle('local');
    return document.querySelector('.integrated-player__engine')?.getAttribute('data-subtitles');
  });
  expect(captions).toBe('on');
  expect(requests.some(path => /\/hevc(-simd)?\.wasm$/.test(path))).toBe(true);
  await page.evaluate(() => (window as any).adapter.destroy());
});

test('rapid software seeks decode the final target and abandon obsolete frame waits', async ({ page }) => {
  await page.route('**/vendor/avplayer/**/*.js', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.route('**/adapter-test.html', route => route.fulfill({ contentType: 'text/html', body: '<div id="host"></div>' }));
  await page.goto('/adapter-test.html');
  const result = await page.evaluate(async () => {
    const { AvMedia } = await import('/src/components/avPlayer.ts');
    const calls: number[] = [];
    const errors: string[] = [];
    const stats = { videoFrameRenderCount: 1n, videoCurrentTime: 0n };
    class Player {
      currentTime = 0n;
      async load() {}
      on() {}
      isLive() { return false; }
      isMSE() { return false; }
      getDuration() { return 240000n; }
      getStreams() { return [{ id: 0, mediaType: 'Video', codecparProxy: { codecId: 173 }, metadata: {} }]; }
      getSelectedAudioStreamId() { return -1; }
      getSelectedSubtitleStreamId() { return -1; }
      getStats() { return stats; }
      setVolume() {}
      async play() {}
      async pause() {}
      async destroy() {}
      async seek(ms: bigint) {
        calls.push(Number(ms));
        // The intermediate seek never produces a frame.
        if (ms === 50000n) return;
        this.currentTime = stats.videoCurrentTime = ms;
        stats.videoFrameRenderCount++;
      }
    }
    (window as any).AVPlayer = Player;
    const adapter = new AvMedia(document.querySelector('#host')!, '', {
      tracks() {}, state() {}, update() {}, error(message: string) { errors.push(message); },
    }, new File([], 'main10.mkv'));
    await adapter.ready;
    const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    for (let i = 1; i <= 15; i++) {
      adapter.currentTime = i * 10;
      await wait(20);
    }
    const until = async (done: () => boolean) => {
      const deadline = performance.now() + 3000;
      while (!done() && performance.now() < deadline) await wait(20);
      if (!done()) throw Error('Timed out waiting for decoder');
    };
    await until(() => !adapter.seeking);
    adapter.currentTime = 50;
    await until(() => calls.includes(50000));
    adapter.currentTime = 80;
    await until(() => !adapter.seeking);
    const state = { calls, errors, paused: adapter.paused, position: adapter.currentTime };
    await adapter.destroy();
    return state;
  });
  expect(result).toEqual({ calls: [150000, 50000, 80000], errors: [], paused: true, position: 80 });
});
