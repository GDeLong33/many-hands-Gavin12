import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { createIssue, updateIssue } from '../lib/api.js';
import { hasUnsavedChanges } from '../lib/forms.js';
import { VoiceField } from '../components/Voice.jsx';
import { Avatar, ConfirmRow, ErrorNote, FormHead, ISSUE_STATUS, Modal, Segmented, firstName } from '../components/ui.jsx';

export default function IssueForm() {
  const { issueId } = useParams();
  const { user, member } = useAuth();
  const { issues, nameOf } = useData();
  const navigate = useNavigate();
  const issue = issues.find((i) => i.id === issueId);
  const isEdit = Boolean(issueId);
  const isOwner = !isEdit || issue?.ownerId === user.uid;
  const [title, setTitle] = useState(issue?.title || '');
  const [description, setDescription] = useState(issue?.description || '');
  const [status, setStatus] = useState(issue?.status || 'open');
  const [dueDate, setDueDate] = useState(issue?.dueDate || '');
  const { busy, error, run } = useAction();

  // What the form opened with, kept so closing can tell whether anything was changed.
  const initial = useRef({ title, description, status, dueDate }).current;
  const [discarding, setDiscarding] = useState(false);
  const dirty = hasUnsavedChanges(initial, { title, description, status, dueDate });

  const close = () => navigate(isEdit ? `/issues/${issueId}` : '/issues');
  // Cancel, Esc and a backdrop click all come through here. A successful save calls close() directly.
  const requestClose = () => (dirty ? setDiscarding(true) : close());

  if (isEdit && !issue) {
    return (
      <Modal title="Edit event" onClose={close}>
        <FormHead title="This event is gone." />
      </Modal>
    );
  }

  const submit = (e) => {
    e.preventDefault();
    const values = { title: title.trim(), description: description.trim(), status, dueDate: dueDate || null };
    run(async () => {
      if (isEdit) {
        await updateIssue(issueId, values);
        close();
      } else {
        const id = await createIssue(user.uid, values);
        navigate(`/issues/${id}`);
      }
    });
  };

  return (
    <Modal title={isEdit ? 'Edit event' : 'New event'} onClose={requestClose}>
      <FormHead
        title={isEdit ? 'Edit event.' : 'New event.'}
        subtitle={!isEdit ? 'Add a game, practice or team event.'
          : isOwner ? "You added this one, so it's yours to change."
          : `${firstName(nameOf(issue.ownerId))} added this one. Anyone can edit it.`}
      />
      {discarding && (
        <div className="form">
          <ConfirmRow
            question="Discard changes?"
            confirmLabel="Discard"
            cancelLabel="Keep editing"
            autoFocusCancel
            onConfirm={close}
            onCancel={() => setDiscarding(false)}
          />
        </div>
      )}
      <form className="form" aria-label={isEdit ? 'Edit event' : 'New event'} onSubmit={submit}>
        <label className="lbl">Title
          <VoiceField value={title} onChange={setTitle}><input className="field" type="text" required maxLength={120} placeholder="e.g. Saturday game vs. the Hawks" value={title} onChange={(e) => setTitle(e.target.value)} /></VoiceField>
        </label>
        <label className="lbl">Description
          <VoiceField value={description} onChange={setDescription} multiline><textarea className="field" rows={4} maxLength={2000} placeholder="When and where? Anything families should know?" value={description} onChange={(e) => setDescription(e.target.value)} /></VoiceField>
        </label>
        <label className="lbl">Due date
          <input className="field" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <span className="hint">
            Optional.{' '}
            {dueDate && <button type="button" className="textlink small" onClick={() => setDueDate('')}>Clear date</button>}
          </span>
        </label>
        <Segmented label="Status" name="issue-status" options={ISSUE_STATUS} value={status} onChange={setStatus} />
        <div className="note-row">
          <Avatar id={issue?.ownerId ?? user.uid} name={isOwner ? member.name : nameOf(issue.ownerId)} size={36} />
          <span><strong>Owner: {isOwner ? `${member.name} (you)` : nameOf(issue.ownerId)}.</strong> Everyone can read and edit this event and add jobs to it. Only the owner can delete it.</span>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <button type="submit" className="pill pill-lg" disabled={busy}>
          {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create event'}
        </button>
      </form>
    </Modal>
  );
}
