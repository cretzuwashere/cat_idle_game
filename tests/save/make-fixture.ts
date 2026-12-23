// node tests/save/make-fixture.ts     writes tests/fixtures/saves/v<VERSION>-*.txt with the current build.
// Until the first public release the files may be written anew. AFTER A VERSION HAS SHIPPED ITS FILES MUST NEVER CHANGE:
// they stand for the saves of real players. Raise VERSION, add a migration, then run this for the new version.
import { mkdirSync, writeFileSync } from 'node:fs';
import { Game, LOOKAHEAD } from '../../src/engine/index.ts';
import { encode } from '../../src/save/envelope.ts';
import { VERSION } from '../../src/save/migrations.ts';
import { rich } from './rich.ts';

const early = Game.create(2026);
early.dispatch({ type: 'place', hh: 0, cat: 'cat_pudding', pos: 0, posture: 'shove' });
early.dispatch({ type: 'policy', hh: 0, policy: LOOKAHEAD });
early.advance(1800);

const dir = 'tests/fixtures/saves';
mkdirSync(dir, { recursive: true });
for (const [name, state] of [['early', early.s], ['rich', rich()]] as const) {
  writeFileSync(`${dir}/v${VERSION}-${name}.txt`, encode(state, Date.UTC(2026, 11, 23)) + '\n');
}
