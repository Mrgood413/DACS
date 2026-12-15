import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SOURCE_DIR = resolve(here, '../../../svg_asset');
const ASSETS_DIR = resolve(here, '../public/assets');

const CONVEYOR_FRAMES = 4;
const GROOVE_PERIOD = 8;

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);

function readElements(fileName) {
  const text = readFileSync(join(SOURCE_DIR, fileName), 'utf8').replace(/<defs>[\s\S]*<\/defs>/, '');
  return [...text.matchAll(/<(?:path|rect|circle)\b[^>]*\/>/g)].map((match) => match[0]);
}

function svg(viewBox, content, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="none">${defs ? `<defs>${defs}</defs>` : ''}${content}</svg>`;
}

const pick = (elements, from, to) => elements.slice(from, to).join('');

const CONVEYOR_SHAPES = {
  straight: { back: true, left: false, right: false },
  curve: { back: false, left: true, right: false },
  tee: { back: true, left: true, right: false },
  tee_sides: { back: false, left: true, right: true },
  cross: { back: true, left: true, right: true },
};

const BELT = '#262A33';
const OUTLINE = '#13161C';
const RAIL = '#5B6578';
const GROOVE = '#1A1D24';

const rect = (x, y, w, h, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${extra}/>`;

function conveyorSvg(shapeName, shift) {
  const shape = CONVEYOR_SHAPES[shapeName];
  const openW = shape.back;
  const openN = shape.left;
  const openS = shape.right;

  const belt = [rect(7, 7, 18, 18), rect(25, 7, 6, 18)];
  if (openW) belt.push(rect(1, 7, 6, 18));
  if (openN) belt.push(rect(7, 1, 18, 6));
  if (openS) belt.push(rect(7, 25, 18, 6));
  const beltFill = belt.join('');

  const rails = [];
  const pads = [];
  const railStart = openW ? 0 : 2.5;
  if (!openN) rails.push([railStart, 2.5, 32 - railStart, 3]);
  if (!openS) rails.push([railStart, 26.5, 32 - railStart, 3]);
  if (!openW) {
    const top = openN ? 0 : 2.5;
    rails.push([2.5, top, 3, (openS ? 32 : 29.5) - top]);
  }
  if (openN) pads.push([26.5, 0.5, 5, 5]);
  if (openS) pads.push([26.5, 26.5, 5, 5]);
  if (openN && openW) pads.push([0.5, 0.5, 5, 5]);
  if (openS && openW) pads.push([0.5, 26.5, 5, 5]);
  const solids = [...rails, ...pads];
  const outline = solids.map(([x, y, w, h]) => rect(x - 1, y - 1, w + 2, h + 2, `fill="${OUTLINE}"`)).join('');
  const solidFill = solids.map(([x, y, w, h]) => rect(x, y, w, h, `fill="${RAIL}"`)).join('');

  const beltOutline = belt.map((r) => r.replace('/>', ` fill="${OUTLINE}" stroke="${OUTLINE}" stroke-width="2"/>`)).join('');

  const owners = {
    straight: 'XXXX',
    curve: 'DXXD',
    tee: 'DXXX',
    tee_sides: 'DXUX',
    cross: 'DXUX',
  }[shapeName];
  const triangles = ['M0 0H32L16 16Z', 'M32 0V32L16 16Z', 'M0 32H32L16 16Z', 'M0 0V32L16 16Z'];
  const lineSets = {
    X: Array.from({ length: 6 }, (_, k) => `<path d="M${(k - 1) * GROOVE_PERIOD + shift} 7.5V24.5"/>`),
    D: Array.from({ length: 6 }, (_, k) => `<path d="M7.5 ${(k - 1) * GROOVE_PERIOD + shift}H24.5"/>`),
    U: Array.from({ length: 6 }, (_, k) => `<path d="M7.5 ${32 - ((k - 1) * GROOVE_PERIOD + shift)}H24.5"/>`),
  };
  const regions = [];
  let clipDefs = '';
  for (const kind of ['X', 'D', 'U']) {
    const area = [...owners].map((owner, i) => (owner === kind ? triangles[i] : '')).join('');
    if (area === '') continue;
    clipDefs += `<clipPath id="area${kind}"><path d="${area}"/></clipPath>`;
    regions.push(
      `<g clip-path="url(#area${kind})" stroke="${GROOVE}" stroke-width="1.5">${lineSets[kind].join('')}</g>`,
    );
  }

  const defs = `<clipPath id="belt">${belt.join('')}</clipPath>` + clipDefs;

  const content =
    outline +
    beltOutline +
    `<g fill="${BELT}">${beltFill}</g>` +
    `<g clip-path="url(#belt)">${regions.join('')}</g>` +
    solidFill;
  return svg('0 0 32 32', content, defs);
}

function junctionSvg(shift) {
  const el = readElements('conveyor giao nhau.svg');
  const period = 8.258;
  const lines = [];
  for (let k = -1; k <= 3; k++) {
    const y = 8.24 + k * period + shift * (period / GROOVE_PERIOD);
    lines.push(`<path d="M8.5 ${y}H25.5" stroke-width="1.5" stroke="${GROOVE}"/>`);
  }
  const defs = '<clipPath id="top"><rect x="8" y="1" width="17.5" height="31"/></clipPath>';
  return svg('0 0 33 33', pick(el, 0, 9) + `<g clip-path="url(#top)">${lines.join('')}</g>`, defs);
}

function routerSvg() {
  const belt = conveyorSvg('cross', 0).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const lid = pick(readElements('router.svg'), 0, 2);
  const scale = (32 * 0.8) / 31.5;
  return svg('0 0 32 32', `${belt}<g transform="translate(16 16) scale(${scale}) translate(-16 -16)">${lid}</g>`);
}

function buildJobs() {
  const jobs = [];
  const add = (path, content, width, height, scale = 1) =>
    jobs.push({ path: `buildings/${path}`, content, width, height, scale });

  add('router/body.png', routerSvg(), 32, 32);

  add('copper_wall/body.png', readFileSync(join(SOURCE_DIR, 'copper_wall_body.svg'), 'utf8'), 32, 32);
  add('iron_wall/body.png', readFileSync(join(SOURCE_DIR, 'iron_wall_body.svg'), 'utf8'), 32, 32);
  add('power_node/body.png', readFileSync(join(SOURCE_DIR, 'power_node_base.svg'), 'utf8'), 32, 32);
  add('turret_base/body.png', readFileSync(join(SOURCE_DIR, 'body tháp.svg'), 'utf8'), 32, 32);
  add('electric_turret/body.png', readFileSync(join(SOURCE_DIR, 'arc_turret_head.svg'), 'utf8'), 32, 32);

  const gun = readElements('turret_head_gun.svg');
  add('gun_turret/parts/barrel.png', svg('-1 -7 34 34', pick(gun, 0, 1)), 32, 32);
  add('gun_turret/parts/head.png', svg('-1 -7 34 34', pick(gun, 1, 2)), 32, 32);

  const drill = readElements('drill.svg');
  add('drill/parts/base.png', svg('0 0 64 64', pick(drill, 0, 2)), 64, 64);
  add('drill/parts/rotor.png', svg('0 0 64 64', pick(drill, 2, 7)), 64, 64);

  const windmill = readElements('cối xay gió.svg');
  add('windmill/parts/base.png', svg('0 0 32 32', pick(windmill, 0, 1)), 32, 32);
  add('windmill/parts/rotor.png', svg('-4 -4 40 40', pick(windmill, 1, 6)), 32, 32);

  for (const [part, width, height] of [['body', 40, 40], ['leg', 18, 10]]) {
    const content = readFileSync(join(SOURCE_DIR, `spider_${part}.svg`), 'utf8');
    jobs.push({ path: `enemies/spider/parts/${part}.png`, content, width, height, scale: 1 });
  }

  const core = readElements('base.svg');
  add('core/parts/base.png', svg('0 0 96 96', pick(core, 0, 20) + pick(core, 24, 25)), 96, 96);
  add('core/parts/door.png', svg('0 0 96 96', pick(core, 20, 22)), 96, 96);

  for (let frame = 0; frame < CONVEYOR_FRAMES; frame++) {
    const folder = String(frame).padStart(2, '0');
    const shift = frame * (GROOVE_PERIOD / CONVEYOR_FRAMES);
    for (const shapeName of Object.keys(CONVEYOR_SHAPES)) {
      add(`conveyor/frames/${folder}/${shapeName}.png`, conveyorSvg(shapeName, shift), 32, 32);
    }
    add(`junction/frames/${folder}/body.png`, junctionSvg(shift), 32, 32);
  }

  for (const path of ['effects/bullet_trail/trail', 'effects/hit_spark/spark', 'effects/muzzle_flash/flash', 'effects/power_arc/arc',
    'objects/bullet/shell', 'objects/copper/item', 'objects/iron/item']) {
    const file = join(ASSETS_DIR, `${path}.svg`);
    if (!existsSync(file)) continue;
    const content = readFileSync(file, 'utf8');
    const [, width, height] = content.match(/viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/);
    jobs.push({ path: `${path}.png`, content, width: Number(width), height: Number(height), scale: 1 });
  }
  return jobs;
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function withBrowser(run) {
  const chromePath = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
  if (chromePath === undefined) {
    throw new Error('Không tìm thấy Chrome/Edge. Đặt biến môi trường CHROME_PATH tới trình duyệt.');
  }
  const port = 9400 + Math.floor(Math.random() * 400);
  const profile = join(process.env.TEMP ?? '.', `dacs-asset-${port}`);
  const browser = spawn(
    chromePath,
    ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'],
    { stdio: 'ignore' },
  );
  let socket;
  try {
    let targets = [];
    for (let attempt = 0; attempt < 60 && targets.length === 0; attempt++) {
      try {
        targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      } catch {
        await sleep(250);
      }
    }
    const page = targets.find((target) => target.type === 'page');
    if (page === undefined) throw new Error('Chrome không mở được trang.');
    socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((done) => (socket.onopen = done));
    let nextId = 0;
    const waiting = new Map();
    socket.onmessage = (message) => {
      const data = JSON.parse(message.data);
      if (data.id !== undefined && waiting.has(data.id)) {
        waiting.get(data.id)(data);
        waiting.delete(data.id);
      }
    };
    const send = (method, params = {}) =>
      new Promise((done, fail) => {
        const id = ++nextId;
        waiting.set(id, (data) => (data.error ? fail(new Error(JSON.stringify(data.error))) : done(data.result)));
        socket.send(JSON.stringify({ id, method, params }));
      });
    await send('Page.enable');
    await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    await run(send);
  } finally {
    socket?.close();
    browser.kill();
  }
}

async function main() {
  const jobs = buildJobs();
  await withBrowser(async (send) => {
    for (const job of jobs) {
      const pixelWidth = Math.ceil(job.width * job.scale);
      const pixelHeight = Math.ceil(job.height * job.scale);
      await send('Emulation.setDeviceMetricsOverride', {
        width: pixelWidth,
        height: pixelHeight,
        deviceScaleFactor: 1,
        mobile: false,
      });
      const markup = job.content.replace(
        /<svg\b[^>]*>/,
        (open) => open.replace(/\s(width|height)="[^"]*"/g, '') .replace('<svg', `<svg width="${pixelWidth}" height="${pixelHeight}"`),
      );
      await send('Runtime.evaluate', {
        expression: `document.body.style.margin='0';document.body.style.background='transparent';document.body.innerHTML=${JSON.stringify(markup)};`,
      });
      const shot = await send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: false,
        clip: { x: 0, y: 0, width: pixelWidth, height: pixelHeight, scale: 1 },
      });
      const target = join(ASSETS_DIR, job.path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, Buffer.from(shot.data, 'base64'));
    }
  });
  console.log(`Đã tạo ${jobs.length} ảnh PNG trong ${ASSETS_DIR}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
