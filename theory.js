// 理論版簡報。翻頁在最上面，下面每一段對應一頁的現場示範。
const $ = id => document.getElementById(id);
const slides = [...document.querySelectorAll('main > section')];
const skin = document.querySelector('link[rel=stylesheet]');
let current = 1;
document.querySelector('main').append(document.querySelector('nav'));

// data-to 寫的是投影片的 id，data-do 寫的是實作版的頁碼，調整頁序時連結不用重改。
for (const link of document.querySelectorAll('a[data-to]')) {
  link.href = '#' + (slides.indexOf($(link.dataset.to)) + 1);
}
for (const link of document.querySelectorAll('a[data-do]')) link.href = '#do-' + link.dataset.do;

// 動手的路線。實作版放在 iframe 裡，網址 #do-39 代表實作版第 39 頁。
// 每條路線列在該頁的 <ol class="path">，或連結的 data-path，走完就回到理論。
const practice = $('practice');
const PRACTICE_PAGES = 75;
const routes = [];
const more = slides.indexOf($('more').closest('section')) + 1;
for (const list of document.querySelectorAll('.path')) {
  const from = slides.indexOf(list.closest('section')) + 1;
  routes.push({ from, back: from + 1, pages: [...list.children].map(item => item.value), notes: [...list.children].map(item => item.textContent) });
}
for (const link of document.querySelectorAll('[data-path]')) {
  routes.push({ from: more, back: more, pages: link.dataset.path.split(',').map(Number) });
}
for (const slide of document.querySelectorAll('.stop')) {
  const route = routes.find(item => item.from === slides.indexOf(slide) + 1);
  slide.querySelector('[data-start]').href = '#do-' + route.pages[0];
  slide.querySelector('[data-skip]').href = '#' + route.back;
}
const routeOf = page => routes.find(route => route.pages.includes(page)) || { from: more, back: more };
const routeFrom = number => routes.find(route => route.from === number);

const onShow = new Map();
let doing = 0; // 正在看實作版第幾頁，0 是理論
let practiceTitle = '';
function show() {
  const hash = location.hash.slice(1);
  const number = Number(hash.replace('do-', ''));
  const valid = max => Number.isInteger(number) && number > 0 && number <= max;
  doing = hash.startsWith('do-') && valid(PRACTICE_PAGES) ? number : 0;
  current = doing ? routeOf(doing).from : valid(slides.length) ? number : 1;
  slides.forEach((slide, index) => { slide.hidden = doing > 0 || index !== current - 1; });
  practice.hidden = !doing;
  if (doing || slides[current - 1].classList.contains('stop')) openPractice(doing || routeFrom(current).pages[0]);
  $('back').hidden = !doing;
  const pages = routeOf(doing).pages;
  $('page').textContent = !doing ? current + ' / ' + slides.length
    : pages ? pages.indexOf(doing) + 1 + ' / ' + pages.length + '（第 ' + doing + ' 頁）'
    : '實作 ' + doing + ' / ' + PRACTICE_PAGES;
  $('prev').disabled = !step(-1);
  $('next').disabled = !step(1);
  dressDeck(true);
  if (!doing) {
    if (document.activeElement === practice) { practice.blur(); window.focus(); }
    onShow.get(slides[current - 1])?.();
  }
  window.scrollTo(0, 0);
  updateSay();
}
// 只換 iframe 的 #頁碼，畫面不會重新載入，按過的示範也會留著。
function openPractice(page) {
  const url = new URL(practice.dataset.src, location.href);
  url.hash = page;
  practice.contentWindow.location.replace(url.href);
}
// 前後一頁要去哪裡。動手頁的下一頁是路線的第一頁，路線走完回到理論。
function step(by) {
  if (!doing) {
    if (by > 0 && slides[current - 1].classList.contains('stop')) return 'do-' + routeFrom(current).pages[0];
    const to = current + by;
    return to >= 1 && to <= slides.length ? to : '';
  }
  const route = routeOf(doing);
  if (!route.pages) return doing + by >= 1 && doing + by <= PRACTICE_PAGES ? 'do-' + (doing + by) : route.back;
  const at = route.pages.indexOf(doing) + by;
  return at < 0 ? route.from : at >= route.pages.length ? route.back : 'do-' + route.pages[at];
}
function go(to) {
  if (to) location.hash = to;
}
$('prev').onclick = () => go(step(-1));
$('next').onclick = () => go(step(1));
$('back').onclick = () => go(routeOf(doing).back);
window.addEventListener('hashchange', show);

function onKey(event) {
  if ($('jump').open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.matches?.('input, textarea, select') || event.target.isContentEditable) return;
  if (pressKey(event.key)) event.preventDefault();
}
function pressKey(key) {
  if (key.toLowerCase() === 'n') { openSay(); return true; }
  const keys = { ArrowLeft: step(-1), PageUp: step(-1), ArrowRight: step(1), PageDown: step(1), Home: 1, End: slides.length };
  if (!Object.hasOwn(keys, key)) return false;
  go(keys[key]);
  return true;
}
window.addEventListener('keydown', onKey);
// 實作版在 iframe 裡，按鍵、連結和頁面標題由它傳過來。
window.addEventListener('message', event => {
  if (event.source !== practice.contentWindow || !event.data?.amo) return;
  const { key, page, title } = event.data.amo;
  if (title) { practiceTitle = title; updateSay(); }
  if (!doing) return;
  if (key) pressKey(key);
  if (page) go('do-' + page);
});
// 在示範畫面裡點過之後，把鍵盤還給簡報，方向鍵才能繼續翻頁。實作版會自己傳按鍵，不用搶回來。
window.addEventListener('blur', () => setTimeout(() => {
  const active = document.activeElement;
  if (active?.tagName === 'IFRAME' && active !== practice) { active.blur(); window.focus(); }
}, 250));

$('page').onclick = () => {
  $('jump').returnValue = '';
  $('jumpLabel').textContent = doing ? '跳到實作第幾頁' : '跳到第幾頁';
  $('number').max = doing ? PRACTICE_PAGES : slides.length;
  $('number').value = doing || current;
  $('jump').showModal();
  $('number').select();
};
$('jump').onclose = () => { if ($('jump').returnValue === 'go') go((doing ? 'do-' : '') + Number($('number').value)); };
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

// 講稿視窗。講稿寫在每頁的 <aside class="say"> 裡。
let sayWindow;
function openSay() {
  sayWindow = window.open('', 'amoSay', 'width=620,height=720');
  if (!sayWindow) { alert('瀏覽器擋住了講稿視窗，請允許彈出視窗後再按一次。'); return; }
  sayWindow.document.title = '講稿';
  sayWindow.document.body.innerHTML = '<style>body{margin:0;padding:32px;background:#2f2320;color:#f6ead9;font:25px/1.85 "PingFang TC","Microsoft JhengHei",sans-serif}small{color:#cfaf88}h1{font-size:27px;margin:.2em 0 .8em;color:#f1d18c}#n{margin-top:1.6em;color:#cfaf88;font-size:19px}</style><small id="p"></small><h1 id="t"></h1><div id="s"></div><div id="n"></div>';
  sayWindow.onkeydown = onKey;
  updateSay();
}
const titles = slides.map(slide => (slide.querySelector('h1, h2').innerHTML.replace(/<br>/g, ' ')));
function updateSay() {
  if (!sayWindow || sayWindow.closed) return;
  const doc = sayWindow.document;
  const to = step(1);
  let note = slides[current - 1].querySelector('.say').textContent;
  if (doing) {
    const route = routeOf(doing);
    note = route.notes?.[route.pages.indexOf(doing)] || '這頁是回家練習用的，照畫面上的步驟做就好。';
  }
  doc.getElementById('p').textContent = $('page').textContent;
  doc.getElementById('t').textContent = doing ? practiceTitle : titles[current - 1];
  doc.getElementById('s').textContent = note;
  doc.getElementById('n').textContent = Number(to) ? '下一頁　' + titles[to - 1] : to ? '下一頁　實作第 ' + to.slice(3) + ' 頁' : '';
}
// 放到網路上時不顯示講稿按鈕，按 N 一樣能開。
$('sayKey').hidden = location.protocol !== 'file:';
$('sayKey').onclick = openSay;

// 指令旁邊的複製按鈕。本機開啟時若剪貼簿被擋，改成選取文字。
for (const prompt of document.querySelectorAll('blockquote')) {
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = '複製指令';
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(prompt.textContent);
      copy.textContent = '已複製';
    } catch {
      window.getSelection().selectAllChildren(prompt);
      copy.textContent = '已選取，請按 Ctrl 或 ⌘ + C';
    }
    setTimeout(() => { copy.textContent = '複製指令'; }, 2500);
  };
  prompt.after(copy);
}

// 一排按鈕擇一。
function choose(buttons, update) {
  buttons = [...buttons];
  buttons.forEach((button, index) => {
    button.onclick = () => {
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      update(index);
    };
  });
}

// 第 3 頁　四個檔案
{
  const panes = document.querySelectorAll('.files .code');
  choose(document.querySelectorAll('.files button'), index => panes.forEach((pane, i) => { pane.hidden = i !== index; }));
}

// 逐行執行
{
  const lines = document.querySelectorAll('#stepper .code > span');
  const steps = [
    [-1, '還沒開始。', '（空的）', '（空的）'],
    [0, '準備一個格子叫「片數」，先放 0。', '片數 = 0', '（空的）'],
    [1, '重複三次，這是第 1 次。', '片數 = 0', '（空的）'],
    [2, '把片數加 1。', '片數 = 1', '（空的）'],
    [1, '回到上面，這是第 2 次。', '片數 = 1', '（空的）'],
    [2, '再加 1。', '片數 = 2', '（空的）'],
    [1, '回到上面，這是第 3 次。', '片數 = 2', '（空的）'],
    [2, '再加 1。', '片數 = 3', '（空的）'],
    [3, '三次做完了，把結果印出來。', '片數 = 3', '切好 3 片']
  ];
  let step = 0;
  const draw = () => {
    const [line, say, memory, screen] = steps[step];
    lines.forEach((item, index) => item.classList.toggle('on', index === line));
    $('stepSay').textContent = say;
    $('stepMemory').textContent = memory;
    $('stepScreen').textContent = screen;
    $('stepNext').disabled = step === steps.length - 1;
  };
  $('stepNext').onclick = () => { step++; draw(); };
  $('stepReset').onclick = () => { step = 0; draw(); };
}

// 少一個逗號。錯誤訊息由瀏覽器真的讀過這段代碼後產生。
{
  const key = $('commaKey');
  const check = () => {
    const comma = key.getAttribute('aria-pressed') === 'true' ? ',' : '';
    const code = "const settings = {\n  title: '蛋糕連切賽',\n  seconds: 15" + comma + "\n  cta: '認識這款蛋糕'\n};";
    let message = '讀懂了，遊戲可以開始。';
    let bad = false;
    try { new Function(code); } catch (error) { message = error.name + ': ' + error.message; bad = true; }
    $('commaResult').textContent = message;
    $('commaResult').classList.toggle('bad', bad);
    $('commaWhy').textContent = bad ? '它的意思是「我讀到 cta 就看不懂了」。整份設定都不算數，按鈕也沒反應。' : '';
  };
  key.onclick = () => { key.setAttribute('aria-pressed', String(key.getAttribute('aria-pressed') !== 'true')); check(); };
  check();
}

// 0 和 1
{
  const draw = () => {
    const letter = [...$('bitInput').value.trim()][0] || '蛋';
    const bytes = [...new TextEncoder().encode(letter)];
    $('bitOut').replaceChildren(...bytes.map(byte => {
      const row = document.createElement('div');
      for (const bit of byte.toString(2).padStart(8, '0')) {
        const cell = document.createElement('i');
        cell.textContent = bit;
        cell.className = bit === '1' ? 'one' : '';
        row.append(cell);
      }
      return row;
    }));
    $('bitSay').textContent = '「' + letter + '」在電腦裡是 ' + bytes.length * 8 + ' 個 0 和 1。';
  };
  $('bitInput').oninput = draw;
  $('bitInput').onfocus = () => $('bitInput').select();
  draw();
}

// 拆開 .pptx
$('unzipKey').onclick = () => {
  const open = $('unzipCode').hidden;
  $('unzipCode').hidden = !open;
  $('unzipBefore').hidden = open;
  $('unzipKey').textContent = open ? '裝回去' : '拆開這份 .pptx';
};

// 拖標題，看兩邊各記下什麼。畫面當成 1280 × 720，PowerPoint 每一點記成 9525。
{
  const stage = $('dragStage');
  const item = $('dragItem');
  let x = 72, y = 240, grab;
  const draw = () => {
    item.style.left = x / 12.8 + '%';
    item.style.top = y / 7.2 + '%';
    $('dragPpt').textContent = '<a:off x="' + x * 9525 + '"\n       y="' + y * 9525 + '"/>';
    $('dragWeb').textContent = 'left: ' + x + 'px;\ntop: ' + y + 'px;';
  };
  item.onpointerdown = event => {
    item.setPointerCapture(event.pointerId);
    const box = stage.getBoundingClientRect();
    grab = { box, dx: (event.clientX - box.left) / box.width * 1280 - x, dy: (event.clientY - box.top) / box.height * 720 - y };
  };
  item.onpointermove = event => {
    if (!grab) return;
    const { box, dx, dy } = grab;
    const maxX = 1280 * (1 - item.offsetWidth / box.width);
    const maxY = 720 * (1 - item.offsetHeight / box.height);
    x = Math.round(Math.max(0, Math.min(maxX, (event.clientX - box.left) / box.width * 1280 - dx)));
    y = Math.round(Math.max(0, Math.min(maxY, (event.clientY - box.top) / box.height * 720 - dy)));
    draw();
  };
  item.onpointerup = item.onpointercancel = () => { grab = null; };
  draw();
}

// 現場改 HTML。預覽放在獨立的一塊，不受簡報樣式影響。
{
  const view = $('liveView').attachShadow({ mode: 'open' });
  const first = $('liveCode').value;
  const draw = () => {
    view.innerHTML = '<style>:host{all:initial;display:block;overflow:auto;background:#fff}div{padding:14px 20px;font:18px/1.5 serif;color:#000}button{font-size:16px}h1{margin:.3em 0}</style><div>' + $('liveCode').value + '</div>';
  };
  // 投影幕越大，預覽跟著放大。
  new ResizeObserver(() => { $('liveView').style.zoom = Math.max(1, document.querySelector('main').clientWidth / 1280); }).observe(document.querySelector('main'));
  $('liveCode').oninput = draw;
  for (const button of document.querySelectorAll('[data-add]')) {
    button.onclick = () => { $('liveCode').value = $('liveCode').value.trimEnd() + '\n' + button.dataset.add; draw(); };
  }
  $('liveReset').onclick = () => { $('liveCode').value = first; draw(); };
  draw();
}

// 三套衣服
{
  const looks = [
    { background: '#fbf6eb', color: '#732238', button: '#732238', text: '#ffffff', radius: '4px' },
    { background: '#1b1033', color: '#ff5fd2', button: '#2de2e6', text: '#1b1033', radius: '40px' },
    { background: '#ffffff', color: '#111111', button: '#111111', text: '#ffffff', radius: '0px' }
  ];
  const draw = index => {
    const look = looks[index];
    $('styleCode').textContent = 'body {\n  background: ' + look.background + ';\n  color: ' + look.color + ';\n}\nbutton {\n  background: ' + look.button + ';\n  border-radius: ' + look.radius + ';\n}';
    Object.assign($('dress').style, { background: look.background, color: look.color });
    Object.assign($('dress').querySelector('span').style, { background: look.button, color: look.text, borderRadius: look.radius });
  };
  choose(document.querySelectorAll('#styles .options button'), draw);
  draw(0);
}

// 按下去才有反應
{
  let count = 0, timer;
  const lines = document.querySelectorAll('#jsdemo .code > span');
  $('jsCut').onclick = () => {
    $('jsCount').textContent = ++count + ' 片';
    lines.forEach((line, index) => line.classList.toggle('on', index < 3));
    clearTimeout(timer);
    timer = setTimeout(() => lines.forEach(line => line.classList.remove('on')), 450);
  };
}

// 三層：前兩個是把遊戲的樣式或程式拿掉，第三個就是 event 裡的遊戲。
{
  const frame = $('layerFrame');
  const markup = '<header><b>Amo</b> 阿默蛋糕 <small>課堂示範</small></header><main><img src="event/cake.jpg" width="230" alt=""><article><p id="product">荷蘭貴族手工蛋糕</p><h1>蛋糕連切賽</h1><section><h2>15 秒內，你能切下幾片？</h2><p>連點「切一片」或連按空白鍵。每按一次切下一片，片數最多的人贏！</p></section><button>開始挑戰</button></article></main>';
  const page = head => '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">' + head + '<body>' + markup;
  const draw = index => {
    if (index === 2) { frame.removeAttribute('srcdoc'); frame.src = 'event/index.html'; }
    else frame.srcdoc = page(index ? '<link rel="stylesheet" href="event/style.css">' : '');
  };
  const fit = () => { frame.style.transform = 'scale(' + frame.parentElement.clientWidth / 390 + ')'; };
  new ResizeObserver(fit).observe(frame.parentElement);
  choose(document.querySelectorAll('.layerlist button'), draw);
  let ready = false;
  onShow.set($('layers').closest('section'), () => { fit(); if (!ready) { ready = true; draw(0); } });
}

// 脫掉這份簡報的 CSS，翻頁時自動穿回來。
function dressDeck(on) {
  skin.disabled = !on;
  $('nakedKey').textContent = on ? '拿掉這份簡報的 CSS' : '把 CSS 穿回來';
}
$('nakedKey').onclick = () => dressDeck(skin.disabled);

// 改自己螢幕上的網頁
{
  const fields = [...document.querySelectorAll('.fakepage [contenteditable]')];
  const first = fields.map(field => field.textContent);
  const restore = () => fields.forEach((field, index) => { field.textContent = first[index]; });
  $('fakeReload').onclick = restore;
}

// 拉寬度，看活動頁重新排版
{
  const box = $('reflow');
  const frame = box.querySelector('iframe');
  const draw = () => {
    const width = Number($('reflowWidth').value);
    const scale = Math.min(box.clientWidth / 1100, 1.6);
    const height = box.clientHeight / scale;
    Object.assign(frame.style, { width: width + 'px', height: height + 'px', transform: 'scale(' + scale + ') translateX(-50%)' });
    $('reflowOut').textContent = width;
  };
  $('reflowWidth').oninput = draw;
  new ResizeObserver(draw).observe(box);
  onShow.set(box.closest('section'), () => { if (!frame.src) frame.src = 'campaign/index.html'; draw(); });
}

// Python 執行結果，和實際用 Python 3 跑出來的一樣。
{
  const out = $('pyOut');
  $('pyKey').onclick = () => {
    const ran = $('pyKey').textContent === '清掉';
    out.textContent = ran ? '（還沒執行）' : 'C 店 只賣 8 盒，去關心一下\n今天一共 50 盒';
    $('pyKey').textContent = ran ? '執行' : '清掉';
  };
}

// 訂購跑一圈
{
  const stops = document.querySelectorAll('.trip > div');
  const says = ['畫面很單純，後面有好幾個人在忙。', '手機把「我要一盒」打包好。', '訂單走網路，送到公司的主機。',
    '還有庫存嗎？多少錢？在這裡算。', '記下來，之後才查得到。', '結果送回手機，畫面換成「訂購成功」。'];
  let at = 0;
  const draw = () => {
    stops.forEach((stop, index) => stop.classList.toggle('on', at === 0 ? index === 0 : index < at));
    $('orderSay').textContent = says[at];
    $('orderNext').textContent = at === 0 ? '按下「訂購」' : at === stops.length ? '再跑一次' : '下一站';
  };
  $('orderNext').onclick = () => { at = (at + 1) % (stops.length + 1); draw(); };
  draw();
}

// 猜猜看與最後的複習
for (const button of document.querySelectorAll('.quiz button')) {
  button.onclick = () => {
    const open = button.classList.toggle('open');
    button.querySelector('b').textContent = open ? button.dataset.answer : '？';
  };
}

// 接下一個字
for (const button of document.querySelectorAll('#nextword button')) {
  button.onclick = () => {
    const row = button.parentElement;
    row.querySelector('mark').textContent = button.dataset.fill;
    row.querySelector('p').hidden = false;
    button.disabled = true;
  };
}

// 一句話變成畫面
{
  const view = $('chainView');
  const title = view.querySelector('h3'), text = view.querySelector('p'), action = view.querySelector('span');
  const cases = [
    ['「開始挑戰的按鈕，換成酒紅色。」', 'button {\n  background: #732238;\n  color: white;\n}'],
    ['「標題再大一點。」', 'h1 {\n  font-size: 66px;\n}'],
    ['「每一局改成玩 20 秒。」', 'seconds: 20,']
  ];
  const draw = index => {
    $('chainSay').textContent = cases[index][0];
    $('chainCode').textContent = cases[index][1];
    action.style.cssText = index === 0 ? 'background:#732238;color:#fff' : '';
    title.style.fontSize = index === 1 ? '1.7em' : '';
    text.textContent = (index === 2 ? 20 : 15) + ' 秒內，你能切下幾片？';
    text.style.cssText = index === 2 ? 'color:#732238;font-weight:700' : '';
  };
  choose(document.querySelectorAll('#chain .options button'), draw);
  draw(0);
}

// 同一句話，數「你」動手幾次
{
  const columns = [...document.querySelectorAll('#errand ol')];
  const total = columns[0].children.length;
  let step = 0;
  const draw = () => {
    for (const column of columns) {
      const items = [...column.children];
      items.forEach((item, index) => item.classList.toggle('on', index < step));
      const mine = items.slice(0, step).filter(item => item.querySelector('.you')).length;
      column.parentElement.querySelector('output').textContent = '你動手 ' + mine + ' 次';
    }
    $('errandNext').textContent = step === total ? '重來' : '下一步';
    $('errandSay').textContent = step === total ? '你從跑腿的，變成驗收的。' : '';
  };
  $('errandNext').onclick = () => { step = (step + 1) % (total + 1); draw(); };
  draw();
}

// 滑鼠動作換成一行指令。輸出是在練習資料夾裡實際執行的結果。
{
  const cases = [
    ['ls', 'cake.jpg\nindex.html\n品牌說明.md\n業績.py'],
    ['cat 品牌說明.md', '# 商品資料\n\n- 品牌用名為阿默蛋糕。\n⋯⋯'],
    ['cp index.html 備份.html', '（沒有訊息，就是做好了）'],
    ['python3 業績.py', 'C 店 只賣 8 盒，去關心一下\n今天一共 50 盒']
  ];
  const draw = index => {
    $('shellCmd').textContent = '$ ' + cases[index][0];
    $('shellOut').textContent = cases[index][1];
  };
  choose(document.querySelectorAll('#shell .layerlist button'), draw);
  draw(0);
}

// 四格需求串成一段話
{
  const fields = [...document.querySelectorAll('#briefForm input')];
  const lead = ['請', '素材', '注意，', '做完的標準是'];
  const draw = () => {
    $('briefOut').textContent = fields.map((field, index) => {
      const value = field.value.trim().replace(/[。！？，]+$/, '');
      return value ? lead[index] + value + '。' : '';
    }).join('');
  };
  fields.forEach(field => { field.oninput = draw; });
  $('briefForm').onsubmit = event => event.preventDefault();
  draw();
}

show();
