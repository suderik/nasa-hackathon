'use client';
import * as Select from '@radix-ui/react-select';
import { ChevronDown, Check } from 'lucide-react';

type Opt = { value: string; label: string };

export default function GlassSelect({
  value,
  onValueChange,
  options,
}: {
  value: string;
  onValueChange: (v: string) => void;
  options: Opt[];
}) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger
        className="
          glass-input relative w-full h-11
          pl-3 pr-10 text-[15px] flex items-center
        "
      >
        <Select.Value />
        {/* ↓ oka sabit konum */}
        <ChevronDown
          size={18}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 opacity-80"
        />
      </Select.Trigger>

      <Select.Portal>
        <Select.Content className="select-content">
          <Select.Viewport className="select-viewport">
            {options.map((o) => (
              <Select.Item
                key={o.value}
                value={o.value}
                className="select-item"
              >
                <Select.ItemText>{o.label}</Select.ItemText>
                <Select.ItemIndicator className="ml-2">
                  <Check size={16} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
