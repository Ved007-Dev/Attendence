import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, CheckSquare, UserPlus, Bell, Clock, LogOut } from 'lucide-react';

import Dashboard from './components/Dashboard';
import AddStudent from './components/AddStudent';
import MarkAttendance from './components/MarkAttendance';
import StudentDetails from './components/StudentDetails';
import Login from './components/Login';
import axios from 'axios';

const API_URL = 'http://127.0.0.1:5000';
const OTP_API_URL = 'http://127.0.0.1:5001';
const STORAGE_KEYS = {
  students: 'attendify-students',
  attendance: 'attendify-attendance',
  sessions: 'attendify-sessions',
};

const initialStudents = [
  { id: 1, name: 'Alice Johnson', email: 'alice@example.com', class: '10th Grade', department: 'Science', classTeacher: 'Mr. Smith', subjectTeacher: 'Ms. Davis' },
  { id: 2, name: 'Bob Williams', email: 'bob@example.com', class: '10th Grade', department: 'Science', classTeacher: 'Mr. Smith', subjectTeacher: 'Ms. Davis' },
  { id: 3, name: 'Charlie Brown', email: 'charlie@example.com', class: '11th Grade', department: 'Commerce', classTeacher: 'Mrs. Taylor', subjectTeacher: 'Mr. Wilson' },
];

const initialAttendance = [
  { id: 1, studentId: 1, date: '2023-10-25', time: '09:00', status: 'Present', subject: 'Math' },
  { id: 2, studentId: 2, date: '2023-10-25', time: '09:00', status: 'Absent', subject: 'Math' },
  { id: 3, studentId: 1, date: '2023-10-26', time: '09:00', status: 'Present', subject: 'Math' },
];

const safeArray = (value, fallback = []) => Array.isArray(value) ? value : fallback;

const readStoredList = (key, fallback) => {
  if (typeof window === 'undefined') return fallback;

  try {
    const rawValue = window.localStorage.getItem(key);
    return rawValue ? safeArray(JSON.parse(rawValue), fallback) : fallback;
  } catch (err) {
    console.warn(`Unable to read ${key} from local storage`, err);
    return fallback;
  }
};

const writeStoredList = (key, value) => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Unable to save ${key} to local storage`, err);
  }
};

const createClientId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

const formatTime = (date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

// Layout Component with Sidebar
function Layout({ children, notifications, currentTeacher, onLogout }) {
  const location = useLocation();
  const teacherInitials = currentTeacher.name
    .split(' ')
    .map(namePart => namePart[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  
  return (
    <div className="app-container">
      <aside className="sidebar">
        <h1>
          <CheckSquare color="var(--primary)" />
          Attendify
        </h1>
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <Link to="/" className={`nav-item ${location.pathname === '/' ? 'active' : ''}`}>
            <LayoutDashboard size={20} />
            Dashboard
          </Link>
          <Link to="/students" className={`nav-item ${location.pathname.startsWith('/students') ? 'active' : ''}`}>
            <Users size={20} />
            Students List
          </Link>
          <Link to="/add-student" className={`nav-item ${location.pathname === '/add-student' ? 'active' : ''}`}>
            <UserPlus size={20} />
            Add Student
          </Link>
          <Link to="/mark-attendance" className={`nav-item ${location.pathname === '/mark-attendance' ? 'active' : ''}`}>
            <CheckSquare size={20} />
            Mark Attendance
          </Link>
        </nav>
      </aside>
      <div className="app-shell">
        <header className="topbar">
          <div className="topbar-title">Faculty Portal</div>
          
          <div className="topbar-actions">
            <div className="session-chip">
              <div className="session-chip-item">
                <Clock size={16} /> 
                <span>Login: <strong>{currentTeacher.loginTime}</strong></span>
              </div>
              <div className="session-divider"></div>
              <div className="session-chip-item">
                <span>Logout: <strong>{currentTeacher.logoutTime || '--:--'}</strong></span>
              </div>
            </div>

            <div className="teacher-card">
              <div className="teacher-avatar">
                {currentTeacher.avatarUrl ? (
                  <img src={currentTeacher.avatarUrl} alt={currentTeacher.name} className="teacher-avatar-image" />
                ) : (
                  teacherInitials
                )}
              </div>
              <div className="teacher-meta">
                <h3>{currentTeacher.name}</h3>
                <p>{currentTeacher.department} Dept.</p>
              </div>
              <button className="btn btn-icon btn-ghost-danger" onClick={onLogout} title="Log out" aria-label="Log out">
                <LogOut size={18} />
              </button>
            </div>
          </div>
        </header>
        <main className="main-content">
          {children}
        </main>
      </div>

      {/* Notifications overlay */}
      <div className="toast-container">
        {notifications.map((notif, idx) => (
          <div key={idx} className="toast">
            <Bell color="var(--danger)" />
            <div className="toast-content">
              <div className="toast-title">Absence Alert Logged</div>
              <div className="toast-message">{notif}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function App() {
  const [students, setStudents] = useState(() => readStoredList(STORAGE_KEYS.students, initialStudents));
  const [attendance, setAttendance] = useState(() => readStoredList(STORAGE_KEYS.attendance, initialAttendance));
  const [notifications, setNotifications] = useState([]);
  
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentTeacher, setCurrentTeacher] = useState(null);
  const [sessionHistory, setSessionHistory] = useState(() => readStoredList(STORAGE_KEYS.sessions, []));

  useEffect(() => {
    // Fetch initial data from real database
    let isMounted = true;

    const fetchData = async () => {
      try {
        const [studentsRes, attendanceRes, sessionsRes] = await Promise.all([
          axios.get(`${API_URL}/students`),
          axios.get(`${API_URL}/attendance`),
          axios.get(`${API_URL}/sessions`)
        ]);

        if (!isMounted) return;

        const fetchedStudents = safeArray(studentsRes.data, initialStudents);
        const fetchedAttendance = safeArray(attendanceRes.data, initialAttendance);
        const fetchedSessions = [...safeArray(sessionsRes.data)].reverse();

        setStudents(fetchedStudents);
        setAttendance(fetchedAttendance);
        setSessionHistory(fetchedSessions);
        writeStoredList(STORAGE_KEYS.students, fetchedStudents);
        writeStoredList(STORAGE_KEYS.attendance, fetchedAttendance);
        writeStoredList(STORAGE_KEYS.sessions, fetchedSessions);
      } catch (err) {
        console.warn('Using local attendance data because the database is unavailable:', err);
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogin = (teacherData) => {
    const now = new Date();

    setCurrentTeacher({
      ...teacherData,
      loginTime: formatTime(now),
      logoutTime: null,
      date: now.toLocaleDateString()
    });
    setIsAuthenticated(true);
  };

  const handleLogout = async () => {
    if (currentTeacher) {
      if (currentTeacher.authProvider === 'google') {
        window.google?.accounts?.id?.disableAutoSelect?.();
      }

      const finishedSession = {
        ...currentTeacher,
        logoutTime: formatTime(new Date())
      };
      let savedSession = { ...finishedSession, id: createClientId() };

      try {
        const res = await axios.post(`${API_URL}/sessions`, finishedSession);
        savedSession = res.data || savedSession;
      } catch (err) {
        console.warn('Session saved locally because the database is unavailable:', err);
      }

      setSessionHistory(prev => {
        const nextSessions = [savedSession, ...prev];
        writeStoredList(STORAGE_KEYS.sessions, nextSessions);
        return nextSessions;
      });
    }
    setIsAuthenticated(false);
    setCurrentTeacher(null);
  };

  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  // Function to add a student
  const addStudent = async (newStudent) => {
    const student = { ...newStudent, id: createClientId() };
    let savedStudent = student;

    try {
      const res = await axios.post(`${API_URL}/students`, student);
      savedStudent = res.data || student;
    } catch (err) {
      console.warn('Student saved locally because the database is unavailable:', err);
    }

    setStudents(prev => {
      const nextStudents = [...prev, savedStudent];
      writeStoredList(STORAGE_KEYS.students, nextStudents);
      return nextStudents;
    });

    return savedStudent;
  };

  // Function to add attendance
  const addAttendanceRecord = async (records) => {
    if (records.length === 0) return [];

    let savedRecords = records;

    try {
      const responses = await Promise.all(records.map(record => axios.post(`${API_URL}/attendance`, record)));
      savedRecords = responses.map((res, index) => res.data || records[index]);
    } catch (err) {
      console.warn('Attendance saved locally because the database is unavailable:', err);
    }

    setAttendance(prev => {
      const nextAttendance = [...prev, ...savedRecords];
      writeStoredList(STORAGE_KEYS.attendance, nextAttendance);
      return nextAttendance;
    });
    
    // Check for absentees and send real notification
    const absentees = savedRecords.filter(r => r.status === 'Absent');
    if (absentees.length > 0) {
      absentees.forEach(async absentee => {
        const student = students.find(s => String(s.id) === String(absentee.studentId));
        if (student && student.email) {
          let msg = '';
          try {
            await axios.post(`${OTP_API_URL}/api/send-absence-email`, {
              studentName: student.name,
              studentEmail: student.email,
              date: absentee.date,
              time: absentee.time
            });
            msg = `Email sent to ${student.name} (${student.email}) for absence on ${absentee.date}.`;
            setNotifications(prev => [...prev, msg]);
          } catch (err) {
            console.error('Failed to send absence email:', err);
            msg = `Could not send email to ${student.name}. Make sure SMTP is configured.`;
            setNotifications(prev => [...prev, msg]);
          }

          // Remove notification after 5 seconds
          if (msg) {
            setTimeout(() => {
              setNotifications(prev => prev.filter(n => n !== msg));
            }, 5000);
          }
        }
      });
    }

    return savedRecords;
  };

  return (
    <Router>
      <Layout notifications={notifications} currentTeacher={currentTeacher} onLogout={handleLogout}>
        <Routes>
          <Route path="/" element={<Dashboard students={students} attendance={attendance} currentTeacher={currentTeacher} sessionHistory={sessionHistory} />} />
          <Route path="/students" element={<Dashboard students={students} attendance={attendance} currentTeacher={currentTeacher} viewOnly />} />
          <Route path="/students/:id" element={<StudentDetails students={students} attendance={attendance} />} />
          <Route path="/add-student" element={<AddStudent students={students} onAdd={addStudent} />} />
          <Route path="/mark-attendance" element={<MarkAttendance students={students} onSave={addAttendanceRecord} />} />
        </Routes>
      </Layout>
    </Router>
  );
}

export default App;
