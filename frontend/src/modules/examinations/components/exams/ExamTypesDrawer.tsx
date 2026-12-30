import * as React from 'react';
import { Plus } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageLoader } from '@/components/feedback/Loading';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useCreateExamType, useExamTypes } from '../../hooks/useExaminations';
import { createExamTypeFormSchema } from '../../schemas/examinations.schema';
import { getApiErrorMessage } from '../shared/examFormatters';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from './ExamTypesDrawer.module.css';

interface ExamTypesDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isAdmin: boolean;
  apiConfigured: boolean;
}

export function ExamTypesDrawer({
  open,
  onOpenChange,
  isAdmin,
  apiConfigured,
}: ExamTypesDrawerProps) {
  const typesQuery = useExamTypes(open && apiConfigured);
  const createMutation = useCreateExamType();
  const [name, setName] = React.useState('');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!open) {
      setName('');
      setError('');
    }
  }, [open]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createExamTypeFormSchema.safeParse({ name });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid exam type name');
      return;
    }
    setError('');
    try {
      await createMutation.mutateAsync(parsed.data.name);
      setName('');
      notifySuccess('Exam type created', `Added "${parsed.data.name}".`);
    } catch (err) {
      notifyError('Failed to create exam type', getApiErrorMessage(err, 'Could not create exam type.'));
    }
  };

  const types = typesQuery.data?.data ?? [];

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="Exam Types"
      description="View configured examination categories and add new types if authorised."
    >
      <div className={styles.container}>
        {isAdmin && (
          <form className={styles.createForm} onSubmit={(e) => void handleCreate(e)} noValidate>
            <FormField label="New Exam Type Name" id="exam-type-name" required error={error}>
              <div className={styles.inputRow}>
                <Input
                  id="exam-type-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Unit Test, Final Exam"
                  maxLength={100}
                />
                <Button type="submit" size="sm" isLoading={createMutation.isPending} disabled={!apiConfigured}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add
                </Button>
              </div>
            </FormField>
          </form>
        )}

        <div className={styles.listSection}>
          <h3 className={styles.sectionTitle}>Existing Types ({types.length})</h3>
          {typesQuery.isLoading ? (
            <PageLoader message="Loading exam types..." />
          ) : typesQuery.isError ? (
            <ErrorState
              title="Unable to load exam types"
              description={getApiErrorMessage(typesQuery.error, 'Request failed.')}
              onRetry={() => void typesQuery.refetch()}
            />
          ) : types.length === 0 ? (
            <EmptyState
              title="No exam types yet"
              description="Exam types classify examinations such as unit tests, midterms, or finals."
            />
          ) : (
            <ul className={styles.list}>
              {types.map((t) => (
                <li key={t.id} className={styles.item}>
                  <span className={styles.itemName}>{t.name}</span>
                  <span className={styles.itemId}>ID #{t.id}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </SideDrawer>
  );
}
