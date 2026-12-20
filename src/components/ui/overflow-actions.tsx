import { MoreVertical, X } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Transition,
} from "framer-motion";
import {
  useCallback,
  useId,
  useState,
  type ReactNode,
} from "react";

const cn = (
  ...classes: Array<string | false | null | undefined>
): string => classes.filter(Boolean).join(" ");

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export type OverflowActionsSize = "sm" | "md";

export type OverflowActionItem = {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
};

export type OverflowActionGroup = {
  id: string;
  label: ReactNode;
  items: OverflowActionItem[];
};

export type OverflowActionsClassNames = {
  root?: string;
  track?: string;
  primaryGroup?: string;
  action?: string;
  primaryAction?: string;
  overflowAction?: string;
  overflowMenu?: string;
  overflowGroupLabel?: string;
  toggle?: string;
  icon?: string;
  label?: string;
};

export interface OverflowActionsProps {
  primaryActions: OverflowActionItem[];
  overflowActions?: OverflowActionItem[];
  overflowGroups?: OverflowActionGroup[];
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  onAction?: (item: OverflowActionItem) => void;
  collapseOnAction?: boolean;
  size?: OverflowActionsSize;
  openLabel?: string;
  closeLabel?: string;
  toggleLabel?: ReactNode;
  toggleCloseLabel?: ReactNode;
  className?: string;
  classNames?: OverflowActionsClassNames;
}

const SHELL_TRANSITION: Transition = {
  type: "spring",
  stiffness: 300,
  damping: 26,
  mass: 0.6,
};

const FADE_VARIANTS = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.15, ease: EASE_OUT } },
  exit: { opacity: 0, transition: { duration: 0.12, ease: EASE_OUT } },
};

export function OverflowActions({
  primaryActions,
  overflowActions = [],
  overflowGroups,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  onAction,
  collapseOnAction = false,
  size = "md",
  openLabel = "Show extra actions",
  closeLabel = "Hide extra actions",
  toggleLabel,
  toggleCloseLabel,
  className,
  classNames,
}: OverflowActionsProps) {
  const reduce = useReducedMotion();
  const overflowId = useId();
  const [isExpanded, setIsExpanded] = useControllableExpanded({
    expanded,
    defaultExpanded,
    onExpandedChange,
  });

  const transition = reduce ? { duration: 0 } : SHELL_TRANSITION;

  const handleAction = (item: OverflowActionItem) => {
    item.onClick?.();
    onAction?.(item);
    if (collapseOnAction) setIsExpanded(false);
  };

  return (
    <div className={cn("oa-root", classNames?.root, className)}>
      <div className={cn("oa-track", `oa-track--${size}`, classNames?.track)}>
        <div className={cn("oa-primary-group", classNames?.primaryGroup)}>
          {primaryActions.map((item) => (
            <ActionButton
              key={item.id}
              item={item}
              size={size}
              onAction={handleAction}
              className={cn(classNames?.action, classNames?.primaryAction)}
              iconClassName={classNames?.icon}
              labelClassName={classNames?.label}
            />
          ))}
        </div>

        <AnimatePresence initial={false}>
          {isExpanded ? (
            <motion.div
              key="overflow-actions"
              id={overflowId}
              role="menu"
              aria-hidden={!isExpanded}
              initial={reduce ? { opacity: 0 } : "hidden"}
              animate={reduce ? { opacity: 1 } : "visible"}
              exit={reduce ? { opacity: 0 } : "exit"}
              variants={FADE_VARIANTS}
              transition={transition}
              className={cn("oa-overflow-menu", classNames?.overflowMenu)}
            >
              {overflowGroups && overflowGroups.length > 0
                ? overflowGroups.map((group) => (
                    <div className="oa-overflow-group" key={group.id}>
                      <div
                        className={cn(
                          "oa-overflow-group-label",
                          classNames?.overflowGroupLabel,
                        )}
                      >
                        {group.label}
                      </div>
                      {group.items.map((item) => (
                        <ActionButton
                          key={item.id}
                          item={item}
                          size={size}
                          overflow
                          visible={isExpanded}
                          onAction={handleAction}
                          className={cn(
                            classNames?.action,
                            classNames?.overflowAction,
                          )}
                          iconClassName={classNames?.icon}
                          labelClassName={classNames?.label}
                        />
                      ))}
                    </div>
                  ))
                : overflowActions.map((item) => (
                    <ActionButton
                      key={item.id}
                      item={item}
                      size={size}
                      overflow
                      visible={isExpanded}
                      onAction={handleAction}
                      className={cn(
                        classNames?.action,
                        classNames?.overflowAction,
                      )}
                      iconClassName={classNames?.icon}
                      labelClassName={classNames?.label}
                    />
                  ))}
            </motion.div>
          ) : null}
        </AnimatePresence>

        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={isExpanded ? overflowId : undefined}
          aria-label={isExpanded ? closeLabel : openLabel}
          title={isExpanded ? closeLabel : openLabel}
          onClick={() => setIsExpanded(!isExpanded)}
          className={cn(
            "oa-toggle",
            `oa-toggle--${size}`,
            classNames?.toggle,
          )}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={isExpanded ? "close" : "open"}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.12 }}
              className="oa-toggle-icon"
            >
              {isExpanded ? <X /> : <MoreVertical />}
            </motion.span>
          </AnimatePresence>
          {(isExpanded ? toggleCloseLabel : toggleLabel) ? (
            <span className="oa-toggle-label">
              {isExpanded ? toggleCloseLabel : toggleLabel}
            </span>
          ) : null}
        </button>
      </div>
    </div>
  );
}

function useControllableExpanded({
  expanded,
  defaultExpanded,
  onExpandedChange,
}: {
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}) {
  const [internalExpanded, setInternalExpanded] = useState(
    defaultExpanded ?? false,
  );
  const isControlled = expanded !== undefined;
  const value = expanded ?? internalExpanded;

  const setValue = useCallback(
    (next: boolean) => {
      if (!isControlled) setInternalExpanded(next);
      onExpandedChange?.(next);
    },
    [isControlled, onExpandedChange],
  );

  return [value, setValue] as const;
}

function ActionButton({
  item,
  size,
  overflow,
  visible = true,
  onAction,
  className,
  iconClassName,
  labelClassName,
}: {
  item: OverflowActionItem;
  size: OverflowActionsSize;
  overflow?: boolean;
  visible?: boolean;
  onAction: (item: OverflowActionItem) => void;
  className?: string;
  iconClassName?: string;
  labelClassName?: string;
}) {
  const label = typeof item.label === "string" ? item.label : undefined;

  return (
    <button
      type="button"
      disabled={item.disabled}
      aria-label={item.ariaLabel}
      tabIndex={overflow && !visible ? -1 : undefined}
      title={label}
      onClick={() => onAction(item)}
      className={cn(
        "oa-action",
        `oa-action--${size}`,
        className,
        item.className,
      )}
    >
      {item.icon ? (
        <span className={cn("oa-action-icon", iconClassName)}>{item.icon}</span>
      ) : null}
      <span className={cn("oa-action-label", labelClassName)}>{item.label}</span>
    </button>
  );
}

export default OverflowActions;
