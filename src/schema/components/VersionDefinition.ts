import { zNaturalNumber } from "@/schema/output"
import { registry } from "@/schema/registry"
import { z } from "zod"

export type VersionDefinition = z.input<typeof zVersionDefinition>
export const zVersionDefinition = registry.register(
    "VersionDefinition",
    z
        .object({
            id: zNaturalNumber(),
            name: z.string(),
            path: z.string(),
            associatedActivityId: zNaturalNumber().nullable(),
            isChallengeMode: z.boolean()
        })
        .strict()
        .openapi({
            description: "The definition of a version in the DungeonHub database.",
            examples: [
                {
                    id: 1,
                    name: "Standard",
                    path: "normal",
                    associatedActivityId: null,
                    isChallengeMode: false
                },
                {
                    id: 64,
                    name: "Explorer",
                    path: "explorer",
                    associatedActivityId: null,
                    isChallengeMode: false
                }
            ]
        })
)
