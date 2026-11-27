import { extractHashtags } from '../src/utils/hashtagUtils.js';
import { trendingPipeline } from '../src/services/trendingService.js';

describe('hashtag extraction', () => {
  test('normalizes tags and removes duplicates', () => expect(extractHashtags('Hi #College #coding #college')).toEqual(['college','coding']));
  test('supports unicode tags and ignores plain text', () => expect(extractHashtags('नमस्ते #कैंपस and chirp')).toEqual(['कैंपस']));
});
describe('trending aggregation', () => {
  test('matches a rolling 24 hour range and groups to top five', () => {
    const now=new Date('2026-11-21T12:00:00Z'), pipeline=trendingPipeline(now);
    expect(pipeline[0].$match.createdAt.$gte.toISOString()).toBe('2026-11-20T12:00:00.000Z');
    expect(pipeline[1]).toHaveProperty('$unwind','$hashtags');
    expect(pipeline[2].$group.postCount).toEqual({$sum:1});
    expect(pipeline[4].$limit).toBe(5);
  });
});
