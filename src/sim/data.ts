import type { CharDef, CharId, JurusId, JurusSlot } from './types';

/** Arena 01 — Gawang Sandal. Metres. x = panjang lapangan, z = lebar (+z mendekati kamera). */
export const PITCH = { hw: 16, hd: 8.7, goalHalf: 1.8, goalH: 2.0, wallZ: 9.6, wallX: 18.2, boxD: 4, boxHalf: 3.9 };
export const TICK = 1 / 60;
export const BALL_R = 0.15;
export const GRAV = 14;

const S = (speed: number, dribble: number, shoot: number, pass: number, defend: number, save: number, stamina: number) => ({ speed, dribble, shoot, pass, defend, save, stamina });

/** Angka roster mengikuti GDD §13.2 (hipotesis balancing). `save` dipisah dari `defend`. */
export const CHARS: Record<CharId, CharDef> = {
  bima: { id: 'bima', name: 'Bima', archetype: 'Power Striker', weak: 'Lambat berbelok', role: 'field', stats: S(65, 55, 95, 70, 40, 30, 75), jurus: { shoot: 'halilintar' }, signature: 'halilintar' },
  ucup: { id: 'ucup', name: 'Ucup', archetype: 'Speed Dribbler', weak: 'Kalah adu badan', role: 'field', stats: S(95, 90, 55, 65, 35, 30, 65), jurus: { skill: 'bayangan', shoot: 'roket' }, signature: 'bayangan' },
  adit: { id: 'adit', name: 'Adit', archetype: 'Playmaker', weak: 'Lemah bertahan', role: 'field', stats: S(70, 80, 65, 95, 45, 30, 75), jurus: { through: 'siluman', shoot: 'pisang' }, signature: 'siluman' },
  rara: { id: 'rara', name: 'Rara', archetype: 'Technical Forward', weak: 'Cepat capek', role: 'field', stats: S(85, 90, 75, 80, 40, 30, 60), jurus: { shoot: 'pisang' }, signature: 'pisang' },
  jabrik: { id: 'jabrik', name: 'Jabrik', archetype: 'Kiper Refleks', weak: 'Di luar kotak', role: 'keeper', stats: S(60, 45, 45, 65, 50, 95, 70), jurus: { save: 'beton' }, signature: 'beton' },
  danu: { id: 'danu', name: 'Danu', archetype: 'Bek jadi Kiper', weak: 'Kurang lincah', role: 'keeper', stats: S(55, 50, 75, 65, 95, 80, 85), jurus: { save: 'benteng' }, signature: 'benteng' },
};

export interface JurusDef { id: JurusId; name: string; slot: JurusSlot; cost: number; windup: number; speed: number; curve: number; force: number; recovery: number; shout: string; color: string; desc: string; counter: string }
export const JURUS: Record<JurusId, JurusDef> = {
  halilintar: { id: 'halilintar', name: 'Tendangan Halilintar', slot: 'shoot', cost: 50, windup: .42, speed: 28, curve: 0, force: 1, recovery: .6, shout: 'RASAKAN! TENDANGAN HALILINTAR!', color: '#7fe3ff', desc: 'Tembakan lurus bertenaga petir. Bisa menembus tangkapan biasa.', counter: 'Rebut saat ancang-ancang, atau tahan dengan jurus kiper.' },
  pisang: { id: 'pisang', name: 'Tendangan Pisang', slot: 'shoot', cost: 45, windup: .34, speed: 20, curve: 26, force: .62, recovery: .45, shout: 'BELOK! TENDANGAN PISANG!', color: '#ffd83d', desc: 'Bola melengkung melewati bek dan menipu kiper.', counter: 'Bolanya lebih pelan. Tangkis telat, jangan buru-buru.' },
  roket: { id: 'roket', name: 'Roket Gang', slot: 'shoot', cost: 45, windup: .22, speed: 31, curve: 0, force: .74, recovery: .55, shout: 'ROKET GANG!', color: '#ff7a2e', desc: 'Ancang-ancang singkat, bola sangat cepat, arah kurang akurat.', counter: 'Tutup jalur tembak dari dekat.' },
  siluman: { id: 'siluman', name: 'Umpan Siluman', slot: 'through', cost: 30, windup: .2, speed: 17, curve: 9, force: 0, recovery: .25, shout: 'HILANG... UMPAN SILUMAN!', color: '#9d8bff', desc: 'Umpan samar yang tak bisa dipotong di awal lintasan.', counter: 'Jaga penerimanya, bukan bolanya.' },
  bayangan: { id: 'bayangan', name: 'Bayangan Gang', slot: 'skill', cost: 40, windup: 0, speed: 0, curve: 0, force: 0, recovery: 0, shout: 'KEJAR BAYANGANKU!', color: '#ffe27a', desc: 'Lari berbayang, sulit direbut selama sesaat.', counter: 'Mundur dan tunggu efeknya habis.' },
  beton: { id: 'beton', name: 'Tangan Beton', slot: 'save', cost: 40, windup: 0, speed: 0, curve: 0, force: 1, recovery: .5, shout: 'TANGAN BETOOON!', color: '#ffb35c', desc: 'Terkaman jauh dengan jendela waktu sempit.', counter: 'Pancing lebih dulu dengan tembakan tipuan.' },
  benteng: { id: 'benteng', name: 'Benteng Gang', slot: 'save', cost: 40, windup: 0, speed: 0, curve: 0, force: .85, recovery: .6, shout: 'JANGAN HARAP LEWAT!', color: '#8fe07a', desc: 'Badan jadi tembok: jangkauan lebar tanpa melompat.', counter: 'Arahkan ke pojok atau cungkil bola.' },
};
export const ENERGY_START = 35;
/** Lama tahan (detik) sampai tenaga penuh, lalu sampai cincin emas. */
export const CHARGE_FULL = 0.62, CHARGE_GOLD = 0.95, CHARGE_AUTO = 1.7;
