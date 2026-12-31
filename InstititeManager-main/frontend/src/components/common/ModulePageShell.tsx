import * as React from 'react';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import {
  DataTable,
  SearchInput,
  TableToolbar,
  type DataTableColumn,
} from '@/components/tables/DataTable';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/Tooltip';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { InlineAlert } from '@/components/feedback/Alerts';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export interface ModuleTabConfig {
  id: string;
  label: string;
  columns: DataTableColumn<{ id: string }>[];
  emptyTitle: string;
  emptyDescription: string;
  customContent?: React.ReactNode;
}

export interface ModulePageShellProps {
  title: string;
  description: string;
  moduleCode: string;
  primaryActionLabel: string;
  tabs: ModuleTabConfig[];
  searchPlaceholder?: string;
  filterSlot?: React.ReactNode;
}

/**
 * Reusable Phase 1 structural entry shell for all 12 functional modules.
 * Displays clean tabs, search, table columns, and honest empty states without fake data.
 */
export function ModulePageShell({
  title,
  description,
  moduleCode,
  primaryActionLabel,
  tabs,
  searchPlaceholder = 'Search records...',
  filterSlot,
}: ModulePageShellProps) {
  useDocumentTitle(title);
  const [search, setSearch] = React.useState('');
  const [activeTab, setActiveTab] = React.useState(tabs[0]?.id ?? '');

  return (
    <PageContainer>
      <PageHeader
        title={title}
        description={description}
        actions={
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button disabled className="cursor-not-allowed">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  {primaryActionLabel}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>
              Available once {moduleCode} backend integration is implemented
            </TooltipContent>
          </Tooltip>
        }
      />

      <InlineAlert variant="info">
        <span className="font-medium">{moduleCode} module shell:</span> This structural landing
        page is ready for Phase 4 implementation. Live records and actions will activate after
        backend API integration.
      </InlineAlert>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList variant="underline" aria-label={`${title} sections`}>
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} variant="underline">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {tabs.map((tab) => (
          <TabsContent key={tab.id} value={tab.id}>
            {tab.customContent ? (
              tab.customContent
            ) : (
              <DataTable
                columns={tab.columns}
                data={[]}
                emptyTitle={tab.emptyTitle}
                emptyDescription={tab.emptyDescription}
                toolbar={
                  <TableToolbar
                    search={
                      <SearchInput
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onClear={() => setSearch('')}
                        placeholder={searchPlaceholder}
                        aria-label={`Search ${tab.label}`}
                      />
                    }
                    filters={filterSlot}
                  />
                }
                pagination={{
                  page: 1,
                  totalPages: 1,
                  totalItems: 0,
                  pageSize: 10,
                  onPageChange: () => undefined,
                }}
              />
            )}
          </TabsContent>
        ))}
      </Tabs>
    </PageContainer>
  );
}
