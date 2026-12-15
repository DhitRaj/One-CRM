import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button } from '../common/Button';
import type { SidekickApprovalItem } from './sidekick-types';

export interface ApprovalCardProps {
  approval: SidekickApprovalItem;
  onApprove?: (approvalId: string) => void;
  onReject?: (approvalId: string) => void;
}

export const ApprovalCard: React.FC<ApprovalCardProps> = ({
  approval,
  onApprove,
  onReject,
}) => {
  const isPending = approval.status === 'pending';

  return (
    <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50/60 p-3 space-y-2">
      <div className="flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#172033]">{approval.title}</span>
            <span className="text-[10px] font-medium uppercase px-1.5 py-0.5 rounded bg-white border border-amber-200 text-amber-800">
              {approval.status}
            </span>
          </div>
          <div className="text-[11px] font-mono text-[#667085] mt-0.5">{approval.actionType}</div>
          <p className="text-xs text-[#172033] mt-1">{approval.description}</p>
        </div>
      </div>

      {isPending && (onApprove || onReject) && (
        <div className="flex items-center justify-end gap-2 pt-1">
          {onReject && (
            <Button size="sm" variant="outline" onClick={() => onReject(approval.id)}>
              Reject
            </Button>
          )}
          {onApprove && (
            <Button size="sm" variant="primary" onClick={() => onApprove(approval.id)}>
              Approve
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
