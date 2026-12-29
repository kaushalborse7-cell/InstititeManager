import { X } from 'lucide-react';
import styles from './FilterChips.module.css';

export interface ActiveFilterChip {
  key: string;
  label: string;
  value: string;
  onRemove: () => void;
}

interface FilterChipsProps {
  chips: ActiveFilterChip[];
  onClearAll: () => void;
}

export function FilterChips({ chips, onClearAll }: FilterChipsProps) {
  if (chips.length === 0) return null;

  return (
    <div className={styles.wrapper} role="list" aria-label="Active filters">
      {chips.map((chip) => (
        <span key={chip.key} role="listitem" className={styles.chip}>
          <span className={styles.chipLabel}>{chip.label}:</span>
          <span>{chip.value}</span>
          <button
            type="button"
            className={styles.removeBtn}
            onClick={chip.onRemove}
            aria-label={`Remove ${chip.label} filter`}
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ))}
      <button type="button" className={styles.clearAll} onClick={onClearAll}>
        Clear all
      </button>
    </div>
  );
}
