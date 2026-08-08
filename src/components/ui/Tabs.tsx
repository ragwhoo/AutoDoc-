import { Button } from "./Button";

export function Tabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex gap-1 p-1 rounded-md border border-neutral-300 bg-white">
      {options.map((o) => (
        <Button
          key={o.value}
          variant={value === o.value ? "primary" : "ghost"}
          className="text-xs px-2 py-1"
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}
