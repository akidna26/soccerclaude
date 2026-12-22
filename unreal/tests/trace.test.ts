// Merekam laga dari simulasi web: setiap tick, keadaan sebelum dan sesudah, sebagai baris angka. Dibaca parity.cpp.
import { it } from 'vitest';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createMatch, step } from '../../src/sim/match';
import type { Action, Command } from '../../src/sim/types';
import { flat, actRow as act, HO, CH } from './rows';
it('rekam', () => {
  const dir = process.env.TRACE_DIR!; mkdirSync(dir, { recursive: true }); let q = 7; const R = () => (q = q * 16807 % 2147483647) / 2147483647;
  const acts: Action[] = [{ t: 'shoot', mode: 'normal', jurus: false }, { t: 'shoot', mode: 'normal', jurus: true }, { t: 'shoot', mode: 'finesse', jurus: false }, { t: 'shoot', mode: 'chip', jurus: false }, { t: 'fake' }, { t: 'pass', lob: false }, { t: 'pass', lob: true }, { t: 'pass', lob: false, go: true }, { t: 'through', lob: false, jurus: true }, { t: 'through', lob: true, jurus: false }, { t: 'skill', dx: .7, dz: .5, jurus: false }, { t: 'skill', dx: 1, dz: -.3, jurus: true }, { t: 'tackle' }, { t: 'block' }, { t: 'block' }, { t: 'slide' }, { t: 'switch' }, { t: 'rush' }, { t: 'save' }];
  const T = [['bima', 'rara', 'jabrik'], ['ucup', 'adit', 'danu'], ['ucup', 'rara', 'danu'], ['bima', 'adit', 'jabrik']] as never[];
  for (let m = 0; m < 24; m++) {
    const human = m % 2 === 1, a = m % 4, cfg = { teams: [T[a], T[a ^ 1]] as never, duration: 45, difficulty: (m % 3) as 0, seed: m * 977 + 3, ctrl: [human, false] as [boolean, boolean] }, s = createMatch(cfg), rows: string[] = []; let c: Command = { mx: 0, mz: 0, sprint: false, hold: null };
    rows.push([...(cfg.teams as unknown as string[][]).flat().map(CH), cfg.duration, cfg.difficulty, cfg.seed, +human].join(' '), flat(s).join(' '));
    for (let n = 0; n < 9000 && s.phase !== 'end'; n++) {
      if (n % 25 === 0) c = { mx: R() * 2 - 1, mz: R() * 2 - 1, sprint: R() < .4, hold: (['shoot', 'pass', 'through', null] as const)[Math.floor(R() * 4)], press: R() < .4, second: R() < .3 }; const now: Command = { ...c, act: human && R() < .06 ? acts[Math.floor(R() * acts.length)] : undefined };
      if (now.act) now.hold = null; step(s, human ? { 0: now } : {}); rows.push([+human, now.mx, now.mz, +now.sprint, HO(now.hold), +!!now.press, +!!now.second, ...act(human ? now.act : null)].join(' '), flat(s).join(' '));
    } writeFileSync(`${dir}/${m}.txt`, rows.join('\n') + '\n');
  }
}, 60000);
