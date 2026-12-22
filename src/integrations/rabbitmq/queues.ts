import { RabbitConnection } from "./connection"
import { RabbitQueue } from "./queue"

const rabbitmq = new RabbitConnection({
    user: process.env.RABBITMQ_USER ?? "guest",
    password: process.env.RABBITMQ_PASSWORD ?? "guest",
    port: process.env.RABBITMQ_PORT ?? 5672
})

export const playersQueue = new RabbitQueue<bigint>({
    queueName: "player_crawl",
    connection: rabbitmq,
    dedupeWindowMs: 10 * 60 * 1000
})

/**
 * On-demand lookups of one player someone just opened (profile, basic). Hermes serves this queue separately from
 * player_crawl, where instance storage queues bulk refreshes, so a lookup never waits behind a backfill.
 */
export const playerLookupQueue = new RabbitQueue<bigint>({
    queueName: "player_crawl_priority",
    connection: rabbitmq,
    dedupeWindowMs: 10 * 60 * 1000
})

/**
 * Full history crawl of a player whose profile was just opened. Hermes crawls it through Zeus's realtime lane and
 * fetches the runs it finds on pgcr_crawl_priority, ahead of the background backfill.
 */
export const historyLookupQueue = new RabbitQueue<bigint>({
    queueName: "activity_history_crawl_priority",
    connection: rabbitmq,
    dedupeWindowMs: 10 * 60 * 1000
})

export const clanQueue = new RabbitQueue<bigint>({
    queueName: "clan_crawl",
    connection: rabbitmq,
    dedupeWindowMs: 10 * 60 * 1000
})

export const instanceCharacterQueue = new RabbitQueue<{
    instanceId: bigint
    membershipId: bigint
    characterId: bigint
}>({
    queueName: "character_fill",
    connection: rabbitmq
})
