import * as React from 'react';
import { Save } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { InlineAlert } from '@/components/feedback/Alerts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SkeletonCard } from '@/components/feedback/Loading';
import { FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import type { ApiErrorResponse } from '@/types/common';
import { cn } from '@/utils/cn';
import {
  getApiErrorMessage,
  WORKING_DAY_OPTIONS,
} from '../../components/shared/attendanceFormatters';
import { notifyError, notifySuccess } from '../../components/shared/notify';
import { useAttendanceRules, useUpdateAttendanceRules } from '../../hooks/useAttendance';
import { updateRulesFormSchema } from '../../schemas/attendance.schema';
import type { WorkingDay } from '../../types/attendance.types';
import styles from './AttendanceRules.module.css';

interface AttendanceRulesProps {
  isAdmin: boolean;
  apiConfigured: boolean;
}

export function AttendanceRules({ isAdmin, apiConfigured }: AttendanceRulesProps) {
  const [branchIdFilter, setBranchIdFilter] = React.useState('');

  const parsedBranchId = React.useMemo(() => {
    const n = branchIdFilter.trim() ? Number(branchIdFilter) : undefined;
    return n && Number.isInteger(n) && n > 0 ? n : undefined;
  }, [branchIdFilter]);

  const rulesQuery = useAttendanceRules(parsedBranchId, apiConfigured);
  const updateMutation = useUpdateAttendanceRules();

  const [minimumAttendancePercent, setMinimumAttendancePercent] = React.useState('75');
  const [absenceDelayMinutes, setAbsenceDelayMinutes] = React.useState('15');
  const [correctionWindowMinutes, setCorrectionWindowMinutes] = React.useState('15');
  const [lateGracePeriodMinutes, setLateGracePeriodMinutes] = React.useState('10');
  const [workingDays, setWorkingDays] = React.useState<WorkingDay[]>([
    'mon',
    'tue',
    'wed',
    'thu',
    'fri',
    'sat',
  ]);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  const rules = rulesQuery.data?.data;

  React.useEffect(() => {
    if (!rules) return;
    setMinimumAttendancePercent(String(rules.minimumAttendancePercent));
    setAbsenceDelayMinutes(String(rules.absenceDelayMinutes));
    setCorrectionWindowMinutes(String(rules.correctionWindowMinutes));
    setLateGracePeriodMinutes(String(rules.lateGracePeriodMinutes));
    setWorkingDays(rules.workingDays);
    setSaveError(null);
    setFieldErrors({});
  }, [rules]);

  const toggleDay = (day: WorkingDay, checked: boolean) => {
    setWorkingDays((prev) => {
      if (checked) {
        return prev.includes(day) ? prev : [...prev, day];
      }
      return prev.filter((d) => d !== day);
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaveError(null);
    setFieldErrors({});

    const parsed = updateRulesFormSchema.safeParse({
      minimumAttendancePercent,
      absenceDelayMinutes,
      correctionWindowMinutes,
      lateGracePeriodMinutes,
      workingDays,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : 'form';
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    try {
      await updateMutation.mutateAsync(parsed.data);
      notifySuccess('Attendance rules updated', 'Changes saved to backend settings.');
    } catch (err) {
      const apiErr = err as ApiErrorResponse;
      const msg = apiErr.message || 'Failed to update attendance rules.';
      setSaveError(msg);
      notifyError('Could not save rules', msg);
    }
  };

  if (!apiConfigured) {
    return (
      <div className={styles.card}>
        <EmptyState
          title="Backend API URL not configured"
          description="Configure VITE_API_BASE_URL to view and manage attendance rules."
        />
      </div>
    );
  }

  if (rulesQuery.isLoading) {
    return <SkeletonCard />;
  }

  if (rulesQuery.isError) {
    return (
      <ErrorState
        title="Could not load attendance rules"
        description={getApiErrorMessage(
          rulesQuery.error,
          'Unable to fetch attendance rules from the backend.',
        )}
        onRetry={() => void rulesQuery.refetch()}
      />
    );
  }

  if (!rules) {
    return null;
  }

  return (
    <div className={styles.container}>
      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Attendance Configuration</h2>
            <p className={styles.cardSubtitle}>
              Organized settings matching the existing backend rules contract.
            </p>
          </div>
          <StatusBadge
            label={rules.outboundEnabled ? 'Outbound alerts enabled' : 'Outbound alerts disabled'}
            tone={rules.outboundEnabled ? 'success' : 'neutral'}
          />
        </div>

        <form onSubmit={handleSubmit} className={styles.cardBody} noValidate>
          {saveError && (
            <InlineAlert variant="danger" title="Could not save attendance rules">
              {saveError}
            </InlineAlert>
          )}

          {!isAdmin && (
            <InlineAlert variant="info">
              Only Administrators can modify attendance rules. Showing read-only values.
            </InlineAlert>
          )}

          <div className={styles.groupSection}>
            <div>
              <h3 className={styles.groupHeading}>Threshold Policy</h3>
              <p className={styles.groupDesc}>
                Minimum percentage requirement and parent alert dispatch delay.
              </p>
            </div>
            <div className={styles.formGrid}>
              <FormField
                id="rule-min-percent"
                label="Minimum Attendance (%)"
                required
                helperText="Allowed range: 0–100"
                error={fieldErrors.minimumAttendancePercent}
              >
                <Input
                  id="rule-min-percent"
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  disabled={!isAdmin}
                  value={minimumAttendancePercent}
                  onChange={(e) => setMinimumAttendancePercent(e.target.value)}
                  hasError={Boolean(fieldErrors.minimumAttendancePercent)}
                />
              </FormField>

              <FormField
                id="rule-absence-delay"
                label="Absence Alert Delay (minutes)"
                required
                helperText="Allowed range: 0–1440"
                error={fieldErrors.absenceDelayMinutes}
              >
                <Input
                  id="rule-absence-delay"
                  type="number"
                  min={0}
                  max={1440}
                  step={1}
                  disabled={!isAdmin}
                  value={absenceDelayMinutes}
                  onChange={(e) => setAbsenceDelayMinutes(e.target.value)}
                  hasError={Boolean(fieldErrors.absenceDelayMinutes)}
                />
              </FormField>
            </div>
          </div>

          <div className={styles.groupSection}>
            <div>
              <h3 className={styles.groupHeading}>Timing &amp; Edit Windows</h3>
              <p className={styles.groupDesc}>
                Controls teacher correction access and late arrival grace calculations.
              </p>
            </div>
            <div className={styles.formGrid}>
              <FormField
                id="rule-correction-window"
                label="Correction Window (minutes)"
                required
                helperText="Teacher edit window after finalize (0–1440)"
                error={fieldErrors.correctionWindowMinutes}
              >
                <Input
                  id="rule-correction-window"
                  type="number"
                  min={0}
                  max={1440}
                  step={1}
                  disabled={!isAdmin}
                  value={correctionWindowMinutes}
                  onChange={(e) => setCorrectionWindowMinutes(e.target.value)}
                  hasError={Boolean(fieldErrors.correctionWindowMinutes)}
                />
              </FormField>

              <FormField
                id="rule-late-grace"
                label="Late Grace Period (minutes)"
                required
                helperText="Allowed range: 0–180"
                error={fieldErrors.lateGracePeriodMinutes}
              >
                <Input
                  id="rule-late-grace"
                  type="number"
                  min={0}
                  max={180}
                  step={1}
                  disabled={!isAdmin}
                  value={lateGracePeriodMinutes}
                  onChange={(e) => setLateGracePeriodMinutes(e.target.value)}
                  hasError={Boolean(fieldErrors.lateGracePeriodMinutes)}
                />
              </FormField>
            </div>
          </div>

          <div className={styles.groupSection}>
            <div>
              <h3 className={styles.groupHeading}>
                Working Days {isAdmin && <span className="text-danger">*</span>}
              </h3>
              <p className={styles.groupDesc}>Select scheduled institute operating days.</p>
            </div>
            <div className={styles.daysGrid}>
              {WORKING_DAY_OPTIONS.map((day) => {
                const checked = workingDays.includes(day.value);
                return (
                  <label
                    key={day.value}
                    className={cn(
                      styles.dayItem,
                      checked && styles.dayItemChecked,
                      !isAdmin && styles.dayItemDisabled,
                    )}
                  >
                    <Checkbox
                      checked={checked}
                      disabled={!isAdmin}
                      onCheckedChange={(val) => toggleDay(day.value, val === true)}
                    />
                    <span>{day.label}</span>
                  </label>
                );
              })}
            </div>
            {fieldErrors.workingDays && (
              <p role="alert" className={styles.errorText}>
                {fieldErrors.workingDays}
              </p>
            )}
          </div>

          {isAdmin && (
            <div className={styles.formFooter}>
              <Button
                type="submit"
                isLoading={updateMutation.isPending}
                loadingText="Saving..."
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                Save Rules
              </Button>
            </div>
          )}
        </form>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Academic Calendar</h2>
            <p className={styles.cardSubtitle}>Read-only calendar events returned by the backend.</p>
          </div>
          <div className={styles.branchFilter}>
            <Input
              type="number"
              min={1}
              step={1}
              aria-label="Filter calendar by Branch ID"
              placeholder="Filter by Branch ID"
              value={branchIdFilter}
              onChange={(e) => setBranchIdFilter(e.target.value)}
            />
          </div>
        </div>

        {rules.academicCalendar.length === 0 ? (
          <EmptyState
            compact
            title="No academic calendar events"
            description="No calendar events matched the selected branch filter."
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Title</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Branch ID</th>
                </tr>
              </thead>
              <tbody>
                {rules.academicCalendar.map((event) => (
                  <tr key={event.id}>
                    <td className="tabular-nums">{event.event_date}</td>
                    <td>{event.title}</td>
                    <td>
                      <StatusBadge label={event.kind} tone="info" withDot={false} />
                    </td>
                    <td className="tabular-nums">#{event.branch_id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
