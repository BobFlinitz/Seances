// Thèmes de séance, attribués à la main. Pour chaque exercice, le premier thème est le principal.
const T = {
  C: 'Conduite de balle',
  D: 'Dribble, feintes et 1 contre 1',
  K: 'Protéger et conserver le ballon',
  P: 'Passe et contrôle',
  S: 'Se démarquer et jouer en supériorité',
  L: 'Largeur et profondeur',
  M: 'Marquer des buts',
  F: 'Défendre et récupérer le ballon',
  v: 'Coordination et vitesse',
  a: 'Jonglage et adresse',
};
export const THEMES = [T.C, T.D, T.K, T.P, T.S, T.L, T.M, T.F];
export const EXTRAS = [T.v, T.a];

// '' = convient à toute séance (match libre, retour au calme).
const TAGS = {
  E1: 'Cv', E2: 'C', E3: 'KCF', E4: 'v', E5: 'v', E6: 'vP', E7: 'KPF', E8: 'PM', E9: 'C', E10: 'CDK', E11: 'PS', E12: 'C',
  E13: 'v', E14: 'v', E15: 'v', E16: 'v', E17: 'Cv', E18: 'F',
  A1: 'MDF', A2: 'D', A3: 'KCM', A4: 'PM', A5: 'SM', A6: 'LS', A7: 'CPM', A8: 'MS', A9: 'D', A10: 'M', A11: 'P', A12: 'MF',
  A13: 'MD', A14: 'DM', A15: 'DMF', A16: 'MS', A17: 'DPM', A18: 'PS', A19: 'SM', A20: 'LS', A21: 'SL', A22: 'S', A23: 'KSP',
  A24: 'P', A25: 'SL', A26: 'SL', A27: 'CD', A28: 'D', A29: 'MC', A30: 'DM', A31: 'SM', A32: 'KD', A33: 'P', A34: 'CD',
  A35: 'MP', A36: 'SDP', A37: 'F', A38: 'FD', A39: 'F', A40: 'FP',
  J1: 'D', J2: 'L', J3: 'FS', J4: '', J5: 'D', J6: '', J7: '', J8: '', J9: 'MLD', J10: 'LP', J11: 'PS', J12: 'P', J13: 'SL', J14: 'CL', J15: 'F',
  V1: 'v', V2: 'v', V3: 'v', V4: 'a', V5: 'v', V6: 'v', V7: 'v', V8: 'v', V9: 'a', V10: 'a', V11: 'Pv',
  R1: '', R2: 'M', R3: '', R4: 'P', R5: 'a',
};
export function themesOf(id) {
  if (!(id in TAGS)) throw new Error('Thèmes à attribuer dans tools/themes.mjs : ' + id);
  return [...TAGS[id]].map(k => T[k]);
}

// Nombre de joueurs à partir duquel l'exercice est réalisable tel quel (formes à effectif fixe seulement).
export const MIN_PLAYERS = { E7: 12, E12: 8, A6: 10, A19: 6, A20: 8, A21: 10, A22: 10, A25: 6, A26: 8, J1: 10, J2: 12, J3: 12, J4: 16, J5: 14, J6: 16,
  J7: 6, J8: 14, J9: 14, J10: 14, J11: 12, J12: 8, J13: 8, J14: 5, J15: 8, A37: 6, A39: 4, A40: 6 };

// Fiches classées dans une autre partie que celle de leur numéro (numéro gardé pour les séances déjà enregistrées).
export const PARTS = { J14: 'A' };
