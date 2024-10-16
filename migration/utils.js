const process = require("process");

async function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function msToTime(duration) {
    const seconds = Math.floor((duration / 1000) % 60);
    const minutes = Math.floor((duration / (1000 * 60)) % 60);
    const hours = Math.floor((duration / (1000 * 60 * 60)) % 24);
    const days = Math.floor(duration / (1000 * 60 * 60 * 24));

    // Format the values to be two digits where necessary
    const formattedDays = ((days < 10) ? "0" + days : days) + (days == 1 ? " day" : " days");
    const formattedHours = (hours < 10) ? "0" + hours : hours;
    const formattedMinutes = (minutes < 10) ? "0" + minutes : minutes;
    const formattedSeconds = (seconds < 10) ? "0" + seconds : seconds;

    return `${formattedDays} ${formattedHours}:${formattedMinutes}:${formattedSeconds}`;
}

function getMemoryUsageOfProcessMB() {
    const memoryUsage = process.memoryUsage();
    return memoryUsage.rss / 1024 / 1024;
}

module.exports = {
    sleep,
    msToTime,
    getMemoryUsageOfProcessMB
};