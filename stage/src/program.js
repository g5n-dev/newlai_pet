// Durations are in four-beat bars. Side labels are from the viewer's perspective.
// These are original calf-sized interpretations. There is no backing track.
export const PETS = [
  ["fangkong", "放空版", 0xe77a18, 0xffb38d, 0xffad94, 0xffb09b],
  ["bw-blank", "问号脸", 0xf8f0e5, 0xf9b3a0, 0xffb39f, 0xffb09d],
  ["bw-cool", "爱心鼻", 0x30262a, 0xff9d9d, 0xff9f9b, 0xc18a54],
  ["highland", "高地卷", 0xb95727, 0xda9360, 0xf2c08a, 0x62311d],
  ["dozy", "困困包", 0xf6a633, 0xffb699, 0xffb398, 0xc38543],
  ["groove", "扭扭舞", 0xff9219, 0xff9d91, 0xffa68e, 0xac632b],
  ["interactive", "经典侧眼", 0xffad20, 0xf68f8b, 0xff9c92, 0x915023],
].map(([id, name, coat, snout, hands, feet]) => ({ id, name, coat, snout, hands, feet }));

export const STYLES = ["招牌动作", "社会摇", "经典舞步", "卡点摇"];
export const MOVES = [
  ["kemu3", "科目三", 0, 134, "交叉手，翻脚腕，重心换边。", "slide"],
  ["flower", "摇花手", 0, 143, "手腕搭在胸前，两朵小花翻着开。", "spin"],
  ["qinghai", "青海摇", 1, 130, "抡开胳膊，肩、腰、胯跟着甩。", "swing"],
  ["xian", "西安摇", 1, 138, "肘尖画方，齐刷刷停在重拍上。", "punch"],
  ["electric", "电摇嘲讽", 1, 148, "两爪一摊，蹲一下，再蹲一下。", "zap"],
  ["sad", "悲伤摇", 1, 91, "抹抹眼睛，慢半拍才把头抬起来。", "swing"],
  ["farewell", "分手摇", 1, 107, "双手合拢再分开，回头挥挥手。", "heart"],
  ["happy", "开心摇", 1, 134, "跳开，抱紧，耳朵都跟着弹。", "jump"],
  ["caucasus", "车臣摇", 1, 142, "一臂横伸，一臂收胸，脚尖飞快换位。", "spin"],
  ["tipsy", "醉酒摇", 1, 94, "歪向一边，小碎步把自己接住。", "swing"],
  ["laser", "激光雨", 1, 146, "左右斜指，手指划出两道光。", "laser"],
  ["shadow", "影流之主", 1, 123, "领舞扭腰，左右两个分身错拍跟上。", "echo"],
  ["shoulder", "推山舞", 2, 122, "铁山靠 · 交叉运球，收球转身，顶肩再推掌。", "punch", 4],
  ["love-options", "Love Options", 2, 123, "BESTie · 轻轻连点，扭腰点脚，再翻腕贴耳。", "heart", 20],
  ["seaweed", "海草舞", 2, 108, "手举过耳朵，从腰到手一波接一波。", "swing"],
  ["horse", "骑马舞", 2, 132, "交叉握缰，弹两下，再甩一圈。", "jump"],
  ["shuffle", "鬼步舞", 2, 150, "一脚抬膝，另一脚往后滑。", "slide"],
  ["butterfly", "蝴蝶步", 2, 139, "脚跟脚尖交替开合，两臂展翅。", "slide"],
  ["shimmy", "抖肩舞", 2, 136, "左肩右肩轮流抖，脸上毫无波澜。", "zap"],
  ["leek", "甩葱舞", 2, 149, "握紧大葱，甩到左边又甩回来。", "swing"],
  ["crab", "螃蟹舞", 2, 116, "两只钳子开合，横着走两步。", "slide"],
  ["chick", "小鸡恰恰舞", 2, 128, "夹住翅膀，点点头，踮脚恰恰恰。", "jump"],
  ["axe", "斧头帮舞", 2, 117, "并掌斜劈，压肩，收手换边。", "punch"],
  ["cement", "新生代水泥舞", 2, 144, "轮着跺脚，双手像踩着拍子拌水泥。", "stomp"],
  ["island", "新宝岛", 2, 120, "双臂平推，带着小碎步横移。", "slide"],
  ["rely", "依赖摇", 3, 104, "退半步，坐胯，双手贴到脸颊。", "heart"],
  ["xuka", "旭卡摇", 3, 128, "拇指架在脸侧，左右各点两下胯。", "zap"],
  ["daze", "呆呆摇", 3, 98, "小手像鱼游向你，眼神慢半拍。", "swing"],
  ["shrimp", "虾米摇", 3, 132, "收成小虾米，弹开，手心朝上。", "jump"],
  ["taxi", "打车摇", 3, 118, "伸手拦车，探出脑袋再招一下。", "swing"],
  ["flat", "爆胎摇", 3, 124, "手握方向盘，一边忽然瘪下去。", "stomp"],
  ["jiatong", "嘉桐摇", 3, 116, "一手藏到背后，另一手随胯画弧。", "spin"],
  ["guoma", "果妈摇", 3, 126, "小拳头交替敲拍，肩和胸反着动。", "punch"],
].map(([id, name, category, bpm, cue, effect, bars=1]) => ({ id, name, category, bpm, cue, effect, bars }));

export const MOVE = new Map(MOVES.map(m => [m.id, m]));
// Equal-length sections for seeking on the longer routines.
export const SECTIONS = {
  shoulder:["交叉运球","收球起跳","转身顶肩","双掌推山"],
  "love-options":["轻轻连点","换边轻点","翻腕摆胯","交替点步","比高贴耳","屈膝绕胯",
    "举手展臂","转身回眸","左右斜指","合心收势"],
};
export const HIGHLIGHTS = [
  "kemu3", "flower", "electric", "shoulder", "love-options", "qinghai",
  "shadow", "shuffle", "seaweed", "horse", "shimmy",
];

export const TAU = Math.PI * 2;
export const clip = x => Math.min(1, Math.max(0, x));
export const smooth = t => clip(t) ** 2 * (3 - 2 * clip(t));
export const lerp = (a, b, t) => a + (b - a) * t;
export const fract = t => t - Math.floor(t);

// Cyclic cubic interpolation. Rounded knots for hand paths, held knots for stops.
export function keys(t, values, hold = 0) {
  const n = values.length;
  const x = fract(t) * n, i = Math.floor(x);
  const w = smooth((x - i - hold) / (1 - hold));
  return lerp(values[i], values[(i + 1) % n], w);
}
export function pulse(t, center, width) {
  return smooth(1 - Math.abs(fract(t - center + .5) - .5) / width);
}
export function flight(t, takeoff = .16, landing = .86) {
  const x = clip((fract(t) - takeoff) / (landing - takeoff));
  return 4 * x * (1 - x);
}
