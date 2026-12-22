import { pgReader } from "@/integrations/postgres"
import { ProfileLoading } from "@/schema/components/ProfileLoading"

/** Room for other profiles being opened and for slow answers from Bungie, so the estimate is rarely too short. */
const ESTIMATE_MARGIN = 1.3
const ESTIMATE_FIXED_SECONDS = 5

/**
 * Runs that a player's Bungie history lists and the database does not have yet (core.profile_load_run), per dungeon.
 * A run counts here only until it is stored, so adding this to stored totals in the same statement never counts a
 * run twice. Expects the membership id as $1.
 */
export const pendingRunsCte = `pending AS (
    SELECT
        av.activity_id,
        COUNT(*) AS clears,
        SUM(r.time_played_seconds) AS time_played_seconds
    FROM core.profile_load_run r
    JOIN activity_version av ON av.hash = r.hash
    WHERE r.membership_id = $1::bigint
        AND r.completed
        AND NOT EXISTS (SELECT 1 FROM core.instance i WHERE i.instance_id = r.instance_id)
        AND NOT EXISTS (SELECT 1 FROM core.dropped_instance d WHERE d.instance_id = r.instance_id)
    GROUP BY av.activity_id
)`

/**
 * Seconds until a profile is loaded. Open profiles take turns, so while this one has runs left, each other one uses
 * at most as many turns as it does.
 */
export const estimateSecondsLeft = (
    runsLeft: number,
    otherLoads: readonly number[],
    runsPerSecond: number
) => {
    const turns = otherLoads.reduce((sum, runs) => sum + Math.min(runs, runsLeft), runsLeft)
    return (
        Math.ceil((turns / Math.max(runsPerSecond, 1)) * ESTIMATE_MARGIN) + ESTIMATE_FIXED_SECONDS
    )
}

export const getProfileLoading = async (membershipId: bigint): Promise<ProfileLoading> => {
    const row = await pgReader.queryRow<{
        historyRead: boolean
        finished: boolean
        runsLeft: number
        otherLoads: number[] | null
        runsPerSecond: number
    }>(
        `SELECT
            -- A profile opened again is read again, and counts as loading until that read is done
            (l.history_read_at IS NOT NULL AND l.reading_since IS NULL) AS "historyRead",
            l.finished_at IS NOT NULL AS "finished",
            (
                SELECT COUNT(*)::int
                FROM core.profile_load_run r
                WHERE r.membership_id = l.membership_id
                    AND NOT EXISTS (SELECT 1 FROM core.instance i WHERE i.instance_id = r.instance_id)
                    AND NOT EXISTS (SELECT 1 FROM core.dropped_instance d WHERE d.instance_id = r.instance_id)
            ) AS "runsLeft",
            (
                SELECT ARRAY_AGG(o.runs)
                FROM (
                    SELECT COUNT(*)::int AS runs
                    FROM core.profile_load other
                    JOIN core.profile_load_run r ON r.membership_id = other.membership_id
                    WHERE other.finished_at IS NULL
                        AND other.last_viewed_at > NOW() - INTERVAL '1 minute'
                        AND other.membership_id <> l.membership_id
                        AND r.fetched_at IS NULL
                    GROUP BY other.membership_id
                ) o
            ) AS "otherLoads",
            COALESCE((SELECT runs_per_second FROM core.profile_load_speed), 10) AS "runsPerSecond"
        FROM core.profile_load l
        WHERE l.membership_id = $1::bigint`,
        { params: [membershipId] }
    )

    if (!row) return { membershipId, state: "none", runsLeft: 0, secondsLeft: null }
    if (row.finished || (row.historyRead && row.runsLeft === 0)) {
        return { membershipId, state: "done", runsLeft: 0, secondsLeft: 0 }
    }
    if (!row.historyRead) {
        return { membershipId, state: "reading", runsLeft: row.runsLeft, secondsLeft: null }
    }
    return {
        membershipId,
        state: "loading",
        runsLeft: row.runsLeft,
        secondsLeft: estimateSecondsLeft(row.runsLeft, row.otherLoads ?? [], row.runsPerSecond)
    }
}
