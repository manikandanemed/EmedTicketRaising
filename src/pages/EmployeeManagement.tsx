import React, { useEffect, useState } from 'react';
import { api, API_BASE_URL, EmployeeFullDto } from '../services/api';
import { toast } from '../services/toast';
import { roleDisplay } from '../services/roles';
import { fmtDMY } from '../utils/date';
import {
  Users, Mail, Phone, Calendar, UserX, KeyRound,
  Loader2, Search, Shield, Pencil, UserPlus, UserCheck
} from 'lucide-react';
import './employeeManagement.css';

type RoleKey = 'all' | 'Employee' | 'ProductManager' | 'Marketing' | 'Both';

const ROLE_FILTERS: { key: RoleKey; label: string }[] = [
  { key: 'all', label: 'All roles' },
  { key: 'Employee', label: 'Dev & Testing' },
  { key: 'ProductManager', label: 'Product Manager' },
  { key: 'Marketing', label: 'Marketing' },
  { key: 'Both', label: 'Both roles' },
];

const roleMeta = (t?: string | null) => {
  switch (t) {
    case 'Both':           return { label: 'Both Roles',      color: 'var(--primary)' };
    case 'ProductManager': return { label: 'Product Manager', color: 'var(--primary)' };
    case 'Marketing':      return { label: 'Marketing', color: 'var(--primary)' };
    default:               return { label: 'Dev & Testing', color: 'var(--primary)' };
  }
};

const AVATAR_PALETTE: [string, string][] = [
  ['#6366F1', '#8B5CF6'], ['#0EA5E9', '#6366F1'], ['#10B981', '#0EA5E9'],
  ['#F59E0B', '#EF4444'], ['#EC4899', '#8B5CF6'], ['#14B8A6', '#6366F1'],
];
const avatarColors = (name: string): [string, string] => {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
};

export default function EmployeeManagement() {
  const [employees, setEmployees] = useState<EmployeeFullDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleKey>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [confirmDeactivate, setConfirmDeactivate] = useState<EmployeeFullDto | null>(null);
  const [deactivating, setDeactivating] = useState(false);
  const [resetPasswordUser, setResetPasswordUser] = useState<EmployeeFullDto | null>(null);
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminNewEmail, setAdminNewEmail] = useState('');
  const [resetSaving, setResetSaving] = useState(false);
  const [emailSaving, setEmailSaving] = useState(false);

  // User creation states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createMobile, setCreateMobile] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createRole, setCreateRole] = useState<'Employee' | 'ProductManager' | 'Marketing' | 'Both'>('Employee');
  const [createSaving, setCreateSaving] = useState(false);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setCreateSaving(true);
    try {
      const res = await api.createUser({
        name: createName,
        email: createEmail,
        mobile: createMobile || null,
        password: createPassword,
        userType: createRole
      });
      if (res.success) {
        toast.success(res.message || 'User created successfully!');
        setShowCreateModal(false);
        // Reset states
        setCreateName('');
        setCreateEmail('');
        setCreateMobile('');
        setCreatePassword('');
        setCreateRole('Employee');
        // Reload list
        fetchEmployees();
      } else {
        toast.error(res.message || 'Failed to create user');
      }
    } catch (err: any) {
      toast.error(err.message || 'An error occurred during user creation');
    } finally {
      setCreateSaving(false);
    }
  };

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const res = await api.getAllEmployeesFull();
      if (res.success) setEmployees(res.data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchEmployees(); }, []);

  const handleDeactivate = async () => {
    if (!confirmDeactivate) return;
    setDeactivating(true);
    try {
      const res = await api.deactivateEmployee(confirmDeactivate.id);
      if (res.success) {
        setEmployees(prev => prev.map(e => e.id === confirmDeactivate.id ? { ...e, isActive: false } : e));
        setConfirmDeactivate(null);
        toast.success('Employee deactivated successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to deactivate employee');
    } finally {
      setDeactivating(false);
    }
  };

  const handleAdminResetPassword = async () => {
    if (!resetPasswordUser || adminNewPassword.length < 6) return;
    setResetSaving(true);
    try {
      const res = await api.adminResetPassword(resetPasswordUser.id, adminNewPassword);
      if (res.success) {
        toast.success(`Password for ${resetPasswordUser.name} has been reset successfully!`);
        setAdminNewPassword('');
      } else {
        toast.error(res.message || 'Failed to reset password');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error resetting password');
    } finally {
      setResetSaving(false);
    }
  };

  const handleAdminUpdateEmail = async () => {
    if (!resetPasswordUser || !adminNewEmail.includes('@')) return;
    setEmailSaving(true);
    try {
      const res = await api.adminUpdateEmail(resetPasswordUser.id, adminNewEmail);
      if (res.success) {
        toast.success(`Email for ${resetPasswordUser.name} updated successfully!`);
        setEmployees(prev => prev.map(e => e.id === resetPasswordUser.id ? { ...e, email: adminNewEmail.trim().toLowerCase() } : e));
        setAdminNewEmail('');
      } else {
        toast.error(res.message || 'Failed to update email');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error updating email');
    } finally {
      setEmailSaving(false);
    }
  };

  const active   = employees.filter(e => e.isActive);
  const inactive = employees.filter(e => !e.isActive);

  const filtered = employees.filter(e => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = e.name.toLowerCase().includes(q) || e.email.toLowerCase().includes(q);
    const matchesRole = roleFilter === 'all' || e.userType === roleFilter
      || (e.userType === 'Both' && (roleFilter === 'Employee' || roleFilter === 'ProductManager'));
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'active' ? e.isActive : !e.isActive);
    return matchesSearch && matchesRole && matchesStatus;
  });

  const getInitials = (name: string) =>
    name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  if (loading) {
    return (
      <div className="loading-center">
        <Loader2 className="spinner" size={28} color="var(--primary)" />
        <span>Loading employees...</span>
      </div>
    );
  }

  return (
    <div className="page-enter emp-page">
      {/* Header */}
      <div className="emp-header">
        <div>
          <h1>Employee Management</h1>
          <p>Manage team members, access and credentials</p>
        </div>
      <div className="emp-kpis">
        {([
          { key: 'all',      label: 'Total Employees', value: employees.length, color: 'var(--primary)', Icon: Users },
          { key: 'active',   label: 'Active',          value: active.length,    color: 'var(--primary)', Icon: UserCheck },
          { key: 'inactive', label: 'Deactivated',     value: inactive.length,  color: 'var(--primary)',  Icon: UserX },
        ] as const).map(k => (
          <button
            key={k.key}
            type="button"
            className={`emp-kpi ${statusFilter === k.key ? 'is-selected' : ''}`}
            style={{ ['--kpi-color' as any]: k.color }}
            onClick={() => setStatusFilter(k.key)}
          >
            <div className="emp-kpi-icon"><k.Icon size={22} /></div>
            <div>
              <div className="emp-kpi-value">{k.value}</div>
              <div className="emp-kpi-label">{k.label}</div>
            </div>
          </button>
        ))}
      </div>
        <button className="btn btn-primary emp-create-btn" onClick={() => setShowCreateModal(true)}>
          <UserPlus size={18} />
          Create User
        </button>
      </div>

      {/* Toolbar */}
      <div className="emp-toolbar">
        <div className="emp-search">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="emp-chips">
          {ROLE_FILTERS.map(r => (
            <button
              key={r.key}
              type="button"
              className={`emp-chip ${roleFilter === r.key ? 'is-active' : ''}`}
              onClick={() => setRoleFilter(r.key)}
            >
              {r.label}
            </button>
          ))}
        </div>
        <span className="emp-count">Showing {filtered.length} of {employees.length}</span>
      </div>

      {error && <div className="emp-error">{error}</div>}

      {/* Employee Cards Grid */}
      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Users size={28} /></div>
          <h3>{searchQuery || roleFilter !== 'all' || statusFilter !== 'all' ? 'No employees match your filters.' : 'No employees registered yet.'}</h3>
          <p>Employees will appear here once they register.</p>
        </div>
      ) : (
        <div className="emp-grid">
          {filtered.map((emp, i) => {
            const role = roleMeta(emp.userType);
            return (
              <div
                key={emp.id}
                className={`emp-card ${emp.isActive ? '' : 'is-inactive'}`}
                style={{ ['--role-color' as any]: role.color, animationDelay: `${Math.min(i, 12) * 0.05}s` }}
              >
                <div className="emp-top">
                  <div className="emp-avatar">
                    {emp.profilePicture
                      ? <img src={/^(https?:|data:|blob:)/.test(emp.profilePicture) ? emp.profilePicture : `${API_BASE_URL}${emp.profilePicture}`} alt={emp.name} onError={e => { e.currentTarget.style.display = "none"; }} />
                      : getInitials(emp.name)}
                  </div>
                  <div className="emp-who">
                    <div className="emp-name" title={emp.name}>{emp.name}</div>
                    <div className="emp-email" title={emp.email}>{emp.email}</div>
                  </div>
                  <span className={`emp-status ${emp.isActive ? '' : 'off'}`}>{emp.isActive ? 'Active' : 'Inactive'}</span>
                </div>

                <div className="emp-meta">
                  {emp.userType && <span className="emp-role">{role.label}</span>}
                  <span className="emp-meta-item"><Phone size={12} />{emp.mobile || '—'}</span>
                  <span className="emp-meta-item"><Calendar size={12} />{fmtDMY(new Date(emp.createdAt))}</span>
                </div>

                <div className="emp-footer">
                  <span className="emp-id">#{emp.id}</span>
                  {emp.isActive && (
                    <div className="emp-actions">
                      <button className="emp-btn" onClick={() => setResetPasswordUser(emp)} title="Reset credentials"><KeyRound size={13} /> Reset</button>
                      <button className="emp-btn danger" onClick={() => setConfirmDeactivate(emp)} title="Deactivate"><UserX size={13} /> Remove</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Deactivate Confirm Modal ─────────────── */}
      {confirmDeactivate && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '420px' }}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <div style={{
                width: '64px', height: '64px', borderRadius: '50%',
                background: 'rgba(239,68,68,0.15)', margin: '0 auto 16px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '1px solid rgba(239,68,68,0.3)'
              }}>
                <UserX size={28} color="var(--danger)" />
              </div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '8px', color: 'var(--text-primary)' }}>Remove Employee?</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6 }}>
                <strong style={{ color: 'var(--text-primary)' }}>{confirmDeactivate.name}</strong> will be deactivated and cannot login anymore. Their task history will be preserved.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button className="btn btn-secondary" onClick={() => setConfirmDeactivate(null)} style={{ flex: 1 }} disabled={deactivating}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={handleDeactivate} disabled={deactivating} style={{ flex: 1, gap: '8px' }}>
                {deactivating ? 'Removing...' : <><UserX size={15} /> Remove</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Reset Credentials Modal ─────────────── */}
      {resetPasswordUser && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            {/* Header */}
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <div style={{
                width: '64px', height: '64px', borderRadius: '50%',
                background: 'rgba(14,165,233,0.15)', margin: '0 auto 16px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '1px solid rgba(14,165,233,0.3)'
              }}>
                <KeyRound size={28} color="var(--primary-hover)" />
              </div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '4px', color: 'var(--text-primary)' }}>Reset Credentials</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                Update email or password for <strong style={{ color: 'var(--text-primary)' }}>{resetPasswordUser.name}</strong>
              </p>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                marginTop: '8px', padding: '4px 12px', borderRadius: '999px',
                background: '#F1F5F9', border: '1px solid var(--border-soft)',
                fontSize: '0.78rem', color: 'var(--text-muted)',
                maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
              }}>
                <Mail size={12} /> Current: {resetPasswordUser.email}
              </div>
            </div>

            {/* Email update section */}
            <div style={{
              background: 'rgba(14,165,233,0.06)', borderRadius: '12px',
              border: '1px solid rgba(14,165,233,0.15)', padding: '16px', marginBottom: '16px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Mail size={14} color="var(--primary)" />
                <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--primary)' }}>Update Email</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <input
                  id="adminNewEmail"
                  type="email"
                  className="form-input"
                  placeholder="Enter new email address"
                  value={adminNewEmail}
                  onChange={e => setAdminNewEmail(e.target.value)}
                  style={{ flex: '1 1 200px', minWidth: 0 }}
                />
                <button
                  className="btn btn-primary"
                  onClick={handleAdminUpdateEmail}
                  disabled={emailSaving || !adminNewEmail.includes('@')}
                  style={{ padding: '10px 16px', whiteSpace: 'nowrap', gap: '6px' }}
                >
                  {emailSaving ? <Loader2 size={14} className="spinner" /> : <Pencil size={14} />}
                  {emailSaving ? 'Saving...' : 'Update'}
                </button>
              </div>
            </div>

            {/* Password reset section */}
            <div style={{
              background: 'rgba(139,92,246,0.06)', borderRadius: '12px',
              border: '1px solid rgba(139,92,246,0.15)', padding: '16px', marginBottom: '20px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <KeyRound size={14} color="var(--accent)" />
                <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--accent)' }}>Reset Password</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <input
                  id="adminNewPassword"
                  type="password"
                  className="form-input"
                  placeholder="Min. 6 characters"
                  value={adminNewPassword}
                  onChange={e => setAdminNewPassword(e.target.value)}
                  style={{ flex: '1 1 200px', minWidth: 0 }}
                />
                <button
                  className="btn btn-primary"
                  onClick={handleAdminResetPassword}
                  disabled={resetSaving || adminNewPassword.length < 6}
                  style={{ padding: '10px 16px', whiteSpace: 'nowrap', gap: '6px', background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)' }}
                >
                  {resetSaving ? <Loader2 size={14} className="spinner" /> : <KeyRound size={14} />}
                  {resetSaving ? 'Saving...' : 'Reset'}
                </button>
              </div>
            </div>

            <button
              className="btn btn-secondary"
              onClick={() => { setResetPasswordUser(null); setAdminNewPassword(''); setAdminNewEmail(''); }}
              style={{ width: '100%' }}
              disabled={resetSaving || emailSaving}
            >
              Close
            </button>
          </div>
        </div>
      )}
      {/* ── Create User Modal ─────────────── */}
      {showCreateModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <div style={{
                width: '64px', height: '64px', borderRadius: '50%',
                background: 'rgba(14,165,233,0.15)', margin: '0 auto 16px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '1px solid rgba(14,165,233,0.3)'
              }}>
                <UserPlus size={28} color="var(--primary-hover)" />
              </div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '4px', color: 'var(--text-primary)' }}>Create New User</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                Add a new team member and configure their roles
              </p>
            </div>

            <form onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Full Name */}
              <div className="form-group">
                <label htmlFor="createName">Full Name <span style={{ color: 'var(--danger)' }}>*</span></label>
                <input
                  id="createName"
                  type="text"
                  className="form-input"
                  placeholder="John Doe"
                  value={createName}
                  onChange={e => setCreateName(e.target.value)}
                  required
                />
              </div>

              {/* Email */}
              <div className="form-group">
                <label htmlFor="createEmail">Email Address <span style={{ color: 'var(--danger)' }}>*</span></label>
                <input
                  id="createEmail"
                  type="email"
                  className="form-input"
                  placeholder="john.doe@company.com"
                  value={createEmail}
                  onChange={e => setCreateEmail(e.target.value)}
                  required
                />
              </div>

              {/* Mobile */}
              <div className="form-group">
                <label htmlFor="createMobile">Mobile Number</label>
                <input
                  id="createMobile"
                  type="text"
                  className="form-input"
                  placeholder="9876543210"
                  value={createMobile}
                  onChange={e => setCreateMobile(e.target.value)}
                />
              </div>

              {/* Password */}
              <div className="form-group">
                <label htmlFor="createPassword">Password <span style={{ color: 'var(--danger)' }}>*</span></label>
                <input
                  id="createPassword"
                  type="password"
                  className="form-input"
                  placeholder="Min. 6 characters"
                  value={createPassword}
                  onChange={e => setCreatePassword(e.target.value)}
                  required
                />
              </div>

              {/* Role Dropdown */}
              <div className="form-group">
                <label htmlFor="createRole">Role <span style={{ color: 'var(--danger)' }}>*</span></label>
                <select
                  id="createRole"
                  className="form-input"
                  value={createRole}
                  onChange={e => setCreateRole(e.target.value as 'Employee' | 'ProductManager' | 'Marketing' | 'Both')}
                  style={{ color: 'var(--text-primary)', background: 'var(--bg-card)', cursor: 'pointer' }}
                  required
                >
                  <option value="Employee" style={{ color: '#1E293B' }}>{roleDisplay('Employee')}</option>
                  <option value="ProductManager" style={{ color: '#1E293B' }}>Product Manager</option>
                  <option value="Marketing" style={{ color: '#1E293B' }}>Marketing Team</option>
                  <option value="Both" style={{ color: '#1E293B' }}>Both ({roleDisplay('Employee')} & Product Manager)</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowCreateModal(false);
                    // Reset fields
                    setCreateName('');
                    setCreateEmail('');
                    setCreateMobile('');
                    setCreatePassword('');
                    setCreateRole('Employee');
                  }}
                  style={{ flex: 1 }}
                  disabled={createSaving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flex: 1, gap: '6px' }}
                  disabled={createSaving}
                >
                  {createSaving ? <Loader2 size={14} className="spinner" /> : <UserPlus size={14} />}
                  {createSaving ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
