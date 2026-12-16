// Single source of truth for the standalone launch page copy.
//
// The 8+ explanation has no approved full wording in the handoff. It is kept
// here as an explicitly unapproved configuration so the modal, prefab labels
// and tests can share one source; replace it only after the final wording is
// confirmed for the WeChat review submission.
export const LAUNCH_COPY = {
  title: '喵了个喵咪呀',
  button: '开始游戏',
  advice: {
    header: '健康游戏忠告',
    lines: [
      '抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。',
      '适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。',
    ],
  },
  rating: {
    title: '适龄提示',
    badge: '8+',
    body: [
      '本游戏为轻度休闲消除类游戏，',
      '适合 8 周岁及以上用户。',
      '请合理安排游戏时间，注意保护视力，',
      '在家长指导下健康游戏。',
    ],
    close: '我知道了',
    /** Release blocker: final 8+ explanation wording is pending platform confirmation. */
    approved: false,
    reviewNote: '发布前需按公众平台最终确认的 8+ 适龄说明核对并替换本弹窗正文。',
  },
} as const;

export type LaunchCopy = typeof LAUNCH_COPY;
