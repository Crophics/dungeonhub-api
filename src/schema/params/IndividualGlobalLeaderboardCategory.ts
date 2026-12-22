import { registry } from "@/schema/registry"
import { z } from "zod"

export type IndividualGlobalLeaderboardCategory = z.infer<
    typeof zIndividualGlobalLeaderboardCategory
>
export const zIndividualGlobalLeaderboardCategory = registry.register(
    "IndividualGlobalLeaderboardCategory",
    z
        .enum([
            "clears",
            "full-clears",
            "sherpas",
            "speedrun",
            "world-first-rankings",
            "in-dungeon-time"
        ])
        .describe(
            "Global dungeon categories. `speedrun` is the sum of a player's best fresh clear of every non-sunset dungeon; `world-first-rankings` ranks the Dungeon Contest / Day One score; `full-clears` counts fresh clears."
        )
)
