export interface EraBenchmark {
  id: string;
  name: string;
  startYear: number;
  endYear: number;
  /** 常住人口城镇化率基准（国家统计局历年统计公报趋势，0~1） */
  urbanizationRate: number;
  /** 人均预期寿命基准（岁，1949约35岁 -> 2025约79岁） */
  lifeExpectancy: number;
  /** 高等教育毛入学率基准（教育部/统计局公开趋势，0~1） */
  higherEduRate: number;
  /** 居民人均可支配收入实际年均增长系数 */
  incomeGrowthFactor: number;
  /** 幼年（0-5岁）基础健康风险系数（随公共卫生改善逐代显著下降） */
  infantRiskFactor: number;
  /** 时代核心发展关键词（合规纪实口径） */
  eraKeywords: string[];
}

export const NBS_CHINA_BENCHMARKS: EraBenchmark[] = [
  {
    id: 'era_1949_1956',
    name: '新中国起步与扫盲筑基期',
    startYear: 1949,
    endYear: 1956,
    urbanizationRate: 0.125, // 1949年10.64% -> 1956年14.62%
    lifeExpectancy: 42,
    higherEduRate: 0.004,
    incomeGrowthFactor: 1.04,
    infantRiskFactor: 0.22,
    eraKeywords: ['识字扫盲班', '供销合作社', '基础疫苗普及', '工业化起步']
  },
  {
    id: 'era_1957_1976',
    name: '工业体系建立与凭票岁月',
    startYear: 1957,
    endYear: 1976,
    urbanizationRate: 0.175, // 约17%~18%
    lifeExpectancy: 64,      // 1970年代中期已跃升至65岁左右
    higherEduRate: 0.012,
    incomeGrowthFactor: 1.03,
    infantRiskFactor: 0.11,
    eraKeywords: ['粮票布票', '三转一响', '赤脚医生', '国营大厂与社队']
  },
  {
    id: 'era_1977_1991',
    name: '恢复高考与改革开放春风',
    startYear: 1977,
    endYear: 1991,
    urbanizationRate: 0.245, // 1978年17.92% -> 1991年26.94%
    lifeExpectancy: 68.6,
    higherEduRate: 0.035,    // 1977恢复高考至90年代初逐步扩招
    incomeGrowthFactor: 1.08,
    infantRiskFactor: 0.06,
    eraKeywords: ['恢复高考', '家庭联产承包', '家电老三件', '乡镇企业兴起']
  },
  {
    id: 'era_1992_2000',
    name: '市场经济大潮与住房商品化',
    startYear: 1992,
    endYear: 2000,
    urbanizationRate: 0.325, // 1992年27.46% -> 2000年36.22%
    lifeExpectancy: 71.4,
    higherEduRate: 0.115,    // 1999年高校扩招启动
    incomeGrowthFactor: 1.09,
    infantRiskFactor: 0.035,
    eraKeywords: ['南下务工', '住房商品化', '大哥大与BP机', '高校扩招']
  },
  {
    id: 'era_2001_2011',
    name: '加入WTO外贸腾飞与PC互联网',
    startYear: 2001,
    endYear: 2011,
    urbanizationRate: 0.455, // 2001年37.66% -> 2011年51.27%（城镇人口首超农村）
    lifeExpectancy: 74.8,
    higherEduRate: 0.269,
    incomeGrowthFactor: 1.11,
    infantRiskFactor: 0.018,
    eraKeywords: ['加入WTO', '取消农业税与新农合', '淘宝与QQ', '动车组开通']
  },
  {
    id: 'era_2012_2026',
    name: '高铁时代、移动支付与智能浪潮',
    startYear: 2012,
    endYear: 2026,
    urbanizationRate: 0.655, // 2012年52.57% -> 2025年超67%
    lifeExpectancy: 79.0,    // 国家卫健委最新人均预期寿命约79岁
    higherEduRate: 0.608,    // 高等教育进入普及化阶段（超60%）
    incomeGrowthFactor: 1.065,
    infantRiskFactor: 0.008,
    eraKeywords: ['八纵八横高铁', '移动支付普及', '新能源汽车', '人工智能与银发康养']
  }
];

export const CHINA_PROVINCES = [
  '北京', '天津', '河北', '山西', '内蒙古',
  '辽宁', '吉林', '黑龙江', '上海', '江苏',
  '浙江', '安徽', '福建', '江西', '山东',
  '河南', '湖北', '湖南', '广东', '广西',
  '海南', '重庆', '四川', '贵州', '云南',
  '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆'
] as const;

export function getBenchmarkByYear(year: number): EraBenchmark {
  return (
    NBS_CHINA_BENCHMARKS.find(
      (item) => year >= item.startYear && year <= item.endYear
    ) || NBS_CHINA_BENCHMARKS[NBS_CHINA_BENCHMARKS.length - 1]
  );
}
