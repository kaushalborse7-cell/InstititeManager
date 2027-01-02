import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/forms/FormField';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAddStudentDocument } from '../../hooks/useAdmissions';
import { documentFormSchema } from '../../schemas/admissions.schema';
import { notifyError, notifySuccess } from '../shared/notify';
import styles from '../../pages/AdmissionsPage.module.css';

interface DocValues {
  studentId: number;
  documentType: string;
  objectKey: string;
}

interface DocumentFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultStudentId?: number | null;
}

export function DocumentFormDrawer({
  open,
  onOpenChange,
  defaultStudentId,
}: DocumentFormDrawerProps) {
  const addMut = useAddStudentDocument();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DocValues>({
    resolver: zodResolver(documentFormSchema),
    defaultValues: { studentId: defaultStudentId ?? 1, documentType: 'admission_form', objectKey: '' },
  });

  React.useEffect(() => {
    if (!open) return;
    reset({ studentId: defaultStudentId ?? 1, documentType: 'admission_form', objectKey: '' });
  }, [open, defaultStudentId, reset]);

  const onSubmit = async (v: DocValues) => {
    try {
      await addMut.mutateAsync({
        studentId: v.studentId,
        payload: { documentType: v.documentType, objectKey: v.objectKey },
      });
      notifySuccess('Document recorded', `Saved ${v.documentType} for student #${v.studentId}`);
      onOpenChange(false);
    } catch (err) {
      notifyError('Failed to save document', err);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="Record Student Document"
      description="Store external file reference (object key). File bytes are never stored in D1."
      footer={
        <div className={styles.drawerFooter}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="document-form" isLoading={addMut.isPending}>
            Save Reference
          </Button>
        </div>
      }
    >
      <form id="document-form" onSubmit={handleSubmit(onSubmit)} className={styles.formStack}>
        <FormField id="doc-student" label="Student ID" required error={errors.studentId?.message}>
          <Input id="doc-student" type="number" min={1} {...register('studentId')} />
        </FormField>
        <FormField id="doc-type" label="Document Type" required error={errors.documentType?.message}>
          <Input id="doc-type" placeholder="aadhaar, marksheet, tc, photo" {...register('documentType')} />
        </FormField>
        <FormField id="doc-key" label="Object Key / External Path" required error={errors.objectKey?.message}>
          <Input id="doc-key" placeholder="students/5/aadhaar.pdf" {...register('objectKey')} />
        </FormField>
      </form>
    </SideDrawer>
  );
}
