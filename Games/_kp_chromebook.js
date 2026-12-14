/* Kristiyan Playground — Chromebook HTML5 & WebGL Compatibility Layer */
(function () {
  if (window.__kpChromebookCompat) return;
  window.__kpChromebookCompat = true;

  // 1. Suppress false-positive Unity WebGL mobile/Chromebook alert popups
  var _origAlert = window.alert;
  window.alert = function (msg) {
    var s = String(msg || '');
    if (/mobile|webgl|not supported|touch|chromebook|browser/i.test(s)) {
      try { console.warn('[KP Chromebook]', s); } catch (e) {}
      return;
    }
    try { return _origAlert.call(window, msg); } catch (e) {}
  };

  // 2. Resilient no-op Ad / Game SDK shims so games never stall when school networks block ad scripts
  if (!window.PokiSDK) {
    window.PokiSDK = {
      init: function () { return Promise.resolve(); },
      gameLoadingStart: function () {},
      gameLoadingFinished: function () {},
      gameLoadingProgress: function () {},
      gameplayStart: function () {},
      gameplayStop: function () {},
      commercialBreak: function () { return Promise.resolve(); },
      rewardedBreak: function () { return Promise.resolve(true); },
      happyTime: function () {},
      customEvent: function () {},
      setDebug: function () {},
      setDebugTouchOverlayController: function () {},
      shareableURL: function () { return Promise.resolve(window.location.href); },
      getURLParam: function () { return ''; },
      isAdBlocked: function () { return false; }
    };
  }
  if (!window.gdsdk) {
    window.gdsdk = {
      showAd: function () { return Promise.resolve(); },
      preloadAd: function () { return Promise.resolve(); },
      cancelAd: function () {},
      openConsole: function () {}
    };
  }
  if (!window.adsbygoogle) {
    window.adsbygoogle = { loaded: true, push: function () {} };
  }

  // 3. Auto-resume suspended WebAudio AudioContext on first gesture (fixes silent games on ChromeOS)
  var _audioContexts = [];
  var _AC = window.AudioContext || window.webkitAudioContext;
  if (_AC) {
    try {
      var WrappedAC = function () {
        var ctx = arguments.length ? new _AC(arguments[0]) : new _AC();
        _audioContexts.push(ctx);
        return ctx;
      };
      WrappedAC.prototype = _AC.prototype;
      if (window.AudioContext) window.AudioContext = WrappedAC;
      if (window.webkitAudioContext) window.webkitAudioContext = WrappedAC;
    } catch (e) {}
  }
  function unlockAudioAndFocus() {
    for (var i = 0; i < _audioContexts.length; i++) {
      try {
        if (_audioContexts[i] && _audioContexts[i].state === 'suspended') {
          _audioContexts[i].resume();
        }
      } catch (e) {}
    }
    try {
      var c = document.querySelector('canvas');
      if (c && document.activeElement !== c) {
        if (!c.hasAttribute('tabindex')) c.setAttribute('tabindex', '0');
      }
    } catch (e) {}
  }

  // 4. Keyboard handling: bridge Shift+X panic to Playground parent + prevent arrow/space page scroll
  var BLOCK_SCROLL_KEYS = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Space: 1, ' ': 1 };
  window.addEventListener('keydown', function (e) {
    unlockAudioAndFocus();
    if (e.shiftKey && e.key && e.key.toLowerCase() === 'x') {
      try { window.parent.postMessage({ type: 'kp-panic' }, '*'); } catch (err) {}
      return;
    }
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (BLOCK_SCROLL_KEYS[e.code] || BLOCK_SCROLL_KEYS[e.key]) {
      e.preventDefault();
    }
  }, { passive: false });

  window.addEventListener('pointerdown', unlockAudioAndFocus, { passive: true });
  window.addEventListener('touchstart', unlockAudioAndFocus, { passive: true });

  // 5. Chromebook 1366x768 responsive scaling for fixed-size Unity / HTML5 game containers
  function fitChromebookViewport() {
    try {
      var styleId = 'kp-cb-viewport-style';
      if (!document.getElementById(styleId)) {
        var st = document.createElement('style');
        st.id = styleId;
        st.textContent =
          'html,body{margin:0!important;padding:0!important;width:100%!important;height:100%!important;overflow:hidden!important;background:#000!important;touch-action:manipulation;}' +
          '#gameContainer,.webgl-content,#unity-container,#unityContainer{max-width:100vw!important;max-height:100vh!important;}' +
          'canvas{max-width:100vw!important;max-height:100vh!important;outline:none!important;}';
        (document.head || document.documentElement).appendChild(st);
      }
      var gc = document.getElementById('gameContainer') || document.getElementById('unityContainer');
      if (gc) {
        var r = gc.getBoundingClientRect();
        if (r.width > window.innerWidth + 8 || r.height > window.innerHeight + 8) {
          gc.style.width = '100vw';
          gc.style.height = '100vh';
        }
      }
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      fitChromebookViewport();
      try { window.focus(); } catch (e) {}
    });
  } else {
    fitChromebookViewport();
    try { window.focus(); } catch (e) {}
  }
  window.addEventListener('resize', fitChromebookViewport);
  window.addEventListener('load', function () {
    fitChromebookViewport();
    setTimeout(fitChromebookViewport, 600);
    try { window.focus(); } catch (e) {}
  });
})();
