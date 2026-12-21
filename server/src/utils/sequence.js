/**
 * Generates the next unique sequential code (e.g. LD-2026-0435) by scanning the
 * highest numeric suffix currently in the table instead of `count() + offset`.
 * Prevents P2002 unique constraint collisions after deletions or archiving.
 */
export async function nextSequenceCode(tx, modelName, fieldName, prefix, baseMin = 1, padLength = 4) {
  const rows = await tx[modelName].findMany({
    select: { [fieldName]: true },
  });
  let maxSeq = baseMin - 1;
  for (const row of rows) {
    const val = String(row[fieldName] || '');
    const match = val.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(padLength, '0')}`;
}
