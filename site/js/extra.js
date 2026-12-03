export const TONE_COLORS = { 1: 'var(--t1)', 2: 'var(--t2)', 3: 'var(--t3)', 4: 'var(--t4)', 5: 'var(--t5)' };
// Silbenreihen: [Hanzi, Ton] – Sprachausgabe liest das Zeichen vor.
export const TONE_SETS = [
  { base: 'ma', items: [['妈', 1], ['麻', 2], ['马', 3], ['骂', 4]] },
  { base: 'shi', items: [['诗', 1], ['时', 2], ['使', 3], ['是', 4]] },
  { base: 'yi', items: [['衣', 1], ['移', 2], ['椅', 3], ['意', 4]] },
  { base: 'wen', items: [['温', 1], ['文', 2], ['稳', 3], ['问', 4]] },
  { base: 'tang', items: [['汤', 1], ['糖', 2], ['躺', 3], ['烫', 4]] },
  { base: 'bao', items: [['包', 1], ['薄', 2], ['宝', 3], ['抱', 4]] },
  { base: 'fu', items: [['夫', 1], ['福', 2], ['府', 3], ['父', 4]] },
  { base: 'ji', items: [['鸡', 1], ['急', 2], ['几', 3], ['记', 4]] },
  { base: 'qi', items: [['七', 1], ['骑', 2], ['起', 3], ['气', 4]] },
  { base: 'shu', items: [['书', 1], ['熟', 2], ['数', 3], ['树', 4]] },
  { base: 'xi', items: [['西', 1], ['席', 2], ['洗', 3], ['细', 4]] },
  { base: 'ying', items: [['英', 1], ['银', 2], ['影', 3], ['硬', 4]] }
];
export const SANDHI = [
  { t: 'Dritter Ton vor drittem Ton', rule: '3 + 3 → 2 + 3. Die erste Silbe wird wie 2. Ton gesprochen, geschrieben bleibt das Tonzeichen für den 3. Ton.', ex: [['你好', 'nǐ hǎo', 'sprich: ní hǎo', 'Hallo'], ['很好', 'hěn hǎo', 'sprich: hén hǎo', 'sehr gut'], ['水果', 'shuǐ guǒ', 'sprich: shuí guǒ', 'Obst']] },
  { t: '不 (bù) vor 4. Ton', rule: 'Vor einer Silbe im 4. Ton wird 不 zu bú (2. Ton). Sonst bleibt es bù.', ex: [['不是', 'bù shì', 'sprich: bú shì', 'nicht sein'], ['不去', 'bù qù', 'sprich: bú qù', 'nicht gehen'], ['不好', 'bù hǎo', 'bleibt bù', 'nicht gut']] },
  { t: '一 (yī) – drei Regeln', rule: 'Allein, als Zahl oder Ordnungszahl bleibt yī (1. Ton). Vor dem 4. Ton wird es yí (2. Ton), vor 1., 2. und 3. Ton yì (4. Ton).', ex: [['一个', 'yī gè', 'sprich: yí gè', 'ein(e)'], ['一天', 'yì tiān', 'sprich: yì tiān', 'ein Tag'], ['第一', 'dì yī', 'bleibt yī', 'erste(r)']] }
];
export const TONES = [
  { n: 1, name: '1. Ton – hoch und eben', mark: 'ā', desc: 'Hoch, gleichbleibend, wie ein gehaltener Ton.', ex: ['mā 妈 Mutter'], path: 'M10 10 L90 10' },
  { n: 2, name: '2. Ton – steigend', mark: 'á', desc: 'Von mittel nach hoch, wie bei einer Frage: „Hä?“', ex: ['má 麻 Hanf'], path: 'M10 55 L90 10' },
  { n: 3, name: '3. Ton – fallend-steigend', mark: 'ǎ', desc: 'Tief, fällt kurz ab und steigt leicht. Vor einer weiteren Silbe nur tief („halber 3. Ton“).', ex: ['mǎ 马 Pferd'], path: 'M10 35 Q35 95 55 80 T90 30' },
  { n: 4, name: '4. Ton – fallend', mark: 'à', desc: 'Von hoch nach tief, kurz und bestimmt, wie ein Befehl.', ex: ['mà 骂 schimpfen'], path: 'M10 10 L90 90' },
  { n: 5, name: 'Neutraler Ton', mark: 'a', desc: 'Kurz, leicht, ohne Zeichen. Die Tonhöhe richtet sich nach der Silbe davor (z. B. 妈妈 māma, 吗 ma).', ex: ['ma 吗 Fragepartikel'], path: 'M10 60 L45 60' }
];
export const RADICALS = [
  ['亻', 'rén', 'Mensch', '你他住休做'], ['氵', 'shuǐ', 'Wasser', '洗汉游没漂'], ['扌', 'shǒu', 'Hand', '打找报'],
  ['口', 'kǒu', 'Mund', '吃喝吗吧叫唱'], ['艹', 'cǎo', 'Pflanze', '茶菜药苹'], ['木', 'mù', 'Baum, Holz', '本桌椅杯'],
  ['日', 'rì', 'Sonne, Tag', '明时晴早星'], ['月', 'yuè', 'Mond / Fleisch', '明有服期朋'], ['女', 'nǚ', 'Frau', '好妈姐妹她姓'],
  ['心 / 忄', 'xīn', 'Herz, Gefühl', '想忙快怎'], ['讠', 'yán', 'Sprache', '请说谁谢认读'], ['饣', 'shí', 'Essen', '饭馆'],
  ['钅', 'jīn', 'Metall', '钱铅'], ['辶', 'chuò', 'Gehen, Weg', '这过还近远进送'], ['门', 'mén', 'Tür, Tor', '问间门'],
  ['宀', 'mián', 'Dach', '家客'], ['火 / 灬', 'huǒ', 'Feuer', '热点'], ['雨', 'yǔ', 'Regen', '雪'],
  ['目', 'mù', 'Auge', '看睡眼'], ['马', 'mǎ', 'Pferd', '吗妈'], ['犭', 'quǎn', 'Tier (Hund)', '狗'],
  ['衤', 'yī', 'Kleidung', '衣'], ['纟', 'sī', 'Seide, Faden', '红给'], ['足 / 𧾷', 'zú', 'Fuß', '跑跳踢'], ['贝', 'bèi', 'Muschel, Geld', '贵买卖']
];
export const STROKE_RULES = [
  'Von links nach rechts.', 'Von oben nach unten.', 'Waagerecht vor senkrecht (十).', 'Links-Abstrich (丿) vor Rechts-Abstrich (乀) (人).',
  'Von außen nach innen (月).', 'Mittig vor den Seiten (小).', 'Umschließende Rahmen zuerst, Inhalt dann, Boden zuletzt (国 日).', 'Durchgehende senkrechte Striche zuletzt (中 事).'
];
