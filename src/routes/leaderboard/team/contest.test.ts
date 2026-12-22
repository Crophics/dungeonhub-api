import {
    assertTeamLeaderboardPage,
    assertTeamSearchIncludesMembership
} from "@/lib/leaderboard-test-assertions"
import { expectErr, expectOk } from "@/lib/test-utils"
import { ErrorCode } from "@/schema/errors/ErrorCode"
import { describe, expect, test } from "bun:test"
import { leaderboardTeamContestRoute } from "./contest"

describe("contest leaderboard 200", () => {
    const t = async (
        params: { dungeon: string },
        query?: { count?: number; search?: string; page?: number }
    ) => {
        const result = await leaderboardTeamContestRoute.$mock({ params, query })

        return result
    }

    test("vespers host", async () => {
        const result = await t(
            {
                dungeon: "vespershost"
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

    test("sundered doctrine", async () => {
        const result = await t(
            {
                dungeon: "sundereddoctrine"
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
                dungeon: "equilibrium"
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

describe("contest leaderboard 404", () => {
    test("player not found", async () => {
        const result = await leaderboardTeamContestRoute.$mock({
            params: {
                dungeon: "warlordsruin"
            },
            query: {
                count: 10,
                search: "123"
            }
        })

        expectErr(result)
    })

    test("dungeon not found", async () => {
        const result = await leaderboardTeamContestRoute.$mock({
            params: {
                dungeon: "goofy"
            },
            query: {
                count: 10
            }
        })

        expectErr(result)
    })
})
