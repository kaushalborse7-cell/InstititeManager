import * as React from 'react';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/Popover';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/utils/cn';
import type { SelectOption } from './SearchableSelect';

export interface MultiSelectProps {
  id?: string;
  options: SelectOption[];
  values: string[];
  onValuesChange: (values: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function MultiSelect({
  id,
  options,
  values,
  onValuesChange,
  placeholder = 'Select options',
  disabled = false,
  className,
}: MultiSelectProps) {
  const [open, setOpen] = React.useState(false);

  const toggleValue = (val: string) => {
    if (values.includes(val)) {
      onValuesChange(values.filter((v) => v !== val));
    } else {
      onValuesChange([...values, val]);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          className={cn(
            'flex min-h-10 w-full flex-wrap items-center justify-between gap-1.5 rounded-control border border-border bg-white px-3 py-1.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60',
            className,
          )}
        >
          <div className="flex flex-1 flex-wrap items-center gap-1">
            {values.length === 0 ? (
              <span className="text-text-muted">{placeholder}</span>
            ) : (
              values.map((val) => {
                const option = options.find((opt) => opt.value === val);
                return (
                  <Badge key={val} variant="default" className="pr-1">
                    {option?.label ?? val}
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label={`Remove ${option?.label ?? val}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleValue(val);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleValue(val);
                        }
                      }}
                      className="rounded-full p-0.5 hover:bg-primary/15"
                    >
                      <X className="h-3 w-3" />
                    </span>
                  </Badge>
                );
              })
            )}
          </div>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-text-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-1" align="start">
        {options.length === 0 ? (
          <p className="py-4 text-center text-xs text-text-muted">No options available.</p>
        ) : (
          options.map((option) => {
            const checked = values.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => toggleValue(option.value)}
                className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-sm transition-colors hover:bg-primary-soft hover:text-primary"
              >
                <span
                  className={cn(
                    'flex h-4 w-4 items-center justify-center rounded-[4px] border',
                    checked ? 'border-primary bg-primary text-white' : 'border-[#C6CDD4] bg-white',
                  )}
                >
                  {checked && <Check className="h-3 w-3 stroke-[2.5]" />}
                </span>
                <span>{option.label}</span>
              </button>
            );
          })
        )}
      </PopoverContent>
    </Popover>
  );
}
