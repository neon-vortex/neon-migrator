const logger = require('./logger');

/**
 * Export data and return true if successful
 * You can replace this with your custom logic to export data
 * @param rows
 * @returns {Promise<boolean>}
 */
async function exportData(rows) {
    logger.log('Exporting data : ' + JSON.stringify(rows));
    return true;
    // Your custom logic to export data here
}

module.exports = {
    exportData
};