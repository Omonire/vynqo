export const PLANS = {
  free: {
    key: 'free',
    name: 'Free',
    price: 0,
    postsPerMonth: 3,
    features: [
      '3 posts a month',
      'Voice learning from your past posts',
      'Preview and approval in Telegram',
    ],
  },
  pro: {
    key: 'pro',
    name: 'Pro',
    price: 4.99,
    postsPerMonth: 30,
    features: [
      '30 posts a month',
      'Full voice learning, ideas and AI refinement',
      'Scheduling and auto-publishing to LinkedIn',
    ],
  },
  elite: {
    key: 'elite',
    name: 'Pro Plus (Elite)',
    price: 9.99,
    postsPerMonth: 120,
    features: [
      '120 posts a month',
      'Everything in Pro',
      'All new features as they ship (trends, growth insights)',
    ],
  },
};

export function planOf(key) {
  return PLANS[key] || PLANS.free;
}
