import { Metadata } from 'next';
import { authenticateUser } from '@/libs/auth/userAuth';
import { fetchSubjectFieldFilterValues } from '@/libs/data/classifications/codesData';
import { listDataProducts } from '@/libs/data/datasets/datasets';
import { localization } from '@/libs/language';
import { getRequestLanguage } from '@/libs/language/src/getRequestLanguage';
import { createLogger } from '@/libs/logger/server-logger';
import filterHelpTextMock from '@/static-data/data-product-filter-help.json';
import type { FilterHelpText } from '@/types/filters';
import { DataProductsServicePage } from './data-products-service-page';

export const metadata: Metadata = {
  title: localization.pageTitle.dataProducts,
};

export default async function DataProducts({
  searchParams,
}: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const params = await searchParams;
  const language = await getRequestLanguage();
  const auth = await authenticateUser();
  const logger = createLogger('data-products-discover-page');
  logger.info({ params }, 'Data products page access');
  const dataProducts = await listDataProducts(auth.isAuthenticated);
  const subjectFields = await fetchSubjectFieldFilterValues(language);
  const statisticProductFilterHelp: FilterHelpText | undefined =
    process.env.DATA_PRODUCT_FILTER_HELP_ENABLED === 'true' ? filterHelpTextMock[language] : undefined;

  return (
    <DataProductsServicePage
      dataProducts={dataProducts}
      subjectFields={subjectFields}
      statisticProductFilterHelp={statisticProductFilterHelp}
    />
  );
}
