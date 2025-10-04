'use client';

import * as Select from '@radix-ui/react-select';
import { ReactNode } from 'react';

type Option = { value: string; label: string };

export default function GlassSelect({
  value,
  onValueChange,
  options,
  placeholder = 'Seç',
  className = '',
}: {
  value: string;
  onValueChange: (v: string) => void;
  options: Option[];
  placeholder?: string;
  className?: string;
}) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger
        className={`glass-input flex items-center justify-between ${className}`}
        aria-label="select"
      >
        <Select.Value placeholder={placeholder} />
        {/* basit aşağı ok */}
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden className="ml-2 opacity-75">
          <path fill="currentColor" d="M7 10l5 5 5-5z" />
        </svg>
      </Select.Trigger>

      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={8}
          className="select-content"
        >
          <Select.Viewport className="select-viewport">
            {options.map((opt) => (
              <Select.Item key={opt.value} value={opt.value} className="select-item">
                <Select.ItemText>{opt.label}</Select.ItemText>
                <Select.ItemIndicator>
                  {/* küçük tik */}
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                    <path fill="currentColor" d="M9 16.2l-3.5-3.5 1.4-1.4L9 13.4l7.1-7.1 1.4 1.4z" />
                  </svg>
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
