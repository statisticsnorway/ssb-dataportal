'use server';

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getM2mToken } from '@/libs/auth/m2m';
import {
  Configuration,
  ConfigurationParameters,
  DaplaDataFileDTO,
  DaplaDataFileDTOFromJSON,
  DataFilesApi,
  DataFilesApiInterface,
  DataProductDTO,
  DataProductDTOFromJSON,
  DataProductsApi,
  DataProductsApiInterface,
  DatasetDTO,
  DatasetDTOFromJSON,
  DatasetsApi,
  DatasetsApiInterface,
  DatasetVariableDTO,
  DatasetVariableDTOFromJSON,
  ResponseError,
  StorageCategory,
} from '@/libs/data-access/datadoc';
import { sanitizeError } from '@/libs/logger/sanitize';
import { createLogger, createLoggerWithBindings } from '@/libs/logger/server-logger';
import dataProductsStatic from '@/static-data/data-products.json';
import datasetVariableDataFilesStatic from '@/static-data/dataset-variable-data-files.json';
import datasetVariablesStatic from '@/static-data/dataset-variables.json';
import datasetsStatic from '@/static-data/datasets.json';
import { getUserAgent } from '@/utils/userAgent';
import { getEncodedJwt } from '../../auth/jwt';

const staticDataProducts = dataProductsStatic.map((dataProduct) => DataProductDTOFromJSON(dataProduct));
const staticDatasets = datasetsStatic.map((dataset) => DatasetDTOFromJSON(dataset));
const staticDatasetVariables: Record<string, DatasetVariableDTO[]> = Object.fromEntries(
  Object.entries(datasetVariablesStatic).map(([datasetId, variables]) => [
    datasetId,
    variables.map((variable) => DatasetVariableDTOFromJSON(variable)),
  ]),
);
const staticVariableDataFiles = datasetVariableDataFilesStatic as Record<string, Record<string, string[]>>;
const DATADOC_PAGE_SIZE = 100;
const ttlSeconds = Number(process.env.DATADOC_CACHE_TTL_SECONDS) || 3600;
const dataDocFetchOptions = {
  cache: 'force-cache',
  next: { revalidate: ttlSeconds },
} as const;

type Apis = DataProductsApiInterface | DatasetsApiInterface | DataFilesApiInterface;
type Logger = ReturnType<typeof createLogger>;

function logAndThrowFetchError(logger: Logger, error: unknown): never {
  if (error instanceof ResponseError) {
    logger.error({ statusCode: error.response.status, url: error.response.url }, 'API request failed');
  } else {
    logger.error({ error }, 'Unexpected error during fetch');
  }
  throw error;
}

export async function getClientForApi<T extends Apis>(api: new (configuration: Configuration) => T): Promise<T> {
  const logger = createLogger('data-products');
  let token = process.env.SSB_DATAPORTAL_JWT_TOKEN;
  if (token) {
    logger.warn('Using hardcoded access token from environment! (SSB_DATAPORTAL_JWT_TOKEN)');
  } else if (process.env.DATADOC_USE_M2M_TOKEN === 'true') {
    logger.info('Using M2M token for DataDoc auth');
    token = await getM2mToken(process.env.DATADOC_M2M_CLIENT_ID, process.env.DATADOC_M2M_CLIENT_SECRET);
  } else {
    token = await getEncodedJwt().catch((reason) => {
      logger.error({ error: sanitizeError(reason) }, 'JWT retrieval unexpectedly failed');
      return undefined;
    });
    if (!token) {
      logger.error('No JWT token found in request headers and M2M is disabled');
      throw new Error('Could not retrieve access token!');
    }
    logger.debug('Successfully retrieved JWT from authorization header');
  }
  let configParams = {
    accessToken: token,
    headers: {
      'User-Agent': getUserAgent(),
    },
  } as ConfigurationParameters;
  const basePath = process.env.DATADOC_API_BASE_PATH;
  if (basePath) {
    logger.debug({ basePath }, 'DataDoc API base path configured');
    configParams.basePath = basePath;
  }
  return new api(new Configuration(configParams));
}

function dataProductFilters(isAuthenticated: boolean) {
  return isAuthenticated
    ? {}
    : {
        containsValidDatasets: true,
        containsSharedDatasets: true,
      };
}

/**
 * Fetches a list of data products.
 *
 * @returns A promise that resolves to an array of DataProductDTO objects representing the fetched data products.
 */
export async function listDataProducts(isAuthenticated: boolean): Promise<DataProductDTO[]> {
  const logger = createLogger('data-products');
  logger.info('List Data Products');
  if (process.env.DATADOC_USE_STATIC_DATA === 'true') {
    logger.warn({ fn: 'listDataProducts' }, 'Using static mock data for data products');
    if (isAuthenticated) return staticDataProducts;

    const publicProductShortNames = new Set(
      staticDatasets
        .filter((dataset) => dataset.storage_category === StorageCategory.SHARED)
        .map((dataset) => dataset.product_short_name),
    );
    return staticDataProducts.filter(
      (dataProduct, index) =>
        dataProductsStatic[index]?.contains_valid_datasets === true &&
        dataProduct.product_short_name !== undefined &&
        dataProduct.product_short_name !== null &&
        publicProductShortNames.has(dataProduct.product_short_name),
    );
  }
  try {
    const api = await getClientForApi(DataProductsApi);
    const startTime = Date.now();
    const allDataProducts: DataProductDTO[] = [];
    const pageSize = DATADOC_PAGE_SIZE;
    let page = 0;
    let totalDataProducts = 0;
    while (true) {
      const response = await api.listDataProducts(
        { ...dataProductFilters(isAuthenticated), page, pageSize },
        dataDocFetchOptions,
      );

      allDataProducts.push(...response.data_products);
      totalDataProducts = response.total_data_products;

      if (!response.has_next) break;
      page = response.page + 1;
    }
    if (allDataProducts.length !== totalDataProducts) {
      throw new Error(`Expected ${totalDataProducts} data products, but fetched ${allDataProducts.length}`);
    }
    const durationMs = Date.now() - startTime;
    logger.info({ count: allDataProducts.length, totalDataProducts, durationMs }, 'Fetched data products from API');
    return allDataProducts;
  } catch (error: unknown) {
    logAndThrowFetchError(logger, error);
  }
}

/**
 * Fetches a data product by its short name.
 * @param shortName The short name of the data product to fetch.
 * @returns A promise that resolves to a DataProductDTO object representing the fetched data product.
 */
export async function getDataProductByShortName(shortName: string, isAuthenticated: boolean): Promise<DataProductDTO> {
  const logger = createLogger('data-products');
  if (process.env.DATADOC_USE_STATIC_DATA === 'true') {
    logger.warn({ fn: 'getDataProductByShortName' }, 'Using static mock data for data products');
    const dataProductIndex = staticDataProducts.findIndex(
      (dataProduct) => dataProduct.product_short_name === shortName,
    );
    const dataProduct = staticDataProducts[dataProductIndex];
    const containsSharedDatasets = staticDatasets.some(
      (dataset) => dataset.product_short_name === shortName && dataset.storage_category === StorageCategory.SHARED,
    );
    const containsValidDatasets = dataProductsStatic[dataProductIndex]?.contains_valid_datasets === true;
    if (!isAuthenticated && (!containsSharedDatasets || !containsValidDatasets)) {
      throw new ResponseError(new Response(null, { status: 404 }), 'Not found');
    }
    if (!dataProduct) throw new ResponseError(new Response(null, { status: 404 }), 'Not found');
    return dataProduct;
  }
  try {
    const api = await getClientForApi(DataProductsApi);
    const dto = await api.getDataProductByShortName({ shortName, ...dataProductFilters(isAuthenticated) });
    logger.info({ shortName }, 'Fetched data product');
    return dto;
  } catch (error: unknown) {
    logAndThrowFetchError(logger, error);
  }
}
/**
 * Fetches the list of datasets for a given data product and storage category.
 * @param shortName The short name of the data product.
 * @param storageCategory The storage category of the datasets to fetch.
 * @returns A promise that resolves to an array of DatasetDTO objects representing the fetched datasets.
 */
export async function listDatasetsByProductShortNameAndStorageCategory(
  shortName: string,
  storageCategory: StorageCategory,
): Promise<DatasetDTO[]> {
  const logger = createLogger('datasets');
  logger.info({ shortName, storageCategory }, 'List datasets for product and storage category');
  if (process.env.DATADOC_USE_STATIC_DATA === 'true') {
    logger.warn({ fn: 'listDatasetsByProductShortNameAndStorageCategory' }, 'Using static mock data for datasets');
    return staticDatasets.filter(
      (dataset) => dataset.product_short_name === shortName && dataset.storage_category === storageCategory,
    );
  }
  try {
    const api = await getClientForApi(DatasetsApi);
    const startTime = Date.now();
    const allDatasets: DatasetDTO[] = [];
    const pageSize = DATADOC_PAGE_SIZE;
    let page = 0;
    let totalDatasets = 0;
    while (true) {
      const response = await api.listDatasets(
        { productShortName: shortName, storageCategory, page, pageSize },
        dataDocFetchOptions,
      );

      allDatasets.push(...response.datasets);
      totalDatasets = response.total_datasets;

      if (!response.has_next) break;
      page = response.page + 1;
    }
    if (allDatasets.length !== totalDatasets) {
      throw new Error(`Expected ${totalDatasets} datasets, but fetched ${allDatasets.length}`);
    }
    const durationMs = Date.now() - startTime;
    logger.info(
      { shortName, storageCategory, count: allDatasets.length, totalDatasets, durationMs },
      'Fetched datasets from API by storage category',
    );
    return allDatasets;
  } catch (error: unknown) {
    logAndThrowFetchError(logger, error);
  }
}

/**
 * Fetches the list of data files for a given dataset and storage category.
 * @param datasetId The ID of the dataset.
 * @param storageCategory The storage category of the data files to fetch. Omit to fetch all categories.
 * @param variableIds Only fetch data files containing at least one of these variables.
 * @returns A promise that resolves to an array of DaplaDataFileDTO objects representing the fetched data files.
 */
export async function listDataFilesByDatasetIdAndStorageCategory(
  datasetId: string,
  storageCategory?: StorageCategory,
  variableIds?: string[],
): Promise<Array<DaplaDataFileDTO>> {
  const logger = createLoggerWithBindings({
    module: 'datasets',
    fn: 'listDataFilesByDatasetIdAndStorageCategory',
    datasetId,
    storageCategory,
  });

  if (process.env.DATADOC_USE_STATIC_DATA === 'true') {
    logger.warn({ fn: 'listDataFilesByDatasetIdAndStorageCategory' }, 'Using static mock data for data files');
    const datafilePath = join(process.cwd(), 'src', 'static-data', 'data-files', `${datasetId}.json`);
    try {
      const rawData = await readFile(datafilePath, 'utf-8');
      const parsedData = JSON.parse(rawData) as unknown;
      if (!Array.isArray(parsedData)) {
        logger.warn({ datafilePath }, 'Static datafile is not an array');
        return [];
      }
      return parsedData
        .map((item) => DaplaDataFileDTOFromJSON(item))
        .filter((dataFile) => storageCategory === undefined || dataFile.storage_category === storageCategory)
        .filter((dataFile) => {
          const variableFiles = staticVariableDataFiles[datasetId];
          if (variableIds === undefined || !variableFiles) {
            return true;
          }
          const variablesForFile = variableFiles[dataFile.file_path ?? ''] ?? [];
          return variableIds.some((variableId) => variablesForFile.includes(variableId));
        });
    } catch (error: unknown) {
      logger.warn({ error: sanitizeError(error), datafilePath }, 'No static datafile found for dataset id');
      return [];
    }
  }

  try {
    const api = await getClientForApi(DataFilesApi);
    const startTime = Date.now();
    const allDataFiles: DaplaDataFileDTO[] = [];
    const pageSize = DATADOC_PAGE_SIZE;
    let page = 0;
    let totalDataFiles = 0;
    while (true) {
      const response = await api.listDataFiles(
        { datasetId, storageCategory, variableIds, page, pageSize },
        dataDocFetchOptions,
      );

      if (!('data_files' in response)) {
        allDataFiles.push(response);
        totalDataFiles = allDataFiles.length;
        break;
      }

      allDataFiles.push(...response.data_files);
      totalDataFiles = response.total_data_files;

      if (!response.has_next) break;
      page = response.page + 1;
    }
    if (allDataFiles.length !== totalDataFiles) {
      throw new Error(`Expected ${totalDataFiles} data files, but fetched ${allDataFiles.length}`);
    }
    const durationMs = Date.now() - startTime;
    logger.info(
      { storageCategory, count: allDataFiles.length, totalDataFiles, durationMs },
      'Fetched data files from API by storage category',
    );
    return allDataFiles;
  } catch (error: unknown) {
    logAndThrowFetchError(logger, error);
  }
}

/**
 * Fetches a dataset by its ID.
 * @param id The ID of the dataset to fetch.
 * @returns A promise that resolves to a DatasetDTO object representing the fetched dataset.
 */
export async function getDatasetById(id: string): Promise<DatasetDTO> {
  const logger = createLoggerWithBindings({ module: 'datasets', fn: 'getDatasetById', id: id });
  if (process.env.DATADOC_USE_STATIC_DATA === 'true') {
    logger.warn({ fn: 'getDatasetById' }, 'Using static mock data for datasets');
    let dataset = staticDatasets.find((dataset) => dataset.id === id);
    if (!dataset) throw new ResponseError(new Response(null, { status: 404 }));
    return dataset;
  }
  try {
    const api = await getClientForApi(DatasetsApi);
    const dto = await api.getDatasetById({ id: id });
    logger.info('Fetched Dataset');
    return dto;
  } catch (error: unknown) {
    logAndThrowFetchError(logger, error);
  }
}

/**
 * Fetches all variables registered for a dataset.
 * @param datasetId The ID of the dataset.
 * @param period Only fetch variables found in data files overlapping this period (inclusive).
 * @returns A promise that resolves to the dataset's variables.
 */
export async function listDatasetVariables(
  datasetId: string,
  period?: { from: Date; until: Date },
): Promise<DatasetVariableDTO[]> {
  const logger = createLoggerWithBindings({ module: 'datasets', fn: 'listDatasetVariables', datasetId });
  if (process.env.DATADOC_USE_STATIC_DATA === 'true') {
    const variables = staticDatasetVariables[datasetId] ?? [];
    logger.warn({ count: variables.length }, 'Using static mock data for dataset variables');
    const variableFiles = staticVariableDataFiles[datasetId];
    if (period && variableFiles) {
      const dataFiles = await listDataFilesByDatasetIdAndStorageCategory(datasetId);
      const variableIdsInPeriod = new Set(
        dataFiles
          .filter(
            (file) =>
              file.contains_data_from &&
              file.contains_data_until &&
              file.contains_data_from <= period.until &&
              file.contains_data_until >= period.from,
          )
          .flatMap((file) => variableFiles[file.file_path ?? ''] ?? []),
      );
      return variables.filter((variable) => variableIdsInPeriod.has(variable.id));
    }
    return variables;
  }

  try {
    const api = await getClientForApi(DatasetsApi);
    const startTime = Date.now();
    const allVariables: DatasetVariableDTO[] = [];
    const pageSize = DATADOC_PAGE_SIZE;
    let page = 0;
    let totalVariables = 0;

    while (true) {
      const response = await api.listDatasetVariables(
        { id: datasetId, containsDataFrom: period?.from, containsDataUntil: period?.until, page, pageSize },
        dataDocFetchOptions,
      );
      allVariables.push(...response.variables);
      totalVariables = response.total_variables;

      if (!response.has_next) break;
      page = response.page + 1;
    }

    if (allVariables.length !== totalVariables) {
      throw new Error(`Expected ${totalVariables} dataset variables, but fetched ${allVariables.length}`);
    }

    logger.info(
      { count: allVariables.length, totalVariables, durationMs: Date.now() - startTime },
      'Fetched dataset variables from API',
    );
    return allVariables;
  } catch (error: unknown) {
    logAndThrowFetchError(logger, error);
  }
}
