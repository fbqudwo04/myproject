// 직접 학습한 Teachable Machine 이미지 모델 주소
const URL = "https://teachablemachine.withgoogle.com/models/nWU3v2pAa/";
let model;
function el(id) {
  return document.getElementById(id);
}
const board = el('board');
const ctx = board.getContext('2d');
const target = el('drawResult');
const nextButton = document.querySelector('.next');
let activePointer = null;
let strokes = [];
let choice = null;
let locked = false;
let ready = false;
let total = 0;
const scoreKey = 'mungBattlePoints';
try { total = Number(localStorage.getItem(scoreKey)) || 0; } catch {}
function saveTotal(value) {
  total = value;
  for (const node of document.querySelectorAll('.totalNote b')) {
    node.textContent = total + '점';
  }
  try { localStorage.setItem(scoreKey,String(total)); } catch {}
}
saveTotal(total);
el('zero').onclick=function() {
  if (confirm('누적 점수를 0점으로 초기화할까요?')) {
    saveTotal(0);
    el('guide').close();
  }
};

// 그리기 시작하면 목표를 고정하고, 한 그림은 한 번만 채점한다.
function updateRound() {
  const hasInput = strokes.length > 0;
  const done = Boolean(target.dataset.winner);
  const label = choice === 'dog' ? '치와와' : '머핀';
  document.querySelector('.pick strong').textContent =
    hasInput ? '이번 도전 목표' : '자신이 생각하는 대상을 골라주세요';
  for (const btn of document.querySelectorAll('[data-choice]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.choice === choice));
    btn.disabled = hasInput || locked;
  }
  el('judge').disabled = !ready || locked || !choice || !hasInput;
  el('judge').hidden = done;
  nextButton.hidden = !done;
  board.style.pointerEvents = choice && !locked ? 'auto' : 'none';
  el('hint').textContent = choice ? label + ' 그림을 그려보세요' : '먼저 위에서 목표를 선택하세요';
  el('undo').disabled = el('clear').disabled = locked || !hasInput;
  el('width').disabled = locked || !choice;
}

for (const btn of document.querySelectorAll('[data-choice]')) {
  const icon = document.querySelector('.'+btn.dataset.choice+' .fighter').cloneNode(true);
  icon.setAttribute('class','badge');
  btn.prepend(icon);
  btn.addEventListener('click', function() {
    choice = btn.dataset.choice;
    updateRound();
  });
}
nextButton.addEventListener('click', function() {
  choice = null;
  locked = false;
  strokes = [];
  redraw();
  document.querySelector('.pick').scrollIntoView({block:'nearest'});
});

// 모델에서 '쿠키'라는 이름으로 학습한 사진은 머핀이다.
function classNameForGame(name) {
  if (name.trim() === '쿠키') return '머핀';
  return name;
}

function team(name) {
  const label = classNameForGame(name).trim().toLowerCase();
  if (label === '치와와' || label === 'chihuahua') return 'dog';
  if (label === '머핀' || label === 'muffin') return 'muffin';
  return 'other';
}

el('help').onclick = function() { el('guide').showModal(); };

// 그림 판별에 사용할 모델을 불러온다.
async function loadModel() {
  try {
    const modelURL = URL + "model.json";
    const metadataURL = URL + "metadata.json";
    model = await tmImage.load(modelURL, metadataURL);
    const maxPredictions = model.getTotalClasses();
    const labels = model.getClassLabels();
    if (maxPredictions !== 2 || labels.length !== 2 ||
        team(labels[0]) === 'other' || team(labels[1]) === 'other' ||
        team(labels[0]) === team(labels[1])) {
      el('notice').hidden = false;
      el('notice').textContent = '모델 클래스 두 개의 이름을 치와와, 머핀으로 설정해 주세요.';
      el('state').textContent = '클래스 확인 필요';
      return;
    }
    ready = true;
    el('state').textContent = '';
    updateRound();
  } catch (error) {
    console.error(error);
    el('state').textContent = '모델 연결 필요';
    el('notice').hidden = false;
    el('notice').textContent = '인터넷 연결과 script.js의 모델 주소를 확인해 주세요.';
  }
}

// 브라우저 기본 Canvas와 포인터 이벤트로 검은색 그림판을 만든다.
// 획을 좌표 배열로 저장해 되돌릴 수 있게 한다.
function point(e) {
  const box = board.getBoundingClientRect();
  return [(e.clientX-box.left)*board.width/box.width,(e.clientY-box.top)*board.height/box.height];
}
function paint(stroke) {
  ctx.lineWidth = stroke.width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = 'black';
  ctx.beginPath();
  const first = stroke.points[0];
  ctx.moveTo(first[0],first[1]);
  ctx.lineTo(first[0],first[1]);
  for (const p of stroke.points) ctx.lineTo(p[0],p[1]);
  ctx.stroke();
}
function redraw() {
  ctx.clearRect(0,0,board.width,board.height);
  for (const stroke of strokes) paint(stroke);
  el('hint').hidden = strokes.length > 0;
  delete target.dataset.winner;
  el('arena').dataset.winner = '';
  target.textContent = '';
  updateRound();
}
board.onpointerdown = function(e) {
  if (!choice || locked || activePointer !== null || e.button !== 0) return;
  board.setPointerCapture(e.pointerId);
  activePointer = e.pointerId;
  strokes.push({width:Number(el('width').value)*board.width/board.clientWidth,points:[point(e)]});
  redraw();
};
board.onpointermove = function(e) {
  if (locked || e.pointerId !== activePointer) return;
  const s = strokes[strokes.length-1];
  const p = point(e);
  paint({width:s.width,points:[s.points[s.points.length-1],p]});
  s.points.push(p);
};
board.onlostpointercapture = board.onpointerup = board.onpointercancel = function(e) {
  if (e.pointerId === activePointer) activePointer = null;
};
el('width').oninput = function(e) { el('size').value = e.target.value; };
el('undo').onclick = function() { activePointer=null; strokes.pop(); redraw(); };
el('clear').onclick = function() { activePointer=null; strokes=[]; redraw(); };
redraw();

// 그림의 빈 여백을 줄이고, 원본 비율을 유지한 채 흰 정사각형에 넣는다.
function prepare() {
  const square = document.createElement('canvas');
  square.width = square.height = 224;
  const c = square.getContext('2d');
  c.fillStyle = 'white';
  c.fillRect(0,0,224,224);
  let x=board.width, y=board.height, right=0, bottom=0;
  for (const stroke of strokes) {
    const radius = stroke.width/2;
    for (const pt of stroke.points) {
      x = Math.min(x,pt[0]-radius);
      y = Math.min(y,pt[1]-radius);
      right = Math.max(right,pt[0]+radius);
      bottom = Math.max(bottom,pt[1]+radius);
    }
  }
  const w = right-x;
  const h = bottom-y;
  const scale = 186/Math.max(w,h);
  c.drawImage(board,x,y,w,h,(224-w*scale)/2,(224-h*scale)/2,w*scale,h*scale);
  return square;
}

async function judgeRound() {
  if (locked || !choice || !ready || activePointer !== null || strokes.length === 0) return;
  locked = true;
  updateRound();
  target.textContent='판별하고 있어요…';
  try {
    let list=await model.predict(prepare());
    for (const item of list) {
      item.className = classNameForGame(item.className);
    }
    if (list[1].probability > list[0].probability) {
      const temp = list[0];
      list[0] = list[1];
      list[1] = temp;
    }
    const title=document.createElement('h3');
    title.textContent='AI의 선택은 '+list[0].className+'!';
    const winner = team(list[0].className);
    if (winner !== 'other') {
      const icon = document.querySelector('.'+winner+' .fighter').cloneNode(true);
      icon.setAttribute('class','winnerIcon');
      title.prepend(icon);
    }
    target.replaceChildren(title);
    for (const item of list) {
      const percent=item.probability*100;
      const row=document.createElement('div');
      row.className='row';
      row.dataset.team=team(item.className);
      row.innerHTML='<span></span><div class="track"><div></div></div><span></span>';
      row.firstChild.textContent=item.className;
      row.querySelector('.track div').style.width=percent+'%';
      row.lastChild.textContent=percent.toFixed(1)+'%';
      target.append(row);
    }
    const match = winner === choice;
    const selected = match ? list[0] : list[1];
    const feedback = document.createElement('div');
    feedback.className = 'rating';
    feedback.innerHTML = '<div><b></b><small></small></div>';
    feedback.querySelector('b').textContent = match ? '정답!  +1점' : '아쉬워요!  +0점';
    feedback.querySelector('small').textContent = '내 선택은 '+selected.className;
    target.append(feedback);
    const note=document.createElement('small');
    note.className = 'totalNote';
    note.innerHTML = '현재까지 얻은 점수는 <b></b>이에요.';
    target.append(note);
    target.dataset.winner = winner;
    saveTotal(total + (match ? 1 : 0));
    el('arena').dataset.winner = winner;
    updateRound();
    nextButton.scrollIntoView({block:'nearest'});
  } catch (err) {
    locked=false;
    updateRound();
    console.error(err);
    target.textContent='판별에 실패했어요. 다시 시도해주세요.';
  }
}
el('judge').addEventListener('click', judgeRound);
loadModel();
