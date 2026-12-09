import { getAttachmentDisplayName } from '../services/attachmentName';
import React, { useEffect, useState, useRef } from 'react';
import LabelCheckboxes from '../components/LabelCheckboxes';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  api, 
  WorkItemDto, 
  BugDto, 
  CommentDto, 
  WorkItemActivityLogDto,
  EmployeeDropdownDto,
  SoftwareBuildDto,
  API_BASE_URL,
  TEAM_MARKETING_VALUE,
  TEAM_MARKETING_NAME,
  isMarketingTeam
} from '../services/api';
import { normalizeWorkItemStatus } from '../services/workItemStatus';
import { useAuth } from '../App';
import { toast } from '../services/toast';
import { 
  CheckSquare, 
  CheckCircle2,
  Bug, 
  MessageSquare, 
  User, 
  Calendar, 
  Clock, 
  AlertCircle, 
  Lock, 
  Send,
  Plus,
  X,
  FileImage,
  Loader2,
  ChevronDown,
  RefreshCw,
  PlusCircle,
  Eye,
  Pencil,
  Check,
  Paperclip,
  Trash2,
  Download,
  FileText
} from 'lucide-react';

export default function WorkItemDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  // The URL carries the issue number (e.g. PRJ-014-002); old numeric ids still open and get rewritten to the issue number.
  const idIsNumeric = /^[0-9]+$/.test(id ?? "");
  const isPM = user?.userType === 'ProductManager';

  // Details state
  const [workItem, setWorkItem] = useState<WorkItemDto | null>(null);
  const workItemId = workItem?.id ?? (idIsNumeric ? Number(id) : 0);
  const isLocked = workItem?.developerBillLock && !isPM;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Dropdown list for reassignment
  const [employees, setEmployees] = useState<EmployeeDropdownDto[]>([]);
  
  // Tabs
  const [activeTab, setActiveTab] = useState<'comments' | 'bugs' | 'activity'>('comments');

  // Activity log
  const [activityLog, setActivityLog] = useState<WorkItemActivityLogDto[]>([]);
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [reassignUserId, setReassignUserId] = useState<number | '' | typeof TEAM_MARKETING_VALUE>('');

  // Comments state
  const [comments, setComments] = useState<CommentDto[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);

  // Bugs state
  const [bugs, setBugs] = useState<BugDto[]>([]);
  const [showRaiseBug, setShowRaiseBug] = useState(false);
  const [bugTitle, setBugTitle] = useState('');
  const [bugDesc, setBugDesc] = useState('');
  const [bugAssignedId, setBugAssignedId] = useState<number | ''>('');
  const [bugScreenshot, setBugScreenshot] = useState<File | null>(null);
  const [bugScreenshotPreview, setBugScreenshotPreview] = useState<string | null>(null);
  const [submittingBug, setSubmittingBug] = useState(false);
  const [bugTitleError, setBugTitleError] = useState('');

  // Builds state
  const [projectBuilds, setProjectBuilds] = useState<SoftwareBuildDto[]>([]);
  const [bugRaisedBuild, setBugRaisedBuild] = useState('');

  // Bug Lightbox
  const [activeScreenshotUrl, setActiveScreenshotUrl] = useState<string | null>(null);

  // Action states
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [updatingAssignee, setUpdatingAssignee] = useState(false);
  const [dueDateInput, setDueDateInput] = useState('');
  const [updatingDueDate, setUpdatingDueDate] = useState(false);
  const [labelsInput, setLabelsInput] = useState("");
  const [updatingLabels, setUpdatingLabels] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [updatingTitle, setUpdatingTitle] = useState(false);
  const [editingDesc, setEditingDesc] = useState(false);
  const [descInput, setDescInput] = useState('');
  const [updatingDesc, setUpdatingDesc] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [deletingAttachment, setDeletingAttachment] = useState(false);
  const [fixedBill, setFixedBill] = useState('');
  const [raisedBill, setRaisedBill] = useState('');

  // Fixed Build Modal (for task/bug status changes)
  const [showFixedBuildModal, setShowFixedBuildModal] = useState(false);
  const [pendingStatusForBuild, setPendingStatusForBuild] = useState('');
  const [pendingBugIdForBuild, setPendingBugIdForBuild] = useState<number | null>(null);
  const [selectedFixedBuild, setSelectedFixedBuild] = useState('');
  const [modalBuildOptions, setModalBuildOptions] = useState<SoftwareBuildDto[]>([]);

  // Custom confirm modal
  const [customConfirm, setCustomConfirm] = useState<{
    title: string; message: string; onConfirm: () => void;
    isDanger?: boolean; confirmLabel?: string;
  } | null>(null);
  const showConfirm = (title: string, message: string, onConfirm: () => void, isDanger = false, confirmLabel = 'Confirm') => {
    setCustomConfirm({ title, message, onConfirm, isDanger, confirmLabel });
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const res = idIsNumeric ? await api.getWorkItemById(Number(id)) : await api.getWorkItemByNumber(id ?? '');
      const wid = res.success ? res.data.id : 0;
      if (res.success) {
        setWorkItem(res.data);
        // Keep the issue number (not the database id) at the end of the URL.
        if (res.data.workNumber && res.data.workNumber !== id) navigate(`/workitems/${res.data.workNumber}`, { replace: true });
        setTitleInput(res.data.title || '');
        setDescInput(res.data.description || '');
        try {
          const buildsRes = await api.getBuildsByProject(res.data.projectId);
          if (buildsRes.success) setProjectBuilds(buildsRes.data);
        } catch (_) {}
      } else {
        setError(res.message || 'Work Item not found');
        return;
      }

      // Load comments & bugs in parallel
      const [commentsRes, bugsRes] = await Promise.all([
        api.getCommentsByWorkItem(wid),
        api.getBugsByWorkItem(wid)
      ]);

      if (commentsRes.success) setComments(commentsRes.data);
      if (bugsRes.success) setBugs(bugsRes.data);

      // Load activity log
      try {
        const activityRes = await api.getWorkItemActivity(wid);
        if (activityRes.success) setActivityLog(activityRes.data);
      } catch (_) {}

      const empRes = await api.getEmployeesDropdown();
      if (empRes.success) setEmployees(empRes.data);
    } catch (err: any) {
      setError(err.message || 'Error loading details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // After the URL is rewritten from id to issue number the item is already loaded: don't reload it.
    if (id && !(workItem && workItem.workNumber === id)) {
      loadData();
    }
  }, [id]);

  useEffect(() => {
    if (workItem && workItem.dueDate) {
      setDueDateInput(workItem.dueDate.split('T')[0]);
    } else {
      setDueDateInput('');
    }
    setLabelsInput(workItem?.labels ?? '');
  }, [workItem]);

  useEffect(() => {
    if (workItem) {
      setFixedBill(workItem.fixedBillNumber || '');
      setRaisedBill(workItem.raisedBillNumber || '');
    }
  }, [workItem]);

  const handleDeveloperBillLock = async () => {
    showConfirm(
      'Lock & Complete Task?',
      'Once locked, this work item will be resolved/completed and cannot be edited. Are you sure you want to lock it?',
      async () => {
        setUpdatingStatus(true);
        try {
          const res = await api.updateWorkItemStatus(workItemId, {
            status: 'completed',
            developerBillLock: true
          });
          if (res.success) {
            setWorkItem(res.data);
            toast.success('Task locked for billing and completed!');
          }
        } catch (err: any) {
          toast.error(err.message || 'Failed to lock billing');
        } finally {
          setUpdatingStatus(false);
        }
      },
      false,
      'Yes, Lock It'
    );
  };

  const handleSaveBilling = async () => {
    if (!workItem) return;
    setUpdatingStatus(true);
    try {
      const res = await api.updateWorkItemStatus(workItem.id, {
        status: workItem.status,
        fixedBillNumber: fixedBill,
        raisedBillNumber: raisedBill
      });
      if (res.success) {
        setWorkItem(res.data);
        toast.success('Billing details updated successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to save billing');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleGenerateBillNumber = () => {
    if (!workItem) return;
    const generated = `BILL-${workItem.workNumber}`;
    setRaisedBill(generated);
    toast.info('Generated Raised Bill Number: ' + generated);
  };

  const handleTitleUpdate = async () => {
    if (!workItem) return;
    const trimmed = titleInput.trim();
    if (!trimmed) { toast.error('Title cannot be empty'); return; }
    setUpdatingTitle(true);
    try {
      const res = await api.updateWorkItem(workItem.id, { title: trimmed });
      if (res.success) {
        setWorkItem(res.data);
        setEditingTitle(false);
        toast.success('Title updated successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update title');
    } finally {
      setUpdatingTitle(false);
    }
  };

  const handleDescriptionUpdate = async () => {
    if (!workItem) return;
    setUpdatingDesc(true);
    try {
      const res = await api.updateWorkItemDescription(workItem.id, descInput.trim() || null);
      if (res.success) {
        setWorkItem(res.data);
        setEditingDesc(false);
        toast.success('Description updated successfully!');
        const actRes = await api.getWorkItemActivity(workItem.id);
        if (actRes.success) setActivityLog(actRes.data);
      } else {
        toast.error(res.message || 'Failed to update description');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update description');
    } finally {
      setUpdatingDesc(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !workItem) return;
    setUploadingAttachment(true);
    try {
      let updatedItem = workItem;
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const res = await api.addWorkItemAttachment(workItem.id, file);
        if (res.success) {
          updatedItem = res.data;
          toast.success(`Attached "${file.name}"`);
        } else {
          toast.error(res.message || `Failed to attach ${file.name}`);
        }
      }
      setWorkItem(updatedItem);
      const actRes = await api.getWorkItemActivity(workItem.id);
      if (actRes.success) setActivityLog(actRes.data);
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload attachment');
    } finally {
      setUploadingAttachment(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteAttachment = async (fileUrl: string) => {
    if (!workItem) return;
    showConfirm(
      'Remove Attachment',
      'Are you sure you want to remove this attachment from the ticket?',
      async () => {
        setDeletingAttachment(true);
        try {
          const res = await api.deleteWorkItemAttachment(workItem.id, fileUrl);
          if (res.success) {
            setWorkItem(res.data);
            toast.success('Attachment removed');
            const actRes = await api.getWorkItemActivity(workItem.id);
            if (actRes.success) setActivityLog(actRes.data);
          } else {
            toast.error(res.message || 'Failed to remove attachment');
          }
        } catch (err: any) {
          toast.error(err.message || 'Failed to remove attachment');
        } finally {
          setDeletingAttachment(false);
        }
      },
      true,
      'Remove'
    );
  };

  const handleDueDateUpdate = async () => {
    if (!workItem) return;
    setUpdatingDueDate(true);
    try {
      const res = await api.updateWorkItemDueDate(workItem.id, dueDateInput ? new Date(dueDateInput).toISOString() : null);
      if (res.success) {
        setWorkItem(res.data);
        toast.success('Due date updated successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update due date');
    } finally {
      setUpdatingDueDate(false);
    }
  };

  const handleLabelsUpdate = async () => {
    if (!workItem) return;
    setUpdatingLabels(true);
    try {
      const res = await api.updateWorkItemLabels(workItem.id, labelsInput.trim() || null);
      if (res.success) {
        setWorkItem(res.data);
        toast.success('Labels updated successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update labels');
    } finally {
      setUpdatingLabels(false);
    }
  };

  const handleStatusChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const status = e.target.value;
    if (!workItem) return;

    if (status === 'fixed' || status === 'completed' || status === 'testing_completed' || status === 'released') {
      setPendingStatusForBuild(status);
      setPendingBugIdForBuild(null);
      setSelectedFixedBuild('');
      setModalBuildOptions([]);
      // Load builds for the project
      try {
        const buildsRes = await api.getBuildsByProject(workItem.projectId);
        if (buildsRes.success) {
          setModalBuildOptions(buildsRes.data);
          if (buildsRes.data.length > 0) setSelectedFixedBuild(buildsRes.data[0].buildNumber);
        }
      } catch (_) {}
      setShowFixedBuildModal(true);
      return;
    }

    setUpdatingStatus(true);
    try {
      const res = await api.updateWorkItemStatus(workItem.id, { status });
      if (res.success) {
        setWorkItem(res.data);
        toast.success('Status updated successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleConfirmFixedBuild = async () => {
    if (!selectedFixedBuild.trim()) {
      toast.error('Please select or enter a build number');
      return;
    }
    setShowFixedBuildModal(false);
    if (pendingBugIdForBuild !== null) {
      // Bug status change
      try {
        const res = await api.updateBugStatus(pendingBugIdForBuild, pendingStatusForBuild, selectedFixedBuild.trim());
        if (res.success) {
          setBugs(prev => prev.map(b => b.id === pendingBugIdForBuild ? { ...b, status: res.data.status, fixedAt: res.data.fixedAt, closedAt: res.data.closedAt, fixedBuild: res.data.fixedBuild } : b));
          toast.success('Bug status updated!');
        }
      } catch (err: any) {
        toast.error(err.message || 'Failed to update bug status');
      }
    } else if (workItem) {
      // Task status change
      setUpdatingStatus(true);
      try {
        const res = await api.updateWorkItemStatus(workItem.id, { status: pendingStatusForBuild, fixedBuild: selectedFixedBuild.trim() });
        if (res.success) {
          setWorkItem(res.data);
          toast.success('Status updated successfully!');
        }
      } catch (err: any) {
        toast.error(err.message || 'Failed to update status');
      } finally {
        setUpdatingStatus(false);
      }
    }
    setPendingStatusForBuild('');
    setPendingBugIdForBuild(null);
    setSelectedFixedBuild('');
    setModalBuildOptions([]);
  };

  const handleCancelFixedBuild = () => {
    setShowFixedBuildModal(false);
    setPendingStatusForBuild('');
    setPendingBugIdForBuild(null);
    setSelectedFixedBuild('');
    setModalBuildOptions([]);
  };

  const handleAssigneeChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (!workItem) return;

    const assignedId = val === '' ? null : val === TEAM_MARKETING_VALUE ? TEAM_MARKETING_VALUE : Number(val);
    setUpdatingAssignee(true);
    try {
      const res = await api.reassignWorkItem(workItem.id, assignedId);
      if (res.success) {
        setWorkItem(res.data);
        toast.success('Task assignee updated!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to reassign task');
    } finally {
      setUpdatingAssignee(false);
    }
  };

  // Employee self-assign
  const handleSelfAssign = async () => {
    if (!workItem || !user) return;
    setUpdatingAssignee(true);
    try {
      const res = await api.reassignWorkItem(workItem.id, user.userId);
      if (res.success) {
        setWorkItem(res.data);
        toast.success('Task assigned to you!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to assign task');
    } finally {
      setUpdatingAssignee(false);
    }
  };

  // Employee self-unassign
  const handleSelfUnassign = async () => {
    if (!workItem) return;
    setUpdatingAssignee(true);
    try {
      const res = await api.reassignWorkItem(workItem.id, null);
      if (res.success) {
        setWorkItem(res.data);
        toast.success('Task unassigned successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to unassign task');
    } finally {
      setUpdatingAssignee(false);
    }
  };

  // Comments submit
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !workItem) return;

    setSubmittingComment(true);
    try {
      const res = await api.addComment(workItem.id, newComment, isInternalComment);
      if (res.success) {
        setComments([...comments, res.data]);
        setNewComment('');
        setIsInternalComment(false);
        toast.success('Comment posted successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to post comment');
    } finally {
      setSubmittingComment(false);
    }
  };

  // Screenshot select
  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setBugScreenshot(file);
      setBugScreenshotPreview(URL.createObjectURL(file));
    }
  };

  // Raise Bug submit
  const handleRaiseBug = async (e: React.FormEvent) => {
    e.preventDefault();
    setBugTitleError('');

    if (!bugTitle.trim()) {
      setBugTitleError('Bug Title is required');
      return;
    }

    if (!workItem) return;

    setSubmittingBug(true);
    try {
      const formData = new FormData();
      formData.append('Title', bugTitle);
      formData.append('Description', bugDesc || '');
      formData.append('WorkItemId', String(workItem.id));
      if (bugAssignedId !== '') {
        formData.append('AssignedToUserId', String(bugAssignedId));
      }
      if (bugRaisedBuild) {
        formData.append('RaisedBuild', bugRaisedBuild);
      }
      if (bugScreenshot) {
        formData.append('screenshot', bugScreenshot);
      }

      const res = await api.createBug(formData);
      if (res.success) {
        setBugs([res.data, ...bugs]);
        setShowRaiseBug(false);
        setBugTitle('');
        setBugDesc('');
        setBugAssignedId('');
        setBugRaisedBuild('');
        setBugScreenshot(null);
        setBugScreenshotPreview(null);
        setBugTitleError('');
        toast.success('Bug reported successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to report bug');
    } finally {
      setSubmittingBug(false);
    }
  };

  // Update Bug Status
  const handleBugStatusChange = async (bugId: number, status: string) => {
    if (status === 'fixed') {
      setPendingBugIdForBuild(bugId);
      setPendingStatusForBuild(status);
      setSelectedFixedBuild('');
      setModalBuildOptions([]);
      if (workItem) {
        try {
          const buildsRes = await api.getBuildsByProject(workItem.projectId);
          if (buildsRes.success) {
            setModalBuildOptions(buildsRes.data);
            if (buildsRes.data.length > 0) setSelectedFixedBuild(buildsRes.data[0].buildNumber);
          }
        } catch (_) {}
      }
      setShowFixedBuildModal(true);
      return;
    }
    try {
      const res = await api.updateBugStatus(bugId, status, null);
      if (res.success) {
        setBugs(prev => prev.map(b => b.id === bugId ? { ...b, status: res.data.status, fixedAt: res.data.fixedAt, closedAt: res.data.closedAt, fixedBuild: res.data.fixedBuild } : b));
        toast.success('Bug status updated!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update bug status');
    }
  };

  // Reassign Bug
  const handleBugReassign = async (bugId: number, val: string) => {
    const assignedId = val === '' ? null : Number(val);
    try {
      const res = await api.reassignBug(bugId, assignedId);
      if (res.success) {
        setBugs(bugs.map(b => b.id === bugId ? { ...b, assignedTo: res.data.assignedTo } : b));
        toast.success('Bug assignee updated!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to reassign bug');
    }
  };

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '60vh',
        gap: '12px',
        color: 'var(--text-muted)'
      }}>
        <Loader2 className="animate-spin" size={24} />
        <span>Loading item details...</span>
      </div>
    );
  }

  if (error || !workItem) {
    return (
      <div className="glass-panel" style={{
        padding: '30px',
        color: 'var(--danger)',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        border: '1px solid rgba(250, 50, 50, 0.2)'
      }}>
        <AlertCircle size={24} />
        <div>
          <h3>Error loading Work Item</h3>
          <p>{error || 'No details returned.'}</p>
          <button className="btn btn-secondary" onClick={() => navigate('/')} style={{ marginTop: '12px' }}>
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Back link */}
      <div style={{ marginBottom: '20px' }}>
        <button 
          className="btn btn-secondary" 
          onClick={() => navigate(-1)}
          style={{ padding: '8px 16px' }}
        >
          ← Go Back
        </button>
      </div>

      {/* Main Work Item Info Panel */}
      <div className="glass-panel" style={{ padding: '30px', marginBottom: '30px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '20px' }}>
          
          {/* Main Info */}
          <div style={{ flex: 1, minWidth: 'min(300px, 100%)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px', flexWrap: 'wrap' }}>
              <span className="badge badge-testing" style={{ fontSize: '0.8rem' }}>{workItem.workNumber}</span>
              <span className={`badge badge-${workItem.priority}`}>{workItem.priority}</span>
              {workItem.productName ? (
                <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Product: <strong>{workItem.productName}</strong></span>
              ) : (
                <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Project: <strong>{workItem.projectName}</strong></span>
              )}
              {workItem.moduleName && <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>| Module: <strong>{workItem.moduleName}</strong></span>}
              {workItem.clientName && <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>| Client: <strong>{workItem.clientName}</strong></span>}
              {workItem.clientModuleName && <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>| Client Module: <strong>{workItem.clientModuleName}</strong></span>}
              {workItem.team && <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>| Team: <strong style={{ color: '#818cf8' }}>{workItem.team}</strong></span>}
              {workItem.labels && <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>| Label: <strong style={{ color: '#f472b6', textTransform: 'capitalize' }}>{workItem.labels}</strong></span>}
            </div>
            
            {editingTitle ? (
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  className="form-input"
                  value={titleInput}
                  autoFocus
                  disabled={updatingTitle}
                  onChange={(e) => setTitleInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleTitleUpdate();
                    if (e.key === 'Escape') setEditingTitle(false);
                  }}
                  style={{ flex: 1, minWidth: '260px', fontSize: '1.4rem', fontWeight: 700, padding: '8px 12px' }}
                />
                <button className="btn btn-primary" onClick={handleTitleUpdate} disabled={updatingTitle} style={{ padding: '10px 14px' }}>
                  <Check size={16} />
                </button>
                <button className="btn btn-secondary" onClick={() => setEditingTitle(false)} disabled={updatingTitle} style={{ padding: '10px 14px' }}>
                  <X size={16} />
                </button>
              </div>
            ) : (
              <h1
                style={{ fontSize: '2.2rem', fontWeight: 800, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '12px', cursor: isLocked ? 'default' : 'pointer' }}
                onClick={() => { if (isLocked) return; setTitleInput(workItem.title); setEditingTitle(true); }}
                title={isLocked ? undefined : 'Click to edit title'}
              >
                {workItem.title}
                {!isLocked && <Pencil size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
              </h1>
            )}
            {/* Description Section */}
            <div style={{ marginBottom: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Description
                </span>
                {!isLocked && !editingDesc && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => { setDescInput(workItem.description || ''); setEditingDesc(true); }}
                    style={{ padding: '4px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '5px' }}
                    title="Edit Description"
                  >
                    <Pencil size={13} /> {workItem.description ? 'Edit Description' : 'Add Description'}
                  </button>
                )}
              </div>

              {editingDesc ? (
                <div style={{ background: '#FFFFFF', border: '1px solid var(--border-soft)', borderRadius: '8px', padding: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                  <textarea
                    className="form-textarea"
                    rows={5}
                    value={descInput}
                    disabled={updatingDesc}
                    onChange={(e) => setDescInput(e.target.value)}
                    placeholder="Enter ticket description, steps to reproduce, or specifications..."
                    style={{ width: '100%', fontSize: '0.95rem', lineHeight: 1.6, padding: '10px 12px', resize: 'vertical' }}
                    autoFocus
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setEditingDesc(false)}
                      disabled={updatingDesc}
                      style={{ padding: '6px 14px', fontSize: '0.85rem' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleDescriptionUpdate}
                      disabled={updatingDesc}
                      style={{ padding: '6px 16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      {updatingDesc ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                      Save Description
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => { if (!isLocked) { setDescInput(workItem.description || ''); setEditingDesc(true); } }}
                  style={{
                    color: workItem.description ? 'var(--text-primary)' : 'var(--text-muted)',
                    fontSize: '1rem',
                    lineHeight: 1.6,
                    whiteSpace: 'pre-wrap',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    background: workItem.description ? 'rgba(0,0,0,0.015)' : 'rgba(0,0,0,0.02)',
                    border: '1px dashed ' + (workItem.description ? 'transparent' : 'var(--border-soft)'),
                    cursor: isLocked ? 'default' : 'pointer',
                    transition: 'border-color 0.2s, background-color 0.2s',
                  }}
                  onMouseEnter={(e) => { if (!isLocked) e.currentTarget.style.borderColor = 'var(--primary)'; }}
                  onMouseLeave={(e) => { if (!isLocked) e.currentTarget.style.borderColor = workItem.description ? 'transparent' : 'var(--border-soft)'; }}
                  title={isLocked ? undefined : 'Click to edit description'}
                >
                  {workItem.description ? (
                    workItem.description
                  ) : (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                      <Plus size={15} /> Click here to add a description for this ticket...
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Attachments Section */}
            <div style={{ marginBottom: '24px', background: '#F8FAFC', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-soft)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Paperclip size={14} /> Attachments
                  {workItem.attachmentUrls && (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                      ({workItem.attachmentUrls.split(',').filter(Boolean).length})
                    </span>
                  )}
                </span>
                {!isLocked && (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      style={{ display: 'none' }}
                      onChange={handleFileUpload}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingAttachment}
                      style={{ padding: '6px 12px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px', background: '#FFFFFF' }}
                    >
                      {uploadingAttachment ? (
                        <>
                          <Loader2 size={14} className="animate-spin" /> Uploading...
                        </>
                      ) : (
                        <>
                          <Plus size={14} /> Attach Documents
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {(!workItem.attachmentUrls || workItem.attachmentUrls.split(',').filter(Boolean).length === 0) ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem', fontStyle: 'italic', padding: '6px 0' }}>
                  No documents attached yet. Click "Attach Documents" to upload files, documents, or logs.
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  {workItem.attachmentUrls.split(',').filter(Boolean).map((url, idx) => {
                    const fileName = getAttachmentDisplayName(url);
                    const isImg = /\.(png|jpe?g|gif|webp|svg)$/i.test(fileName);
                    const fileHref = encodeURI(url.startsWith("http") ? url : `${API_BASE_URL}${url}`);
                    return (
                      <div
                        key={idx}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          background: '#FFFFFF',
                          border: '1px solid var(--border-soft)',
                          borderRadius: '6px',
                          padding: '6px 10px',
                          fontSize: '0.82rem',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                          maxWidth: '280px'
                        }}
                      >
                        <a
                          href={fileHref}
                          download={fileName}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            color: 'var(--primary)',
                            textDecoration: 'none',
                            fontWeight: 600,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                          title={fileName}
                        >
                          {isImg ? <FileImage size={15} style={{ flexShrink: 0 }} /> : <Paperclip size={15} style={{ flexShrink: 0 }} />}
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{fileName}</span>
                        </a>
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAttachment(url)}
                            disabled={deletingAttachment}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--danger)',
                              cursor: 'pointer',
                              padding: '2px',
                              display: 'flex',
                              alignItems: 'center',
                              opacity: 0.7,
                              transition: 'opacity 0.2s',
                              flexShrink: 0
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                            onMouseLeave={(e) => e.currentTarget.style.opacity = '0.7'}
                            title="Remove attachment"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', borderTop: '1px solid var(--border-soft)', paddingTop: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                <User size={16} />
                <span>Created By: <strong>{workItem.createdBy}</strong></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                <Calendar size={16} />
                <span>Created: <strong>{new Date(workItem.createdAt).toLocaleDateString()}</strong></span>
              </div>
            </div>
          </div>

          {/* Action Pane */}
          <div style={{
            flex: '1 1 260px',
            maxWidth: '280px',
            width: '100%',
            background: 'var(--bg-app)',
            padding: '24px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-soft)',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}>
            {/* Status Update */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Work Status</label>
              <div style={{ position: 'relative' }}>
                <select 
                  className="form-select" 
                  value={normalizeWorkItemStatus(workItem.status)} 
                  onChange={handleStatusChange}
                  disabled={updatingStatus || isLocked}
                  style={{ paddingRight: '30px' }}
                >
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In-progress</option>
                  <option value="completed">Completed</option>
                  <option value="testing_in_progress">Testing-in-progress</option>
                  <option value="bugs">Bugs</option>
                  <option value="open">Open</option>
                  <option value="fixed">Fixed</option>
                  <option value="reopen">Re-open</option>
                  <option value="testing_completed">Testing completed</option>
                  <option value="released">Released</option>
                  <option value="future_release">Moved to future release</option>
                </select>
                {updatingStatus && (
                  <Loader2 size={16} className="animate-spin" style={{ position: 'absolute', right: '10px', top: '14px', color: 'var(--primary)' }} />
                )}
              </div>
            </div>

            {/* Assigned To */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Assign To</label>
              <div style={{ position: 'relative' }}>
                <select 
                  className="form-select" 
                  value={isMarketingTeam(workItem) ? TEAM_MARKETING_VALUE : (workItem.assignedToUserId ?? (workItem.assignedTo ? employees.find(e => e.name === workItem.assignedTo)?.id || '' : ''))} 
                  onChange={handleAssigneeChange}
                  disabled={updatingAssignee || isLocked}
                >
                  <option value={TEAM_MARKETING_VALUE}>{TEAM_MARKETING_NAME}</option>
                  <option value="">-- Unassigned --</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
                {updatingAssignee && (
                  <Loader2 size={16} className="animate-spin" style={{ position: 'absolute', right: '10px', top: '14px', color: 'var(--primary)' }} />
                )}
              </div>
            </div>

            {/* Due Date */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Due Date</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="date"
                  className="form-input"
                  value={dueDateInput}
                  onChange={(e) => setDueDateInput(e.target.value)}
                  disabled={updatingDueDate || isLocked}
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleDueDateUpdate}
                  disabled={updatingDueDate || isLocked}
                  style={{ padding: '10px 14px', fontSize: '0.85rem' }}
                >
                  Save
                </button>
              </div>
            </div>

            {/* Labels */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="wi-labels">Labels</label>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <LabelCheckboxes value={labelsInput} onChange={setLabelsInput} disabled={updatingLabels || isLocked} />
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleLabelsUpdate}
                  disabled={updatingLabels || isLocked || labelsInput.trim() === (workItem.labels ?? "").trim()}
                  style={{ padding: "10px 14px", fontSize: "0.85rem" }}
                >
                  Save
                </button>
              </div>
            </div>

            {/* Team */}
            {workItem.team && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Team</label>
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: 'rgba(99, 102, 241, 0.1)',
                  color: '#818cf8',
                  border: '1px solid rgba(99, 102, 241, 0.2)',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  width: '100%',
                  justifyContent: 'center'
                }}>
                  {workItem.team}
                </div>
              </div>
            )}
            {/* Lock & Complete (employee only, when not already locked) */}
            {!isPM && (
              <div style={{ borderTop: '1px solid var(--border-soft)', paddingTop: '16px', marginTop: '8px' }}>
                {workItem.developerBillLock ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '6px', color: 'var(--success)', fontSize: '0.85rem', fontWeight: 600 }}>
                    <span>🔒 Locked for Billing</span>
                  </div>
                ) : (
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', padding: '10px', background: 'rgba(139, 122, 208, 0.05)', border: '1px solid var(--border-soft)', borderRadius: '6px', transition: 'var(--transition)' }}>
                    <input
                      type="checkbox"
                      checked={false}
                      onChange={handleDeveloperBillLock}
                      style={{ accentColor: 'var(--primary)', width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Lock & Complete Task</span>
                  </label>
                )}
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Tabs list */}
      <div className="tabs-container">
        <button 
          className={`tab-btn ${activeTab === 'comments' ? 'active' : ''}`}
          onClick={() => setActiveTab('comments')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MessageSquare size={16} />
            <span>Comments & Discussions ({comments.length})</span>
          </div>
        </button>
        <button 
          className={`tab-btn ${activeTab === 'bugs' ? 'active' : ''}`}
          onClick={() => setActiveTab('bugs')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Bug size={16} />
            <span>Reported Bugs ({bugs.length})</span>
          </div>
        </button>
        <button 
          className={`tab-btn ${activeTab === 'activity' ? 'active' : ''}`}
          onClick={() => setActiveTab('activity')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Clock size={16} />
            <span>Activity Log ({activityLog.length})</span>
          </div>
        </button>
      </div>

      {/* TAB 1: COMMENTS */}
      {activeTab === 'comments' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '30px' }}>
          {/* Post Comment Form */}
          <div className="glass-panel" style={{ padding: '24px' }}>
            <form onSubmit={handleAddComment}>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="Ask a question or provide progress updates..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                {/* PM Internal Comments Toggle */}
                {isPM ? (
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                    <input 
                      type="checkbox" 
                      checked={isInternalComment} 
                      onChange={(e) => setIsInternalComment(e.target.checked)}
                      style={{
                        accentColor: 'var(--secondary)',
                        width: '16px',
                        height: '16px'
                      }}
                    />
                    <span style={{ color: 'var(--secondary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Lock size={14} /> Internal Discussion (PM Only)
                    </span>
                  </label>
                ) : <div />}

                <button type="submit" className="btn btn-primary" disabled={submittingComment}>
                  <Send size={16} />
                  {submittingComment ? 'Sending...' : 'Post Comment'}
                </button>
              </div>
            </form>
          </div>

          {/* Comments List */}
          <div className="comments-list">
            {comments.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px' }}>
                No comments posted yet.
              </p>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className={`comment-card ${comment.isInternal ? 'internal' : ''}`}>
                  <div className="comment-meta">
                    <span className="comment-user">
                      {comment.postedBy} 
                      {comment.isInternal && (
                        <span className="badge badge-bug_found" style={{ marginLeft: '10px', fontSize: '0.65rem', verticalAlign: 'middle' }}>
                          Internal
                        </span>
                      )}
                    </span>
                    <span>{new Date(comment.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="comment-text">{comment.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BUGS */}
      {activeTab === 'bugs' && (
        <div>
          {/* Action Row */}
          {!isPM && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px' }}>
              <button className="btn btn-danger" onClick={() => setShowRaiseBug(true)}>
                <Plus size={18} />
                Report a Bug
              </button>
            </div>
          )}

          {/* Bugs List */}
          {bugs.length === 0 ? (
            <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <CheckCircle2 size={36} style={{ color: 'var(--success)', marginBottom: '12px' }} />
              <p>Hurray! No bugs logged for this task.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {bugs.map((bug) => (
                <div key={bug.id} className="glass-panel" style={{ padding: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '15px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                        <span className="badge badge-bug_found" style={{ fontWeight: 700 }}>{bug.bugNumber}</span>
                        <span className={`badge badge-${bug.status}`}>{bug.status}</span>
                      </div>
                      <h4 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '8px' }}>{bug.title}</h4>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginBottom: '12px' }}>{bug.description}</p>
                      
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                        <span>Reported by: <strong>{bug.raisedBy}</strong></span>
                        <span>Date: <strong>{new Date(bug.createdAt).toLocaleDateString()}</strong></span>
                        {bug.fixedAt && <span style={{ color: 'var(--success)' }}>Fixed at: <strong>{new Date(bug.fixedAt).toLocaleDateString()}</strong></span>}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
                        {bug.raisedBuild && <span>Raised Build: <strong style={{ color: 'var(--primary)' }}>{bug.raisedBuild}</strong></span>}
                        {bug.fixedBuild && <span>Fixed Build: <strong style={{ color: 'var(--success)' }}>{bug.fixedBuild}</strong></span>}
                      </div>
                    </div>

                    {/* Screenshot thumbnail */}
                    {bug.screenshotUrl && (
                      <div 
                        style={{ position: 'relative', cursor: 'pointer' }}
                        onClick={() => {
                          const url = bug.screenshotUrl!.startsWith('http') ? bug.screenshotUrl! : `${API_BASE_URL}${bug.screenshotUrl}`;
                          setActiveScreenshotUrl(url);
                        }}
                      >
                        <img 
                          src={bug.screenshotUrl.startsWith('http') ? bug.screenshotUrl : `${API_BASE_URL}${bug.screenshotUrl}`} 
                          alt="Bug screenshot" 
                          style={{
                            width: '120px',
                            height: '80px',
                            objectFit: 'cover',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-soft)'
                          }}
                        />
                        <div style={{
                          position: 'absolute',
                          top: 0, left: 0, right: 0, bottom: 0,
                          background: 'rgba(0,0,0,0.4)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: 'var(--radius-sm)',
                          opacity: 0,
                          transition: 'opacity 0.2s'
                        }}
                        className="hover-overlay"
                        onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                        onMouseLeave={(e) => e.currentTarget.style.opacity = '0'}
                        >
                          <Eye size={18} />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions for Employees or PMs on this Bug */}
                  <div style={{
                    marginTop: '20px',
                    paddingTop: '16px',
                    borderTop: '1px solid var(--border-soft)',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '15px',
                    flexWrap: 'wrap'
                  }}>
                    {/* Reassign Bug */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Assigned to:</label>
                      {isPM ? (
                        <select
                          className="form-select"
                          style={{ padding: '6px 12px', fontSize: '0.85rem', width: '160px' }}
                          value={bug.assignedTo ? employees.find(e => e.name === bug.assignedTo)?.id || '' : ''}
                          onChange={(e) => handleBugReassign(bug.id, e.target.value)}
                        >
                          <option value="">-- Unassigned --</option>
                          {employees.map(emp => (
                            <option key={emp.id} value={emp.id}>{emp.name}</option>
                          ))}
                        </select>
                      ) : (
                        <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{bug.assignedTo || 'Unassigned'}</span>
                      )}
                    </div>

                    {/* Change Bug Status (Only available to Employee / PM) */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Status:</label>
                      <select
                        className="form-select"
                        style={{ padding: '6px 12px', fontSize: '0.85rem', width: '140px' }}
                        value={bug.status}
                        onChange={(e) => handleBugStatusChange(bug.id, e.target.value)}
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="fixed">Fixed</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ACTIVITY LOG */}
      {activeTab === 'activity' && (
        <div>
          {/* Reassign button for PM */}
          {isPM && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px' }}>
              <button
                className="btn btn-primary"
                onClick={() => { setReassignUserId(workItem && isMarketingTeam(workItem) ? TEAM_MARKETING_VALUE : (workItem?.assignedToUserId || '')); setShowReassignModal(true); }}
              >
                <User size={16} /> Reassign Task
              </button>
            </div>
          )}

          {/* Timeline */}
          <div className="glass-panel" style={{ padding: '24px' }}>
            {activityLog.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px' }}>No activity recorded yet.</p>
            ) : (
              <div style={{ position: 'relative', paddingLeft: '32px' }}>
                {/* Vertical line */}
                <div style={{ position: 'absolute', left: '11px', top: 0, bottom: 0, width: '2px', background: 'rgba(99,102,241,0.2)', borderRadius: '2px' }} />

                {activityLog.map((log, idx) => {
                  const actionMeta: Record<string, { icon: string; color: string; label: string }> = {
                    Created:       { icon: '✨', color: '#818cf8', label: 'Created' },
                    Assigned:      { icon: '👤', color: '#34d399', label: 'Assigned to' },
                    Reassigned:    { icon: '🔄', color: '#fb923c', label: 'Reassigned' },
                    StatusChanged: { icon: '🔀', color: '#60a5fa', label: 'Status changed' },
                  };
                  const meta = actionMeta[log.action] || { icon: '📝', color: '#a78bfa', label: log.action };
                  const ts = new Date(log.timestamp);
                  const timeStr = ts.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

                  let description = '';
                  if (log.action === 'Created') {
                    description = log.toUser ? `Created and assigned to ${log.toUser}` : 'Created (unassigned)';
                  } else if (log.action === 'Assigned') {
                    description = `Assigned to ${log.toUser || '—'}`;
                  } else if (log.action === 'Reassigned') {
                    description = `Reassigned from ${log.fromUser || '—'} → ${log.toUser || '—'}`;
                  } else if (log.action === 'StatusChanged') {
                    const statusLabel = (s?: string | null) => s ? s.replace(/_/g, ' ').toUpperCase() : '—';
                    description = `${statusLabel(log.fromStatus)} → ${statusLabel(log.toStatus)}`;
                  } else {
                    description = log.note || log.action;
                  }

                  return (
                    <div key={log.id} style={{ display: 'flex', gap: '12px', marginBottom: idx < activityLog.length - 1 ? '24px' : '0', position: 'relative' }}>
                      {/* Dot */}
                      <div style={{ position: 'absolute', left: '-27px', top: '2px', width: '22px', height: '22px', borderRadius: '50%', background: `${meta.color}22`, border: `2px solid ${meta.color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', flexShrink: 0 }}>
                        {meta.icon}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, color: meta.color, fontSize: '0.85rem' }}>{meta.label}</span>
                          <span style={{ color: 'var(--text-primary)', fontSize: '0.88rem' }}>{description}</span>
                        </div>
                        <div style={{ marginTop: '4px', fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <span>By <strong style={{ color: 'var(--text-secondary)' }}>{log.byUser}</strong></span>
                          <span>•</span>
                          <span>{timeStr}</span>
                        </div>
                        {log.note && (
                          <div style={{ marginTop: '6px', fontSize: '0.82rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>{log.note}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Reassign Modal */}
          {showReassignModal && (
            <div className="modal-overlay" onClick={() => setShowReassignModal(false)}>
              <div className="modal-content" style={{ maxWidth: '400px' }} onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Reassign Task</h3>
                  <button className="modal-close" onClick={() => setShowReassignModal(false)}><X size={20} /></button>
                </div>
                <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div className="form-group">
                    <label>Assign To</label>
                    <select
                      className="form-select"
                      value={reassignUserId}
                      onChange={e => setReassignUserId(e.target.value === '' ? '' : e.target.value === TEAM_MARKETING_VALUE ? TEAM_MARKETING_VALUE : Number(e.target.value))}
                    >
                      <option value={TEAM_MARKETING_VALUE}>{TEAM_MARKETING_NAME}</option>
                      <option value="">-- Unassigned --</option>
                      {employees.map(emp => (
                        <option key={emp.id} value={emp.id}>{emp.name} ({emp.email})</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                    <button className="btn btn-secondary" onClick={() => setShowReassignModal(false)}>Cancel</button>
                    <button
                      className="btn btn-primary"
                      disabled={updatingAssignee}
                      onClick={async () => {
                        if (!workItem) return;
                        setUpdatingAssignee(true);
                        try {
                          const assignedId = reassignUserId === '' ? null : reassignUserId === TEAM_MARKETING_VALUE ? TEAM_MARKETING_VALUE : Number(reassignUserId);
                          const res = await api.reassignWorkItem(workItem.id, assignedId);
                          if (res.success) {
                            setWorkItem(res.data);
                            toast.success(assignedId === null ? 'Task unassigned successfully!' : 'Task reassigned successfully!');
                            setShowReassignModal(false);
                            // Refresh activity log
                            const actRes = await api.getWorkItemActivity(workItem.id);
                            if (actRes.success) setActivityLog(actRes.data);
                          } else {
                            toast.error(res.message || 'Reassign failed');
                          }
                        } catch (err: any) {
                          toast.error(err.message || 'Reassign failed');
                        } finally {
                          setUpdatingAssignee(false);
                        }
                      }}
                    >
                      <User size={16} /> Save Assignment
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* LIGHTBOX MODAL */}
      {activeScreenshotUrl && (
        <div className="modal-overlay" onClick={() => setActiveScreenshotUrl(null)}>
          <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }} onClick={(e) => e.stopPropagation()}>
            <button 
              onClick={() => setActiveScreenshotUrl(null)} 
              style={{
                position: 'absolute',
                top: '-40px',
                right: '0',
                background: 'none',
                border: 'none',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '1rem',
                fontWeight: 600
              }}
            >
              <X size={20} /> Close
            </button>
            <img 
              src={activeScreenshotUrl} 
              alt="Screenshot Preview Large" 
              style={{
                maxWidth: '100%',
                maxHeight: '80vh',
                borderRadius: 'var(--radius-md)',
                boxShadow: '0 10px 40px rgba(0,0,0,0.8)',
                border: '1px solid var(--border-soft)'
              }}
            />
          </div>
        </div>
      )}

      {/* RAISE BUG MODAL */}
      {showRaiseBug && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel">
            <button className="modal-close" onClick={() => { setShowRaiseBug(false); setBugTitleError(''); }}>
              <X size={24} />
            </button>
            
            <h2 style={{ marginBottom: '24px', fontWeight: 800 }} className="gradient-text">Log a Bug</h2>
            
            <form onSubmit={handleRaiseBug} noValidate>
              <div className="form-group">
                <label htmlFor="bugTitle">Bug Title <span style={{ color: 'var(--danger)' }}>*</span></label>
                <input
                  id="bugTitle"
                  type="text"
                  className="form-input"
                  placeholder="e.g. App crashes when resizing"
                  value={bugTitle}
                  onChange={(e) => {
                    setBugTitle(e.target.value);
                    if (e.target.value.trim()) setBugTitleError('');
                  }}
                  style={bugTitleError ? { borderColor: 'var(--danger)', boxShadow: '0 0 0 2px rgba(239, 68, 68, 0.2)' } : {}}
                />
                {bugTitleError && (
                  <div style={{
                    color: 'var(--danger)',
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    marginTop: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    animation: 'fadeIn 0.2s ease'
                  }}>
                    <span style={{ fontSize: '0.9rem', lineHeight: 0 }}>♦</span>
                    <span>{bugTitleError}</span>
                  </div>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="bugDesc">Steps to Reproduce</label>
                <textarea
                  id="bugDesc"
                  className="form-textarea"
                  rows={3}
                  placeholder="Describe step-by-step how to trigger..."
                  value={bugDesc}
                  onChange={(e) => setBugDesc(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="bugAssign">Assign To</label>
                <select
                  id="bugAssign"
                  className="form-select"
                  value={bugAssignedId}
                  onChange={(e) => setBugAssignedId(e.target.value === '' ? '' : Number(e.target.value))}
                >
                  <option value="">-- Unassigned --</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="bugRaisedBuild">Raised Build Number</label>
                <select
                  id="bugRaisedBuild"
                  className="form-select"
                  value={bugRaisedBuild}
                  onChange={(e) => setBugRaisedBuild(e.target.value)}
                >
                  <option value="">-- Choose Build Number --</option>
                  {projectBuilds.map((b) => (
                    <option key={b.id} value={b.buildNumber}>
                      {b.buildNumber}
                    </option>
                  ))}
                </select>
              </div>

              {/* Screenshot Selector */}
              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label>Screenshot Upload</label>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleScreenshotChange}
                  accept="image/*"
                  style={{ display: 'none' }}
                />
                
                <div 
                  className="file-upload-btn" 
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FileImage size={32} style={{ margin: '0 auto 10px auto', display: 'block', color: 'var(--primary)' }} />
                  {bugScreenshot ? (
                    <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{bugScreenshot.name}</span>
                  ) : (
                    <span>Click here to select an image file</span>
                  )}
                </div>

                {bugScreenshotPreview && (
                  <div style={{ textAlign: 'center', marginTop: '10px' }}>
                    <img 
                      src={bugScreenshotPreview} 
                      alt="Upload Preview" 
                      className="screenshot-preview"
                    />
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary" onClick={() => { setShowRaiseBug(false); setBugTitleError(''); }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger" disabled={submittingBug}>
                  {submittingBug ? 'Submitting...' : 'Log Bug'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fixed Build Modal */}
      {showFixedBuildModal && createPortal(
        <div className="modal-overlay" onClick={handleCancelFixedBuild}>
          <div className="modal-content glass-panel" style={{ maxWidth: '400px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Select Fixed Build</h3>
              <button className="modal-close" onClick={handleCancelFixedBuild}><X size={20} /></button>
            </div>
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label>Fixed Build Number</label>
                <select
                  className="form-select"
                  value={selectedFixedBuild}
                  onChange={e => setSelectedFixedBuild(e.target.value)}
                >
                  <option value="">-- Select Build Number --</option>
                  {modalBuildOptions.map(b => (
                    <option key={b.buildNumber} value={b.buildNumber}>{b.buildNumber}</option>
                  ))}
                </select>
              </div>
              
              <div className="form-group">
                <label>Or enter custom Build Number</label>
                <input 
                  type="text"
                  className="form-input"
                  placeholder="e.g. Build 1.0.1"
                  value={selectedFixedBuild}
                  onChange={e => setSelectedFixedBuild(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button className="btn btn-secondary" onClick={handleCancelFixedBuild}>Cancel</button>
                <button
                  className="btn btn-primary"
                  onClick={handleConfirmFixedBuild}
                >
                  Submit
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Custom Confirm Modal */}
      {customConfirm && createPortal(
        <div className="modal-overlay" style={{ zIndex: 1100 }}>
          <div 
            className="modal-content glass-panel" 
            style={{ 
              maxWidth: '450px', 
              padding: '24px', 
              borderRadius: '16px',
              border: '1px solid var(--border-soft)',
              background: '#FFFFFF'
            }}
          >
            <div style={{ display: 'flex', gap: '16px', marginBottom: '20px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: customConfirm.isDanger ? 'rgba(239, 68, 68, 0.1)' : 'rgba(139, 92, 246, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <AlertCircle size={22} style={{ color: customConfirm.isDanger ? '#ef4444' : '#8b5cf6' }} />
              </div>
              <div>
                <h3 style={{ margin: '0 0 8px 0', fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {customConfirm.title}
                </h3>
                <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {customConfirm.message}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', flexWrap: 'wrap' }}>
              <button
                className="btn btn-secondary"
                onClick={() => setCustomConfirm(null)}
                style={{ padding: '8px 16px', fontSize: '0.85rem' }}
              >
                Cancel
              </button>
              <button 
                className={`btn ${customConfirm.isDanger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => {
                  setCustomConfirm(null);
                  customConfirm.onConfirm();
                }}
                style={{ padding: '8px 20px', fontSize: '0.85rem' }}
              >
                {customConfirm.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
