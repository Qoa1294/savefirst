(() => {
  'use strict';

  const fps = 30;
  const maxFrames = 2147483647;
  const entities = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'};
  const escapeXML = text => text.replace(/[&<>"']/g, c => entities[c]);

  function checkName(name, names, index) {
    // Keep the original spelling on disk. Only normalize for collision detection.
    // Avoid MLT/FFmpeg protocol, path, query, pattern and playlist syntax.
    if (typeof name !== 'string' || !name || name.trim() !== name ||
        /[\\/:?*|%#\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069\ufffe\uffff]/u.test(name) ||
        /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9]) *(?:\.|$)/i.test(name)) {
      throw new Error(`${index}번째 원본의 파일 이름을 확인해 주세요. 동영상 확장자는 그대로 두고 한글, 영문, 숫자, 공백으로 이름을 바꾼 뒤 다시 추가하세요.`);
    }
    if (!/^.+\.(?:mp4|m4v|mov|webm|mkv|avi|ogv|mpeg|mpg|wmv|flv|ts|mts|m2ts|3gp|3g2)$/i.test(name)) {
      throw new Error(`${index}번째 파일 이름의 확장자를 확인해 주세요. MP4, MOV, WebM 등 지원하는 형식의 원본 동영상을 선택하세요.`);
    }
    const key = name.normalize('NFC').toLowerCase();
    if (names.has(key)) {
      throw new Error(`${index}번째 원본과 같은 이름의 파일이 있어요. 한 폴더에 모을 수 있도록 각각 다른 이름으로 바꾼 뒤 다시 추가하세요.`);
    }
    names.add(key);
  }

  function build(clips, options = {}) {
    if (!Array.isArray(clips) || !clips.length) throw new Error('원본 동영상을 한 개 이상 추가해 주세요.');
    const {quality = 1080, vertical = false} = options || {};
    if (![720, 1080, 2160].includes(quality) || typeof vertical !== 'boolean') {
      throw new Error('화질은 720p, 1080p, 4K 중에서 고르고 화면 방향을 확인해 주세요.');
    }
    const [num, den] = vertical ? [9, 16] : [16, 9];
    const width = quality * num / 9, height = quality * den / 9;
    const names = new Set(), chains = [], originals = [], edits = [];
    let frames = 0;
    for (const [i, clip] of clips.entries()) {
      const {name, seconds, start = 0, end = seconds} = clip || {};
      checkName(name, names, i + 1);
      if (![seconds, start, end].every(Number.isFinite) ||
          start < 0 || end <= start || end > seconds) {
        throw new Error(`${i + 1}번째 영상의 시작과 끝을 확인해 주세요. 원본 길이 안에서 끝이 시작보다 뒤에 오도록 설정하세요.`);
      }
      // Round source boundaries independently. MLT's out is inclusive.
      const length = Math.round(seconds * fps);
      const first = Math.round(start * fps), stop = Math.round(end * fps);
      if (stop <= first) throw new Error(`${i + 1}번째 구간이 너무 짧아요. 1프레임(약 0.034초) 이상으로 늘려 주세요.`);
      frames += stop - first;
      if (length > maxFrames || frames > maxFrames) throw new Error('영상이 너무 길어요. 더 짧은 원본을 선택하거나 프로젝트를 나눠 주세요.');
      const id = 'chain' + i;
      chains.push(`  <chain id="${id}" out="${length - 1}">
    <property name="length">${length}</property>
    <property name="resource">${escapeXML(name)}</property>
    <property name="mlt_service">avformat</property>
  </chain>`);
      originals.push(`    <entry producer="${id}" in="0" out="${length - 1}"/>`);
      edits.push(`    <entry producer="${id}" in="${first}" out="${stop - 1}"/>`);
    }

    // Shotcut uses main_bin as the media library, track 0 as its background
    // and the final tractor's shotcut flag to recognize an editable timeline.
    const xml = `<?xml version="1.0" encoding="utf-8"?>
<mlt LC_NUMERIC="C">
  <profile width="${width}" height="${height}" progressive="1" sample_aspect_num="1" sample_aspect_den="1" display_aspect_num="${num}" display_aspect_den="${den}" frame_rate_num="${fps}" frame_rate_den="1" colorspace="709"/>
${chains.join('\n')}
  <playlist id="main_bin">
${originals.join('\n')}
  </playlist>
  <producer id="black" in="0" out="${frames - 1}">
    <property name="length">${frames}</property>
    <property name="resource">black</property>
    <property name="mlt_service">color</property>
  </producer>
  <playlist id="background">
    <entry producer="black" in="0" out="${frames - 1}"/>
  </playlist>
  <playlist id="playlist0">
    <property name="shotcut:video">1</property>
    <property name="shotcut:name">V1</property>
${edits.join('\n')}
  </playlist>
  <tractor id="tractor0" in="0" out="${frames - 1}">
    <property name="shotcut">1</property>
    <track producer="background"/>
    <track producer="playlist0"/>
    <transition id="transition0">
      <property name="a_track">0</property>
      <property name="b_track">1</property>
      <property name="mlt_service">mix</property>
      <property name="always_active">1</property>
      <property name="sum">1</property>
    </transition>
  </tractor>
</mlt>
`;
    return {xml, frames, fps, width, height};
  }

  const api = {build};
  if (typeof window !== 'undefined') window.SaveFirstMLT = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
