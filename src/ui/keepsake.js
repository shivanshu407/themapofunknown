// "Keep my loop": the visitor's own drawing as a picture to save or send.
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

function write(g, text, x, y, width, line) {
  let row = '';
  for (const word of text.split(' ')) { if (row && g.measureText(`${row} ${word}`).width > width) { g.fillText(row, x, y); y += line; row = word; } else row = row ? `${row} ${word}` : word; }
  g.fillText(row, x, y); return y + line;
}

export async function keepLoop({ pts, square, sea, button }) {
  const W = 1200, H = 630, cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = cv.getContext('2d');
  await document.fonts.ready;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const s = Math.min(530 / w, 510 / h), at = ([x, y]) => [50 + (530 - w * s) / 2 + (x - x0) * s, (H - h * s) / 2 + (y - y0) * s];
  const path = (list) => { g.beginPath(); list.forEach((p) => g.lineTo(...at(p))); g.closePath(); };
  g.fillStyle = css('--sheet'); g.fillRect(0, 0, W, H); g.lineJoin = 'round';
  // Through the loop you see the sea, as it was behind the sheet.
  const picture = sea(), side = Math.min(picture.width, picture.height);
  g.save(); path(pts); g.clip(); g.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 15, 15, 600, 600); g.restore();
  path(pts); g.strokeStyle = css('--ink'); g.lineWidth = 5; g.stroke();
  path(square); g.strokeStyle = g.fillStyle = css('--magenta-lit'); g.lineWidth = 4; g.stroke(); square.forEach((p) => { g.beginPath(); g.arc(...at(p), 9, 0, 7); g.fill(); });
  g.textBaseline = 'alphabetic'; g.fillStyle = css('--ink'); g.font = `600 56px ${css('--serif')}`;
  let y = write(g, 'I drew this loop. There is a square hiding in it.', 655, 172, 500, 60);
  g.fillStyle = css('--ink-2'); g.font = `400 29px ${css('--serif')}`;
  write(g, 'Every loop a hand can draw has one. For loops that crinkle for ever, nobody has known since 1911.', 655, y + 8, 490, 39);
  g.fillStyle = css('--ink'); g.font = `700 27px ${css('--serif')}`; g.fillText('The Map of the Unknown', 655, 545); g.font = `400 23px ${css('--sans')}`; g.fillText(location.host, 655, 577);
  const blob = await new Promise((done) => cv.toBlob(done, 'image/png')), file = new File([blob], 'my-loop.png', { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* closed the share sheet */ } return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  button.textContent = 'Saved'; setTimeout(() => { button.textContent = 'Keep my loop'; }, 2200);
}
