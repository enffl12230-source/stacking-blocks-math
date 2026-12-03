'use strict';
const $ = selector => document.querySelector(selector);
const size = 4, maxLayers = 3;
const emptyBoard = () => Array.from({length:size*size}, () => []);
const lessons = {
  practice:{title:'토끼의 당근 계단', instruction:'깃발 나무 한 개가 놓여 있어요. 토끼의 말을 읽고 나무를 쌓아 봐요.', reflect:'마지막에는 토끼에게 어느 쪽으로 뛸지 알려 줘요.'},
  copy:{title:'보고 따라 쌓기', instruction:'예시와 똑같이 쌓고 ‘두 모양 비교하기’를 눌러요. 모양마다 처음 맞히면 1크레딧을 받아요.'},
  quiz:{title:'별빛 보물찾기', instruction:'단서대로 쌓고 판을 돌려 살펴봐요. 새 모양을 힌트 없이 맞히면 1크레딧을 받아요.', reflect:'힌트를 쓴 문제에서도 별은 모을 수 있어요.'},
  art:{title:'축제 장난감 가게', instruction:'‘쌓기’를 고르고 빈 곳을 톡 눌러요. 윗면을 누르면 위에, 옆면을 누르면 그 옆에 붙어요. 꾹 누른 채 끌면 옮겨요.', reflect:'블록의 위치를 넣어 친구에게 내 장난감을 소개해요.'}
};
const state = Object.fromEntries(Object.keys(lessons).map(key => [key,{
  mode:'add', stacks:emptyBoard(), history:[], message:''
}]));
let active = 'home', questionIndex = 0, solved = false;
function currentState() { return state[active]; }
function tell(message) {
  currentState().message = message;
  $('#feedback').textContent = message;
}
function saveUndo() {
  const s = currentState();
  const items = active === 'art' ? {blocks:artBlocks,style:artStyle} : s.stacks;
  s.history.push(JSON.stringify(items));
  if (s.history.length > 80) s.history.shift();
}
function positionName(index) {
  return ['맨 뒷줄','뒤에서 두 번째 줄','앞에서 두 번째 줄','맨 앞줄'][Math.floor(index/size)]+' '+
    ['왼쪽 끝','왼쪽에서 두 번째 칸','오른쪽에서 두 번째 칸','오른쪽 끝'][index%size];
}
function flaggedCell(){
  if(active==='practice')return rabbitPath()[0];
  if(active==='quiz')return questions[questionIndex].start;
  return -1;
}
function changeStack(index, fromKeyboard = false) {
  if (active==='quiz' && !questStarted) return;
  if (solved && active === 'quiz') { tell('맞았어요! 다음 활동 버튼을 눌러 보세요.'); return; }
  const s = currentState(), stack = s.stacks[index];
  if (s.mode === 'add' && stack.length === maxLayers) { tell('이 칸은 벌써 세 층이에요. 다른 칸에 쌓아 보세요.'); return; }
  if (s.mode === 'remove' && !stack.length) { tell('여기는 빈 칸이에요. 블록이 있는 칸을 눌러 보세요.'); return; }
  if(active==='practice' && s.mode==='remove' && index===flaggedCell() && stack.length===1){
    tell('깃발 나무는 시작 자리예요. 그 위나 옆에 놓은 나무를 빼 봐요.');return;
  }
  if(active==='practice') resetRabbitAnswer();
  if (active==='quiz') questHintCell=null;
  if (active==='copy') modelMatched=false;
  saveUndo();
  if (s.mode === 'add') stack.push('wood');
  else stack.pop();
  if(active==='quiz' || active==='practice'){
    const start=flaggedCell();
    const dir=rabbitMoves.find(([dx,dy])=>start%size+dx===index%size && Math.floor(start/size)+dy===Math.floor(index/size));
    const place=index===start ? '깃발 칸' : dir ? '깃발 바로 '+dir[2]+' 칸' : '이 칸';
    tell(stack.length ? place+'에 나무가 '+['','한','두','세'][stack.length]+' 개 있어요.' : place+'이 비었어요.');
  } else tell(positionName(index)+'에 남은 블록은 '+stack.length+'개예요.');
  updateBoard();
  if (fromKeyboard) artBoard.querySelector('[data-cell="'+index+'"][tabindex="0"]').focus();
}
function cellGroup(index, keyboard) {
  const group = svgNode('g',{ 'data-cell':index });
  if (active==='quiz' && index===questHintCell) group.classList.add('quest-hint-cell');
  if (keyboard) {
    group.setAttribute('role','button');
    group.setAttribute('tabindex','0');
    const flag=index===flaggedCell() ? '깃발 칸, ' : '';
    group.setAttribute('aria-label',flag+positionName(index)+', '+currentState().stacks[index].length+'층');
  } else group.setAttribute('aria-hidden','true');
  return group;
}
function boardLabel(x,y,value) {
  const text = svgNode('text',{x,y,'text-anchor':'middle','font-size':16});
  text.textContent = value; return text;
}
artBoard.addEventListener('click', event => {
  const cell = event.target.closest('[data-cell]');
  if (cell && active !== 'art' && event.detail === 0) changeStack(Number(cell.dataset.cell));
});
artBoard.addEventListener('keydown', event => {
  const cell = event.target.closest('[data-cell]');
  if (!cell || !['Enter',' '].includes(event.key)) return;
  event.preventDefault();
  changeStack(Number(cell.dataset.cell),true);
});
function updateBoard() {
  const s = currentState(), art = active === 'art';
  const count = art ? artBlocks.length : s.stacks.reduce((sum,stack) => sum+stack.length,0);
  if (art && !artSpinning) drawArt();
  else drawBlockBoard();
  let countLabel='블록 '+count+'개';
  if (art && count) countLabel+=' · 가장 높은 탑 '+artBlocks.reduce((h,b)=>Math.max(h,b.level+1),0)+'층';
  $('#count').textContent=countLabel;
  $('#undo').disabled = !s.history.length;
  $('#clear').textContent=active==='practice'?'내가 놓은 나무 비우기':'모두 비우기';
  $('#clear').disabled = active==='practice' ? count===1 : count===0 && !(art && (artStyle.bubble || artStyle.background!=='plain'));
  $('#orientation').textContent = art ? (artSpinning ? '작품을 끌어 돌려요. 다 보았으면 ‘다시 꾸미기’를 눌러요.' : toolInstruction()) :
    (active==='quiz' ? '칸을 톡 누르면 쌓이고, 판을 끌면 돌아가요. ‘내 앞’이 맨 앞줄이에요.' : '끌어서 돌리거나 네 방향 버튼을 눌러요.');
  if(art && !artSpinning)artBoard.setAttribute('aria-label','작업판. 방향키로 자리를 고르고 엔터로 선택해요. '+toolInstruction());
  updateViewControls();
  for (const button of $('#modes').children) button.setAttribute('aria-pressed',button.dataset.mode === s.mode);
  renderMission();
}
function showQuestion() {
  $('#next').hidden = !solved;
  $('#check').hidden = solved;
  $('#hint').hidden = solved;
  $('#hint').textContent=usedQuestHint?'힌트 다시 보기 · 0크레딧':'힌트 보기 · 이 문제 0크레딧';
  const final = questionIndex === questions.length-1;
  $('#next').textContent = final ? (chestOpened ? '다시 탐험하기' : '별 담고 상자 열기') : '별 담고 다음 섬으로';
  renderMission();
}
function reopenQuestion() {
  if(active==='practice')resetRabbitAnswer();
  if (active==='copy')modelMatched=false;
  if (active !== 'quiz') return;
  solved = false; questHintCell=null; chestOpened=false;showQuestion();
}
function clueHeights() {
  const target=Array(size*size).fill(0);
  for (const [index,height] of questions[questionIndex].answer) target[index]=height;
  return target;
}
$('#check').addEventListener('click',() => {
  if (active!=='quiz' || !questStarted || solved) return;
  const target=clueHeights();
  const mismatched = state.quiz.stacks.findIndex((stack,i) => stack.length !== target[i]);
  solved = mismatched < 0;
  if (solved) {
    const earned = !usedQuestHint && claimPuzzleCredit(questions[questionIndex].key);
    const prize = usedQuestHint?'힌트와 함께 별을 찾았어요. 이번 문제는 0크레딧이에요. ':earned?'별빛 크레딧 1개를 받았어요! ':'이미 크레딧을 받은 모양이에요. ';
    questHintCell=null;
    tell(prize+'별을 상자에 담아 주세요.');
    questChime('found');
  } else {
    questHintCell=null;
    const wrongPlace=state.quiz.stacks.some((stack,i)=>stack.length && !target[i]);
    const missing=state.quiz.stacks.some((stack,i)=>!stack.length && target[i]);
    tell(wrongPlace ? '다른 칸에 놓인 나무가 있어요. 깃발을 보고 자리를 다시 찾아봐요.' :
      missing ? '아직 나무를 놓을 칸이 있어요. 단서를 한 줄씩 살펴봐요.' : '자리는 맞았어요! 각 칸의 나무를 다시 세어 봐요.');
  }
  revealQuizCell();showQuestion();
  if (solved) $('#next').focus({preventScroll:true});
});
function revealQuizCell() {
  // An empty floor cell is edge-on in a side view. Show the marked tile from above.
  if (questHintCell!==null && questHintCell>=0 && Math.sin(camera.pitch)<.3) setBoardCamera('top');
  else drawBlockBoard();
}
$('#hint').addEventListener('click', () => {
  if (active!=='quiz' || solved || !questStarted) return;
  const target=clueHeights();
  const stacks=state.quiz.stacks;
  const next=questions[questionIndex].answer.find(([i,h])=>stacks[i].length!==h);
  questHintCell=next ? next[0] : stacks.findIndex((stack,i)=>stack.length!==target[i]);
  usedQuestHint=true;showQuestion();
  if(questHintCell<0)tell('단서와 꼭 맞아요. 별 찾기를 눌러요!');
  else if(stacks[questHintCell].length>target[questHintCell])tell('‘빼기’를 고르고 빛나는 칸에서 나무 한 개를 빼 봐요.');
  else tell('‘쌓기’를 고르고 빛나는 칸에 나무 한 개를 놓아 봐요.');
  revealQuizCell();
});
$('#next').addEventListener('click', () => {
  if (!solved || active!=='quiz' || !questStarted) return;
  if (!chestOpened) flyQuestStar();
  if (questionIndex === questions.length-1 && !chestOpened) {
    chestOpened=true;questChime('win');showQuestion();showReward('quiz');
    return;
  }
  if(chestOpened)resetQuest(true);
  else {
    questionIndex++;solved=false;usedQuestHint=false;questHintCell=null;
    resetQuestBoard();
  }
  showQuestion();tell('토끼와 함께 새 단서를 읽어 봐요.');updateBoard();
  focusQuestMap();
});
$('#modes').addEventListener('click',event => {
  if (!event.target.dataset.mode) return;
  if(active==='art'){
    cancelDrag();
    if(artTool==='paint' || artTool==='size')equipTool(null);
    if(artSpinning)setArtSpinning(false);
  }
  currentState().mode = event.target.dataset.mode;
  if(active==='art')tell(toolInstruction());
  else tell(currentState().mode === 'add' ? '칸을 누르면 한 개씩 쌓여요.' : '칸을 누르면 맨 위 블록이 빠져요.');
  updateBoard();
});
$('#clear').addEventListener('click',() => {
  if (active==='art') cancelDrag();
  saveUndo();
  if (active === 'art') {artBlocks.length=0;artStyle={...defaultArtStyle};refreshShop();}
  else currentState().stacks = active==='practice' ? rabbitBoard() : emptyBoard();
  reopenQuestion(); tell(active==='practice'?'깃발 나무만 남겼어요.':'모두 비웠어요. 되돌리면 다시 볼 수 있어요.'); updateBoard();
});
$('#undo').addEventListener('click',() => {
  const s = currentState();
  if (!s.history.length) return;
  if (active==='art') cancelDrag();
  const previous = JSON.parse(s.history.pop());
  if (active === 'art') {
    artBlocks.splice(0,artBlocks.length,...(previous.blocks || previous));
    artStyle={...defaultArtStyle,...previous.style};refreshShop();
  }
  else s.stacks = previous;
  reopenQuestion(); tell('한 번 되돌렸어요.'); updateBoard();
});
function route(moveFocus) {
  endConceptDrag();endOrbit();
  if ($('#reward').open) $('#reward').close();
  cancelDrag();
  artSpinning=false;
  const previousRoute=active;
  const name = location.hash.slice(1) || 'concepts';
  const concepts = name==='concepts';
  active = concepts || Object.hasOwn(lessons,name) ? name : 'home';
  const home = active === 'home';
  $('#quest-game').hidden=active!=='quiz';
  $('#workshop').dataset.activity=active;
  $('#workshop').dataset.quest=active==='quiz' ? (questStarted ? 'play' : 'intro') : '';
  $('#home').hidden = !home; $('#workshop').hidden = home || concepts; $('#concepts').hidden=!concepts;
  $('#play-tab').setAttribute('aria-current',concepts ? 'false' : 'page');
  $('#concept-tab').setAttribute('aria-current',concepts ? 'page' : 'false');
  document.title = home ? '쌓기나무 놀이터' : (concepts ? '쌓기나무 개념' : lessons[active].title)+' · 쌓기나무 놀이터';
  if (concepts) renderConcept();
  if (!home && !concepts) {
    if(active==='practice' && (!rabbitSet.length || previousRoute==='home')) {
      newRabbitSet();
      Object.assign(boardCameras.practice,cameraPresets.home,{preset:'home'});
    }
    if(active==='quiz' && (!questions.length || previousRoute==='home'))resetQuest(false);
    if(active==='copy' && (!models.length || previousRoute==='home'))newCopySet();
    camera = boardCameras[active];
    const art = active === 'art', quiz = active === 'quiz';
    $('#activity-title').textContent = lessons[active].title;
    $('#instruction').textContent = lessons[active].instruction;
    $('#reflect').textContent = lessons[active].reflect ?? '';
    $('.talk-entry').hidden = !lessons[active].reflect;
    $('#board-title').textContent = art ? '내 작품' : quiz ? '탐험 쌓기판' : active==='copy'?'내가 쌓는 모양':'쌓기판';
    $('#quiz-actions').hidden = !quiz;
    $('#mission-icon').replaceChildren(festivalIcon(active));
    $('#wood-supply').hidden=!art;
    $('#model-preview').hidden=active!=='copy';
    $('#art-shop').hidden = !art;
    $('#art-spin').hidden = !art;
    $('#quiz-wallet').hidden = !quiz;
    refreshShop();
    artBoard.classList.toggle('art-board',art);
    if (art) {
      artBoard.setAttribute('tabindex','0');
      artBoard.setAttribute('aria-label','작업판. 방향키로 위치를 고르고 엔터로 나무를 붙여요.');
    } else { artBoard.removeAttribute('tabindex'); artBoard.removeAttribute('aria-label'); }
    if (quiz) showQuestion();
    $('#feedback').textContent = currentState().message;
    updateBoard();
  }
  if (moveFocus) {
    $(home ? '#home-title' : concepts ? '#concept-title' : '#activity-title').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
}
const supply=$('#wood-supply');
supply.prepend(icon(['wood']));
supply.addEventListener('pointerdown',e=>{
  if(active!=='art' || !e.isPrimary || e.button!==0)return;
  if(artTool==='paint' || artTool==='size')equipTool(null);
  if(artSpinning)setArtSpinning(false);
  state.art.mode='add';updateBoard();beginDrag(e,'wood');
});
supply.addEventListener('click',()=>{
  if(artTool==='paint' || artTool==='size')equipTool(null);
  if(artSpinning)setArtSpinning(false);
  state.art.mode='add';tell('빈 곳이나 나무의 면을 눌러 붙여요.');updateBoard();
});
window.addEventListener('hashchange',() => route(true));
route(false);
