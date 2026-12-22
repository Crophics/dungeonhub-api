import { describe, expect, test } from "bun:test"

import { PROFILE_HISTORY_REFRESH_MS, shouldQueueProfileHistoryCrawl } from "@/services/player"

describe("shouldQueueProfileHistoryCrawl", () => {
    const now = new Date("2026-12-22T02:00:00Z")

    test("queues a player whose history was never crawled", () => {
        expect(shouldQueueProfileHistoryCrawl(null, now)).toBe(true)
        expect(shouldQueueProfileHistoryCrawl(undefined, now)).toBe(true)
    })

    test("queues a player crawled more than an hour ago", () => {
        const old = new Date(now.getTime() - PROFILE_HISTORY_REFRESH_MS - 1000)
        expect(shouldQueueProfileHistoryCrawl(old, now)).toBe(true)
    })

    test("skips a player crawled within the last hour", () => {
        const recent = new Date(now.getTime() - 5 * 60 * 1000)
        expect(shouldQueueProfileHistoryCrawl(recent, now)).toBe(false)
    })
})
