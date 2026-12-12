export interface PublicSlice {
  era: '50s' | '70s' | '80s' | '90s' | '10s' | '20s';
  stage: 'child' | 'youth' | 'adult' | 'senior';
  city: string;
  age: number;
  year: number;
  text: string;
}

export interface UserTreeHoleNote {
  id: string;
  year: number;
  age: number;
  city: string;
  text: string;
  updatedAt: string;
}

const STORAGE_KEY = 'life80_user_treehole_v1';

const PUBLIC_SLICES: PublicSlice[] = [
  { era: '50s', stage: 'child', city: '沈阳铁西', age: 9, year: 1956, text: '偷拿了爸爸车间里废掉的铜螺丝当宝贝，晚上睡前都要摸两下才肯闭眼。' },
  { era: '50s', stage: 'youth', city: '兰州', age: 21, year: 1958, text: '从上海坐了四天三夜火车来到大西北，风沙刮得脸生疼，可看见厂房灯火心里莫名发烫。' },
  { era: '50s', stage: 'adult', city: '武汉', age: 34, year: 1961, text: '把省下来的半斤粮票塞进给老家寄去的信封里，封口时用米汤仔细抹了两遍。' },
  { era: '50s', stage: 'senior', city: '苏州', age: 63, year: 1964, text: '评弹书场散场后沿着青石板路慢慢走，孙子在前面跑，我怀里揣着刚买的热桂花糕。' },
  { era: '70s', stage: 'child', city: '太原', age: 10, year: 1972, text: '把废牙膏皮攒了整整半年，终于在收破烂大爷那儿换了一根带红糖芯的麦芽糖。' },
  { era: '70s', stage: 'youth', city: '北大荒', age: 19, year: 1974, text: '煤油灯下给家里写信，写到“一切都好勿念”时，一滴汗水正好砸在信纸的“好”字上。' },
  { era: '70s', stage: 'adult', city: '上海杨浦', age: 36, year: 1976, text: '家里终于凑齐了三十六条腿家具，夜里关了灯我还忍不住坐到新五斗橱前摸了又摸。' },
  { era: '70s', stage: 'senior', city: '成都', age: 65, year: 1977, text: '听广播里说恢复高考了，连夜把箱底压着的几本旧数理化课本翻出来擦掉灰尘递给外孙。' },
  { era: '80s', stage: 'child', city: '郑州', age: 8, year: 1985, text: '为了看六点半的《变形金刚》，放学一路狂奔跑丢了一只回力鞋，回头捡鞋时急得直哭。' },
  { era: '80s', stage: 'youth', city: '广州', age: 22, year: 1988, text: '刚辞掉老家供销社铁饭碗南下，站在流花车站广场看着满大街摩肩接踵的人，手心全是汗。' },
  { era: '80s', stage: 'adult', city: '北京海淀', age: 33, year: 1986, text: '在中关村电子一条街租了半节玻璃柜台，晚上算账发现纯赚了八十块，比过去一个月工资还高。' },
  { era: '80s', stage: 'senior', city: '杭州', age: 67, year: 1989, text: '家里新装了台 18 寸彩电，晚饭后整栋楼的邻居都搬着小板凳挤在我家客厅看《渴望》。' },
  { era: '90s', stage: 'child', city: '重庆', age: 11, year: 1997, text: '省下早饭钱买了五包小浣熊干脆面，面饼全分给同桌吃了，只为摸出一张闪卡“豹子头林冲”。' },
  { era: '90s', stage: 'youth', city: '深圳华强北', age: 23, year: 1999, text: '在三平米隔断间里听着窗外空调外机的轰鸣写简历，暗暗发誓五年内一定要把父母接过来。' },
  { era: '90s', stage: 'adult', city: '长春', age: 38, year: 1998, text: '办完买断工龄手续那天没敢直接回家，推着二八大杠在南湖公园门口坐到天黑才敢敲门。' },
  { era: '90s', stage: 'senior', city: '南京', age: 68, year: 2002, text: '儿子教会我用固定电话拨长途 IP 卡，每周末听见孙女在电话那头喊一声爷爷，心里比蜜还甜。' },
  { era: '10s', stage: 'child', city: '长沙', age: 10, year: 2013, text: '周末偷偷用爸爸手机玩《愤怒的小鸟》，不小心点到了付费道具扣了十块钱，吓得三天没敢大声说话。' },
  { era: '10s', stage: 'youth', city: '北京回龙观', age: 25, year: 2016, text: '加班到凌晨一点挤上末班夜班公交，耳机里循环着民谣，看着高架桥上的尾灯觉得自己像颗尘埃。' },
  { era: '10s', stage: 'adult', city: '杭州滨江', age: 35, year: 2018, text: '签完商品房按揭合同走出银行那一刻，看着未来三十年的还款计划表，既踏实又觉得肩膀沉甸甸的。' },
  { era: '10s', stage: 'senior', city: '青岛', age: 66, year: 2019, text: '和老伴报了夕阳红老年大学摄影班，第一次用微单拍出海鸥掠过栈桥的照片，发朋友圈收获了八十多个赞。' },
  { era: '20s', stage: 'child', city: '西安', age: 9, year: 2022, text: '居家上网课期间偷偷在平板分屏看动画片，结果老师突然点名回答问题，麦克风忘关全班都听见了背景音。' },
  { era: '20s', stage: 'youth', city: '上海徐汇', age: 24, year: 2024, text: '秋招投了一百多份简历终于拿到 offer，走出写字楼买了一杯加浓美式，对着黄浦江吹了半小时风。' },
  { era: '20s', stage: 'adult', city: '成都高新', age: 37, year: 2025, text: '把优化补偿金存进定期后并没有想象中慌张，反而第一次在工作日的上午陪孩子去动物园看了大熊猫。' },
  { era: '20s', stage: 'senior', city: '厦门', age: 71, year: 2026, text: '翻出四十年前写给自己的旧日记本，当年那些以为过不去的坎，如今在午后茶香里都成了下酒的故事。' }
];

function getEra(y: number): PublicSlice['era'] {
  if (y < 1966) return '50s';
  if (y < 1978) return '70s';
  if (y < 1992) return '80s';
  if (y < 2008) return '90s';
  if (y < 2020) return '10s';
  return '20s';
}

function getStage(age: number): PublicSlice['stage'] {
  if (age <= 14) return 'child';
  if (age <= 26) return 'youth';
  if (age <= 59) return 'adult';
  return 'senior';
}

export function getMatchingSlices(year: number, age: number): PublicSlice[] {
  const era = getEra(year);
  const stage = getStage(age);
  const exact = PUBLIC_SLICES.filter((s) => s.era === era && s.stage === stage);
  return exact.length > 0 ? exact : PUBLIC_SLICES.filter((s) => s.stage === stage);
}

export function loadUserNotes(): UserTreeHoleNote[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveUserNotes(notes: UserTreeHoleNote[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}
