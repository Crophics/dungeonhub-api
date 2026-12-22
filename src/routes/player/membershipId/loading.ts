import { RaidHubRoute } from "@/core/RaidHubRoute"
import { historyLookupQueue } from "@/integrations/rabbitmq/queues"
import { cacheControl } from "@/middleware/cache-control"
import { zProfileLoading } from "@/schema/components/ProfileLoading"
import { zBigIntString } from "@/schema/input"
import { getProfileLoading } from "@/services/profile-loading"
import { z } from "zod"

export const playerLoadingRoute = new RaidHubRoute({
    method: "get",
    description: `How much of a player's history is still being loaded, with an estimate of the time left. An open profile
page asks this every few seconds, which also keeps the profile ahead of profiles nobody is looking at.`,
    params: z.object({
        membershipId: zBigIntString()
    }),
    middleware: [cacheControl(0)],
    response: {
        success: {
            statusCode: 200,
            schema: zProfileLoading
        },
        errors: []
    },
    async handler(req, after) {
        const loading = await getProfileLoading(req.params.membershipId)
        if (loading.state !== "done") {
            after(async () => {
                await historyLookupQueue.send(req.params.membershipId)
            })
        }
        return RaidHubRoute.ok(loading)
    }
})
