import type { DocumentElement, Element, HeaderConfig, TextRole, Theme, RoleTypography } from "@/domain/schema";
import { TEXT_ROLE_DEFAULTS, TEXT_ROLE_FALLBACKS } from "@/domain/typography";
import { Panel } from "@/components/ui/Panel";
import { Label, Field } from "@/components/ui/Label";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Segmented } from "@/components/ui/Segmented";
import { Toggle } from "@/components/ui/Toggle";
import { Button } from "@/components/ui/Button";
import { Accordion } from "@/components/ui/Accordion";

const FONT_OPTIONS = ["Anton", "Montserrat", "Inter", "Arial"];

export function PropertiesPanel({
  element,
  onChange,
  onDelete,
  margins,
  onMarginsChange,
  header,
  onHeaderChange,
  theme,
  onThemeChange,
  showMargins,
  onShowMarginsChange,
}: {
  element: DocumentElement | null;
  onChange: (el: DocumentElement) => void;
  onDelete: (id: string) => void;
  margins: { top: number; right: number; bottom: number; left: number };
  onMarginsChange: (m: { top: number; right: number; bottom: number; left: number }) => void;
  header: HeaderConfig;
  onHeaderChange: (h: HeaderConfig) => void;
  theme: Theme;
  onThemeChange: (t: Theme) => void;
  showMargins: boolean;
  onShowMarginsChange: (v: boolean) => void;
}) {
  const setMargin = (key: "top" | "right" | "bottom" | "left", v: number) =>
    onMarginsChange({ ...margins, [key]: v });

  const onLogoFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () =>
      onHeaderChange({ ...header, logo: { src: String(reader.result), align: header.logo?.align ?? "left" } });
    reader.readAsDataURL(file);
  };

  const setLogoAlign = (align: "left" | "right") =>
    onHeaderChange({
      ...header,
      logo: header.logo ? { ...header.logo, align } : { src: "", align },
    });

  const setContent = (content: string) => onChange({ ...(element as Extract<Element, { type: "text" }>), content });
  const setRole = (role: TextRole) =>
    onChange({
      ...(element as Extract<Element, { type: "text" }>),
      role,
      style: { ...(element as Extract<Element, { type: "text" }>).style, ...TEXT_ROLE_DEFAULTS[role] },
    });
  const setFontFamily = (family: string) =>
    onChange({
      ...(element as Extract<Element, { type: "text" }>),
      style: { ...(element as Extract<Element, { type: "text" }>).style, fontFamily: family || undefined },
    });
  const setRoleTypo = (role: "heading" | "subheading" | "body", key: string, value: string | number) =>
    onThemeChange({
      ...theme,
      typography: {
        ...theme.typography,
        [role]: {
          ...theme.typography?.[role],
          [key]: value === "" ? undefined : value,
        },
      },
    });

  return (
    <Panel className="w-72 flex flex-col overflow-hidden">
      <div className="flex-1 overflow-auto">
        <Accordion
          defaultOpen="layout"
          items={[
            { id: "layout", title: "Page layout" },
            { id: "typography", title: "Typography" },
            ...(element ? [{ id: "element", title: `Element · ${element.type}` }] : []),
          ]}
        >
          {(id) => (
            <>
              {id === "layout" && (
                <>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    {(["top", "right", "bottom", "left"] as const).map((key) => (
                      <Field key={key}>
                        <Label>{key.charAt(0).toUpperCase() + key.slice(1)} (mm)</Label>
                        <Input
                          type="number"
                          min={0}
                          value={margins[key]}
                          onChange={(e) => setMargin(key, Number(e.target.value))}
                        />
                      </Field>
                    ))}
                  </div>
                  <Field>
                    <Toggle
                      checked={showMargins}
                      onChange={onShowMarginsChange}
                      label="Show margin guides"
                    />
                  </Field>
                  <div className="border-t border-[var(--color-border-subtle)] my-3 pt-3">
                    <h4 className="text-xs font-semibold text-[var(--color-text-primary)] mb-2">Header</h4>
                    <Field>
                      <Toggle
                        checked={header.enabled}
                        onChange={(v) => onHeaderChange({ ...header, enabled: v })}
                        label="Show header"
                      />
                    </Field>
                    {header.enabled && (
                      <>
                        <Field>
                          <Label>Logo</Label>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => onLogoFile(e.target.files?.[0] ?? null)}
                            className="text-xs"
                          />
                        </Field>
                        {header.logo && (
                          <Field>
                            <Label>Align</Label>
                            <Segmented<"left" | "right">
                              value={header.logo.align}
                              onChange={setLogoAlign}
                              options={[
                                { value: "left", label: "Left" },
                                { value: "right", label: "Right" },
                              ]}
                            />
                          </Field>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}

              {id === "typography" && (
                <>
                  <h4 className="text-xs font-semibold text-[var(--color-text-primary)] mb-2">Role fonts</h4>
                  {(["heading", "subheading", "body"] as const).map((role) => (
                    <Field key={role}>
                      <Label>{role.charAt(0).toUpperCase() + role.slice(1)} Font</Label>
                      <Select
                        value={theme[`${role}Font` as const] ?? theme.fontFamily}
                        onChange={(e) => onThemeChange({ ...theme, [`${role}Font`]: e.target.value })}
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </Select>
                    </Field>
                  ))}

                  <div className="border-t border-[var(--color-border-subtle)] my-3 pt-3">
                    <h4 className="text-xs font-semibold text-[var(--color-text-primary)] mb-2">Role typography</h4>
                    {(["heading", "subheading", "body"] as const).map((role) => {
                      const typo: RoleTypography = theme.typography?.[role] ?? {};
                      return (
                        <div key={role} className="mb-4 last:mb-0">
                          <h5 className="text-xs font-medium capitalize text-[var(--color-text-secondary)] mb-2">{role}</h5>
                          <div className="space-y-2">
                            <Field>
                              <Label>Size (px)</Label>
                              <Input
                                type="number"
                                value={typo.fontSize ?? TEXT_ROLE_DEFAULTS[role].fontSize}
                                onChange={(e) => setRoleTypo(role, "fontSize", e.target.value === "" ? "" : Number(e.target.value))}
                              />
                            </Field>
                            <Field>
                              <Label>Weight</Label>
                              <Input
                                type="number"
                                value={typo.fontWeight ?? TEXT_ROLE_DEFAULTS[role].fontWeight}
                                onChange={(e) => setRoleTypo(role, "fontWeight", e.target.value === "" ? "" : Number(e.target.value))}
                              />
                            </Field>
                            <Field>
                              <Label>Color</Label>
                              <Input
                                type="color"
                                value={typo.color ?? TEXT_ROLE_FALLBACKS[role].color}
                                onChange={(e) => setRoleTypo(role, "color", e.target.value)}
                              />
                            </Field>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {id === "element" && element && (
                <>
                  {element.type === "section" ? (
                    <Field>
                      <Label>Title</Label>
                      <Input
                        value={element.title}
                        onChange={(e) => onChange({ ...element, title: e.target.value })}
                      />
                    </Field>
                  ) : null}
                  {element.type === "text" ? (
                    <>
                      <Field>
                        <Label>Role</Label>
                        <Segmented<TextRole>
                          value={element.role}
                          onChange={setRole}
                          options={[
                            { value: "heading", label: "Heading" },
                            { value: "subheading", label: "Subheading" },
                            { value: "body", label: "Body" },
                          ]}
                        />
                      </Field>
                      <Field>
                        <Label>Content</Label>
                        <textarea
                          className="w-full p-2 text-sm bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-sm)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                          value={element.content}
                          onChange={(e) => setContent(e.target.value)}
                          rows={3}
                        />
                      </Field>
                      <Field>
                        <Label>Font Family</Label>
                        <Select
                          value={element.style?.fontFamily ?? theme[`${element.role}Font` as const] ?? theme.fontFamily}
                          onChange={(e) => setFontFamily(e.target.value)}
                        >
                          <option value="">Theme Default</option>
                          {FONT_OPTIONS.map((f) => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </Select>
                      </Field>
                      <div className="grid grid-cols-2 gap-2">
                        <Field>
                          <Label>Size (px)</Label>
                          <Input
                            type="number"
                            value={element.style?.fontSize ?? TEXT_ROLE_DEFAULTS[element.role].fontSize}
                            onChange={(e) =>
                              onChange({ ...element, style: { ...element.style, fontSize: Number(e.target.value) } })
                            }
                          />
                        </Field>
                        <Field>
                          <Label>Weight</Label>
                          <Input
                            type="number"
                            value={element.style?.fontWeight ?? TEXT_ROLE_DEFAULTS[element.role].fontWeight}
                            onChange={(e) =>
                              onChange({ ...element, style: { ...element.style, fontWeight: Number(e.target.value) } })
                            }
                          />
                        </Field>
                      </div>
                    </>
                  ) : null}
                  {element.type === "field" ? (
                    <>
                      <Field>
                        <Label>Label</Label>
                        <Input
                          value={element.label}
                          onChange={(e) => onChange({ ...element, label: e.target.value })}
                        />
                      </Field>
                      <Field>
                        <Label>Key</Label>
                        <Input
                          value={element.key}
                          onChange={(e) => onChange({ ...element, key: e.target.value })}
                        />
                      </Field>
                      <Field>
                        <Label>Value</Label>
                        <Input
                          value={element.value ?? ""}
                          onChange={(e) => onChange({ ...element, value: e.target.value })}
                        />
                      </Field>
                    </>
                  ) : null}
                  {element.type === "bulletList" ? (
                    <div className="space-y-2">
                      <Label>Items</Label>
                      {element.items.map((item, i) => (
                        <div key={i} className="flex gap-1">
                          <Input
                            value={item}
                            onChange={(e) =>
                              onChange({
                                ...element,
                                items: element.items.map((it, idx) => (idx === i ? e.target.value : it)),
                              })
                            }
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              onChange({ ...element, items: element.items.filter((_, idx) => idx !== i) })
                            }
                          >
                            ×
                          </Button>
                        </div>
                      ))}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onChange({ ...element, items: [...element.items, ""] })}
                      >
                        + Add item
                      </Button>
                    </div>
                  ) : null}
                  {element.type === "table" ? (
                    <div className="space-y-2">
                      <Label>Rows (comma-separated cells)</Label>
                      {element.rows.map((row, ri) => (
                        <div key={ri} className="flex gap-1">
                          <Input
                            value={row.join(", ")}
                            onChange={(e) =>
                              onChange({
                                ...element,
                                rows: element.rows.map((r, idx) => (idx === ri ? e.target.value.split(",").map((c) => c.trim()) : r)),
                              })
                            }
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              onChange({ ...element, rows: element.rows.filter((_, idx) => idx !== ri) })
                            }
                          >
                            ×
                          </Button>
                        </div>
                      ))}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onChange({ ...element, rows: [...element.rows, ["", ""]] })}
                      >
                        + Add row
                      </Button>
                    </div>
                  ) : null}
                  <Field className="mt-4 pt-4 border-t border-[var(--color-border-subtle)]">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[var(--color-error)] hover:bg-red-50"
                      onClick={() => onDelete(element.id)}
                    >
                      Delete element
                    </Button>
                  </Field>
                </>
              )}
            </>
          )}
        </Accordion>
      </div>
    </Panel>
  );
}
