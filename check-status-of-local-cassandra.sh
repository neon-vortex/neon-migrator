#!/usr/bin/env bash

# Check if docker Cassandra is running on the local machine, if not print that cassandra is not running

if [ "$(docker ps -q -f name=cassandra)" ]; then
    echo "Cassandra is running"
else
    echo "Cassandra is not running"
fi

# Check if docker cassandra is running. If it is running and  has completed starting up, if not print that cassandra is not ready, else exit
if [ "$(docker ps -q -f name=cassandra)" ]; then
    if [ "$(docker logs cassandra-neon-migrator 2>&1 | grep 'Startup complete')" ]; then
        echo "Cassandra is ready"
    else
        echo "Cassandra is not ready yet"
        exit 1
    fi
else
    exit 1
fi





