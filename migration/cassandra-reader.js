const cassandra = require('cassandra-driver');

// Create a new cassandra client
async function createClient(config) {
    const client = new cassandra.Client({
        contactPoints: config.contactPoints,
        localDataCenter: config.localDataCenter,
        keyspace: config.keyspace,
        authProvider: new cassandra.auth.PlainTextAuthProvider(config.username, config.password)
    });
    await client.connect();
    return client;
}

// Read rows from a cassandra table
async function readRowsBatch(client, keyspace, table, primaryKeyColumnName, currentToken, maxPossibleTokensInGroup) {

    // read from a cassandra table
    const query = `SELECT *
                   FROM ${keyspace}.${table}
                   WHERE token(${primaryKeyColumnName}) >= ${currentToken}
                     AND token(${primaryKeyColumnName}) < ${currentToken + maxPossibleTokensInGroup};`;
    const result = await client.execute(query, [], {fetchSize: 1000000});
    const rows = [];
    for (let row of result.rows) {
        rows.push(row);
    }

    return rows;
}

async function attemptFetchingAllRowsInOneGo(client, keyspace, table, primaryKeyColumnName, currentToken, maxPossibleTokensInGroup) {

    try {
        const query = `SELECT *
                       FROM ${keyspace}.${table};`;
        const result = await client.execute(query, [], {fetchSize: 1000000});
        return {
            success: true,
            rows: result.rows
        };
    } catch (e) {
        // In case of timeout perform an extended cassandra scan
        console.error('Error getting estimated size : ' + e);
        return {
            success: false
        };
    }
}

async function closeClient(client) {
    await client.shutdown();
}

module.exports = {
    createClient,
    readRowsBatch,
    closeClient,
    attemptFetchingAllRowsInOneGo
};