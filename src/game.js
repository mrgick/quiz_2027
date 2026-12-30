(function () {
  'use strict';

  var $ = function (s) {
      return document.querySelector(s);
    },
    field = $('#board'),
    play = $('#play'),
    dialog = $('#modal'),
    files = $('#files');
  var rows = [['Аниме', 'anime', '#ff9ebc', 'M12 2l2.7 6.5 7.3.8-5.5 4.8 1.7 7-6.2-3.8-6.2 3.8 1.7-7L2 9.3l7.3-.8Z'], ['Игры', 'games', '#72e9ff', 'M7 6h10q3 0 4 5l1 6q-1 5-6-1H8q-5 6-6 1l1-6q1-5 4-5ZM6 11h4m-2-2v4m7-1h.1m2.8-2h.1'], ['Новый год', 'winter', '#6bf3ba', 'M12 2L5 10h3l-5 5h4l-4 4h18l-4-4h4l-5-5h3ZM12 19v3'], ['Настолки', 'board', '#ffcd73', 'M7 3h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4V7q0-4 4-4ZM8 8h.4m7.2 0h.4m-4 4h.3M8 16h.4m7.2 0h.4'], ['Нейрокринж', 'rebus', '#d6a5ff', 'M12 3v4M7 7h10q4 0 4 4v6q0 4-4 4H7q-4 0-4-4v-6q0-4 4-4Zm1 5v2m8-2v2m-6 3h4M1 12v4m22-4v4']];
  var answers = 'Атака титанов|Стальной алхимик|Магическая битва|Сейлор Мун|Тетрадь смерти|Minecraft|Genshin Impact|Valheim|Clair Obscur: Expedition 33|Dota 2|Один дома|Зима в Простоквашино|Шрек Мороз, зелёный нос|Coca-Cola|Ну, погоди!|Дженга|Взрывные котята|Шакал|Катан (Колонизаторы)|Настольная ролевая игра (НРИ)|Китай|Парус|Банкрот|Полоса|Барсук'.split('|');
  var hints = ['Кит + ай', 'Пар + ус', 'Банк + рот', 'Пол + оса', 'Бар + сук'];
  var prompts = ['Какое аниме?', 'Какая игра?', 'Назовите мультфильм', 'Какая настолка?', 'Какое слово?'];
  var stage = $('#stage'),
    photo = $('#photo'),
    cells = [],
    names = [],
    cache = [],
    custom = [];
  var active = -1,
    last = 0,
    ready = false,
    scale = 100,
    done = [],
    returnTo,
    modalButtons = [],
    count = 0;
  function read(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {}
  }
  function show(el, yes) {
    if (yes) el.removeAttribute('hidden');else el.setAttribute('hidden', 'hidden');
  }
  function fit() {
    var w = window.innerWidth || document.documentElement.clientWidth,
      h = window.innerHeight || document.documentElement.clientHeight;
    var portrait = w < h,
      unit = Math.min(w / 1920, h / 1080);
    var sw = (portrait ? w * .88 : 1684 * unit) * scale / 100,
      sh = (portrait ? Math.min(h * .89, w * 1.6) : 930 * unit) * scale / 100;
    stage.className = portrait ? 'tall' : 'wide';
    stage.style.cssText = 'width:' + sw + 'px;height:' + sh + 'px;left:' + (w - sw) / 2 + 'px;top:' + (h - sh) / 2 + 'px;font-size:' + sw / 68 + 'px';
    document.body.style.fontSize = Math.max(14, unit * 27) + 'px';
    sizeImage();
  }
  function sizeImage() {
    var im = photo.firstChild;
    if (!im || !im.naturalWidth) return;
    var w = window.innerWidth || document.documentElement.clientWidth,
      h = window.innerHeight || document.documentElement.clientHeight;
    var k = Math.min(w / im.naturalWidth, h / im.naturalHeight);
    im.style.cssText = 'position:absolute;width:' + im.naturalWidth * k + 'px;height:' + im.naturalHeight * k + 'px;left:' + (w - im.naturalWidth * k) / 2 + 'px;top:' + (h - im.naturalHeight * k) / 2 + 'px';
  }
  function zoom(n) {
    scale = Math.max(70, Math.min(110, Math.round(n / 5) * 5));
    $('#percent').textContent = scale + '%';
    save('snowQuiz-scale', String(scale));
    fit();
  }
  window.addEventListener('resize', fit);
  $('#minus').onclick = function () {
    return zoom(scale - 5);
  };
  $('#plus').onclick = function () {
    return zoom(scale + 5);
  };
  $('#percent').onclick = function () {
    return zoom(100);
  };
  zoom(Number(read('snowQuiz-scale')) || 100);
  function close() {
    show(dialog, false);
    modalButtons = [];
    if (returnTo && returnTo.focus) returnTo.focus();
  }
  function option(pair) {
    var b = document.createElement('button');
    b.textContent = pair[0];
    b.onclick = function () {
      close();
      if (pair[1]) pair[1]();
    };
    $('#actions').appendChild(b);
    modalButtons.push(b);
  }
  function popup(title, body, options) {
    if (!modalButtons.length) returnTo = document.activeElement;
    $('h2').textContent = title;
    $('#info').textContent = body;
    $('#actions').innerHTML = '';
    modalButtons = [];
    options.forEach(option);
    show(dialog, true);
    modalButtons[0].focus();
  }
  function render() {
    count = 0;
    var list = [];
    cells.forEach(function (b, i) {
      var used = !!done[i];
      if (used) {
        count++;
        list.push(i);
      }
      b.className = used ? 'done' : '';
      b.innerHTML = used ? '&#10003;' : String((i % 5 + 1) * 100);
      b.setAttribute('aria-label', rows[Math.floor(i / 5)][0] + ' ' + (i % 5 + 1) * 100 + (used ? ' сыграно' : ''));
    });
    $('#counter').textContent = 'Сыграно ' + count + ' из 25';
    $('#track div').style.width = count * 4 + '%';
    save('snowQuiz-v1', JSON.stringify(list));
  }
  try {
    JSON.parse(read('snowQuiz-v1') || '[]').forEach(function (i) {
      if (i >= 0 && i < 25) done[i] = true;
    });
  } catch (e) {}
  function addCell(row, key, j) {
    var i = cells.length,
      b = document.createElement('button');
    names.push(key + '-' + j + '00');
    cells.push(b);
    row.appendChild(b);
    b.onclick = function () {
      if (!ready) return;
      if (done[i]) popup('Вопрос уже сыгран', 'Можно вернуть его на поле.', [['Отмена'], ['Вернуть', function () {
        done[i] = false;
        render();
        b.focus();
      }]]);else openCard(i);
    };
    b.onfocus = function () {
      last = i;
    };
  }
  rows.forEach(function (r, i) {
    var row = document.createElement('div'),
      label = document.createElement('div');
    row.className = 'row row' + i;
    label.className = 'label';
    label.style.borderColor = r[2];
    label.innerHTML = '<svg aria-hidden="true" style="color:' + r[2] + '" viewBox="0 0 24 24"><path d="' + r[3] + '"/></svg>' + r[0];
    row.appendChild(label);
    field.appendChild(row);
    for (var j = 1; j <= 5; j++) addCell(row, r[1], j);
  });
  render();
  var sources = names.map(function (n) {
    return 'img/' + n + '.jpg';
  });
  function preload() {
    var loaded = 0,
      next = 0;
    var failures = [];
    function fetchOne() {
      if (next >= sources.length) return;
      var i = next++,
        im = new Image();
      function finish(ok) {
        im.onload = im.onerror = null;
        if (ok) cache[i] = im;else failures.push(names[i] + '.jpg');
        loaded++;
        $('#loading progress').value = loaded;
        $('#loading span').textContent = 'Загружаем картинки… ' + loaded + ' / 25';
        if (loaded === 25) {
          ready = true;
          show($('#loading'), false);
          cells[0].focus();
          if (failures.length) popup('Не все картинки открылись', failures.join(', '), [['Продолжить'], ['Повторить', function () {
            return location.reload();
          }]]);
        } else fetchOne();
      }
      im.onload = function () {
        return finish(true);
      };
      im.onerror = function () {
        return finish(false);
      };
      im.src = sources[i];
    }
    fetchOne();
    fetchOne();
    fetchOne();
  }
  function openCard(i) {
    var im = custom[i] || cache[i];
    if (!im) {
      popup('Нет картинки', names[i] + '.jpg', [['Закрыть']]);
      return;
    }
    active = last = i;
    photo.innerHTML = '';
    photo.appendChild(im);
    sizeImage();
    var r = Math.floor(i / 5);
    $('#tag').textContent = rows[r][0] + '  ·  ' + (i % 5 + 1) * 100 + ' — ' + ({
      10: 'Какой фильм?',
      13: 'Какой бренд?',
      19: 'Какой тип игры?'
    }[i] || prompts[r]);
    show($('#reveal'), false);
    $('#next').textContent = 'Показать ответ';
    show(play, true);
    $('#next').focus();
  }
  function leave() {
    show(play, false);
    active = -1;
    cells[last].focus();
    if (count === 25) popup('Все 25 вопросов сыграны!', 'С Новым годом!', [['К полю'], ['Сыграть ещё', restart]]);
  }
  function advance() {
    if (active < 0) return;
    if (!done[active]) {
      $('#reveal strong').textContent = answers[active];
      $('#reveal span').textContent = hints[active - 20] || '';
      show($('#reveal'), true);
      $('#next').textContent = 'К полю';
      done[active] = true;
      render();
    } else leave();
  }
  play.onclick = function (e) {
    if (e.target === $('#back')) leave();else advance();
  };
  function restart() {
    done = [];
    render();
    cells[0].focus();
  }
  $('#reset').onclick = function () {
    return popup('Начать заново?', 'Снова откроются все 25 карточек.', [['Отмена'], ['Начать заново', restart]]);
  };
  $('#help').onclick = function () {
    return popup('Как играть', 'Стрелки выбирают карточку, OK или Enter открывает её. Нажмите ещё раз для ответа и ещё раз для возврата. Назад или Esc закрывает вопрос. Нажмите на галочку, чтобы вернуть карточку. В ребусах соедините две части слова. F — полный экран. + и − меняют масштаб, 0 возвращает 100%.', [['Понятно']]);
  };
  function fullHelp() {
    popup('Полный экран', 'Используйте меню браузера или F11.', [['Закрыть']]);
  }
  $('#full').onclick = function () {
    var el = document.documentElement;
    var on = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement || document.webkitIsFullScreen;
    var f = on ? document.exitFullscreen || document.webkitExitFullscreen || document.webkitCancelFullScreen || document.mozCancelFullScreen || document.msExitFullscreen : el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen || el.mozRequestFullScreen || el.msRequestFullscreen;
    try {
      var p = f.call(on ? document : el);
      if (p && p.then) p.then(null, fullHelp);
    } catch (e) {
      fullHelp();
    }
  };
  var urls = window.URL || window.webkitURL;
  function removeImage(i) {
    if (custom[i]) urls.revokeObjectURL(custom[i].src);
    custom[i] = null;
  }
  $('#pictures').onclick = function () {
    var opts = [['Закрыть']];
    if (custom.some(Boolean)) opts.push(['Убрать свои', function () {
      return custom.forEach(function (im, i) {
        return removeImage(i);
      });
    }]);
    if (urls && urls.createObjectURL && window.File) opts.push(['Выбрать файлы', function () {
      return files.click();
    }]);
    popup('Свои картинки', opts.length === 1 ? 'Этот браузер не поддерживает выбор файлов.' : 'Выберите JPG или PNG. Имена для категорий — anime, games, winter, board, rebus. Добавьте дефис и стоимость, например games-200.jpg. Замены действуют до перезагрузки.', opts);
  };
  files.onchange = function () {
    var n = 0,
      ok = 0;
    function step() {
      while (n < files.files.length) {
        var f = files.files[n++],
          i = names.indexOf(f.name.toLowerCase().replace(/\.(jpe?g|png|webp)$/, ''));
        if (i < 0 || !/^image\/(jpeg|png|webp)$/.test(f.type)) continue;
        var im = new Image();
        im.onload = function () {
          removeImage(i);
          custom[i] = this;
          ok++;
          step();
        };
        im.onerror = function () {
          urls.revokeObjectURL(this.src);
          step();
        };
        im.src = urls.createObjectURL(f);
        return;
      }
      popup('Свои картинки', 'Загружено ' + ok + ' из ' + n + '.', [['К полю']]);
      files.value = '';
    }
    step();
  };
  var topBar = [$('#pictures'), $('#reset'), $('#full')],
    bottomBar = [$('#minus'), $('#percent'), $('#plus'), $('#help')];
  var keys = {
    13: 'Enter',
    32: ' ',
    37: 'ArrowLeft',
    38: 'ArrowUp',
    39: 'ArrowRight',
    40: 'ArrowDown',
    27: 'Escape',
    8: 'Escape',
    461: 'Escape',
    10009: 'Escape',
    70: 'f',
    107: '+',
    109: '-',
    187: '+',
    189: '-',
    48: '0',
    96: '0'
  };
  function go(group, delta) {
    var pos = group.indexOf(document.activeElement);
    group[(pos + delta + group.length) % group.length].focus();
  }
  document.addEventListener('keydown', function (e) {
    if (!ready || e.ctrlKey || e.altKey || e.metaKey) return;
    var k = keys[e.keyCode] || e.key;
    var ok = k === 'Enter' || k === ' ' || k === 'OK' || k === 'Select',
      back = k === 'Escape' || k === 'Backspace' || k === 'GoBack' || k === 'BrowserBack';
    var diff = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -5,
      ArrowDown: 5,
      Left: -1,
      Right: 1,
      Up: -5,
      Down: 5
    }[k];
    var focus = document.activeElement;
    if (modalButtons.length) {
      if (back || ok || diff || k === 'Tab') e.preventDefault();
      if (back) close();else if (ok && !e.repeat) (modalButtons.indexOf(focus) < 0 ? modalButtons[0] : focus).click();else if (diff || k === 'Tab') go(modalButtons, diff < 0 || e.shiftKey ? -1 : 1);
      return;
    }
    if (k === 'f' || k === 'F') {
      e.preventDefault();
      if (!e.repeat) $('#full').click();
      return;
    }
    if (active >= 0) {
      if (back || ok || diff || k === 'Tab') e.preventDefault();
      if (back) leave();else if (ok && !e.repeat) {
        if (focus === $('#back')) leave();else advance();
      } else if (diff || k === 'Tab') go([$('#next'), $('#back')], 1);
      return;
    }
    if (['+', '=', '-', '0', '−'].indexOf(k) >= 0) {
      e.preventDefault();
      zoom(k === '0' ? 100 : scale + (['-', '−'].indexOf(k) >= 0 ? -5 : 5));
      return;
    }
    if (ok) {
      e.preventDefault();
      if (!e.repeat) (focus && focus.tagName === 'BUTTON' ? focus : cells[last]).click();
      return;
    }
    if (!diff) return;
    e.preventDefault();
    var bar = topBar.indexOf(focus) >= 0 ? topBar : bottomBar.indexOf(focus) >= 0 ? bottomBar : null;
    if (bar) {
      if (Math.abs(diff) === 1) go(bar, diff);else cells[last].focus();
    } else if (last < 5 && diff === -5) topBar[2].focus();else if (last > 19 && diff === 5) bottomBar[1].focus();else cells[(last + diff + 25) % 25].focus();
  });
  preload();
})();
