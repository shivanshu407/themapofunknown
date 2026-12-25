(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var NAME = 'motu.admin.key';
  var memory = '';      // used if this browser refuses sessionStorage
  var shown = 0;        // how many of the newest have been asked for

  function key() { try { return sessionStorage.getItem(NAME) || memory; } catch (e) { return memory; } }
  function keep(value) {
    memory = value;
    try { if (value) sessionStorage.setItem(NAME, value); else sessionStorage.removeItem(NAME); } catch (e) { /* memory will do */ }
  }

  function say(text, bad) { $('said').textContent = text; $('said').classList.toggle('bad', !!bad); }

  async function ask(body) {
    var response, answer;
    try {
      response = await fetch('/api/theories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key() },
        body: JSON.stringify(body)
      });
      answer = await response.json();
    } catch (e) {
      throw new Error('The server did not answer. Check your connection, and that the key has only plain letters, digits and signs.');
    }
    if (answer.configured === false) throw new Error('No database is connected yet, so there are no shared theories to look after.');
    if (response.ok) return answer;
    var error = new Error(answer.message || 'That did not work.');
    error.locked = response.status === 401 || response.status === 403;
    throw error;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;   // visitors' words only ever arrive here, as text
    return node;
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  function row(t) {
    var li = el('li');
    var meta = el('p', 'meta');
    var place = el('a', '', t.q);
    place.href = '/#' + encodeURIComponent(t.q);
    meta.append((t.name || 'Unnamed') + ' on ', place, ', ' +
      new Date(t.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) + ', ' + plural(t.backs, 'backer', 'backers') + '. ');
    var flag = [];
    if (t.hidden) flag.push(t.reports > 0 ? 'Hidden by ' + plural(t.reports, 'report', 'reports') + '.' : 'Hidden by you.');
    else if (t.kept) flag.push('You kept this.' + (t.reports ? ' Reported ' + plural(t.reports, 'more time', 'more times') + ' since.' : ''));
    else if (t.reports) flag.push(plural(t.reports, 'report', 'reports') + '.');
    if (flag.length) meta.append(el('span', 'flag', flag.join(' ')));
    var row = el('div', 'row');
    function usual() {
      row.replaceChildren();
      if (t.hidden) row.append(button('Restore', 'restore'));
      else {
        if (t.reports && !t.kept) row.append(button('Keep it', 'restore'));
        row.append(button('Hide', 'hide'));
      }
      var remove = el('button', 'danger', 'Delete');
      remove.type = 'button';
      remove.addEventListener('click', function () {
        var yes = button('Yes, delete for good', 'delete');
        yes.className = 'danger';
        var no = el('button', '', 'No');
        no.type = 'button';
        no.addEventListener('click', function () { usual(); row.lastChild.focus(); });
        row.replaceChildren(el('span', '', 'Delete this theory?'), yes, no);
        yes.focus();
      });
      row.append(remove);
    }
    function button(label, action) {
      var b = el('button', '', label);
      b.type = 'button';
      b.addEventListener('click', async function () {
        row.querySelectorAll('button').forEach(function (x) { x.disabled = true; });
        say('Working.');
        try {
          await ask({ action: action, q: t.q, theory: t.id });
          await open({ hide: 'Hidden.', restore: 'It is on show.', 'delete': 'Deleted.' }[action] + ' Visitors may see the old list for a minute or two.');
        } catch (e) { usual(); say(e.message, true); }
      });
      return b;
    }
    usual();
    li.append(el('p', 'text', t.text), meta, row);
    return li;
  }

  function fill(id, theories, none) {
    $(id).replaceChildren.apply($(id), theories.length ? theories.map(row) : [el('li', 'quiet', none)]);
  }

  async function open(done) {
    say('Loading.');
    try {
      var answer = await ask({ action: 'list' });
      $('door').hidden = true;
      $('desk').hidden = $('lists').hidden = false;
      $('sum').textContent = plural(answer.visible, 'theory', 'theories') + ' on show, ' + (answer.total - answer.visible) + ' hidden.';
      fill('hidden', answer.hidden, 'Nothing is hidden.');
      fill('reported', answer.reported, 'Nothing has been reported.');
      fill('newest', answer.newest, 'No theories yet.');
      shown = 50;
      $('older').hidden = answer.total <= shown;
      say(done || '');
    } catch (e) {
      if (e.locked) { keep(''); $('door').hidden = false; $('desk').hidden = $('lists').hidden = true; }
      say(e.message, true);
    }
  }

  $('door').addEventListener('submit', function (event) {
    event.preventDefault();
    keep($('key').value.trim());
    if (key()) open(); else say('Enter the key first.', true);
  });
  $('make').addEventListener('click', function () {
    var bytes = crypto.getRandomValues(new Uint8Array(24));
    $('fresh').textContent = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    $('made').hidden = false;
  });
  $('again').addEventListener('click', function () { open(); });
  $('leave').addEventListener('click', function () {
    keep('');
    $('key').value = '';
    $('door').hidden = false;
    $('desk').hidden = $('lists').hidden = true;
    say('The key is forgotten.');
    $('key').focus();
  });
  $('older').addEventListener('click', async function () {
    $('older').disabled = true;
    try {
      var answer = await ask({ action: 'list', from: shown });
      answer.newest.forEach(function (t) { $('newest').append(row(t)); });
      shown += 50;
      $('older').hidden = answer.total <= shown;
      say('');
    } catch (e) { say(e.message, true); }
    $('older').disabled = false;
  });
  if (key()) open();
})();
