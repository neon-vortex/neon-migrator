const currentStatus = require('./current-status');
const {exec} = require('promisify-child-process');
const logger = require('./logger');
const cassandraReader = require('./cassandra-reader');
const AWS = require('aws-sdk');
const process = require('process');
const currentStatusFile = "current_status.log";
const BigJson = require('json-bigint');
const fs = require('fs');
const {sleep, msToTime} = require('./utils');
const exportData = require('./exporter-logic').exportData;
const configurationFetcher = require('./configuration-fetcher');

/**
 * Initiates the export process asynchronously
 * @returns {Promise<{currentToken?: null, migrationInProgress?: boolean, endToken?: null, startToken?: null, progress?: number, estimatedTimeRemaining?: null, message: string}>}
 */
async function initiateExport() {
    logger.log('Attempting to begin migration...');
    if (currentStatus.migrationInProgress) {
        logger.log('Migration already in progress');
        return {
            ...currentStatus,
            message: "Migration already in progress"
        }
    }

    // Async Job for exporting data
    performExportAsync();
}

/**
 * Performs the export process asynchronously
 * @returns {Promise<void>}
 */
async function performExportAsync() {
    try {
        logger.log('Performing migration...');

        // FEtch the configuration everytime to get the latest values
        const config = await configurationFetcher.fetch();

        // Log inferred values
        logger.log('\nInferred values: \n');
        logger.log('Max possible tokens = ' + config.totalTokens);
        logger.log('Divided the token range into ' + config.totalGroups + ' groups');
        logger.log('Each group can have a maximum of ' + config.maxPossibleTokensInGroup + ' tokens');
        logger.log('\n');

        // Update the current status
        currentStatus.migrationInProgress = true;
        Object.assign(currentStatus, config);

        // Establish connection to cassandra
        const client = await cassandraReader.createClient(config);

        // Set initial values
        setInitialValuesForStatus(currentStatus, config);

        // Log the starting state
        logger.log(`Current token: ${currentStatus.currentToken}, End token: ${config.endToken}, Max possible tokens in group: ${config.maxPossibleTokensInGroup}`);

        // If we can do this without a full scan we can stop early, but this is not possible for large tables and we need to scan the entire table after this
        const allRowsFetchAttemptResult = await tryFetchingAllRowsInOneGo(client, config);
        if (allRowsFetchAttemptResult.success) {
            try {
                const batchExportSuccess = await exportData(allRowsFetchAttemptResult.rows);
                logger.log(`\n\n Successfully exported all rows\n Count :  ${allRowsFetchAttemptResult.rows.length} rows\n\n`);
                // Complete the migration
                await completeSuccessfulMigration(currentStatus);
                if (!batchExportSuccess) {
                    currentStatus.failedRows += BigInt(allRowsFetchAttemptResult.rows.length);
                    throw 'Error exporting data';
                }
                return;
            } catch (e) {
                logger.log('Error exporting data: ' + e);
                currentStatus.migrationInProgress = false;
                currentStatus.error = e;
                logStatus();
                return;
            }

        }

        // Needed for the last iteration and correct loop termination
        let lastIteration = false;
        // Loop through the token range and perform the export process
        for (currentStatus.currentToken; currentStatus.currentToken <= currentStatus.endToken + currentStatus.maxPossibleTokensInGroup; currentStatus.currentToken += currentStatus.maxPossibleTokensInGroup) {

            // Check if the current token has exceeded the end token
            if (currentStatus.currentToken >= currentStatus.endToken) {
                currentStatus.currentToken = config.endToken;
                lastIteration = true;
            }

            // For time estimation
            const startTime = new Date().getTime();

            // Read the rows
            const rows = await cassandraReader.readRowsBatch(client,
                config.keyspace,
                config.table,
                config.primaryKeyColumnName,
                currentStatus.currentToken,
                config.maxPossibleTokensInGroup);
            logger.log('Fetched ' + rows.length + ' rows from cassandra');

            const batchExportSuccess = await exportData(rows);

            if (!batchExportSuccess) {
                currentStatus.failedRows += BigInt(rows.length);
                throw 'Error exporting data';
            }

            // For time estimation
            const endTime = new Date().getTime();

            // Update the status
            updateCurrentStatus(endTime, startTime, rows);

            // Exit if last iteration
            if (lastIteration) {
                break;
            }

            // Sleep for the throttle rest time to not overload the cassandra cluster
            await sleep(currentStatus.throttleRestMs);

        }

        // Complete the migration
        await completeSuccessfulMigration(currentStatus);

        logger.log('Migration completed successfully!');
        await cassandraReader.closeClient(client);

    } catch (error) {
        logger.log('Error occurred in performing migration: ' + error);
        currentStatus.migrationInProgress = false;
        currentStatus.error = error;
    } finally {
        logStatus()
    }
}

async function tryFetchingAllRowsInOneGo(client, config) {
    // In case of timeout perform an extended cassandra scan
    try {
        const fetchingAllRowsInOneGoAttempt = await cassandraReader.attemptFetchingAllRowsInOneGo(client, config.keyspace, config.table, config.primaryKeyColumnName, currentStatus.currentToken, config.maxPossibleTokensInGroup)
        // In this case we can fetch the entire table in one go
        return {
            success: true,
            rows: fetchingAllRowsInOneGoAttempt.rows
        };
    } catch (e) {
        return {
            success: false,
            error: e
        };
    }
}

async function completeSuccessfulMigration(currentStatus) {
    // After successful migration close the client and log
    currentStatus.estimatedTimeRemainingMs = BigInt(0);
    currentStatus.estimatedTimeRemainingMsWords = '00:00:00';
    currentStatus.progressPercentage = BigInt(100);
    currentStatus.migrationInProgress = false;
}

function setInitialValuesForStatus(currentStatus, config) {
    currentStatus.rowsCompleted = BigInt(0);
    currentStatus.lastRowsReadSize = BigInt(0);
    currentStatus.currentToken = config.currentToken;
    currentStatus.progressPercentage = BigInt(0);
    currentStatus.estimatedTimeRemainingMs = BigInt(0);
    currentStatus.endToken = config.endToken;
    currentStatus.startToken = config.startToken;
    currentStatus.totalTokens = config.totalTokens;
    currentStatus.maxPossibleTokensInGroup = config.maxPossibleTokensInGroup;
    currentStatus.totalGroups = config.totalGroups;
    currentStatus.throttleRestMs = config.throttleRestMs;
    currentStatus.migrationStartTimeMs = new Date().getTime();
    currentStatus.failedRows = BigInt(0);
}

function updateCurrentStatus(endTime, startTime, rows) {
    currentStatus.progressPercentage = Number(currentStatus.currentToken - currentStatus.startToken) / Number(currentStatus.totalTokens) * (100.00);
    currentStatus.estimatedTimeRemainingMs = BigInt(endTime - startTime + currentStatus.throttleRestMs) * (currentStatus.endToken - currentStatus.currentToken) / currentStatus.maxPossibleTokensInGroup;
    currentStatus.estimatedTimeRemainingMsWords = msToTime(Number(currentStatus.estimatedTimeRemainingMs));
    currentStatus.lastRowsReadSize = BigInt(rows.length);
    currentStatus.rowsCompleted += BigInt(rows.length);
    currentStatus.migrationDurationSoFarMs = new Date().getTime() - currentStatus.migrationStartTimeMs;
    currentStatus.migrationDurationSoFarWords = msToTime(Number(currentStatus.migrationDurationSoFarMs));
}

function logStatus() {
    try {
        if (process.env.PROFILE === 'test') {
            return;
        }
        fs.writeFileSync(currentStatusFile, BigJson.stringify(currentStatus, null, 2), {flag: 'w'});
        logger.log('Export logs can be found in the file: ' + currentStatusFile);
    } catch (err) {
        logger.log('Error writing current status to file: ' + err);
    }
}

// Handle graceful exit
process.on('SIGINT', function () {
    console.log('Exiting gracefully...');
    try {
        logStatus();
        process.exit(0);
    } catch (e) {

    }
});

module.exports = {
    initiateExport,
    performExportAsync,
    setInitialValuesForStatus,
    updateCurrentStatus,
    logStatus
}