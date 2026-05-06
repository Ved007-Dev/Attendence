import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Save, Users, XCircle } from 'lucide-react';

const createAttendanceId = (studentId) => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${studentId}-${Math.random().toString(36).slice(2)}`;
};

export default function MarkAttendance({ students, onSave }) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    time: new Date().toTimeString().slice(0, 5),
    subject: '',
    class: ''
  });

  const [attendanceMap, setAttendanceMap] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  const uniqueClasses = [...new Set(students.map(s => s.class).filter(Boolean))];
  const filteredStudents = formData.class ? students.filter(s => s.class === formData.class) : students;
  const presentCount = filteredStudents.filter(student => attendanceMap[student.id] === 'Present').length;
  const absentCount = filteredStudents.length - presentCount;
  const markedCount = filteredStudents.filter(student => attendanceMap[student.id]).length;

  const handleToggleAttendance = (studentId) => {
    setAttendanceMap(prev => ({
      ...prev,
      [studentId]: prev[studentId] === 'Present' ? 'Absent' : 'Present'
    }));
  };

  const handleMarkAll = (status) => {
    const newMap = {};
    filteredStudents.forEach(s => {
      newMap[s.id] = status;
    });
    setAttendanceMap(newMap);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const subject = formData.subject.trim();

    if (!subject) {
      alert("Please enter subject name");
      return;
    }

    if (filteredStudents.length === 0) {
      alert("No students are available for the selected class");
      return;
    }

    const records = filteredStudents.map(student => ({
      id: createAttendanceId(student.id),
      studentId: student.id,
      date: formData.date,
      time: formData.time,
      subject,
      status: attendanceMap[student.id] || 'Absent' // Default to absent if not marked
    }));

    setIsSaving(true);
    try {
      await onSave(records);
      navigate('/');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">Mark Attendance</h2>
        <p className="page-subtitle">Record daily attendance for a specific class and subject.</p>
      </div>

      <div className="card mb-6">
        <div className="grid grid-cols-4 gap-4">
          <div className="form-group">
            <label className="form-label">Date</label>
            <input 
              type="date" 
              className="form-input" 
              value={formData.date} 
              onChange={e => setFormData({...formData, date: e.target.value})} 
            />
          </div>
          <div className="form-group">
            <label className="form-label">Time</label>
            <input 
              type="time" 
              className="form-input" 
              value={formData.time} 
              onChange={e => setFormData({...formData, time: e.target.value})} 
            />
          </div>
          <div className="form-group">
            <label className="form-label">Subject</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. Mathematics"
              value={formData.subject} 
              onChange={e => setFormData({...formData, subject: e.target.value})} 
            />
          </div>
          <div className="form-group">
            <label className="form-label">Class Filter</label>
            <select 
              className="form-input"
              value={formData.class}
              onChange={e => {
                setFormData({...formData, class: e.target.value});
                setAttendanceMap({});
              }}
            >
              <option value="">All Classes</option>
              {uniqueClasses.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="summary-strip">
          <div>
            <Users size={18} />
            <span>{filteredStudents.length} Students</span>
          </div>
          <div className="summary-success">
            <CheckCircle2 size={18} />
            <span>{presentCount} Present</span>
          </div>
          <div className="summary-danger">
            <XCircle size={18} />
            <span>{absentCount} Absent</span>
          </div>
          <div>
            <span>{markedCount} Manually marked</span>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Student List</h3>
            <p>{formData.class || 'All classes'}</p>
          </div>
          <div className="button-row">
            <button type="button" className="btn btn-secondary" onClick={() => handleMarkAll('Present')}>Mark All Present</button>
            <button type="button" className="btn btn-secondary" onClick={() => handleMarkAll('Absent')}>Mark All Absent</button>
          </div>
        </div>

        <div className="table-container mb-6">
          <table className="table">
            <thead>
              <tr>
                <th>Roll No / ID</th>
                <th>Name</th>
                <th>Class</th>
                <th>Status</th>
                <th>Toggle</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map(student => (
                <tr key={student.id}>
                  <td style={{ color: 'var(--text-muted)' }}>#{student.id}</td>
                  <td style={{ fontWeight: '500' }}>{student.name}</td>
                  <td>{student.class}</td>
                  <td>
                    <span className={`badge ${attendanceMap[student.id] === 'Present' ? 'badge-success' : 'badge-danger'}`}>
                      {attendanceMap[student.id] || 'Absent'}
                    </span>
                  </td>
                  <td>
                    <button 
                      type="button" 
                      onClick={() => handleToggleAttendance(student.id)}
                      className={`btn status-toggle ${attendanceMap[student.id] === 'Present' ? 'status-toggle-absent' : 'status-toggle-present'}`}
                    >
                      {attendanceMap[student.id] === 'Present' ? 'Mark Absent' : 'Mark Present'}
                    </button>
                  </td>
                </tr>
              ))}
              {filteredStudents.length === 0 && (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No students found for this class.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" onClick={handleSubmit} className="btn btn-primary" disabled={isSaving}>
            <Save size={18} />
            {isSaving ? 'Saving...' : 'Save Attendance'}
          </button>
        </div>
      </div>
    </div>
  );
}
