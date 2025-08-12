/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/rules-of-hooks */
import React, { useState, useRef, useEffect } from 'react';
import {
  Home,
  Bell,
  User,
  UserCircle,
  Users,
  CheckCircle,
  HelpCircle,
  Upload,
  Clock,
  BarChart2,
  BarChart3,
  Calendar,
  Settings,
  LogOut,
  Book,
  FileText,
  TrendingUp,
  AlertTriangle,
  Shield,
  Activity,
  Plus,
  Eye,
  UserCheck,
  FileCheck,
  Timer,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  AreaChart,
  Area,
} from 'recharts';

import { useNavigate } from 'react-router-dom';
import NotificationBell from '@/components/ui/NotificationBell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import NotAuthorized from './NotAuthorized';
import RequireLogin from '@/components/ui/RequireLogin';

type LeaveEntry = {
  status?: string;
};

type LeaveData = {
  leaveHistory?: LeaveEntry[];
};

type DocumentRequest = {
  status?: string;
};

type NewsItem = {
  title: string;
  description: string;
  image: string;
  fullText: string;
};

const AdminPanel = () => {
  // Move these state declarations to the top so they are initialized before any useEffect or logic that uses them
  const [projects, setProjects] = useState<Array<{ name: string; client?: string; status?: string }>>([]);
  const [selectedProject, setSelectedProject] = useState<string>('');

  const userEmail = localStorage.getItem('userEmail');
  const userRole = localStorage.getItem('userRole');
  if (!userEmail) {
    return <RequireLogin />;
  }
  if (userRole === 'employee') {
    return <NotAuthorized />;
  }
  const navigate = useNavigate();
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  // Unread notifications state
  const [unreadCount, setUnreadCount] = useState(0);
  useEffect(() => {
    // Fetch unread notifications count directly from the deployed API
    async function fetchUnreadCount() {
      try {
        const url = "https://script.google.com/macros/s/AKfycby8nB0QqveTNZu7yXxjfxISe8HbdspNXAQVdSvNoqXUTwR1aM9su7GB3DO6qzV9riOm/exec?actionType=fetch&role=admin";
        const response = await fetch(url);
        const data = await response.json();
        // data.unseen is an array of unread notifications
        setUnreadCount(Array.isArray(data.unseen) ? data.unseen.length : 0);
      } catch (err) {
        setUnreadCount(0);
      }
    }
    fetchUnreadCount();
  }, []);

  // Dynamic state for statistics
  const [totalEmployees, setTotalEmployees] = useState<number>(0);
  const [pendingLeaves, setPendingLeaves] = useState<number>(0);
  const [activeProjects, setActiveProjects] = useState<number>(0);
  const [pendingDocuments, setPendingDocuments] = useState<number>(0);
  const [statsLoading, setStatsLoading] = useState(true);
  const [timesheetLoading, setTimesheetLoading] = useState(true);

  // Stepwise loading states
  const [employeesLoading, setEmployeesLoading] = useState(true);
  const [leavesLoading, setLeavesLoading] = useState(true);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [documentsLoading, setDocumentsLoading] = useState(true);

  // Fetch employees and projects on mount
  useEffect(() => {
    setEmployeesLoading(true);
    fetch(`${EMPLOYEE_API_URL}?type=employeeList`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setTotalEmployees(data.length);
          setEmployeesLoading(false);
        } else {
          setTotalEmployees(0);
          setEmployeesLoading(false);
        }
      })
      .catch(() => {
        setTotalEmployees(0);
        setEmployeesLoading(false);
      });
    // Continue with sequential fetches as before
    setLeavesLoading(true);
    let fetchedCounts = null;
    const callbackName = 'adminCountsCallback_' + Math.round(Math.random() * 100000);
    (window as any)[callbackName] = function(data) {
      if (data && typeof data.LEAVE === 'number') {
        setPendingLeaves(data.LEAVE);
      } else {
        setPendingLeaves(0);
      }
      if (data && typeof data.DOCUMENT === 'number') {
        setPendingDocuments(data.DOCUMENT);
      } else {
        setPendingDocuments(0);
      }
      setLeavesLoading(false);
      setDocumentsLoading(false);
      delete (window as any)[callbackName];
    };
    const params = {
      action: 'fetchCounts',
      callback: String(callbackName)
    };
    const query = Object.keys(params)
      .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]))
      .join('&');
    const script = document.createElement('script');
    script.src = `https://script.google.com/macros/s/AKfycbwfusT-gFYnKB-njTy4YJqWeq9wdPiDigYcfdxdneongKxjs6E6yPjVls_XK8rLfz7w/exec?${query}`;
    script.onerror = () => {
      setPendingLeaves(0);
      setPendingDocuments(0);
      setLeavesLoading(false);
      setDocumentsLoading(false);
      delete (window as any)[callbackName];
    };
    document.head.appendChild(script);
    script.onload = () => {
      setProjectsLoading(true);
      fetch('https://script.google.com/macros/s/AKfycbwWy9JiCu0WPRQjDyEe5tG6LrdQSxIYkLPJS94bsOJsQwRovMz24oADW9SaY3EddjwT/exec?action=list')
        .then(res => res.json())
        .then(data => {
          const reversedData = Array.isArray(data) ? data.reverse() : [];
          setProjects(reversedData);
          setActiveProjects(reversedData.filter(p => p.status === 'active').length);
          setProjectsLoading(false);
          if (reversedData.length > 0 && !selectedProject) {
            setSelectedProject(reversedData[0].name);
          }
        })
        .catch(() => {
          setProjects([]);
          setActiveProjects(0);
          setProjectsLoading(false);
        });
    };
  }, []);

  // Fetch and aggregate timesheet data whenever projects change (reload)
  useEffect(() => {
    if (!projects || projects.length === 0) return;
    setTimesheetLoading(true);
    fetch(`${EMPLOYEE_API_URL}?type=employeeList`)
      .then((res) => res.json())
      .then((data) => {
        if (!Array.isArray(data)) {
          setWeeklyProjectBreakdown({});
          setMonthlyProjectData({});
          setTimesheetLoading(false);
          return;
        }
        const timesheetPromises = data.map(emp => {
          const url = `${EMPLOYEE_API_URL}?type=timesheet&empId=${encodeURIComponent(emp.id)}`;
          return fetch(url)
            .then(res => res.json())
            .then(timesheet => ({ empId: emp.id, timesheet }))
            .catch(error => ({ empId: emp.id, error }));
        });
        Promise.all(timesheetPromises)
          .then(results => {
            const validResults = results.filter(r => r.timesheet && typeof r.timesheet === 'object' && !r.error);
            const projectBreakdownCache = {};
            const getWeekDays = () => {
              const today = new Date();
              const startOfWeek = new Date(today);
              startOfWeek.setDate(today.getDate() - today.getDay());
              startOfWeek.setHours(0,0,0,0);
              return Array.from({length: 7}, (_, i) => {
                const d = new Date(startOfWeek);
                d.setDate(startOfWeek.getDate() + i);
                return d;
              });
            };
            const weekDays = getWeekDays();
            const getWeeklyBreakdown = (projectName) => {
              if (projectBreakdownCache[projectName]) return projectBreakdownCache[projectName];
              const breakdown = weekDays.map(day => {
                let hours = 0;
                validResults.forEach(({ timesheet }) => {
                  if (!timesheet) return;
                  if (timesheet.columns && timesheet.rows) {
                    const colIdx = timesheet.columns.findIndex(col => {
                      const colDate = new Date(col);
                      return colDate.toDateString() === day.toDateString();
                    });
                    if (colIdx !== -1) {
                      timesheet.rows.forEach(row => {
                        const cell = row[colIdx];
                        if (cell) {
                          const entries = cell.includes('||') ? cell.split('||') : [cell];
                          entries.forEach(entry => {
                            const [proj, , start, end] = entry.split('|').map(s => s.trim());
                            if (proj === projectName && start && end) {
                              const parseTime = t => {
                                const [h, m, s] = t.split(':').map(Number);
                                return h * 60 + m + (s ? s / 60 : 0);
                              };
                              const startMins = parseTime(start);
                              const endMins = parseTime(end);
                              let h = (endMins - startMins) / 60;
                              if (h < 0) h += 24;
                              hours += h;
                            }
                          });
                        }
                      });
                    }
                  } else {
                    Object.entries(timesheet).forEach(([dateKey, entries]) => {
                      const entryDate = new Date(dateKey);
                      if (entryDate.toDateString() === day.toDateString()) {
                        const entryList = typeof entries === 'string' ? (entries.includes('||') ? entries.split('||') : [entries]) : Array.isArray(entries) ? entries : [];
                        entryList.forEach(entry => {
                          const parts = entry.split('|').map(s => s.trim());
                          if (parts.length >= 4) {
                            const proj = parts[0];
                            const start = parts[2];
                            const end = parts[3];
                            if (proj === projectName && start && end) {
                              const parseTime = t => {
                                const [h, m, s] = t.split(':').map(Number);
                                return h * 60 + m + (s ? s / 60 : 0);
                              };
                              const startMins = parseTime(start);
                              const endMins = parseTime(end);
                              let h = (endMins - startMins) / 60;
                              if (h < 0) h += 24;
                              hours += h;
                            }
                          }
                        });
                      }
                    });
                  }
                });
                return { day: day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }), hours: Math.round(hours * 10) / 10 };
              });
              projectBreakdownCache[projectName] = breakdown;
              return breakdown;
            };
            const allProjectNames = Array.isArray(projects) ? projects.map(p => p.name) : [];
            const newWeeklyBreakdown = {};
            const newMonthlyTotals = {};
            allProjectNames.forEach(projectName => {
              newWeeklyBreakdown[projectName] = getWeeklyBreakdown(projectName);
              let monthlyHours = 0;
              validResults.forEach(r => {
                const timesheet = r.timesheet;
                if (!timesheet) return;
                if (timesheet.columns && timesheet.rows) {
                  timesheet.columns.forEach((col, colIdx) => {
                    const colDate = new Date(col);
                    const today = new Date();
                    if (colDate.getMonth() === today.getMonth() && colDate.getFullYear() === today.getFullYear()) {
                      timesheet.rows.forEach(row => {
                        const cell = row[colIdx];
                        if (cell) {
                          const entries = cell.includes('||') ? cell.split('||') : [cell];
                          entries.forEach(entry => {
                            const [proj, , start, end] = entry.split('|').map(s => s.trim());
                            if (proj === projectName && start && end) {
                              const parseTime = t => {
                                const [h, m, s] = t.split(':').map(Number);
                                return h * 60 + m + (s ? s / 60 : 0);
                              };
                              const startMins = parseTime(start);
                              const endMins = parseTime(end);
                              let h = (endMins - startMins) / 60;
                              if (h < 0) h += 24;
                              monthlyHours += h;
                            }
                          });
                        }
                      });
                    }
                  });
                } else {
                  Object.entries(timesheet).forEach(([dateKey, entries]) => {
                    const entryDate = new Date(dateKey);
                    const today = new Date();
                    if (entryDate.getMonth() === today.getMonth() && entryDate.getFullYear() === today.getFullYear()) {
                      const entryList = typeof entries === 'string' ? (entries.includes('||') ? entries.split('||') : [entries]) : Array.isArray(entries) ? entries : [];
                      entryList.forEach(entry => {
                        const parts = entry.split('|').map(s => s.trim());
                        if (parts.length >= 4) {
                          const proj = parts[0];
                          const start = parts[2];
                          const end = parts[3];
                          if (proj === projectName && start && end) {
                            const parseTime = t => {
                              const [h, m, s] = t.split(':').map(Number);
                              return h * 60 + m + (s ? s / 60 : 0);
                            };
                            const startMins = parseTime(start);
                            const endMins = parseTime(end);
                            let h = (endMins - startMins) / 60;
                            if (h < 0) h += 24;
                            monthlyHours += h;
                          }
                        }
                      });
                    }
                  });
                }
              });
              newMonthlyTotals[projectName] = Math.round(monthlyHours * 10) / 10;
            });
            setWeeklyProjectBreakdown(newWeeklyBreakdown);
            setMonthlyProjectData(newMonthlyTotals);
            setTimesheetLoading(false);
          })
          .catch(() => {
            setWeeklyProjectBreakdown({});
            setMonthlyProjectData({});
            setTimesheetLoading(false);
          });
      })
      .catch(() => {
        setWeeklyProjectBreakdown({});
        setMonthlyProjectData({});
        setTimesheetLoading(false);
      });
  }, [projects]);


  const statCards = [
    { 
      title: employeesLoading ? '...' : totalEmployees.toString(), 
      subtitle: 'Total Employees', 
      icon: Users,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
      trend: 'Active employees'
    },
    { 
      title: leavesLoading ? '...' : pendingLeaves.toString(), 
      subtitle: 'Pending Leaves', 
      icon: Clock,
      color: 'text-amber-600',
      bgColor: 'bg-amber-100',
      trend: 'Requires approval'
    },
    { 
      title: projectsLoading ? '...' : projects.length.toString(), 
      subtitle: 'Total Projects', 
      icon: BarChart3,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
      trend: `${activeProjects} active projects`
    },
    { 
      title: documentsLoading ? '...' : pendingDocuments.toString(), 
      subtitle: 'Documents Pending', 
      icon: FileCheck,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100',
      trend: 'Requires review'
    },
  ];

  const sidebarItems = [
    { title: 'Manage Employees', icon: Users, path: '/manage-employees' },
    { title: 'Manage Leaves', icon: CheckCircle, path: '/admin/leaves' },
    { title: 'Project Management', icon: Clock, path: '/admin/timesheet' },
    { title: 'Company Calendar', icon: Calendar, path: '/admin/calendar' },
    { title: 'Training & Courses', icon: Book, path: '/admin/training' },
    { title: 'Company Achievements', icon: BarChart2, path: '/admin/company' },
    { title: 'Analytics', icon: BarChart3, path: '/admin/analytics' },
    { title: 'Upload Documents', icon: Upload, path: '/admin/payslips' },
    { title: 'Manage News', icon: FileText, path: '/admin/news' },
    { title: 'Ticket', icon: HelpCircle, path: '/admin/ticket' },
    { title: 'Settings', icon: Settings, path: '/admin/settings' },
  ];

  

  // Recent activities data
  const recentActivities = [
    { id: 1, user: 'John Doe', action: 'submitted leave request', time: '2 minutes ago', status: 'pending' },
    { id: 2, user: 'Sarah Smith', action: 'completed training module', time: '15 minutes ago', status: 'completed' },
    { id: 3, user: 'Mike Johnson', action: 'uploaded timesheet', time: '1 hour ago', status: 'approved' },
    { id: 4, user: 'Emily Davis', action: 'requested document approval', time: '2 hours ago', status: 'pending' },
    { id: 5, user: 'Alex Wilson', action: 'marked project milestone', time: '3 hours ago', status: 'completed' },
  ];

  // Department statistics
  const departmentStats = [
    { name: 'Engineering', employees: 18, color: 'bg-blue-500' },
    { name: 'Marketing', employees: 12, color: 'bg-green-500' },
    { name: 'Sales', employees: 10, color: 'bg-purple-500' },
    { name: 'HR', employees: 5, color: 'bg-orange-500' },
  ];

  // Quick actions
  const quickActions = [
    { title: 'Add Employee', icon: Plus, action: () => navigate('/manage-employees'), color: 'bg-green-500' },
    { title: 'Review Leaves', icon: Eye, action: () => navigate('/admin/leaves'), color: 'bg-blue-500' },
    { title: 'Approve Documents', icon: FileCheck, action: () => navigate('/admin/payslips'), color: 'bg-purple-500' },
    { title: 'Manage News', icon: Activity, action: () => navigate('/admin/news'), color: 'bg-orange-500' },
  ];

  // Fetch admin details from localStorage
  const adminName = localStorage.getItem('userName') || localStorage.getItem('adminName') || 'Admin';
  const adminId = localStorage.getItem('userId') || localStorage.getItem('adminId') || 'ADMIN001';
  const adminDesignation = localStorage.getItem('userDesignation') || localStorage.getItem('adminDesignation') || 'HR Manager';
  const adminDepartment = localStorage.getItem('userDepartment') || localStorage.getItem('adminDepartment') || 'Human Resources';
  const adminJoinedOn = localStorage.getItem('userJoinedOn') || localStorage.getItem('adminJoinedOn') || '01-Jan-2024';
  
  // URLs for fetching data
  const EMPLOYEE_API_URL = 'https://script.google.com/macros/s/AKfycbxeKUf-9LFaMvH8tBa9jGuTMz5_h1Uk9N85cjtdNeyl1xLn16bDZqBZZPHonj-6Ba94_w/exec';
  const PROJECT_API_URL = 'https://script.google.com/macros/s/AKfycbwWy9JiCu0WPRQjDyEe5tG6LrdQSxIYkLPJS94bsOJsQwRovMz24oADW9SaY3EddjwT/exec';
  const LEAVE_API_URL = 'https://script.google.com/macros/s/AKfycbwiM7SKXbTc0EYAqDqUjRrwzJq8c2_8gYVd_tOi85TV1TRlqSxYI7x91YG4gHt65d5HWw/exec';
  const DOC_API_URL = 'https://script.google.com/macros/s/AKfycbzcgXozG8UVlaZLUXe3BMJ_TrPS-VMBtkWftPOoUwJSq3ct1GHPAcfJ5Ly7hkcOfCFDXg/exec';
  const TIMESHEET_API_URL = 'https://script.google.com/macros/s/AKfycbyo3pCBPS_ZvK6h4kQbmOU_cZtUnEr4Lw_SbuPZ9Zi3C6pLsk0CFxMYA196bvFwY0XcvA/exec';

  // Dynamic project breakdown data
  const [weeklyProjectBreakdown, setWeeklyProjectBreakdown] = useState<Record<string, { day: string; hours: number }[]>>({});
  

  // ...existing code...
   const [newsData, setNewsData] = useState<NewsItem[]>([]);
  useEffect(() => {
    fetch(
      'https://script.google.com/macros/s/AKfycbxdBeibvOx5xqJ4v6hCITckMdMGWefPCpta6sHL0lcySJMnlI0ycTX2vD8_5-fKST47/exec?action=getNews'
    )
      .then((res) => res.json())
      .then(async (data) => {
        // For each news item, fetch the base64 image
        const updated = await Promise.all(
          data.map(async (item) => {
            if (item.imageId) {
              const res = await fetch(
                `https://script.google.com/macros/s/AKfycbxdBeibvOx5xqJ4v6hCITckMdMGWefPCpta6sHL0lcySJMnlI0ycTX2vD8_5-fKST47/exec?action=getImage&id=${item.imageId}`
              );
              const base64 = await res.text();
              return {
                ...item,
                image: `data:image/png;base64,${base64}`, // 👈 Embed image as base64
                fullText: `${item.description}\n`,
              };
            } else {
              return {
                ...item,
                image: '', // No image available
                fullText: `${item.description}\n`,
              };
            }
          })
        );
  
        setNewsData(updated);
      })
      .catch((err) => console.error('Failed to fetch news:', err));
  }, []);
  
  // State to store full month project data for accurate monthly calculations
  const [monthlyProjectData, setMonthlyProjectData] = useState<Record<string, number>>({});

  // Fetch timesheet data for projects
  // Filtered timesheet logic from admintimesheet.tsx for project filtering
  const fetchProjectTimesheetData = async (employees, projects, filterProjectName = null) => {
    if (!employees || !projects) {
      console.log('No employees or projects data available');
      return;
    }
    // If a filter is applied, only process that project
    const filteredProjects = filterProjectName ? projects.filter(p => p.name === filterProjectName) : projects;
    // ...existing timesheet fetch and processing logic as before...
    // (You can copy the logic from admintimesheet.tsx for advanced filtering if needed)
    // ...existing code...
  };

  const [clickedBar, setClickedBar] = useState<{ day: string; hours: number } | null>(null);


     
   
  // Fetch admin image using profile.js logic
  const [adminPhotoUrl, setAdminPhotoUrl] = React.useState<string | null>(null);
  useEffect(() => {
    const empId = localStorage.getItem('userId') || localStorage.getItem('EMP_ID');
    const role = localStorage.getItem('userRole') === 'admin' ? 'Admin' : 'Employees';
    const scriptUrl = 'https://script.google.com/macros/s/AKfycbz0b9c2rTYUGRSyVbbsXVcnenIFOIbsuQY2JrvP_Ar65QW1fIJcv61Y39aXA-VOing0dg/exec';
    if (!empId) return;
    fetch(`${scriptUrl}?EMP_ID=${empId}&role=${role}`)
      .then(res => res.json())
      .then(data => {
        if (data.IMAGE_URL) {
          fetch(`${scriptUrl}?fileId=${data.IMAGE_URL}`)
            .then(res => res.text())
            .then(dataUri => setAdminPhotoUrl(dataUri))
            .catch(() => setAdminPhotoUrl(null));
        } else {
          setAdminPhotoUrl(null);
        }
      })
      .catch(() => setAdminPhotoUrl(null));
  }, []);

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" className="bg-amber-100 text-amber-800">Pending</Badge>;
      case 'completed':
        return <Badge variant="secondary" className="bg-green-100 text-green-800">Completed</Badge>;
      case 'approved':
        return <Badge variant="secondary" className="bg-blue-100 text-blue-800">Approved</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <header className="bg-card shadow-sm border-b border-border px-6 py-4 flex justify-between items-center">
        {/* Left section: Logo and company name */}
        <div className="flex items-center gap-3">
          <img src="/logos.png" alt="EMPWR Logo" className="h-10 w-auto object-contain" />
          <span className="text-lg font-bold text-[#0e7662]">EPICAL LAYOUTS PVT LTD</span>
        </div>

        {/* Right section: Company name + notification + profile */}
        <div className="flex items-center space-x-6">
          <span className="text-lg font-bold text-[#0e7662] hidden lg:block">
            EMPWR - Employee Management Platform for Workforce and Reporting
          </span>

          <button
          onClick={() => navigate('/admin/notifications')}
          className="relative text-green-800 hover:text-green-900"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-0 right-0 block w-2.5 h-2.5 rounded-full bg-red-500 border-2 border-white" style={{ transform: 'translate(40%,-40%)' }} />
          )}
        </button>
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setIsProfileOpen(prev => !prev)}
              className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors"
              title="User Profile Menu"
            >
              <User className="w-5 h-5 text-primary" />
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-44 bg-card shadow-lg rounded-lg z-50 border border-border">
                <button
                  onClick={() => {
                    navigate('/admin/profile');
                    setIsProfileOpen(false);
                  }}
                  className="w-full px-4 py-2 text-left text-card-foreground hover:bg-muted flex items-center gap-2 rounded-t-lg"
                >
                  <UserCircle className="w-4 h-4 text-primary" />
                  View Profile
                </button>

                <div className="border-t border-border my-1" />

                <button
                  onClick={() => {
                    console.log('AdminPanel logout initiated...');
                    console.log('localStorage before clear:', { ...localStorage });
                    localStorage.clear();
                    console.log('localStorage after clear:', { ...localStorage });
                    navigate('/');
                  }}
                  className="w-full px-4 py-2 text-left text-destructive hover:bg-destructive/10 flex items-center gap-2 rounded-b-lg"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <aside className="w-64 bg-card shadow-md border-r border-border flex flex-col">
          <div className="flex-1 overflow-y-auto pt-6 px-4 space-y-2">
            {sidebarItems.map((item, idx) => (
              <div
              key={idx}
              onClick={() => navigate(item.path)}
              className="flex items-center gap-3 cursor-pointer p-3 rounded-lg transition-colors hover:bg-[#d1fae5]"
            >
              <item.icon className="w-5 h-5 text-[#0e7662]" />
              <span className="text-gray-800 text-sm leading-snug break-words">{item.title}</span>

            </div>

            ))}
          </div>
        </aside>

        <main className="flex-1 px-6 py-6 overflow-y-auto">
        <div className="w-full bg-transparent px-0 -mt-2 mb-2">
  <div className="overflow-hidden w-full relative">
    <div
      className="flex animate-scroll-left items-center space-x-6 pl-4 pr-6"
      style={{
        width: `${newsData.length * 2 * 320}px`, // 2x for seamless loop, 320px per item
        minWidth: '100%',
      }}
    >
      {[...newsData, ...newsData].map((item, idx) => (
        <div
          key={idx}
          onClick={() => setSelectedNews(item)}
          className="min-w-[300px] bg-gradient-to-r from-[#32d399] via-[#16a085] to-[#0e7662] text-white font-semibold text-base px-6 py-3 rounded-lg shadow-md cursor-pointer hover:brightness-110 transition whitespace-nowrap"
        >
          {item.title}
        </div>
      ))}
    </div>
  </div>
</div>


          {/* Admin profile section and quick links */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            <div className="col-span-2 bg-gradient-to-r from-[#32d399] via-[#16a085] to-[#0e7662] p-6 rounded-lg shadow flex flex-col md:flex-row items-center md:items-start gap-6">
              {adminPhotoUrl ? (
                <img
                  src={adminPhotoUrl}
                  alt="Admin"
                  className="w-36 h-36 rounded-full object-cover border-4 border-white shadow-md"
                />
              ) : (
                <div className="w-36 h-36 rounded-full bg-white/20 flex items-center justify-center text-white text-5xl font-bold border-4 border-white shadow-md">
                  {adminName ? adminName[0] : 'A'}
                </div>
              )}
              <div className="text-primary-foreground text-sm space-y-2 md:text-base">
                <p className="font-bold text-xl">{adminName}</p>
                <p className="font-bold">Admin ID: {adminId}</p>
                <p className="font-bold">Designation: {adminDesignation}</p>
                <p className="font-bold">Department: {adminDepartment}</p>
                <p className="font-bold">Joined On: {adminJoinedOn.split('T')[0]}</p>
              </div>
            </div>

            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="text-primary">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3">
                {quickActions.map((action, index) => (
                  <button
                    key={index}
                    onClick={action.action}
                    className={`${action.color} text-white p-3 rounded-lg hover:opacity-90 transition-opacity flex flex-col items-center gap-2 text-sm font-medium`}
                  >
                    <action.icon className="w-5 h-5" />
                    <span className="text-xs text-center">{action.title}</span>
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Statistics cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {statCards.map((stat, index) => (
              <Card key={index} className="shadow-lg hover:shadow-xl transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-2">
                    <div className={`p-3 rounded-lg ${stat.bgColor}`}>
                      <stat.icon className={`w-6 h-6 ${stat.color}`} />
                    </div>
                    <TrendingUp className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className={`text-3xl font-bold ${stat.color} mb-1`}>{stat.title}</div>
                  <div className="text-muted-foreground text-sm mb-2">{stat.subtitle}</div>
                  <div className="text-xs text-muted-foreground">{stat.trend}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Dashboard content grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            <Card className="lg:col-span-3 w-full shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg font-bold text-primary">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  Weekly Project Analytics
                </CardTitle>
              </CardHeader>

              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
            <Card className="lg:col-span-2 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg font-bold text-primary">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  Weekly Project Analytics
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                  {/* LEFT SIDE: Summary Section */}
                  <div className="space-y-4">
                    {timesheetLoading ? (
                      <div className="space-y-3">
                        <div className="bg-muted p-4 rounded-lg shadow-sm animate-pulse">
                          <div className="h-4 bg-gray-300 rounded mb-2"></div>
                          <div className="h-6 bg-gray-300 rounded"></div>
                        </div>
                        <div className="bg-muted p-4 rounded-lg shadow-sm animate-pulse">
                          <div className="h-4 bg-gray-300 rounded mb-2"></div>
                          <div className="h-6 bg-gray-300 rounded"></div>
                        </div>
                        <div className="bg-muted p-4 rounded-lg shadow-sm animate-pulse">
                          <div className="h-4 bg-gray-300 rounded mb-2"></div>
                          <div className="h-6 bg-gray-300 rounded"></div>
                        </div>
                      </div>
                    ) : (!selectedProject || !weeklyProjectBreakdown[selectedProject] || weeklyProjectBreakdown[selectedProject].length === 0) ? (
                      <div className="bg-muted p-6 rounded-lg text-center text-gray-500">
                        No timesheet data available for the selected project.
                      </div>
                    ) : (
                      (() => {
                        // Filter and plot only Monday to Friday for the selected project's weekly breakdown
                        const weeklyData = (weeklyProjectBreakdown[selectedProject] || []).filter((entry, idx) => idx >= 1 && idx <= 5);
                        const totalWeeklyHours = weeklyData.reduce((sum, entry) => sum + entry.hours, 0);
                        const today = new Date();
                        const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
                        const actualMonthlyHours = monthlyProjectData[selectedProject] || 0;
                        const averageMonthlyHours = daysInMonth > 0 ? actualMonthlyHours / daysInMonth : 0;
                        return (
                          <div className="space-y-3">
                            <div className="bg-gradient-to-r from-[#5eead4] via-[#2dd4bf] to-[#14b8a6] text-white p-4 rounded-lg shadow">
                              <p className="text-sm">Selected Project</p>
                              <p className="text-xl font-bold">{selectedProject}</p>
                            </div>
                            <div className="bg-muted p-4 rounded-lg shadow-sm">
                              <p className="text-sm text-gray-500">Weekly Hours (Mon-Fri)</p>
                              <p className="text-xl font-bold text-primary">{totalWeeklyHours.toFixed(1)} hrs</p>
                            </div>
                            <div className="bg-muted p-4 rounded-lg shadow-sm">
                              <p className="text-sm text-gray-500">Avg Monthly Hours</p>
                              <p className="text-xl font-bold text-primary">{averageMonthlyHours.toFixed(1)} hrs/day</p>
                              <p className="text-xs text-gray-400">
                                {actualMonthlyHours.toFixed(1)}h total / {daysInMonth} days
                              </p>
                            </div>
                          </div>
                        );
                      })()
                    )}
                  </div>
                  {/* RIGHT SIDE: Enhanced Bar Chart */}
                  <div className="col-span-2 w-full h-72">
                    {timesheetLoading ? (
                      <div className="w-full h-full flex items-center justify-center bg-muted rounded-lg">
                        <div className="text-center">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                          <p className="text-sm text-muted-foreground">Loading timesheet data...</p>
                        </div>
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart 
                          data={(weeklyProjectBreakdown[selectedProject] || []).filter((entry, idx) => idx >= 1 && idx <= 5)}
                          margin={{ top: 20, right: 30, left: 0, bottom: 20 }}
                        >
                          <defs>
                            <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#5eead4" stopOpacity={1}/>
                              <stop offset="30%" stopColor="#2dd4bf" stopOpacity={1}/>
                              <stop offset="100%" stopColor="#14b8a6" stopOpacity={1}/>
                            </linearGradient>
                            <linearGradient id="barGradientHover" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#ffffffff" stopOpacity={1}/>
                              <stop offset="50%" stopColor="#38bdf8" stopOpacity={1}/>
                              <stop offset="100%" stopColor="#0ea5e9" stopOpacity={1}/>
                            </linearGradient>
                            <filter id="glow">
                              <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                              <feMerge> 
                                <feMergeNode in="coloredBlur"/>
                                <feMergeNode in="SourceGraphic"/>
                              </feMerge>
                            </filter>
                          </defs>
                          <CartesianGrid 
                            strokeDasharray="3 3" 
                            stroke="rgba(255, 255, 255, 0.1)" 
                            opacity={0.6} 
                            strokeWidth={1}
                          />
                          <XAxis 
                            dataKey="day" 
                            stroke="#64748b" 
                            fontSize={13} 
                            fontWeight={600}
                            axisLine={true} 
                            tickLine={false}
                            tick={{ fill: '#475569', fontSize: 12 }}
                            dy={10}
                          />
                          <YAxis 
                            stroke="#64748b" 
                            fontSize={12} 
                            fontWeight={500}
                            axisLine={true} 
                            tickLine={false}
                            tick={{ fill: '#64748b', fontSize: 11 }}
                            domain={[0, 'dataMax + 1']}
                            dx={-10}
                          />
                          <Tooltip 
                            contentStyle={{
                              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(248, 250, 252, 0.95))',
                              border: 'none',
                              borderRadius: '16px',
                              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                              backdropFilter: 'blur(16px)',
                              padding: '12px 16px'
                            }}
                            labelStyle={{ color: '#374151', fontWeight: 600, marginBottom: '4px' }}
                            itemStyle={{ color: '#14b8a6', fontWeight: 600 }}
                            cursor={{ 
                              fill: 'rgba(20, 184, 166, 0.08)', 
                              stroke: 'rgba(251, 251, 251, 1)',
                              strokeWidth: 2,
                              radius: 8 
                            }}
                            animationDuration={300}
                          />
                          <Bar
                            dataKey="hours"
                            fill="url(#barGradient)"
                            radius={[16, 16, 6, 6]}
                            barSize={48}
                            animationDuration={1000}
                            animationBegin={100}
                            animationEasing="ease-out"
                            filter="url(#glow)"
                            className="drop-shadow-lg hover:drop-shadow-2xl transition-all duration-500"
                            onClick={(data, index) => setClickedBar(data)}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                    {clickedBar && !timesheetLoading && (
                      <div className="flex justify-center mt-4">
                        <div className="bg-white/90 border border-primary/20 rounded-xl shadow px-6 py-3 text-center">
                          <p className="text-sm text-gray-600">You clicked on:</p>
                          <p className="text-lg font-semibold text-primary">
                            {clickedBar.day} – {clickedBar.hours} hours worked
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
        <Card className="shadow-lg">
  <CardHeader>
    <CardTitle className="flex items-center gap-2 text-primary">
      <BarChart2 className="w-5 h-5 text-primary" />
      Projects Undergoing
    </CardTitle>
  </CardHeader>

  <CardContent>
    <div
      className="space-y-3 overflow-y-auto"
      style={{ minHeight: '18rem', maxHeight: '18rem' }} // Match Weekly Project Analytics height
    >
      {projectsLoading ? (
        <div className="text-center py-4 text-muted-foreground">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="text-center py-4 text-muted-foreground">No projects found</div>
      ) : (
        projects.map((project, idx) => {
          const weeklyData = weeklyProjectBreakdown[project.name] || [];
          const totalWeeklyHours = weeklyData.reduce((sum, entry) => sum + entry.hours, 0);
          const totalMonthlyHours = monthlyProjectData[project.name] || 0;
          const isSelected = selectedProject === project.name;
          return (
            <div
              key={idx}
              onClick={() => {
                setSelectedProject(project.name);
                setClickedBar(null); // clear previous bar selection
              }}
              className={`cursor-pointer p-4 rounded-xl border transition-all ${
                isSelected
                  ? 'bg-gradient-to-r from-[#5eead4] via-[#2dd4bf] to-[#14b8a6] text-white shadow-lg'
                  : 'bg-muted hover:bg-muted/70 text-gray-800 border-muted'
              }`}
            >
              <div className="flex justify-between items-center mb-1">
                <h4 className="text-sm font-semibold">{project.name}</h4>
                <div className="flex flex-col items-end">
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full mb-1 ${
                      totalWeeklyHours >= 30
                        ? 'bg-green-100 text-green-800'
                        : totalWeeklyHours >= 15
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {totalWeeklyHours} hrs this week
                  </span>
                  <span
                    className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800"
                  >
                    {totalMonthlyHours} hrs this month
                  </span>
                </div>
              </div>
              <div className="w-full bg-gray-200 h-2 rounded-full">
                <div
                  className={`h-2 rounded-full transition-all ${
                    totalWeeklyHours >= 30
                      ? 'bg-green-500'
                      : totalWeeklyHours >= 15
                      ? 'bg-gray-400'
                      : 'bg-red-400'
                  }`}
                  {...({
                    style: {
                      width: `${Math.min((totalWeeklyHours / 40) * 100, 100)}%`
                    }
                  })}
                />
              </div>
            </div>
          );
        })
      )}
    </div>
  </CardContent>
 </Card>
    </div>
  </CardContent>
</Card>

          </div>

          {/* News Modal */}
          {selectedNews && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 px-4 py-8 overflow-auto">
    <div className="bg-white rounded-2xl shadow-xl w-[90%] max-w-4xl p-8 relative">
      <h2 className="text-3xl font-bold text-green-800 mb-4">
        {selectedNews.title}
      </h2>

      {selectedNews.image ? (
        <>
          
          <img
            src={selectedNews.image}

            alt="News"
            className="rounded-xl w-full h-64 object-cover mb-6 shadow"
            onError={(e) => {
              // Hide broken images
              e.currentTarget.style.display = 'none';
            }}
          />
        </>
      ) : (
        <p className="text-gray-500 italic mb-4">No image preview available.</p>
      )}

      <p className="text-gray-800 text-lg leading-relaxed mb-8 whitespace-pre-line">
        {selectedNews.fullText}
      </p>

      <div className="flex justify-end">
        <button
          onClick={() => setSelectedNews(null)}
          className="bg-green-100 text-green-800 px-6 py-2 rounded hover:bg-green-200 transition text-base font-semibold"
        >
          Close
        </button>
      </div>
    </div>
  </div>
)}
        </main>
      </div>
    </div>
  );
};

export default AdminPanel;