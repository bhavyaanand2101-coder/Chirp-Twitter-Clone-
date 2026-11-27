export function extractHashtags(content) {
  return [...new Set((content.match(/#[\p{L}\p{M}\p{N}_]{1,50}/gu) || []).map(tag => tag.slice(1).normalize('NFC').toLowerCase()))];
}
