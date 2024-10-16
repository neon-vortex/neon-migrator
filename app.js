const createError = require('http-errors');
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const app = express();
const currentStatus = require('./migration/current-status');
const exporterService = require('./migration/exporter-service');
const JSONBig = require('json-bigint');
const process = require("process");
const {memoryUsage} = require("process");
const {getMemoryUsageOfProcessMB} = require('./migration/utils');
const cpuInfo = require('cpu-percentage');

// The readme file will be the homepage. Also the user can call the /help standard endpoint to get the readme file
app.get(['/', '/help'], function (req, res, next) {
  const filePath = path.join(__dirname, 'README.md');
  res.set('Content-Type', 'text/plain');
  res.sendFile(filePath);
});

// The status endpoint will return the current status of the migration process
app.use('/status', function (req, res, next) {
  currentStatus.cpuUsage = cpuInfo().percent;
  currentStatus.memoryUsage = getMemoryUsageOfProcessMB() + ' MB';
  res.send(JSONBig.stringify(currentStatus, null, 2));
});

// The export endpoint will trigger the migration process
app.use('/export', function (req, res, next) {
  const migrationResult = exporterService.initiateExport();
    res.send(JSON.stringify(migrationResult));
});

// catch 404 and forward to error handler
app.use(function(req, res, next) {
  next(createError(404));
});

// error handler
app.use(function(err, req, res, next) {
  // set locals, only providing error in development
  // render the error page
  res.status(err.status || 500);
  res.send("Error : " + err);
});

module.exports = app;
