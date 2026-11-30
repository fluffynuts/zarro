"use strict";
(function () {
    const env = requireModule("env"), ZarroError = requireModule("zarro-error"), chalk = requireModule("ansi-colors");
    async function tryDo(logic, retries, onTransientError, onFinalFailure) {
        const requestedRetries = typeof retries === "string"
            ? env.resolveNumber(retries)
            : retries;
        if (!Number.isInteger(requestedRetries) || requestedRetries < 0) {
            // a mistake in the caller's configuration (usually an environment variable): not for us to guess at
            const source = typeof retries === "string" ? ` from ${retries}` : "";
            throw new ZarroError(`invalid number of retries (${requestedRetries})${source}: it must be a whole number, 0 or more`);
        }
        // 0 or more retries: always at least one attempt
        let totalAttempts = requestedRetries + 1;
        let retryCount = 0;
        let attempts = 0;
        while (totalAttempts-- > 0) {
            attempts++;
            try {
                const result = await logic();
                return result;
            }
            catch (ex) {
                const e = ex;
                if (totalAttempts > 0) {
                    if (onTransientError) {
                        onTransientError(e);
                    }
                    else {
                        console.log(chalk.red(`Error: ${e.message || e.toString()}`));
                    }
                    console.log(chalk.green(`Retrying (${++retryCount} / ${requestedRetries})`));
                }
                else {
                    if (requestedRetries > 0) {
                        console.log(chalk.magentaBright(`Gave up after ${attempts} attempt${attempts === 1 ? "" : "s"}`));
                    }
                    if (onFinalFailure) {
                        await onFinalFailure(e, attempts);
                    }
                    else if (requestedRetries < 1) {
                        console.log(chalk.magentaBright(`Failed after ${attempts} attempt${attempts === 1 ? "" : "s"}`));
                        if (typeof retries === "string") {
                            if (process.env[retries] === undefined) {
                                console.info(chalk.yellow(`If the error looks transient, try setting the '${retries}' environment variable.`));
                            }
                            else {
                                console.info(chalk.yellow(`If the error looks transient, try setting the '${retries}' environment variable to a larger value (currently: ${process.env[retries]})`));
                            }
                        }
                    }
                    throw e;
                }
            }
        }
        throw new Error("Should have either completed or thrown by now");
    }
    module.exports = tryDo;
})();
