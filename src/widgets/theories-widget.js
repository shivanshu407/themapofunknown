/*
 * Theories and backings, for the dark half of a mystery's panel.
 *
 *   var widget = window.MOTU.theories.mount(el, {id, question, ideas: [{id, name, text}]});
 *   widget.destroy();
 *   window.MOTU.theories.popular(el);     // on a light background, give el data-tone="light"
 *
 * Talks to /api/theories. Where there is no server (a page opened from disk, a plain static host, or a
 * server with no database yet) everything still works, but is kept in this browser and says so.
 * What visitors write only ever reaches the page as text, never as HTML.
 */
(function () {
  'use strict';

  var MOTU = window.MOTU = window.MOTU || {};
  var API = '/api/theories';
  var MIN = 20;
  var MAX = 600;
  var NAME_MAX = 40;
  var MIN_WAIT = 4200;        // the server refuses anything sent within 4 seconds of opening
  var FIRST = 5;              // theories shown before "Show more"
  var MORE = 10;
  var CATCH_UP = 120000;      // shared answers can lag this far behind what the visitor just did
  var FAILED = 'That did not go through. Check your connection and try again.';
  var serial = 0;

  /* ---------- this browser's memory ---------- */

  var store = (function () {
    var spare = {};
    var lasting = true;
    try {
      localStorage.setItem('motu.theories.test', '1');
      localStorage.removeItem('motu.theories.test');
    } catch (e) { lasting = false; }
    return {
      lasting: function () { return lasting; },
      read: function (name) {
        var value = null;
        try { value = JSON.parse(lasting ? localStorage.getItem('motu.theories.' + name) : spare[name] || null); } catch (e) { /* unreadable: start again */ }
        return value && typeof value === 'object' ? value : {};
      },
      // Reads, changes and writes in one go, so two open tabs do not undo each other.
      change: function (name, edit) {
        var value = store.read(name);
        edit(value);
        var text = JSON.stringify(value);
        spare[name] = text;
        if (lasting) try { localStorage.setItem('motu.theories.' + name, text); } catch (e) { lasting = false; }
      }
    };
  })();

  function randomId(bytes) {
    var a = crypto.getRandomValues(new Uint8Array(bytes));
    return Array.from(a, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  function browserToken() {
    var token = store.read('browser').token;
    if (typeof token === 'string' && /^[0-9a-f]{32}$/.test(token)) return token;
    token = randomId(16);
    store.change('browser', function (b) { b.token = token; });
    return token;
  }

  function deviceLabel() {
    return store.lasting() ? 'Saved on this device only' : 'Kept until you close this page';
  }

  /* ---------- the server ---------- */

  var noServer = location.protocol === 'file:';

  // Answers {state, body, message}. state is ok, refused (with a reason), failed, or none (there is no server).
  // Once there turns out to be no server, it is not asked again until the page is reloaded.
  async function call(query, body) {
    var answer = noServer ? { state: 'none' } : await ask(query, body);
    if (answer.state === 'none') noServer = true;
    return answer;
  }

  async function ask(query, body) {
    var response, answer;
    try {
      response = await fetch(API + query, {
        method: body ? 'POST' : 'GET',
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(Object.assign({ token: browserToken() }, body)) : undefined,
        signal: AbortSignal.timeout(12000)
      });
      answer = await response.json().catch(function (e) { if (e instanceof SyntaxError) return null; throw e; });
    } catch (e) {
      return { state: 'failed', message: FAILED };
    }
    if (answer && answer.configured === false) return { state: 'none' };
    if (!answer) return [404, 405, 501].includes(response.status) ? { state: 'none' } : { state: 'failed', message: FAILED };
    if (response.ok) return { state: 'ok', body: answer };
    return { state: response.status < 500 ? 'refused' : 'failed', message: String(answer.message || FAILED), body: answer };
  }

  // The same actions, kept in this browser.
  var device = {
    load: function (q) {
      var here = store.read('device')[q] || {};
      var theories = Array.isArray(here.theories) ? here.theories : [];
      return { ideas: {}, theories: theories.slice(), total: theories.length };
    },
    backed: function (q, key) { return !!((store.read('device')[q] || {}).backed || {})[key]; },
    act: function (body) {
      var out = { ok: true };
      store.change('device', function (all) {
        var here = all[body.q] = all[body.q] || {};
        here.backed = here.backed || {};
        here.theories = here.theories || [];
        var key = body.idea ? 'idea/' + body.idea : 'theory/' + body.theory;
        if (body.action === 'back') here.backed[key] = 1;
        if (body.action === 'unback') delete here.backed[key];
        if (body.action === 'post') {
          out.theory = { id: 'device-' + randomId(8), text: body.text, name: body.name, at: Date.now(), backs: 0 };
          here.theories.unshift(out.theory);
        }
        if (body.action === 'remove') {
          here.theories = here.theories.filter(function (t) { return t.id !== body.theory; });
          delete here.backed[key];
        }
      });
      return { state: 'ok', body: out };
    }
  };

  /* ---------- small helpers ---------- */

  // Strings become text nodes. There is no way through here for markup.
  function h(tag, props) {
    var parts = tag.split('.');
    var node = document.createElement(parts[0]);
    if (parts.length > 1) node.className = parts.slice(1).join(' ');
    Object.keys(props || {}).forEach(function (key) {
      if (key === 'on') Object.keys(props.on).forEach(function (type) { node.addEventListener(type, props.on[type]); });
      else if (props[key] != null && props[key] !== false) node.setAttribute(key, props[key] === true ? '' : props[key]);
    });
    for (var i = 2; i < arguments.length; i++) if (arguments[i] != null) node.append(arguments[i]);
    return node;
  }

  function hiddenText(text) { return h('span.th-hidden', null, text); }

  function backers(n) { return n === 0 ? 'No backers yet' : n === 1 ? '1 backer' : n.toLocaleString('en-GB') + ' backers'; }

  function lengthOf(text) { return Array.from(text).length; }

  // The server squeezes spaces before it counts, so count the same way.
  function squeeze(text) { return text.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); }

  function when(at) {
    var seconds = (Date.now() - at) / 1000;
    var date = new Date(at);
    if (isNaN(date)) return null;
    var units = [['year', 31557600], ['month', 2629800], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
    var unit = units.find(function (u) { return seconds >= u[1]; });
    var words = unit ? new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' }).format(-Math.floor(seconds / unit[1]), unit[0]) : 'just now';
    return h('time', { datetime: date.toISOString(), title: date.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' }) }, words);
  }

  function usable(t) { return t && typeof t.id === 'string' && typeof t.text === 'string'; }

  /* ---------- one mystery ---------- */

  function mount(el, question) {
    var q = question.id;
    var uid = 'th-' + (++serial);
    var opened = Date.now();
    var dead = false;
    var mode = 'shared';
    var loaded = false;
    var sort = 'backed';
    var total = 0;
    var shown = FIRST;
    var pinned = null;       // the theory just posted stays first until the panel is opened again
    var reported = {};
    var top = [];            // items in the order the server ranks them
    var newest = null;       // the server's newest, fetched only when there are too many to have them all
    var ready;

    var ideas = (question.ideas || []).map(function (idea) { return makeItem('idea', idea.id, 0); });

    /* Backings, shared by ideas and theories */

    function makeItem(kind, id, backs) {
      return { kind: kind, key: kind + '/' + id, id: id, backs: backs, backed: false, busy: false, redraw: function () {}, say: function () {} };
    }

    function settle(item) {
      var full = q + '/' + item.key;
      if (mode === 'device') { item.backed = device.backed(q, item.key); return; }
      item.backed = !!store.read('backed')[full];
      var recent = store.read('recent')[full];
      if (recent && Date.now() - recent.at < CATCH_UP) item.backs = recent.n;
      if (item.backed && item.backs < 1) item.backs = 1;
    }

    async function send(body) {
      if (mode === 'shared') {
        var answer = await call('', body);
        if (answer.state !== 'none') return answer;
        useDevice();
      }
      return device.act(body);
    }

    async function toggle(item) {
      if (item.busy) return;
      item.busy = true;
      item.say('');
      await ready;
      var before = item.backs;
      var want = !item.backed;
      item.backed = want;
      item.backs = Math.max(0, before + (want ? 1 : -1));
      item.redraw();
      var body = { action: want ? 'back' : 'unback', q: q };
      body[item.kind] = item.id;
      var answer = await send(body);
      item.busy = false;
      if (answer.state !== 'ok') {
        item.backed = !want;
        item.backs = before;
        item.say(answer.message);
      } else if (mode === 'device') {
        item.backs = 0;
      } else {
        item.backs = answer.body.backs != null ? answer.body.backs : answer.body.already ? before : item.backs;
        var full = q + '/' + item.key;
        store.change('backed', function (b) { if (want) b[full] = 1; else delete b[full]; });
        store.change('recent', function (r) {
          Object.keys(r).forEach(function (k) { if (Date.now() - r[k].at > CATCH_UP) delete r[k]; });
          r[full] = { n: item.backs, at: Date.now() };
        });
      }
      if (dead) return;
      item.redraw();
      if (answer.state === 'ok' && !loaded) load();
    }

    function backButton(item, subject) {
      var words = h('span');
      var undo = hiddenText('. Press to take it back');
      var button = h('button.th-button', { type: 'button', on: { click: function () { toggle(item); } } }, words, hiddenText(subject), undo);
      return {
        node: button,
        redraw: function () {
          words.textContent = item.backed ? 'Backed' : 'Back this';
          button.classList.toggle('is-on', item.backed);
          undo.hidden = !item.backed;
        }
      };
    }

    /* The scientific ideas */

    function drawIdeas() {
      var votes = ideas.reduce(function (sum, item) { return sum + item.backs; }, 0);
      ideas.forEach(function (item) { item.draw(votes); });
    }

    var ideaList = h('ul.th-ideas', { role: 'list' });
    ideas.forEach(function (item, i) {
      var idea = question.ideas[i];
      var button = backButton(item, ': ' + idea.name);
      var fill = h('span');
      var bar = h('span.th-bar', { 'aria-hidden': 'true' }, fill);
      var count = h('span.th-count');
      var tally = h('p.th-tally', { hidden: true }, bar, count);
      var note = h('p.th-note', { role: 'status' });
      item.say = function (text) { note.textContent = text; };
      item.redraw = drawIdeas;
      item.draw = function (votes) {
        button.redraw();
        var local = mode === 'device';
        tally.hidden = local ? !item.backed : votes === 0;
        bar.hidden = local;
        count.textContent = local ? deviceLabel() : backers(item.backs);
        fill.style.width = votes ? (100 * item.backs / votes) + '%' : '0';
        tally.classList.toggle('is-on', item.backed);
      };
      ideaList.append(h('li', null,
        h('div.th-idea-head', null, h('h4', null, idea.name), button.node),
        h('p.th-text', null, idea.text), tally, note));
    });

    /* What visitors wrote */

    var state = h('p.th-state', { role: 'status' });
    var retry = h('button.th-button', { type: 'button', hidden: true, on: { click: function () { load(); } } }, 'Try again');
    var list = h('ol.th-list', { role: 'list' });
    var more = h('button.th-button.th-more', { type: 'button', hidden: true, on: { click: showMore } });
    var tail = h('p.th-small', { hidden: true });
    var lead = h('p.th-lead');
    var sortBacked = h('button', { type: 'button', on: { click: function () { setSort('backed'); } } }, 'Most backed');
    var sortNewest = h('button', { type: 'button', on: { click: function () { setSort('newest'); } } }, 'Newest');
    var sorter = h('div.th-sort', { role: 'group', 'aria-label': 'Order of theories', hidden: true }, sortBacked, sortNewest);

    function theoryItem(t) {
      var item = makeItem('theory', t.id, Number(t.backs) || 0);
      item.theory = t;
      settle(item);
      return item;
    }

    function ordered() {
      var items = (sort === 'newest' && newest ? newest : top).slice();
      items.sort(function (a, b) {
        return (b.id === pinned) - (a.id === pinned) ||
          (sort === 'backed' ? b.backs - a.backs : 0) || b.theory.at - a.theory.at;
      });
      return items;
    }

    // Order is fixed when the list is drawn, so a row does not jump away from the finger that backed it.
    function drawList() {
      var items = ordered();
      list.replaceChildren.apply(list, items.slice(0, shown).map(drawTheory));
      lost().forEach(function (t) {
        var date = new Date(t.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
        list.append(h('li.th-gone', null, 'Your theory from ' + date + ' is not on show. Either several people reported it or the site’s owner took it down.'));
      });
      list.hidden = !list.children.length;
      var left = items.length - shown;
      more.hidden = left <= 0;
      more.textContent = 'Show ' + Math.min(MORE, left) + ' more';
      tail.hidden = left > 0 || total <= items.length;
      tail.textContent = 'These are the ' + items.length + (sort === 'newest' ? ' newest' : ' most backed') + ' of ' + total.toLocaleString('en-GB') + '.';
      sorter.hidden = total <= 3;
      sortBacked.setAttribute('aria-pressed', String(sort === 'backed'));
      sortNewest.setAttribute('aria-pressed', String(sort === 'newest'));
      if (loaded) state.textContent = total || list.children.length ? '' : 'No theories here yet. Yours would be the first.';
    }

    function drawTheory(item) {
      var t = item.theory;
      var mine = mode === 'device' || !!store.read('mine')[t.id];
      var button = backButton(item, ' theory by ' + (t.name || 'someone unnamed'));
      var count = h('span');
      var note = h('p.th-note', { role: 'status' });
      var actions = h('div.th-actions', null, button.node);
      var row = h('li', { tabindex: '-1' });
      item.say = function (text) { note.textContent = text; };
      item.redraw = function () {
        button.redraw();
        count.textContent = mode === 'device' ? deviceLabel() : backers(item.backs);
      };

      var second = mode === 'device'
        ? { label: 'Remove', ask: 'Remove this theory?', yes: 'Yes, remove it', act: remove }
        : { label: 'Report', ask: 'Report this theory?', yes: 'Yes, report it', act: tell };
      var quiet = h('button.th-quiet', { type: 'button', on: { click: ask } }, second.label);
      if (reported[t.id]) actions.append(h('span.th-small', null, 'Reported'));
      else if (mode === 'device' || !mine) actions.append(quiet);

      function ask() {
        note.textContent = '';
        var yes = h('button.th-button', { type: 'button', on: { click: function () { second.act(back); } } }, second.yes);
        var no = h('button.th-quiet', { type: 'button', on: { click: function () { back(); quiet.focus(); } } }, 'No');
        actions.replaceChildren(h('span.th-ask', null, second.ask), yes, no);
        yes.focus();
      }
      function back() { actions.replaceChildren(button.node, quiet); }

      function remove() {
        device.act({ action: 'remove', q: q, theory: t.id });
        top = top.filter(function (x) { return x !== item; });
        total = top.length;
        drawList();
        state.textContent = total ? 'Removed.' : 'Removed. No theories here now.';
      }

      async function tell(undo) {
        actions.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
        var answer = await send({ action: 'report', q: q, theory: t.id });
        if (dead) return;
        undo();
        if (answer.state !== 'ok') { note.textContent = answer.message; quiet.focus(); return; }
        reported[t.id] = true;
        if (answer.body.hidden) {
          row.className = 'th-gone';
          row.replaceChildren('Hidden after several reports. The site’s owner will decide whether it comes back.');
        } else {
          quiet.remove();
          note.textContent = 'Reported. The site’s owner will see it, and a few more reports will hide it.';
        }
        row.focus();
      }

      var meta = h('p.th-meta', null, h('span.th-by', null, t.name || 'Unnamed'));
      if (mine && mode !== 'device') meta.append(h('span', null, 'Yours'));
      var time = when(t.at);
      if (time) meta.append(time);
      meta.append(count);
      row.append(h('p.th-text', null, t.text), meta, actions, note);
      item.redraw();
      return row;
    }

    // Theories this browser posted that the full list no longer has.
    function lost() {
      if (mode === 'device' || !loaded || total > top.length) return [];
      var mine = store.read('mine');
      var here = {};
      top.forEach(function (item) { here[item.id] = true; });
      return Object.keys(mine).filter(function (id) {
        return mine[id].q === q && !here[id] && Date.now() - mine[id].at > CATCH_UP;
      }).map(function (id) { return mine[id]; });
    }

    function showMore() {
      var first = shown;
      shown += MORE;
      drawList();
      if (list.children[first]) list.children[first].focus();
    }

    async function setSort(next) {
      if (sort === next) return;
      var before = sort;
      sort = next;
      shown = FIRST;
      if (next === 'newest' && !newest && total > top.length) {
        sortBacked.setAttribute('aria-pressed', 'false');
        sortNewest.setAttribute('aria-pressed', 'true');
        state.textContent = 'Loading the newest theories.';
        var answer = await call('?q=' + encodeURIComponent(q) + '&sort=new');
        if (dead || sort !== next) return;
        if (answer.state === 'ok') newest = (answer.body.theories || []).filter(usable).map(theoryItem);
        else sort = before;
        drawList();
        if (answer.state !== 'ok') state.textContent = 'The newest theories could not be loaded. Try again in a moment.';
        return;
      }
      drawList();
    }

    /* Loading */

    function useDevice() {
      mode = 'device';
      loaded = true;
      newest = null;
      var here = device.load(q);
      top = here.theories.filter(usable).map(theoryItem);
      total = top.length;
      ideas.forEach(function (item) { item.backs = 0; settle(item); });
      draw();
    }

    function draw() {
      if (dead) return;
      lead.textContent = mode === 'device'
        ? 'Theories are not shared between visitors here yet. Yours stays with you.'
        : 'Theories left by visitors. Nobody has checked them.';
      drawIdeas();
      drawList();
      drawForm();
    }

    function load() {
      retry.hidden = true;
      state.textContent = 'Loading what people think.';
      ready = call('?q=' + encodeURIComponent(q)).then(function (answer) {
        if (dead) return;
        if (answer.state === 'none') return useDevice();
        if (answer.state !== 'ok') {
          state.textContent = 'The theories could not be loaded. You can still write one below.';
          retry.hidden = false;
          return;
        }
        var body = answer.body;
        loaded = true;
        newest = null;
        ideas.forEach(function (item) { item.backs = Number((body.ideas || {})[item.id]) || 0; settle(item); });
        top = (body.theories || []).filter(usable).map(theoryItem);
        total = Math.max(Number(body.total) || 0, top.length);
        // One posted a moment ago may not have reached the shared copy yet.
        var mine = store.read('mine');
        Object.keys(mine).forEach(function (id) {
          var t = mine[id];
          if (t.q !== q || Date.now() - t.at > CATCH_UP || top.some(function (x) { return x.id === id; })) return;
          if (!usable(t)) return;
          top.push(theoryItem(t));
          total += 1;
        });
        draw();
      });
      return ready;
    }

    /* The form */

    var draft = store.read('draft')[q] || {};
    var text = h('textarea', { id: uid + '-text', rows: '5', 'aria-describedby': uid + '-count ' + uid + '-said', on: { input: typed } });
    var name = h('input', { id: uid + '-name', type: 'text', autocomplete: 'nickname', on: { input: typed } });
    // Only a program fills this in. It is out of sight, out of the tab order and hidden from screen readers.
    var trap = h('input', { id: uid + '-website', type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' });
    var counter = h('p.th-small', { id: uid + '-count' });
    var said = h('p.th-said', { id: uid + '-said', role: 'status' });
    var submit = h('button.th-button.th-submit', { type: 'submit' });
    var rules = h('p.th-small');
    var form = h('form.th-form', { novalidate: true, hidden: !(draft.text || draft.name), on: { submit: submitted } },
      h('h3', { id: uid + '-form' }, 'Leave your own theory'),
      h('label', { for: uid + '-text' }, 'Your theory'), text, counter,
      h('label', { for: uid + '-name' }, 'Your name ', h('span', null, '(optional)')), name,
      h('div.th-hidden', { 'aria-hidden': 'true' }, h('label', { for: uid + '-website' }, 'Leave this empty'), trap),
      said, submit, rules);
    form.setAttribute('aria-labelledby', uid + '-form');
    var opener = h('button.th-button.th-submit.th-open', { type: 'button', hidden: !form.hidden, on: { click: function () { form.hidden = false; opener.hidden = true; text.focus(); } } }, 'Leave your own theory');
    text.value = typeof draft.text === 'string' ? draft.text : '';
    name.value = typeof draft.name === 'string' ? draft.name : '';
    var sending = false;

    function typed() {
      store.change('draft', function (d) {
        if (text.value || name.value) d[q] = { text: text.value, name: name.value };
        else delete d[q];
      });
      said.textContent = '';
      said.classList.remove('is-bad');
      text.removeAttribute('aria-invalid');
      name.removeAttribute('aria-invalid');
      drawForm();
    }

    function drawForm() {
      var n = lengthOf(squeeze(text.value));
      counter.textContent = n > MAX ? n + ' of ' + MAX + ' characters. That is ' + (n - MAX) + ' too many.'
        : n < MIN ? 'Between ' + MIN + ' and ' + MAX + ' characters.' : n + ' of ' + MAX + ' characters.';
      counter.classList.toggle('is-bad', n > MAX);
      submit.textContent = sending ? 'Sending' : mode === 'device' ? 'Save my theory' : 'Post my theory';
      submit.setAttribute('aria-disabled', String(sending));
      text.readOnly = name.readOnly = sending;
      rules.textContent = mode === 'device' ? deviceLabel() + '.'
        : 'Plain text, no links. It appears at once and anyone can report it. There are no accounts: a scrambled form of your network address is kept for up to 30 days, so that each person counts once.';
    }

    function complain(message, field) {
      said.textContent = message;
      said.classList.add('is-bad');
      if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
      said.scrollIntoView({ block: 'nearest' });
    }

    async function submitted(event) {
      event.preventDefault();
      if (sending) return;
      var words = squeeze(text.value);
      var by = squeeze(name.value);
      if (lengthOf(words) < MIN) return complain('Write a little more. A theory needs at least ' + MIN + ' characters.', text);
      if (lengthOf(words) > MAX) return complain('That is too long. The most is ' + MAX + ' characters.', text);
      if (lengthOf(by) > NAME_MAX) return complain('That name is too long. The most is ' + NAME_MAX + ' characters.', name);
      sending = true;
      said.textContent = '';
      said.classList.remove('is-bad');
      drawForm();
      await ready;
      var early = MIN_WAIT - (Date.now() - opened);
      if (mode === 'shared' && early > 0) await new Promise(function (done) { setTimeout(done, early); });
      var answer = await send({ action: 'post', q: q, text: words, name: by, waited: Date.now() - opened, website: trap.value });
      sending = false;
      if (answer.state !== 'ok' || !usable(answer.body.theory)) {
        trap.value = '';   // in case the browser filled it in, so that a second try goes through
        if (dead) return;
        drawForm();
        return complain((answer.message || FAILED) + ' Your words are still here.');
      }
      var t = answer.body.theory;
      store.change('draft', function (d) { delete d[q]; });
      if (mode === 'shared') {
        store.change('mine', function (m) { m[t.id] = { q: q, id: t.id, text: t.text, name: t.name, at: t.at, backs: 0 }; });
      }
      if (dead) return;
      text.value = '';
      top = top.filter(function (item) { return item.id !== t.id; });
      var item = theoryItem(t);
      top.push(item);
      if (newest) newest.push(item);
      total += 1;
      pinned = t.id;
      if (!loaded) load(); else drawList();
      drawForm();
      said.textContent = mode === 'device' ? 'Saved on this device. It is first in the list above.' : 'Posted. It is first in the list above.';
    }

    /* Putting it together */

    var root = h('div.th', null,
      h('section', { 'aria-labelledby': uid + '-ideas', hidden: !ideas.length },
        h('h3', { id: uid + '-ideas' }, 'Where would you put your money?'),
        h('p.th-lead', null, 'The leading scientific ideas. Back any you would bet on.'),
        ideaList),
      h('section', { 'aria-labelledby': uid + '-people' },
        h('h3', { id: uid + '-people' }, 'What people think'),
        lead, sorter, state, retry, list, more, tail),
      opener, form);
    el.replaceChildren(root); // the plain list of ideas that was here is for readers without scripts
    draw();
    load();

    return {
      destroy: function () {
        dead = true;
        root.remove();
      }
    };
  }

  /* ---------- the whole map ---------- */

  function popular(el) {
    var dead = false;
    var state = h('p.th-state', { role: 'status' });
    var retry = h('button.th-button', { type: 'button', hidden: true, on: { click: function () { load(); } } }, 'Try again');
    var list = h('ol.th-popular', { role: 'list', hidden: true });
    var root = h('div.th', null, state, retry, list);
    if (el.dataset.tone === 'light') root.classList.add('th-light');
    el.append(root);

    function draw(theories, label) {
      var names = {};
      ((MOTU.data || {}).questions || []).forEach(function (x) { names[x.id] = x.name || x.question; });
      var rows = theories.filter(function (t) { return usable(t) && names[t.q]; }).map(function (t) {
        var meta = h('p.th-meta', null, h('span.th-by', null, t.name || 'Unnamed'), h('span', null, label || backers(Number(t.backs) || 0)));
        return h('li', null,
          h('p.th-on', null, 'On ', h('a', { href: '#' + encodeURIComponent(t.q) }, names[t.q])),
          h('p.th-text', null, t.text), meta);
      });
      list.replaceChildren.apply(list, rows);
      list.hidden = !rows.length;
      return rows.length;
    }

    function load() {
      retry.hidden = true;
      state.textContent = 'Loading theories.';
      call('?popular=1').then(function (answer) {
        if (dead) return;
        if (answer.state === 'none') {
          var all = store.read('device');
          var local = [];
          Object.keys(all).forEach(function (q) {
            ((all[q] || {}).theories || []).forEach(function (t) { local.push(Object.assign({}, t, { q: q })); });
          });
          local.sort(function (a, b) { return b.at - a.at; });
          var n = draw(local, deviceLabel());
          state.textContent = n ? 'Theories are not shared between visitors here yet. These are yours.'
            : 'No theories yet. Open a mystery and leave the first.';
        } else if (answer.state === 'ok') {
          state.textContent = draw(answer.body.theories || []) ? '' : 'No theories yet. Open a mystery and leave the first.';
        } else {
          state.textContent = 'The theories could not be loaded.';
          retry.hidden = false;
        }
      });
    }
    load();

    return { destroy: function () { dead = true; root.remove(); } };
  }

  MOTU.theories = { mount: mount, popular: popular };
})();
