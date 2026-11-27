import Post from '../models/Post.js';

export function trendingPipeline(now = new Date()) {
  return [
    {
      $match: {
        createdAt: {
          $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000),
          $lte: now
        },
        isRemoved: false
      }
    },
    { $unwind: '$hashtags' },
    { $group: { _id: '$hashtags', postCount: { $sum: 1 } } },
    { $sort: { postCount: -1, _id: 1 } },
    { $limit: 5 },
    {
      $project: {
        _id: 0,
        tag: '$_id',
        hashtag: '$_id',
        postCount: 1,
        timeWindow: { $literal: '24h' },
        trendDirection: { $literal: 'up' }
      }
    }
  ];
}

export const getTrending = (now) => Post.aggregate(trendingPipeline(now));
