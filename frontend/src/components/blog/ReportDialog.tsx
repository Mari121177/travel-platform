"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { createReport, type ReportTarget } from "@/lib/blog/api";

// GEN-09: report a post or a comment. A person can report an item only once.
export function ReportDialog({
  open,
  onClose,
  target,
  targetId,
}: {
  open: boolean;
  onClose: () => void;
  target: ReportTarget;
  targetId: string;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  function close() {
    setReason("");
    setError(null);
    setMessages([]);
    setDone(false);
    onClose();
  }

  async function send() {
    setMessages([]);
    if (reason.trim().length < 3) {
      setError("Tell us briefly what is wrong");
      return;
    }
    setError(null);
    setSending(true);
    try {
      await createReport({ target, targetId, reason: reason.trim() });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setMessages(["You have already reported this. Our moderators will review it."]);
      } else {
        setMessages(getErrorMessages(err));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={`Report this ${target}`}
      description="Reports are reviewed by an administrator. Misuse of reports is not allowed."
      footer={
        done ? (
          <Button onClick={close}>Close</Button>
        ) : (
          <>
            <Button variant="outline" onClick={close} disabled={sending}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void send()} loading={sending}>
              Send report
            </Button>
          </>
        )
      }
    >
      {done ? (
        <Alert variant="success">Thank you. Your report was sent to the moderators.</Alert>
      ) : (
        <div className="space-y-3">
          {messages.length > 0 && (
            <Alert variant="error">
              {messages.map((message) => (
                <p key={message}>{message}</p>
              ))}
            </Alert>
          )}
          <Textarea
            id={`report-reason-${targetId}`}
            label="Reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={4}
            maxLength={500}
            error={error}
          />
        </div>
      )}
    </Modal>
  );
}
