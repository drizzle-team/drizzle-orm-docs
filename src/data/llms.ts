export const title = 'Drizzle';
export const description = 'Drizzle is a modern TypeScript ORM developers wanna use in their next project. It is lightweight at only ~7.4kb minified+gzipped, and it\'s tree shakeable with exactly 0 dependencies. It supports every PostgreSQL, MySQL, SQLite and SingleStore database and is serverless-ready by design.';

// The full docs of each database, served at /llms-full/<file>.txt.
export const llmsDialectFiles: Record<string, { file: string; name: string }> = {
  pg: { file: 'postgresql', name: 'PostgreSQL' },
  mysql: { file: 'mysql', name: 'MySQL' },
  sqlite: { file: 'sqlite', name: 'SQLite' },
  singlestore: { file: 'singlestore', name: 'SingleStore' },
  mssql: { file: 'mssql', name: 'MSSQL' },
  cockroach: { file: 'cockroachdb', name: 'CockroachDB' },
};