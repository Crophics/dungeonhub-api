import { getFixturePool } from "@/lib/test-fixture-db"
import { zInstance } from "@/schema/components/Instance"
import { zInstanceExtended } from "@/schema/components/InstanceExtended"
import { zInstanceMetadata } from "@/schema/components/InstanceMetadata"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { z } from "zod"
import {
    getInstance,
    getInstanceExtended,
    getInstanceMetadataByHash,
    getLeaderboardEntryForInstance
} from "./instance"

const fixtureDb = getFixturePool()
const fixtureInstanceId = "999000000701"
const fixtureMembershipId = "4611686019000000701"
const fixtureCharacterId = "999070199901"
let fixtureHashForMetadata: string

beforeAll(async () => {
    await fixtureDb.query(
        `DELETE FROM extended.instance_character_weapon WHERE instance_id = $1::bigint`,
        [fixtureInstanceId]
    )
    await fixtureDb.query(
        `DELETE FROM extended.instance_character WHERE instance_id = $1::bigint`,
        [fixtureInstanceId]
    )
    await fixtureDb.query(`DELETE FROM core.instance_player WHERE instance_id = $1::bigint`, [
        fixtureInstanceId
    ])
    await fixtureDb.query(
        `DELETE FROM flagging.flag_instance_player WHERE instance_id = $1::bigint`,
        [fixtureInstanceId]
    )
    await fixtureDb.query(
        `DELETE FROM flagging.blacklist_instance_player WHERE instance_id = $1::bigint`,
        [fixtureInstanceId]
    )
    await fixtureDb.query(
        `DELETE FROM flagging.blacklist_instance WHERE instance_id = $1::bigint`,
        [fixtureInstanceId]
    )
    await fixtureDb.query(`DELETE FROM flagging.flag_instance WHERE instance_id = $1::bigint`, [
        fixtureInstanceId
    ])
    await fixtureDb.query(`DELETE FROM raw.pgcr WHERE instance_id = $1::bigint`, [
        fixtureInstanceId
    ])
    await fixtureDb.query(`DELETE FROM core.instance WHERE instance_id = $1::bigint`, [
        fixtureInstanceId
    ])
    await fixtureDb.query(`DELETE FROM core.player WHERE membership_id = $1::bigint`, [
        fixtureMembershipId
    ])

    await fixtureDb.query(
        `INSERT INTO core.player (
            membership_id, membership_type, icon_path, display_name,
            bungie_global_display_name, bungie_global_display_name_code, last_seen, first_seen,
            clears, fresh_clears, sherpas, total_time_played_seconds, sum_of_best, wfr_score,
            cheat_level, is_private, is_whitelisted, updated_at
        ) VALUES
        ($1::bigint, 3, NULL, 'fixture_instance_svc', 'fixture_instance_svc', '0701', NOW(), NOW(), 1, 1, 0, 100, 100, 0, 0, false, false, NOW())`,
        [fixtureMembershipId]
    )

    const ins = await fixtureDb.query<{ hash: string }>(
        `INSERT INTO core.instance (
            instance_id, hash, score, flawless, completed, fresh, player_count, date_started, date_completed, duration, platform_type, is_whitelisted, skull_hashes
        )
        SELECT
            $1::bigint, av.hash, 0, false, true, true, 1, NOW() - INTERVAL '15 minutes', NOW() - INTERVAL '5 minutes', 600, 3, false, ARRAY[]::bigint[]
        FROM definitions.activity_version av
        ORDER BY av.hash
        LIMIT 1
        RETURNING hash::text AS "hash"`,
        [fixtureInstanceId]
    )
    fixtureHashForMetadata = ins.rows[0].hash

    await fixtureDb.query(
        `INSERT INTO core.instance_player (
            instance_id, membership_id, completed, time_played_seconds, sherpas, is_first_clear
        ) VALUES ($1::bigint, $2::bigint, true, 300, 0, false)`,
        [fixtureInstanceId, fixtureMembershipId]
    )

    await fixtureDb.query(
        `INSERT INTO extended.instance_character (
            instance_id, membership_id, character_id, class_hash, emblem_hash, completed,
            score, kills, assists, deaths, precision_kills, super_kills, grenade_kills, melee_kills,
            time_played_seconds, start_seconds
        ) VALUES ($1::bigint, $2::bigint, $3::bigint, 1, 1, true, 0, 0, 0, 0, 0, 0, 0, 0, 300, 0)`,
        [fixtureInstanceId, fixtureMembershipId, fixtureCharacterId]
    )
})

afterAll(async () => {
    await fixtureDb.query(
        `DELETE FROM extended.instance_character_weapon WHERE instance_id = $1::bigint`,
        [fixtureInstanceId]
    )
    await fixtureDb.query(
        `DELETE FROM extended.instance_character WHERE instance_id = $1::bigint`,
        [fixtureInstanceId]
    )
    await fixtureDb.query(`DELETE FROM core.instance_player WHERE instance_id = $1::bigint`, [
        fixtureInstanceId
    ])
    await fixtureDb.query(
        `DELETE FROM flagging.flag_instance_player WHERE instance_id = $1::bigint`,
        [fixtureInstanceId]
    )
    await fixtureDb.query(
        `DELETE FROM flagging.blacklist_instance_player WHERE instance_id = $1::bigint`,
        [fixtureInstanceId]
    )
    await fixtureDb.query(
        `DELETE FROM flagging.blacklist_instance WHERE instance_id = $1::bigint`,
        [fixtureInstanceId]
    )
    await fixtureDb.query(`DELETE FROM flagging.flag_instance WHERE instance_id = $1::bigint`, [
        fixtureInstanceId
    ])
    await fixtureDb.query(`DELETE FROM raw.pgcr WHERE instance_id = $1::bigint`, [
        fixtureInstanceId
    ])
    await fixtureDb.query(`DELETE FROM core.instance WHERE instance_id = $1::bigint`, [
        fixtureInstanceId
    ])
    await fixtureDb.query(`DELETE FROM core.player WHERE membership_id = $1::bigint`, [
        fixtureMembershipId
    ])
})

describe("getInstance", () => {
    test("returns the correct shape", async () => {
        const data = await getInstance(fixtureInstanceId).catch(console.error)

        const parsed = zInstance.safeParse(data)
        if (!parsed.success) {
            console.error(parsed.error.errors)
            expect(parsed.error.errors).toEqual([])
        } else {
            expect(parsed.success).toBe(true)
        }
    })
    describe("edge cases", () => {
        test("computed flags are booleans", async () => {
            const data = await getInstance(fixtureInstanceId).catch(console.error)
            const parsed = zInstance.safeParse(data)
            if (!parsed.success) {
                console.error(parsed.error.errors)
                expect(parsed.error.errors).toEqual([])
            } else {
                expect(typeof parsed.data.isContest).toBe("boolean")
                expect(typeof parsed.data.isDayOne).toBe("boolean")
                expect(typeof parsed.data.isWeekOne).toBe("boolean")
                expect(typeof parsed.data.isBlacklisted).toBe("boolean")
            }
        })
    })
})

describe("getInstanceExtended", () => {
    test("returns the correct shape", async () => {
        const data = await getInstanceExtended(fixtureInstanceId).catch(console.error)

        const parsed = zInstanceExtended.safeParse(data)
        if (!parsed.success) {
            console.error(parsed.error.errors)
            expect(parsed.error.errors).toEqual([])
        } else {
            expect(parsed.success).toBe(true)
        }
    })
})

describe("getInstanceMetadataByHash", () => {
    test("returns the correct shape", async () => {
        const data = await getInstanceMetadataByHash(fixtureHashForMetadata).catch(console.error)

        const parsed = zInstanceMetadata.safeParse(data)
        if (!parsed.success) {
            console.error(parsed.error.errors)
            expect(parsed.error.errors).toEqual([])
        } else {
            expect(parsed.success).toBe(true)
        }
    })
})

describe("getLeaderboardEntryForInstance", () => {
    test("returns the correct shape", async () => {
        const data = await getLeaderboardEntryForInstance(fixtureInstanceId).catch(console.error)

        const parsed = z
            .object({
                rank: z.number().int()
            })
            .nullable()
            .safeParse(data)
        if (!parsed.success) {
            console.error(parsed.error.errors)
            expect(parsed.error.errors).toEqual([])
        } else {
            expect(parsed.success).toBe(true)
        }
    })
})

/** During the Vesper's Host contest window (contest_end 2024-10-13T17:00Z). */
const VH_CONTEST_WINDOW_COMPLETED_AT = "2024-10-12T10:00:00.000Z"
/** Warlord's Ruin Day One (day_one_end 2023-12-02T17:00Z, no Contest version or contest_end). */
const WR_DAY_ONE_COMPLETED_AT = "2023-12-02T10:00:00.000Z"
const INSTANCE_VH_STANDARD = "999000000801"
const INSTANCE_VH_CONTEST = "999000000802"
const INSTANCE_WR_STANDARD = "999000000803"
const FIXTURE_IDS = [INSTANCE_VH_STANDARD, INSTANCE_VH_CONTEST, INSTANCE_WR_STANDARD]

describe("getInstance isContest (dungeons)", () => {
    let vhStandardHash: string | null = null
    let vhContestHash: string | null = null
    let wrStandardHash: string | null = null

    const hashFor = async (activityId: number, versionId: number) =>
        (
            await fixtureDb.query<{ h: string }>(
                `SELECT hash::text AS h FROM definitions.activity_version WHERE activity_id = $1 AND version_id = $2 ORDER BY hash LIMIT 1`,
                [activityId, versionId]
            )
        ).rows[0]?.h ?? null

    const insert = (instanceId: string, hash: string, completedAt: string) =>
        fixtureDb.query(
            `INSERT INTO core.instance (
                instance_id, hash, score, flawless, completed, fresh, player_count,
                date_started, date_completed, duration, platform_type, is_whitelisted, skull_hashes
            ) VALUES ($1::bigint, $2::bigint, 0, false, true, true, 3, $3::timestamptz, $3::timestamptz, 1800, 3, false, ARRAY[]::bigint[])`,
            [instanceId, hash, completedAt]
        )

    beforeAll(async () => {
        ;[vhStandardHash, vhContestHash, wrStandardHash] = await Promise.all([
            hashFor(9, 1),
            hashFor(9, 32),
            hashFor(8, 1)
        ])
        for (const id of FIXTURE_IDS) {
            await fixtureDb.query(`DELETE FROM core.instance WHERE instance_id = $1::bigint`, [id])
        }
        if (vhStandardHash && vhContestHash) {
            await insert(INSTANCE_VH_STANDARD, vhStandardHash, VH_CONTEST_WINDOW_COMPLETED_AT)
            await insert(INSTANCE_VH_CONTEST, vhContestHash, VH_CONTEST_WINDOW_COMPLETED_AT)
        }
        if (wrStandardHash) {
            await insert(INSTANCE_WR_STANDARD, wrStandardHash, WR_DAY_ONE_COMPLETED_AT)
        }
    })

    afterAll(async () => {
        for (const id of FIXTURE_IDS) {
            await fixtureDb.query(`DELETE FROM core.instance WHERE instance_id = $1::bigint`, [id])
        }
    })

    const requireSeed = (hash: string | null, what: string) => {
        if (!hash) {
            throw new Error(
                `Missing definitions.activity_version for ${what}: run Services migrations + seeds.`
            )
        }
    }

    test("Vesper's Host Standard during the contest window → isContest false", async () => {
        requireSeed(vhStandardHash, "Vesper's Host (9) Standard")
        const row = await getInstance(INSTANCE_VH_STANDARD)
        expect(row).not.toBeNull()
        expect(row!.activityId).toBe(9)
        expect(row!.versionId).toBe(1)
        expect(row!.isContest).toBe(false)
        expect(row!.isDayOne).toBe(true)
    })

    test("Vesper's Host Contest during the contest window → isContest true", async () => {
        requireSeed(vhContestHash, "Vesper's Host (9) Contest")
        const row = await getInstance(INSTANCE_VH_CONTEST)
        expect(row).not.toBeNull()
        expect(row!.versionId).toBe(32)
        expect(row!.isContest).toBe(true)
    })

    test("Warlord's Ruin (no Contest version) on Day One → Day One, not Contest", async () => {
        requireSeed(wrStandardHash, "Warlord's Ruin (8) Standard")
        const row = await getInstance(INSTANCE_WR_STANDARD)
        expect(row).not.toBeNull()
        expect(row!.activityId).toBe(8)
        expect(row!.isContest).toBe(false)
        expect(row!.isDayOne).toBe(true)
    })
})
