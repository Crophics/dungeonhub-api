import { zISO8601DateString, zInt64, zNaturalNumber, zWholeNumber } from "@/schema/output"
import { registry } from "@/schema/registry"
import { z } from "zod"
import { zPlayerInfo } from "./PlayerInfo"

enum ReportSource {
    Manual = "Manual",
    CheatCheck = "CheatCheck",
    WebReport = "WebReport",
    BlacklistedPlayerCascade = "BlacklistedPlayerCascade"
}

/** Mirrors Services cheat_detection/types.go (cheat check beta-3.0.0): bit n = 2^n. */
export enum CheatFlagIndex {
    Manual,
    ShatteredThrone,
    PitOfHeresy,
    Prophecy,
    GraspOfAvarice,
    Duality,
    SpireOfTheWatcher,
    GhostsOfTheDeep,
    WarlordsRuin,
    VespersHost,
    SunderedDoctrine,
    Equilibrium,
    Dungeon12,
    Dungeon13,
    Dungeon14,
    Dungeon15,
    Dungeon16,
    Dungeon17,
    Dungeon18,
    Dungeon19,
    Dungeon20,
    Dungeon21,
    Dungeon22,
    Dungeon23,
    Dungeon24,
    Dungeon25,
    Dungeon26,
    Dungeon27,
    Dungeon28,
    Dungeon29,
    Dungeon30,
    Dungeon31,
    Dungeon32,
    Bit33,
    Bit34,
    Bit35,
    Bit36,
    Bit37,
    Bit38,
    Bit39,
    Bit40,
    Bit41,
    Bit42,
    Bit43,
    Bit44,
    Bit45,
    RestrictedPGCR,
    PlayerHeavyAmmoKills,
    FastLowmanCheckpoint,
    UnlikelyLowman,
    PlayerKillsShare,
    TimeDilation,
    FirstClear,
    Solo,
    TotalInstanceKills,
    TwoPlusCheaters,
    PlayerTotalKills,
    PlayerWeaponDiversity,
    PlayerSuperKills,
    PlayerGrenadeKills,
    TooFast,
    TooFewPlayersCheckpoint,
    TooFewPlayersFresh
}

export type CheatCheckBitmask = z.infer<typeof zCheatCheckBitmask>
export const zCheatCheckBitmask = registry.register(
    "CheatCheckBitmask",
    zInt64().openapi({
        type: "string",
        format: "int64",
        description:
            "A bitmask of flagged heuristics:\n" +
            Object.entries(CheatFlagIndex)
                .filter((t): t is [string, CheatFlagIndex] => typeof t[1] === "number")
                .map(([key, value]) => `2^${value} = ${key}`)
                .join("\n")
    })
)

export type InstanceBlacklist = z.infer<typeof zInstanceBlacklist>
export const zInstanceBlacklist = registry.register(
    "InstanceBlacklist",
    z.object({
        instanceId: zInt64(),
        reportSource: z.nativeEnum(ReportSource),
        reportId: zNaturalNumber().nullable(),
        cheatCheckVersion: z.string().nullable(),
        reason: z.string(),
        createdAt: zISO8601DateString()
    })
)

export type InstanceFlag = z.infer<typeof zInstanceFlag>
export const zInstanceFlag = registry.register(
    "InstanceFlag",
    z.object({
        flaggedAt: zISO8601DateString(),
        cheatCheckVersion: z.string(),
        cheatProbability: z.number().nonnegative(),
        cheatCheckBitmask: zCheatCheckBitmask
    })
)

export type InstancePlayerFlag = z.infer<typeof zInstancePlayerFlag>
export const zInstancePlayerFlag = registry.register(
    "InstancePlayerFlag",
    z.object({
        flaggedAt: zISO8601DateString(),
        cheatCheckVersion: z.string(),
        cheatProbability: z.number().nonnegative(),
        cheatCheckBitmask: zCheatCheckBitmask,
        instanceId: zInt64(),
        membershipId: zInt64(),
        instanceDate: zISO8601DateString()
    })
)

export type InstancePlayerStanding = z.infer<typeof zInstancePlayerStanding>
export const zInstancePlayerStanding = registry.register(
    "InstancePlayerStanding",
    z.object({
        playerInfo: zPlayerInfo,
        flags: z.array(zInstancePlayerFlag),
        clears: zWholeNumber(),
        completed: z.boolean(),
        timePlayedSeconds: zWholeNumber(),
        blacklistedInstances: z.array(
            z.object({
                instanceId: zInt64(),
                instanceDate: zISO8601DateString(),
                reason: z.string(),
                individualReason: z.string().nullable(),
                createdAt: zISO8601DateString()
            })
        ),
        otherRecentFlags: z.array(zInstancePlayerFlag)
    })
)
