import React, { useState } from 'react';
import { Send, Square } from 'lucide-react';
import { Button } from '../common/Button';

export interface SidekickComposerProps {
  disabled?: boolean;
  isRunning?: boolean;
  onCancelRun?: () => void;
  onSubmitPrompt: (prompt: string) => { accepted: boolean; validationError?: string };
}

export const SidekickComposer: React.FC<SidekickComposerProps> = ({
  disabled = false,
  isRunning = false,
  onCancelRun,
  onSubmitPrompt,
}) => {
  const [value, setValue] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (disabled) return;

    const result = onSubmitPrompt(value);
    if (result.accepted) {
      setValue('');
      setValidationError(null);
    } else if (result.validationError) {
      setValidationError(result.validationError);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const canSend = !disabled && value.trim().length > 0;

  return (
    <form
      onSubmit={handleSubmit}
      className="p-3 border-t border-[#E5E7EB] bg-white shrink-0 space-y-1.5"
    >
      <label htmlFor="sidekick-prompt-input" className="sr-only">
        Ask YADAVA Sidekick
      </label>
      <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] focus-within:border-[#635BFF] focus-within:ring-2 focus-within:ring-[#635BFF]/20 transition-all">
        <textarea
          id="sidekick-prompt-input"
          rows={2}
          value={value}
          disabled={disabled}
          onChange={(e) => {
            setValue(e.target.value);
            if (validationError) setValidationError(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Describe a task or ask about your workspace..."
          aria-invalid={Boolean(validationError)}
          aria-describedby={validationError ? 'sidekick-composer-error' : 'sidekick-composer-hint'}
          className="w-full resize-none bg-transparent px-3 pt-2.5 pb-1 text-xs text-[#172033] placeholder:text-[#94A3B8] focus:outline-none disabled:opacity-50"
        />
        <div className="flex items-center justify-between px-2.5 pb-2">
          <span id="sidekick-composer-hint" className="text-[10px] text-[#94A3B8]">
            Enter to send · Shift+Enter for new line
          </span>
          {isRunning && onCancelRun ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onCancelRun}
              icon={<Square className="w-3 h-3" />}
              aria-label="Cancel active Sidekick run"
            >
              Stop
            </Button>
          ) : (
            <Button
              type="submit"
              size="sm"
              variant="primary"
              disabled={!canSend}
              icon={<Send className="w-3 h-3" />}
              aria-label="Send Sidekick instruction"
            >
              Send
            </Button>
          )}
        </div>
      </div>

      {validationError && (
        <p id="sidekick-composer-error" role="alert" className="text-[11px] text-[#DC2626] px-1">
          {validationError}
        </p>
      )}
    </form>
  );
};
