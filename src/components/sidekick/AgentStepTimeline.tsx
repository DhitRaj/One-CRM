import React from 'react';
import { CheckCircle2, Circle, Loader2, MinusCircle, Wrench, XCircle } from 'lucide-react';
import type { SidekickRunPresentation, SidekickStepStatus } from './sidekick-types';

export interface AgentStepTimelineProps {
  run: SidekickRunPresentation;
}

function StepIcon({ status }: { status: SidekickStepStatus }) {
  switch (status) {
    case 'completed':
      return <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />;
    case 'running':
      return (
        <Loader2
          className="w-3.5 h-3.5 text-[#635BFF] animate-spin motion-reduce:animate-none shrink-0"
          aria-hidden="true"
        />
      );
    case 'failed':
      return <XCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" aria-hidden="true" />;
    case 'skipped':
      return <MinusCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />;
    case 'pending':
    default:
      return <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />;
  }
}

export const AgentStepTimeline: React.FC<AgentStepTimelineProps> = ({ run }) => {
  return (
    <div className="mt-2.5 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-3 space-y-2.5">
      {run.planSummary && (
        <div className="text-xs text-[#172033] font-medium border-b border-[#E5E7EB] pb-2">
          {run.planSummary}
        </div>
      )}

      {run.steps.length > 0 && (
        <ol className="space-y-2" aria-label="Execution steps">
          {run.steps.map((step) => (
            <li key={step.id} className="flex items-start gap-2 text-xs">
              <div className="mt-0.5">
                <StepIcon status={step.status} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-medium text-[#172033]">{step.title}</span>
                  {step.kind === 'tool_call' && step.toolName && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 text-[#635BFF] border border-indigo-200 text-[10px] font-mono">
                      <Wrench className="w-2.5 h-2.5" aria-hidden="true" />
                      {step.toolName}
                    </span>
                  )}
                </div>
                {step.detail && (
                  <div className="text-[11px] text-[#667085] mt-0.5">{step.detail}</div>
                )}
              </div>
              <span className="text-[10px] uppercase tracking-wide text-[#667085] shrink-0">
                {step.status}
                {typeof step.durationMs === 'number' ? ` · ${step.durationMs}ms` : ''}
              </span>
            </li>
          ))}
        </ol>
      )}

      {run.executionSummary && (
        <div className="text-xs text-[#172033] bg-white rounded-md border border-[#E5E7EB] px-2.5 py-2">
          {run.executionSummary}
        </div>
      )}
    </div>
  );
};
