(() => {
  'use strict';

  const mime = 'video/webm;codecs=vp8';
  const unsupported = '이 브라우저에서는 WebM(VP8)을 만들 수 없어요. 휴대폰에서 지원되지 않으면 PC의 최신 Chrome이나 Firefox에서 시도해 주세요.';
  const readError = '영상을 읽거나 재생할 수 없어요. 기기에서 재생되는 동영상 파일을 다시 선택해 주세요.';
  const writeError = '이 기기에서 녹화를 마치지 못했어요. 다른 탭을 닫거나 해상도를 낮춰 다시 시도해 주세요.';
  const verifyError = '생성한 WebM의 재생을 확인하지 못했어요. PC에서 다른 브라우저로 시도해 주세요.';
  const time = n => Math.floor(n / 60) + '분 ' + (+((n % 60).toFixed(2))) + '초';

  // 브라우저에서 녹화한 일부 WebM에는 전체 길이가 기록되지 않는다.
  window.whenMovieReady = (video, ready) => {
    video.onloadedmetadata = () => {
      if (video.duration !== Infinity) return ready();
      const finish = () => {
        if (!Number.isFinite(video.duration)) return;
        video.onseeked = video.ondurationchange = null;
        if (video.currentTime > 0 || video.seeking) {
          video.onseeked = () => { video.onseeked = null; ready(); };
          video.currentTime = 0;
        } else ready();
      };
      video.onseeked = video.ondurationchange = finish;
      video.currentTime = 1e8;
    };
  };

  window.startProbe = function (root, options = {}) {
    const {url, example, seconds, start, quality} = options;
    const requested = [720, 1080, 2160].includes(+quality) ? +quality : 1080;
    const constrained = (navigator.deviceMemory || 8) <= 4 ||
      (navigator.hardwareConcurrency || 8) <= 4 || window.matchMedia?.('(pointer: coarse)').matches;
    const h = constrained ? Math.min(requested, 1080) : requested;
    const w = h * 16 / 9;
    const fps = h === 2160 ? 12 : 24;
    let length, offset;
    let clearAttempt = () => {};

    root.innerHTML = `
      <p><strong data-segment></strong></p>
      <p class="desc" data-note></p>
      <p role="status" aria-live="polite" hidden></p>
      <progress aria-label="테스트 영상 생성 진행률" hidden style="width:100%;height:8px;accent-color:var(--mint)"></progress>
      <div data-player></div>
      <div class="groups" hidden>
        <button class="cta" type="button"></button>
        <a class="cta" hidden>WebM 다운로드</a>
      </div>`;
    const get = s => root.querySelector(s);
    const status = get('[role=status]'), note = get('[data-note]'), progress = get('progress');
    const actions = get('.groups'), run = get('button'), download = get('a'), player = get('[data-player]');

    function message(text, color = 'var(--muted)') {
      status.hidden = false;
      status.textContent = text;
      status.style.color = color;
    }

    function setRange(duration) {
      length = Math.min(3, duration);
      const wanted = Math.max(0, Number(start) || 0);
      offset = Math.min(wanted, duration - length);
      progress.max = length;
      get('[data-segment]').textContent = (example ? '예시 영상' : '내 영상') + ' · ' +
        time(offset) + '부터 ' + (+length.toFixed(2)) + '초 · ' + w + ' × ' + h;
      note.textContent = [
        wanted > offset + 0.01 ? '끝부분이 짧아 시작점을 앞당겼어요.' : '',
        h < requested ? '기기 부담을 줄이기 위해 4K 대신 1080p로 테스트해요.' : '',
        '업로드 없이 원본 화면 전체를 16:9에 맞춰 무음으로 저장해요. 자막이나 워터마크를 추가하지 않아요.',
        '기기에 따라 길이와 프레임 수가 조금 달라져요. 이 브라우저에서 파일 생성과 재생 시작만 확인해요. 외부 편집기 무료 조건은 별도로 검사해요.'
      ].filter(Boolean).join(' ');
    }

    if (!example && !(typeof url === 'string' && url.startsWith('blob:'))) {
      message('내 영상이나 예시 영상을 선택하면 짧은 구간을 저장해 볼 수 있어요.');
    } else if (!Number.isFinite(+seconds) || +seconds < 0.5) {
      message('재생을 확인하려면 0.5초 이상의 영상이 필요해요.');
    } else if (!window.MediaRecorder?.isTypeSupported?.(mime) || !window.HTMLCanvasElement?.prototype.captureStream) {
      message(unsupported);
    } else {
      setRange(+seconds);
      actions.hidden = false;
      run.textContent = '테스트 영상 만들기';
      run.onclick = begin;
    }

    function begin() {
      clearAttempt();
      let active = true, timer, frame, source, canvas, stream, recorder, preview, output;
      let verifying = false;
      const parts = [];
      run.disabled = true;
      run.textContent = '준비 중…';
      run.className = 'soft';
      progress.value = 0;
      message('화면을 열어 둔 채 잠시 기다려 주세요.');

      function release(video) {
        if (!video) return;
        video.onerror = video.onloadedmetadata = video.ondurationchange = video.onseeked = video.ontimeupdate = video.onended = null;
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
      }
      function stopCapture() {
        cancelAnimationFrame(frame);
        if (recorder) {
          recorder.ondataavailable = recorder.onerror = recorder.onstop = null;
          if (recorder.state !== 'inactive') recorder.stop();
        }
        stream?.getTracks().forEach(track => track.stop());
        release(source);
        if (canvas) canvas.width = canvas.height = 0;
        recorder = stream = source = canvas = null;
      }
      clearAttempt = () => {
        active = false;
        clearTimeout(timer);
        stopCapture();
        release(preview);
        if (output) URL.revokeObjectURL(output);
        preview = output = null;
        download.hidden = true;
        download.removeAttribute('href');
        progress.hidden = true;
      };
      function fail(reason) {
        if (!active) return;
        clearAttempt();
        message(reason, 'var(--check)');
        run.textContent = '다시 시도';
        run.disabled = false;
      }
      function timeout(reason) {
        clearTimeout(timer);
        timer = setTimeout(() => fail(reason), 12000);
      }
      function makeVideo() {
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        return v;
      }
      function verify() {
        if (!active) return;
        stopCapture();
        progress.hidden = true;
        const blob = new Blob(parts, {type:'video/webm'});
        parts.length = 0;
        if (!blob.size) return fail(writeError);
        message('만든 파일을 다시 열어 해상도와 재생을 확인하고 있어요.');
        run.textContent = '재생 확인 중…';
        verifying = true;
        timeout(verifyError);
        try {
          output = URL.createObjectURL(blob);
          preview = makeVideo();
          preview.style.cssText = 'display:block;width:100%;aspect-ratio:16/9;background:#000;border-radius:10px';
          preview.setAttribute('aria-label', '만든 WebM 미리보기');
          player.append(preview);
          preview.onerror = () => fail(verifyError);
          preview.ontimeupdate = preview.onended = () => {
            if (!active || !verifying) return;
            const {currentTime, videoWidth, videoHeight} = preview;
            if (!(currentTime >= 0.15 && videoWidth && videoHeight && preview.readyState >= 2)) {
              if (preview.ended) fail(verifyError);
              return;
            }
            verifying = false;
            clearTimeout(timer);
            preview.ontimeupdate = preview.onended = null;
            preview.pause();
            preview.currentTime = 0;
            preview.controls = true;
            const exact = videoWidth === w && videoHeight === h;
            const size = blob.size >= 1e6 ? (blob.size / 1e6).toFixed(2) + ' MB' : Math.ceil(blob.size / 1000) + ' KB';
            message('재생 확인 · ' + videoWidth + ' × ' + videoHeight + ' · ' + size +
              (exact ? '' : ' · 요청한 해상도와 달라요.'), exact ? 'var(--mint)' : 'var(--check)');
            download.download = 'test-' + videoHeight + 'p.webm';
            download.href = output;
            download.hidden = false;
            run.textContent = '다시 만들기';
            run.disabled = false;
          };
          preview.src = output;
          preview.play().catch(() => { if (verifying) fail(verifyError); });
        } catch { fail(verifyError); }
      }
      function record() {
        if (!active) return;
        timeout(writeError);
        try {
          canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', {alpha:false,willReadFrequently:true});
          const scale = source ? Math.min(w / source.videoWidth, h / source.videoHeight) : 1;
          const dx = source && source.videoWidth * scale, dy = source && source.videoHeight * scale;
          function draw(t) {
            if (example) return window.drawCoast(canvas, offset + t);
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(source, (w - dx) / 2, (h - dy) / 2, dx, dy);
          }
          draw(0);
          stream = canvas.captureStream(fps);
          recorder = new MediaRecorder(stream, {mimeType:mime, videoBitsPerSecond:h === 2160 ? 10000000 : h === 1080 ? 5000000 : 2500000});
          recorder.onerror = () => fail(writeError);
          recorder.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
          recorder.onstop = verify;
          recorder.start();
          progress.hidden = false;
          run.textContent = '영상 만드는 중…';
          const began = performance.now();
          let frameCount=0;
          let next = 0;
          function tick() {
            if (!active) return;
            try {
              const t = (performance.now() - began) / 1000;
              progress.value = t;
              if (t >= next) {
                draw(Math.min(length, t));
                frameCount++;
                next = t + 0.95 / fps;
              }
              if (t >= length || source?.ended) {
                if(frameCount<2)return fail(writeError);
                source?.pause();
                recorder.stop();
              } else frame = requestAnimationFrame(tick);
            } catch { fail(writeError); }
          }
          tick();
        } catch { fail(writeError); }
      }

      if (example) return record();
      timeout(readError);
      source = makeVideo();
      source.onerror = () => fail(readError);
      window.whenMovieReady(source, () => {
        if (!Number.isFinite(source.duration) || !source.videoWidth || !source.videoHeight) return fail(readError);
        if (source.duration < .5) return fail('0.5초 이상의 영상을 선택해 주세요.');
        setRange(Math.min(+seconds, source.duration));
        const play = () => {
          source.onseeked = null;
          source.play().then(record, () => fail(readError));
        };
        if (offset > 0) {
          source.onseeked = play;
          source.currentTime = offset;
        } else play();
      });
      source.src = url;
    }

    return () => {
      run.onclick = null;
      clearAttempt();
      root.replaceChildren();
    };
  };
})();
