import { describe, expect, it, vi } from 'vitest';
import {
  SIDEKICK_DESKTOP_BREAKPOINT_PX,
  SIDEKICK_NOT_CONNECTED_NOTICE,
  createInitialSidekickState,
  createLiveSidekickState,
  getSidekickResponsiveMode,
  getSidekickStatusDisplay,
  resetSidekickConversation,
  submitSidekickPrompt,
} from '../sidekick-state';

describe('YADAVA Sidekick Phase 1 state & UI helpers', () => {
  it('initializes in ui_shell state with empty messages and no fake execution', () => {
    const state = createInitialSidekickState();
    expect(state.status).toBe('ui_shell');
    expect(state.messages).toEqual([]);
    expect(state.errorMessage).toBeNull();
    expect(state.conversationId).toMatch(/^sidekick-conv-/);

    const status = getSidekickStatusDisplay(state.status);
    expect(status.label).toContain('Not Connected');
  });

  it('rejects empty or whitespace-only composer prompts without mutating messages', () => {
    const initial = createInitialSidekickState();

    for (const badInput of ['', '   ', '\n\t  ']) {
      const result = submitSidekickPrompt(initial, badInput);
      expect(result.accepted).toBe(false);
      expect(result.validationError).toBeTruthy();
      expect(result.nextState).toBe(initial);
      expect(result.nextState.messages).toHaveLength(0);
    }
  });

  it('records user prompt and truthful non-connected notice without calling fetch or backend', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const initial = createInitialSidekickState();

    const result = submitSidekickPrompt(
      initial,
      '  Find all high-priority leads that need follow-up.  ',
      '2026-12-02T14:30:00.000Z'
    );

    expect(result.accepted).toBe(true);
    expect(result.validationError).toBeUndefined();
    expect(result.nextState.messages).toHaveLength(2);
    expect(result.nextState.messages[0]).toMatchObject({
      role: 'user',
      content: 'Find all high-priority leads that need follow-up.',
    });
    expect(result.nextState.messages[1]).toMatchObject({
      role: 'assistant',
      content: SIDEKICK_NOT_CONNECTED_NOTICE,
    });
    expect(result.nextState.messages[1].run).toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });

  it('resets conversation cleanly on New Conversation while generating a fresh conversationId', () => {
    const initial = createInitialSidekickState();
    const { nextState: populated } = submitSidekickPrompt(initial, 'Summarize today');
    expect(populated.messages).toHaveLength(2);

    const reset = resetSidekickConversation(populated);
    expect(reset.messages).toEqual([]);
    expect(reset.errorMessage).toBeNull();
    expect(reset.status).toBe('ui_shell');
    expect(reset.conversationId).not.toBe(populated.conversationId);
  });

  it('maps responsive layout mode cleanly between desktop docked and tablet/mobile overlay', () => {
    expect(getSidekickResponsiveMode(375)).toBe('overlay');
    expect(getSidekickResponsiveMode(768)).toBe('overlay');
    expect(getSidekickResponsiveMode(SIDEKICK_DESKTOP_BREAKPOINT_PX - 1)).toBe('overlay');
    expect(getSidekickResponsiveMode(SIDEKICK_DESKTOP_BREAKPOINT_PX)).toBe('docked');
    expect(getSidekickResponsiveMode(1440)).toBe('docked');
  });

  it('maps all SidekickStatus values to truthful labels', () => {
    expect(getSidekickStatusDisplay('ui_shell').label).toBe('UI Shell · Not Connected');
    expect(getSidekickStatusDisplay('idle').label).toBe('Ready');
    expect(getSidekickStatusDisplay('planning').label).toBe('Planning');
    expect(getSidekickStatusDisplay('running').label).toBe('Running');
    expect(getSidekickStatusDisplay('awaiting_approval').label).toBe('Needs Approval');
    expect(getSidekickStatusDisplay('completed').label).toBe('Completed');
    expect(getSidekickStatusDisplay('cancelled').label).toBe('Cancelled');
    expect(getSidekickStatusDisplay('error').label).toBe('Error');

    const live = createLiveSidekickState([{ id: 'c1', title: 'Test', updatedAt: '2026-12-04T00:00:00Z' }]);
    expect(live.mode).toBe('live');
    expect(live.status).toBe('idle');
    expect(live.conversations).toHaveLength(1);
  });
});
