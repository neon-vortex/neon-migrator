// Test the exporter service

describe('exporter-service', () => {
    let performExportAsyncSpy, configurationFetcherFetchSpy, cassandraReaderCreateClientSpy, setInitialValuesForStatusSpy, loggerLogSpy;
    const mockConfig = {
        currentToken: 0,
        migrationInProgress: false,
        endToken: 10,
        startToken: -10,
        progress: 0,
        throttleRestMs: 10
    }

    beforeEach(() => {
        jest.resetModules();
        performExportAsyncSpy = jest.spyOn(require('../migration/exporter-service'), 'performExportAsync');
        configurationFetcherFetchSpy = jest.spyOn(require('../migration/configuration-fetcher'), 'fetch');
        require('../migration/cassandra-reader').createClient = () => { return {
            execute: () => {
                return {
                    rows: []
                };
            }
        }; };
        setInitialValuesForStatusSpy = jest.spyOn(require('../migration/exporter-service'), 'setInitialValuesForStatus');
        loggerLogSpy = jest.spyOn(require('../migration/logger'), 'log');
        // Mock the create client function in cassandra-reader
        process.env.PROFILE = 'test';
    });

    it('should initiate the export process', async () => {
        const exporterService = require('../migration/exporter-service');
        await exporterService.initiateExport();

        expect(loggerLogSpy).toHaveBeenCalledWith('Attempting to begin migration...');
        expect(configurationFetcherFetchSpy).toHaveBeenCalledTimes(1);
        expect(performExportAsyncSpy).toHaveBeenCalledTimes(0); // Because it is async and we don't wait
    });

    it('should perform the export process asynchronously', async () => {
        const exporterService = require('../migration/exporter-service');
        configurationFetcherFetchSpy.mockResolvedValue(mockConfig);
        setInitialValuesForStatusSpy.mockImplementation(() => {});

        await exporterService.performExportAsync();

        expect(loggerLogSpy).toHaveBeenCalledWith('Performing migration...');
        expect(configurationFetcherFetchSpy).toHaveBeenCalledTimes(1);
        expect(setInitialValuesForStatusSpy).toHaveBeenCalledTimes(0); // Because it is async and we don't wait
    });
});
