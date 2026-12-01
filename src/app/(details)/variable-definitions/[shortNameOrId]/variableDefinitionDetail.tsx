'use client';

import { Card, Details, DetailsContent, DetailsSummary, Heading, Paragraph } from '@digdir/designsystemet-react';
import { notFound } from 'next/navigation';
import { tabsData } from '@/app/(services)/tabs';
import { useAuthContext } from '@/app/authContext';
import { DataportalBreadcrumbs } from '@/components/dataportal-breadcrumbs';
import { DetailsList } from '@/components/details-list';
import { DetailsCard } from '@/components/details-list/detailsCard';
import { CopyTag } from '@/components/tag-components/copy-tag';
import { StatusTag } from '@/components/tag-components/statusTag';
import { RenderedView } from '@/libs/data-access/variable-definitions/internal';
import { localization } from '@/libs/language';
import { isVariablePubliclyAccessible } from '@/utils/variableAccess';
import { CodeSnippet } from './components/codeSnippet';
import { ValidityPeriodSelector } from './components/validityPeriodSelector';
import { mapAboutVariableItems, mapContactItems } from './groups';
import styles from './variable-details-page.module.css';

export default function VariableDefinitionDetail({
  variableDefinition,
  variableDefinitions,
  apiDocsBaseUrl,
  daplaLabVardefUrl,
}: Readonly<{
  variableDefinition: RenderedView;
  variableDefinitions: RenderedView[];
  daplaLabVardefUrl: string | undefined;
  apiDocsBaseUrl: string;
}>) {
  const { isAuthenticated } = useAuthContext();

  if (!isVariablePubliclyAccessible(variableDefinition.variable_status, isAuthenticated)) {
    notFound();
  }

  return (
    <div className={`${styles.detailsPage} container`}>
      <DataportalBreadcrumbs
        items={[{ text: localization.variableDefinition.labelPlural, href: tabsData.VariableDefinitions.route }]}
        currentText={variableDefinition.name ?? variableDefinition.short_name}
      />
      <main className={styles.mainContent}>
        <Heading className={`${styles.detailsHeading} primaryHeading`} data-size='xl' level={1}>
          {variableDefinition.name}
        </Heading>
        <CopyTag text={variableDefinition.short_name} size='lg' />
        <DetailsCard title={localization.variableDefinition.definition}>
          <Paragraph className={styles.definition}>{variableDefinition.definition}</Paragraph>
        </DetailsCard>
        {isAuthenticated && <StatusTag variableStatus={variableDefinition.variable_status} />}
        {variableDefinition.comment ? (
          <Card className={styles.commentCard}>
            <Details>
              <DetailsSummary data-size='lg' className={`font-roboto`}>
                {localization.variableDefinition.comment}
              </DetailsSummary>
              <DetailsContent>{variableDefinition.comment}</DetailsContent>
            </Details>
          </Card>
        ) : null}
        <DetailsList
          title={localization.variableDefinition.details}
          content={mapAboutVariableItems(variableDefinition, isAuthenticated, apiDocsBaseUrl)}
          popoverContent={localization.variableDefinition.unitTypeInfo}
        />
        <ValidityPeriodSelector validityPeriods={variableDefinitions} />
        {isAuthenticated && (
          <CodeSnippet
            daplaLabVardefUrl={daplaLabVardefUrl}
            code={[
              `Vardef.get_variable_definition_by_shortname(`,
              `    short_name="${variableDefinition.short_name}"`,
              `)`,
            ]}
          />
        )}
        <DetailsList
          title={localization.variableDefinition.contact}
          content={mapContactItems(variableDefinition, isAuthenticated)}
        />
      </main>
    </div>
  );
}
