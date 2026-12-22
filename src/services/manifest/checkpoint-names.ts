/** Final-encounter (checkpoint) names by dungeon activityId. TODO: move to activity_definition. */
export const CHECKPOINT_NAMES: Readonly<Record<number, string>> = {
    1: "Dûl Incaru",
    2: "Zulmak",
    3: "Kell Echo",
    4: "Avarokk",
    5: "Caiatl",
    6: "Persys",
    7: "Šimmumah",
    8: "Hefnd's Vengeance",
    9: "Corrupted Puppeteer",
    10: "Kerrev",
    11: "Dredgen Sere"
}

export const getCheckpointNamesForDungeons = (listedDungeonIds: readonly number[]) =>
    Object.fromEntries(
        listedDungeonIds
            .map(id => [id, CHECKPOINT_NAMES[id]] as const)
            .filter((entry): entry is [number, string] => entry[1] != null)
    )
