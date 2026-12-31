import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type SelectOption<T extends string> = { value: T; label: string };

type Position = { left: number; top: number; width: number; maxHeight: number; above: boolean };

export function Select<T extends string>({ label, value, options, onChange, icon: Icon, disabled, placeholder = "Sélectionner", compact, iconOnly, className }: {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  icon?: LucideIcon;
  disabled?: boolean;
  placeholder?: string;
  compact?: boolean;
  iconOnly?: boolean;
  className?: string;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState<Position | null>(null);
  const typeahead = useRef({ text: "", time: 0 });
  const selected = options.findIndex((option) => option.value === value);
  const canOpen = !disabled && options.length > 0;
  const visible = open && canOpen;

  function choose(index: number) {
    const option = options[index];
    if (option) onChange(option.value);
    setOpen(false);
    trigger.current?.focus();
  }

  function start(index: number) {
    setActive(index);
    setOpen(true);
    typeahead.current = { text: "", time: 0 };
  }

  useLayoutEffect(() => {
    if (!visible || !trigger.current) return;
    function place() {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(Math.max(rect.width, 172), window.innerWidth - 24);
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const opensAbove = below < Math.min(options.length * 36 + 8, 220) && above > below;
      setPosition({
        left: Math.max(12, Math.min(iconOnly ? rect.right - width : rect.left, window.innerWidth - width - 12)),
        top: opensAbove ? rect.top - 6 : rect.bottom + 6,
        width,
        maxHeight: Math.min(opensAbove ? above : below, 264),
        above: opensAbove,
      });
    }
    place();
    function onScroll(event: Event) {
      if (!(event.target instanceof Node) || !popup.current?.contains(event.target)) place();
    }
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [visible, options.length, iconOnly]);

  useEffect(() => {
    if (!visible) return;
    function dismiss(event: PointerEvent) {
      const target = event.target as Node;
      if (!trigger.current?.contains(target) && !popup.current?.contains(target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [visible]);

  useEffect(() => {
    if (!visible || !popup.current) return;
    const option = popup.current.children[active] as HTMLElement | undefined;
    const list = popup.current;
    if (!option) return;
    if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
    else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
    }
  }, [active, visible, position]);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!canOpen) return;
    const { key } = event;
    if (key === "Tab" || key === "Escape") {
      if (key === "Escape" && visible) {
        event.preventDefault();
        event.stopPropagation();
      }
      setOpen(false);
      return;
    }
    if (key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End") {
      event.preventDefault();
      const last = options.length - 1;
      if (key === "Home" || key === "End") start(key === "Home" ? 0 : last);
      else if (!visible) start(selected >= 0 ? selected : key === "ArrowDown" ? 0 : last);
      else setActive((index) => Math.max(0, Math.min(last, index + (key === "ArrowDown" ? 1 : -1))));
      return;
    }
    if (visible && (key === "Enter" || key === " ")) {
      event.preventDefault();
      choose(active);
      return;
    }
    if (key.length === 1 && key !== " " && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      const now = Date.now();
      const text = (now - typeahead.current.time < 600 ? typeahead.current.text : "") + key.toLocaleLowerCase("fr");
      const match = options.findIndex((option) => option.label.toLocaleLowerCase("fr").startsWith(text));
      if (!visible) start(match >= 0 ? match : Math.max(selected, 0));
      else if (match >= 0) setActive(match);
      typeahead.current = { text, time: now };
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        role="combobox"
        aria-label={label}
        aria-describedby={`${id}-value`}
        aria-haspopup="listbox"
        aria-expanded={visible}
        aria-controls={visible ? id : undefined}
        aria-activedescendant={visible ? `${id}-${active}` : undefined}
        disabled={!canOpen}
        title={options[selected]?.label ?? placeholder}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        onClick={() => visible ? setOpen(false) : start(Math.max(0, selected))}
        className={cn("select-trigger", compact && "select-compact", iconOnly && "h-9 min-h-0 w-9 justify-center p-0", className)}
      >
        {Icon && <Icon className={cn("shrink-0", iconOnly ? "h-[18px] w-[18px]" : "h-4 w-4")} aria-hidden="true" />}
        <span id={`${id}-value`} className={iconOnly ? "sr-only" : "min-w-0 flex-1 truncate text-left"}>{options[selected]?.label ?? placeholder}</span>
        {!iconOnly && <ChevronDown aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0 text-muted transition-transform", visible && "rotate-180")} />}
      </button>
      {visible && position && createPortal(
        <div
          ref={popup}
          id={id}
          role="listbox"
          aria-label={label}
          className="select-popup"
          style={{
            left: position.left,
            width: position.width,
            maxHeight: position.maxHeight,
            ...(position.above ? { bottom: window.innerHeight - position.top } : { top: position.top }),
          }}
        >
          {options.map((option, index) => (
            <div
              id={`${id}-${index}`}
              key={option.value}
              role="option"
              aria-selected={value === option.value}
              data-highlighted={active === index}
              onPointerMove={() => setActive(index)}
              onPointerDown={(event) => { if (event.pointerType === "mouse") event.preventDefault(); }}
              onClick={() => choose(index)}
              className="select-option"
            >
              <span className="min-w-0 flex-1 break-words">{option.label}</span>
              {value === option.value && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
