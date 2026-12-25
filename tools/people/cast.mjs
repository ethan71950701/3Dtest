// 角色表：src 為 Rocketbox 的資料夾名；gear 為可配戴的配件位元（1 護目鏡 2 半罩面具 4 臉部植入線 8 耳罩）
export const CAST = [
  { id: 'f1', src: 'Female_Adult_04', f: 1, gear: 7 },
  { id: 'f2', src: 'Female_Adult_07', f: 1, gear: 15 },
  { id: 'f3', src: 'Female_Adult_09', f: 1, gear: 7 },
  { id: 'f4', src: 'Female_Adult_12', f: 1, gear: 15 },
  { id: 'f5', src: 'Business_Female_01', f: 1, gear: 5 },
  { id: 'm1', src: 'Male_Adult_04', f: 0, gear: 7 },
  { id: 'm2', src: 'Male_Adult_07', f: 0, gear: 15 },
  { id: 'm3', src: 'Male_Adult_10', f: 0, gear: 7 },
  { id: 'm4', src: 'Male_Adult_12', f: 0, gear: 15 },
  { id: 'm5', src: 'Male_Adult_18', f: 0, gear: 6 },
];
// 劇情人物：不混進路人，有人用 people.actor 指名才下載，每人自己一個檔
export const EXTRA = [
  { id: 'lu', src: 'Male_Adult_05', f: 0, gear: 4 },
  { id: 'luo', src: 'Male_Adult_03', f: 0, gear: 4 },
  { id: 'mai', src: 'Business_Female_02', f: 1, gear: 4, lod: [[3300, 2300, 1012], [1300, 1000, 420], [560, 380, 90]] },
  { id: 'po', src: 'Female_Adult_13', f: 1, gear: 5 },
  { id: 'ke', src: 'Business_Male_04', f: 0, gear: 5 },
];
// 名稱、檔名、loop 走跑循環／cut 從長片段找最順的一段、每秒影格、長度上限
export const CLIPS = [
  ['f_walk', 'f_walk_neutral', 'loop', 20], ['f_cool', 'f_walk_cool_01', 'loop', 20], ['f_fast', 'f_walk_fast_01', 'loop', 20], ['f_slow', 'f_walk_stroll_01', 'loop', 20], ['f_run', 'f_run_neutral', 'loop', 24],
  ['f_text', 'f_cell_phone_textmessage', 'cut', 10, 8], ['f_talk', 'f_gestic_talk_neutral_01', 'cut', 12, 9], ['f_listen', 'f_gestic_listen_neutral_01', 'cut', 10, 8], ['f_wait', 'f_idle_waiting_01', 'cut', 10, 10], ['f_umb', 'f_umbrella_idle_01', 'cut', 8, 7],
  ['m_walk', 'm_walk_neutral', 'loop', 20], ['m_cool', 'm_walk_cool_01', 'loop', 20], ['m_fast', 'm_walk_fast_01', 'loop', 20], ['m_slow', 'm_walk_stroll_01', 'loop', 20], ['m_run', 'm_run_neutral', 'loop', 24],
  ['m_text', 'm_cell_phone_textmessage', 'cut', 10, 8], ['m_talk', 'm_gestic_talk_neutral_01', 'cut', 12, 9], ['m_listen', 'm_gestic_listen_neutral_01', 'cut', 10, 8], ['m_wait', 'm_idle_waiting_01', 'cut', 10, 10], ['m_umb', 'm_umbrella_idle_01', 'cut', 8, 7], ['m_call', 'm_cell_phone_talk_01', 'cut', 10, 8],
];
