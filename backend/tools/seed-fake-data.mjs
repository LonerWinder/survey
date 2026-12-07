// 產生假資料：假使用者、假問卷（含題目、選項）、假填答。
// 全部透過後端 API 寫入，所以會經過後端的驗證，密碼也會正確加密。
//
// 用法（要先啟動後端，需要 Node 18 以上）：
//   node tools/seed-fake-data.mjs
//
// 可用的環境變數（PowerShell 寫法： $env:OWNER_USER="我的帳號"; node tools/seed-fake-data.mjs ）
//   API          後端網址，預設 http://localhost:8080
//   OWNER_USER   問卷要建立在哪個帳號底下（例如你自己的帳號，這樣登入後就能看到統計）
//   OWNER_PASS   上面那個帳號的密碼
//   沒給 OWNER_USER 時，問卷會由 seed_001 ~ seed_005 這幾個假帳號建立
//
// 假帳號：seed_001 ~ seed_100，密碼都是 seed1234
// 假問卷名稱都以「[測試]」開頭，方便辨認和刪除

const API = process.env.API ?? 'http://localhost:8080';
const USER_COUNT = 100;
const SURVEY_COUNT = 20;
const PASSWORD = 'seed1234';
const CONCURRENCY = 5;

// ---------- 小工具 ----------

const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const chance = (p) => Math.random() < p;
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
const pad = (n, w = 2) => String(n).padStart(w, '0');

/** Date → "2026-10-22T09:30"（當地時間，和前端送給後端的格式一樣） */
function toLocal(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

/** 同時最多跑 limit 個非同步工作 */
async function pool(items, limit, worker) {
  const results = [];
  let i = 0;
  const runners = Array.from({ length: limit }, async () => {
    while (i < items.length) {
      const idx = i++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

/** 呼叫後端 API。cookie = 登入後拿到的 JSESSIONID */
async function api(method, path, body, cookie) {
  const res = await fetch(API + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, ok: res.ok, data, headers: res.headers };
}

async function must(method, path, body, cookie) {
  const r = await api(method, path, body, cookie);
  if (!r.ok) {
    throw new Error(`${method} ${path} 失敗（${r.status}）：${typeof r.data === 'object' ? JSON.stringify(r.data) : r.data}`);
  }
  return r.data;
}

/** 註冊（已存在就略過）+ 登入，回傳 cookie */
async function registerAndLogin(name, password, register = true) {
  if (register) {
    const r = await api('POST', '/user', { name, password });
    if (!r.ok && r.status !== 409) throw new Error(`註冊 ${name} 失敗（${r.status}）`);
  }
  const r = await api('POST', '/user/login', { name, password });
  if (!r.ok) throw new Error(`登入 ${name} 失敗（${r.status}），請確認帳號密碼`);
  const setCookie = r.headers.get('set-cookie') ?? '';
  const m = setCookie.match(/JSESSIONID=[^;]+/);
  if (!m) throw new Error(`登入 ${name} 沒有拿到 JSESSIONID`);
  return m[0];
}

// ---------- 問卷範本 ----------
// 題目格式：
//   { type: 'TEXT', title, subtitle }
//   { type: 'ESSAY', title, subtitle?, required? }
//   { type: 'SINGLE' | 'MULTIPLE', title, required?, point?, options: [文字...], correct?: [index...], weights?: [...] }
// point / correct 只在計分問卷有效；weights 是一般問卷裡各選項被選到的相對機率

const TEMPLATES = [
  {
    name: 'Minecraft 生態域喜好調查',
    point: false,
    blocks: [
      { type: 'TEXT', title: '歡迎填寫', subtitle: '想知道大家最喜歡在哪裡蓋房子、探險，大約 2 分鐘可以完成' },
      { type: 'SINGLE', title: '你最喜歡哪個生態域？', options: ['平原', '森林', '沙漠', '雪原', '叢林', '櫻花樹林', '蘑菇島'], weights: [5, 6, 2, 3, 3, 8, 2] },
      { type: 'MULTIPLE', title: '你在這個生態域通常會做什麼？', options: ['蓋房子', '挖礦', '種田', '養動物', '探索遺跡', '拍照截圖'], weights: [7, 4, 5, 4, 3, 2] },
      { type: 'ESSAY', title: '為什麼喜歡這個生態域？', required: false },
      { type: 'SINGLE', title: '你玩 Minecraft 多久了？', options: ['不到 1 年', '1–3 年', '3–5 年', '5 年以上'], weights: [2, 4, 4, 5] },
    ],
  },
  {
    name: '紅石知識小測驗',
    point: true,
    blocks: [
      { type: 'TEXT', title: '測驗說明', subtitle: '共 5 題，單選題選對得分，多選題依比例給分' },
      { type: 'SINGLE', title: '紅石訊號最遠可以傳幾格？', point: 10, options: ['8 格', '15 格', '16 格', '32 格'], correct: [1] },
      { type: 'SINGLE', title: '哪個方塊可以延長紅石訊號？', point: 10, options: ['紅石火把', '紅石中繼器', '比較器', '拉桿'], correct: [1] },
      { type: 'MULTIPLE', title: '下列哪些可以作為紅石訊號來源？', point: 20, options: ['拉桿', '按鈕', '壓力板', '石頭', '紅石方塊', '玻璃'], correct: [0, 1, 2, 4] },
      { type: 'SINGLE', title: '活塞被推動時，最多可以推動幾個方塊？', point: 10, options: ['6 個', '12 個', '16 個', '64 個'], correct: [1] },
      { type: 'MULTIPLE', title: '哪些方塊無法被活塞推動？', point: 20, options: ['黑曜石', '泥土', '基岩', '附魔台', '沙子'], correct: [0, 2, 3] },
      { type: 'ESSAY', title: '你做過最得意的紅石裝置是什麼？', required: false },
    ],
  },
  {
    name: '伺服器滿意度調查',
    point: false,
    blocks: [
      { type: 'SINGLE', title: '整體來說，你對伺服器滿意嗎？', options: ['非常滿意', '滿意', '普通', '不滿意', '非常不滿意'], weights: [5, 8, 4, 2, 1] },
      { type: 'SINGLE', title: '你覺得伺服器的延遲如何？', options: ['很順', '偶爾卡', '常常卡'], weights: [5, 6, 2] },
      { type: 'MULTIPLE', title: '你希望增加哪些功能？', options: ['新的小遊戲', '經濟系統', '領地保護', '每週活動', '更多材質包', '語音頻道'], weights: [6, 4, 5, 6, 3, 2] },
      { type: 'SINGLE', title: '你通常什麼時間上線？', required: false, options: ['平日白天', '平日晚上', '週末白天', '週末晚上'], weights: [1, 5, 3, 6] },
      { type: 'ESSAY', title: '有什麼想對管理員說的嗎？', required: false },
    ],
  },
  {
    name: '生存技巧測驗',
    point: true,
    blocks: [
      { type: 'SINGLE', title: '第一天晚上最優先要做的是？', point: 10, options: ['挖鑽石', '找地方躲避或蓋庇護所', '找村莊', '去地獄'], correct: [1] },
      { type: 'SINGLE', title: '鑽石最常出現在哪個高度附近？', point: 10, options: ['Y = 64', 'Y = 15', 'Y = -59', 'Y = 120'], correct: [2] },
      { type: 'MULTIPLE', title: '哪些食物可以回復飽食度？', point: 15, options: ['烤牛排', '腐肉', '金蘋果', '蛋糕', '紅石', '鑽石'], correct: [0, 1, 2, 3] },
      { type: 'SINGLE', title: '要進入地獄，需要用什麼方塊做傳送門框？', point: 10, options: ['石頭', '黑曜石', '終界石', '鐵磚'], correct: [1] },
      { type: 'MULTIPLE', title: '哪些生物不會主動攻擊玩家？', point: 15, options: ['苦力怕', '豬', '終界使者（沒被盯著時）', '殭屍', '牛', '蜘蛛（白天）'], correct: [1, 2, 4, 5] },
    ],
  },
  {
    name: '下次伺服器活動投票',
    point: false,
    blocks: [
      { type: 'TEXT', title: '活動投票', subtitle: '得票最高的活動會在下個月舉辦' },
      { type: 'SINGLE', title: '你最想參加哪個活動？', options: ['建築比賽', '跑酷挑戰', 'PVP 大賽', '尋寶活動', '紅石創作展'], weights: [6, 4, 3, 5, 2] },
      { type: 'MULTIPLE', title: '哪些時段你可以參加？', options: ['週五晚上', '週六下午', '週六晚上', '週日下午', '週日晚上'], weights: [3, 5, 6, 5, 3] },
      { type: 'ESSAY', title: '對活動有什麼建議？', required: false },
    ],
  },
];

const ESSAY_ANSWERS = [
  '很喜歡這裡的風景，蓋房子很漂亮', '覺得很好玩，希望可以繼續辦下去', '目前沒有特別的想法',
  '希望可以多一點活動', '做了一台自動甘蔗收割機，用了好幾個活塞', '謝謝管理員的用心',
  '有時候會有點卡，希望可以改善', '很適合跟朋友一起玩', '櫻花樹林真的太美了',
  '做了一個用比較器的密碼門', '希望增加更多小遊戲', '晚上的怪物有點多，但很刺激',
  '可以考慮加入經濟系統', '大家都很友善', '還在摸索中，覺得紅石很難',
];

// ---------- 產生填答 ----------

/** 依權重選一個 index */
function weightedIndex(weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    if ((r -= weights[i]) < 0) return i;
  }
  return weights.length - 1;
}

/** 依題目設定，產生一個看起來合理的作答；回傳 null = 這題不作答（只會發生在非必填題） */
function makeAnswer(tpl, created, scored) {
  const required = tpl.required ?? true;
  if (tpl.type === 'TEXT') return null;
  if (!required && chance(0.35)) return null;

  if (tpl.type === 'ESSAY') {
    return { blockId: created.id, text: pick(ESSAY_ANSWERS) };
  }

  const ids = created.optionIds;
  const n = ids.length;
  const correct = new Set(tpl.correct ?? []);
  let picked = [];

  if (tpl.type === 'SINGLE') {
    if (scored && correct.size > 0) {
      // 計分題：約 65% 的人選對
      const right = [...correct][0];
      picked = [chance(0.65) ? right : pick([...Array(n).keys()].filter(i => i !== right))];
    } else {
      picked = [weightedIndex(tpl.weights ?? Array(n).fill(1))];
    }
  } else {
    for (let i = 0; i < n; i++) {
      const p = scored && correct.size > 0
        ? (correct.has(i) ? 0.75 : 0.2)                                   // 計分題：正確選項比較常被選
        : (tpl.weights ? tpl.weights[i] / Math.max(...tpl.weights) * 0.6 : 0.4);
      if (chance(p)) picked.push(i);
    }
    if (picked.length === 0) picked = [rand(0, n - 1)];                   // 至少選一個
  }
  return { blockId: created.id, optionIds: picked.map(i => ids[i]) };
}

// ---------- 主程式 ----------

async function main() {
  console.log(`後端：${API}`);
  const ping = await api('GET', '/survey/all').catch(() => null);
  if (!ping) throw new Error('連不到後端，請先啟動後端（或用環境變數 API 指定網址）');

  // 1. 假使用者
  console.log(`\n[1/4] 建立並登入 ${USER_COUNT} 個假使用者（密碼加密比較慢，請稍等）...`);
  const names = Array.from({ length: USER_COUNT }, (_, i) => `seed_${pad(i + 1, 3)}`);
  let done = 0;
  const users = await pool(names, CONCURRENCY, async (name) => {
    const cookie = await registerAndLogin(name, PASSWORD);
    if (++done % 10 === 0) console.log(`  ${done} / ${USER_COUNT}`);
    return { name, cookie };
  });

  // 問卷建立者
  let builders;
  if (process.env.OWNER_USER) {
    if (!process.env.OWNER_PASS) throw new Error('有給 OWNER_USER 就要一起給 OWNER_PASS');
    const cookie = await registerAndLogin(process.env.OWNER_USER, process.env.OWNER_PASS, false);
    builders = [{ name: process.env.OWNER_USER, cookie }];
    console.log(`  問卷會建立在 ${process.env.OWNER_USER} 底下`);
  } else {
    builders = users.slice(0, 5);
    console.log('  問卷會由 seed_001 ~ seed_005 建立');
  }

  // 2. 假問卷：先全部建立成「進行中」，填答完再改成目標狀態
  //    （後端只允許在開放時間內填答，所以已結束、已封存的問卷要先填完再改時間）
  const STATES = ['進行中', '進行中', '進行中', '進行中', '進行中', '進行中', '進行中', '進行中', '進行中', '進行中',
    '未開始', '未開始', '未開始', '已結束', '已結束', '已結束', '已結束', '已封存', '已封存', '已封存'];
  console.log(`\n[2/4] 建立 ${SURVEY_COUNT} 份問卷（含題目、選項）...`);
  const surveys = [];
  for (let s = 0; s < SURVEY_COUNT; s++) {
    const tpl = TEMPLATES[s % TEMPLATES.length];
    const builder = builders[s % builders.length];
    const state = STATES[s % STATES.length];
    const name = `[測試] ${tpl.name} #${Math.floor(s / TEMPLATES.length) + 1}`;
    const icon = rand(1, 27);
    const start = state === '未開始' ? daysFromNow(rand(3, 10)) : daysFromNow(-rand(5, 20));
    const end = state === '未開始' ? daysFromNow(rand(15, 30)) : daysFromNow(rand(5, 20));

    const survey = await must('POST', '/survey', {
      name, start: toLocal(start), end: toLocal(end), point: tpl.point, icon, archive: false,
    }, builder.cookie);

    const blocks = [];
    for (const b of tpl.blocks) {
      const required = b.type === 'TEXT' ? false : (b.required ?? true);
      const point = tpl.point && required && b.point ? b.point : 0;
      const block = await must('POST', `/survey/${survey.id}/block`, {
        type: b.type, title: b.title, subtitle: b.subtitle ?? '', point, required,
      }, builder.cookie);
      const optionIds = [];
      for (let i = 0; i < (b.options ?? []).length; i++) {
        const answer = tpl.point && (b.correct ?? []).includes(i);
        const opt = await must('POST', `/survey/${survey.id}/block/${block.id}/option`, {
          text: b.options[i], answer,
        }, builder.cookie);
        optionIds.push(opt.id);
      }
      blocks.push({ tpl: b, created: { id: block.id, optionIds } });
    }
    surveys.push({ id: survey.id, name, tpl, builder, state, icon, start, end, blocks });
    console.log(`  ${pad(s + 1)}. ${name}（${state}，${blocks.length} 題）`);
  }

  // 3. 假填答（未開始的問卷不會有填答）
  console.log('\n[3/4] 產生填答...');
  let totalResponses = 0;
  for (const sv of surveys) {
    if (sv.state === '未開始') continue;
    const candidates = shuffle(users.filter(u => u.name !== sv.builder.name));
    const count = rand(20, Math.min(80, candidates.length));
    const respondents = candidates.slice(0, count);
    let ok = 0, skipped = 0;
    await pool(respondents, CONCURRENCY, async (u) => {
      const answers = sv.blocks
        .map(b => makeAnswer(b.tpl, b.created, sv.tpl.point))
        .filter(a => a !== null);
      const r = await api('POST', `/survey/${sv.id}/response/me`, { answers }, u.cookie);
      if (r.ok) ok++;
      else if (r.status === 409) skipped++;   // 已經填過（重複執行腳本時）
      else throw new Error(`${u.name} 填寫「${sv.name}」失敗（${r.status}）：${JSON.stringify(r.data)}`);
    });
    totalResponses += ok;
    console.log(`  ${sv.name}：${ok} 份${skipped ? `（${skipped} 份已存在，略過）` : ''}`);
  }

  // 4. 把已結束、已封存的問卷改成目標狀態
  console.log('\n[4/4] 調整問卷狀態...');
  for (const sv of surveys) {
    if (sv.state !== '已結束' && sv.state !== '已封存') continue;
    const end = daysFromNow(-rand(1, 4));
    const start = daysFromNow(-rand(10, 30));
    await must('PUT', `/survey/${sv.id}`, {
      name: sv.name, start: toLocal(start), end: toLocal(end),
      point: sv.tpl.point, icon: sv.icon, archive: sv.state === '已封存',
    }, sv.builder.cookie);
    console.log(`  ${sv.name} → ${sv.state}`);
  }

  console.log(`\n完成：${USER_COUNT} 個使用者、${surveys.length} 份問卷、${totalResponses} 份填答`);
  console.log(`假帳號 seed_001 ~ seed_${pad(USER_COUNT, 3)}，密碼 ${PASSWORD}`);
}

main().catch(err => {
  console.error('\n發生錯誤：', err.message);
  process.exit(1);
});
