import { expect, test } from "bun:test"
import { CheatFlagIndex } from "./InstanceStanding"

test("cheat flag bits match the Services beta-3.0.0 layout", () => {
    expect(CheatFlagIndex.Manual).toBe(0)
    expect(CheatFlagIndex.ShatteredThrone).toBe(1)
    expect(CheatFlagIndex.Equilibrium).toBe(11)
    expect(CheatFlagIndex.Dungeon32).toBe(32)
    expect(CheatFlagIndex.RestrictedPGCR).toBe(46)
    expect(CheatFlagIndex.TooFewPlayersCheckpoint).toBe(61)
    expect(CheatFlagIndex.TooFewPlayersFresh).toBe(62)
})
