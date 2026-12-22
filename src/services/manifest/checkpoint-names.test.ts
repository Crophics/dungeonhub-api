import { expect, test } from "bun:test"
import { CHECKPOINT_NAMES, getCheckpointNamesForDungeons } from "./checkpoint-names"

test("every seeded dungeon has a checkpoint name", () => {
    expect(Object.keys(CHECKPOINT_NAMES).map(Number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
})

test("getCheckpointNamesForDungeons skips unknown ids", () => {
    expect(getCheckpointNamesForDungeons([3, 9, 999])).toEqual({
        3: "Kell Echo",
        9: "Corrupted Puppeteer"
    })
})
