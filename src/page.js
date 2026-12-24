// A mystery on its own page. Everything is readable without this; it adds the experiment and the theories.
import './styles/fonts.css';
import './styles/base.css';
import './styles/entry.css';
import './styles/page.css';
import './legacy/experiments.css';
import './legacy/theories.css';
import './legacy/theories-widget.js';

const data = document.getElementById('entry-data');
if (data) {
  const q = JSON.parse(data.textContent);
  window.MOTU.theories.mount(document.querySelector('[data-theories]'), q);
  const hands = document.querySelector('[data-experiment]');
  if (hands) import('./legacy/experiments.js').then(() => window.MOTU.experiments[q.id].mount(hands));
}
