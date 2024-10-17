## Neon-Migrator 

#### A blazing-fast, ultra-lightweight tool for migrating/exporting Terabyte-Scale Apache Cassandra data to any destination, with resume support for uninterrupted transfers.

### Features
- Export data from cassandra to any other database.
- Export data from one cassandra cluster to another cassandra cluster.
- Export data from one table to another table in the same cassandra cluster.
- Export data from cassandra to a csv file.
- Export data from cassandra to an object storage location.
- Resume the export from where it left off in case of a failure.
- Export Terabytes of data with ease

### Things to know
- By default, this tool will write the data to your console 
- This can be changed by replacing the code section described later in this document to any business logic you want
- This works great for read only tables 
- If there are write operations being performed on the table while the export is in progress, the data might not be consistent. 
- You might want to consider writing to both the tables (original and the new table) at the same time to avoid data inconsistency if you want to write to the original table while exporting.
- Delete operations being performed on the original table, while the export is in progress, might not be captured by this tool.
- Currently, there can be only one export in progress. If you want muiltiple exports in parallel, you can run multiple instances of the tool on different ports.

### Pre-requisites
- Node.js 16.x or above
- Operating system: Any OS that supports Node.js

### Quick Start
- Clone the repository
- Run `npm install` to install the dependencies
- Start the tool by running 
   - `PORT=3000 npm run start`
- Run cassandra locally using docker by running the following command:
  - `docker run --name cassandra-neon-migrator -p 9042:9042 -d cassandra:latest`
- Wait for the cassandra cluster to start, it can take a few minutes (~5 minutes). You can check the status using
  - `bash check-status-of-local-cassandra.sh`
- Once the cassandra container has initialized, proceed 
- Create a keyspace and a table in the cassandra cluster
  - `docker exec -it cassandra-neon-migrator cqlsh -e "CREATE KEYSPACE your_keyspace_here WITH REPLICATION = {'class': 'SimpleStrategy', 'replication_factor': 1};"`
  - `docker exec -it cassandra-neon-migrator cqlsh -e "CREATE TABLE your_keyspace_here.your_table_here (your_primary_key_column_here text PRIMARY KEY, column_1 text);"`
  - Insert some data into the table
  - `docker exec -it cassandra-neon-migrator cqlsh -e "UPDATE your_keyspace_here.your_table_here SET column_1 = 'test_value_1' WHERE your_primary_key_column_here = 'test_key_1';"`
- The config.json file already has, out of the box, the default values already set for the source and table details
- Run the neon-migrator server using `PORT=3000 npm run start` to start the server on port 3000 (Alternatively, you can choose any other port as well)
- Start the export on another terminal window by running
  - `curl http://localhost:3000/export`
- You should see the data being exported to the server console and with the message "Successfully exported all rows"
- To get the status of the migration, run
  - `curl http://localhost:3000/status`
- To stop the export, you can stop the server
- You can see your data being exported to the console
- Cleanup
  - Finally to remove the cassandra container and cleanup, run
    - `docker stop cassandra-neon-migrator`
    - `docker rm cassandra-neon-migrator`

### Installation
- Clone the repository
- Run `npm install` to install the dependencies
- RUN `PORT=3000 npm run start` to start the neon-migrator's server on port 3000 (Alternatively, you can choose any other port as well)

### Configuration
- All configurations are present in the config.json file in the project's root directory
- The config.json file has the following fields:
    - `source`: The source cassandra cluster details
    - `keyspace`: The table details
    - `table`: The table details
    - `primaryKeyColumnName`: The column name of the primary key. This can be comma separated if the table has a composite primary key
    - `currentToken`: The token from which the export should start (useful for resuming the export from where it left off)
    - `maxPossibleTokensInGroup`: The number of tokens to be exported in a single batch
    - `throttleRestMs`: The time to wait before starting the next batch of export, to not overload the source cluster
- Please note that any number larger than 2^54 should be under double quoted strings as JavaScript does not accurately represent numbers larger than 2^54 and the tool has to parse them as a big integer

### Customization
- The tool writes the data to the console by default
- You can replace the code section in the `exportData` function in the `migration/exporter-logic.js` file to write the data to any other location

### How to use
- Once the server is running, to begin the export:
    - `curl http://localhost:3000/export`
    - Calls to this export endpoint will start the export process
    - This call is idempotent 
  - To get the status of the migration:
      - `curl http://localhost:3000/status`
      - Example status response: 
          ``` json
            {
                  "migrationInProgress": true,
                  "startToken": -9223372036854775808,
                  "endToken": 9223372036854775808,
                  "currentToken": -9210772036854775808,
                  "progressPercentage": 4.06,
                  "estimatedTimeRemainingMs": 90176623,
                  "cpuUsage": 90.7529587464557,
                  "memoryUsage": "284.8359375 MB",
                  "rowsCompleted": 1349878,
                  "lastRowsReadSize": 3010,
                  "totalTokens": 18446744073709551616,
                  "maxPossibleTokensInGroup": 600000000000000,
                  "totalGroups": 30700,
                  "throttleRestMs": 10,
                  "migrationStartTimeMs": 1729101357805,
                  "failedRows": 0,
                  "estimatedTimeRemainingWords": "01 day 01:02:56",
                  "migrationDurationSoFar": 67931,
                  "migrationDurationSoFarWords": "00 days 00:01:07"
            }
          ```

### Resume support
- In case of a failure, the tool will stop the export and store the current token in the config.json file
- If the tool is crashed/restarted, it will write the crash status to current_status.log file in the project's root directory
- you can get the current token from the current_status.log file and update the config.json file with it
- Once the config.json file is updated, you can start the migration again using the above-mentioned steps

### Logging
- The tool logs all the events to the console
- If you want to perform custom logging, such as logging to a file or anywhere else, you can modify the `logger.js` file 

### Contributing
- We welcome contributions to this project
- Please raise a PR with the changes you want to make
- Before submitting a PR, please run the tests using `npm run test` to ensure that the changes do not break the existing functionality

