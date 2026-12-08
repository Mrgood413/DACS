// Tạo toàn bộ PNG công trình từ thiết kế gốc trong Đồ án/svg_asset, cạnh thư mục DACS (SVG chỉ là nguồn thiết kế, game chỉ dùng PNG).
//
// Chạy:  node frontend/scripts/buildAssets.mjs        (cần Google Chrome / Edge để dựng ảnh)
// Biến môi trường CHROME_PATH có thể trỏ tới trình duyệt khác.
//
// Bố cục đầu ra công trình (frontend/public/assets/buildings):
//   <tên>/body.png                  công trình một mảnh
//   <tên>/parts/<phần>.png          công trình nhiều phần (nền, cánh quạt, nòng súng, ...)
//   <tên>/frames/<NN>/<phần>.png    animation: mỗi khung hình một thư mục
// Ảnh đúng cỡ trong game để ghép thẳng vào Tiled: ô 1×1 = 32×32 px, 2×2 = 64×64, 3×3 = 96×96 (chấp nhận răng cưa).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SOURCE_DIR = resolve(here, '../../../svg_asset');
const ASSETS_DIR = resolve(here, '../public/assets');

/** Số khung hình animation (phải khớp frontend/src/render/buildingArt.ts). */
const CONVEYOR_FRAMES = 4;
/** Chu kỳ vạch trên băng chuyền (px thiết kế). */
const GROOVE_PERIOD = 8;

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);

// ---------------------------------------------------------------------------------------------------------------------
// Đọc SVG thiết kế
// ---------------------------------------------------------------------------------------------------------------------

/** Danh sách phần tử vẽ (path/rect/circle) theo thứ tự trong file, bỏ qua clipPath của Figma. */
function readElements(fileName) {
  const text = readFileSync(join(SOURCE_DIR, fileName), 'utf8').replace(/<defs>[\s\S]*<\/defs>/, '');
  return [...text.matchAll(/<(?:path|rect|circle)\b[^>]*\/>/g)].map((match) => match[0]);
}

/** Ghép phần tử thành một SVG có viewBox riêng. */
function svg(viewBox, content, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="none">${defs ? `<defs>${defs}</defs>` : ''}${content}</svg>`;
}

const pick = (elements, from, to) => elements.slice(from, to).join('');

// ---------------------------------------------------------------------------------------------------------------------
// Băng chuyền: sinh hình theo kiểu nối (thẳng / rẽ / chữ T / chữ thập) và theo khung hình
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Hình băng chuyền quay mặt sang PHẢI (đầu ra ở bên phải). Cạnh trên của ảnh là phía trái của chiều chạy.
 * Giá trị true = có băng chuyền khác đổ vào từ phía đó. Chỉ dựng phía trái; phía phải là bản lật dọc (game lật sprite).
 */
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
  const openN = shape.left; // cạnh trên của ảnh
  const openS = shape.right; // cạnh dưới của ảnh

  // Vùng băng (đã thu vào 0.5 px so với viền như thiết kế gốc).
  const belt = [rect(7, 7, 18, 18), rect(25, 7, 6, 18)];
  if (openW) belt.push(rect(1, 7, 6, 18));
  if (openN) belt.push(rect(7, 1, 18, 6));
  if (openS) belt.push(rect(7, 25, 18, 6));
  const beltFill = belt.join('');

  // Thanh ray ở các cạnh đóng; góc giữa hai cạnh mở là miếng đệm như thiết kế "conveyor giao nhau".
  const rails = [];
  const pads = [];
  const railStart = openW ? 0 : 2.5; // thanh ray cạnh trái (nếu đóng) chắn đầu hai thanh ray trên/dưới
  if (!openN) rails.push([railStart, 2.5, 32 - railStart, 3]);
  if (!openS) rails.push([railStart, 26.5, 32 - railStart, 3]);
  if (!openW) {
    // Ray trái dừng đúng mép ray trên/dưới để góc ngoài vuông, hai cạnh dài bằng nhau.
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

  // Vạch di chuyển. Ô chia làm 4 tam giác (N, E, S, W) bởi hai đường chéo; mỗi tam giác thuộc về một dòng chảy:
  //   X = vạch dọc trôi sang phải (dòng ra ở cạnh phải), D = vạch ngang trôi xuống (đổ vào từ cạnh trên),
  //   U = vạch ngang trôi lên (đổ vào từ cạnh dưới). Đường nối giữa hai dòng là đường chéo (mối ghép góc vát).
  const owners = {
    straight: 'XXXX',
    curve: 'DXXD',
    tee: 'DXXX',
    tee_sides: 'DXUX',
    cross: 'DXUX',
  }[shapeName]; // thứ tự: N, E, S, W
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

// ---------------------------------------------------------------------------------------------------------------------
// Giao nhau (junction): chỉ phần băng nằm trên (dải dọc) chuyển động
// ---------------------------------------------------------------------------------------------------------------------

function junctionSvg(shift) {
  const el = readElements('conveyor giao nhau.svg');
  // el[0..3] đệm góc, [4] dải ngang, [5..7] vạch dải ngang, [8] dải dọc (nằm trên), [9..11] vạch dải dọc.
  const period = 8.258;
  const lines = [];
  for (let k = -1; k <= 3; k++) {
    const y = 8.24 + k * period + shift * (period / GROOVE_PERIOD);
    lines.push(`<path d="M8.5 ${y}H25.5" stroke-width="1.5" stroke="${GROOVE}"/>`);
  }
  const defs = '<clipPath id="top"><rect x="8" y="1" width="17.5" height="31"/></clipPath>';
  return svg('0 0 33 33', pick(el, 0, 9) + `<g clip-path="url(#top)">${lines.join('')}</g>`, defs);
}

// ---------------------------------------------------------------------------------------------------------------------
// Nhà chính: tách thành thân, hai cánh cửa và khung viền (cùng khung 96×96); game ghép lại và cho cửa trượt ra
// ---------------------------------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------------------------------
// Router: băng chuyền chữ thập, đậy một nắp vuông (từ router.svg, bỏ mũi tên) to bằng 80% ô ở giữa
// ---------------------------------------------------------------------------------------------------------------------

function routerSvg() {
  const belt = conveyorSvg('cross', 0).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const lid = pick(readElements('router.svg'), 0, 2);
  // Nắp gốc rộng 31.5 px (kể cả viền) → thu về 80% của ô 32 px.
  const scale = (32 * 0.8) / 31.5;
  return svg('0 0 32 32', `${belt}<g transform="translate(16 16) scale(${scale}) translate(-16 -16)">${lid}</g>`);
}

// ---------------------------------------------------------------------------------------------------------------------
// Danh sách ảnh cần tạo: [đường dẫn tương đối, svg, rộng PNG, cao PNG]
// ---------------------------------------------------------------------------------------------------------------------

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

  // Trụ súng: nòng và thân đầu tách riêng, cùng khung 32×32. Nòng nhô quá ô thiết kế nên khung nhìn là
  // 34×34 (từ y = −7), tâm xoay (16, 16) của thiết kế nằm tại (0,5 ; 23/34) của ảnh.
  const gun = readElements('turret_head_gun.svg');
  add('gun_turret/parts/barrel.png', svg('-1 -7 34 34', pick(gun, 0, 1)), 32, 32);
  add('gun_turret/parts/head.png', svg('-1 -7 34 34', pick(gun, 1, 2)), 32, 32);

  // Máy đào 2×2 (thiết kế 64 px): nền + cánh quay.
  const drill = readElements('drill.svg');
  add('drill/parts/base.png', svg('0 0 64 64', pick(drill, 0, 2)), 64, 64);
  add('drill/parts/rotor.png', svg('0 0 64 64', pick(drill, 2, 7)), 64, 64);

  // Cối xay gió 1×1 ô (thiết kế 32 px). Cánh dài hơn nền 4 px mỗi phía nên khung nhìn 40 được thu vào ảnh 32.
  const windmill = readElements('cối xay gió.svg');
  add('windmill/parts/base.png', svg('0 0 32 32', pick(windmill, 0, 1)), 32, 32);
  add('windmill/parts/rotor.png', svg('-4 -4 40 40', pick(windmill, 1, 6)), 32, 32);

  // Nhện: một thân và một chân; game ghép 8 chân (lật cho bên trái) và cho cử động. Nhện nhỏ dùng chung, thu nhỏ.
  for (const [part, width, height] of [['body', 40, 40], ['leg', 18, 10]]) {
    const content = readFileSync(join(SOURCE_DIR, `spider_${part}.svg`), 'utf8');
    jobs.push({ path: `enemies/spider/parts/${part}.png`, content, width, height, scale: 1 });
  }

  // 0..19 thân + vòng vàng, 20-21 cánh cửa trái, 22-23 cánh cửa phải, 24 khung viền (vẽ đè lên cửa).
  const core = readElements('base.svg');
  // Thân gồm cả khung viền (cửa chỉ lộ ra trong khoang nên không cần vẽ khung đè lên cửa).
  // Chỉ dựng MỘT cánh cửa (cánh trái); cánh phải là bản lật ngang của nó trong game.
  add('main_base/parts/base.png', svg('0 0 96 96', pick(core, 0, 20) + pick(core, 24, 25)), 96, 96);
  add('main_base/parts/door.png', svg('0 0 96 96', pick(core, 20, 22)), 96, 96);

  for (let frame = 0; frame < CONVEYOR_FRAMES; frame++) {
    const folder = String(frame).padStart(2, '0');
    const shift = frame * (GROOVE_PERIOD / CONVEYOR_FRAMES);
    for (const shapeName of Object.keys(CONVEYOR_SHAPES)) {
      add(`conveyor/frames/${folder}/${shapeName}.png`, conveyorSvg(shapeName, shift), 32, 32);
    }
    add(`junction/frames/${folder}/body.png`, junctionSvg(shift), 32, 32);
  }

  // Hiệu ứng và vật thể: giữ đúng cỡ thiết kế.
  for (const path of ['effects/bullet_trail/trail', 'effects/hit_spark/spark', 'effects/muzzle_flash/flash', 'effects/power_arc/arc',
    'objects/bullet/shell', 'objects/copper/item', 'objects/iron/item']) {
    const file = join(ASSETS_DIR, `${path}.svg`);
    if (!existsSync(file)) continue; // đã chuyển xong, SVG đã bị xoá
    const content = readFileSync(file, 'utf8');
    const [, width, height] = content.match(/viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/);
    jobs.push({ path: `${path}.png`, content, width: Number(width), height: Number(height), scale: 1 });
  }
  return jobs;
}

// ---------------------------------------------------------------------------------------------------------------------
// Dựng ảnh bằng Chrome không giao diện (Chrome DevTools Protocol), nền trong suốt
// ---------------------------------------------------------------------------------------------------------------------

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
