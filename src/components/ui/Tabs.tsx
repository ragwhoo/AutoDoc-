import { Segmented } from "./Segmented";

export function Tabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return <Segmented value={value} onChange={onChange} options={options} />;
}
