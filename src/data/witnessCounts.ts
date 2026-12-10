// Standalone witness count index (<2KB); zero curatedWitnesses imports.
const C: Record<string, number> = {};
const R: Array<[string, number, number, number, string]> = [];
for (const blk of `genesis>1:1=7[1-5],3:15=4,22:8|exodus>3:14,12:13|deuteronomy>32:8,32:35|job>19:25|psalms>1:1[1-6],22:16=4,23:1[1-6],46:1,51:10=4[10-12],73:25[25-26],119:105,139:1[1-24]|proverbs>3:5=2|isaiah>6:1=4[1-5],7:14=4,9:6=2,40:31,53:5=4[4-6],53:11=5|jeremiah>31:31|habakkuk>2:4=2|matthew>5:3=6[3-12],11:28=4,16:17|mark>16:8|luke>15:11[1-32],23:34|john>1:1=5,1:14=4,3:16=4,7:53,8:12,10:11,14:6|acts>2:1[1-47]|romans>1:16[16-17],3:23[23-26],5:1,8:1,8:28=4|1-corinthians>13:1=4[1-13],15:55[50-58]|2-corinthians>4:17[16-18],5:21=4|galatians>2:20|ephesians>1:3=4[2-7],2:8=4[8-10]|philippians>2:6[5-11],4:6[6-7]|colossians>1:15[15-17]|1-timothy>3:16|hebrews>4:15[14-16],10:5,11:1,12:1[1-3]|james>1:2[2-5]|1-peter>1:3|1-john>4:8|revelation>5:5[5-6],13:18,21:1[1-5]`.split('|')) {
  const [b, rest] = blk.split('>');
  for (const item of rest.split(',')) {
    const m = item.match(/^(\d+):(\d+)(?:=(\d+))?(?:\[(\d+)-(\d+)\])?$/);
    if (!m) continue;
    const k = `${b}:${m[1]}:${m[2]}`;
    C[k] = m[3] ? +m[3] : 3;
    if (m[4]) R.push([b, +m[1], +m[4], +m[5], k]);
  }
}
R.push(['john', 8, 1, 11, 'john:7:53']);
export function getCuratedWitnessCountForVerse(bookId: string, chapter: number, verse: number): number {
  const b = bookId.trim().toLowerCase();
  const exact = C[`${b}:${chapter}:${verse}`];
  if (exact) return exact;
  for (const [rb, rc, s, e, k] of R) if (rb === b && rc === chapter && verse >= s && verse <= e) return C[k] ?? 0;
  return 0;
}
export function getCuratedWitnessVersesForBookChapter(bookId: string, chapter: number): number[] {
  const p = `${bookId.trim().toLowerCase()}:${chapter}:`;
  const v: number[] = [];
  for (const k of Object.keys(C)) if (k.startsWith(p)) { const n = Number(k.slice(p.length)); if (Number.isFinite(n)) v.push(n); }
  return v.sort((a, b) => a - b);
}
