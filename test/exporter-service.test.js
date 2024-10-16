// Test the exporter service

describe('exporter-service', () => {
    let performExportAsyncSpy, configurationFetcherFetchSpy, cassandraReaderCreateClientSpy, setInitialValuesForStatusSpy, loggerLogSpy;
    const mockConfig = {
        currentToken: null,
        migrationInProgress: false,
        endToken: null,
        startToken: null,
        progress: null,
        estimatedTimeRemaining: null,
        message: ''
    };

    beforeEach(() => {
        jest.resetModules();
        performExportAsyncSpy = jest.spyOn(require('../migration/exporter-service'), 'performExportAsync');
        configurationFetcherFetchSpy = jest.spyOn(require('../migration/configuration-fetcher'), 'fetch');
        cassandraReaderCreateClientSpy = jest.spyOn(require('../migration/cassandra-reader'), 'createClient');
        setInitialValuesForStatusSpy = jest.spyOn(require('../migration/exporter-service'), 'setInitialValuesForStatus');
        loggerLogSpy = jest.spyOn(require('../migration/logger'), 'log');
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
        cassandraReaderCreateClientSpy.mockResolvedValue({});
        setInitialValuesForStatusSpy.mockImplementation(() => {});

        await exporterService.performExportAsync();

        expect(loggerLogSpy).toHaveBeenCalledWith('Performing migration...');
        expect(configurationFetcherFetchSpy).toHaveBeenCalledTimes(1);
        expect(cassandraReaderCreateClientSpy).toHaveBeenCalledTimes(1);
        expect(setInitialValuesForStatusSpy).toHaveBeenCalledTimes(0); // Because it is async and we don't wait
    });
});
