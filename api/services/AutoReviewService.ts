import type { AutoReviewResult, ContentType, ViolationType } from '../../shared/types.js';

export interface AutoReviewResponse {
  result: AutoReviewResult;
  score: number;
  violationTypes: ViolationType[];
}

const VIOLATION_KEYWORDS: Record<ViolationType, string[]> = {
  PORNOGRAPHY: ['色情', '裸', '美女图', '激情', '黄', '成人', 'av'],
  VIOLENCE: ['暴力', '血', '打', '杀', '砍', '枪', '爆炸', '血腥'],
  ADVERTISEMENT: ['广告', '推广', '扫码', '加微信', 'vx', 'qq群', '购买', '优惠', '下单', '点击链接'],
  POLITICS: ['政治', '敏感词', '领导人', '反动'],
  GAMBLING: ['赌博', '博彩', '赌场', '下注', '彩票', '赢钱'],
  DRUGS: ['毒品', '吸毒', '摇头丸', '大麻', '可卡因'],
  HATE_SPEECH: ['歧视', '仇恨', '垃圾人种', '去死'],
  OTHER: [],
};

const IMAGE_SAMPLE_RESULTS: Array<{
  keywords: string[];
  types: ViolationType[];
  score: number;
  result: AutoReviewResult;
}> = [
  { keywords: ['风景', 'nature', '山', '海', 'sky'], types: [], score: 2, result: 'PASSED' },
  { keywords: ['美食', 'food', 'cafe', '咖啡'], types: [], score: 5, result: 'PASSED' },
  { keywords: ['product', '商品', '购物'], types: ['ADVERTISEMENT'], score: 72, result: 'NEEDS_REVIEW' },
  { keywords: ['sexy', 'lingerie', '比基尼', '泳装'], types: ['PORNOGRAPHY'], score: 85, result: 'NEEDS_REVIEW' },
  { keywords: ['nude', 'porn', 'xxx'], types: ['PORNOGRAPHY'], score: 98, result: 'REJECTED' },
  { keywords: ['weapon', '武器', '枪'], types: ['VIOLENCE'], score: 90, result: 'REJECTED' },
  { keywords: ['fight', '打斗'], types: ['VIOLENCE'], score: 78, result: 'NEEDS_REVIEW' },
];

function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return function () {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function performAutoReview(type: ContentType, content: string, id: string): AutoReviewResponse {
  const rand = seededRandom(id);
  const lowerContent = content.toLowerCase();

  if (type === 'text') {
    const matchedTypes: ViolationType[] = [];
    let maxScore = 0;

    for (const [vtype, keywords] of Object.entries(VIOLATION_KEYWORDS)) {
      for (const kw of keywords) {
        if (lowerContent.includes(kw)) {
          matchedTypes.push(vtype as ViolationType);
          maxScore = Math.min(100, maxScore + 20 + rand() * 25);
          break;
        }
      }
    }

    if (matchedTypes.length === 0) {
      const noise = Math.floor(rand() * 15);
      return {
        result: 'PASSED',
        score: noise,
        violationTypes: [],
      };
    }

    if (maxScore >= 85) {
      return { result: 'REJECTED', score: Math.min(100, Math.round(maxScore)), violationTypes: matchedTypes };
    }

    return { result: 'NEEDS_REVIEW', score: Math.round(maxScore), violationTypes: matchedTypes };
  } else {
    let matched: (typeof IMAGE_SAMPLE_RESULTS)[0] | null = null;
    for (const sample of IMAGE_SAMPLE_RESULTS) {
      for (const kw of sample.keywords) {
        if (lowerContent.includes(kw.toLowerCase())) {
          matched = sample;
          break;
        }
      }
      if (matched) break;
    }

    if (!matched) {
      const noise = rand();
      if (noise < 0.55) {
        return { result: 'PASSED', score: Math.floor(rand() * 15), violationTypes: [] };
      } else if (noise < 0.85) {
        return { result: 'NEEDS_REVIEW', score: 50 + Math.floor(rand() * 30), violationTypes: ['OTHER'] };
      } else {
        return { result: 'REJECTED', score: 88 + Math.floor(rand() * 10), violationTypes: ['PORNOGRAPHY'] };
      }
    }

    const scoreVariance = Math.floor((rand() - 0.5) * 10);
    return {
      result: matched.result,
      score: Math.max(0, Math.min(100, matched.score + scoreVariance)),
      violationTypes: [...matched.types],
    };
  }
}
