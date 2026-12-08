(function () {
  const CURRENT_ROLE = window.CURRENT_ROLE || 'aunt';
  const OTHER_ROLE = CURRENT_ROLE === 'aunt' ? 'grandma' : 'aunt';

  const firebaseConfig = {
    databaseURL: "https://anbu-poke-default-rtdb.asia-southeast1.firebasedatabase.app/"
  };

  const POKE_CAPTIONS = {
    aunt: '성윤이가 콕 찌르기 했어요 !',
    grandma: '엄마가 콕 찌르기 했어요 !'
  };

  const STATE_KEY ='anbu_kok_state_v4';
  const HISTORY_KEY = 'anbu_kok_history_v4';
  const CHANNEL_NAME = 'anbu_kok_app_v4';
  const HISTORY_LIMIT = 200;

  const IMAGES = {
    home: 'img/home.jpg',
    pokeAunt: ['img/aunt-poke-1.jpg', 'img/aunt-poke-2.jpg'],
    pokeGrandma: ['img/grandma-poke-1.jpg', 'img/grandma-poke-2.jpg'],
    talkAunt: 'img/aunt-talk.jpg',
    talkGrandma: 'img/grandma-talk.jpg',
    historyAunt: 'img/history-aunt.png',
    historyGrandma: 'img/history-grandma.png'
  };

  Object.values(IMAGES).flat().forEach((src) => {
    const img = new Image();
    img.src = src;
  });

  const $ = (id) => document.getElementById(id);
  const mainScreen = $('mainScreen');
  const historyScreen = $('historyScreen');
  const sceneImg = $('sceneImg');
  const talkText = $('talkText');
  const talkTime = $('talkTime');
  const pokeCaption = $('pokeCaption');
  const statusBanner = $('statusBanner');
  const historyList = $('historyList');
  const recordBtn = $('recordBtn');
  const backBtn = $('backBtn');
  const pokeBtn = $('pokeBtn');
  const voiceBtn = $('voiceBtn');

  function fitText(el, maxCqw, minCqw) {
    const stageW = el.closest('.stage').clientWidth || 1;
    let size = maxCqw;
    el.style.fontSize = size + 'cqw';
    while (size > minCqw && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
      size -= 0.3;
      el.style.fontSize = size + 'cqw';
    }
    return stageW;
  }

  function setStatus(msg) {
    statusBanner.textContent = msg;
    if (msg) fitText(statusBanner, 5.2, 3.2);
  }

  let loopTimer = null;

  function stopLoop() {
    if (loopTimer) {
      clearInterval(loopTimer);
      loopTimer = null;
    }
  }

  function startLoop(frames, interval = 320) {
    stopLoop();
    let idx = 0;
    sceneImg.src = frames[0];
    loopTimer = setInterval(() => {
      idx = (idx + 1) % frames.length;
      sceneImg.src = frames[idx];
    }, interval);
  }

  let currentState = { mode: 'idle' };
  let isRecording = false;

  function renderState(state) {
    if (!state) return;
    currentState = state;
    stopLoop();
    talkText.hidden = true;
    talkText.textContent = '';
    talkText.classList.remove('listening');
    talkTime.hidden = true;
    pokeCaption.hidden = true;
    updateButtons();

    if (state.mode === 'poke_aunt' || state.mode === 'poke_grandma') {
      const who = state.mode === 'poke_aunt' ? 'aunt' : 'grandma';
      startLoop(who === 'aunt' ? IMAGES.pokeAunt : IMAGES.pokeGrandma);
      pokeCaption.textContent = POKE_CAPTIONS[who];
      pokeCaption.hidden = false;
    } else if (state.mode === 'voice') {
      if (!state.listening && state.updatedAt) {
        talkTime.textContent = formatClock(state.updatedAt);
        talkTime.hidden = false;
      }
      sceneImg.src = state.sender === 'grandma' ? IMAGES.talkGrandma : IMAGES.talkAunt;
      talkText.hidden = false;
      if (state.listening && !state.message) {
        talkText.textContent = '듣는 중…';
        talkText.classList.add('listening');
      } else {
        talkText.textContent = state.message || '';
        if (state.listening) talkText.classList.add('listening');
      }
      fitText(talkText, 9, 4.5);
    } else {
      sceneImg.src = IMAGES.home;
    }
  }

  function updateButtons() {
    const mine = currentState.sender === CURRENT_ROLE;
    const poked = mine && (currentState.mode === 'poke_aunt' || currentState.mode === 'poke_grandma');
    const talked = isRecording || (mine && currentState.mode === 'voice');
    pokeBtn.classList.toggle('active', poked);
    voiceBtn.classList.toggle('active', talked);
  }

  let history = loadHistory();

  function loadHistory() {
    try {
      const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  const pad = (n) => String(n).padStart(2, '0');

  function formatClock(ts) {
    const d = new Date(ts);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatTime(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${formatClock(ts)}`;
  }

  function renderHistory(scrollToEnd = true) {
    const items = history.filter((h) => h.sender === OTHER_ROLE);
    historyList.innerHTML = '';

    if (!items.length) {
      const empty = document.createElement('p');
      empty.className = 'history-empty';
      empty.textContent = OTHER_ROLE === 'grandma'
        ? '아직 할머니가 보낸 말이 없어요'
        : '아직 이모가 보낸 말이 없어요';
      historyList.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      const wrap = document.createElement('div');
      wrap.className = `history-item from-${item.sender}`;

      const img = document.createElement('img');
      img.src = item.sender === 'grandma' ? IMAGES.historyGrandma : IMAGES.historyAunt;
      img.alt = '';

      const text = document.createElement('div');
      text.className = 'bubble-text';
      text.textContent = item.text;

      const time = document.createElement('span');
      time.className = 'bubble-time';
      time.textContent = formatTime(item.time);

      wrap.append(img, text, time);
      historyList.appendChild(wrap);

      const fit = () => fitText(text, 7.5, 3.4);
      if (img.complete) fit(); else img.addEventListener('load', fit, { once: true });
    });

    if (scrollToEnd) {
      requestAnimationFrame(() => {
        historyList.scrollTop = historyList.scrollHeight;
      });
    }
  }

  function addHistory(entry) {
    const clean = { sender: entry.sender, text: String(entry.text || ''), time: entry.time || Date.now() };
    if (historyRef && fb) {
      fb.push(historyRef, clean).catch(() => {
        setStatus('기록 저장에 실패했어요. 인터넷 연결을 확인해 주세요');
      });
      return;
    }
    history = [...history, clean].slice(-HISTORY_LIMIT);
    saveHistory();
  }

  function saveHistory() {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    channel.postMessage({ type: 'history', list: history });
    if (!historyScreen.hidden) renderHistory();
  }

  function onHistoryUpdate(list) {
    if (!Array.isArray(list)) return;
    history = list;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    if (!historyScreen.hidden) renderHistory();
  }

  function toHistoryList(val) {
    if (!val) return [];
    return Object.values(val)
      .filter((h) => h && h.sender && h.text)
      .sort((a, b) => (a.time || 0) - (b.time || 0))
      .slice(-HISTORY_LIMIT);
  }

  function openHistory() {
    mainScreen.hidden = true;
    historyScreen.hidden = false;
    renderHistory();
  }

  function closeHistory() {
    historyScreen.hidden = true;
    mainScreen.hidden = false;
    renderState(currentState);
  }

  recordBtn.addEventListener('click', openHistory);
  backBtn.addEventListener('click', closeHistory);

  const channel = new BroadcastChannel(CHANNEL_NAME);
  let fb = null;
  let stateRef = null;
  let historyRef = null;

  function publishState(newState) {
    const payload = { ...newState, updatedAt: Date.now() };
    renderState(payload);
    channel.postMessage({ type: 'state', state: payload });
    localStorage.setItem(STATE_KEY, JSON.stringify(payload));
    if (stateRef && fb) fb.set(stateRef, payload);
  }

  channel.onmessage = (e) => {
    const data = e.data || {};
    if (data.type === 'state') renderState(data.state);
    else if (data.type === 'history') onHistoryUpdate(data.list);
  };

  window.addEventListener('storage', (e) => {
    if (!e.newValue) return;
    if (e.key === STATE_KEY) renderState(JSON.parse(e.newValue));
    if (e.key === HISTORY_KEY) onHistoryUpdate(JSON.parse(e.newValue));
  });

  const saved = localStorage.getItem(STATE_KEY);
  renderState(saved ? JSON.parse(saved) : { mode: 'idle' });

  if (firebaseConfig.databaseURL) {
    Promise.all([
      import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js')
    ]).then(([appMod, dbMod]) => {
      const app = appMod.initializeApp(firebaseConfig);
      const db = dbMod.getDatabase(app);
      fb = dbMod;
      stateRef = dbMod.ref(db, 'anbu_kok/state');
      historyRef = dbMod.ref(db, 'anbu_kok/history');
      dbMod.onValue(stateRef, (snap) => { if (snap.val()) renderState(snap.val()); });
      dbMod.onValue(historyRef, (snap) => {
        onHistoryUpdate(toHistoryList(snap.val()));
      });
    }).catch(() => {
      setStatus('실시간 연결 실패 — 같은 브라우저 창끼리만 동기화돼요');
    });
  }

  pokeBtn.addEventListener('click', () => {
    publishState({ mode: CURRENT_ROLE === 'aunt' ? 'poke_aunt' : 'poke_grandma', sender: CURRENT_ROLE });
    setStatus('');
  });

  document.querySelectorAll('.icon-btn').forEach((btn) => {
    btn.addEventListener('touchstart', () => btn.classList.add('pressed'), { passive: true });
    ['touchend', 'touchcancel'].forEach((ev) =>
      btn.addEventListener(ev, () => btn.classList.remove('pressed'), { passive: true })
    );
  });

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let finalText = '';
  let interimText = '';
  let stopRequested = false;

  function cleanText(raw) {
    return (raw || '').replace(/\s+/g, ' ').trim();
  }

  function formatMessage(raw) {
    const text = cleanText(raw);
    if (!text) return '';
    const isQuestion = /[?？]$/.test(text) || /(니|냐|나요|까|어요\?)$/.test(text);

    if (!isQuestion) {
      const ADV = '(?:\\s*(?:잘|무사히|방금|막|이제|지금|다|금방))*\\s*';
      const withParticle = text.match(new RegExp(`([가-힣A-Za-z0-9]+?)(?:에서|으로|에|로)${ADV}(?:도착|들어왔|돌아왔|왔)`));
      const bare = text.match(new RegExp(`([가-힣A-Za-z0-9]+)\\s+${ADV}도착`));
      const place = (withParticle && withParticle[1]) || (bare && bare[1]);
      const SUBJECT = /^(나|저|엄마|할머니|이모|성윤|성윤이|나는|저는|엄마는|지금|방금|이제)$/;
      if (place && !SUBJECT.test(place)) return `${place}에 도착했어요`;
      if (/(도착|들어왔|돌아왔)/.test(text)) return '도착했어요';
    }

    const body = text.replace(/\s*[!！.。]+$/, '');
    if (/[?？]$/.test(body)) return body.replace(/\s*([?？])$/, ' $1');
    return isQuestion ? `${body} ?` : body;
  }

  function sendMessage(text) {
    const message = formatMessage(text);
    if (!message) return false;
    publishState({ mode: 'voice', sender: CURRENT_ROLE, message });
    addHistory({ sender: CURRENT_ROLE, text: message, time: Date.now() });
    return true;
  }

  function setRecordingUI(on) {
    isRecording = on;
    voiceBtn.classList.toggle('recording', on);
    voiceBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    updateButtons();
  }

  function fallbackTextPrompt(reasonMsg) {
    const example = CURRENT_ROLE === 'aunt' ? '집에 잘 도착하셨어요?' : '경로당에 도착했어';
    const manual = prompt(`${reasonMsg}\n보낼 말을 적어 주세요:`, example);
    if (manual && manual.trim()) sendMessage(manual);
    setStatus('');
  }

  function finishRecording() {
    setRecordingUI(false);
    const text = cleanText(`${finalText} ${interimText}`);
    finalText = '';
    interimText = '';
    if (sendMessage(text)) {
      setStatus('');
    } else {
      publishState({ mode: 'idle' });
      setStatus('잘 못 들었어요. 다시 눌러 말씀해 주세요');
    }
  }

  function beginVoiceInput() {
    const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
    if (!window.isSecureContext && !isLocal) {
      fallbackTextPrompt('마이크는 http://localhost 또는 https:// 주소에서만 작동해요.');
      return;
    }
    if (!SpeechRecognition) {
      fallbackTextPrompt('이 브라우저는 음성 받아쓰기를 지원하지 않아요. (Chrome 권장)');
      return;
    }

    finalText = '';
    interimText = '';
    stopRequested = false;

    recognition = new SpeechRecognition();
    recognition.lang = 'ko-KR';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) finalText += ' ' + r[0].transcript;
        else interimText += r[0].transcript;
      }
      publishState({
        mode: 'voice',
        sender: CURRENT_ROLE,
        listening: true,
        message: cleanText(`${finalText} ${interimText}`)
      });
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      recognition = null;
      setRecordingUI(false);
      publishState({ mode: 'idle' });
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        fallbackTextPrompt('마이크 권한이 없어요.');
      } else {
        fallbackTextPrompt(`음성 인식 오류(${event.error})가 났어요.`);
      }
    };

    recognition.onend = () => {
      if (!isRecording) return;
      if (!stopRequested) {
        try { recognition.start(); return; } catch (_) {}
      }
      recognition = null;
      finishRecording();
    };

    try {
      recognition.start();
      setRecordingUI(true);
      setStatus('듣는 중… 다 말하면 마이크를 다시 눌러 주세요');
      publishState({ mode: 'voice', sender: CURRENT_ROLE, listening: true, message: '' });
    } catch (e) {
      recognition = null;
      fallbackTextPrompt('음성 인식을 시작할 수 없어요.');
    }
  }

  voiceBtn.addEventListener('click', () => {
    if (isRecording) {
      stopRequested = true;
      setStatus('');
      if (recognition) {
        try { recognition.stop(); } catch (_) { finishRecording(); }
      } else {
        finishRecording();
      }
    } else {
      beginVoiceInput();
    }
  });

  window.addEventListener('resize', () => {
    if (!talkText.hidden) fitText(talkText, 9, 4.5);
  });
})();
