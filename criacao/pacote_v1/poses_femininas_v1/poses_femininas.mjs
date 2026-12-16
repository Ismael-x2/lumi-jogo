export const femaleBase = {
  "schemaVersion": 1,
  "baseId": "base_feminina_v1",
  "canvas": [
    1128,
    1394
  ],
  "anchor": [
    536,
    1392
  ],
  "poseIds": [
    "neutra",
    "duas_maos_bolso",
    "uma_mao_bolso",
    "maos_atras"
  ],
  "poses": {
    "neutra": "bases/feminino/neutra.png",
    "duas_maos_bolso": "bases/feminino/duas_maos_bolso.png",
    "uma_mao_bolso": "bases/feminino/uma_mao_bolso.png",
    "maos_atras": "bases/feminino/maos_atras.png"
  },
  "aliases": {
    "neutral": "neutra",
    "both_hands_pocket": "duas_maos_bolso",
    "one_hand_pocket": "uma_mao_bolso",
    "hands_back": "maos_atras"
  },
  "mode": "full_base_sprite",
  "preserveExistingNeutral": true,
  "starterPresetsPoseSupport": [
    "neutra"
  ],
  "danceIncluded": false
};
export function mergeFemaleBase(catalog) {
  const old = catalog?.baseModels?.feminino;
  if (!old || old.id !== femaleBase.baseId) throw new Error('Base feminina v1 não encontrada; não substituir outro modelo.');
  return {...catalog, baseModels:{...catalog.baseModels,feminino:{...old,poses:{...old.poses,...femaleBase.poses}}}};
}
export function resolveFemaleBasePose(poseId) {
  const id = femaleBase.aliases[poseId] ?? poseId;
  if (!Object.hasOwn(femaleBase.poses,id)) throw new Error('Pose feminina indisponível: '+poseId);
  return femaleBase.poses[id];
}
