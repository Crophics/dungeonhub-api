import {
    assertTeamLeaderboardPage,
    assertTeamSearchIncludesMembership
} from "@/lib/leaderboard-test-assertions"
import { expectErr, expectOk } from "@/lib/test-utils"
import { ErrorCode } from "@/schema/errors/ErrorCode"
import { describe, expect, test } from "bun:test"
import { leaderboardTeamFirstActivityVersionRoute } from "./first"

describe("first leaderboard 200", () => {
    const t = async (
        params: { activity: string; version: string },
        query?: { count?: number; search?: string; page?: number }
    ) => {
        const result = await leaderboardTeamFirstActivityVersionRoute.$mock({ params, query })

        return result
    }

    test("duality master", async () => {
        const result = await t(
            {
                activity: "duality",
                version: "master"
            },
            {
                count: 10,
                page: 1
            }
        )
        expectOk(result)
        if (result.type === "ok") {
            assertTeamLeaderboardPage(result.parsed)
        }
    })

    test("prophecy explorer", async () => {
        const result = await t(
            {
                activity: "prophecy",
                version: "explorer"
            },
            {
                count: 14,
                page: 4
            }
        )
        expectOk(result)
        if (result.type === "ok") {
            assertTeamLeaderboardPage(result.parsed)
        }
    })

    test("search", async () => {
        const result = await t(
            {
                activity: "shatteredthrone",
                version: "normal"
            },
            {
                count: 10,
                search: "4611686018488107374"
            }
        )
        if (result.type === "ok" && result.parsed.type === "team") {
            assertTeamLeaderboardPage(result.parsed)
            assertTeamSearchIncludesMembership(result.parsed.entries, "4611686018488107374")
        } else if (result.type === "err") {
            expect(result.code).toBe(ErrorCode.PlayerNotOnLeaderboardError)
        }
    })
})

describe("first leaderboard 404", () => {
    test("player not found", async () => {
        const result = await leaderboardTeamFirstActivityVersionRoute.$mock({
            params: {
                activity: "pitofheresy",
                version: "normal"
            },
            query: {
                count: 10,
                search: "123"
            }
        })

        expectErr(result)
    })

    test("invalid combo", async () => {
        const result = await leaderboardTeamFirstActivityVersionRoute.$mock({
            params: {
                activity: "shatteredthrone",
                version: "master"
            },
            query: {
                count: 10
            }
        })

        expectErr(result)
    })
})
