const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync, execFileSync} = require('node:child_process');
const {mkdtempSync, writeFileSync, rmSync} = require('node:fs');
const {join} = require('node:path');
const {tmpdir} = require('node:os');
const {build} = require('../public/mlt.js');

const source = {name: '기차 1.mp4', seconds: 2};

test('모든 화질에서 화면 방향과 30fps를 적용하고, 구간이 없으면 원본 전체를 쓴다', () => {
  for (const quality of [720, 1080, 2160]) {
    for (const vertical of [false, true]) {
      const {xml, frames, width, height, fps} = build([source], {quality, vertical});
      const expected = [quality * 16 / 9, quality];
      assert.deepEqual([width, height], vertical ? expected.reverse() : expected);
      assert.equal(frames, 60);
      assert.equal(fps, 30);
      assert.ok(xml.includes(`width="${width}" height="${height}"`));
      assert.match(xml, /frame_rate_num="30" frame_rate_den="1"/);
      assert.match(xml, /<playlist id="playlist0">[^]*<entry producer="chain0" in="0" out="59"\/>/);
    }
  }
});

test('편집 가능한 타임라인과 원본 목록을 구분하고 끝 프레임을 중복하지 않는다', () => {
  const clips = [
    {...source, start: 0.5, end: 1.25},
    {name: '다음 영상.webm', seconds: 3, start: 2.967}
  ];
  const {xml, frames} = build(clips);
  assert.equal(frames, 24);
  assert.match(xml, /<playlist id="main_bin">\s*<entry producer="chain0" in="0" out="59"\/>\s*<entry producer="chain1" in="0" out="89"\/>/);
  assert.match(xml, /<property name="shotcut:video">1<\/property>/);
  assert.match(xml, /<entry producer="chain0" in="15" out="37"\/>\s*<entry producer="chain1" in="89" out="89"\/>/);
  assert.match(xml, /<tractor id="tractor0" in="0" out="23">\s*<property name="shotcut">1<\/property>\s*<track producer="background"\/>\s*<track producer="playlist0"\/>/);
});

test('경로와 URL을 포함하지 않고 원본 이름을 XML 텍스트로만 저장한다', () => {
  const name = `제주 & '바다' "산" <filter> 🎥.mov`;
  const {xml} = build([{...source, name, url: 'blob:https://example.com/secret'}]);
  assert.ok(xml.includes('제주 &amp; &apos;바다&apos; &quot;산&quot; &lt;filter&gt; 🎥.mov'));
  assert.doesNotMatch(xml, /<filter>|blob:|https:|secret|root=/);
  for (const name of ['', null, 'a\0.mp4', 'x\n.mp4', 'a\ud800.mp4', 'x\uffff.mp4', '../a.mp4',
    'C:\\a.mp4', '\\\\host\\a.mp4', '/a.mp4', 'http://a.mp4', 'file:x.mp4', 'x.mp4?y.mp4',
    'v%2fx.mp4', 'foo.m3u8', 'x.mlt', 'NUL.mp4', '악성</property><tractor>.mp4']) {
    assert.throws(() => build([{...source, name}]), /파일 이름/);
  }
  for (const name of [source.name, '기차 1.MP4', source.name.normalize('NFD')]) {
    assert.throws(() => build([source, {...source, name}]), /같은 이름/);
  }
});

test('비어 있거나 잘못된 구간 및 지원하지 않는 설정에는 한국어 안내를 돌려준다', () => {
  for (const clips of [undefined, null, [], [null]]) assert.throws(() => build(clips), /[가-힣]/);
  for (const invalid of [{seconds: 0}, {seconds: Infinity}, {seconds: 1e100}, {start: -0.1},
    {start: NaN}, {end: null}, {end: 3}, {end: '1'}, {start: 1, end: 1}, {start: 1, end: 0.5},
    {start: 0, end: 0.001}]) {
    assert.throws(() => build([{...source, ...invalid}]), /[가-힣]/);
  }
  for (const invalid of [{quality: 1440}, {vertical: 'false'}]) {
    assert.throws(() => build([source], invalid), /화질/);
  }
});

test('실제 MLT 렌더링으로 구간별 색상, 음높이, 프레임 수와 세로 해상도를 확인한다', t => {
  for (const tool of ['melt', 'ffmpeg', 'ffprobe']) {
    if (spawnSync(tool, ['-version']).error?.code === 'ENOENT') return t.skip(`${tool} 미설치`);
  }
  const dir = mkdtempSync(join(tmpdir(), 'save-first-mlt-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const run = (tool, ...args) => execFileSync(tool, args, {
    cwd: dir, timeout: 30000, stdio: ['ignore', 'pipe', 'pipe']
  });
  const ffmpeg = (...args) => run('ffmpeg', '-v', 'error', ...args);
  const clips = [
    {name: '여름 & 바다 1.mp4', seconds: 1.5, start: 0.5, end: 1},
    {name: '새벽 2.mp4', seconds: 1.5, start: 0.3, end: 1}
  ];
  // Green before and after each selection exposes even one stray source frame.
  for (const [i, color, first, hz] of [[0, 'red', 15, 440], [1, 'blue', 9, 880]]) {
    ffmpeg('-f', 'lavfi', '-i', `color=c=lime:s=320x180:r=30:d=1.5,drawbox=color=${color}:t=fill:enable='between(n,${first},29)'`,
      '-f', 'lavfi', '-i', `sine=frequency=${hz}:sample_rate=48000:duration=1.5`,
      '-c:v', 'mpeg4', '-g', '1', '-c:a', 'aac', '-threads', '1', clips[i].name);
  }
  const {xml} = build(clips, {quality: 720, vertical: true});
  const project = join(dir, '편집본.mlt'), movie = join(dir, 'out.mkv');
  writeFileSync(project, xml);
  // Open from an unrelated working directory, as when double-clicking the file.
  execFileSync('melt', [project, '-consumer', 'avformat:' + movie, 'vcodec=ffv1',
    'acodec=pcm_s16le', 'frequency=48000', 'real_time=-1', 'threads=1', 'terminate_on_pause=1'],
    {cwd: tmpdir(), timeout: 30000, stdio: ['ignore', 'pipe', 'pipe']});

  const probe = JSON.parse(run('ffprobe', '-v', 'error', '-of', 'json', '-show_streams', movie));
  const video = probe.streams.find(stream => stream.codec_type === 'video');
  assert.deepEqual([video.width, video.height, video.r_frame_rate], [720, 1280, '30/1']);
  const rgb = ffmpeg('-i', movie, '-vf', 'crop=8:8,scale=1:1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-');
  assert.equal(rgb.length, 36 * 3);
  for (let i = 0; i < 36; i++) {
    const [r, g, b] = rgb.subarray(i * 3, i * 3 + 3);
    assert.ok(g < 30 && (i < 15 ? r > 220 && b < 30 : b > 220 && r < 30), `frame ${i}: ${r}, ${g}, ${b}`);
  }
  const pcm = ffmpeg('-i', movie, '-ac', '1', '-ar', '48000', '-f', 's16le', '-');
  assert.equal(pcm.length, 57600 * 2);
  // Count positive-going zero crossings in 0.25 s inside each cut.
  for (const [start, hz] of [[4800, 440], [28800, 880]]) {
    let cycles = 0;
    for (let i = start; i < start + 12000; i++) {
      if (pcm.readInt16LE(2 * i) > 0 && pcm.readInt16LE(2 * i - 2) <= 0) cycles++;
    }
    assert.ok(Math.abs(4 * cycles - hz) <= 8, `expected ${hz} Hz, measured ${4 * cycles} Hz`);
  }
});
