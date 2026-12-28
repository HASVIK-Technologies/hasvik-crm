/**
 * The leads list's four totals, counted from the rows on screen. Used when the list is filtered by something the KPI
 * endpoint does not understand (such as the responsible person), so the cards never contradict the list.
 */
export function countLeadKpis(rows: ReadonlyArray<{ isActive?: boolean; leadStatus?: string }>) {
  const withStatus = (status: string) => rows.filter((row) => row.leadStatus?.toUpperCase() === status).length;
  return {
    total: rows.length,
    active: rows.filter((row) => row.isActive !== false).length,
    new: withStatus("NEW"),
    interested: withStatus("INTERESTED"),
    won: withStatus("WON"),
  };
}
