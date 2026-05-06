import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, User, BookOpen, Calendar, Clock, Percent, Mail } from 'lucide-react';

export default function StudentDetails({ students, attendance }) {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const student = students.find(s => String(s.id) === id);
  
  if (!student) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem' }}>
        <h2 style={{ color: 'var(--danger)', marginBottom: '1rem' }}>Student Not Found</h2>
        <button className="btn btn-primary" onClick={() => navigate('/students')}>Go Back</button>
      </div>
    );
  }

  // Calculate specific student stats
  const studentRecords = attendance.filter(a => String(a.studentId) === String(student.id));
  const totalClasses = studentRecords.length;
  const attendedClasses = studentRecords.filter(a => a.status === 'Present').length;
  const attendancePercentage = totalClasses > 0 ? Math.round((attendedClasses / totalClasses) * 100) : 0;
  const sortedRecords = [...studentRecords].sort((a,b) => {
    const firstDate = new Date(`${b.date}T${b.time || '00:00'}`);
    const secondDate = new Date(`${a.date}T${a.time || '00:00'}`);
    return firstDate - secondDate;
  });

  return (
    <div>
      <div style={{ marginBottom: '1rem' }}>
        <button className="btn" style={{ backgroundColor: 'transparent', color: 'var(--text-muted)', padding: '0', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }} onClick={() => navigate(-1)}>
          <ArrowLeft size={16} /> Back
        </button>
      </div>

      <div className="page-header">
        <h2 className="page-title">{student.name}'s Profile</h2>
        <p className="page-subtitle">Detailed attendance record and information.</p>
      </div>

      <div className="grid grid-cols-3 gap-6 mb-8">
        <div className="card" style={{ gridColumn: 'span 1' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '1rem 0' }}>
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: '#e0e7ff', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
              <User size={40} />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.25rem' }}>{student.name}</h3>
            <p style={{ color: 'var(--text-muted)' }}>ID: #{student.id}</p>
            {student.email && (
              <a href={`mailto:${student.email}`} className="btn btn-primary" style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%', justifyContent: 'center' }}>
                <Mail size={16} /> Email Student
              </a>
            )}
          </div>
          
          <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', borderTop: '1px solid var(--border)', paddingTop: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Email</span>
              <span style={{ fontWeight: '500' }}>{student.email || '-'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Class</span>
              <span style={{ fontWeight: '500' }}>{student.class}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Department</span>
              <span style={{ fontWeight: '500' }}>{student.department || '-'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Class Teacher</span>
              <span style={{ fontWeight: '500' }}>{student.classTeacher || '-'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Subject Teacher</span>
              <span style={{ fontWeight: '500' }}>{student.subjectTeacher || '-'}</span>
            </div>
          </div>
        </div>

        <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Stats Overview */}
          <div className="grid grid-cols-3 gap-4">
            <div className="card" style={{ marginBottom: 0 }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BookOpen size={16} /> Total Classes
              </div>
              <div style={{ fontSize: '1.875rem', fontWeight: '700' }}>{totalClasses}</div>
            </div>
            <div className="card" style={{ marginBottom: 0 }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Calendar size={16} /> Attended
              </div>
              <div style={{ fontSize: '1.875rem', fontWeight: '700', color: 'var(--success)' }}>{attendedClasses}</div>
            </div>
            <div className="card" style={{ marginBottom: 0 }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Percent size={16} /> Attendance %
              </div>
              <div style={{ fontSize: '1.875rem', fontWeight: '700', color: attendancePercentage < 75 ? 'var(--danger)' : 'var(--primary)' }}>
                {attendancePercentage}%
              </div>
            </div>
          </div>

          {/* History */}
          <div className="card" style={{ flex: 1, marginBottom: 0 }}>
            <h3 style={{ fontSize: '1.125rem', fontWeight: '600', marginBottom: '1rem' }}>Attendance History</h3>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Subject</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedRecords.map(record => (
                    <tr key={record.id}>
                      <td style={{ fontWeight: '500' }}>{record.date}</td>
                      <td style={{ color: 'var(--text-muted)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Clock size={14} /> {record.time}
                        </div>
                      </td>
                      <td>{record.subject}</td>
                      <td>
                        <span className={`badge ${record.status === 'Present' ? 'badge-success' : 'badge-danger'}`}>
                          {record.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {studentRecords.length === 0 && (
                    <tr>
                      <td colSpan="4" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No attendance records found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
