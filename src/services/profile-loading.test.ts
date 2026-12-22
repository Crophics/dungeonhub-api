import { describe, expect, test } from "bun:test"

import { estimateSecondsLeft } from "@/services/profile-loading"

describe("estimateSecondsLeft", () => {
    test("adds a margin to the measured speed", () => {
        expect(estimateSecondsLeft(500, [], 25)).toBe(31)
    })

    test("shares with other open profiles, up to this one's own size", () => {
        expect(estimateSecondsLeft(100, [100, 5000], 10)).toBe(44)
    })

    test("never divides by a speed below one run a second", () => {
        expect(estimateSecondsLeft(10, [], 0)).toBe(18)
    })
})
