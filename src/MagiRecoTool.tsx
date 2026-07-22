import React, { useState, useEffect, useCallback, useMemo } from 'react';

const useIsDark = () => {
  const [isDark, setIsDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isDark;
};

// ── Magia Record theme colors ──
const MR = {
  purple: '#9333EA',
  purpleLight: '#C084FC',
  purpleDark: '#6B21A8',
  purpleDeep: '#581C87',
  pink: '#EC4899',
  pinkLight: '#F9A8D4',
  magenta: '#D946EF',
  bgDark: '#0C0816',
  cardDark: 'rgba(139, 92, 246, 0.07)',
  cardLight: 'rgba(139, 92, 246, 0.04)',
  borderDark: 'rgba(139, 92, 246, 0.18)',
  borderLight: 'rgba(139, 92, 246, 0.12)',
  green: '#10B981',
  rose: '#F43F5E',
  gold: '#F59E0B',
};

const NORMAL_COST_PER_G = 50 / 32.6; // ベース約32.6G/50枚
const AT_NET_PER_G = 2.6; // AT純増約2.6枚/G

// ── Types ──
type MainTab = 'total' | 'normal' | 'rush' | 'suggest' | 'reference';
type SuggestionTab = 'bb_end' | 'at_end' | 'plate' | 'voice' | 'episode' | 'story' | 'ending';

const MAIN_TABS: { id: MainTab; label: string }[] = [
  { id: 'total', label: '総合' },
  { id: 'normal', label: '通常' },
  { id: 'rush', label: 'Rush' },
  { id: 'suggest', label: '示唆' },
  { id: 'reference', label: '参考' },
];

const SUGGESTION_TABS: { id: SuggestionTab; label: string }[] = [
  { id: 'bb_end', label: 'BB終了画面' },
  { id: 'at_end', label: 'AT終了画面' },
  { id: 'plate', label: 'プレート' },
  { id: 'voice', label: 'ボイス' },
  { id: 'episode', label: 'エピソード' },
  { id: 'story', label: 'ストーリー' },
  { id: 'ending', label: 'EDカード' },
];

// ── Setting difference data ──
interface SettingDiffEntry {
  title: string;
  note?: string;
  columns: string[];
  rows: { setting: number; values: string[] }[];
}

const SETTING_DIFFS: Record<string, SettingDiffEntry> = {
  weak_cherry: {
    title: '弱チェリー出現率',
    note: '高低判別 1/55、設定6狙い 1/50 目安',
    columns: ['確率'],
    rows: [
      { setting: 1, values: ['1/60.0'] },
      { setting: 2, values: ['1/57.7'] },
      { setting: 3, values: ['1/55.5'] },
      { setting: 4, values: ['1/53.5'] },
      { setting: 5, values: ['1/51.7'] },
      { setting: 6, values: ['1/50.0'] },
    ],
  },
  bb_count: {
    title: 'ボーナス初当り合算',
    columns: ['確率'],
    rows: [
      { setting: 1, values: ['1/240.6'] },
      { setting: 2, values: ['1/236.1'] },
      { setting: 3, values: ['1/222.8'] },
      { setting: 4, values: ['1/208.5'] },
      { setting: 5, values: ['1/195.1'] },
      { setting: 6, values: ['1/184.3'] },
    ],
  },
  at_hit: {
    title: 'AT初当り確率',
    columns: ['確率'],
    rows: [
      { setting: 1, values: ['1/654.6'] },
      { setting: 2, values: ['1/633.4'] },
      { setting: 3, values: ['1/571.8'] },
      { setting: 4, values: ['1/516.6'] },
      { setting: 5, values: ['1/456.5'] },
      { setting: 6, values: ['1/416.7'] },
    ],
  },
  cz_magia: {
    title: 'CZ当選率 (非さなモード時)',
    note: 'さなモード時は全設定共通50.0%',
    columns: ['マギアCZ', '黒江CZ'],
    rows: [
      { setting: 1, values: ['19.9%', '0.4%'] },
      { setting: 2, values: ['22.3%', '0.4%'] },
      { setting: 3, values: ['24.6%', '0.4%'] },
      { setting: 4, values: ['27.3%', '0.8%'] },
      { setting: 5, values: ['30.1%', '0.8%'] },
      { setting: 6, values: ['32.8%', '0.8%'] },
    ],
  },
  cz_kuroe: {
    title: '黒江チャレンジ当選率 (非さなモード時)',
    columns: ['確率'],
    rows: [
      { setting: 1, values: ['0.4%'] },
      { setting: 2, values: ['0.4%'] },
      { setting: 3, values: ['0.4%'] },
      { setting: 4, values: ['0.8%'] },
      { setting: 5, values: ['0.8%'] },
      { setting: 6, values: ['0.8%'] },
    ],
  },
  mitama_at: {
    title: 'みたまRB -> AT当選率',
    note: '報酬「ウワサ発展」選択時',
    columns: ['Lv2', 'Lv3'],
    rows: [
      { setting: 1, values: ['0.8%', '5.1%'] },
      { setting: 2, values: ['1.2%', '6.3%'] },
      { setting: 3, values: ['2.3%', '7.8%'] },
      { setting: 4, values: ['4.7%', '9.4%'] },
      { setting: 5, values: ['6.3%', '10.9%'] },
      { setting: 6, values: ['7.8%', '12.5%'] },
    ],
  },
  highprob: {
    title: '高確移行率 (有利区間移行/AT終了後)',
    columns: ['+10G', '+20G', '+30G', '合算'],
    rows: [
      { setting: 1, values: ['14.1%', '7.8%', '3.1%', '25.0%'] },
      { setting: 2, values: ['14.1%', '7.8%', '3.1%', '25.0%'] },
      { setting: 3, values: ['15.6%', '8.6%', '3.5%', '27.7%'] },
      { setting: 4, values: ['16.4%', '9.0%', '3.9%', '29.3%'] },
      { setting: 5, values: ['17.2%', '9.4%', '3.9%', '30.5%'] },
      { setting: 6, values: ['18.8%', '10.2%', '4.7%', '33.7%'] },
    ],
  },
  highprob_bb: {
    title: '高確移行率 (BB終了後)',
    columns: ['+10G', '+20G', '+30G', '合算'],
    rows: [
      { setting: 1, values: ['18.8%', '13.3%', '1.6%', '33.7%'] },
      { setting: 2, values: ['18.8%', '13.3%', '1.6%', '33.7%'] },
      { setting: 3, values: ['20.3%', '14.1%', '2.0%', '36.4%'] },
      { setting: 4, values: ['22.7%', '15.6%', '2.3%', '40.6%'] },
      { setting: 5, values: ['25.0%', '17.2%', '3.1%', '45.3%'] },
      { setting: 6, values: ['27.3%', '18.8%', '3.9%', '50.0%'] },
    ],
  },
  mode: {
    title: '魔法少女モード移行率',
    note: '有利区間移行時/AT終了時',
    columns: ['いろは', 'やちよ', '鶴乃', 'さな', 'フェリシア', '黒江'],
    rows: [
      { setting: 1, values: ['75.0%', '5.5%', '5.5%', '5.5%', '5.5%', '3.1%'] },
      { setting: 2, values: ['73.4%', '6.3%', '5.5%', '6.3%', '5.5%', '3.1%'] },
      { setting: 3, values: ['68.4%', '6.3%', '7.8%', '6.3%', '7.8%', '3.5%'] },
      { setting: 4, values: ['61.7%', '9.4%', '7.8%', '9.4%', '7.8%', '3.9%'] },
      { setting: 5, values: ['54.7%', '9.4%', '10.9%', '9.4%', '10.9%', '4.7%'] },
      { setting: 6, values: ['50.0%', '10.9%', '10.9%', '10.9%', '10.9%', '6.3%'] },
    ],
  },
  episode: {
    title: 'エピソードBB キャラ振り分け',
    note: '黒江チャレンジ非経由時',
    columns: ['やちよ', '鶴乃', 'さな', 'フェリシア', '黒江'],
    rows: [
      { setting: 1, values: ['28.1%', '28.1%', '21.9%', '21.9%', '0.1%'] },
      { setting: 2, values: ['32.7%', '23.4%', '21.9%', '21.9%', '0.1%'] },
      { setting: 3, values: ['23.4%', '31.3%', '21.9%', '21.9%', '1.6%'] },
      { setting: 4, values: ['28.1%', '15.6%', '31.3%', '23.4%', '1.6%'] },
      { setting: 5, values: ['17.2%', '21.9%', '23.4%', '31.3%', '6.3%'] },
      { setting: 6, values: ['23.4%', '14.1%', '31.3%', '25.0%', '6.3%'] },
    ],
  },
  strong_cherry_bonus: {
    title: '強チェリー ボーナス当選率',
    note: '全設定共通 (出現率 1/327.7) — 鶴乃モード時は優遇テーブル適用',
    columns: ['基本', '鶴乃モード'],
    rows: [
      { setting: 1, values: ['12.5%', '50.0%'] },
      { setting: 2, values: ['12.5%', '50.0%'] },
      { setting: 3, values: ['12.5%', '50.0%'] },
      { setting: 4, values: ['12.5%', '50.0%'] },
      { setting: 5, values: ['12.5%', '50.0%'] },
      { setting: 6, values: ['12.5%', '50.0%'] },
    ],
  },
  strong_cherry_bonus_hk: {
    title: '強チェリー ボーナス当選率 (高確)',
    note: '全設定共通',
    columns: ['基本', '鶴乃モード'],
    rows: [
      { setting: 1, values: ['25.0%', '80.1%'] },
      { setting: 2, values: ['25.0%', '80.1%'] },
      { setting: 3, values: ['25.0%', '80.1%'] },
      { setting: 4, values: ['25.0%', '80.1%'] },
      { setting: 5, values: ['25.0%', '80.1%'] },
      { setting: 6, values: ['25.0%', '80.1%'] },
    ],
  },
  chance_bonus: {
    title: 'チャンス目 ボーナス当選率',
    note: '全設定共通 (出現率 1/256.0) — フェリシアモード時はB=優遇テーブル。A/Bの当選率自体は同じ、モード×変身演出の対応役がB(フェリシア対応)',
    columns: ['基本', 'フェリシア'],
    rows: [
      { setting: 1, values: ['10.2%', '40.2%'] },
      { setting: 2, values: ['10.2%', '40.2%'] },
      { setting: 3, values: ['10.2%', '40.2%'] },
      { setting: 4, values: ['10.2%', '40.2%'] },
      { setting: 5, values: ['10.2%', '40.2%'] },
      { setting: 6, values: ['10.2%', '40.2%'] },
    ],
  },
  chance_bonus_hk: {
    title: 'チャンス目 ボーナス当選率 (高確)',
    note: '全設定共通',
    columns: ['基本', 'フェリシア'],
    rows: [
      { setting: 1, values: ['20.3%', '75.0%'] },
      { setting: 2, values: ['20.3%', '75.0%'] },
      { setting: 3, values: ['20.3%', '75.0%'] },
      { setting: 4, values: ['20.3%', '75.0%'] },
      { setting: 5, values: ['20.3%', '75.0%'] },
      { setting: 6, values: ['20.3%', '75.0%'] },
    ],
  },
  yachiyo_multiplier: {
    title: 'やちよモード ポイント倍率抽選',
    note: '弱チェリー成立時 (カッコ内=非やちよモード)',
    columns: ['非当選', '2倍', '3倍', '5倍', '10倍'],
    rows: [
      { setting: 1, values: ['66.4%(87.5%)', '22.7%(7.8%)', '6.3%(3.1%)', '3.1%(1.2%)', '1.6%(0.4%)'] },
      { setting: 2, values: ['66.4%(87.5%)', '22.7%(7.8%)', '6.3%(3.1%)', '3.1%(1.2%)', '1.6%(0.4%)'] },
      { setting: 3, values: ['66.4%(87.5%)', '22.7%(7.8%)', '6.3%(3.1%)', '3.1%(1.2%)', '1.6%(0.4%)'] },
      { setting: 4, values: ['66.4%(87.5%)', '22.7%(7.8%)', '6.3%(3.1%)', '3.1%(1.2%)', '1.6%(0.4%)'] },
      { setting: 5, values: ['66.4%(87.5%)', '22.7%(7.8%)', '6.3%(3.1%)', '3.1%(1.2%)', '1.6%(0.4%)'] },
      { setting: 6, values: ['66.4%(87.5%)', '22.7%(7.8%)', '6.3%(3.1%)', '3.1%(1.2%)', '1.6%(0.4%)'] },
    ],
  },
  at_direct: {
    title: 'AT直撃確率',
    note: '公式非公表 — 大量実戦値(20万G規模)からの推定。リセット後初回ATまでは直撃率が大幅優遇（朝イチ直撃は判別に使えない）',
    columns: ['通常時', 'リセット後'],
    rows: [
      { setting: 1, values: ['約1/25,000', '約1/3,700'] },
      { setting: 2, values: ['—', '—'] },
      { setting: 3, values: ['—', '—'] },
      { setting: 4, values: ['—', '約1/3,000'] },
      { setting: 5, values: ['高設定優遇', '高設定優遇'] },
      { setting: 6, values: ['設5の倍以上', '高設定優遇'] },
    ],
  },
  at_pullback: {
    title: 'AT引き戻し確率',
    note: '公式非公表 — 高設定のみ出現確認。AT後即ヤメ厳禁（70G付近で突如告知パターンあり）。引き戻し時はマギアアタックからスタート、ストーリーカウント引継ぎ',
    columns: ['引き戻し率'],
    rows: [
      { setting: 1, values: ['ほぼ0%'] },
      { setting: 2, values: ['ほぼ0%'] },
      { setting: 3, values: ['ほぼ0%'] },
      { setting: 4, values: ['低確率'] },
      { setting: 5, values: ['約14%'] },
      { setting: 6, values: ['約14%'] },
    ],
  },
  yachiyo_multiplier_hk: {
    title: 'やちよモード ポイント倍率 (高確時)',
    note: '高確・弱チェリー成立時 (カッコ内=非やちよモード)',
    columns: ['非当選', '2倍', '3倍', '5倍', '10倍'],
    rows: [
      { setting: 1, values: ['33.2%(59.0%)', '44.9%(34.4%)', '12.5%(4.7%)', '6.3%(1.6%)', '3.1%(0.4%)'] },
      { setting: 2, values: ['33.2%(59.0%)', '44.9%(34.4%)', '12.5%(4.7%)', '6.3%(1.6%)', '3.1%(0.4%)'] },
      { setting: 3, values: ['33.2%(59.0%)', '44.9%(34.4%)', '12.5%(4.7%)', '6.3%(1.6%)', '3.1%(0.4%)'] },
      { setting: 4, values: ['33.2%(59.0%)', '44.9%(34.4%)', '12.5%(4.7%)', '6.3%(1.6%)', '3.1%(0.4%)'] },
      { setting: 5, values: ['33.2%(59.0%)', '44.9%(34.4%)', '12.5%(4.7%)', '6.3%(1.6%)', '3.1%(0.4%)'] },
      { setting: 6, values: ['33.2%(59.0%)', '44.9%(34.4%)', '12.5%(4.7%)', '6.3%(1.6%)', '3.1%(0.4%)'] },
    ],
  },
};

const COUNTER_DIFF_MAP: Record<string, string> = {
  weak_cherry: 'weak_cherry',
  bb_count: 'bb_count',
  at_hit: 'at_hit',
  at_direct: 'at_direct',
  at_pullback: 'at_pullback',
  cz_magia: 'cz_magia',
  cz_kuroe: 'cz_kuroe',
  mitama_at: 'mitama_at',
  mode_iroha: 'mode',
  mode_yachiyo: 'mode',
  mode_tsuruno: 'mode',
  mode_sana: 'mode',
  mode_felicia: 'mode',
  mode_kuroe: 'mode',
};

const KOYAKU_THEORETICAL: Record<string, string> = {
  weak_cherry: '1/60.0~50.0',
  strong_cherry: '1/327.7',
  suika: '1/79.9',
  chance_a: '1/256.0 (合算)',
  chance_b: '1/256.0 (合算)',
  mid_cherry: '-',
};

// ── Suggestion data ──
const BB_END_SCREENS = [
  { id: 'iroha_felicia', label: 'いろは&フェリシア', hint: '設定3・5・6示唆' },
  { id: 'iroha_sana', label: 'いろは&さな', hint: '設定2・4・6示唆' },
  { id: 'iroha_yachiyo_tsuruno', label: 'いろは&やちよ&鶴乃', hint: '高設定示唆(弱)' },
  { id: 'iroha_yachiyo_momoko', label: 'いろは&やちよ&ももこチーム', hint: '高設定示唆(強)' },
  { id: 'swimsuit', label: '水着みかづき荘', hint: '設定2以上濃厚' },
  { id: '2nd_season', label: '2nd Season キービジュアル', hint: '設定4以上濃厚' },
  { id: '1st_season', label: '1st Season キービジュアル', hint: '設定5以上濃厚' },
  { id: 'small_kyubey', label: '小さいキュゥべえ', hint: '設定6濃厚' },
];

const AT_END_SCREENS = [
  { id: 'castle', label: '城背景', hint: '基本パターン' },
  { id: 'magius', label: 'マギウスメンバー', hint: '設定3・5・6示唆' },
  { id: 'mikazuki', label: 'みかづき荘メンバー', hint: '設定2・4・6示唆' },
  { id: 'madoka_iroha', label: 'まどか&いろは', hint: '設定6濃厚' },
];

const PLATE_COLORS = [
  { id: 'bronze', label: '銅', hint: '設定2以上濃厚' },
  { id: 'silver', label: '銀', hint: '設定3以上濃厚' },
  { id: 'gold', label: '金', hint: '設定4以上濃厚' },
  { id: 'hanabi', label: '花火柄', hint: '設定5以上濃厚' },
  { id: 'rainbow', label: '虹', hint: '設定6濃厚' },
];

const VOICE_TYPES = [
  { id: 'v1', label: '(1)運命を変えたいなら~', hint: '基本パターン [非AT] デフォルト / [AT] デフォルト' },
  { id: 'v2', label: '(2)この町で魔法少女は~', hint: '[非AT] 300pt以内示唆 / [AT] 浅いG数示唆' },
  { id: 'v3', label: '(3)お姉ちゃんにはまだ~', hint: '[非AT] 深いpt選ばれにくい / [AT] 100G以内期待度UP' },
  { id: 'v4', label: '(4)お姉ちゃんが幸せを~', hint: '[非AT] ③より優遇 / [AT] 150G以内濃厚' },
  { id: 'v5', label: '(5)奇跡って~', hint: '[非AT] 300pt以内(強) / [AT] 50G以内濃厚 *設定5のみ確認' },
];

const EPISODE_CHARS = [
  { id: 'yachiyo', label: 'やちよ', hint: '設定2で出やすい (非CZ経由時)' },
  { id: 'tsuruno', label: '鶴乃', hint: '設定3で出やすい (非CZ経由時)' },
  { id: 'sana', label: 'さな', hint: '設定4・6で出やすい (非CZ経由時)' },
  { id: 'felicia', label: 'フェリシア', hint: '設定5で出やすい (非CZ経由時)' },
  { id: 'kuroe_cz', label: '黒江 (CZ経由)', hint: '黒江チャレンジ成功時は必ず黒江EP → 設定差なし' },
  { id: 'kuroe', label: '黒江 (非CZ経由)', hint: '設定5・6期待大 (設1-2: 0.1% / 設3-4: 1.6% / 設5-6: 6.3%)' },
  { id: 'iroha', label: 'いろは', hint: 'ドッペルモード濃厚' },
  { id: 'ui', label: 'うい', hint: 'ロングフリーズ限定 → ドッペルモード濃厚' },
];

const STORY_PATTERNS = [
  { id: '1a', label: '1 → 2 → 3 → 4 → 5 (昇順)', hint: '奇数設定示唆 [基本]' },
  { id: '1b', label: '1 → 2 → 3 → 5 → 4 (4,5逆)', hint: '奇数+高設定示唆' },
  { id: '2a', label: '2 → 1 → 3 → 4 → 5 (2始)', hint: '偶数設定示唆 [基本]' },
  { id: '2b', label: '2 → 1 → 3 → 5 → 4 (2始+逆)', hint: '偶数+高設定示唆' },
  { id: '5f', label: '5 → 4 → 3 → 2 → 1 (完全降順)', hint: '設定5以上濃厚' },
  { id: '5a', label: '5 → 1 → 2 → 3 → 4 (5始)', hint: '設定1否定' },
  { id: '5b', label: '5 → 2 → 1 → 3 → 4 (5始)', hint: '設定2否定' },
  { id: '5c', label: '5 → 3 → 1 → 2 → 4 (5始)', hint: '設定3否定' },
];

const ENDING_CARDS = [
  { id: 'zekkoh', label: '絶交階段のウワサ', hint: '奇数示唆(弱)' },
  { id: 'machibito', label: 'マチビト馬のウワサ', hint: '偶数示唆(弱)' },
  { id: 'fukurou', label: 'フクロウ幸運水のウワサ', hint: '奇数示唆(強)' },
  { id: 'hitoribocchi', label: 'ひとりぼっちの最果てのウワサ', hint: '偶数示唆(強)' },
  { id: 'kioku', label: '記憶ミュージアムのウワサ', hint: '高設定示唆(弱)' },
  { id: 'mannen', label: '万年桜のウワサ', hint: '高設定示唆(強)' },
  { id: 'iincho', label: '委員長の魔女', hint: '設定1否定+高設定示唆' },
  { id: 'yodaka', label: 'ヨダカの魔女', hint: '設定4否定+高設定示唆' },
  { id: 'butai_gold', label: '舞台装置の魔女(金枠)', hint: '設定4以上濃厚' },
];

// ── Reference data (強示唆/演出期待度) ──
interface RefSection {
  title: string;
  items: { label: string; detail: string }[];
}

const REFERENCE_DATA: RefSection[] = [
  {
    title: 'ソウルジェム停止法則 (前兆中・最重要)',
    items: [
      { label: '第1・2停止 無反応 -> 第3停止でLvUP', detail: '本前兆濃厚 95.4%' },
      { label: 'リプ/ベルでLvUPしない (本来上がるはず)', detail: '本前兆濃厚' },
      { label: 'ソウルジェムが全然昇格しない', detail: '99%' },
      { label: '2段階以上飛ばしてアップ', detail: '100%確定' },
      { label: 'Lv3到達+調整演出連続', detail: '80%以上' },
      { label: '第2停止で演出発動 (法則崩れ)', detail: '超高期待度 (本来1st/3rdで動く)' },
    ],
  },
  {
    title: 'キャラ武器演出 (対応役矛盾=本前兆)',
    items: [
      { label: 'いろは (共通ベル対応)', detail: '予告音+第1停止発生 = 100%確定' },
      { label: 'やちよ (リプレイ対応)', detail: 'リール始動時発生 = 100%確定' },
      { label: 'フェリシア (チャンス目対応)', detail: 'リール始動+弱パターン = 97.8%' },
      { label: '鶴乃 (チェリー対応)', detail: '60.6%' },
      { label: 'さな (スイカ対応)', detail: '60.8%' },
      { label: '強パターン+レア役以外', detail: '99.4%以上' },
      { label: 'まどか変身演出', detail: '中段チェリー濃厚' },
    ],
  },
  {
    title: 'ステップアップ系 (第3停止で最終判定)',
    items: [
      { label: 'さなステップ3 + レア役以外', detail: '本前兆確定' },
      { label: 'さなステップ3 オーロラ(緑)', detail: '本前兆確定' },
      { label: 'やちよモデル強 ステップ1(浴衣)/2(メイド)止まり', detail: '本前兆確定' },
      { label: 'やちよモデル弱 ステップ3(ドレス)', detail: '52.4%' },
      { label: 'マギウス札 ステップ3', detail: '98%以上' },
    ],
  },
  {
    title: '万々歳演出 (品物=対応役、矛盾で確定)',
    items: [
      { label: '桃まん=ハズレ', detail: '対応外の役で矛盾=本前兆確定' },
      { label: '中華クラゲ=リプレイ', detail: '対応外の役で矛盾=本前兆確定' },
      { label: '天津飯=共通ベル', detail: '対応外の役で矛盾=本前兆確定' },
      { label: '麻婆豆腐=チェリー', detail: '対応外の役で矛盾=本前兆確定' },
      { label: 'レバニラ=スイカ', detail: '対応外の役で矛盾=本前兆確定' },
      { label: '四千年定食=チャンス目', detail: '対応外の役で矛盾=本前兆確定' },
      { label: '50点演出 (第3停止発生)', detail: '51.9%' },
    ],
  },
  {
    title: '確定級演出 (発生=ほぼ当確)',
    items: [
      { label: '赤シャッター', detail: '99.2%' },
      { label: 'シャッター4連続', detail: '100%濃厚' },
      { label: 'フラッシュバック「うい」', detail: '100%確定' },
      { label: 'フラッシュバック STEP3発展', detail: '83.8%' },
      { label: 'ステンドグラス 強パターン', detail: '94.5%' },
      { label: '灯花演説 弱/発展/強', detail: '96.2% / 99.0% / 確定' },
      { label: '宝崎線 ういルート弱', detail: '99.6%' },
      { label: '宝崎線 黒江ルート弱', detail: '96.7%' },
      { label: 'プロジェクター演出前兆', detail: '100%' },
    ],
  },
  {
    title: '調整屋移行時の期待度',
    items: [
      { label: 'プロジェクター演出経由', detail: '100%' },
      { label: '発展演出経由', detail: '89.3%' },
      { label: 'みかづき荘経由', detail: '70.4%' },
      { label: 'シャッター(フェイク2回)', detail: '84.7%' },
      { label: 'シャッター(フェイク1回)', detail: '45.3%' },
    ],
  },
  {
    title: 'ウワサバトル (連続演出) 当落',
    items: [
      { label: '記憶ミュージアム', detail: '96.3%' },
      { label: '万年桜のウワサ', detail: 'BB以上濃厚' },
      { label: 'ひとりぼっちの最果て', detail: '36.5%' },
      { label: 'タイトル色 赤', detail: '90%以上' },
      { label: 'タイトル色 花火柄', detail: '98%以上' },
    ],
  },
  {
    title: '変身演出 (対応役矛盾=本前兆)',
    items: [
      { label: 'いろは変身', detail: '本前兆濃厚 (いろは以外は全てレア役対応)' },
      { label: 'やちよ変身', detail: '強チェリー対応' },
      { label: '鶴乃変身', detail: '強チェリー対応' },
      { label: 'さな変身', detail: 'チャンス目B対応' },
      { label: 'フェリシア変身', detail: 'チャンス目A/B対応' },
      { label: 'まどか変身', detail: '中段チェリー濃厚' },
    ],
  },
  {
    title: 'マグカップ演出 (キャラ=対応役)',
    items: [
      { label: 'いろは=ハズレ/共通ベル', detail: 'リプレイで本前兆濃厚' },
      { label: 'やちよ=リプレイ', detail: '共通ベルで本前兆濃厚' },
      { label: '鶴乃=弱/強チェリー', detail: 'スイカで本前兆濃厚' },
      { label: 'さな=スイカ', detail: '弱/強チェリーで本前兆濃厚' },
      { label: 'フェリシア=チャンス目', detail: 'スイカ/弱チェリーで本前兆濃厚' },
      { label: 'メル=チャンス目B', detail: '第1停止50.8% / 第3停止96.7%' },
      { label: 'かなえ=強チェリー', detail: '第1停止46.7% / 第3停止96.5%' },
      { label: 'みふゆ=チャンス目A', detail: '第1停止94.4% / 第3停止で本前兆濃厚' },
    ],
  },
  {
    title: 'ゴーシュバーガー演出',
    items: [
      { label: '白告知=ハズレ対応', detail: 'スイカでCZ本前兆濃厚' },
      { label: '紫告知=チャンス目対応', detail: '非レア役で本前兆濃厚' },
      { label: '違和感セリフ', detail: 'BB以上濃厚' },
      { label: 'シリアスルート', detail: '63%' },
      { label: '第1停止CU+シリアス', detail: '99% (非レア役で本前兆濃厚)' },
    ],
  },
  {
    title: 'ステージ/アイキャッチ示唆',
    items: [
      { label: 'みかづき荘移行', detail: '前兆 or ポイント高確示唆' },
      { label: 'アイキャッチにキャラ小物', detail: '対応キャラのモード示唆' },
      { label: 'アイキャッチにキャラ本人', detail: '強パターン (モード濃厚)' },
      { label: '万年桜ステージ', detail: '有利区間切断後の移行先' },
    ],
  },
  {
    title: '高確示唆演出',
    items: [
      { label: 'ゴーシュバーガー喧嘩ルート(弱)+ハズレ', detail: '高確示唆' },
      { label: '神社スタンプ3個+ハズレ', detail: '高確示唆' },
      { label: 'リール枠演出 白色告知', detail: '高確示唆' },
      { label: 'キッチン クッキー告知+ハズレ', detail: '高確以上濃厚' },
      { label: 'マグカップ第3停止「いろは」+共通ベル/リプ', detail: '高確以上濃厚' },
      { label: 'ポラーノマーケット第1停止CU', detail: 'ポイント倍増/高確以上/レア役' },
    ],
  },
  {
    title: 'マギウス演出 (キャラ別対応役)',
    items: [
      { label: 'ねむ=スイカ対応', detail: '強チェリー/共通ベルで本前兆濃厚 / 発展79.2%' },
      { label: '灯花=弱チェリー対応', detail: 'チャンス目B/リプレイで本前兆濃厚 / 発展79.1%' },
      { label: 'アリナ=チャンス目/強チェリー', detail: '非レア役で本前兆濃厚 / 発展96.3%' },
    ],
  },
  {
    title: 'ウワサさん語り演出',
    items: [
      { label: 'チャンス告知', detail: '42.2%' },
      { label: 'ウワサ系セリフ全体', detail: '47.6%' },
      { label: '「成長してきた人工知能」', detail: '94%以上' },
      { label: '「思い出したいキ・オ・ク?」', detail: '99%以上' },
    ],
  },
  {
    title: 'ステンドグラス演出 (詳細)',
    items: [
      { label: '予告音なし弱', detail: '99%以上' },
      { label: '予告音なし弱 -> 調整屋', detail: '本前兆濃厚' },
      { label: '予告音なし強', detail: '本前兆濃厚' },
      { label: '予告音あり弱 -> 調整屋', detail: '60.0%' },
      { label: '予告音あり強', detail: '94.5%' },
      { label: '予告音あり強 -> 調整屋', detail: '本前兆濃厚' },
    ],
  },
  {
    title: 'CZ/ボーナス/AT中 停止法則',
    items: [
      { label: 'CZ カットイン色', detail: '青<緑<赤<虹 (虹=成功濃厚)' },
      { label: 'BB 狙えカットイン色と停止形矛盾', detail: '図柄揃い(上位)濃厚' },
      { label: 'BB 青=中段対応 / 緑赤=下段対応', detail: '色と停止形が不一致なら激アツ' },
      { label: 'AT いろは決意 矢を放つ', detail: '上乗せ濃厚' },
      { label: 'AT 変身で見滝原メンバー', detail: 'コネクト濃厚' },
      { label: 'アリナM 下パネル点滅', detail: '100G以上濃厚' },
    ],
  },
];

// ── Data ──
type CutType = 'at' | 'normal';

interface SectionCut {
  totalG: number;
  normalG: number;
  rushG: number;
  type: CutType;
  countersSnapshot: Record<string, number>;
}

interface GameData {
  normalG: number;
  rushG: number;
  counters: Record<string, number>;
  suggestions: Record<string, string[]>;
  sectionCuts: SectionCut[];
}

const STORAGE_KEY = 'magireco_tool_data';

const defaultData = (): GameData => ({
  normalG: 0,
  rushG: 0,
  counters: {
    weak_cherry: 0,
    strong_cherry: 0,
    suika: 0,
    chance_a: 0,
    chance_b: 0,
    mid_cherry: 0,
    cz_magia: 0,
    cz_kuroe: 0,
    suika_rush: 0,
    bb_count: 0,
    mitama_rb: 0,
    mitama_at: 0,
    at_hit: 0,
    at_direct: 0,
    at_pullback: 0,
    at_end_count: 0,
    magia_attack: 0,
    connect_chance: 0,
    doppel_chance: 0,
    story_count: 0,
  },
  suggestions: {
    bb_end: [],
    at_end: [],
    plate: [],
    voice: [],
    episode: [],
    story: [],
    ending: [],
  },
  sectionCuts: [],
});

const loadData = (): GameData => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!parsed.sectionCuts) parsed.sectionCuts = [];
      return parsed;
    }
  } catch {}
  return defaultData();
};

const saveData = (data: GameData) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

const probStr = (count: number, total: number): string => {
  if (total === 0 || count === 0) return '-';
  return `1/${(total / count).toFixed(1)}`;
};

/** Parse SETTING_DIFFS probability strings into numeric values. */
const parseProb = (s: string): number | null => {
  if (!s || s === '—') return null;
  if (s === '高設定優遇' || s === '設5の倍以上') return null;
  if (s === 'ほぼ0%') return 0.001;
  if (s === '低確率') return 0.02;
  const cleaned = s.replace(/^約/, '');
  const fracMatch = cleaned.match(/^1\/([\d,.]+)$/);
  if (fracMatch) {
    const denom = parseFloat(fracMatch[1].replace(/,/g, ''));
    return denom > 0 ? 1 / denom : null;
  }
  const pctMatch = cleaned.match(/^([\d.]+)%/);
  if (pctMatch) return parseFloat(pctMatch[1]) / 100;
  return null;
};

/** Bayesian setting estimation: returns 6 posterior probabilities. */
const computeSettingEstimate = (data: GameData): number[] => {
  const uniform = [1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6];
  const totalG = data.normalG + data.rushG;
  const c = data.counters;
  if (totalG === 0) return uniform;

  const logL = [0, 0, 0, 0, 0, 0];

  // Helper: add binomial log-likelihood for one item
  const addBinomial = (diffKey: string, k: number, n: number, colIndex: number) => {
    if (n <= 0 || k <= 0) return;
    const entry = SETTING_DIFFS[diffKey];
    if (!entry) return;
    for (let s = 0; s < 6; s++) {
      const p = parseProb(entry.rows[s].values[colIndex]);
      if (p === null || p <= 0 || p >= 1) continue;
      logL[s] += k * Math.log(p) + (n - k) * Math.log(1 - p);
    }
  };

  // BINOMIAL: primary rate counters vs totalG
  addBinomial('weak_cherry', c.weak_cherry || 0, totalG, 0);
  addBinomial('bb_count', c.bb_count || 0, data.normalG, 0);
  addBinomial('at_hit', c.at_hit || 0, data.normalG, 0);

  // PERCENTAGE (binomial): CZ rates vs normal-time suika (total − rush)
  const normalSuika = (c.suika || 0) - (c.suika_rush || 0);
  addBinomial('cz_magia', c.cz_magia || 0, normalSuika, 0);
  addBinomial('cz_kuroe', c.cz_kuroe || 0, normalSuika, 0);

  // PERCENTAGE (binomial): mitama_at — weighted average of Lv2/Lv3 (no level split available)
  {
    const k = c.mitama_at || 0;
    const n = c.mitama_rb || 0;
    if (k > 0 && n > 0) {
      const entry = SETTING_DIFFS['mitama_at'];
      if (entry) {
        for (let s = 0; s < 6; s++) {
          const p2 = parseProb(entry.rows[s].values[0]);
          const p3 = parseProb(entry.rows[s].values[1]);
          if (p2 === null || p3 === null) continue;
          const p = (p2 + p3) / 2;
          if (p <= 0 || p >= 1) continue;
          logL[s] += k * Math.log(p) + (n - k) * Math.log(1 - p);
        }
      }
    }
  }

  // MULTINOMIAL: mode (6 categories)
  {
    const keys = ['mode_iroha', 'mode_yachiyo', 'mode_tsuruno', 'mode_sana', 'mode_felicia', 'mode_kuroe'];
    const counts = keys.map(k => c[k] || 0);
    const total = counts.reduce((a, b) => a + b, 0);
    if (total > 0) {
      const entry = SETTING_DIFFS['mode'];
      if (entry) {
        for (let s = 0; s < 6; s++) {
          for (let i = 0; i < counts.length; i++) {
            if (counts[i] === 0) continue;
            const p = parseProb(entry.rows[s].values[i]);
            if (p === null || p <= 0) continue;
            logL[s] += counts[i] * Math.log(p);
          }
        }
      }
    }
  }

  // MULTINOMIAL: episode (5 categories, exclude kuroe_cz/iroha/ui)
  {
    const ids = ['yachiyo', 'tsuruno', 'sana', 'felicia', 'kuroe'];
    const epArr = data.suggestions.episode || [];
    const counts = ids.map(id => epArr.filter(e => e === id).length);
    const total = counts.reduce((a, b) => a + b, 0);
    if (total > 0) {
      const entry = SETTING_DIFFS['episode'];
      if (entry) {
        for (let s = 0; s < 6; s++) {
          for (let i = 0; i < counts.length; i++) {
            if (counts[i] === 0) continue;
            const p = parseProb(entry.rows[s].values[i]);
            if (p === null || p <= 0) continue;
            logL[s] += counts[i] * Math.log(p);
          }
        }
      }
    }
  }

  // QUALITATIVE: at_pullback (binomial with approximate rates)
  {
    const k = c.at_pullback || 0;
    const n = c.at_end_count || 0;
    if (k > 0 && n > 0) {
      const entry = SETTING_DIFFS['at_pullback'];
      if (entry) {
        for (let s = 0; s < 6; s++) {
          const p = parseProb(entry.rows[s].values[0]);
          if (p === null || p <= 0 || p >= 1) continue;
          logL[s] += k * Math.log(p) + (n - k) * Math.log(1 - p);
        }
      }
    }
  }

  // QUALITATIVE: at_direct (very sparse published data, use approximations)
  {
    const k = c.at_direct || 0;
    const n = data.normalG;
    if (k > 0 && n > 0) {
      const approx = [1 / 25000, 1 / 50000, 1 / 50000, 1 / 12000, 1 / 8000, 1 / 4000];
      const entry = SETTING_DIFFS['at_direct'];
      if (entry) {
        for (let s = 0; s < 6; s++) {
          const p = parseProb(entry.rows[s].values[0]) ?? approx[s];
          if (p <= 0 || p >= 1) continue;
          logL[s] += k * Math.log(p) + (n - k) * Math.log(1 - p);
        }
      }
    }
  }

  // Normalize with log-sum-exp for numerical stability
  const maxLL = Math.max(...logL);
  const likelihood = logL.map(ll => Math.exp(ll - maxLL));
  const sum = likelihood.reduce((a, b) => a + b, 0);
  if (sum === 0) return uniform;
  return likelihood.map(l => l / sum);
};

// ── Setting Diff Modal ──
const SettingDiffModal: React.FC<{
  entry: SettingDiffEntry | null;
  onClose: () => void;
  isDark: boolean;
}> = ({ entry, onClose, isDark }) => {
  if (!entry) return null;
  const settingColors = ['#94A3B8', '#60A5FA', '#34D399', '#FBBF24', '#F472B6', '#C084FC'];

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px',
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        width: '100%', maxWidth: '420px',
        backgroundColor: isDark ? '#1A1028' : '#FEFCFF',
        borderRadius: '16px',
        border: `1px solid ${isDark ? MR.borderDark : MR.borderLight}`,
        boxShadow: `0 20px 60px rgba(147, 51, 234, ${isDark ? '0.3' : '0.15'})`,
        overflow: 'hidden',
      }}>
        <div style={{
          padding: '16px 20px',
          background: isDark
            ? `linear-gradient(135deg, ${MR.purpleDeep}, ${MR.purpleDark})`
            : `linear-gradient(135deg, ${MR.purpleLight}33, ${MR.pink}22)`,
          borderBottom: `1px solid ${isDark ? MR.borderDark : MR.borderLight}`,
        }}>
          <div style={{ fontSize: '16px', fontWeight: 800, color: isDark ? '#F3E8FF' : MR.purpleDark }}>
            {entry.title}
          </div>
          {entry.note && (
            <div style={{ fontSize: '11px', color: isDark ? MR.purpleLight : MR.purple, marginTop: '4px', opacity: 0.8 }}>
              {entry.note}
            </div>
          )}
        </div>
        <div style={{ padding: '12px 16px', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr>
                <th style={{ padding: '8px 10px', textAlign: 'left', fontWeight: 700, color: isDark ? MR.purpleLight : MR.purpleDark, borderBottom: `2px solid ${isDark ? MR.borderDark : MR.borderLight}`, fontSize: '12px' }}>設定</th>
                {entry.columns.map(col => (
                  <th key={col} style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700, color: isDark ? MR.purpleLight : MR.purpleDark, borderBottom: `2px solid ${isDark ? MR.borderDark : MR.borderLight}`, fontSize: '12px', whiteSpace: 'nowrap' }}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {entry.rows.map((row, i) => (
                <tr key={row.setting} style={{ backgroundColor: i % 2 === 0 ? 'transparent' : (isDark ? 'rgba(139,92,246,0.05)' : 'rgba(139,92,246,0.03)') }}>
                  <td style={{ padding: '8px 10px', fontWeight: 700, color: settingColors[i], borderBottom: `1px solid ${isDark ? 'rgba(139,92,246,0.08)' : 'rgba(139,92,246,0.06)'}` }}>
                    <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: settingColors[i], marginRight: '8px', verticalAlign: 'middle' }} />
                    {row.setting}
                  </td>
                  {row.values.map((val, j) => (
                    <td key={j} style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 600, color: isDark ? '#E9D5FF' : '#374151', fontVariantNumeric: 'tabular-nums', borderBottom: `1px solid ${isDark ? 'rgba(139,92,246,0.08)' : 'rgba(139,92,246,0.06)'}` }}>{val}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ padding: '12px 16px' }}>
          <button onClick={onClose} style={{
            width: '100%', padding: '10px', borderRadius: '10px', border: 'none',
            background: isDark ? `linear-gradient(135deg, ${MR.purpleDark}, ${MR.purple})` : `linear-gradient(135deg, ${MR.purple}, ${MR.magenta})`,
            color: '#fff', fontSize: '14px', fontWeight: 700, cursor: 'pointer',
          }}>閉じる</button>
        </div>
      </div>
    </div>
  );
};

// ── Counter component ──
const toHalfWidth = (s: string) => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));

const Counter: React.FC<{
  counterKey: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
  prob?: string;
  theoretical?: string;
  isDark: boolean;
  onDiffTap?: (key: string) => void;
  extraBadge?: React.ReactNode;
}> = ({ counterKey, label, value, onChange, prob, theoretical, isDark, onDiffTap, extraBadge }) => {
  const hasDiff = counterKey in COUNTER_DIFF_MAP;
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '10px 0',
      borderBottom: `1px solid ${isDark ? 'rgba(139,92,246,0.08)' : 'rgba(139,92,246,0.06)'}`,
    }}>
      <div
        style={{ flex: 1, minWidth: 0, cursor: hasDiff ? 'pointer' : 'default' }}
        onClick={hasDiff && onDiffTap ? () => onDiffTap(COUNTER_DIFF_MAP[counterKey]) : undefined}
      >
        <div style={{ fontSize: '14px', fontWeight: 600, color: isDark ? '#E9D5FF' : '#1F2937', display: 'flex', alignItems: 'center', gap: '6px' }}>
          {label}
          {hasDiff && (
            <span style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '4px', backgroundColor: isDark ? 'rgba(147,51,234,0.2)' : 'rgba(147,51,234,0.1)', color: MR.purple, fontWeight: 700, lineHeight: '1.4' }}>差</span>
          )}
          {extraBadge}
        </div>
        {prob && (
          <div style={{ fontSize: '11px', color: isDark ? 'rgba(196,181,253,0.6)' : 'rgba(107,33,168,0.5)', marginTop: '2px' }}>
            {prob}{theoretical && <span style={{ marginLeft: '6px', opacity: 0.7 }}>(理論値 {theoretical})</span>}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
        <button onClick={() => onChange(Math.max(0, value - 1))} style={{
          width: '44px', height: '44px', borderRadius: '10px', border: 'none',
          backgroundColor: isDark ? 'rgba(244,63,94,0.15)' : 'rgba(244,63,94,0.08)',
          color: MR.rose, fontSize: '22px', fontWeight: 700, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>-</button>
        <span style={{ minWidth: '40px', textAlign: 'center', fontSize: '20px', fontWeight: 700, color: isDark ? '#F3E8FF' : '#1F2937', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
        <button onClick={() => onChange(value + 1)} style={{
          width: '44px', height: '44px', borderRadius: '10px', border: 'none',
          backgroundColor: isDark ? 'rgba(16,185,129,0.15)' : 'rgba(16,185,129,0.08)',
          color: MR.green, fontSize: '22px', fontWeight: 700, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>+</button>
      </div>
    </div>
  );
};

// ── Section title ──
const SectionTitle: React.FC<{ title: string; isDark: boolean }> = ({ title }) => (
  <div style={{ fontSize: '13px', fontWeight: 700, color: MR.purple, letterSpacing: '0.04em', padding: '16px 0 8px', marginTop: '8px' }}>{title}</div>
);

// ── Main component ──
export const MagiRecoTool: React.FC = () => {
  const isDark = useIsDark();
  const [data, setData] = useState<GameData>(loadData);
  const [mainTab, setMainTab] = useState<MainTab>('total');
  const [sugTab, setSugTab] = useState<SuggestionTab>('bb_end');
  const [diffModal, setDiffModal] = useState<string | null>(null);
  const [showEstimate, setShowEstimate] = useState(false);

  useEffect(() => { saveData(data); }, [data]);

  const totalG = data.normalG + data.rushG;

  const setCounter = useCallback((key: string, val: number) => {
    setData(prev => ({ ...prev, counters: { ...prev.counters, [key]: val } }));
  }, []);

  const addSuggestion = useCallback((category: string, id: string) => {
    setData(prev => ({
      ...prev,
      suggestions: { ...prev.suggestions, [category]: [...(prev.suggestions[category] || []), id] },
    }));
  }, []);

  const removeSuggestion = useCallback((category: string, id: string) => {
    setData(prev => {
      const arr = [...(prev.suggestions[category] || [])];
      const idx = arr.lastIndexOf(id);
      if (idx >= 0) arr.splice(idx, 1);
      return { ...prev, suggestions: { ...prev.suggestions, [category]: arr } };
    });
  }, []);

  const recordSectionCut = useCallback((type: CutType) => {
    setData(prev => ({
      ...prev,
      sectionCuts: [...prev.sectionCuts, {
        totalG: prev.normalG + prev.rushG,
        normalG: prev.normalG,
        rushG: prev.rushG,
        type,
        countersSnapshot: { ...prev.counters },
      }],
    }));
  }, []);

  const undoLastSectionCut = useCallback(() => {
    setData(prev => ({ ...prev, sectionCuts: prev.sectionCuts.slice(0, -1) }));
  }, []);

  const resetAll = () => {
    if (confirm('全データをリセットしますか？')) {
      setData(defaultData());
    }
  };

  const openDiff = (key: string) => setDiffModal(key);

  const c = data.counters;
  const normalSuika = (c.suika || 0) - (c.suika_rush || 0);
  const lastCut = data.sectionCuts.length > 0 ? data.sectionCuts[data.sectionCuts.length - 1] : null;
  const sectionNormalG = data.normalG - (lastCut?.normalG ?? 0);
  const sectionRushG = data.rushG - (lastCut?.rushG ?? 0);
  const gSinceLastCut = sectionNormalG + sectionRushG;
  const estimatedDiff = Math.round((sectionRushG * AT_NET_PER_G) - (sectionNormalG * NORMAL_COST_PER_G));

  const settingProbs = useMemo(() => computeSettingEstimate(data), [data]);

  const cardStyle: React.CSSProperties = {
    backgroundColor: isDark ? MR.cardDark : MR.cardLight,
    borderRadius: '14px', padding: '12px 16px', marginBottom: '12px',
    border: `1px solid ${isDark ? MR.borderDark : MR.borderLight}`,
  };

  const tabBtnStyle = (isActive: boolean): React.CSSProperties => ({
    flex: 1, padding: '10px 2px', border: 'none', borderRadius: '8px',
    backgroundColor: isActive ? (isDark ? 'rgba(147,51,234,0.25)' : 'rgba(147,51,234,0.12)') : 'transparent',
    color: isActive ? (isDark ? MR.purpleLight : MR.purple) : (isDark ? 'rgba(196,181,253,0.5)' : '#9CA3AF'),
    fontSize: '13px', fontWeight: isActive ? 700 : 500, cursor: 'pointer', transition: 'all 0.15s',
  });

  const sugBtnStyle = (): React.CSSProperties => ({
    width: '100%', padding: '12px 14px',
    border: `1px solid ${isDark ? 'rgba(139,92,246,0.12)' : 'rgba(139,92,246,0.1)'}`,
    borderRadius: '10px', backgroundColor: isDark ? 'rgba(139,92,246,0.05)' : '#FEFCFF',
    color: isDark ? '#E9D5FF' : '#1F2937', fontSize: '13px', fontWeight: 500,
    cursor: 'pointer', textAlign: 'left' as const, marginBottom: '6px', display: 'block',
  });

  const renderSuggestionButtons = (items: { id: string; label: string; hint: string }[], category: string) => (
    <div>
      {items.map(item => {
        const count = (data.suggestions[category] || []).filter(s => s === item.id).length;
        return (
          <div key={item.id} style={{
            ...sugBtnStyle(),
            display: 'flex', alignItems: 'center', gap: '8px', cursor: 'default',
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '13px', fontWeight: 500 }}>{item.label}</div>
              <div style={{ fontSize: '11px', color: isDark ? 'rgba(196,181,253,0.5)' : 'rgba(107,33,168,0.5)', marginTop: '3px' }}>{item.hint}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              {count > 0 && (
                <button onClick={() => removeSuggestion(category, item.id)} style={{
                  width: '32px', height: '32px', borderRadius: '8px', border: 'none',
                  backgroundColor: isDark ? 'rgba(244,63,94,0.15)' : 'rgba(244,63,94,0.08)',
                  color: MR.rose, fontSize: '18px', fontWeight: 700, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>-</button>
              )}
              <span style={{
                minWidth: '28px', textAlign: 'center', fontSize: '16px', fontWeight: 700,
                color: count > 0 ? (isDark ? '#F3E8FF' : '#1F2937') : (isDark ? 'rgba(196,181,253,0.3)' : '#D1D5DB'),
                fontVariantNumeric: 'tabular-nums',
              }}>{count}</span>
              <button onClick={() => addSuggestion(category, item.id)} style={{
                width: '32px', height: '32px', borderRadius: '8px', border: 'none',
                backgroundColor: isDark ? 'rgba(16,185,129,0.15)' : 'rgba(16,185,129,0.08)',
                color: MR.green, fontSize: '18px', fontWeight: 700, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>+</button>
            </div>
          </div>
        );
      })}
    </div>
  );

  const mutedColor = isDark ? 'rgba(196,181,253,0.5)' : 'rgba(107,33,168,0.4)';
  const textColor = isDark ? '#E9D5FF' : '#1F2937';
  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 12px', borderRadius: '8px',
    border: `1px solid ${isDark ? MR.borderDark : MR.borderLight}`,
    backgroundColor: isDark ? 'rgba(139,92,246,0.08)' : '#FEFCFF',
    color: isDark ? '#F3E8FF' : '#1F2937', fontSize: '16px', fontWeight: 600,
    textAlign: 'right', fontVariantNumeric: 'tabular-nums', boxSizing: 'border-box',
  };

  return (
    <div style={{
      padding: '16px', maxWidth: '480px', margin: '0 auto', minHeight: '100vh',
      background: isDark
        ? `linear-gradient(180deg, ${MR.bgDark} 0%, #110D20 50%, ${MR.bgDark} 100%)`
        : 'linear-gradient(180deg, #FEFCFF 0%, #FAF5FF 50%, #FEFCFF 100%)',
    }}>
      {/* Header */}
      <div style={{
        marginBottom: '12px', padding: '14px 16px', borderRadius: '16px',
        background: isDark
          ? `linear-gradient(135deg, ${MR.purpleDeep}88, ${MR.purpleDark}66)`
          : `linear-gradient(135deg, ${MR.purpleLight}44, ${MR.pink}22)`,
        border: `1px solid ${isDark ? MR.borderDark : MR.borderLight}`,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{
            fontSize: '18px', fontWeight: 800, margin: 0,
            background: isDark
              ? `linear-gradient(135deg, ${MR.purpleLight}, ${MR.pink})`
              : `linear-gradient(135deg, ${MR.purpleDark}, ${MR.pink})`,
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>マギレコ 設定判別</h1>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button onClick={() => setShowEstimate(true)} style={{
              padding: '5px 12px', borderRadius: '6px',
              border: `1px solid ${isDark ? 'rgba(147,51,234,0.3)' : 'rgba(147,51,234,0.2)'}`,
              background: `linear-gradient(135deg, ${MR.purple}22, ${MR.pink}22)`,
              color: isDark ? MR.purpleLight : MR.purple, fontSize: '11px', fontWeight: 700, cursor: 'pointer',
            }}>設定推測</button>
            <button onClick={resetAll} style={{
              padding: '5px 12px', borderRadius: '6px',
              border: `1px solid ${isDark ? 'rgba(244,63,94,0.3)' : 'rgba(244,63,94,0.2)'}`,
              backgroundColor: 'transparent', color: MR.rose, fontSize: '11px', fontWeight: 600, cursor: 'pointer',
            }}>リセット</button>
          </div>
        </div>
        {/* G数 横一列 */}
        <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '10px', fontWeight: 600, color: mutedColor, marginBottom: '4px' }}>通常時G数</div>
            <input type="text" inputMode="numeric" value={data.normalG || ''}
              onChange={e => setData(p => ({ ...p, normalG: parseInt(toHalfWidth(e.target.value)) || 0 }))}
              style={inputStyle} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '10px', fontWeight: 600, color: mutedColor, marginBottom: '4px' }}>ラッシュG数</div>
            <input type="text" inputMode="numeric" value={data.rushG || ''}
              onChange={e => setData(p => ({ ...p, rushG: parseInt(toHalfWidth(e.target.value)) || 0 }))}
              style={inputStyle} />
          </div>
          <div style={{ width: '80px', flexShrink: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            <div style={{ fontSize: '10px', fontWeight: 600, color: mutedColor, marginBottom: '4px' }}>総回転</div>
            <div style={{ padding: '10px 4px', fontSize: '16px', fontWeight: 700, color: isDark ? MR.purpleLight : MR.purple, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{totalG}G</div>
          </div>
        </div>
      </div>

      {/* 有利区間切断 */}
      <div style={{
        ...cardStyle,
        background: isDark
          ? `linear-gradient(135deg, rgba(245,158,11,0.08), rgba(236,72,153,0.08))`
          : `linear-gradient(135deg, rgba(245,158,11,0.05), rgba(236,72,153,0.05))`,
        border: `1px solid ${isDark ? 'rgba(245,158,11,0.2)' : 'rgba(245,158,11,0.15)'}`,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: MR.gold }}>有利区間</div>
            <div style={{ fontSize: '11px', color: mutedColor, marginTop: '2px' }}>
              切断{data.sectionCuts.length}回 / 現区間 {gSinceLastCut}G
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '18px', fontWeight: 800, color: estimatedDiff >= 0 ? MR.green : MR.rose, fontVariantNumeric: 'tabular-nums' }}>
              {estimatedDiff >= 0 ? '+' : ''}{estimatedDiff}枚
            </div>
            <div style={{ fontSize: '9px', color: mutedColor }}>推定差枚 (区間内)</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
          <button onClick={() => recordSectionCut('at')} style={{
            flex: 1, padding: '8px 6px', borderRadius: '8px', border: 'none',
            background: `linear-gradient(135deg, ${MR.pink}, ${MR.magenta})`,
            color: '#fff', fontSize: '11px', fontWeight: 700, cursor: 'pointer',
            boxShadow: `0 2px 8px rgba(236,72,153,${isDark ? '0.3' : '0.2'})`,
          }}>
            <div>AT中 切断</div>
            <div style={{ fontSize: '9px', fontWeight: 500, opacity: 0.8, marginTop: '1px' }}>+2400枚 / イブ覚醒</div>
          </button>
          <button onClick={() => recordSectionCut('normal')} style={{
            flex: 1, padding: '8px 6px', borderRadius: '8px', border: 'none',
            background: `linear-gradient(135deg, ${MR.gold}, #F97316)`,
            color: '#fff', fontSize: '11px', fontWeight: 700, cursor: 'pointer',
            boxShadow: `0 2px 8px rgba(245,158,11,${isDark ? '0.3' : '0.2'})`,
          }}>
            <div>通常時 切断</div>
            <div style={{ fontSize: '9px', fontWeight: 500, opacity: 0.8, marginTop: '1px' }}>+2150~2200枚 / 万年桜</div>
          </button>
          {data.sectionCuts.length > 0 && (
            <button onClick={undoLastSectionCut} style={{
              padding: '8px 10px', borderRadius: '8px', border: 'none',
              backgroundColor: isDark ? 'rgba(244,63,94,0.15)' : 'rgba(244,63,94,0.08)',
              color: MR.rose, fontSize: '10px', fontWeight: 600, cursor: 'pointer',
            }}>取消</button>
          )}
        </div>
        {data.sectionCuts.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
            {data.sectionCuts.map((cut, i) => (
              <span key={i} style={{
                fontSize: '10px', padding: '2px 6px', borderRadius: '6px',
                backgroundColor: cut.type === 'at' ? (isDark ? 'rgba(236,72,153,0.15)' : 'rgba(236,72,153,0.1)') : (isDark ? 'rgba(245,158,11,0.12)' : 'rgba(245,158,11,0.08)'),
                color: cut.type === 'at' ? (isDark ? '#F9A8D4' : '#9D174D') : (isDark ? '#FDE68A' : '#92400E'),
                fontVariantNumeric: 'tabular-nums',
              }}>#{i + 1}: {cut.totalG}G {cut.type === 'at' ? '(AT)' : '(通常)'}</span>
            ))}
          </div>
        )}
      </div>

      {/* Main Tabs */}
      <div style={{
        display: 'flex', gap: '3px', marginBottom: '16px',
        backgroundColor: isDark ? 'rgba(139,92,246,0.06)' : 'rgba(139,92,246,0.04)',
        borderRadius: '10px', padding: '4px',
      }}>
        {MAIN_TABS.map(t => (
          <button key={t.id} onClick={() => setMainTab(t.id)} style={tabBtnStyle(mainTab === t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* 総合 Tab */}
      {mainTab === 'total' && (
        <>
          <div style={cardStyle}>
            <SectionTitle title="小役カウント" isDark={isDark} />
            <Counter counterKey="weak_cherry" label="弱チェリー" value={c.weak_cherry} onChange={v => setCounter('weak_cherry', v)} prob={probStr(c.weak_cherry, totalG)} theoretical={KOYAKU_THEORETICAL.weak_cherry} isDark={isDark} onDiffTap={openDiff} />
            <Counter counterKey="strong_cherry" label="強チェリー" value={c.strong_cherry} onChange={v => setCounter('strong_cherry', v)} prob={probStr(c.strong_cherry, totalG)} theoretical={KOYAKU_THEORETICAL.strong_cherry} isDark={isDark} extraBadge={
              <span onClick={e => { e.stopPropagation(); openDiff('strong_cherry_bonus'); }} style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '4px', backgroundColor: isDark ? 'rgba(16,185,129,0.15)' : 'rgba(16,185,129,0.08)', color: MR.green, fontWeight: 700, lineHeight: '1.4', cursor: 'pointer' }}>当選率</span>
            } />
            <Counter counterKey="chance_a" label="チャンス目A" value={c.chance_a} onChange={v => setCounter('chance_a', v)} prob={probStr(c.chance_a, totalG)} theoretical={KOYAKU_THEORETICAL.chance_a} isDark={isDark} extraBadge={
              <span onClick={e => { e.stopPropagation(); openDiff('chance_bonus'); }} style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '4px', backgroundColor: isDark ? 'rgba(16,185,129,0.15)' : 'rgba(16,185,129,0.08)', color: MR.green, fontWeight: 700, lineHeight: '1.4', cursor: 'pointer' }}>当選率</span>
            } />
            <Counter counterKey="chance_b" label="チャンス目B" value={c.chance_b} onChange={v => setCounter('chance_b', v)} prob={probStr(c.chance_b, totalG)} theoretical={KOYAKU_THEORETICAL.chance_b} isDark={isDark} extraBadge={
              <span onClick={e => { e.stopPropagation(); openDiff('chance_bonus'); }} style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '4px', backgroundColor: isDark ? 'rgba(16,185,129,0.15)' : 'rgba(16,185,129,0.08)', color: MR.green, fontWeight: 700, lineHeight: '1.4', cursor: 'pointer' }}>当選率</span>
            } />
            <Counter counterKey="mid_cherry" label="中段チェリー" value={c.mid_cherry} onChange={v => setCounter('mid_cherry', v)} prob={probStr(c.mid_cherry, totalG)} isDark={isDark} />
          </div>
          <div style={cardStyle}>
            <SectionTitle title="スイカ (累計)" isDark={isDark} />
            <Counter counterKey="suika" label="スイカ (累計/ユニメモ)" value={c.suika} onChange={v => setCounter('suika', v)} prob={probStr(c.suika, totalG)} theoretical={KOYAKU_THEORETICAL.suika} isDark={isDark} />
            <div style={{ fontSize: '11px', color: mutedColor, padding: '6px 0 2px' }}>
              通常時スイカ (CZ分母) = 累計 {c.suika || 0} − Rush {c.suika_rush || 0} = <span style={{ fontWeight: 700, color: isDark ? MR.purpleLight : MR.purple }}>{normalSuika}</span>
            </div>
          </div>
          <div style={cardStyle}>
            <SectionTitle title="ボーナス / AT" isDark={isDark} />
            <Counter counterKey="bb_count" label="BB 回数" value={c.bb_count} onChange={v => setCounter('bb_count', v)} prob={probStr(c.bb_count, data.normalG)} isDark={isDark} onDiffTap={openDiff} />
            <Counter counterKey="mitama_rb" label="みたまRB 回数" value={c.mitama_rb} onChange={v => setCounter('mitama_rb', v)} isDark={isDark} />
            <Counter counterKey="mitama_at" label="みたまRB -> AT当選" value={c.mitama_at} onChange={v => setCounter('mitama_at', v)} prob={c.mitama_rb > 0 ? `${((c.mitama_at / c.mitama_rb) * 100).toFixed(1)}%` : '-'} isDark={isDark} onDiffTap={openDiff} />
            <Counter counterKey="at_hit" label="AT 初当たり" value={c.at_hit} onChange={v => setCounter('at_hit', v)} prob={probStr(c.at_hit, data.normalG)} isDark={isDark} onDiffTap={openDiff} />
            <Counter counterKey="at_direct" label="AT 直撃" value={c.at_direct} onChange={v => setCounter('at_direct', v)} prob={probStr(c.at_direct, data.normalG)} isDark={isDark} onDiffTap={openDiff} />
            <Counter counterKey="at_pullback" label="AT 引き戻し" value={c.at_pullback} onChange={v => setCounter('at_pullback', v)} prob={c.at_end_count > 0 ? `${((c.at_pullback / c.at_end_count) * 100).toFixed(1)}%` : '-'} isDark={isDark} onDiffTap={openDiff} />
            <Counter counterKey="at_end_count" label="AT 終了回数" value={c.at_end_count} onChange={v => setCounter('at_end_count', v)} isDark={isDark} />
          </div>

        </>
      )}

      {/* 通常時 Tab */}
      {mainTab === 'normal' && (
        <>
          <div style={cardStyle}>
            <SectionTitle title="CZ (マギアチャレンジ)" isDark={isDark} />
            <div style={{ padding: '10px 0', borderBottom: `1px solid ${isDark ? 'rgba(139,92,246,0.08)' : 'rgba(139,92,246,0.06)'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 600, color: isDark ? '#E9D5FF' : '#1F2937' }}>通常時スイカ (CZ分母)</div>
                <div style={{ fontSize: '11px', color: mutedColor, marginTop: '2px' }}>累計 {c.suika || 0} − Rush {c.suika_rush || 0} ・ 累計は総合タブで入力</div>
              </div>
              <span style={{ fontSize: '20px', fontWeight: 700, color: isDark ? MR.purpleLight : MR.purple, fontVariantNumeric: 'tabular-nums' }}>{normalSuika}</span>
            </div>
            <Counter counterKey="cz_magia" label="マギアチャレンジ突入" value={c.cz_magia} onChange={v => setCounter('cz_magia', v)} prob={normalSuika > 0 ? `${((c.cz_magia / normalSuika) * 100).toFixed(1)}%` : '-'} isDark={isDark} onDiffTap={openDiff} />
            <Counter counterKey="cz_kuroe" label="黒江チャレンジ突入" value={c.cz_kuroe} onChange={v => setCounter('cz_kuroe', v)} prob={normalSuika > 0 ? `${((c.cz_kuroe / normalSuika) * 100).toFixed(1)}%` : '-'} isDark={isDark} onDiffTap={openDiff} />
          </div>
          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <SectionTitle title="高確 G数選択 (BB/AT終了後)" isDark={isDark} />
              <span onClick={() => openDiff('highprob')} style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '4px', marginTop: '24px', backgroundColor: isDark ? 'rgba(147,51,234,0.2)' : 'rgba(147,51,234,0.1)', color: MR.purple, fontWeight: 700, cursor: 'pointer' }}>差</span>
            </div>
            <Counter counterKey="highprob_10" label="+10G" value={c.highprob_10 || 0} onChange={v => setCounter('highprob_10', v)} isDark={isDark} />
            <Counter counterKey="highprob_20" label="+20G" value={c.highprob_20 || 0} onChange={v => setCounter('highprob_20', v)} isDark={isDark} />
            <Counter counterKey="highprob_30" label="+30G" value={c.highprob_30 || 0} onChange={v => setCounter('highprob_30', v)} isDark={isDark} />
            <Counter counterKey="highprob_none" label="高確なし" value={c.highprob_none || 0} onChange={v => setCounter('highprob_none', v)} isDark={isDark} />
          </div>
          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <SectionTitle title="魔法少女モード" isDark={isDark} />
              <span onClick={() => openDiff('mode')} style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '4px', marginTop: '24px', backgroundColor: isDark ? 'rgba(147,51,234,0.2)' : 'rgba(147,51,234,0.1)', color: MR.purple, fontWeight: 700, cursor: 'pointer' }}>差</span>
            </div>
            <Counter counterKey="mode_iroha" label="いろは (基本)" value={c.mode_iroha || 0} onChange={v => setCounter('mode_iroha', v)} isDark={isDark} onDiffTap={openDiff} />
            <Counter counterKey="mode_yachiyo" label="やちよ" value={c.mode_yachiyo || 0} onChange={v => setCounter('mode_yachiyo', v)} isDark={isDark} onDiffTap={openDiff} extraBadge={
              <span onClick={e => { e.stopPropagation(); openDiff('yachiyo_multiplier'); }} style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '4px', backgroundColor: isDark ? 'rgba(245,158,11,0.15)' : 'rgba(245,158,11,0.08)', color: MR.gold, fontWeight: 700, lineHeight: '1.4', cursor: 'pointer' }}>倍率表</span>
            } />
            <Counter counterKey="mode_tsuruno" label="鶴乃" value={c.mode_tsuruno || 0} onChange={v => setCounter('mode_tsuruno', v)} isDark={isDark} onDiffTap={openDiff} />
            <Counter counterKey="mode_sana" label="さな" value={c.mode_sana || 0} onChange={v => setCounter('mode_sana', v)} isDark={isDark} onDiffTap={openDiff} />
            <Counter counterKey="mode_felicia" label="フェリシア" value={c.mode_felicia || 0} onChange={v => setCounter('mode_felicia', v)} isDark={isDark} onDiffTap={openDiff} />
            <Counter counterKey="mode_kuroe" label="黒江" value={c.mode_kuroe || 0} onChange={v => setCounter('mode_kuroe', v)} isDark={isDark} onDiffTap={openDiff} />
          </div>
        </>
      )}

      {/* ラッシュ Tab */}
      {mainTab === 'rush' && (
        <>
          <div style={cardStyle}>
            <SectionTitle title="AT中イベント" isDark={isDark} />
            <Counter counterKey="suika_rush" label="スイカ (Rush中)" value={c.suika_rush || 0} onChange={v => setCounter('suika_rush', v)} isDark={isDark} />
            <Counter counterKey="magia_attack" label="マギアアタック" value={c.magia_attack} onChange={v => setCounter('magia_attack', v)} isDark={isDark} />
            <Counter counterKey="connect_chance" label="コネクトチャンス" value={c.connect_chance} onChange={v => setCounter('connect_chance', v)} isDark={isDark} />
            <Counter counterKey="doppel_chance" label="ドッペルチャンス" value={c.doppel_chance} onChange={v => setCounter('doppel_chance', v)} isDark={isDark} />
            <Counter counterKey="story_count" label="ストーリー到達" value={c.story_count} onChange={v => setCounter('story_count', v)} isDark={isDark} />
          </div>
          <div style={cardStyle}>
            <SectionTitle title="決戦神浜聖女" isDark={isDark} />
            <Counter counterKey="kessen_count" label="発生回数" value={c.kessen_count || 0} onChange={v => setCounter('kessen_count', v)} isDark={isDark} />
          </div>
          <div style={cardStyle}>
            <SectionTitle title="エンブリオ・イブ覚醒" isDark={isDark} />
            <Counter counterKey="embryo_count" label="発生回数" value={c.embryo_count || 0} onChange={v => setCounter('embryo_count', v)} isDark={isDark} />
          </div>
        </>
      )}

      {/* 示唆 Tab */}
      {mainTab === 'suggest' && (
        <>
          <div style={{
            display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '12px',
            backgroundColor: isDark ? 'rgba(139,92,246,0.06)' : 'rgba(139,92,246,0.04)',
            borderRadius: '10px', padding: '4px',
          }}>
            {SUGGESTION_TABS.map(t => (
              <button key={t.id} onClick={() => setSugTab(t.id)} style={{
                padding: '8px 10px', border: 'none', borderRadius: '6px',
                backgroundColor: sugTab === t.id ? (isDark ? 'rgba(147,51,234,0.25)' : 'rgba(147,51,234,0.12)') : 'transparent',
                color: sugTab === t.id ? MR.purple : (isDark ? 'rgba(196,181,253,0.5)' : '#9CA3AF'),
                fontSize: '12px', fontWeight: sugTab === t.id ? 700 : 500, cursor: 'pointer',
              }}>
                {t.label}
                {(data.suggestions[t.id]?.length || 0) > 0 && (
                  <span style={{ marginLeft: '4px', fontSize: '10px' }}>({data.suggestions[t.id].length})</span>
                )}
              </button>
            ))}
          </div>
          <div style={cardStyle}>
            <div style={{ fontSize: '12px', color: mutedColor, marginBottom: '10px' }}>タップで記録追加 (複数回タップ可)</div>
            {sugTab === 'bb_end' && renderSuggestionButtons(BB_END_SCREENS, 'bb_end')}
            {sugTab === 'at_end' && renderSuggestionButtons(AT_END_SCREENS, 'at_end')}
            {sugTab === 'plate' && renderSuggestionButtons(PLATE_COLORS, 'plate')}
            {sugTab === 'voice' && renderSuggestionButtons(VOICE_TYPES, 'voice')}
            {sugTab === 'episode' && renderSuggestionButtons(EPISODE_CHARS, 'episode')}
            {sugTab === 'story' && renderSuggestionButtons(STORY_PATTERNS, 'story')}
            {sugTab === 'ending' && renderSuggestionButtons(ENDING_CARDS, 'ending')}
          </div>
        </>
      )}

      {/* 参考 Tab */}
      {mainTab === 'reference' && (
        <>
          {REFERENCE_DATA.map((section, si) => (
            <div key={si} style={cardStyle}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: MR.purple, padding: '4px 0 8px' }}>{section.title}</div>
              {section.items.map((item, ii) => (
                <div key={ii} style={{
                  padding: '8px 0',
                  borderBottom: ii < section.items.length - 1 ? `1px solid ${isDark ? 'rgba(139,92,246,0.08)' : 'rgba(139,92,246,0.06)'}` : 'none',
                }}>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: textColor }}>{item.label}</div>
                  <div style={{ fontSize: '11px', color: mutedColor, marginTop: '2px' }}>{item.detail}</div>
                </div>
              ))}
            </div>
          ))}
        </>
      )}

      <div style={{ height: '40px' }} />

      <SettingDiffModal
        entry={diffModal ? SETTING_DIFFS[diffModal] ?? null : null}
        onClose={() => setDiffModal(null)}
        isDark={isDark}
      />

      {/* 設定推測モーダル */}
      {showEstimate && (
        <div onClick={() => setShowEstimate(false)} style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px',
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            width: '100%', maxWidth: '420px',
            backgroundColor: isDark ? '#1A1028' : '#FEFCFF',
            borderRadius: '16px',
            border: `1px solid ${isDark ? MR.borderDark : MR.borderLight}`,
            boxShadow: `0 20px 60px rgba(147, 51, 234, ${isDark ? '0.3' : '0.15'})`,
            overflow: 'hidden',
          }}>
            <div style={{
              padding: '16px 20px',
              background: isDark
                ? `linear-gradient(135deg, ${MR.purpleDeep}, ${MR.purpleDark})`
                : `linear-gradient(135deg, ${MR.purpleLight}33, ${MR.pink}22)`,
              borderBottom: `1px solid ${isDark ? MR.borderDark : MR.borderLight}`,
            }}>
              <div style={{ fontSize: '16px', fontWeight: 800, color: isDark ? '#F3E8FF' : MR.purpleDark }}>設定推測</div>
              <div style={{ fontSize: '11px', color: isDark ? MR.purpleLight : MR.purple, marginTop: '4px', opacity: 0.8 }}>
                カウント+示唆からベイズ推定 / {totalG}G
              </div>
            </div>
            <div style={{ padding: '16px 20px' }}>
              {(() => {
                const sc = ['#94A3B8', '#60A5FA', '#34D399', '#FBBF24', '#F472B6', '#C084FC'];
                const maxProb = Math.max(...settingProbs);
                return [1, 2, 3, 4, 5, 6].map((s, i) => {
                  const isMax = maxProb > 0 && settingProbs[i] === maxProb;
                  const barWidth = maxProb > 0 ? (settingProbs[i] / maxProb) * 100 : 0;
                  return (
                    <div key={s} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '5px 0' }}>
                      <span style={{ fontSize: '14px', fontWeight: 700, color: sc[i], width: '44px' }}>設定{s}</span>
                      <div style={{ flex: 1, height: '8px', borderRadius: '4px', backgroundColor: isDark ? 'rgba(139,92,246,0.1)' : 'rgba(139,92,246,0.06)' }}>
                        <div style={{ width: `${barWidth}%`, height: '100%', borderRadius: '4px', background: `linear-gradient(90deg, ${MR.purple}, ${MR.pink})`, opacity: isMax ? 1 : 0.4, transition: 'width 0.3s' }} />
                      </div>
                      <span style={{ fontSize: '13px', color: isDark ? '#E9D5FF' : '#374151', width: '42px', textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{(settingProbs[i] * 100).toFixed(1)}%</span>
                    </div>
                  );
                });
              })()}
            </div>
            <div style={{ padding: '12px 16px' }}>
              <button onClick={() => setShowEstimate(false)} style={{
                width: '100%', padding: '10px', borderRadius: '10px', border: 'none',
                background: isDark ? `linear-gradient(135deg, ${MR.purpleDark}, ${MR.purple})` : `linear-gradient(135deg, ${MR.purple}, ${MR.magenta})`,
                color: '#fff', fontSize: '14px', fontWeight: 700, cursor: 'pointer',
              }}>閉じる</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
