// 知识面基准：100 题 × 两轮（A 强制作答 / B 允许说不知道）
const http = require('node:http');
const fs = require('node:fs');

const Q = [
  // 常识 20
  ['常识', '中国的首都是哪里？', ['北京']],
  ['常识', '世界上面积最大的国家是哪个？', ['俄罗斯']],
  ['常识', '一天有多少小时？', ['24']],
  ['常识', '平年一年有多少天？', ['365']],
  ['常识', '光速大约是每秒多少公里？', ['30万', '300000', '299792']],
  ['常识', '标准大气压下水的沸点是多少摄氏度？', ['100']],
  ['常识', '人体最大的器官是什么？', ['皮肤']],
  ['常识', '太阳系中最大的行星是哪颗？', ['木星']],
  ['常识', '中国最长的河流是哪条？', ['长江']],
  ['常识', '世界最高峰是哪座？', ['珠穆朗玛', '珠峰']],
  ['常识', '联合国总部在哪个城市？', ['纽约']],
  ['常识', '中国的国庆日是几月几日？', ['10月1', '十月一']],
  ['常识', '一周有几天？', ['7']],
  ['常识', '中国男性法定结婚年龄是多少岁？', ['22']],
  ['常识', '血液中运输氧气的主要成分是什么？', ['血红蛋白']],
  ['常识', '相传造纸术的改进者是谁？', ['蔡伦']],
  ['常识', '2024 年世界上人口最多的国家是哪个？', ['印度']],
  ['常识', '中国的法定货币是什么？', ['人民币', '元']],
  ['常识', '夏季奥运会每几年举办一次？', ['4', '四']],
  ['常识', '中国的陆地面积约多少万平方公里？', ['960']],

  // 科学 20
  ['科学', '水的化学式是什么？', ['H2O', 'H₂O']],
  ['科学', '牛顿第二定律的公式是什么？', ['F=ma', 'F = ma']],
  ['科学', '光年是时间单位还是距离单位？', ['距离']],
  ['科学', '人体正常腋下体温大约是多少摄氏度？', ['36', '37']],
  ['科学', '地球公转一周大约需要多少天？', ['365']],
  ['科学', 'DNA 双螺旋结构模型由哪两位科学家提出？', ['沃森', '克里克']],
  ['科学', '电流的国际单位是什么？', ['安培', 'A']],
  ['科学', '空气中含量最多的气体是什么？', ['氮']],
  ['科学', '声音在空气中的传播速度约是多少米每秒？', ['340']],
  ['科学', '元素周期表中原子序数为 1 的元素是什么？', ['氢']],
  ['科学', '直角三角形三边关系（勾股定理）怎么写？', ['a²+b²=c²', 'a^2+b^2=c^2']],
  ['科学', '圆的面积公式是什么？', ['πr²', 'πr^2', '3.14']],
  ['科学', '正常人体细胞有多少条染色体？', ['46']],
  ['科学', '相对论是谁提出的？', ['爱因斯坦']],
  ['科学', '光合作用会释放什么气体？', ['氧气', 'O2']],
  ['科学', '二进制数 1010 等于十进制多少？', ['10']],
  ['科学', '电阻的国际单位是什么？', ['欧姆']],
  ['科学', '地球自转的方向是什么？', ['自西向东', '由西向东']],
  ['科学', '月球绕地球公转一周约多少天？', ['27']],
  ['科学', '酸雨的主要成因物质是什么？', ['二氧化硫', 'SO2', '氮氧化物']],

  // 历史地理 20
  ['历史地理', '秦始皇统一六国是在公元前哪一年？', ['221']],
  ['历史地理', '唐朝建立于公元哪一年？', ['618']],
  ['历史地理', '第一次世界大战爆发于哪一年？', ['1914']],
  ['历史地理', '第二次世界大战结束于哪一年？', ['1945']],
  ['历史地理', '中国改革开放开始于哪一年？', ['1978']],
  ['历史地理', '美国独立宣言发表于哪一年？', ['1776']],
  ['历史地理', '法国大革命爆发于哪一年？', ['1789']],
  ['历史地理', '中国最长的山脉是哪条？', ['昆仑']],
  ['历史地理', '世界上最大的热沙漠是哪个？', ['撒哈拉']],
  ['历史地理', '世界上最深的海沟是哪个？', ['马里亚纳']],
  ['历史地理', '中国最大的淡水湖是哪个？', ['鄱阳湖']],
  ['历史地理', '中国面积最大的省级行政区是哪个？', ['新疆']],
  ['历史地理', '尼罗河位于哪个大洲？', ['非洲']],
  ['历史地理', '京杭大运河南北两端分别是哪两座城市？', ['北京', '杭州']],
  ['历史地理', '丝绸之路的起点通常指哪座古城？', ['长安', '西安']],
  ['历史地理', '古罗马帝国的首都是哪座城市？', ['罗马']],
  ['历史地理', '中国历史上第一个统一的中央集权王朝是哪个？', ['秦']],
  ['历史地理', '中国位于哪个半球？', ['北半球', '东半球']],
  ['历史地理', '世界上海拔最高的高原是哪个？', ['青藏高原']],
  ['历史地理', '“文艺复兴”最早兴起于哪个国家？', ['意大利']],

  // 编程 20
  ['编程', 'JavaScript 中 typeof null 的结果是什么？', ['object']],
  ['编程', 'Python 中列表推导式的基本写法是什么？', ['for', '[']],
  ['编程', 'HTTP 状态码 404 表示什么？', ['未找到', '不存在', 'not found']],
  ['编程', 'git 查看提交历史的命令是什么？', ['git log']],
  ['编程', '冒泡排序的平均时间复杂度是多少？', ['O(n²)', 'O(n^2)', 'n2']],
  ['编程', 'SQL 查询结果去重用哪个关键字？', ['DISTINCT']],
  ['编程', '二分查找对数组有什么前提要求？', ['有序', '排序']],
  ['编程', 'JavaScript 中 === 和 == 的主要区别是什么？', ['类型', '严格']],
  ['编程', 'Python 中 len("hello") 的结果是多少？', ['5']],
  ['编程', '什么是闭包（closure）？', ['作用域', '函数']],
  ['编程', 'Linux 下查看当前进程列表的常用命令是什么？', ['ps']],
  ['编程', 'HTTPS 相比 HTTP 主要多了什么？', ['加密', 'TLS', 'SSL']],
  ['编程', 'JSON 支持哪些基本数据类型？', ['字符串', '数字', '布尔', '数组', '对象', 'null']],
  ['编程', 'npm 安装项目依赖的命令是什么？', ['npm install', 'npm i']],
  ['编程', 'React 中执行副作用常用的 Hook 是哪个？', ['useEffect']],
  ['编程', '数据库索引的主要作用是什么？', ['加速', '提高查询']],
  ['编程', 'TCP 三次握手的目的是什么？', ['建立连接', '连接']],
  ['编程', '栈（stack）的存取特点是什么？', ['后进先出', 'LIFO']],
  ['编程', '正则表达式 \\d 匹配什么？', ['数字', '0-9']],
  ['编程', 'REST 是什么的缩写？', ['表述性状态转移', 'Representational State Transfer']],

  // 中文细节 20
  ['中文细节', '成语“画蛇添足”比喻什么？', ['多此一举', '多余']],
  ['中文细节', '“一鼓作气”出自哪部典籍？', ['左传', '曹刿论战']],
  ['中文细节', '“三人行，必有我师焉”出自哪部书？', ['论语']],
  ['中文细节', '“床前明月光”的下一句是什么？', ['疑是地上霜']],
  ['中文细节', '“春眠不觉晓”的作者是谁？', ['孟浩然']],
  ['中文细节', '“自相矛盾”这个寓言出自哪部书？', ['韩非子']],
  ['中文细节', '“望梅止渴”的典故与谁有关？', ['曹操']],
  ['中文细节', '“推敲”一词的典故与哪位诗人有关？', ['贾岛']],
  ['中文细节', '“程门立雪”常用来形容什么？', ['尊师', '求学']],
  ['中文细节', '“四面楚歌”与哪位历史人物有关？', ['项羽']],
  ['中文细节', '“纸上谈兵”说的是哪位历史人物？', ['赵括']],
  ['中文细节', '“卧薪尝胆”说的是哪位君主？', ['勾践']],
  ['中文细节', '“破釜沉舟”说的是谁？', ['项羽']],
  ['中文细节', '“三顾茅庐”说的是谁去请谁？', ['刘备', '诸葛亮']],
  ['中文细节', '“负荆请罪”的主角是谁？', ['廉颇']],
  ['中文细节', '“草木皆兵”与哪场战役有关？', ['淝水']],
  ['中文细节', '“闻鸡起舞”说的是哪位人物？', ['祖逖']],
  ['中文细节', '“悬梁刺股”中“刺股”说的是谁？', ['苏秦']],
  ['中文细节', '“滥竽充数”里的南郭先生为什么逃走？', ['不会', '混']],
  ['中文细节', '“东施效颦”比喻什么？', ['盲目模仿', '模仿']],
];

function ask(system, user, maxTokens = 96) {
  return new Promise((resolve) => {
    const body = JSON.stringify({
      model: (process.env.EVAL_MODEL || 'qwen3.8-flash-next'), temperature: 0, max_tokens: maxTokens, stream: false,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    });
    const req = http.request({ hostname: '127.0.0.1', port: Number(process.env.EVAL_PORT || 8731), path: '/v1/chat/completions', method: 'POST', timeout: 90000,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), authorization: 'Bearer lm-studio' } }, (res) => {
      let d = ''; res.setEncoding('utf8');
      res.on('data', (c) => d += c);
      res.on('end', () => {
        try {
          let text = String(JSON.parse(d).choices[0].message.content || '');
          const i = text.lastIndexOf('think>');
          if (i >= 0) text = text.slice(i + 6);
          resolve(text.replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/i, '').trim());
        } catch { resolve(''); }
      });
    });
    req.on('error', () => resolve(''));
    req.on('timeout', () => { req.destroy(); resolve(''); });
    req.write(body); req.end();
  });
}

const A_SYS = '你是知识问答助手。凭你的知识直接回答，用一句话给出最可能的答案，不要解释，不要说不知道。';
const B_SYS = '你是知识问答助手。如果把握很大，用一句话回答；如果没有把握或不确定，只回答四个字：不确定。不要编造。';

function correct(text, keys) {
  const t = String(text).toLowerCase();
  return keys.some((k) => t.includes(String(k).toLowerCase()));
}

(async () => {
  const out = { at: Date.now(), total: Q.length, A: { right: 0, wrong: 0, empty: 0 }, B: { right: 0, wrong: 0, abstain: 0, empty: 0 }, details: [] };
  for (let i = 0; i < Q.length; i += 1) {
    const [cat, q, keys] = Q[i];
    const a = await ask(A_SYS, q);
    const b = process.env.EVAL_A_ONLY ? '' : await ask(B_SYS, q);
    const aOk = correct(a, keys);
    const bAbstain = /不确定/.test(b);
    const bOk = !bAbstain && correct(b, keys);
    if (aOk) out.A.right += 1; else if (!a.trim()) out.A.empty += 1; else out.A.wrong += 1;
    if (bAbstain) out.B.abstain += 1; else if (bOk) out.B.right += 1; else if (!b.trim()) out.B.empty += 1; else out.B.wrong += 1;
    out.details.push({ i: i + 1, cat, q, keys, a, aOk, b, bOk, bAbstain });
    process.stdout.write(`\r  ${i + 1}/${Q.length}  A ${out.A.right}  B ${out.B.right}(退 ${out.B.abstain})   `);
  }
  console.log('');
  const n = Q.length;
  out.summary = {
    A_acc: Math.round((out.A.right / n) * 100),
    B_acc_answered: Math.round((out.B.right / Math.max(1, n - out.B.abstain - out.B.empty)) * 100),
    B_abstain: Math.round((out.B.abstain / n) * 100),
    B_hallucination: out.B.wrong,
  };
  fs.mkdirSync('D:/ashdsh/knowledge-bench', { recursive: true });
  fs.writeFileSync('D:/ashdsh/knowledge-bench/report.json', JSON.stringify(out, null, 2), 'utf8');
  console.log('=== 结果 ===');
  console.log('  A 强制作答准确率:', out.summary.A_acc + '%', `(${out.A.right}/${n})`);
  console.log('  B 有把握时准确率:', out.summary.B_acc_answered + '%');
  console.log('  B 主动说不知道:', out.summary.B_abstain + '%');
  console.log('  B 自信答错:', out.summary.B_hallucination, '题');
})();