export const photoGap = 7;

// Choose row breaks for the whole sequence so the last photo never ends up stranded.
// Each row uses the actual proportions of the images, including portrait photos.
export function balancedRows(aspects: number[], width: number) {
  if (!aspects.length || width <= 0) return [];
  const target = Math.max(125, Math.min(190, width * .43));
  const maxColumns = width < 500 ? 3 : 5;
  const sizes = new Array<number>(aspects.length);
  const costs = new Array<number>(aspects.length + 1).fill(Infinity);
  costs[aspects.length] = 0;
  for (let start = aspects.length - 1; start >= 0; start--) {
    let sum = 0;
    for (let n = 1; n <= maxColumns && start + n <= aspects.length; n++) {
      sum += aspects[start + n - 1];
      if (n === 1 && aspects.length > 1 && sum < 2) continue;
      const height = (width - (n - 1) * photoGap) / sum;
      const cost = Math.log(height / target) ** 2 + costs[start + n];
      if (cost < costs[start]) {
        costs[start] = cost;
        sizes[start] = n;
      }
    }
  }
  const rows: {start: number; count: number; height: number}[] = [];
  for (let start = 0; start < aspects.length;) {
    const count = sizes[start] ?? 1;
    const sum = aspects.slice(start, start + count).reduce((a,b) => a+b, 0);
    const height = (width - (count - 1) * photoGap) / sum;
    rows.push({start, count, height});
    start += count;
  }
  return rows;
}
