import { findProductionSecretProblems } from "./production-secrets"
import { Logger } from "./utils/logging"

// Imported for its side effect by src/index.ts, ahead of the routes, so nothing connects or listens on bad secrets.
if (process.env.PROD) {
    const problems = findProductionSecretProblems(process.env)
    if (problems.length > 0) {
        new Logger("API_INITIALIZER").fatal(
            "PRODUCTION_SECRETS_INVALID",
            new Error(problems.join("; ")),
            { problem_count: problems.length }
        )
    }
}
