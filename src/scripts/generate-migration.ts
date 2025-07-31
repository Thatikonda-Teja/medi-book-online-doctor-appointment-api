import { execSync } from 'child_process';

const name = process.argv[2];
if (!name) {
  console.error('❌ Please provide a migration name.');
  process.exit(1);
}

const cmd = `ts-node -r tsconfig-paths/register ./node_modules/typeorm/cli.js migration:generate -d ./src/data-source.ts src/migrations/${name}`;
execSync(cmd, { stdio: 'inherit' });
