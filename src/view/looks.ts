import type { CharId } from '../sim/types';
export type HairStyle = 'short' | 'messy' | 'bowl' | 'pony' | 'spiky' | 'buzz' | 'peci' | 'hijab' | 'cap';
export interface Look { skin: string; hair: string; hairStyle: HairStyle; shirt: string; trim: string; cut: 'tee' | 'loose' | 'singlet' | 'long' | 'jersey'; shorts: string; shortsTrim: string; feet: 'bare' | 'sandal' | 'shoe'; footColor: string; bulk: number; height: number; print: 'none' | 'dino' | 'robocat' | 'hero' | 'crest' | 'stripes' | 'number'; num: number; gloves?: [string, string]; brow: number; lash?: boolean; plaster?: boolean; skirt?: boolean; tag: string }
export const LOOKS: Record<CharId, Look> = {
  bima: { skin: '#c98654', hair: '#2a211f', hairStyle: 'messy', shirt: '#c23a2b', trim: '#f0dfc4', cut: 'tee', shorts: '#2e3354', shortsTrim: '#d8d3c6', feet: 'bare', footColor: '#c98654', bulk: 1.04, height: 1.02, print: 'none', num: 9, brow: 1, plaster: true, tag: '#c23a2b' },
  ucup: { skin: '#b57344', hair: '#231b1a', hairStyle: 'short', shirt: '#f2bd2e', trim: '#c7741d', cut: 'singlet', shorts: '#3f7d74', shortsTrim: '#f3e3b8', feet: 'sandal', footColor: '#2f6fb5', bulk: .86, height: .97, print: 'dino', num: 7, brow: .4, tag: '#f2bd2e' },
  adit: { skin: '#d49a6a', hair: '#30241f', hairStyle: 'bowl', shirt: '#3f7fc4', trim: '#dcebf5', cut: 'loose', shorts: '#4a5f80', shortsTrim: '#8ea3bd', feet: 'shoe', footColor: '#e9e2d2', bulk: .93, height: 1.0, print: 'robocat', num: 8, brow: .1, tag: '#3f7fc4' },
  rara: { skin: '#cf9163', hair: '#2b1d20', hairStyle: 'pony', shirt: '#7d4bb0', trim: '#f4c84a', cut: 'jersey', shorts: '#2b2838', shortsTrim: '#7d4bb0', feet: 'shoe', footColor: '#d95a4e', bulk: .9, height: .98, print: 'number', num: 10, brow: .5, lash: true, tag: '#7d4bb0' },
  jabrik: { skin: '#bd7a49', hair: '#1f1a20', hairStyle: 'spiky', shirt: '#ee7a24', trim: '#2b2b33', cut: 'long', shorts: '#33343d', shortsTrim: '#ee7a24', feet: 'bare', footColor: '#bd7a49', bulk: .98, height: 1.04, print: 'hero', num: 1, gloves: ['#3a8f63', '#d8433a'], brow: 1.1, tag: '#ee7a24' },
  danu: { skin: '#a9673c', hair: '#241c1a', hairStyle: 'buzz', shirt: '#3f8f46', trim: '#e8e2cd', cut: 'jersey', shorts: '#56483c', shortsTrim: '#c9b48f', feet: 'sandal', footColor: '#3f8f46', bulk: 1.26, height: 1.03, print: 'stripes', num: 4, gloves: ['#d9cfb6', '#d9cfb6'], brow: .8, tag: '#3f8f46' },
};
/** Warga di pinggir lapangan. */
export const WARGA: Look[] = [
  { skin: '#b57747', hair: '#7a3550', hairStyle: 'hijab', shirt: '#b0506a', trim: '#f0d0b0', cut: 'long', shorts: '#8a3f5a', shortsTrim: '#e8b48c', feet: 'sandal', footColor: '#8a4a34', bulk: 1.15, height: 1.06, print: 'none', num: 0, brow: 0, skirt: true, tag: '' },
  { skin: '#a5683d', hair: '#1d1b22', hairStyle: 'peci', shirt: '#e9e3d3', trim: '#cfc6ae', cut: 'singlet', shorts: '#4a6a5c', shortsTrim: '#c9a54e', feet: 'sandal', footColor: '#5a3a28', bulk: 1.2, height: 1.12, print: 'none', num: 0, brow: .2, skirt: true, tag: '' },
  { skin: '#c08455', hair: '#c8382e', hairStyle: 'cap', shirt: '#7fb3a6', trim: '#f0e6cf', cut: 'tee', shorts: '#6b5a48', shortsTrim: '#6b5a48', feet: 'sandal', footColor: '#d04a3a', bulk: .84, height: .84, print: 'robocat', num: 0, brow: .1, tag: '' },
];
