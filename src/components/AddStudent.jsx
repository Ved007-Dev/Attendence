import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, GraduationCap, Mail, RotateCcw, UserPlus, UserRound } from 'lucide-react';

const defaultFormData = {
  name: '',
  email: '',
  class: '',
  department: '',
  classTeacher: '',
  subjectTeacher: '',
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getInitials = (name) => {
  const initials = name
    .trim()
    .split(/\s+/)
    .map(part => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return initials || 'ST';
};

export default function AddStudent({ students = [], onAdd }) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState(defaultFormData);
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setErrors(prev => ({ ...prev, [e.target.name]: '' }));
  };

  const validateStudent = (student) => {
    const nextErrors = {};
    const duplicateEmail = students.some(existingStudent => 
      existingStudent.email?.toLowerCase() === student.email.toLowerCase()
    );

    if (!student.name) {
      nextErrors.name = 'Student name is required.';
    } else if (student.name.length < 2) {
      nextErrors.name = 'Enter a full name.';
    }

    if (!student.email) {
      nextErrors.email = 'Email address is required.';
    } else if (!emailPattern.test(student.email)) {
      nextErrors.email = 'Enter a valid email address.';
    } else if (duplicateEmail) {
      nextErrors.email = 'A student with this email already exists.';
    }

    if (!student.class) {
      nextErrors.class = 'Class or grade is required.';
    }

    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const student = Object.fromEntries(
      Object.entries(formData).map(([key, value]) => [key, value.trim()])
    );
    const nextErrors = validateStudent(student);

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    
    setIsSaving(true);
    try {
      await onAdd(student);
      navigate('/students');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setFormData(defaultFormData);
    setErrors({});
  };

  const completedFields = ['name', 'email', 'class'].filter(field => formData[field].trim()).length;
  const previewRows = [
    { icon: <Mail size={16} />, label: 'Email', value: formData.email || 'Not added' },
    { icon: <GraduationCap size={16} />, label: 'Class', value: formData.class || 'Not added' },
    { icon: <Building2 size={16} />, label: 'Department', value: formData.department || 'General' },
    { icon: <UserRound size={16} />, label: 'Faculty', value: formData.classTeacher || formData.subjectTeacher || 'Unassigned' },
  ];

  return (
    <div className="form-page">
      <div className="page-header page-header-row">
        <div>
          <h2 className="page-title">Add New Student</h2>
          <p className="page-subtitle">Create a clean student record for attendance and reporting.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/students')}>
          <ArrowLeft size={18} />
          Students
        </button>
      </div>

      <div className="form-shell">
        <aside className="student-preview">
          <div className="preview-avatar">{getInitials(formData.name)}</div>
          <h3>{formData.name || 'New student'}</h3>
          <p>{formData.class || 'Class pending'}</p>

          <div className="progress-block">
            <div className="progress-label">
              <span>Required details</span>
              <strong>{completedFields}/3</strong>
            </div>
            <div className="progress-track">
              <div style={{ width: `${(completedFields / 3) * 100}%` }} />
            </div>
          </div>

          <div className="preview-list">
            {previewRows.map(row => (
              <div className="preview-row" key={row.label}>
                {row.icon}
                <div>
                  <span>{row.label}</span>
                  <strong>{row.value}</strong>
                </div>
              </div>
            ))}
          </div>
        </aside>

        <form className="card form-card" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="student-name">Full Name *</label>
            <input 
              id="student-name"
              type="text" 
              name="name" 
              value={formData.name} 
              onChange={handleChange} 
              className={`form-input ${errors.name ? 'input-error' : ''}`}
              placeholder="e.g. John Doe"
              required 
            />
            {errors.name && <div className="field-error">{errors.name}</div>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="student-email">Email Address *</label>
            <input 
              id="student-email"
              type="email" 
              name="email" 
              value={formData.email} 
              onChange={handleChange} 
              className={`form-input ${errors.email ? 'input-error' : ''}`}
              placeholder="e.g. student@example.com"
              required 
            />
            {errors.email && <div className="field-error">{errors.email}</div>}
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="form-label" htmlFor="student-class">Class / Grade *</label>
              <input 
                id="student-class"
                type="text" 
                name="class" 
                value={formData.class} 
                onChange={handleChange} 
                className={`form-input ${errors.class ? 'input-error' : ''}`}
                placeholder="e.g. 10th Grade"
                required 
              />
              {errors.class && <div className="field-error">{errors.class}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label" htmlFor="student-department">Department</label>
              <input 
                id="student-department"
                type="text" 
                name="department" 
                value={formData.department} 
                onChange={handleChange} 
                className="form-input" 
                placeholder="e.g. Science"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="form-label" htmlFor="student-class-teacher">Class Teacher</label>
              <input 
                id="student-class-teacher"
                type="text" 
                name="classTeacher" 
                value={formData.classTeacher} 
                onChange={handleChange} 
                className="form-input" 
                placeholder="e.g. Mr. Smith"
              />
            </div>
            
            <div className="form-group">
              <label className="form-label" htmlFor="student-subject-teacher">Subject Teacher</label>
              <input 
                id="student-subject-teacher"
                type="text" 
                name="subjectTeacher" 
                value={formData.subjectTeacher} 
                onChange={handleChange} 
                className="form-input" 
                placeholder="e.g. Ms. Davis"
              />
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={handleReset} disabled={isSaving}>
              <RotateCcw size={18} />
              Reset
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              <UserPlus size={18} />
              {isSaving ? 'Adding...' : 'Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
