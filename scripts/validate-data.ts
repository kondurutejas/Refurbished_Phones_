import fs from 'node:fs';
import path from 'node:path';
import { CatalogSchema } from '../src/data/schema';

const dataPath = path.resolve(process.cwd(), 'src/data/phones.json');
const raw = fs.readFileSync(dataPath, 'utf-8');
const parsed = JSON.parse(raw);

const result = CatalogSchema.safeParse(parsed);

if (!result.success) {
  console.error('❌ Catalog validation failed:');
  for (const issue of result.error.issues) {
    console.error(`  - [${issue.path.join('.')}] ${issue.message}`);
  }
  process.exit(1);
}

console.log(`✅ Validated ${result.data.length} phone record(s) in src/data/phones.json`);
