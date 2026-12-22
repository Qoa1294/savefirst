/* Regenerate the silent practice footage with Node, @napi-rs/canvas and ffmpeg. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const {createCanvas} = require('@napi-rs/canvas');

const root = path.join(__dirname, '../public');
const dir = path.join(root, 'sample');
fs.mkdirSync(dir, {recursive: true});
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'train.js'), 'utf8'), {
  window, document: {createElement: () => createCanvas(1, 1)}
});

// Show the exact first frame even before the interactive preview is ready.
if (process.argv.includes('--poster')) {
  const poster = createCanvas(800,450);
  window.drawCoast(poster,0);
  fs.writeFileSync(path.join(dir, 'start.jpg'),poster.toBuffer('image/jpeg',82));
  process.exit(0);
}
const width = 480, height = 270, fps = 6;
const scene = createCanvas(width * 2, height * 2);
const frame = createCanvas(width, height);
const ctx = frame.getContext('2d');
const clips = [
  // name, duration, start in the animation, playback rate, source crop
  ['coast', 61, 9, 0.11, [64, 36, 896, 504]],
  ['train', 82, 2, 0.10, [348, 91, 608, 342]],
  ['sunset', 98, 13, 0.13, [0, 0, 960, 540]]
];

function sunset() {
  ctx.save();
  const tint = ctx.createLinearGradient(0, 0, 0, height);
  tint.addColorStop(0, '#ac5b93');
  tint.addColorStop(.46, '#ffac66');
  tint.addColorStop(.64, '#ffa15e');
  tint.addColorStop(1, '#895486');
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, width, height);

  ctx.globalCompositeOperation = 'screen';
  const light = ctx.createRadialGradient(358, 105, 8, 358, 105, 325);
  light.addColorStop(0, '#ff994ab0');
  light.addColorStop(.42, '#ed583866');
  light.addColorStop(1, '#9528532f');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

async function render([name, seconds, offset, rate, crop]) {
  const target = path.join(dir, name);
  const encoder = spawn('ffmpeg', [
    '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba',
    '-s', width+'x'+height, '-framerate', String(fps), '-i', 'pipe:0',
    '-an', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p',
    '-threads', '2', '-row-mt', '1', '-cpu-used', '2', '-g', String(24 * fps),
    '-crf', '36', '-b:v', '23k', '-overshoot-pct', '10', target+'.webm'
  ], {stdio: ['pipe', 'ignore', 'inherit']});
  const done = once(encoder, 'close');
  for (let i = 0; i < seconds * fps; ++i) {
    window.drawCoast(scene, offset + rate * i / fps);
    ctx.drawImage(scene, ...crop, 0, 0, width, height);
    if (name === 'sunset') sunset();
    if (i === 0) fs.writeFileSync(target+'.jpg', frame.toBuffer('image/jpeg', 78));
    if (!encoder.stdin.write(frame.data())) await once(encoder.stdin, 'drain');
  }
  encoder.stdin.end();
  if ((await done)[0] !== 0) throw new Error('Failed encoding ' + name);
  console.log(name, fs.statSync(target+'.webm').size, 'bytes');
}
(async () => {
  for (const clip of clips) await render(clip);
})().catch(error => { console.error(error); process.exitCode = 1; });
