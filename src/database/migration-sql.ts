export function stripMigrationTransactionWrapper(rawSql: string): string {
  const lines = rawSql.split(/\r?\n/);

  let firstContentLine = 0;
  while (firstContentLine < lines.length && lines[firstContentLine]?.trim() === '') {
    firstContentLine += 1;
  }
  if (/^BEGIN\s*;\s*$/i.test(lines[firstContentLine]?.trim() ?? '')) {
    lines.splice(firstContentLine, 1);
  }

  let lastContentLine = lines.length - 1;
  while (lastContentLine >= 0) {
    const line = lines[lastContentLine]?.trim() ?? '';
    if (line === '' || line.startsWith('--')) {
      lastContentLine -= 1;
      continue;
    }
    break;
  }
  if (/^COMMIT\s*;\s*$/i.test(lines[lastContentLine]?.trim() ?? '')) {
    lines.splice(lastContentLine, 1);
  }

  return lines.join('\n').trim();
}

export type MigrationQuery = (text: string, values?: string[]) => Promise<unknown>;

export async function executeMigrationTransaction(
  query: MigrationQuery,
  migrationName: string,
  rawSql: string,
): Promise<void> {
  const sql = stripMigrationTransactionWrapper(rawSql);

  await query('BEGIN');
  try {
    await query(sql);
    await query(
      'INSERT INTO schema_migrations(name) VALUES($1) ON CONFLICT (name) DO NOTHING',
      [migrationName],
    );
    await query('COMMIT');
  } catch (error) {
    await query('ROLLBACK');
    throw error;
  }
}
