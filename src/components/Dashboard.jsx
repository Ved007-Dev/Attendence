import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, UserCheck, UserX, BarChart2, Filter, Download, Search, X, Clock } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const escapeCsvValue = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export default function Dashboard({ students, attendance, currentTeacher, sessionHistory = [], viewOnly = false }) {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterDepartment, setFilterDepartment] = useState('');
  const [filterTeacher, setFilterTeacher] = useState('');

  // Calculate some stats
  const totalStudents = students.length;
  const totalClasses = new Set(attendance.map(a => `${a.date}-${a.time}-${a.subject}`)).size;
  const totalPresents = attendance.filter(a => a.status === 'Present').length;
  const overallAttendance = attendance.length > 0 ? Math.round((totalPresents / attendance.length) * 100) : 0;

  const filteredStudents = students.filter(student => {
    const searchValue = searchTerm.toLowerCase();
    const matchesSearch = !searchTerm ||
      student.name?.toLowerCase().includes(searchValue) ||
      student.email?.toLowerCase().includes(searchValue);

    return matchesSearch &&
           (!filterClass || student.class?.toLowerCase().includes(filterClass.toLowerCase())) &&
           (!filterDepartment || student.department?.toLowerCase().includes(filterDepartment.toLowerCase())) &&
           (!filterTeacher || student.classTeacher?.toLowerCase().includes(filterTeacher.toLowerCase()));
  });

  const hasFilters = Boolean(searchTerm || filterClass || filterDepartment || filterTeacher);

  const resetFilters = () => {
    setSearchTerm('');
    setFilterClass('');
    setFilterDepartment('');
    setFilterTeacher('');
  };

  const handleExportCSV = () => {
    const rows = [['ID', 'Name', 'Class', 'Department', 'Date', 'Time', 'Subject', 'Status']];
    attendance.forEach(record => {
      const student = students.find(s => String(s.id) === String(record.studentId));
      if (student) {
        rows.push([
          student.id,
          student.name,
          student.class,
          student.department || '',
          record.date,
          record.time,
          record.subject,
          record.status,
        ]);
      }
    });

    const csvContent = rows.map(row => row.map(escapeCsvValue).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');

    const fileName = currentTeacher ? `attendance_report_${currentTeacher.name.replace(/\s+/g, '_')}.csv` : 'attendance_report.csv';
    link.setAttribute('href', downloadUrl);
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
  };

  const classStats = {};
  attendance.forEach(record => {
    const student = students.find(s => String(s.id) === String(record.studentId));
    if (student) {
      const className = student.class;
      if (!classStats[className]) {
        classStats[className] = { name: className, Present: 0, Absent: 0 };
      }
      if (record.status === 'Present' || record.status === 'Absent') {
        classStats[className][record.status] += 1;
      }
    }
  });
  const chartData = Object.values(classStats);

  const pieData = [
    { name: 'Present', value: totalPresents, color: '#10b981' },
    { name: 'Absent', value: attendance.length - totalPresents, color: '#ef4444' }
  ];

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">{viewOnly ? 'Students List' : 'Dashboard Overview'}</h2>
        <p className="page-subtitle">View overall attendance metrics and student directory.</p>
      </div>

      {!viewOnly && (
        <>
          <div className="grid grid-cols-4 gap-6 mb-8">
            <div className="card stats-card">
              <div className="stats-icon">
                <Users size={24} />
              </div>
              <div className="stats-info">
                <h3>Total Students</h3>
                <p>{totalStudents}</p>
              </div>
            </div>
            <div className="card stats-card">
              <div className="stats-icon" style={{ backgroundColor: '#d1fae5', color: '#10b981' }}>
                <BarChart2 size={24} />
              </div>
              <div className="stats-info">
                <h3>Total Classes</h3>
                <p>{totalClasses}</p>
              </div>
            </div>
            <div className="card stats-card">
              <div className="stats-icon" style={{ backgroundColor: '#e0e7ff', color: '#4f46e5' }}>
                <UserCheck size={24} />
              </div>
              <div className="stats-info">
                <h3>Avg. Attendance</h3>
                <p>{overallAttendance}%</p>
              </div>
            </div>
            <div className="card stats-card" onClick={() => navigate('/mark-attendance')} style={{ cursor: 'pointer' }}>
              <div className="stats-icon" style={{ backgroundColor: '#f3e8ff', color: '#a855f7' }}>
                <UserX size={24} />
              </div>
              <div className="stats-info">
                <h3>Mark Attendance</h3>
                <p style={{ fontSize: '1rem', fontWeight: '500', color: '#a855f7', marginTop: '0.25rem' }}>Go to Form &rarr;</p>
              </div>
            </div>
          </div>

          {sessionHistory.length > 0 && (
            <div className="card mb-8">
              <div className="card-header">
                <div>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Clock size={18} />
                    Recent Sessions
                  </h3>
                  <p>Latest faculty sign-ins appear here after login.</p>
                </div>
              </div>

              <div className="session-list">
                {sessionHistory.slice(0, 3).map((session, idx) => (
                  <div key={idx} className="session-list-item">
                    <div>
                      <div className="session-list-name">{session.name}</div>
                      <div className="session-list-date">{session.date}</div>
                    </div>
                    <div className="session-list-times">
                      <div className="session-in">In: {session.loginTime}</div>
                      <div className="session-out">Out: {session.logoutTime || 'Active'}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-6 mb-8">
            <div className="card" style={{ gridColumn: 'span 2' }}>
              <h3 style={{ marginBottom: '1.5rem', fontSize: '1.125rem', fontWeight: '600' }}>Attendance by Class</h3>
              <div style={{ height: '300px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip cursor={{ fill: '#f3f4f6' }} />
                    <Legend />
                    <Bar dataKey="Present" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Absent" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card" style={{ gridColumn: 'span 1' }}>
              <h3 style={{ marginBottom: '1.5rem', fontSize: '1.125rem', fontWeight: '600', textAlign: 'center' }}>Overall Distribution</h3>
              <div style={{ height: '300px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend verticalAlign="bottom" height={36}/>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Student Directory</h3>
            <p>{filteredStudents.length} of {students.length} students shown</p>
          </div>
          <button className="btn btn-success" onClick={handleExportCSV}>
              <Download size={18} /> Export CSV
          </button>
        </div>

        <div className="directory-toolbar">
          <div className="search-field">
            <Search size={18} />
            <input type="text" placeholder="Search name or email..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          </div>
          <div className="filter-row">
            <Filter size={18} color="var(--text-muted)" />
            <input type="text" className="form-input compact-input" placeholder="Class..." value={filterClass} onChange={(e) => setFilterClass(e.target.value)} />
            <input type="text" className="form-input compact-input" placeholder="Department..." value={filterDepartment} onChange={(e) => setFilterDepartment(e.target.value)} />
            <input type="text" className="form-input compact-input" placeholder="Teacher..." value={filterTeacher} onChange={(e) => setFilterTeacher(e.target.value)} />
            {hasFilters && (
              <button type="button" className="btn btn-secondary" onClick={resetFilters}>
                <X size={16} />
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Class</th>
                <th>Department</th>
                <th>Class Teacher</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map(student => (
                <tr key={student.id} className="student-card-hover" onClick={() => navigate(`/students/${student.id}`)}>
                  <td style={{ fontWeight: '500', color: 'var(--primary)' }}>{student.name}</td>
                  <td>{student.class}</td>
                  <td>{student.department || '-'}</td>
                  <td>{student.classTeacher || '-'}</td>
                  <td>
                    <button className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.75rem' }} onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/students/${student.id}`);
                    }}>
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
              {filteredStudents.length === 0 && (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No students found matching your criteria.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
