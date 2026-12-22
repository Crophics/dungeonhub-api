/** Version ids seeded by Services (seeds/dungeons.json). */
export const DungeonVersion = {
    Standard: 1,
    Master: 4,
    Contest: 32,
    Explorer: 64,
    Eternity: 65,
    Ultimatum: 66
} as const

/** Rite of the Nine tiers: they count toward the parent dungeon's clears but are never Standard, Master or Contest. */
export const RITE_OF_THE_NINE_VERSION_IDS: readonly number[] = [
    DungeonVersion.Explorer,
    DungeonVersion.Eternity,
    DungeonVersion.Ultimatum
]
