import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import { KEY_ENTER, KEY_ESCAPE, KEY_F2 } from 'constants/strings';

const EDITOR_PADDING = '2px 4px';

interface ActionItemDescriptionProps {
  description: string;
  isCompleted: boolean;
  /** Called with the trimmed new text. Without it the text is read-only (e.g. an item not saved yet). */
  onSave?: (description: string) => void;
}

function textStyle(isCompleted: boolean): React.CSSProperties {
  return {
    fontSize: theme.typography.fontSize.sm,
    lineHeight: 1.4,
    textDecoration: isCompleted ? 'line-through' : 'none',
    color: isCompleted ? theme.colors.text.tertiary : theme.colors.text.primary,
    wordBreak: 'break-word',
  };
}

function resizeToContent(textarea: HTMLTextAreaElement | null) {
  if (!textarea) {
    return;
  }
  textarea.style.height = 'auto';
  textarea.style.height = `${textarea.scrollHeight}px`;
}

interface ActionItemEditorProps {
  draft: string;
  onDraftChange: (draft: string) => void;
  onCommit: (shouldRestoreFocus: boolean) => void;
  onCancel: () => void;
}

const ActionItemEditor: React.FC<ActionItemEditorProps> = ({ draft, onDraftChange, onCommit, onCancel }) => {
  const { t } = useTranslation();
  const editorRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    editorRef.current?.focus();
    editorRef.current?.select();
  }, []);

  useLayoutEffect(() => resizeToContent(editorRef.current), [draft]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === KEY_ENTER) {
      event.preventDefault();
      onCommit(true);
    } else if (event.key === KEY_ESCAPE) {
      event.preventDefault();
      // Escape here cancels the edit; it must not also close the email.
      event.stopPropagation();
      onCancel();
    }
  };

  return (
    <textarea
      ref={editorRef}
      value={draft}
      rows={1}
      aria-label={t('emailDetail.editActionItemInput')}
      onChange={event => onDraftChange(event.target.value)}
      onBlur={() => onCommit(false)}
      onKeyDown={handleKeyDown}
      style={{
        ...textStyle(false),
        display: 'block',
        width: '100%',
        boxSizing: 'border-box',
        fontFamily: 'inherit',
        padding: EDITOR_PADDING,
        border: `1px solid ${theme.colors.primary.main}`,
        borderRadius: theme.borderRadius.sm,
        backgroundColor: theme.colors.background.default,
        resize: 'none',
        overflow: 'hidden',
      }}
    />
  );
};

interface ActionItemTextButtonProps {
  description: string;
  isCompleted: boolean;
  onStartEditing: () => void;
}

const ActionItemTextButton = React.forwardRef<HTMLButtonElement, ActionItemTextButtonProps>(
  ({ description, isCompleted, onStartEditing }, ref) => {
    const { t } = useTranslation();
    return (
      <button
        ref={ref}
        type="button"
        onClick={onStartEditing}
        onKeyDown={event => {
          if (event.key === KEY_F2) {
            event.preventDefault();
            onStartEditing();
          }
        }}
        aria-label={t('emailDetail.editActionItem', { description })}
        title={t('emailDetail.clickToEditActionItem')}
        style={{
          ...textStyle(isCompleted),
          background: 'none',
          border: 'none',
          padding: 0,
          margin: 0,
          fontFamily: 'inherit',
          textAlign: 'left',
          cursor: 'text',
        }}
      >
        {description}
      </button>
    );
  }
);
ActionItemTextButton.displayName = 'ActionItemTextButton';

/** An action item's text; click it (or press Enter/F2 on it) to edit in place. */
export const ActionItemDescription: React.FC<ActionItemDescriptionProps> = ({ description, isCompleted, onSave }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const textButtonRef = useRef<HTMLButtonElement>(null);
  // Removing the focused editor can fire blur after Enter/Escape already finished the edit.
  const isEditingRef = useRef(false);
  const shouldRestoreFocusRef = useRef(false);
  const isEditing = draft !== null;

  useEffect(() => {
    if (!isEditing && shouldRestoreFocusRef.current) {
      shouldRestoreFocusRef.current = false;
      textButtonRef.current?.focus();
    }
  }, [isEditing]);

  const startEditing = () => {
    isEditingRef.current = true;
    setDraft(description);
  };

  const stopEditing = (shouldRestoreFocus: boolean): string | null => {
    if (!isEditingRef.current) {
      return null;
    }
    isEditingRef.current = false;
    shouldRestoreFocusRef.current = shouldRestoreFocus;
    setDraft(null);
    return (draft ?? '').trim();
  };

  const commit = (shouldRestoreFocus: boolean) => {
    const trimmed = stopEditing(shouldRestoreFocus);
    if (trimmed && trimmed !== description) {
      onSave?.(trimmed);
    }
  };

  if (!onSave) {
    return <span style={textStyle(isCompleted)}>{description}</span>;
  }
  if (draft !== null) {
    return (
      <ActionItemEditor draft={draft} onDraftChange={setDraft} onCommit={commit} onCancel={() => stopEditing(true)} />
    );
  }
  return (
    <ActionItemTextButton
      ref={textButtonRef}
      description={description}
      isCompleted={isCompleted}
      onStartEditing={startEditing}
    />
  );
};
