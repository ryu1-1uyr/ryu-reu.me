/** 記事をシェアしたときに出すタイトル (OGP / Twitter カード / X の投稿文で共通) */
export function toShareTitle(postTitle: string): string {
  return `ReUの雑記｜${postTitle}`;
}
