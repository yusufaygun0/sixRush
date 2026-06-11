export const DICE_COUNT = 100;
export const EXPECTED_AVERAGE = 16.67;

export const RARITIES = [
  "Normal",
  "Lucky",
  "Rare",
  "Epic",
  "Legendary",
  "Mythic"
] as const;

export type Rarity = (typeof RARITIES)[number];

export const RARITY_MESSAGES: Record<Rarity, string> = {
  Normal: "Solid roll.",
  Lucky: "That was lucky.",
  Rare: "Rare hit.",
  Epic: "Epic luck.",
  Legendary: "Legendary roll.",
  Mythic: "Mythic. The dice gods noticed."
};

export function getRarity(sixCount: number): Rarity {
  if (sixCount >= 40) return "Mythic";
  if (sixCount >= 33) return "Legendary";
  if (sixCount >= 28) return "Epic";
  if (sixCount >= 23) return "Rare";
  if (sixCount >= 17) return "Lucky";
  return "Normal";
}

export function calculatePercentage(sixCount: number): number {
  return Number(((sixCount / DICE_COUNT) * 100).toFixed(2));
}

export function formatPercentage(value: number | string): string {
  return `${Number(value).toFixed(2)}%`;
}
