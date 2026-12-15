const select = (id) => document.getElementById(id);
const canvas = document.querySelector('canvas'),
  ctx = canvas.getContext('2d');
const player = Motion.track();
let state = player.sample(),
  mirror = true,
  last = null,
  speed = 1,
  paused = false,
  pointer = null;
const labels = {
  stand: '站立',
  sleep: '小憩',
  bend: '屈膝',
  kneel: '压低重心',
  fold: '收后腿',
  tuck: '尾巴落地',
  rest: '伏下',
  sink: '合眼',
  lift: '抬头',
  push: '起身',
  reach: '伸前爪',
  bow: '伸懒腰',
  brace: '撑起',
  arch: '弓背',
};
function text(el, value) {
  if (el.textContent !== value) el.textContent = value;
}
function display() {
  Cat.draw(ctx, state, mirror);
  const sleep = state.phase === 'sleep',
    stand = state.phase === 'stand',
    moving = !stand && !sleep;
  const msg =
    state.label ||
    (Math.max(Math.abs(state.ear), Math.abs(state.far)) > 0.05 ? '动耳朵' : labels[state.name]);
  text(document.querySelector('output'), msg);
  text(
    select('hint'),
    sleep
      ? '点一下偷看，再点一下起身'
      : stand
        ? '摸摸头，或轻点耳尖'
        : state.phase === 'down'
          ? '慢慢放松，准备入睡'
          : '前爪撑地，慢慢站稳'
  );
  text(
    select('primary'),
    sleep ? '起身' : state.phase === 'down' ? '正在趴下' : moving ? '动作中' : '趴下睡觉'
  );
  select('primary').disabled = select('stretch').disabled = moving;
  select('ear').disabled = !stand;
  select('auto').setAttribute('aria-pressed', player.automatic);
  select('slow').setAttribute('aria-pressed', speed === 0.5);
  text(select('pause'), paused ? '继续' : '暂停');
  canvas.dataset.phase = state.phase;
  canvas.dataset.pose = state.name;
  canvas.dataset.eye = state.eye || '';
}
function command(cmd) {
  if (cmd !== 'auto') paused = false;
  player.act(cmd);
  state = player.sample();
  display();
}
function animate(t) {
  if (last === null) last = t;
  if (!paused) {
    state = player.tick(Math.min(t - last, 65) * speed);
    display();
  }
  last = t;
  requestAnimationFrame(animate);
}
Cat.load()
  .then(() => {
    select('primary').onclick = () => command(state.phase === 'sleep' ? 'wake' : 'down');
    for (const id of ['ear', 'auto', 'stretch', 'reset']) select(id).onclick = () => command(id);
    select('pause').onclick = () => {
      paused = !paused;
      display();
    };
    select('slow').onclick = () => {
      speed = speed === 1 ? 0.5 : 1;
      display();
    };
    select('step').onclick = () => {
      paused = true;
      if (state.phase === 'stand') player.act('down');
      else if (state.phase === 'sleep') player.act('stretch');
      const before = state.name;
      for (let i = 0; i < 800 && state.name === before; i++) state = player.tick(1);
      if (state.name === 'peek') state = player.tick(260);
      display();
    };
    select('flip').onclick = () => {
      mirror = !mirror;
      display();
    };
    select('size').onclick = (e) =>
      text(e.target, canvas.parentElement.classList.toggle('small') ? '放大查看' : '小院大小');
    canvas.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      const b = canvas.getBoundingClientRect(),
        cmd = Cat.hit(
          ((e.clientX - b.left) * 680) / b.width,
          ((e.clientY - b.top) * 510) / b.height,
          state,
          mirror
        );
      if (!cmd) return;
      command(cmd);
      if (cmd === 'pet' && state.phase === 'stand') {
        pointer = e.pointerId;
        canvas.setPointerCapture(pointer);
        player.hold();
      }
    };
    canvas.onpointerup =
      canvas.onpointercancel =
      canvas.onlostpointercapture =
        (e) => {
          if (pointer === e.pointerId) {
            pointer = null;
            player.release();
          }
        };
    window.onblur = () => {
      player.release();
      pointer = null;
    };
    animate(performance.now());
    window.ready = true;
  })
  .catch((error) => {
    text(select('hint'), '资源加载失败，请保留原目录结构');
    console.error(error);
  });
