// 抽選ロジックの検証スクリプト(index.html の core 部分をそのまま読み込んで使う)
// 実行: node verify.js [試行回数]
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!m) { console.error('core スクリプトが見つかりません'); process.exit(1); }
const core = new Function(m[1] + '\nreturn { TEAMS, BLOCKS, POD_FIXED, POD1_IDS, draw, checkResult };')();
const { TEAMS, BLOCKS, POD_FIXED, POD1_IDS, draw, checkResult } = core;

const N = Number(process.argv[2]) || 5000;
let bad = 0, maxTries = 0, sumTries = 0;
const nonPod = TEAMS.filter(t => !POD1_IDS.includes(t.id));
// 各チームが各ブロックに入った回数
const inBlock = new Map(nonPod.map(t => [t.id, BLOCKS.map(() => 0)]));
// 近藤研(7)のブロック内番号の分布(番号 1〜6)
const numHist = [0, 0, 0, 0, 0, 0, 0];

for (let s = 0; s < N; s++) {
  const r = draw('test-' + s);
  const c = checkResult(r);
  if (!c.ok) { bad++; console.log('NG', s, c.problems); }
  maxTries = Math.max(maxTries, r.tries);
  sumTries += r.tries;
  r.blocks.forEach((list, i) => {
    list.forEach((t, k) => {
      if (inBlock.has(t.id)) inBlock.get(t.id)[i]++;
      if (t.id === 7) numHist[k + 1]++;
    });
  });
}

console.log(`試行 ${N} 回 / 検査NG ${bad} 回`);
console.log(`並べ直しの回数: 平均 ${(sumTries / N).toFixed(2)} / 最大 ${maxTries}`);

// POD以外の22チームが、各ブロックに入る割合(各ブロックの空き枠 ÷ 22 が目安)
const freeSlots = BLOCKS.map(b => b.size - (POD_FIXED[b.name] !== undefined ? 1 : 0));
console.log('POD以外のチームが各ブロックに入る割合(%)  A,B,C,D,E の順');
console.log('  目安(空き枠÷22):', freeSlots.map(n => (100 * n / nonPod.length).toFixed(1).padStart(5)).join(' '));
BLOCKS.forEach((b, i) => {
  const ps = nonPod.map(t => inBlock.get(t.id)[i] / N * 100);
  console.log(`  ${b.name}ブロック: 最小 ${Math.min(...ps).toFixed(1)} / 最大 ${Math.max(...ps).toFixed(1)}`);
});

console.log('近藤研のブロック内番号の分布(%)  1〜6番の順:',
  numHist.slice(1).map(n => (100 * n / N).toFixed(1).padStart(5)).join(' '));

// 再現性: 同じシードなら同じ結果、別シードなら(ほぼ)別の結果
const ids = r => JSON.stringify(r.blocks.map(l => l.map(t => t.id)));
console.log('同じシードで同じ結果:', ids(draw('same')) === ids(draw('same')),
  ' / 別シードで別の結果:', ids(draw('same')) !== ids(draw('other')));

// エラー処理: 枠の合計が合わないとき
try { draw('x', TEAMS, BLOCKS.map((b, i) => i === 0 ? { ...b, size: 7 } : b)); console.log('枠の合計エラー: 出ない(NG)'); }
catch (e) { console.log('枠の合計が27のとき:', e.message); }

process.exit(bad ? 1 : 0);
