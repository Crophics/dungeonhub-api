import { zInt64, zWholeNumber } from "@/schema/output"
import { registry } from "@/schema/registry"
import { z } from "zod"

export type ProfileLoading = z.input<typeof zProfileLoading>
export const zProfileLoading = registry.register(
    "ProfileLoading",
    z.object({
        membershipId: zInt64(),
        state: z.enum(["none", "reading", "loading", "done"]).openapi({
            description:
                "none: not requested yet. reading: the player's history is being read, so the number of runs is not known yet. loading: runs are being saved. done: everything is saved."
        }),
        runsLeft: zWholeNumber(),
        secondsLeft: zWholeNumber().nullable().openapi({
            description:
                "Estimated time until everything is saved, on the cautious side, or null while it is unknown."
        })
    })
)
