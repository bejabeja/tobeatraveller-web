// `rows` come ranked, so the first one is the highest.
export const percentOfHighest = (row, rows) => (rows[0].total > 0 ? (row.total / rows[0].total) * 100 : 0);
