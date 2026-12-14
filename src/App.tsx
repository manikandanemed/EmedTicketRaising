import { roleDisplay } from './services/roles';
import React,{ createContext, useContext, useState, useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useNavigate, useLocation, useSearchParams, BrowserRouter } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  CheckSquare,
  Bug,
  LogOut,
  User,
  Layers,
  Users,
  FileText,
  CheckCircle,
  AlertCircle,
  Info,
  X,
  Menu,
  Sun,
  Moon
} from 'lucide-react';
import { toast, ToastMessage } from './services/toast';
import { UserSession, API_BASE_URL, api } from './services/api';
import { workspaceEnabled, workspaceNavItems, useProspectNav, WorkspaceNavbarItems, WorkspaceApp, OwnProfile } from './workspace';
import { MarketingApp } from './marketing';
import Brand, { BrandIcon } from './components/Brand';
import { useMarketingNav } from './marketing/nav';

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Projects = lazy(() => import('./pages/Projects'));
const EmployeeDashboard = lazy(() => import('./pages/EmployeeDashboard'));
const MyWorks = lazy(() => import('./pages/MyWorks'));
const WorkItemDetails = lazy(() => import('./pages/WorkItemDetails'));
const EmployeeManagement = lazy(() => import('./pages/EmployeeManagement'));
const BugDetails = lazy(() => import('./pages/BugDetails'));
const MyNotes = lazy(() => import('./pages/MyNotes'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));

// Auth Context
interface AuthContextType {
  user: UserSession | null;
  login: (session: UserSession) => void;
  logout: () => void;
  updateUser: (updatedUser: UserSession) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

// Theme Context
type Theme = 'light' | 'dark';
interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};

// Protected Layout
const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout, updateUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [ownProfileOpen, setOwnProfileOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [marketingViewAvailable, setMarketingViewAvailable] = useState<boolean>(() => !!(window as any).__marketingViewAvailable);
  useEffect(() => {
    setMarketingViewAvailable(!!(window as any).__marketingViewAvailable);
    const on = (e: Event) => setMarketingViewAvailable(!!(e as CustomEvent).detail);
    window.addEventListener('dashboard:marketing-available', on);
    return () => window.removeEventListener('dashboard:marketing-available', on);
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  // Unread assigned-notes badge on "My Notes": on load, every 60 s (like the bell), and after note actions
  const [unreadNotes, setUnreadNotes] = useState(0);
  const loggedIn = !!user;
  useEffect(() => {
    if (!loggedIn) return;
    let alive = true;
    const refresh = async () => {
      try {
        const res = await api.getUnreadNoteCount();
        if (alive && res.success) setUnreadNotes(Number(res.data) || 0);
      } catch { /* keep the last count */ }
    };
    const onChanged = () => { refresh(); };
    const onSeen = () => { if (alive) setUnreadNotes(0); };
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, 60_000);
    window.addEventListener('notes:changed', onChanged);
    window.addEventListener('notes:seen', onSeen);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('notes:changed', onChanged);
      window.removeEventListener('notes:seen', onSeen);
    };
  }, [loggedIn]);

  const prospectNav = useProspectNav(user);
  const marketingNav = useMarketingNav(user);

  if (!user) return null;

  const isPM = user.userType === 'ProductManager';

  const navItems = isPM
    ? [
      { to: '/', icon: <LayoutDashboard size={18} />, label: 'Dashboard', match: (p: string) => p === '/' },
      { to: '/products', icon: <Briefcase size={18} />, label: 'Products', match: (p: string) => p.startsWith('/products') || p.startsWith('/projects') },
      { to: '/employees', icon: <Users size={18} />, label: 'Employees', match: (p: string) => p.startsWith('/employees') },
      { to: '/notes', icon: <FileText size={18} />, label: 'My Notes', match: (p: string) => p.startsWith('/notes') },
      { to: '/reset-password', icon: <User size={18} />, label: 'My Profile', match: (p: string) => p.startsWith('/reset-password') },
    ]
    : [
      { to: '/', icon: <LayoutDashboard size={18} />, label: 'Dashboard', match: (p: string) => p === '/' },
      { to: '/my-works', icon: <CheckSquare size={18} />, label: 'My Works', match: (p: string) => p.startsWith('/my-works') },
      { to: '/notes', icon: <FileText size={18} />, label: 'My Notes', match: (p: string) => p.startsWith('/notes') },
      { to: '/reset-password', icon: <User size={18} />, label: 'My Profile', match: (p: string) => p.startsWith('/reset-password') },
    ];

  // workspace (campaign mails, shared sheets, people): only when VITE_FEATURE_WORKSPACE is 'true'
  // Marketing users only see the lead desk (Lead dashboard, Work queue, Work bench)
  const allNavItems = marketingNav.length
    ? marketingNav
    : workspaceEnabled ? [...navItems, ...(isPM ? [] : workspaceNavItems), ...prospectNav] : navItems; // Product Managers: no Home / Campaign mails

  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="app-container" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Top Navbar */}
      <header className="top-navbar" style={{
        height: '60px',
        flexShrink: 0,
        background: 'var(--primary-dark)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px',
        color: '#fff',
        boxShadow: '0 4px 16px rgba(100, 82, 166, 0.3), 0 1px 3px rgba(0, 0, 0, 0.1)',
        zIndex: 101,
        position: 'relative'
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
          <button
            className="nav-toggle"
            onClick={() => {
              if (window.innerWidth <= 992) {
                setMobileNavOpen(prev => !prev);
              } else {
                setSidebarCollapsed(prev => !prev);
              }
            }}
            aria-label="Toggle navigation menu"
          >
            {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <span style={{ display: 'flex', alignItems: 'center' }}>
            <span className="navbar-brand-full"><Brand onDark iconSize={34} /></span>
            <span className="navbar-brand-short"><BrandIcon size={32} /></span>
          </span>
          {isPM && location.pathname === '/' && marketingViewAvailable && (() => {
            const current = searchParams.get('view') === 'marketing' ? 'marketing' : 'engineering';
            const pick = (v: 'engineering' | 'marketing') => {
              const next = new URLSearchParams(searchParams);
              if (v === 'marketing') next.set('view', 'marketing'); else next.delete('view');
              setSearchParams(next, { replace: true });
            };
            const tab = (v: 'engineering' | 'marketing', label: string) => (
              <button type="button" role="tab" aria-selected={current === v} onClick={() => pick(v)}
                style={{ border: 0, cursor: 'pointer', height: 30, padding: '0 14px', borderRadius: 8, fontWeight: 600, fontSize: '0.82rem',
                  background: current === v ? '#fff' : 'transparent', color: current === v ? 'var(--primary-dark)' : 'rgba(255,255,255,0.85)' }}>
                {label}
              </button>
            );
            return (
              <div role="tablist" aria-label="Dashboard view" style={{ display: 'flex', gap: 2, padding: 3, marginLeft: 12, borderRadius: 11, background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.2)' }}>
                {tab('engineering', 'Engineering')}{tab('marketing', 'Marketing')}
              </div>
            );
          })()}
        </div>

        {/* Right side items */}
        <div className="navbar-right" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {workspaceEnabled && <Suspense fallback={null}><WorkspaceNavbarItems /></Suspense>}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.88rem',
            fontWeight: 600
          }}>
            <button
              type="button"
              onClick={() => (workspaceEnabled ? setOwnProfileOpen(true) : navigate('/reset-password'))}
              title="My profile"
              aria-label="Open my profile"
              style={{
              padding: 0, cursor: 'pointer', border: 'none', overflow: 'hidden',
              width: '28px', height: '28px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #FDE68A 0%, #FBBF24 100%)',
              color: '#1E293B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '0.85rem',
              flexShrink: 0,
              boxShadow: '0 0 0 2px rgba(255,255,255,0.3)'
            }}>
              {user.profilePicture
                ? <img src={`${API_BASE_URL}${user.profilePicture}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : initials[0]}
            </button>
            <span className="navbar-user-name">{user.name}</span>
            {user.roles && user.roles.length > 1 ? (
              <select
                value={user.userType}
                onChange={async (e) => {
                  const targetRole = e.target.value as 'ProductManager' | 'Employee' | 'Marketing';
                  try {
                    const res = await api.switchRole(targetRole);
                    if (res.success) {
                      updateUser(res.data);
                      toast.success(`Switched role to ${roleDisplay(targetRole)}`);
                      navigate('/');
                    } else {
                      toast.error('Failed to switch role');
                    }
                  } catch (err: any) {
                    toast.error(err.message || 'Error switching role');
                  }
                }}
                style={{
                  fontSize: '0.72rem',
                  background: 'rgba(255,255,255,0.2)',
                  color: '#fff',
                  border: '1px solid rgba(255,255,255,0.3)',
                  padding: '2px 8px',
                  borderRadius: '10px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  outline: 'none',
                  WebkitAppearance: 'none',
                  MozAppearance: 'none',
                  appearance: 'none',
                  textAlign: 'center',
                  paddingRight: '16px',
                  position: 'relative',
                  backgroundImage: `url("data:image/svg+xml;utf8,<svg fill='white' height='12' viewBox='0 0 24 24' width='12' xmlns='http://www.w3.org/2000/svg'><path d='M7 10l5 5 5-5z'/><path d='M0 0h24v24H0z' fill='none'/></svg>")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'right 4px center',
                }}
              >
                <option value="Employee" style={{ color: '#1E293B' }}>{roleDisplay('Employee')}</option>
                <option value="ProductManager" style={{ color: '#1E293B' }}>Product Manager</option>
                <option value="Marketing" style={{ color: '#1E293B' }}>Marketing Team</option>
              </select>
            ) : (
              <span style={{
                fontSize: '0.72rem',
                background: 'rgba(255,255,255,0.18)',
                border: '1px solid rgba(255,255,255,0.25)',
                padding: '2px 9px',
                borderRadius: '10px',
                fontWeight: 600,
                letterSpacing: '0.2px'
              }}>
                {roleDisplay(user.userType)}
              </span>
            )}
          </div>

          <button
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle color theme"
            style={{
              background: 'rgba(255,255,255,0.15)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#fff',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              transition: 'background 0.2s'
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)';
            }}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button
            onClick={() => { logout(); navigate('/login'); }}
            title="Logout"
            style={{
              background: 'rgba(255,255,255,0.15)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#fff',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '6px 12px',
              borderRadius: '20px',
              fontSize: '0.82rem',
              fontWeight: 600,
              gap: '6px',
              transition: 'background 0.2s'
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)';
            }}
          >
            <LogOut size={14} />
            <span className="navbar-logout-label">Logout</span>
          </button>
        </div>
      </header>

      {/* Main Layout Area */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, height: 'calc(100% - 60px)' }}>
        {/* Backdrop for mobile drawer */}
        {mobileNavOpen && (
          <div className="sidebar-backdrop" onClick={() => setMobileNavOpen(false)} />
        )}

        {/* Sidebar */}
        <aside className={`sidebar ${mobileNavOpen ? 'mobile-open' : ''} ${sidebarCollapsed ? 'collapsed' : ''}`}>
          {/* Navigation */}
          <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <ul className="nav-links">
              {allNavItems.map((item) => {
                const isActive = item.match(location.pathname);
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className={`nav-link ${isActive ? 'active' : ''}`}
                      state={item.to === '/products' ? { resetProducts: Date.now() } : undefined}
                      onClick={() => {
                        setMobileNavOpen(false);
                        // Sidebar click on Products always returns to the list view
                        if (item.to === '/products') {
                          try { sessionStorage.removeItem('selectedProductId'); } catch (_) {}
                        }
                      }}
                    >
                      <span className="nav-icon">{item.icon}</span>
                      <span className="nav-label">{item.label}</span>
                      {item.to === '/notes' && unreadNotes > 0 && (
                        <span
                          className="nav-badge"
                          aria-label={`${unreadNotes} new assigned notes`}
                          style={{ marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 6px', borderRadius: 10, background: 'var(--danger, #ef4444)', color: '#fff', fontSize: '0.7rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          {unreadNotes > 99 ? '99+' : unreadNotes}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="main-content">
          {children}
        </main>
      </div>
      {workspaceEnabled && ownProfileOpen && <Suspense fallback={null}><OwnProfile onClose={() => setOwnProfileOpen(false)} /></Suspense>}
    </div>
  );
};

// Route Protector
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) navigate('/login');
  }, [user, navigate]);

  return user ? <Layout>{children}</Layout> : null;
};

// Toast Container
const ToastContainer: React.FC = () => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const unsubscribe = toast.subscribe((message, type) => {
      const id = Date.now();
      setToasts(prev => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, 4000);
    });
    return unsubscribe;
  }, []);

  const colorMap = {
    success: { border: '#A7F3D0', bg: '#ECFDF5', text: '#065F46', iconColor: '#10B981' },
    error: { border: '#FCA5A5', bg: '#FEF2F2', text: '#991B1B', iconColor: '#EF4444' },
    info: { border: '#C7D2FE', bg: '#EEF2FF', text: '#3730A3', iconColor: '#6366F1' },
  };

  return (
    <div style={{
      position: 'fixed',
      top: '24px', right: '24px', left: '24px',
      zIndex: 100000,
      display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px',
      pointerEvents: 'none'
    }}>
      {toasts.map(t => {
        const colors = colorMap[t.type as keyof typeof colorMap] || colorMap.info;
        const iconMap = {
          success: <CheckCircle size={16} color={colors.iconColor} style={{ flexShrink: 0 }} />,
          error: <AlertCircle size={16} color={colors.iconColor} style={{ flexShrink: 0 }} />,
          info: <Info size={16} color={colors.iconColor} style={{ flexShrink: 0 }} />,
        };

        return (
          <div
            key={t.id}
            className="toast-item"
            style={{
              pointerEvents: 'auto',
              background: colors.bg,
              border: `1px solid ${colors.border}`,
              boxShadow: `0 4px 12px rgba(0,0,0,0.05)`,
              borderRadius: 'var(--radius-md)',
              padding: '12px 16px',
              width: '100%',
              minWidth: '260px',
              maxWidth: '400px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '0.88rem',
            }}
          >
            {iconMap[t.type as keyof typeof iconMap]}
            <span style={{ flex: 1, fontWeight: 600, lineHeight: 1.4, color: colors.text }}>
              {t.message}
            </span>
            <button
              onClick={() => setToasts(prev => prev.filter(toast => toast.id !== t.id))}
              style={{
                background: 'none',
                border: 'none',
                color: colors.text,
                opacity: 0.7,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                padding: '2px',
                borderRadius: '4px',
                flexShrink: 0
              }}
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

const RouteLoadingFallback: React.FC = () => (
  <div className="loading-center">
    <Layers size={22} color="var(--primary)" />
    <span>Loading...</span>
  </div>
);

export const AppContent: React.FC = () => {
  const { user } = useAuth();

  return (
    <>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route path="/" element={
            <ProtectedRoute>
              {user?.userType === 'Marketing' ? <Navigate to="/marketing/dashboard" replace />
                : user?.userType === 'ProductManager' ? <Dashboard /> : <EmployeeDashboard />}
            </ProtectedRoute>
          } />
          <Route path="/my-works" element={<ProtectedRoute><MyWorks /></ProtectedRoute>} />
          <Route path="/products" element={<ProtectedRoute><Projects /></ProtectedRoute>} />
          <Route path="/projects" element={<ProtectedRoute><Projects /></ProtectedRoute>} />
          <Route path="/workitems/:id" element={<ProtectedRoute><WorkItemDetails /></ProtectedRoute>} />
          <Route path="/employees" element={<ProtectedRoute><EmployeeManagement /></ProtectedRoute>} />
          <Route path="/bugs/:bugId" element={<ProtectedRoute><BugDetails /></ProtectedRoute>} />
          <Route path="/notes" element={<ProtectedRoute><MyNotes /></ProtectedRoute>} />
          <Route path="/reset-password" element={<ProtectedRoute><ResetPassword /></ProtectedRoute>} />
          <Route path="/marketing/*" element={<ProtectedRoute><MarketingApp /></ProtectedRoute>} />
          {workspaceEnabled && <Route path="/workspace/*" element={<ProtectedRoute><WorkspaceApp /></ProtectedRoute>} />}
        </Routes>
      </Suspense>
      <ToastContainer />
    </>
  );
};

export default function App() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('theme');
    const initial: Theme = saved === 'light' || saved === 'dark'
      ? saved
      : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', initial);
    return initial;
  });

  const toggleTheme = () => {
    setTheme(prev => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
      return next;
    });
  };

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (savedUser && token && token !== 'undefined' && token !== 'null') {
      try {
        setUser(JSON.parse(savedUser));
      } catch {
        setUser(null);
      }
    } else {
      setUser(null);
    }
    setLoading(false);
  }, []);

  const login = (session: any) => {
    if (!session) return;
    const token = session.token || session.Token;
    const userSession: UserSession = {
      token,
      userType: session.userType || session.UserType,
      name: session.name || session.Name,
      userId: session.userId || session.UserId,
      email: session.email || session.Email,
      profilePicture: session.profilePicture || session.ProfilePicture,
      roles: session.roles || session.Roles || []
    };
    if (token) {
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userSession));
      setUser(userSession);
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  const updateUser = (updatedUser: any) => {
    if (!updatedUser) return;
    const token = updatedUser.token || updatedUser.Token;
    const userSession: UserSession = {
      token: token || user?.token || '',
      userType: updatedUser.userType || updatedUser.UserType,
      name: updatedUser.name || updatedUser.Name,
      userId: updatedUser.userId || updatedUser.UserId,
      email: updatedUser.email || updatedUser.Email,
      profilePicture: updatedUser.profilePicture || updatedUser.ProfilePicture,
      roles: updatedUser.roles || updatedUser.Roles || user?.roles || []
    };
    if (token) {
      localStorage.setItem('token', token);
    }
    localStorage.setItem('user', JSON.stringify(userSession));
    setUser(userSession);
  };

  if (loading) {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-app)',
        gap: '16px'
      }}>
        <div style={{
          width: '56px', height: '56px',
          borderRadius: '14px',
          background: 'linear-gradient(135deg, var(--primary-dark), hsl(185,80%,40%))',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 0 30px var(--primary-glow)',
          animation: 'pulse-glow 2s ease-in-out infinite'
        }}>
          <Layers size={28} color="#fff" />
        </div>
        <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: 500 }}>
          Loading emedconnect...
        </span>
      </div>
    );
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <AuthContext.Provider value={{ user, login, logout, updateUser }}>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          {/* <Router> */}

          <AppContent />
          {/* </Router> */}
        </BrowserRouter>

      </AuthContext.Provider>
    </ThemeContext.Provider>
  );
}
