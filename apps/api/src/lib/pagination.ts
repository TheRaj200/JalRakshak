import type { Client, InStatement, InValue } from '@libsql/client';
import type { PageInfo, PageQuery } from '@jalrakshak/contracts';

export async function pagedQuery(db: Client, select: { sql: string; args: InValue[] }, count: InStatement, query: PageQuery) {
  const [rows, totals] = await db.batch([
    { sql: `${select.sql} LIMIT ? OFFSET ?`, args: [...select.args, query.pageSize, (query.page - 1) * query.pageSize] },
    count,
  ], 'read');
  const total = Number(totals.rows[0]?.total ?? 0);
  const pagination: PageInfo = { page: query.page, pageSize: query.pageSize, total, totalPages: Math.max(1, Math.ceil(total / query.pageSize)) };
  return { rows: rows.rows, pagination };
}
export const searchPattern = (search: string) => `%${search.replace(/[\\%_]/g, c => `\\${c}`)}%`;
