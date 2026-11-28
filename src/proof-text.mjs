const en = {
  game: 'Sum Trail',
  proof: 'Overview', restart: 'Restart', matchedLines: 'Matched lines',
  matchedLabel: 'Matched rows and columns', steps: 'Steps', stepsLabel: 'Steps in this proof',
  next: 'Next sheet', controls: 'Game controls', move: 'Move',
  left: 'Move left', up: 'Move up', down: 'Move down', right: 'Move right',
  undo: 'Undo', undoTitle: 'Undo the last move', flip: 'Flip', hide: 'Hide hints', show: 'Show hints',
  rules: 'Rules', close: 'Close', enter: 'Enter', sound: 'Sound',
  language: '中文', alternateLang: 'zh-CN', languageLabel: '切换到简体中文',
  charcoal: '+ Charcoal', moonWhite: '− Moon white', toMinus: 'Flip to −', toPlus: 'Flip to +',
  localLabel: 'Three-by-three print and its row and column clues', fullLabel: 'Full print and its row and column clues',
  complete: 'Sheet complete', feed: 'Every row and column matches. Feed the next sheet.',
  preparing: 'Every row and column matches. Preparing the next sheet.',
  readProof: 'Read the whole proof',
  readMargins: 'The top shows column clues. The left shows row clues. Read each run in order and leave a blank between runs.',
  cluesMatch: 'The clues match', reachExit: 'Reach Exit along the tiles you already stamped.',
  unfinished: 'The proof is unfinished', fixProof: 'Check the rows and columns with M. Undo lifts your last stamp.',
  matchMargins: 'Match the margins',
  basicHelp: 'Each clue is the sum of a group of touching stamps. Hold M for all clues. Use Undo if you make a mistake.',
  canvas: { columns: 'COLS →', rows: 'ROWS ↓', exit: 'EXIT' },
  lesson: [
    {
      flip: 'Flip to moon white',
      why: 'The row needs −1. Your first mark is +1, so the next tile needs −2. Tap Shift or use the round flip button.',
      title: 'Stamp −2', how: 'Move right. The +1 and −2 sit together and make the row’s −1.',
    },
    {
      flip: 'Flip back to charcoal',
      why: 'This column needs −1. Its existing −2 needs a +1 underneath. Tap Shift or use the round flip button.',
      title: 'Complete the column', how: 'Move down to stamp +1. Each mark counts in its row and its column.',
    },
    {
      flip: 'Use charcoal for the exit tile', why: 'The exit needs a +2. Tap Shift or use the round flip button.',
      title: 'Print the exit tile', how: 'Move right onto Exit to finish when every row and column matches. Undo lifts your last stamp.',
    },
  ],
  rulesIntro: 'Walk across the grid, leaving positive and negative stamps that match the clues along the edges. Finish on Exit.',
  rulesSections: [
    {
      title: 'Choose the sign before you move', image: 'stamp',
      paragraphs: [
        'Move with the arrow keys or the directional pad. The first visit stamps the tile’s number with the selected sign. Tap Shift by itself or the round Flip button to switch between charcoal (+) and moon white (−).',
        'You start on a positive stamp. Revisiting a tile costs one step and keeps its stamp. Press Z or tap Undo to step back and erase any stamp that move added.',
      ],
      alt: 'A row clue of −1 beside two neighboring tiles stamped +1 and −2.',
      caption: 'In the tutorial, turn the next 2 into −2. The pair adds up to −1, the clue on the left.',
    },
    {
      title: 'Add each group of stamps', image: 'groups',
      paragraphs: [
        'Hold M or hold Overview to see the whole grid. Read rows from the left and columns from the top. Each clue number gives the sum of one group of neighboring stamps. Each stamp counts in both directions.',
        'Leave at least one blank tile between groups. Blank tiles still show their original numbers. A 0 calls for a group that adds up to zero. A dash (—) means the whole line stays blank.',
      ],
      alt: 'The row clue reads +5, −2. The tiles show +3, +2, an unvisited 3, −2, and an unvisited 1.',
      caption: 'The +3 and +2 make the first group, +5. Leave the middle 3 unvisited so the −2 stays in its own group.',
    },
    {
      title: 'Match every line and reach Exit', image: 'finish-en',
      paragraphs: [
        'Matched lines counts the rows and columns that fit their clues. You finish when you stand on Exit and every line matches. The Exit stamp counts, and you can keep playing if you reach Exit early.',
        'There is no move limit. The result shows how many steps you took on that sheet.',
      ],
      alt: 'The completed tutorial shows 8/8 matched lines, the player on Exit, and a result of 3 steps.',
      caption: 'All 8 lines match, and the square is on Exit. This sheet took 3 steps.',
    },
  ],
};

const zh = {
  game: '算路',
  proof: '全图', restart: '重开', matchedLines: '已对上线索',
  matchedLabel: '已对上的行列数', steps: '步数', stepsLabel: '本张印单的步数',
  next: '下一张', controls: '游戏操作', move: '移动',
  left: '向左走', up: '向上走', down: '向下走', right: '向右走',
  undo: '撤回', undoTitle: '撤回上一步', flip: '翻面', hide: '隐藏提示', show: '显示提示',
  rules: '规则', close: '关闭', enter: '回车', sound: '音效',
  language: 'EN', alternateLang: 'en', languageLabel: 'Switch to English',
  charcoal: '+ 炭黑', moonWhite: '− 月白', toMinus: '翻到月白', toPlus: '翻到炭黑',
  localLabel: '九格印面及对应的行列线索', fullLabel: '整张印单及全部行列线索',
  complete: '印单完成', feed: '每行每列都对上了。可以印下一张。',
  preparing: '每行每列都对上了。下一张纸正在送来。',
  readProof: '查看整张印单',
  readMargins: '上边是列线索，左边是行线索。按顺序看每一段，两段之间至少留一格空白。',
  cluesMatch: '行列都对上了', reachExit: '沿着已经印过的格子走到出口。',
  unfinished: '印单还没完成', fixProof: '按住 M 检查行列。点「撤回」可以退一步，擦掉新盖的印。',
  matchMargins: '对上行列线索',
  basicHelp: '每个线索是一段相连印记的和。按住 M 看整张印单，踩错可以撤回。',
  canvas: { columns: '列 →', rows: '行 ↓', exit: '出口' },
  lesson: [
    {
      flip: '翻到月白面',
      why: '这一行要 −1。起点已印 +1，下一格要印 −2。单按 Shift 或点圆形翻面键。',
      title: '盖下 −2', how: '向右走，两格连在一起，+1 − 2 等于 −1。',
    },
    {
      flip: '翻回炭黑面',
      why: '这一列要 −1。已有 −2，它下面要印 +1。单按 Shift 或点圆形翻面键。',
      title: '对上这一列', how: '向下走，盖下 +1。每个印记同时算进它所在的行和列。',
    },
    {
      flip: '用炭黑印出口', why: '出口这格要印 +2。单按 Shift 或点圆形翻面键。',
      title: '给出口盖印', how: '向右走到出口。行列都对上就完成，踩错可以撤回。',
    },
  ],
  rulesIntro: '用脚印把格子的数字印成正数或负数。所有行列都符合线索，方块也站在出口，就算完成。',
  rulesSections: [
    {
      title: '先选正负，再落脚', image: 'stamp',
      paragraphs: [
        '用键盘方向键或屏幕上的十字键移动。第一次踩到一格就给它盖印。单按 Shift 或点圆形翻面键切换。炭黑印正数，月白印负数。',
        '起点已印成正数。回踩算一步，原来的印保留。踩错按 Z 或点「撤回」，退回上一格，擦掉上一步新盖的印。',
      ],
      alt: '左侧行线索是 −1，右边两个相邻的格子分别盖了 +1 和 −2。',
      caption: '教学图里，先翻到月白，再往右踩 2。两格相加，+1 − 2 = −1，正好对上左侧线索。',
    },
    {
      title: '挨着的印记加成一段', image: 'groups',
      paragraphs: [
        '按住 M 或「全图」看整盘。左边是行线索，从左往右看。上边是列线索，从上往下看。一个线索数字对应一段相连印记的和。每个印记同时算进行和列。',
        '两段之间至少空一格。只显示原数字的格子还没盖印。0 要盖出一段合计为零的印记。— 表示整行或整列留空。',
      ],
      alt: '左侧线索是 +5、−2。这行依次是 +3、+2、未踩的 3、−2、未踩的 1。',
      caption: '图中 +3 和 +2 连成第一段，合计 +5。中间的 3 要留空，右边的 −2 才单独算一段。',
    },
    {
      title: '行列全对，到出口完成', image: 'finish-zh-CN',
      paragraphs: [
        '上方的「已对上线索」显示当前有多少行和列符合要求。站上出口时，所有行和列都对上就完成，出口这一步盖下的印也算。先到了出口，可以继续走。',
        '没有步数上限，结算会显示这张印单用了几步。',
      ],
      alt: '教学结算画面显示线索 8/8，方块站在出口里，步数为 3。',
      caption: '图里 8 条线索全对，方块也在出口里。这张用了 3 步。',
    },
  ],
};

export const proofText = Object.freeze({ en, 'zh-CN': zh });
