import { RaidHubRouter } from "@/core/RaidHubRouter"
import { clanLeaderboardRoute } from "./clan"
import { leaderboardIndividualDungeonRoute } from "./individual/dungeon"
import { leaderboardIndividualGlobalRoute } from "./individual/global"
import { leaderboardTeamContestRoute } from "./team/contest"
import { leaderboardTeamFirstActivityVersionRoute } from "./team/first"

export const leaderboardRouter = new RaidHubRouter({
    routes: [
        {
            path: "/individual",
            route: new RaidHubRouter({
                routes: [
                    { path: "/global/:category", route: leaderboardIndividualGlobalRoute },
                    {
                        path: "/dungeon/:dungeon/:category",
                        route: leaderboardIndividualDungeonRoute
                    }
                ]
            })
        },
        {
            path: "/team",
            route: new RaidHubRouter({
                routes: [
                    {
                        path: "/first/:activity/:version",
                        route: leaderboardTeamFirstActivityVersionRoute
                    },
                    {
                        path: "/contest/:dungeon",
                        route: leaderboardTeamContestRoute
                    }
                ]
            })
        },
        {
            path: "/clan",
            route: clanLeaderboardRoute
        }
    ]
})
