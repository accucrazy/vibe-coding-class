const byId = id => document.getElementById(id);
const { title, product, seconds, link, cta } = settings;
const action = byId('action');
const productLink = byId('productLink');
const cake = byId('cake');
const knife = byId('knife');

document.title = title + '｜阿默蛋糕';
byId('title').textContent = title;
byId('product').textContent = product;
byId('lead').textContent = seconds + ' 秒內，你能切下幾片？';
byId('rules').textContent = '連點「切一片」或連按空白鍵。每按一次切下一片，片數最多的人贏！';
productLink.href = link;
productLink.textContent = cta + ' ↗';

let playing = false;
let deadline = 0;
let slices = 0;
let frame;
let best = 0;

function finish() {
  playing = false;
  cancelAnimationFrame(frame);
  best = Math.max(best, slices);
  byId('play').hidden = true;
  byId('result').hidden = productLink.hidden = false;
  byId('total').textContent = '切下 ' + slices + ' 片';
  byId('summary').textContent = '這局 ' + seconds + ' 秒　｜　本頁最高紀錄 ' + best + ' 片';
  action.textContent = '再玩一次';
  // 讓最後幾下連點結束後再開放重玩。
  action.disabled = true;
  setTimeout(() => { action.disabled = false; }, 850);
}

function update() {
  const remaining = deadline - performance.now();
  if (remaining <= 0) {
    finish();
    return;
  }
  byId('time').textContent = (Math.ceil(remaining / 100) / 10).toFixed(1);
  byId('progress').value = remaining / (seconds * 1000);
  frame = requestAnimationFrame(update);
}

function start() {
  slices = 0;
  byId('count').textContent = '0';
  byId('intro').hidden = byId('result').hidden = productLink.hidden = true;
  byId('play').hidden = false;
  action.textContent = '切一片';
  playing = true;
  deadline = performance.now() + seconds * 1000;
  update();
}

function cut() {
  if (performance.now() >= deadline) {
    finish();
    return;
  }
  slices++;
  byId('count').textContent = slices;
  const piece = document.createElement('i');
  cake.append(piece);
  const motion = piece.animate([
    { transform: 'translateX(0)' },
    { transform: 'translate(-230%, 16px) rotate(-12deg)', opacity: 0 }
  ], 300);
  motion.onfinish = () => piece.remove();
  knife.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(32px)' },
    { transform: 'translateY(0)' }], 135);
}

action.addEventListener('click', () => playing ? cut() : start());
document.addEventListener('keydown', event => {
  if (!['Space', 'Enter'].includes(event.code) || event.target === productLink) return;
  event.preventDefault();
  if (!event.repeat) action.click();
});
