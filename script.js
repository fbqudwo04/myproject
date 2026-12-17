// 직접 학습한 Teachable Machine 이미지 모델 주소
const URL = "https://teachablemachine.withgoogle.com/models/nWU3v2pAa/";
let model;
function el(id) {
  return document.getElementById(id);
}
const board = el('board');
const ctx = board.getContext('2d');
const photo = el('preview');
let photoURL, activePointer = null;
let strokes = [];
const versions = {photoResult:0,drawResult:0};


// 각 탭의 입력과 판별 결과를 따로 유지한다.
const tabs = [el('photoTab'),el('drawTab')];
const panels = [el('photoPanel'),el('drawPanel')];
const results = [el('photoResult'),el('drawResult')];
// 두 탭의 목표와 제출 상태는 따로 관리하고 점수는 공유한다.
const choices = [null,null];
const locked = [false,false];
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

function updateRound(i) {
  const panel=panels[i];
  const picked=Boolean(choices[i]);
  const hasInput=i ? strokes.length>0 : Boolean(photoURL);
  const done=Boolean(results[i].dataset.winner);
  const busy=locked[i];
  const label=choices[i]==='dog' ? '치와와' : '머핀';
  panel.querySelector('.pick strong').textContent = hasInput ? '이번 도전 목표' : '도전할 대상을 골라주세요';
  for(const btn of panel.querySelectorAll('[data-choice]')) {
    btn.setAttribute('aria-pressed',String(btn.dataset.choice===choices[i]));
    btn.disabled=hasInput || busy;
  }
  const action=el(i ? 'judge':'classify');
  action.disabled = !ready || busy || !picked || !hasInput || (!i && photo.hidden);
  action.hidden=done;
  panel.querySelector('.next').hidden=!done;
  if (i===0) {
    el('drop').disabled=!picked || busy;
    el('placeholder').querySelector('strong').textContent=picked ? label+' 사진을 선택하거나 여기에 놓아주세요' : '먼저 위에서 목표를 선택하세요';
    el('choose').disabled=el('reset').disabled=busy;
  } else {
    board.style.pointerEvents=picked && !busy ? 'auto' : 'none';
    el('hint').textContent=picked ? label+' 그림을 그려보세요' : '먼저 위에서 목표를 선택하세요';
    el('undo').disabled=el('clear').disabled=busy || !hasInput;
    el('width').disabled=busy || !picked;
  }
}
for (let i = 0; i < 2; i++) {
  const panel = panels[i];
  for (const btn of panel.querySelectorAll('[data-choice]')) {
    const icon = document.querySelector('.'+btn.dataset.choice+' .fighter').cloneNode(true);
    icon.setAttribute('class','badge');
    btn.prepend(icon);
    btn.addEventListener('click', function() {
      choices[i] = btn.dataset.choice;
      updateRound(i);
    });
  }
  panel.querySelector('.next').addEventListener('click', function() {
    choices[i] = null;
    locked[i] = false;
    if (i === 0) clearPhoto();
    else {
      strokes = [];
      redraw();
    }
    panel.querySelector('.pick').scrollIntoView({block:'nearest'});
  });
  updateRound(i);
}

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

function showWinner() {
  el('arena').dataset.winner = '';
  for (let i = 0; i < 2; i++) {
    if (!panels[i].hidden) el('arena').dataset.winner = results[i].dataset.winner || '';
  }
}

function switchTab(index) {
  for (let i = 0; i < tabs.length; i++) {
    tabs[i].setAttribute('aria-selected',String(i === index));
    tabs[i].tabIndex = i === index ? 0 : -1;
    panels[i].hidden = i !== index;
  }
  showWinner();
}
for (let i = 0; i < tabs.length; i++) {
  tabs[i].addEventListener('click', function() { switchTab(i); });
  tabs[i].addEventListener('keydown', function(event) {
    let next = i;
    if (event.key === 'ArrowRight') next = 1 - i;
    if (event.key === 'ArrowLeft') next = 1 - i;
    if (next !== i) {
      event.preventDefault();
      switchTab(next);
      tabs[next].focus();
    }
  });
}
switchTab(0);
el('help').onclick = function() { el('guide').showModal(); };

function resetResult(id) {
  delete el(id).dataset.winner;
  showWinner();
  el(id).replaceChildren();
  versions[id]++;
  updateRound(id==='drawResult' ? 1 : 0);
}

// Teachable Machine 예제의 모델 로딩 부분을 두 탭에서 공유한다.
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
    updateRound(0);
    updateRound(1);
  } catch (error) {
    console.error(error);
    el('state').textContent = '모델 연결 필요';
    el('notice').hidden = false;
    el('notice').textContent = '인터넷 연결과 script.js의 모델 주소를 확인해 주세요.';
  }
}

// 사진 선택과 드래그 앤 드롭
function clearPhoto() {
  if (photoURL) window.URL.revokeObjectURL(photoURL);
  photoURL = null;
  photo.hidden = true;
  el('tools').hidden = true;
  photo.removeAttribute('src');
  el('placeholder').hidden = false;
  el('file').value = '';
  resetResult('photoResult');
}
async function openPhoto(file) {
  if (!file || !choices[0] || locked[0]) return;
  clearPhoto();
  const url = window.URL.createObjectURL(file);
  photoURL = url;
  photo.src = url;
  try {
    await photo.decode();
    if (photoURL !== url) return;
    photo.hidden = false;
    el('tools').hidden = false;
    el('placeholder').hidden = true;
    resetResult('photoResult');
  } catch {
    if (photoURL !== url) return;
    clearPhoto();
    el('photoResult').textContent = '이미지를 열 수 없어요. 다른 사진을 선택하세요.';
  }
}
function selectFile() { el('file').click(); }
el('choose').addEventListener('click',selectFile);
el('drop').addEventListener('click',selectFile);
el('file').addEventListener('change',function(e) { openPhoto(e.target.files[0]); });
el('reset').addEventListener('click',clearPhoto);
el('drop').ondragover = function(e) {
  e.preventDefault();
  el('drop').classList.add('over');
};
el('drop').ondragleave = function() { el('drop').classList.remove('over'); };
el('drop').ondrop = function(e) {
  e.preventDefault();
  el('drop').classList.remove('over');
  openPhoto(e.dataTransfer.files[0]);
};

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
  el('undo').disabled = el('clear').disabled = !strokes.length;
  resetResult('drawResult');
}
board.onpointerdown = function(e) {
  if (!choices[1] || locked[1] || activePointer !== null || e.button !== 0) return;
  board.setPointerCapture(e.pointerId);
  activePointer = e.pointerId;
  strokes.push({width:Number(el('width').value)*board.width/board.clientWidth,points:[point(e)]});
  redraw();
};
board.onpointermove = function(e) {
  if (locked[1] || e.pointerId !== activePointer) return;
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
function prepare(drawing) {
  const square = document.createElement('canvas');
  square.width = square.height = 224;
  const c = square.getContext('2d');
  c.fillStyle = 'white';
  c.fillRect(0,0,224,224);
  let x=0,y=0,w=photo.naturalWidth,h=photo.naturalHeight;
  if (drawing) {
    let right=0,bottom=0;
    x=board.width; y=board.height;
    for (const s of strokes) {
      for (const pt of s.points) {
        const px = pt[0];
        const py = pt[1];
        x=Math.min(x,px-s.width/2); y=Math.min(y,py-s.width/2);
        right=Math.max(right,px+s.width/2); bottom=Math.max(bottom,py+s.width/2);
      }
    }
    w=right-x; h=bottom-y;
  }
  const scale = (drawing ? 186 : 224)/Math.max(w,h);
  c.drawImage(drawing ? board : photo,x,y,w,h,(224-w*scale)/2,(224-h*scale)/2,w*scale,h*scale);
  return square;
}

// 사진과 그림은 버튼을 누른 순간에 한 번만 채점한다.
async function judgeRound(drawing) {
  const index = drawing ? 1 : 0;
  if (locked[index] || !choices[index] || !ready || (drawing && activePointer!==null)) return;
  const target = el(drawing ? 'drawResult' : 'photoResult');
  if (drawing && !strokes.length) return target.textContent='먼저 그림을 그려주세요.';
  if (!drawing && photo.hidden) return target.textContent='먼저 사진을 선택하세요.';
  locked[index]=true;
  updateRound(index);
  const token=++versions[target.id];
  target.textContent='판별하고 있어요…';
  try {
    let list=await model.predict(prepare(drawing));
    if (token!==versions[target.id]) return;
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
    const match = winner === choices[index];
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
    showWinner();
    updateRound(index);
    if (!panels[index].hidden) panels[index].querySelector('.next').scrollIntoView({block:'nearest'});
  } catch (err) {
    locked[index]=false;
    updateRound(index);
    console.error(err);
    target.textContent='판별에 실패했어요. 다시 시도해주세요.';
  }
}
el('classify').addEventListener('click',function() { judgeRound(false); });
el('judge').addEventListener('click',function() { judgeRound(true); });
loadModel();
