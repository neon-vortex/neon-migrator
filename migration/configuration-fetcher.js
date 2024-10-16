const fs = require('fs');
const JSONBig = require('json-bigint');

async function fetch() {
    try {

        // Read the config file and parse it with big integers as cassandra tokens are big integers
        let configJson = fs.readFileSync('config.json', 'utf-8');
        const config = JSONBig.parse(configJson);

        // Validate the config
        validateConfig(config);

        // Set default values
        if (config.startToken == null) {
            config.startToken = BigInt(-9_223_372_036_854_775_808); //-2^63 (Cassandra's minimum token value)
        }

        if (config.endToken == null) {
            config.endToken = BigInt(9_223_372_036_854_775_807); // 2^63 (Cassandra's maximum token value)
        }

        if (config.currentToken == null) {
            config.currentToken = config.startToken;
        } else {
            config.currentToken = BigInt(config.currentToken);
        }

        if (config.maxPossibleTokensInGroup == null) {
            config.maxPossibleTokensInGroup = BigInt(600 * Math.pow(10, 11));
        } else {
            config.maxPossibleTokensInGroup = BigInt(config.maxPossibleTokensInGroup);
        }

        if (config.throttleRestMs == null) {
            config.throttleRestMs = 10;
        }

        // Compute inferred values
        config.totalGroups = (config.endToken - config.startToken) / BigInt(config.maxPossibleTokensInGroup) + BigInt(1);
        config.totalTokens = config.endToken - config.startToken;

        return config;

    } catch (e) {
        console.error('Error in reading config.json : ' + e);
        throw e;
    }
}

function validateConfig(config) {
    if (!config) {
        throw new Error('Config not found');
    }
    if (!config.contactPoints) {
        throw new Error('Cassandra contactPoints not found in config');
    }
    if (!config.localDataCenter) {
        throw new Error('Cassandra localDataCenter not found in config');
    }
    if (!config.keyspace) {
        throw new Error('Cassandra keyspace not found in config');
    }
    if (!config.table) {
        throw new Error('Cassandra table not found in config');
    }
    if (!config.primaryKeyColumnName) {
        throw new Error('Cassandra primaryKeyColumnName not found in config');
    }
}

module.exports = {
    fetch: fetch
};