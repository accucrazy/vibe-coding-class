const slides = [...document.querySelectorAll('section')];
const nav = document.querySelector('nav');
const prev = document.getElementById('prev');
const next = document.getElementById('next');
let current = 0;
// 理論版把這份放在 iframe 裡（網址帶 ?embed）。這時收起翻頁列，翻頁交給外層，
// 帶 data-course 的文字換成課堂動手用的版本。
const embedded = parent !== window && new URLSearchParams(location.search).has('embed');
const tell = data => parent.postMessage({ amo: data }, '*');
if (embedded) {
  document.documentElement.classList.add('embedded');
  for (const item of document.querySelectorAll('[data-course]')) item.textContent = item.dataset.course;
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link) { event.preventDefault(); go(Number(link.hash.slice(1))); }
  });
}
document.querySelector('main').append(nav);

function show() {
  const number = Number(location.hash.slice(1));
  current = Number.isInteger(number) && number > 0 && number <= slides.length ? number : 1;
  slides.forEach((slide, index) => slide.hidden = index !== current - 1);
  document.getElementById('page').textContent = current + ' / ' + slides.length;
  prev.disabled = current === 1;
  next.disabled = current === slides.length;
  window.scrollTo(0, 0);
  if (embedded) tell({ title: slides[current - 1].querySelector('h1, h2').innerText });
}

function go(number) {
  if (embedded) { tell({ page: number }); return; }
  if (number >= 1 && number <= slides.length) location.hash = number;
}

prev.onclick = () => go(current - 1);
next.onclick = () => go(current + 1);
window.addEventListener('hashchange', show);
window.addEventListener('keydown', event => {
  if (jump.open || event.ctrlKey || event.metaKey || event.altKey || event.target.matches?.('input, textarea, select')) return;
  if (embedded) {
    if (/^(Arrow(Left|Right)|Page(Up|Down)|Home|End|n)$/i.test(event.key)) { event.preventDefault(); tell({ key: event.key }); }
    return;
  }
  const keys = { ArrowLeft: current - 1, PageUp: current - 1, ArrowRight: current + 1,
    PageDown: current + 1, Home: 1, End: slides.length };
  if (Object.hasOwn(keys, event.key)) {
    event.preventDefault();
    go(keys[event.key]);
  }
});
// 本機開啟時，部分瀏覽器會限制剪貼簿，改用選取文字。
for (const prompt of document.querySelectorAll('blockquote')) {
  const copy = document.createElement('button');
  copy.textContent = '複製指令';
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(prompt.textContent);
      copy.textContent = '已複製';
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(prompt);
      copy.textContent = '已選取，請按 Ctrl 或 ⌘ + C';
    }
  };
  prompt.after(copy);
}

let verifiedSlices = 0;
document.getElementById('verifyCut').onclick = () => {
  verifiedSlices++;
  document.getElementById('verifyCount').textContent = verifiedSlices + ' 片';
};

let practiceSlices = 0;
const judgment = document.getElementById('judgment');
document.getElementById('early').onclick = () => {
  practiceSlices++;
  judgment.textContent = '還有 0.1 秒，加一片。目前 ' + practiceSlices + ' 片。';
};
document.getElementById('late').onclick = () => {
  judgment.textContent = '時間到，這一刀不計入。仍是 ' + practiceSlices + ' 片。';
};

document.getElementById('promptForm').onsubmit = event => {
  event.preventDefault();
  const read = id => document.getElementById(id).value.trim().replace(/[。！？，]+$/, '');
  const input = [...event.target.querySelectorAll('input')].find(field => !field.value.trim());
  if (input) {
    input.value = '';
    input.reportValidity();
    return;
  }
  const parts = [
    '目前的問題是' + read('problem'),
    '請' + read('change'),
    '請保留' + read('keep'),
    '驗收時，' + read('verify')
  ];
  const draft = document.getElementById('draft');
  draft.nextElementSibling.textContent = '複製指令';
  draft.textContent = parts.join('。') + '。';
  draft.classList.toggle('long', draft.textContent.length > 130);
  go(slides.indexOf(document.getElementById('draft').closest('section')) + 1);
};

const jump = document.getElementById('jump');
const number = document.getElementById('number');
number.max = slides.length;
document.getElementById('page').onclick = () => {
  jump.returnValue = '';
  number.value = current;
  jump.showModal();
  number.select();
};
jump.onclose = () => {
  if (jump.returnValue === 'go') go(Number(number.value));
};

const contextSwitch = document.getElementById('contextSwitch');
contextSwitch.onclick = () => {
  const active = contextSwitch.getAttribute('aria-pressed') === 'true';
  contextSwitch.setAttribute('aria-pressed', String(!active));
  contextSwitch.textContent = active ? '加上玩法條件' : '移除條件';
  document.getElementById('contextAnswer').textContent = active
    ? '只說「切蛋糕比賽」，三種答案都說得通。'
    : '限時 15 秒，每按一次加一片。片數最多的人贏。';
  document.querySelector('.prediction div').classList.toggle('excluded', !active);
};

for (const example of document.querySelectorAll('.tap-example')) {
  let count = 0;
  example.querySelector('button').onclick = () => {
    count++;
    example.querySelector('span').textContent = '已切 ' + count + ' 片';
  };
}

const full = document.getElementById('full');
full.hidden = !document.fullscreenEnabled;
full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
show();

// 每組按鈕只切換投影片中的示意內容。
function compareChoices(group, update) {
  const buttons = document.querySelectorAll('#' + group + ' button');
  buttons.forEach((button, index) => {
    button.onclick = () => {
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      update(index);
    };
  });
}

compareChoices('startChoice', index => {
  document.getElementById('secondsLeft').textContent = index ? '剩 15 秒' : '剩 10 秒';
  document.getElementById('startEffect').textContent = index
    ? '讀規則時還沒計時，按「開始挑戰」後有完整的 15 秒。'
    : '玩家讀規則花了 5 秒，這 5 秒也算在比賽裡。';
});

compareChoices('scoreChoice', refreshed => {
  document.getElementById('scoreResult').textContent = '本頁最高紀錄 ' + (refreshed ? 35 : 60) + ' 片';
  document.getElementById('scoreReason').textContent = refreshed
    ? '重新整理後，第一局的紀錄消失了。這次只記得 35 片。'
    : '同一個分頁還記得第一局，60 片仍是最高分。';
});

for (const group of document.querySelectorAll('.lesson-tabs')) {
  const buttons = group.querySelectorAll('button');
  const panels = group.querySelectorAll('article');
  buttons.forEach((button, index) => {
    button.onclick = () => {
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      panels.forEach((item, i) => item.hidden = i !== index);
    };
  });
}

let liveSlices = 0;
document.getElementById('liveCut').onclick = () => {
  document.getElementById('liveCount').textContent = ++liveSlices + ' 片';
};
let milestoneSlices = 9;
function showMilestone(count) {
  milestoneSlices = count;
  const output = document.getElementById('tenResult');
  output.textContent = count + ' 片　' + (count === 10 ? '完成十片！' : '繼續切');
  output.classList.toggle('success', count === 10);
}
document.getElementById('tenCut').onclick = () => showMilestone(milestoneSlices + 1);
document.getElementById('tenReset').onclick = () => showMilestone(9);

// 離線模擬 GitHub Pages 的更新流程，不讀寫學員檔案。
const uploadSteps = [
  [document.getElementById('uploadHint').textContent, 'Add file → Upload files'],
  ['② 打開電腦裡的 cake-v1，把 15 秒版 settings.js 拖進上傳區。', '模擬拖入 settings.js'],
  ['③ 選好檔案還沒存。填「改回 15 秒」，選存到目前的 main，再按下方按鈕。', 'Commit changes'],
  ['④ GitHub 已存好檔案，Pages 正在更新網站。點 Actions，等最新一筆出現綠色勾勾。', '模擬更新完成 ✓'],
  ['⑤ 網站已更新。同事的分頁還開著舊畫面，請他重新整理原網址。', '重新整理同事的畫面'],
  ['同一個網址已經能玩 15 秒版。沒有重建專案，也不用再傳連結。', '再示範一次']
];
let uploadStep = 0;
const uploadNext = document.getElementById('uploadNext');
uploadNext.onclick = () => {
  uploadStep = (uploadStep + 1) % uploadSteps.length;
  const [hint, label] = uploadSteps[uploadStep];
  document.getElementById('uploadHint').textContent = hint;
  uploadNext.textContent = label;
  const preview = document.getElementById('onlineTime');
  const refreshed = uploadStep === uploadSteps.length - 1;
  preview.textContent = (refreshed ? 15 : 20) + ' 秒內，你能切下幾片？';
  preview.classList.toggle('success', refreshed);
};
